import type { JointName } from "./frame.ts";
import { TOP_SPOT } from "./spot-map.ts";
import type {
  ActorDescriptor,
  ClipFrameData,
  ClipPlacement,
  Joints,
  MotionClipData,
  PlaybackProvider,
  ProviderFrame,
  ProviderPlayerFrame,
  ProviderStatus,
  Vec3,
} from "./provider-types.ts";

const VNEXT_CONTRACT_VERSION = "0.1.0";
const JOINT_KEYS = [
  "pelvis",
  "chest",
  "head",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
  "leftToe",
  "rightToe",
] as const;

const mix = (a: number, b: number, amount: number): number => a + (b - a) * amount;
const mixVec = (a: Vec3, b: Vec3, amount: number): Vec3 => [
  mix(a[0], b[0], amount),
  mix(a[1], b[1], amount),
  mix(a[2], b[2], amount),
];

const rotateY = (point: Vec3, yaw: number): Vec3 => {
  const cosine = Math.cos(yaw);
  const sine = Math.sin(yaw);
  return [point[0] * cosine + point[2] * sine, point[1], -point[0] * sine + point[2] * cosine];
};

const applyPlacement = (point: Vec3, placement: ClipPlacement): Vec3 => {
  const rotated = rotateY(point, placement.yaw);
  return [rotated[0] + placement.offsetX, rotated[1], rotated[2] + placement.offsetZ];
};

const floorReferenceY = (frames: readonly ClipFrameData[]): number => {
  let minY = Number.POSITIVE_INFINITY;
  for (const frame of frames) {
    for (const key of ["leftAnkle", "rightAnkle", "leftToe", "rightToe"] as const) {
      minY = Math.min(minY, frame.joints[key][1]);
    }
  }
  return minY;
};

/** Hip-line heading; matches render/frame.ts rotate (yaw 0 faces -z, right at +x). */
export const headingFromHips = (joints: Joints): number | null => {
  const deltaX = joints.rightHip[0] - joints.leftHip[0];
  const deltaZ = joints.rightHip[2] - joints.leftHip[2];
  const span = Math.hypot(deltaX, deltaZ);
  if (span < 0.02) return null;
  return Math.atan2(-deltaZ, deltaX);
};

const interpolateJoints = (a: Joints, b: Joints, amount: number): Joints => {
  const joints = {} as Record<JointName, Vec3>;
  for (const key of JOINT_KEYS) joints[key] = mixVec(a[key], b[key], amount);
  return joints;
};

const bracket = (
  frames: readonly ClipFrameData[],
  t: number,
): { readonly i0: number; readonly i1: number; readonly alpha: number } => {
  const last = frames.length - 1;
  const clamped = Math.max(0, Math.min(t, frames[last]!.t));
  if (clamped <= frames[0]!.t) return { i0: 0, i1: 0, alpha: 0 };
  if (clamped >= frames[last]!.t) return { i0: last, i1: last, alpha: 0 };
  const i1 = frames.findIndex((frame) => frame.t >= clamped);
  const bounded = i1 <= 0 ? 1 : i1;
  if (frames[bounded]!.t === clamped) return { i0: bounded, i1: bounded, alpha: 0 };
  const i0 = bounded - 1;
  const f0 = frames[i0]!;
  const f1 = frames[bounded]!;
  const alpha = f1.t === f0.t ? 0 : (clamped - f0.t) / (f1.t - f0.t);
  return { i0, i1: bounded, alpha };
};

export const defaultClipPlacement = (clip: MotionClipData): ClipPlacement => {
  const pelvis = clip.frames[0]!.joints.pelvis;
  const [targetX, targetZ] = TOP_SPOT;
  return { offsetX: targetX - pelvis[0], offsetZ: targetZ - pelvis[2], yaw: 0 };
};

const clipPlayerFrame = (
  joints: Joints,
  floorY: number,
  feet: ClipFrameData["feet"],
  placement: ClipPlacement,
): ProviderPlayerFrame => {
  const placed = Object.fromEntries(
    JOINT_KEYS.map((key) => [key, applyPlacement(joints[key], placement)]),
  ) as Joints;
  const pelvis = placed.pelvis;
  return {
    joints: placed,
    groundAnchor: [pelvis[0], floorY, pelvis[2]],
    heading: headingFromHips(placed),
    feet,
  };
};

export class ClipPlaybackProvider implements PlaybackProvider {
  readonly id: string;
  readonly contractVersion = VNEXT_CONTRACT_VERSION;
  readonly status: ProviderStatus;
  readonly durationSeconds: number;
  readonly actors: readonly ActorDescriptor[];
  readonly frameCount: number;
  readonly floorReferenceY: number;

  private readonly clip: MotionClipData;
  private readonly placement: ClipPlacement;

  constructor(clip: MotionClipData, placement?: ClipPlacement) {
    this.clip = clip;
    this.placement = placement ?? defaultClipPlacement(clip);
    if (clip.frames.length < 2) throw new Error("ClipPlaybackProvider needs at least two frames");
    this.id = clip.id;
    this.durationSeconds = clip.frames.at(-1)!.t;
    this.frameCount = clip.frames.length;
    this.floorReferenceY = floorReferenceY(clip.frames);
    this.status =
      clip.kind === "synthetic"
        ? "synthetic"
        : clip.actors.length === 1
          ? "ingestion-fixture"
          : "world-replay";
    this.actors = clip.actors.map((actorId) => ({
      id: actorId,
      displayRole: "subject",
      label: clip.label,
    }));
  }

  sample(tSeconds: number): ProviderFrame {
    const { i0, i1, alpha } = bracket(this.clip.frames, tSeconds);
    const f0 = this.clip.frames[i0]!;
    const f1 = this.clip.frames[i1]!;
    const interpolated = i0 !== i1 && alpha > 0;
    const clampedT = Math.max(0, Math.min(tSeconds, this.durationSeconds));

    const actorId = this.clip.actors[0]!;
    const joints = interpolated ? interpolateJoints(f0.joints, f1.joints, alpha) : f0.joints;
    const feet = alpha < 0.5 ? f0.feet : f1.feet;
    const ballSource = interpolated
      ? f0.ball !== null && f1.ball !== null
        ? mixVec(f0.ball, f1.ball, alpha)
        : f0.ball
      : f0.ball;
    const ball = ballSource === null ? null : applyPlacement(ballSource, this.placement);

    const players: Record<string, ProviderPlayerFrame> = {
      [actorId]: clipPlayerFrame(joints, this.floorReferenceY, feet, this.placement),
    };

    return {
      t: clampedT,
      players,
      ball: { position: ball, owner: f0.ballOwner },
      interpolated,
      sampleIndex: interpolated ? i0 : i0,
    };
  }
}
