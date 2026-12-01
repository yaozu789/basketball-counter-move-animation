import { readFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { JOINT_NAMES, type MotionClip, type Vec3 } from "../../schema/vnext/contract.ts";
import { auditClip, checkRaw, RENDER_BONES } from "./audit.ts";
import { importD0 } from "./import-d0.ts";
import { decodeRaw, gitBlobSha1, type Layout, rigBodyNames, rigName, zipMembers } from "./raw.ts";

const ROOT = join(import.meta.dirname, "../..");
const d0 = (): unknown =>
  JSON.parse(readFileSync(join(ROOT, "tests/fixtures/vnext/d0-synthetic-inspection.json"), "utf8"));
const clip = (): MotionClip => importD0(d0(), "clip-d0-synthetic");

// Minimal stored zip writer, shaped like torch.save output.
const storedZip = (members: readonly (readonly [string, Uint8Array])[], method = 0): Uint8Array => {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of members) {
    const encoded = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(encoded.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc32(data), 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(encoded.length, 28);
    central.writeUInt32LE(offset, 42);
    parts.push(local, encoded, Buffer.from(data));
    directory.push(central, encoded);
    offset += 30 + encoded.length + data.length;
  }
  const dir = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(members.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
};

// The extractor's self-test layout; rig bodies deliberately out of contract order.
const LAYOUT: Layout = { width: 65, body: 6, nbody: 17, ball: 57, contact: 60 };
const RIG_ORDER = [...JOINT_NAMES].reverse();
const RIG = Buffer.from(
  `<mujoco><worldbody><!-- <body name="Ghost"/> -->${RIG_ORDER.map((j) => `<body name="${rigName(j)}" pos="0 0 0">`).join("")}${"</body>".repeat(17)}</worldbody></mujoco>`,
);
const toZUp = (v: Vec3): Vec3 => [v[0], -v[2], v[1]];

const rawSource = (source: MotionClip, map: (v: Vec3) => Vec3 = toZUp): Uint8Array => {
  const rows = new Float32Array(source.frames.length * LAYOUT.width);
  for (const [i, frame] of source.frames.entries()) {
    const put = (column: number, v: Vec3) => rows.set(map(v), i * LAYOUT.width + column);
    put(0, frame.sourceRoot);
    for (const [k, joint] of RIG_ORDER.entries()) put(LAYOUT.body + 3 * k, frame.joints[joint]);
    put(LAYOUT.ball, frame.ball!);
    rows[i * LAYOUT.width + LAYOUT.contact] = frame.sourceHandBallContact!;
  }
  return storedZip([
    ["archive/data.pkl", Buffer.from("never parsed")],
    ["archive/data/0", new Uint8Array(rows.buffer)],
    ["archive/version", Buffer.from("3\n")],
  ]);
};
const withHashes = (source: MotionClip, pt: Uint8Array): MotionClip => ({
  ...source,
  source: { ...source.source, blobSha1: gitBlobSha1(pt), rigBlobSha1: gitBlobSha1(RIG) },
});

describe("audit", () => {
  it("audits exactly the bones render/figure.ts draws", () => {
    const figure = readFileSync(join(ROOT, "render/figure.ts"), "utf8");
    const drawn = [...figure.matchAll(/\[positions\.(\w+), positions\.(\w+)\]/g)].map((m) => [
      m[1],
      m[2],
    ]);
    expect(drawn).toEqual(RENDER_BONES.map((bone) => [...bone]));
    expect(RENDER_BONES).toHaveLength(14);
  });

  it("measures the known synthetic geometry", () => {
    const audit = auditClip(clip());
    expect(audit.frames).toBe(5);
    expect(audit.durationSeconds).toBeCloseTo(0.16, 12);
    expect(audit.timing.expectedDt).toBe(0.04);
    expect(audit.timing.maxAbsDeviation).toBeLessThan(1e-12);
    const lengths: Record<string, number> = {
      "leftShoulder-leftElbow": 0.3,
      "leftElbow-leftWrist": 0.25,
      "leftHip-leftKnee": 0.45,
      "leftKnee-leftAnkle": 0.4,
      "rightKnee-rightAnkle": 0.41,
      "leftAnkle-leftToe": 0.17,
      "rightAnkle-rightToe": 0.17,
      "leftShoulder-rightShoulder": 0.4,
      "leftHip-rightHip": 0.2,
      "pelvis-chest": 0.5,
      "chest-head": 0.3,
    };
    for (const [bone, length] of Object.entries(lengths)) {
      expect(audit.bones[bone]!.mean, bone).toBeCloseTo(length, 12);
      expect(audit.bones[bone]!.std, bone).toBeLessThan(1e-12);
    }
    expect(audit.rootToPelvis.max).toBeCloseTo(0.02, 12);
    expect(audit.floor.estimate).toBeCloseTo(0.01, 12);
    expect(audit.floor.minY.leftAnkle).toBeCloseTo(0.1, 12);
    expect(audit.ball).toEqual({
      frames: 5,
      nullFrames: 0,
      min: [0, 1, -0.5],
      max: [0.2, 1.6, -0.3],
    });
    expect(audit.handBallLabel.transitions).toEqual([{ frame: 3, t: 0.12, from: 1, to: 0 }]);
    expect(audit.handBallLabel.values).toEqual([0, 1]);
  });

  it("unwraps the hip heading across +-pi", () => {
    const { heading } = auditClip(clip());
    expect(heading.firstRad).toBeCloseTo((3 * Math.PI) / 4, 12);
    expect(heading.lastRad).toBeCloseTo((5 * Math.PI) / 4, 12);
    expect(heading.netRad).toBeCloseTo(Math.PI / 2, 12);
    expect(heading.maxStepRad).toBeCloseTo(Math.PI / 8, 12);
    expect(heading.hipSpanXZ.min).toBeCloseTo(0.2, 12);
  });

  it("reports timing spread against the declared fps", () => {
    const jittered = clip();
    const frames = jittered.frames.map((f, i) => (i === 2 ? { ...f, t: f.t + 0.005 } : f));
    const audit = auditClip({ ...jittered, frames });
    expect(audit.timing.maxAbsDeviation).toBeCloseTo(0.005, 12);
    expect(audit.timing.dt.max).toBeCloseTo(0.045, 12);
  });

  it("matches raw z-up rows to the clip: distances kept, declared rotation exact", () => {
    const source = clip();
    const pt = rawSource(source);
    const result = checkRaw(withHashes(source, pt), pt, RIG, LAYOUT);
    expect(result.storage).toEqual({
      member: "archive/data/0",
      bytes: 5 * 65 * 4,
      width: 65,
      rows: 5,
    });
    expect(result.pairwise.pairsPerFrame).toBe(171);
    expect(result.pairwise.maxAbsDiff).toBeLessThan(1e-6);
    expect(result.declaredMap.determinant).toBe(1);
    expect(result.declaredMap.maxCoordinateError).toBeLessThan(1e-6);
    expect(result.labelMaxAbsDiff).toBe(0);
  });

  it("catches a mirrored source that pairwise distances alone cannot see", () => {
    const source = clip();
    const pt = rawSource(source, (v) => toZUp([-v[0], v[1], v[2]]));
    const result = checkRaw(withHashes(source, pt), pt, RIG, LAYOUT);
    expect(result.pairwise.maxAbsDiff).toBeLessThan(1e-6);
    expect(result.declaredMap.maxCoordinateError).toBeGreaterThan(0.1);
  });

  it("refuses raw files that are not the clip's pinned source", () => {
    const source = clip();
    const pt = rawSource(source);
    expect(() => checkRaw(source, pt, RIG, LAYOUT)).toThrow(/not clip-d0-synthetic's source/);
    expect(() => checkRaw(withHashes(source, pt), pt, RIG, { ...LAYOUT, width: 66 })).toThrow(
      /not rows of 66/,
    );
  });
});

describe("raw torch storage reader", () => {
  it("reads stored members, checks CRC and refuses compressed ones", () => {
    const zip = storedZip([["a/data/0", Buffer.from([1, 2, 3, 4])]]);
    expect(zipMembers(zip).map((m) => [m.name, m.size])).toEqual([["a/data/0", 4]]);
    const corrupt = Buffer.from(zip);
    const first = 30 + "a/data/0".length;
    corrupt[first] = corrupt[first]! ^ 0xff;
    expect(() => zipMembers(corrupt)).toThrow(/CRC/);
    expect(() => zipMembers(storedZip([["a/data/0", Buffer.from([1])]], 8))).toThrow(/method 8/);
  });

  it("lists rig bodies in document order, skipping comments", () => {
    expect(rigBodyNames(RIG.toString())).toEqual(RIG_ORDER.map(rigName));
    expect(rigName("leftShoulder")).toBe("L_Shoulder");
    expect(rigName("pelvis")).toBe("Pelvis");
  });

  it("decodes an all-zero row as a missing frame", () => {
    const pt = storedZip([["x/data/0", new Uint8Array(2 * 65 * 4)]]);
    expect(decodeRaw(pt, RIG.toString(), LAYOUT).frames).toEqual([null, null]);
  });
});
