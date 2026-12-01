import {
  JOINT_NAMES,
  type CharacterProfile,
  type Joints,
  type JointName,
  type MotionClip,
  type Vec3,
} from "../../../schema/vnext/contract.js";
import { rigFromProfile } from "../character/geometry.js";

type Side = "left" | "right";
type Bone = { parent: JointName; child: JointName; length: number };
export interface RetargetFrame {
  readonly t: number;
  readonly root: Vec3;
  readonly joints: Joints;
}
export type RetargetResult =
  | { readonly status: "feasible"; readonly frames: readonly RetargetFrame[] }
  | { readonly status: "infeasible" | "unknown"; readonly reason: string };

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec3) => Math.hypot(...a);
const place = (parent: Vec3, sourceDelta: Vec3, length: number): Vec3 | null => {
  const n = norm(sourceDelta);
  return n > 0 ? add(parent, mul(sourceDelta, length / n)) : null;
};
const value = (field: { value: number } | { unknown: string }) =>
  "value" in field ? field.value : null;

export function targetBones(profile: CharacterProfile): Bone[] | null {
  const rig = rigFromProfile(profile);
  return rig.status === "known" ? rig.bones.map((bone) => ({ ...bone })) : null;
}

function solveKnee(
  hip: Vec3,
  ankle: Vec3,
  sourceKnee: Vec3,
  thigh: number,
  shank: number,
): Vec3 | null {
  const span = sub(ankle, hip);
  const d = norm(span);
  if (d > thigh + shank + 1e-10 || d < Math.abs(thigh - shank) - 1e-10 || d === 0) return null;
  const axis = mul(span, 1 / d);
  const along = (thigh * thigh - shank * shank + d * d) / (2 * d);
  const bend = sub(sub(sourceKnee, hip), mul(axis, dot(sub(sourceKnee, hip), axis)));
  const bendLength = norm(bend);
  if (bendLength === 0) return null;
  const height = Math.sqrt(Math.max(0, thigh * thigh - along * along));
  return add(add(hip, mul(axis, along)), mul(bend, height / bendLength));
}

export function retarget(
  clip: MotionClip,
  profile: CharacterProfile,
  variant: "raw" | "uniform" | "bones",
  options: { readonly lockFeet?: boolean } = {},
): RetargetResult {
  if (variant !== "bones") {
    let factor = 1;
    if (variant === "uniform") {
      const stature = value(profile.geometry.stature);
      if (stature === null || !Number.isFinite(stature) || stature <= 0)
        return { status: "unknown", reason: "target stature is unknown or nonpositive" };
      const source = clip.frames[0]!.joints;
      // First-frame joint extent is a diagnostic proxy, not measured standing stature.
      const sourceHeight =
        Math.max(...JOINT_NAMES.map((joint) => source[joint][1])) -
        Math.min(...JOINT_NAMES.map((joint) => source[joint][1]));
      if (!Number.isFinite(sourceHeight) || sourceHeight <= 0)
        return { status: "infeasible", reason: "source stature cannot be inferred" };
      factor = stature / sourceHeight;
      if (!Number.isFinite(factor) || factor <= 0)
        return { status: "infeasible", reason: "uniform scale is not finite and positive" };
    }
    return {
      status: "feasible",
      frames: clip.frames.map((frame) => ({
        t: frame.t,
        root: mul(frame.sourceRoot, factor),
        joints: Object.fromEntries(
          JOINT_NAMES.map((joint) => [joint, mul(frame.joints[joint], factor)]),
        ) as Joints,
      })),
    };
  }
  const bones = targetBones(profile);
  if (!bones)
    return { status: "unknown", reason: "target segment geometry is unknown or nonpositive" };
  const source = clip.frames[0]!.joints;
  const sourceLeg =
    (norm(sub(source.leftHip, source.leftKnee)) +
      norm(sub(source.leftKnee, source.leftAnkle)) +
      (norm(sub(source.rightHip, source.rightKnee)) +
        norm(sub(source.rightKnee, source.rightAnkle)))) /
    2;
  const targetLeg =
    bones
      .filter((bone) => bone.child.endsWith("Knee") || bone.child.endsWith("Ankle"))
      .reduce((sum, bone) => sum + bone.length, 0) / 2;
  if (sourceLeg <= 0) return { status: "infeasible", reason: "source leg length is zero" };
  if (!Number.isFinite(sourceLeg))
    return { status: "infeasible", reason: "source leg length is nonfinite" };
  const rootScale = targetLeg / sourceLeg;
  if (!Number.isFinite(rootScale) || rootScale <= 0)
    return { status: "infeasible", reason: "bone root scale is not finite and positive" };
  const locked: Partial<Record<Side, { ankle: Vec3; toe: Vec3 }>> = {};
  const frames: RetargetFrame[] = [];
  for (const frame of clip.frames) {
    const root: Vec3 = [frame.sourceRoot[0], frame.sourceRoot[1] * rootScale, frame.sourceRoot[2]];
    const joints = {
      pelvis: add(root, mul(sub(frame.joints.pelvis, frame.sourceRoot), rootScale)),
    } as Record<JointName, Vec3>;
    for (const bone of bones) {
      if (bone.child === "rightShoulder" || bone.child === "rightHip") {
        const shoulder = bone.child === "rightShoulder";
        const center = shoulder ? joints.chest : joints.pelvis;
        const leftName = shoulder ? "leftShoulder" : "leftHip";
        const rightName = bone.child;
        const sourceCenter = shoulder ? frame.joints.chest : frame.joints.pelvis;
        const midpoint = mul(add(frame.joints[leftName], frame.joints[rightName]), 0.5);
        const lateral = sub(frame.joints[rightName], frame.joints[leftName]);
        const width = norm(lateral);
        if (width === 0)
          return {
            status: "infeasible",
            reason: `zero source width for ${rightName} at ${frame.t}s`,
          };
        const targetMidpoint = add(center, mul(sub(midpoint, sourceCenter), rootScale));
        joints[leftName] = add(targetMidpoint, mul(lateral, -bone.length / (2 * width)));
        joints[rightName] = add(targetMidpoint, mul(lateral, bone.length / (2 * width)));
        continue;
      }
      const next = place(
        joints[bone.parent],
        sub(frame.joints[bone.child], frame.joints[bone.parent]),
        bone.length,
      );
      if (!next)
        return {
          status: "infeasible",
          reason: `zero source direction for ${bone.child} at ${frame.t}s`,
        };
      joints[bone.child] = next;
    }
    for (const side of ["left", "right"] as const) {
      if (options.lockFeet === false || frame.feet[side].state !== "planted") {
        delete locked[side];
        continue;
      }
      const hip = joints[`${side}Hip`];
      const kneeName = `${side}Knee` as const;
      const ankleName = `${side}Ankle` as const;
      const toeName = `${side}Toe` as const;
      locked[side] ??= { ankle: joints[ankleName], toe: joints[toeName] };
      const thigh = bones.find((bone) => bone.child === kneeName)!.length;
      const shank = bones.find((bone) => bone.child === ankleName)!.length;
      const knee = solveKnee(hip, locked[side].ankle, frame.joints[kneeName], thigh, shank);
      if (!knee)
        return {
          status: "infeasible",
          reason: `${side} planted foot beyond leg reach at ${frame.t}s`,
        };
      joints[kneeName] = knee;
      joints[ankleName] = locked[side].ankle;
      joints[toeName] = locked[side].toe;
    }
    frames.push({ t: frame.t, root, joints: joints as Joints });
  }
  return { status: "feasible", frames };
}

export interface Residuals {
  readonly boneError: Readonly<Record<string, number>>;
  readonly maxBoneError: number;
  readonly plantedDrift: number;
  readonly rootVelocityRatio: number | null;
  readonly maxJointJump: number;
  readonly hasNaN: boolean;
  readonly durationEqual: boolean;
}

export function residuals(
  clip: MotionClip,
  frames: readonly RetargetFrame[],
  profile: CharacterProfile,
): Residuals {
  const bones = targetBones(profile);
  if (!bones) throw new Error("target segment geometry is unknown");
  const errors: Record<string, number> = Object.fromEntries(bones.map((bone) => [bone.child, 0]));
  let drift = 0,
    jump = 0,
    sourceTravel = 0,
    targetTravel = 0;
  const anchors: Partial<Record<Side, { ankle: Vec3; toe: Vec3 }>> = {};
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i]!;
    for (const bone of bones)
      errors[bone.child] = Math.max(
        errors[bone.child]!,
        Math.abs(norm(sub(frame.joints[bone.child], frame.joints[bone.parent])) - bone.length),
      );
    for (const side of ["left", "right"] as const) {
      if (clip.frames[i]!.feet[side].state !== "planted") {
        delete anchors[side];
        continue;
      }
      const ankle = frame.joints[`${side}Ankle`],
        toe = frame.joints[`${side}Toe`];
      anchors[side] ??= { ankle, toe };
      drift = Math.max(
        drift,
        norm(sub(ankle, anchors[side].ankle)),
        norm(sub(toe, anchors[side].toe)),
      );
    }
    if (i === 0) continue;
    sourceTravel += norm(sub(clip.frames[i]!.sourceRoot, clip.frames[i - 1]!.sourceRoot));
    targetTravel += norm(sub(frame.root, frames[i - 1]!.root));
    for (const joint of JOINT_NAMES)
      jump = Math.max(jump, norm(sub(frame.joints[joint], frames[i - 1]!.joints[joint])));
  }
  return {
    boneError: errors,
    maxBoneError: Math.max(...Object.values(errors)),
    plantedDrift: drift,
    rootVelocityRatio: sourceTravel > 0 ? targetTravel / sourceTravel : null,
    maxJointJump: jump,
    hasNaN: frames.some(
      (frame) =>
        ![...frame.root, ...JOINT_NAMES.flatMap((joint) => frame.joints[joint])].every(
          Number.isFinite,
        ),
    ),
    durationEqual:
      frames.length === clip.frames.length &&
      frames.every((frame, i) => frame.t === clip.frames[i]!.t),
  };
}
