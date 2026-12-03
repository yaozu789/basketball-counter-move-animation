import { lstatSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { z } from "zod";
import {
  JOINT_NAMES,
  MotionClip,
  Vec3,
  VNEXT_CONTRACT_VERSION,
} from "../../schema/vnext/contract.ts";

// Usage: node tools/motion/import-d0.ts <in.json> <out.json>. The clip id is the output file name.
const EXTRACTOR =
  "extract_motion.py (sha256 bbe2d792b88eab1213987ee5bb19bdc9e793072fc15d33da9ab11de910b495fc)";

// What the pinned D0 extractor writes ("d0-inspection-v1"). Strict, so no field is dropped unseen.
const D0Frame = z.strictObject({
  t: z.number().finite().nonnegative(),
  sourceRoot: Vec3,
  rootAxisAngle: Vec3,
  joints: z.strictObject(Object.fromEntries(JOINT_NAMES.map((name) => [name, Vec3]))),
  ballCenter: Vec3,
  sourceHandBallContact: z.number().finite(),
  footContacts: z.null(),
  ballOwner: z.null(),
  sourceRootVelocity: Vec3.nullable(),
});
export const D0Inspection = z
  .strictObject({
    format: z.literal("d0-inspection-v1"),
    source: z.strictObject({
      repo: z.string().min(1),
      commit: z.string().min(1),
      motion: z.string().min(1),
      motion_sha: z.string().min(1),
      rig: z.string().min(1),
      rig_sha: z.string().min(1),
      frames: z.number().int().positive(),
      width: z.number().int().positive(),
      fps: z.number().positive(),
      body: z.number().int().nonnegative(),
      nbody: z.number().int().positive(),
      ball: z.number().int().nonnegative(),
      contact: z.number().int().nonnegative(),
    }),
    coordinateTransform: z.string().min(1),
    rightsStatus: z.string().min(1),
    frames: z.array(D0Frame).min(2),
    metrics: z.unknown(),
  })
  .refine((d0) => d0.frames.length === d0.source.frames, "frame count differs from source.frames");
type D0Inspection = z.infer<typeof D0Inspection>;

// Rights as read at each pinned commit (docs/vnext/contract-01.md). Unlisted sources are refused.
const SOURCES: Readonly<
  Record<string, { kind: MotionClip["kind"]; rights: MotionClip["rights"]; writer: string }>
> = {
  "wyhuai/PhysHOI@6095c605e22bd01f78ed356e8b08250edf3c5da6": {
    kind: "human-reference",
    writer: EXTRACTOR,
    rights: {
      status: "private-eval",
      license: "NVIDIA License (PhysHOI LICENSE.txt): non-commercial, research or evaluation only",
      notes:
        "Read at the pinned commit. Keep outside the repo (DECISIONS V-3); never commit, bundle or attach it or any derivative.",
    },
  },
  "wyhuai/SkillMimic@75e9646d8618308d6d4783734c39a31b16e7650e": {
    kind: "human-reference",
    writer: EXTRACTOR,
    rights: {
      status: "private-eval",
      license:
        "Apache-2.0 (SkillMimic LICENSE, repository-wide; README names no separate dataset license)",
      notes:
        "Read at the pinned commit. Performer and body-model rights unconfirmed. Keep outside the repo (DECISIONS V-3).",
    },
  },
  "synthetic@none": {
    kind: "synthetic",
    writer: "hand-authored fixture",
    rights: {
      status: "synthetic",
      license: "project-original",
      notes: "Hand-authored d0-inspection-v1 test geometry, not human motion.",
    },
  },
};

const extractorSteps = ({ source }: D0Inspection): string[] => [
  `${EXTRACTOR}: read zip member data/0 of ${source.motion} (git blob ${source.motion_sha}) as ${source.frames}x${source.width} little-endian float32; nothing unpickled`,
  `${EXTRACTOR}: 17 of ${source.nbody} bodies of ${source.rig} (git blob ${source.rig_sha}) by name: Pelvis, Chest, Head, L_/R_ Shoulder, Elbow, Wrist, Hip, Knee, Ankle, Toe`,
  `${EXTRACTOR}: z-up (x, y, z) to y-up (x, z, -y) on root position, root axis-angle, bodies and ball`,
  `${EXTRACTOR}: t = frame index / ${source.fps}; the fps is pinned in the extractor, the tensor stores no times`,
];
const IMPORT_STEPS = [
  "import-d0: t, sourceRoot, joints, ballCenter (as ball) and sourceHandBallContact copied unchanged; no resampling, rounding, rotation or court placement",
  "import-d0: footContacts null to per-foot {unknown, unknown}; ballOwner null to {kind: unknown}",
  "import-d0: dropped rootAxisAngle, sourceRootVelocity, metrics and the source column layout (no contract field)",
];
const UNKNOWN_FOOT = { state: "unknown", source: "unknown" } as const;

export const importD0 = (input: unknown, id: string): MotionClip => {
  const d0 = D0Inspection.parse(input);
  const known = SOURCES[`${d0.source.repo}@${d0.source.commit}`];
  if (known === undefined)
    throw new Error(`no rights record for ${d0.source.repo}@${d0.source.commit}; add one first`);
  return MotionClip.parse({
    contractVersion: VNEXT_CONTRACT_VERSION,
    id,
    label: `${d0.source.repo} ${d0.source.motion} @ ${d0.source.commit.slice(0, 7)}`,
    kind: known.kind,
    source: {
      repo: d0.source.repo,
      commit: d0.source.commit,
      path: d0.source.motion,
      blobSha1: d0.source.motion_sha,
      rigPath: d0.source.rig,
      rigBlobSha1: d0.source.rig_sha,
      declaredFps: d0.source.fps,
    },
    rights: known.rights,
    actors: ["subject"],
    transforms: [
      `${known.writer}: ${d0.coordinateTransform}`,
      ...(known.writer === EXTRACTOR ? extractorSteps(d0) : []),
      ...IMPORT_STEPS,
    ],
    frames: d0.frames.map((frame) => ({
      t: frame.t,
      sourceRoot: frame.sourceRoot,
      joints: frame.joints,
      ball: frame.ballCenter,
      sourceHandBallContact: frame.sourceHandBallContact,
      feet: { left: UNKNOWN_FOOT, right: UNKNOWN_FOOT },
      ballOwner: { kind: "unknown" },
    })),
  });
};

// Matches by device and inode, so case and firmlink aliases of the repo path still count.
const isInside = (realDir: string, repoRoot: string): boolean => {
  const root = statSync(repoRoot);
  for (let dir = realDir; ; dir = dirname(dir)) {
    const here = statSync(dir);
    if (here.dev === root.dev && here.ino === root.ino) return true;
    if (dirname(dir) === dir) return false;
  }
};

// Never writes through a link; a private-eval clip only outside the repository (DECISIONS V-3).
export const writeClip = (outPath: string, clip: MotionClip, repoRoot: string): void => {
  const abs = resolve(outPath);
  const dir = realpathSync(dirname(abs));
  const target = join(dir, basename(abs));
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (existing !== undefined && !(existing.isFile() && existing.nlink === 1))
    throw new Error(`refusing to write through a link or over a non-file: ${target}`);
  if (clip.rights.status === "private-eval" && isInside(dir, repoRoot))
    throw new Error(`refusing to write private-eval clip ${clip.id} inside the repo: ${target}`);
  writeFileSync(target, JSON.stringify(clip) + "\n");
};

if (import.meta.main) {
  const [inPath, outPath] = process.argv.slice(2);
  if (inPath === undefined || outPath === undefined)
    throw new Error("usage: node tools/motion/import-d0.ts <in.json> <out.json>");
  const clip = importD0(JSON.parse(readFileSync(inPath, "utf8")), basename(outPath, ".json"));
  writeClip(outPath, clip, join(import.meta.dirname, "../.."));
  console.log(`${clip.id}: ${clip.frames.length} frames, ${clip.rights.status} -> ${outPath}`);
}
