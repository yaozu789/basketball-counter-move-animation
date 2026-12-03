import { readFileSync } from "node:fs";
import type { Vec3 } from "../../schema/vnext/contract.ts";
import { auditSamples, dist, hipYaw, type Sample, unwrap } from "./audit.ts";
import { decodeRaw, gitBlobSha1, LAYOUTS, zipMembers, zUpToYUp } from "./raw.ts";

// Usage: node tools/motion/probe.ts <motion.pt> <rig.xml> <layout repo> <fps>. Investigation only.
// Screening thresholds are W2-A01 assumptions for finding candidate windows, not basketball rules.
export const SCREEN = { maxRootSpeed: 0.3, maxAnkleSpeed: 0.3, minSeconds: 0.3 } as const;

const distXZ = (a: Vec3, b: Vec3): number => Math.hypot(b[0] - a[0], b[2] - a[2]);
const speedXZ = (a: Vec3, b: Vec3, dt: number): number => distXZ(a, b) / dt;
const range = (values: readonly number[]): [number, number] => [
  Math.min(...values),
  Math.max(...values),
];
const ANKLE_TOE = { left: ["leftAnkle", "leftToe"], right: ["rightAnkle", "rightToe"] } as const;

// Root travel, foot height, speed and excursion, ball height and ball-to-wrist distance over a run.
const summarize = (run: readonly Sample[], floor: number) => {
  const steps = run.slice(1).map((s, k) => ({ a: run[k]!, b: s, dt: s.t - run[k]!.t }));
  const foot = ([ankle, toe]:
    readonly ["leftAnkle", "leftToe"] | readonly ["rightAnkle", "rightToe"]) => ({
    lowYAboveFloor: range(run.map((s) => Math.min(s.joints[ankle][1], s.joints[toe][1]) - floor)),
    maxSpeedXZ: Math.max(
      0,
      ...steps.map((p) => speedXZ(p.a.joints[ankle], p.b.joints[ankle], p.dt)),
    ),
    maxExcursionXZ: Math.max(...run.map((s) => distXZ(run[0]!.joints[ankle], s.joints[ankle]))),
  });
  const yaw = unwrap(run.map((s) => hipYaw(s.joints)));
  return {
    seconds: run.at(-1)!.t - run[0]!.t,
    rootTravelXZ: distXZ(run[0]!.root, run.at(-1)!.root),
    rootPathXZ: steps.reduce((sum, p) => sum + distXZ(p.a.root, p.b.root), 0),
    rootMaxSpeedXZ: Math.max(0, ...steps.map((p) => speedXZ(p.a.root, p.b.root, p.dt))),
    headingNetRad: yaw.at(-1)! - yaw[0]!,
    feet: { left: foot(ANKLE_TOE.left), right: foot(ANKLE_TOE.right) },
    ballY: range(run.flatMap((s) => (s.ball === null ? [] : [s.ball[1]]))),
    ballToNearestWrist: range(
      run.flatMap((s) =>
        s.ball === null
          ? []
          : [Math.min(dist(s.ball, s.joints.leftWrist), dist(s.ball, s.joints.rightWrist))],
      ),
    ),
  };
};

// Per run of one raw hand-ball label, plus its longest window that passes SCREEN.
export const labelSegments = (samples: readonly Sample[], floor: number) => {
  const runs: [number, number][] = [];
  for (const [i, s] of samples.entries())
    if (i === 0 || s.label !== samples[i - 1]!.label) runs.push([i, i]);
    else runs.at(-1)![1] = i;
  return runs.map(([from, to]) => {
    const still = samples.slice(from, to).map((a, k) => {
      const b = samples[from + k + 1]!;
      const dt = b.t - a.t;
      return (
        speedXZ(a.root, b.root, dt) <= SCREEN.maxRootSpeed &&
        speedXZ(a.joints.leftAnkle, b.joints.leftAnkle, dt) <= SCREEN.maxAnkleSpeed &&
        speedXZ(a.joints.rightAnkle, b.joints.rightAnkle, dt) <= SCREEN.maxAnkleSpeed
      );
    });
    let best: [number, number] | null = null;
    for (let start = 0, end = 0; start < still.length; start = Math.max(end, start + 1)) {
      end = start;
      while (end < still.length && still[end]) end += 1;
      const span = samples[from + end]!.t - samples[from + start]!.t;
      if (
        end > start &&
        span >= SCREEN.minSeconds &&
        (best === null || end - start > best[1] - best[0])
      )
        best = [from + start, from + end];
    }
    return {
      label: samples[from]!.label,
      frames: [from, to],
      t: [samples[from]!.t, samples[to]!.t],
      ...summarize(samples.slice(from, to + 1), floor),
      longestStillWindow:
        best === null
          ? null
          : {
              frames: best,
              t: [samples[best[0]]!.t, samples[best[1]]!.t],
              ...summarize(samples.slice(best[0], best[1] + 1), floor),
            },
    };
  });
};

if (import.meta.main) {
  const [ptPath, rigPath, repo, fpsText] = process.argv.slice(2);
  const layout = LAYOUTS[repo ?? ""];
  const fps = Number(fpsText);
  if (ptPath === undefined || rigPath === undefined || layout === undefined || !(fps > 0))
    throw new Error("usage: node tools/motion/probe.ts <motion.pt> <rig.xml> <layout repo> <fps>");
  const pt = readFileSync(ptPath);
  const rig = readFileSync(rigPath);
  const members = zipMembers(pt).map((m) => ({ name: m.name, size: m.size }));
  const storage = members.find((m) => m.name.endsWith("/data/0"));
  const layoutCheck = {
    width: layout.width,
    storageBytes: storage?.size ?? null,
    rowsIfWidth: storage === undefined ? null : storage.size / (layout.width * 4),
  };
  const raw = decodeRaw(pt, rig.toString(), layout);
  const samples: Sample[] = raw.frames.flatMap((f, i) =>
    f === null
      ? []
      : [
          {
            t: i / fps,
            root: zUpToYUp(f.root),
            joints: Object.fromEntries(
              Object.entries(f.joints).map(([name, v]) => [name, zUpToYUp(v)]),
            ) as Sample["joints"],
            ball: zUpToYUp(f.ball),
            label: f.label,
          },
        ],
  );
  const { heading, ...audit } = auditSamples(samples, fps);
  console.log(
    JSON.stringify(
      {
        file: { bytes: pt.length, gitBlobSha1: gitBlobSha1(pt), rigGitBlobSha1: gitBlobSha1(rig) },
        members,
        layoutCheck,
        zeroRows: raw.frames.length - samples.length,
        timeBase: `t = row index / ${fps} (fps from the repo config, not stored in the file)`,
        screen: SCREEN,
        audit: { ...audit, heading: { ...heading, series: undefined } },
        segments: labelSegments(samples, audit.floor.estimate),
      },
      null,
      2,
    ),
  );
}
