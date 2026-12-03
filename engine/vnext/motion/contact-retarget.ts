import {
  JOINT_NAMES,
  type CharacterProfile,
  type JointName,
  type Joints,
  type MotionClip,
  type Vec3,
} from "../../../schema/vnext/contract.js";
import { rigFromProfile } from "../character/geometry.js";
import { retarget, targetBones, type RetargetFrame } from "./retarget.js";
import {
  add,
  sub,
  mul,
  norm,
  finite,
  projectShift,
  solveLeg,
  smoothShifts,
  blendDirection,
  type ReachBall,
} from "./contact-geometry.js";
type Side = "left" | "right";
export type AcceptedContact = Readonly<
  {
    side: Side;
    start: number;
    end: number;
    provenance: "synthetic-authored" | "reviewed-annotation";
    evidence: string;
  } & (
    | {
        region: "full-foot";
        ankle: Vec3;
        toe: Vec3;
      }
    | {
        region: "ankle";
        ankle: Vec3;
      }
    | {
        region: "toe";
        toe: Vec3;
      }
  )
>;
export interface ContactRetargetOptions {
  readonly mode: "fixed" | "projected" | "temporal";
  readonly maxRootShift: number;
  readonly maxGapSeconds: number;
  readonly projectionIterations?: number;
  readonly maxProjectionSweeps?: number;
  readonly temporalPasses?: number;
  readonly velocityWeightSeconds2?: number;
  readonly accelerationWeightSeconds4?: number;
  readonly transitionBlendSeconds?: number;
  readonly maxJointSpeed?: number;
  readonly maxJointAcceleration?: number;
  readonly maxSegmentAngularSpeed?: number;
}
export interface ContactMetrics {
  readonly maxBoneError: number;
  readonly maxAnchorError: number;
  readonly maxRootShift: number;
  readonly maxShiftStep: number;
  readonly maxRootSpeed: number;
  readonly maxRootAcceleration: number;
  readonly maxJointSpeed: number;
  readonly maxJointAcceleration: number;
  readonly maxJointStep: number;
  readonly maxHipSpeed: number;
  readonly maxHipAcceleration: number;
  readonly maxSegmentAngularSpeed: number;
  readonly maxPlantedDrift: number;
  readonly rootEndpointDelta: readonly [number, number];
  readonly jointEndpointDelta: readonly [number, number];
  readonly durationEqual: boolean;
  readonly hasNonfinite: boolean;
}
export type ContactRetargetResult =
  | {
      readonly status: "feasible";
      readonly frames: readonly RetargetFrame[];
      readonly metrics: ContactMetrics;
      readonly shifts: readonly Vec3[];
      readonly temporalConverged: boolean | null;
      readonly projectionSweeps: number;
      readonly continuity: "unchecked" | "partial" | "checked";
      readonly ballConsistency: "unverified";
      readonly accepted: readonly AcceptedContact[];
    }
  | {
      readonly status: "unknown" | "infeasible" | "invalid";
      readonly reason: string;
      readonly frame?: number;
    };
const SIDES = ["left", "right"] as const;
const EPS = 1e-8;
const ZERO: Vec3 = [0, 0, 0];
const invalid = (reason: string): ContactRetargetResult => ({ status: "invalid", reason });
const unknown = (reason: string, frame?: number): ContactRetargetResult =>
  frame === undefined ? { status: "unknown", reason } : { status: "unknown", reason, frame };
const infeasible = (reason: string, frame?: number): ContactRetargetResult =>
  frame === undefined ? { status: "infeasible", reason } : { status: "infeasible", reason, frame };
const validNumber = (x: number) => Number.isFinite(x) && x >= 0;
const distance = (a: Vec3, b: Vec3) => norm(sub(a, b));
const copyVec = (a: Vec3): Vec3 => [a[0], a[1], a[2]];
const cloneContact = (c: AcceptedContact): AcceptedContact => {
  if (c.region === "full-foot")
    return Object.freeze({
      ...c,
      ankle: Object.freeze(copyVec(c.ankle)),
      toe: Object.freeze(copyVec(c.toe)),
    });
  if (c.region === "ankle") return Object.freeze({ ...c, ankle: Object.freeze(copyVec(c.ankle)) });
  return Object.freeze({ ...c, toe: Object.freeze(copyVec(c.toe)) });
};
interface LegTarget {
  side: Side;
  ankle: Vec3;
  toe: Vec3;
  thigh: number;
  shank: number;
  region: AcceptedContact["region"];
}
export function contactRetarget(
  clip: MotionClip,
  profile: CharacterProfile,
  constraints: readonly AcceptedContact[],
  options: ContactRetargetOptions,
): ContactRetargetResult {
  if (
    !options ||
    !["fixed", "projected", "temporal"].includes(options.mode) ||
    !validNumber(options.maxRootShift) ||
    !Number.isFinite(options.maxGapSeconds) ||
    options.maxGapSeconds <= 0
  )
    return invalid("invalid mode, root bound or clock gap");
  const iterations = options.projectionIterations ?? 1024;
  const sweeps = options.maxProjectionSweeps ?? 2000000;
  const budget = { remaining: sweeps };
  const passes = options.temporalPasses ?? 200;
  const vw = options.velocityWeightSeconds2 ?? 0.002;
  const aw = options.accelerationWeightSeconds4 ?? 0.00002;
  const blendSeconds = options.transitionBlendSeconds ?? 0.12;
  if (
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > 4096 ||
    !Number.isInteger(sweeps) ||
    sweeps < 1 ||
    sweeps > 10000000 ||
    !Number.isInteger(passes) ||
    passes < 0 ||
    passes > 2000 ||
    !validNumber(vw) ||
    !validNumber(aw) ||
    !validNumber(blendSeconds) ||
    [options.maxJointSpeed, options.maxJointAcceleration, options.maxSegmentAngularSpeed].some(
      (v) => v !== undefined && !validNumber(v),
    )
  )
    return invalid("invalid numerical budget or diagnostic limits");
  const frames = clip?.frames;
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 10000)
    return invalid("requires 2..10000 samples");
  if (frames.some((f) => !f || !validNumber(f.t))) return invalid("missing or invalid sample time");
  const times = frames.map((f) => f.t);
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]!;
    if (
      !f ||
      !validNumber(f.t) ||
      !finite(f.sourceRoot) ||
      !JOINT_NAMES.every((j) => finite(f.joints?.[j]))
    )
      return invalid(`invalid sample ${i}`);
    if (i > 0 && (!(f.t > times[i - 1]!) || f.t - times[i - 1]! > options.maxGapSeconds))
      return invalid(`clock discontinuity at ${i}; split and explicitly reaccept anchors`);
  }
  let rig: ReturnType<typeof rigFromProfile>;
  try {
    rig = rigFromProfile(profile);
  } catch {
    return unknown("missing profile geometry");
  }
  if (rig.status !== "known") return unknown(`unavailable geometry: ${rig.missing.join(", ")}`);
  if (rig.bones.some((b) => !Number.isFinite(b.length) || b.length <= 0))
    return unknown("nonfinite or nonpositive geometry");
  const lengths = Object.fromEntries(rig.bones.map((b) => [b.child, b.length])) as Record<
    JointName,
    number
  >;
  const baselineBones = targetBones(profile);
  if (
    !baselineBones ||
    baselineBones.length !== rig.bones.length ||
    rig.bones.some(
      (b) =>
        !baselineBones.some(
          (old) => old.parent === b.parent && old.child === b.child && old.length === b.length,
        ),
    )
  )
    return unknown("W1 and W3 geometry disagree; reconcile before use");
  const active: Partial<Record<Side, AcceptedContact>>[] = frames.map(() => ({}));
  const accepted: AcceptedContact[] = [];
  if (!Array.isArray(constraints)) return invalid("accepted constraints must be an array");
  for (const c of constraints as readonly AcceptedContact[]) {
    if (
      !c ||
      !SIDES.includes(c.side) ||
      !["full-foot", "ankle", "toe"].includes(c.region) ||
      !["synthetic-authored", "reviewed-annotation"].includes(c.provenance) ||
      typeof c.evidence !== "string" ||
      !c.evidence.trim()
    )
      return invalid("invalid accepted-contact authority or region");
    if ((c.region === "ankle" && "toe" in c) || (c.region === "toe" && "ankle" in c))
      return invalid("unexpected anchor for region");
    if (
      ("ankle" in c && !finite(c.ankle)) ||
      ("toe" in c && !finite(c.toe)) ||
      (c.region === "full-foot" && (!finite(c.ankle) || !finite(c.toe))) ||
      (c.region === "ankle" && !finite(c.ankle)) ||
      (c.region === "toe" && !finite(c.toe))
    )
      return invalid("invalid anchor");
    const first = times.indexOf(c.start),
      last = times.indexOf(c.end);
    if (first < 0 || last < first)
      return invalid("interval endpoints must be ordered sample timestamps");
    if (
      c.region === "full-foot" &&
      Math.abs(distance(c.ankle, c.toe) - lengths[`${c.side}Toe`]) > EPS
    )
      return infeasible("full-foot anchors contradict target foot length", first);
    const record = cloneContact(c);
    for (let i = first; i <= last; i++) {
      if (active[i]![c.side]) return invalid(`overlapping accepted constraints at sample ${i}`);
      const label = frames[i]!.feet?.[c.side];
      if (
        !label ||
        label.state !== "planted" ||
        !["annotated", "source-label"].includes(label.source)
      )
        return unknown(
          `accepted constraint conflicts with non-authoritative or non-planted sample ${i}`,
          i,
        );
      active[i]![c.side] = record;
    }
    accepted.push(record);
  }
  for (let i = 1; i < frames.length; i++)
    for (const side of SIDES) {
      const a = active[i - 1]![side],
        b = active[i]![side];
      if (
        a &&
        b &&
        a !== b &&
        (("ankle" in a && "ankle" in b && distance(a.ankle, b.ankle) > EPS) ||
          ("toe" in a && "toe" in b && distance(a.toe, b.toe) > EPS))
      )
        return invalid("adjacent accepted intervals change a common anchor without a free sample");
    }
  const stature = profile.geometry.stature;
  if (!stature || !("value" in stature) || !Number.isFinite(stature.value) || stature.value <= 0)
    return unknown("W3 baseline requires known positive stature");
  const base = retarget(clip, profile, "bones", { lockFeet: false });
  if (base.status !== "feasible") return unknown(`unlocked W3 baseline: ${base.reason}`);
  if (base.frames.some((f) => !finite(f.root) || !JOINT_NAMES.every((j) => finite(f.joints[j]))))
    return unknown("nonfinite unlocked W3 output");
  const bound = options.mode === "fixed" ? 0 : options.maxRootShift;
  const targets: LegTarget[][] = [];
  const sets: ReachBall[][] = [];
  for (let i = 0; i < frames.length; i++) {
    const j = base.frames[i]!.joints;
    const legs: LegTarget[] = [];
    const balls: ReachBall[] = [{ center: ZERO, radius: bound }];
    for (const side of SIDES) {
      const c = active[i]![side];
      if (!c) continue;
      const offset = sub(j[`${side}Toe`], j[`${side}Ankle`]);
      const ankle = c.region === "toe" ? sub(c.toe, offset) : c.ankle;
      const toe = c.region === "ankle" ? add(c.ankle, offset) : c.toe;
      const thigh = lengths[`${side}Knee`],
        shank = lengths[`${side}Ankle`];
      const center = sub(ankle, j[`${side}Hip`]);
      const d = norm(center);
      if (d > thigh + shank + bound + EPS || d + bound < Math.abs(thigh - shank) - EPS) {
        return c.region === "toe"
          ? unknown(
              "toe orientation candidate outside reach; alternate heel orientation unsearched",
              i,
            )
          : infeasible("anchor outside bounded leg reach", i);
      }
      legs.push({ side, ankle, toe, thigh, shank, region: c.region });
      balls.push({ center, radius: thigh + shank });
    }
    for (let a = 0; a < balls.length; a++)
      for (let b = a + 1; b < balls.length; b++) {
        if (
          distance(balls[a]!.center, balls[b]!.center) >
          balls[a]!.radius + balls[b]!.radius + EPS
        )
          return legs.some((l) => l.region === "toe")
            ? unknown("disjoint reach for chosen toe orientation", i)
            : infeasible("disjoint outer reach bounds", i);
      }
    targets.push(legs);
    sets.push(balls);
  }
  const shifts: Vec3[] = [];
  for (let i = 0; i < sets.length; i++) {
    const shift = projectShift(ZERO, sets[i]!, iterations, budget);
    if (!shift)
      return unknown(
        budget.remaining <= 0
          ? "projection sweep budget exhausted"
          : "root projection did not converge",
        i,
      );
    shifts.push(shift);
  }
  const temporal =
    options.mode === "temporal"
      ? smoothShifts(shifts, sets, times, iterations, passes, vw, aw, budget)
      : null;
  if (options.mode === "temporal" && !temporal)
    return unknown(
      budget.remaining <= 0
        ? "projection sweep budget exhausted"
        : "temporal projection failed within budget",
    );
  const applied = temporal?.shifts ?? shifts;
  const out: RetargetFrame[] = [];
  const previousBends: Partial<Record<Side, Vec3>> = {};
  for (let i = 0; i < frames.length; i++) {
    const f = base.frames[i]!,
      shift = applied[i]!;
    const joints = Object.fromEntries(
      JOINT_NAMES.map((j) => [j, add(f.joints[j], shift)]),
    ) as Joints;
    for (const side of SIDES) {
      const leg = targets[i]!.find((l) => l.side === side);
      if (!leg) {
        delete previousBends[side];
        continue;
      }
      if (i > 0 && active[i]![side] !== active[i - 1]![side]) delete previousBends[side];
      const hip = joints[`${side}Hip`];
      const hint = sub(f.joints[`${side}Knee`], f.joints[`${side}Hip`]);
      const solution = solveLeg(hip, leg.ankle, hint, leg.thigh, leg.shank, previousBends[side]);
      if (!solution)
        return unknown("inner reach or unresolved knee plane; alternate solution unsearched", i);
      joints[`${side}Knee`] = solution.knee;
      joints[`${side}Ankle`] = copyVec(leg.ankle);
      joints[`${side}Toe`] = copyVec(leg.toe);
      previousBends[side] = solution.bend;
    }
    out.push({ t: f.t, root: add(f.root, shift), joints });
  }
  if (blendSeconds > 0 && !blendFreeRuns(out, active, lengths, blendSeconds))
    return unknown("ambiguous free-leg orientation transition");
  const metrics = measureContactMotion(out, base.frames, clip, rig.bones, accepted);
  if (
    metrics.hasNonfinite ||
    metrics.maxBoneError > EPS ||
    metrics.maxAnchorError > EPS ||
    metrics.maxPlantedDrift > EPS ||
    !metrics.durationEqual ||
    metrics.maxRootShift > bound + EPS
  )
    return unknown("post-solve geometric residual exceeds tolerance");
  if (
    (options.maxJointSpeed !== undefined && metrics.maxJointSpeed > options.maxJointSpeed) ||
    (options.maxJointAcceleration !== undefined &&
      metrics.maxJointAcceleration > options.maxJointAcceleration) ||
    (options.maxSegmentAngularSpeed !== undefined &&
      metrics.maxSegmentAngularSpeed > options.maxSegmentAngularSpeed)
  )
    return unknown(
      "caller-supplied continuity gate exceeded; replan or split at reviewed boundary",
    );
  const checked = [
    options.maxJointSpeed,
    options.maxJointAcceleration,
    options.maxSegmentAngularSpeed,
  ].filter((v) => v !== undefined).length;
  return {
    status: "feasible",
    frames: out,
    metrics,
    shifts: applied,
    temporalConverged: temporal?.converged ?? null,
    projectionSweeps: sweeps - budget.remaining,
    continuity: checked === 0 ? "unchecked" : checked === 3 ? "checked" : "partial",
    ballConsistency: "unverified",
    accepted: Object.freeze(accepted),
  };
}
// Unconstrained samples get soft orientation blending only; accepted samples are never changed.
function blendFreeRuns(
  out: RetargetFrame[],
  active: readonly Partial<Record<Side, AcceptedContact>>[],
  lengths: Record<JointName, number>,
  seconds: number,
): boolean {
  const fade = (dt: number) => {
    const u = Math.max(0, Math.min(1, dt / seconds));
    return 1 - u * u * (3 - 2 * u);
  };
  for (const side of SIDES) {
    const names = [`${side}Hip`, `${side}Knee`, `${side}Ankle`, `${side}Toe`] as const;
    for (let i = 0; i < out.length;) {
      if (active[i]![side]) {
        i++;
        continue;
      }
      const start = i;
      while (i < out.length && !active[i]![side]) i++;
      const left = start > 0 ? out[start - 1] : undefined,
        right = i < out.length ? out[i] : undefined;
      if (!left && !right) continue;
      for (let k = start; k < i; k++) {
        const f = out[k]!,
          joints = { ...f.joints };
        const wl = left ? fade(f.t - left.t) : 0,
          wr = right ? fade(right.t - f.t) : 0;
        if (wl + wr === 0) continue;
        const weight = Math.min(1, wl + wr);
        for (let j = 1; j < names.length; j++) {
          const parent = names[j - 1]!,
            child = names[j]!;
          const source = sub(f.joints[child], f.joints[parent]);
          const a = left ? sub(left.joints[child], left.joints[parent]) : source;
          const b = right ? sub(right.joints[child], right.joints[parent]) : source;
          const boundary = blendDirection(a, b, wr / (wl + wr));
          if (!boundary) return false;
          const direction = blendDirection(source, boundary, weight);
          if (!direction) return false;
          joints[child] = add(joints[parent], mul(direction, lengths[child]));
        }
        out[k] = { ...f, joints };
      }
    }
  }
  return true;
}
export function measureContactMotion(
  frames: readonly RetargetFrame[],
  baseline: readonly RetargetFrame[],
  clip: MotionClip,
  bones: readonly {
    parent: JointName;
    child: JointName;
    length: number;
  }[],
  constraints: readonly AcceptedContact[],
): ContactMetrics {
  let maxBoneError = 0,
    maxAnchorError = 0,
    maxRootShift = 0,
    maxShiftStep = 0,
    maxRootSpeed = 0,
    maxRootAcceleration = 0,
    maxJointSpeed = 0,
    maxJointAcceleration = 0,
    maxJointStep = 0;
  let maxHipSpeed = 0,
    maxHipAcceleration = 0,
    maxSegmentAngularSpeed = 0,
    maxPlantedDrift = 0;
  const runAnchors = new Map<
    AcceptedContact,
    {
      ankle: Vec3;
      toe: Vec3;
    }
  >();
  let priorRootV: Vec3 | undefined,
    priorDt = 0,
    priorShift: Vec3 | undefined;
  const priorJointV: Partial<Record<JointName, Vec3>> = {};
  let hasNonfinite = false;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]!,
      shift = sub(f.root, baseline[i]!.root);
    hasNonfinite ||= !finite(f.root) || !JOINT_NAMES.every((j) => finite(f.joints[j]));
    maxRootShift = Math.max(maxRootShift, norm(shift));
    if (priorShift) maxShiftStep = Math.max(maxShiftStep, distance(shift, priorShift));
    priorShift = shift;
    for (const b of bones)
      maxBoneError = Math.max(
        maxBoneError,
        Math.abs(distance(f.joints[b.parent], f.joints[b.child]) - b.length),
      );
    for (const c of constraints)
      if (f.t >= c.start && f.t <= c.end) {
        const run = runAnchors.get(c) ?? {
          ankle: f.joints[`${c.side}Ankle`],
          toe: f.joints[`${c.side}Toe`],
        };
        runAnchors.set(c, run);
        if ("ankle" in c)
          maxPlantedDrift = Math.max(
            maxPlantedDrift,
            distance(run.ankle, f.joints[`${c.side}Ankle`]),
          );
        if ("toe" in c)
          maxPlantedDrift = Math.max(maxPlantedDrift, distance(run.toe, f.joints[`${c.side}Toe`]));
        if ("ankle" in c)
          maxAnchorError = Math.max(maxAnchorError, distance(f.joints[`${c.side}Ankle`], c.ankle));
        if ("toe" in c)
          maxAnchorError = Math.max(maxAnchorError, distance(f.joints[`${c.side}Toe`], c.toe));
      }
    if (i === 0) continue;
    const p = frames[i - 1]!,
      dt = f.t - p.t;
    const rootV = mul(sub(f.root, p.root), 1 / dt);
    maxRootSpeed = Math.max(maxRootSpeed, norm(rootV));
    if (priorRootV)
      maxRootAcceleration = Math.max(
        maxRootAcceleration,
        (distance(rootV, priorRootV) * 2) / (dt + priorDt),
      );
    for (const name of JOINT_NAMES) {
      const delta = sub(f.joints[name], p.joints[name]),
        v = mul(delta, 1 / dt),
        old = priorJointV[name];
      maxJointStep = Math.max(maxJointStep, norm(delta));
      maxJointSpeed = Math.max(maxJointSpeed, norm(v));
      if (old)
        maxJointAcceleration = Math.max(
          maxJointAcceleration,
          (distance(v, old) * 2) / (dt + priorDt),
        );
      if (name.endsWith("Hip")) {
        maxHipSpeed = Math.max(maxHipSpeed, norm(v));
        if (old)
          maxHipAcceleration = Math.max(
            maxHipAcceleration,
            (distance(v, old) * 2) / (dt + priorDt),
          );
      }
      priorJointV[name] = v;
    }
    for (const b of bones) {
      const a = sub(p.joints[b.child], p.joints[b.parent]),
        c = sub(f.joints[b.child], f.joints[b.parent]);
      const cosine = a.reduce((sum, v, k) => sum + v * c[k]!, 0) / (norm(a) * norm(c));
      maxSegmentAngularSpeed = Math.max(
        maxSegmentAngularSpeed,
        Math.acos(Math.max(-1, Math.min(1, cosine))) / dt,
      );
    }
    priorRootV = rootV;
    priorDt = dt;
  }
  const numbers = [
    maxBoneError,
    maxAnchorError,
    maxRootShift,
    maxShiftStep,
    maxRootSpeed,
    maxRootAcceleration,
    maxJointSpeed,
    maxJointAcceleration,
    maxJointStep,
    maxHipSpeed,
    maxHipAcceleration,
    maxSegmentAngularSpeed,
    maxPlantedDrift,
  ];
  return {
    maxBoneError,
    maxAnchorError,
    maxRootShift,
    maxShiftStep,
    maxRootSpeed,
    maxRootAcceleration,
    maxJointSpeed,
    maxJointAcceleration,
    maxJointStep,
    maxHipSpeed,
    maxHipAcceleration,
    maxSegmentAngularSpeed,
    maxPlantedDrift,
    hasNonfinite: hasNonfinite || !numbers.every(Number.isFinite),
    rootEndpointDelta: [
      distance(frames[0]!.root, baseline[0]!.root),
      distance(frames.at(-1)!.root, baseline.at(-1)!.root),
    ],
    jointEndpointDelta: [0, frames.length - 1].map((i) =>
      Math.max(...JOINT_NAMES.map((j) => distance(frames[i]!.joints[j], baseline[i]!.joints[j]))),
    ) as [number, number],
    durationEqual:
      frames.length === clip.frames.length && frames.every((f, i) => f.t === clip.frames[i]!.t),
  };
}
