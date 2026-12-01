import { readFileSync } from "node:fs";
import {
  JOINT_NAMES,
  MotionClip,
  type JointName,
  type Joints,
  type Vec3,
} from "../../schema/vnext/contract.ts";
import { decodeRaw, gitBlobSha1, LAYOUTS, type Layout, zUpToYUp } from "./raw.ts";

// Usage: node tools/motion/audit.ts <clip.json> [<source.pt> <rig.xml>]. Prints JSON.
// The bones render/figure.ts draws, in its applyFrame order; audit.test.ts checks the match.
export const RENDER_BONES = [
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["leftAnkle", "leftToe"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
  ["rightAnkle", "rightToe"],
  ["leftShoulder", "rightShoulder"],
  ["leftHip", "rightHip"],
  ["pelvis", "chest"],
  ["chest", "head"],
] as const satisfies readonly (readonly [JointName, JointName])[];
const FOOT_JOINTS = ["leftAnkle", "rightAnkle", "leftToe", "rightToe"] as const;

export interface Sample {
  readonly t: number;
  readonly root: Vec3;
  readonly joints: Joints;
  readonly ball: Vec3 | null;
  readonly label: number | null;
}

export const dist = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const stats = (values: readonly number[]) => {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return { min: Math.min(...values), max: Math.max(...values), mean, std: Math.sqrt(variance) };
};

// Yaw as render/frame.ts rotate(): 0 faces -z with anatomical right along +x.
export const hipYaw = (j: Joints): number =>
  Math.atan2(j.leftHip[2] - j.rightHip[2], j.rightHip[0] - j.leftHip[0]);
export const unwrap = (angles: readonly number[]): number[] => {
  const out: number[] = [];
  for (const angle of angles) {
    const previous = out.at(-1);
    out.push(
      previous === undefined
        ? angle
        : previous + Math.atan2(Math.sin(angle - previous), Math.cos(angle - previous)),
    );
  }
  return out;
};

export const auditSamples = (samples: readonly Sample[], declaredFps: number | null) => {
  const dts = samples.slice(1).map((s, i) => s.t - samples[i]!.t);
  const expectedDt = declaredFps === null ? null : 1 / declaredFps;
  const yaw = unwrap(samples.map((s) => hipYaw(s.joints)));
  const footMinY = Object.fromEntries(
    FOOT_JOINTS.map((j) => [j, Math.min(...samples.map((s) => s.joints[j][1]))]),
  );
  const balls = samples.flatMap((s) => (s.ball === null ? [] : [s.ball]));
  const axis = (k: number, pick: (...v: number[]) => number) => pick(...balls.map((b) => b[k]!));
  return {
    frames: samples.length,
    durationSeconds: samples.at(-1)!.t - samples[0]!.t,
    timing: {
      declaredFps,
      expectedDt,
      dt: stats(dts),
      maxAbsDeviation:
        expectedDt === null ? null : Math.max(...dts.map((dt) => Math.abs(dt - expectedDt))),
    },
    bones: Object.fromEntries(
      RENDER_BONES.map(([a, b]) => [
        `${a}-${b}`,
        stats(samples.map((s) => dist(s.joints[a], s.joints[b]))),
      ]),
    ),
    rootToPelvis: stats(samples.map((s) => dist(s.root, s.joints.pelvis))),
    floor: { minY: footMinY, estimate: Math.min(...Object.values(footMinY)) },
    heading: {
      firstRad: yaw[0]!,
      lastRad: yaw.at(-1)!,
      minRad: Math.min(...yaw),
      maxRad: Math.max(...yaw),
      netRad: yaw.at(-1)! - yaw[0]!,
      maxStepRad: Math.max(...yaw.slice(1).map((y, i) => Math.abs(y - yaw[i]!))),
      hipSpanXZ: stats(
        samples.map((s) =>
          Math.hypot(
            s.joints.rightHip[0] - s.joints.leftHip[0],
            s.joints.rightHip[2] - s.joints.leftHip[2],
          ),
        ),
      ),
      series: samples.map((s, i) => [s.t, yaw[i]!]),
    },
    ball:
      balls.length === 0
        ? null
        : {
            frames: balls.length,
            nullFrames: samples.length - balls.length,
            min: [0, 1, 2].map((k) => axis(k, Math.min)),
            max: [0, 1, 2].map((k) => axis(k, Math.max)),
          },
    handBallLabel: {
      first: samples[0]!.label,
      values: [...new Set(samples.map((s) => s.label))].sort((a, b) => (a ?? -1) - (b ?? -1)),
      transitions: samples.flatMap((s, i) =>
        i > 0 && s.label !== samples[i - 1]!.label
          ? [{ frame: i, t: s.t, from: samples[i - 1]!.label, to: s.label }]
          : [],
      ),
    },
  };
};

const determinant = (a: Vec3, b: Vec3, c: Vec3): number =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) -
  b[0] * (a[1] * c[2] - a[2] * c[1]) +
  c[0] * (a[1] * b[2] - a[2] * b[1]);

// Raw z-up source rows against the normalized clip: same file, same geometry, declared map exact.
export const checkRaw = (clip: MotionClip, pt: Uint8Array, rig: Uint8Array, layout: Layout) => {
  const motionBlobSha1 = gitBlobSha1(pt);
  const rigBlobSha1 = gitBlobSha1(rig);
  if (motionBlobSha1 !== clip.source.blobSha1 || rigBlobSha1 !== clip.source.rigBlobSha1)
    throw new Error(`raw files are not ${clip.id}'s source (${motionBlobSha1}, ${rigBlobSha1})`);
  const raw = decodeRaw(pt, new TextDecoder().decode(rig), layout);
  if (raw.frames.length !== clip.frames.length)
    throw new Error(`source has ${raw.frames.length} rows, clip has ${clip.frames.length} frames`);
  let pairwise = 0;
  let coordinate = 0;
  let label = 0;
  let points = 0;
  for (const [i, frame] of clip.frames.entries()) {
    const source = raw.frames[i] ?? null;
    if (source === null || frame.ball === null || frame.sourceHandBallContact === null)
      throw new Error(`frame ${i}: empty source row or missing ball or label`);
    const src = [source.root, ...JOINT_NAMES.map((j) => source.joints[j]), source.ball];
    const norm = [frame.sourceRoot, ...JOINT_NAMES.map((j) => frame.joints[j]), frame.ball];
    points = src.length;
    for (const [a, point] of src.entries()) {
      const mapped = zUpToYUp(point);
      for (const k of [0, 1, 2])
        coordinate = Math.max(coordinate, Math.abs(mapped[k]! - norm[a]![k]!));
      for (let b = a + 1; b < src.length; b += 1)
        pairwise = Math.max(pairwise, Math.abs(dist(point, src[b]!) - dist(norm[a]!, norm[b]!)));
    }
    label = Math.max(label, Math.abs(frame.sourceHandBallContact - source.label));
  }
  return {
    motionBlobSha1,
    rigBlobSha1,
    storage: { member: raw.member, bytes: raw.bytes, width: raw.width, rows: raw.frames.length },
    pairwise: { points, pairsPerFrame: (points * (points - 1)) / 2, maxAbsDiff: pairwise },
    declaredMap: {
      map: "z-up (x, y, z) to y-up (x, z, -y)",
      determinant: determinant(zUpToYUp([1, 0, 0]), zUpToYUp([0, 1, 0]), zUpToYUp([0, 0, 1])),
      maxCoordinateError: coordinate,
    },
    labelMaxAbsDiff: label,
  };
};

export const auditClip = (clip: MotionClip, source: ReturnType<typeof checkRaw> | null = null) => ({
  id: clip.id,
  kind: clip.kind,
  rights: clip.rights.status,
  ...auditSamples(
    clip.frames.map((f) => ({
      t: f.t,
      root: f.sourceRoot,
      joints: f.joints,
      ball: f.ball,
      label: f.sourceHandBallContact,
    })),
    clip.source.declaredFps,
  ),
  source,
});

if (import.meta.main) {
  const [clipPath, ptPath, rigPath] = process.argv.slice(2);
  if (clipPath === undefined || (ptPath === undefined) !== (rigPath === undefined))
    throw new Error("usage: node tools/motion/audit.ts <clip.json> [<source.pt> <rig.xml>]");
  const clip = MotionClip.parse(JSON.parse(readFileSync(clipPath, "utf8")));
  const layout = LAYOUTS[clip.source.repo ?? ""];
  if (ptPath !== undefined && layout === undefined)
    throw new Error(`no column layout for ${clip.source.repo}`);
  const source =
    ptPath === undefined || rigPath === undefined || layout === undefined
      ? null
      : checkRaw(clip, readFileSync(ptPath), readFileSync(rigPath), layout);
  console.log(JSON.stringify(auditClip(clip, source), null, 2));
}
