import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { JOINT_NAMES, type JointName, type Vec3 } from "../../schema/vnext/contract.ts";

// Read-only access to torch.save zip storage. Never opens data.pkl; nothing is unpickled.
export const gitBlobSha1 = (bytes: Uint8Array): string =>
  createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

export interface ZipMember {
  readonly name: string;
  readonly size: number;
  readonly data: Uint8Array;
}

export const zipMembers = (bytes: Uint8Array): ZipMember[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("not a zip file: no end of central directory");
  const members: ZipMember[] = [];
  let entry = view.getUint32(end + 16, true);
  for (let k = 0; k < view.getUint16(end + 10, true); k += 1) {
    if (view.getUint32(entry, true) !== 0x02014b50) throw new Error("bad zip central directory");
    const nameLength = view.getUint16(entry + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(entry + 46, entry + 46 + nameLength));
    const method = view.getUint16(entry + 10, true);
    if (method !== 0)
      throw new Error(`${name}: zip method ${method}, only stored members are read`);
    const size = view.getUint32(entry + 24, true);
    const local = view.getUint32(entry + 42, true);
    if (view.getUint32(local, true) !== 0x04034b50) throw new Error(`${name}: bad local header`);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (data.length !== size || crc32(data) !== view.getUint32(entry + 16, true))
      throw new Error(`${name}: size or CRC mismatch`);
    members.push({ name, size, data });
    entry += 46 + nameLength + view.getUint16(entry + 30, true) + view.getUint16(entry + 32, true);
  }
  return members;
};

// Column starts of one source row, copied from the pinned extractor's SPECS.
export interface Layout {
  readonly width: number;
  readonly body: number;
  readonly nbody: number;
  readonly ball: number;
  readonly contact: number;
}
export const LAYOUTS: Readonly<Record<string, Layout>> = {
  "wyhuai/PhysHOI": { width: 331, body: 162, nbody: 52, ball: 318, contact: 330 },
  "wyhuai/SkillMimic": { width: 337, body: 165, nbody: 53, ball: 324, contact: 336 },
};

// Body names in document order, as ElementTree.iter("body") yields them.
export const rigBodyNames = (xml: string): string[] =>
  (xml.replace(/<!--[\s\S]*?-->/g, "").match(/<body[\s/>][^>]*/g) ?? []).map((tag) => {
    const name = /\sname="([^"]*)"/.exec(tag)?.[1];
    if (name === undefined) throw new Error(`rig body without a name: ${tag}`);
    return name;
  });

export const rigName = (joint: JointName): string =>
  joint
    .replace(/^left/, "L_")
    .replace(/^right/, "R_")
    .replace(/^[a-z]/, (c) => c.toUpperCase());

export interface RawFrame {
  readonly root: Vec3;
  readonly joints: Readonly<Record<JointName, Vec3>>;
  readonly ball: Vec3;
  readonly label: number;
}

// Source z-up rows. An all-zero row (a missing frame in SkillMimic data) decodes to null.
export const decodeRaw = (pt: Uint8Array, rigXml: string, layout: Layout) => {
  const storage = zipMembers(pt).filter((m) => m.name.endsWith("/data/0"));
  if (storage.length !== 1)
    throw new Error(`expected one */data/0 member, found ${storage.length}`);
  const member = storage[0]!;
  const rowBytes = layout.width * 4;
  if (member.size % rowBytes !== 0)
    throw new Error(`${member.name}: ${member.size} bytes is not rows of ${layout.width} float32`);
  const names = rigBodyNames(rigXml);
  if (names.length !== layout.nbody || new Set(names).size !== names.length)
    throw new Error(`rig has ${names.length} bodies, layout expects ${layout.nbody} unique`);
  const column = (joint: JointName): number => {
    const index = names.indexOf(rigName(joint));
    if (index < 0) throw new Error(`rig has no body ${rigName(joint)}`);
    return layout.body + 3 * index;
  };
  const columns = JOINT_NAMES.map((joint) => [joint, column(joint)] as const);
  const view = new DataView(member.data.buffer, member.data.byteOffset, member.size);
  const frames: (RawFrame | null)[] = [];
  for (let r = 0; r < member.size / rowBytes; r += 1) {
    const row = Array.from({ length: layout.width }, (_, c) =>
      view.getFloat32(r * rowBytes + c * 4, true),
    );
    if (!row.every(Number.isFinite)) throw new Error(`row ${r} has a non-finite value`);
    const at = (c: number): Vec3 => [row[c]!, row[c + 1]!, row[c + 2]!];
    frames.push(
      row.every((v) => v === 0)
        ? null
        : {
            root: at(0),
            joints: Object.fromEntries(columns.map(([joint, c]) => [joint, at(c)])) as Record<
              JointName,
              Vec3
            >,
            ball: at(layout.ball),
            label: row[layout.contact]!,
          },
    );
  }
  return { member: member.name, bytes: member.size, width: layout.width, frames };
};

// The D0 extractor's rot(): z-up (x, y, z) to y-up (x, z, -y), a proper rotation.
export const zUpToYUp = (v: Vec3): Vec3 => [v[0], v[2], -v[1]];
