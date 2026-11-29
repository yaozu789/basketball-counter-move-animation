import type { Segment } from "../engine/timeline.ts";
import { VOCABULARY } from "../poses/vocabulary.ts";
import type { Foot, PoseDef, Vec3Tuple } from "../poses/types.ts";
import { mapPlayers } from "./spot-map.ts";
import { neutralProportions, type BodyProportions } from "./proportions.ts";

type PoseKey = Segment["tracks"][string][number];
type Anchor = Segment["anchors"]["start"][string];

type PlayerRead = {
  readonly role?: string;
  readonly stance?: string;
  readonly weight?: string;
  readonly hands?: string;
  readonly shade?: string;
  readonly hips?: string;
  readonly shoulders_hips?: string;
};

type BallSnapshot = {
  readonly holder: string;
  readonly status: string;
  readonly hand: string;
  readonly position: string;
};

type BallTrackKey = { readonly t: number; readonly at: string };

export type JointName =
  | "pelvis"
  | "chest"
  | "head"
  | "leftShoulder"
  | "rightShoulder"
  | "leftElbow"
  | "rightElbow"
  | "leftWrist"
  | "rightWrist"
  | "leftHip"
  | "rightHip"
  | "leftKnee"
  | "rightKnee"
  | "leftAnkle"
  | "rightAnkle"
  | "leftToe"
  | "rightToe";

export interface PlayerFrame {
  readonly root: Vec3Tuple;
  readonly yaw: number;
  readonly pelvisYaw: number;
  readonly pose: string;
  readonly joints: Readonly<Record<JointName, Vec3Tuple>>;
  readonly plantedFeet: readonly Foot[];
}

export interface BallFrame {
  readonly position: Vec3Tuple;
  readonly mode: "hand" | "dribble" | "flight" | "loose";
  readonly at: string;
  readonly holder?: string;
}

export interface CameraInputs {
  readonly courtside: Vec3Tuple;
  readonly courtsideTarget: Vec3Tuple;
  readonly topdown: Vec3Tuple;
  readonly topdownTarget: Vec3Tuple;
}

export interface RenderFrame {
  readonly t: number;
  readonly segmentIndex: number;
  readonly players: Readonly<Record<string, PlayerFrame>>;
  readonly ball: BallFrame;
  readonly camera: CameraInputs;
}

const BASE_ARM_LENGTHS: readonly [number, number] = [0.35, 0.35];
const BASE_LEG_LENGTHS: readonly [number, number] = [0.48, 0.48];
const ZERO: Vec3Tuple = [0, 0, 0];
const DRIBBLE_RELEASE_FRACTION = 0.24;

const add = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subtract = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (v: Vec3Tuple, amount: number): Vec3Tuple => [
  v[0] * amount,
  v[1] * amount,
  v[2] * amount,
];
const length = (v: Vec3Tuple): number => Math.hypot(v[0], v[1], v[2]);
const normalize = (v: Vec3Tuple): Vec3Tuple => {
  const size = length(v);
  return size < 0.000_001 ? [0, 0, 0] : scale(v, 1 / size);
};
const dot = (a: Vec3Tuple, b: Vec3Tuple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: number, b: number, amount: number): number => a + (b - a) * amount;
const mixVec = (a: Vec3Tuple, b: Vec3Tuple, amount: number): Vec3Tuple => [
  mix(a[0], b[0], amount),
  mix(a[1], b[1], amount),
  mix(a[2], b[2], amount),
];
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const smooth = (value: number): number => value * value * (3 - 2 * value);
const smoother = (value: number): number => {
  const clamped = clamp01(value);
  return clamped * clamped * clamped * (clamped * (clamped * 6 - 15) + 10);
};
const blendSegmentProgress = (progress: number): number => {
  const edge = 0.12;
  if (progress < edge) return smoother(progress / edge) * edge;
  if (progress > 1 - edge) return 1 - smoother((1 - progress) / edge) * edge;
  return progress;
};
const angleMix = (a: number, b: number, amount: number): number => {
  const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + delta * amount;
};

const rotate = (point: Vec3Tuple, yaw: number): Vec3Tuple => {
  const cosine = Math.cos(yaw);
  const sine = Math.sin(yaw);
  return [point[0] * cosine + point[2] * sine, point[1], -point[0] * sine + point[2] * cosine];
};

const solveTwoBone = (
  start: Vec3Tuple,
  target: Vec3Tuple,
  pole: Vec3Tuple,
  lengths: readonly [number, number],
): Vec3Tuple => {
  const toward = subtract(target, start);
  const distance = Math.max(0.001, length(toward));
  const direction = normalize(toward);
  const reachable = Math.min(distance, lengths[0] + lengths[1] - 0.001);
  const along =
    (lengths[0] * lengths[0] - lengths[1] * lengths[1] + reachable * reachable) / (2 * reachable);
  const height = Math.sqrt(Math.max(0, lengths[0] * lengths[0] - along * along));
  const poleOffset = subtract(pole, start);
  let poleDirection = subtract(poleOffset, scale(direction, dot(poleOffset, direction)));
  if (length(poleDirection) < 0.0001) poleDirection = [1, 0, 0];
  return add(add(start, scale(direction, along)), scale(normalize(poleDirection), height));
};

const ease = (kind: PoseKey["ease"], amount: number): number => {
  const value = clamp01(amount);
  if (kind === "hold") return value >= 1 ? 1 : 0;
  if (kind === "in") return value * value;
  if (kind === "out") return 1 - (1 - value) * (1 - value);
  if (kind === "inout") return smooth(value);
  return value;
};

const poseDef = (id: string): PoseDef =>
  VOCABULARY[id as keyof typeof VOCABULARY] ?? VOCABULARY.any_idle!;

const posePair = (
  keys: readonly PoseKey[],
  t: number,
): {
  readonly from: PoseDef;
  readonly to: PoseDef;
  readonly amount: number;
  readonly id: string;
} => {
  const last = keys.at(-1);
  if (last === undefined)
    return { from: poseDef("any_idle"), to: poseDef("any_idle"), amount: 0, id: "any_idle" };
  const nextIndex = keys.findIndex((key) => key.t >= t);
  if (nextIndex <= 0) {
    const key = keys[0]!;
    return { from: poseDef(key.pose), to: poseDef(key.pose), amount: 0, id: key.pose };
  }
  if (nextIndex < 0)
    return { from: poseDef(last.pose), to: poseDef(last.pose), amount: 1, id: last.pose };
  const from = keys[nextIndex - 1]!;
  const to = keys[nextIndex]!;
  const raw = clamp01((t - from.t) / Math.max(1, to.t - from.t));
  const smoothed = smoother(raw);
  const dynamic = /first_step|dribble_drive|sprint|takeoff|jumper/.test(to.pose);
  const anticipation = dynamic
    ? raw < 0.12
      ? smoother(raw / 0.12) * 0.1
      : 0.1 + smoother((raw - 0.12) / 0.88) * 0.9
    : smoothed;
  return {
    from: poseDef(from.pose),
    to: poseDef(to.pose),
    amount: ease(to.ease, anticipation),
    id: anticipation < 0.5 ? from.pose : to.pose,
  };
};

const pairMix = (
  from: readonly [Vec3Tuple, Vec3Tuple],
  to: readonly [Vec3Tuple, Vec3Tuple],
  amount: number,
): readonly [Vec3Tuple, Vec3Tuple] => [
  mixVec(from[0], to[0], amount),
  mixVec(from[1], to[1], amount),
];

const interpolatePose = (from: PoseDef, to: PoseDef, amount: number): PoseDef => ({
  pelvis: mixVec(from.pelvis, to.pelvis, amount),
  chest: mixVec(from.chest, to.chest, amount),
  head: mixVec(from.head, to.head, amount),
  hands: pairMix(from.hands, to.hands, amount),
  feet: pairMix(from.feet, to.feet, amount),
  toes: pairMix(from.toes, to.toes, amount),
  elbowHints: pairMix(from.elbowHints, to.elbowHints, amount),
  kneeHints: pairMix(from.kneeHints, to.kneeHints, amount),
  pelvisYaw: angleMix(from.pelvisYaw ?? 0, to.pelvisYaw ?? 0, amount),
  planted: (from.planted ?? []).filter((foot) => (to.planted ?? []).includes(foot)),
});

const playerRead = (anchor: Anchor): PlayerRead => anchor as unknown as PlayerRead;

const readNumbers = (read: PlayerRead) => {
  const stance =
    read.stance === "low"
      ? -0.09
      : read.stance === "high"
        ? 0.09
        : read.stance === "airborne"
          ? 0.16
          : 0;
  const lean =
    read.weight === "toes" || read.weight === "forward"
      ? -0.1
      : read.weight === "heels" || read.weight === "back"
        ? 0.1
        : 0;
  const heelLift = read.weight === "toes" ? 0.055 : 0;
  const toeLift = read.weight === "heels" ? 0.07 : 0;
  const shadeYaw = read.shade === "strong_side" ? 0.16 : read.shade === "weak_side" ? -0.16 : 0;
  const hipsYaw =
    read.hips === "open_strong" || read.shoulders_hips === "turned_strong"
      ? 0.34
      : read.hips === "open_weak" || read.shoulders_hips === "turned_weak"
        ? -0.34
        : read.hips === "turned"
          ? 0.48
          : 0;
  return { stance, lean, heelLift, toeLift, shadeYaw, hipsYaw };
};

const modifyPose = (
  pose: PoseDef,
  start: PlayerRead,
  end: PlayerRead,
  amount: number,
  motion: number,
): PoseDef => {
  const a = readNumbers(start);
  const b = readNumbers(end);
  const stance = mix(a.stance, b.stance, amount);
  const lean = mix(a.lean, b.lean, amount);
  const heelLift = mix(a.heelLift, b.heelLift, amount);
  const toeLift = mix(a.toeLift, b.toeLift, amount);
  const hipsYaw = mix(a.hipsYaw + a.shadeYaw, b.hipsYaw + b.shadeYaw, amount);
  const handsRead = amount < 0.5 ? start.hands : end.hands;
  let hands = pose.hands;
  if (handsRead === "down") {
    hands = [
      [pose.hands[0][0], Math.min(pose.hands[0][1], pose.pelvis[1] - 0.08), pose.hands[0][2]],
      [pose.hands[1][0], Math.min(pose.hands[1][1], pose.pelvis[1] - 0.08), pose.hands[1][2]],
    ];
  } else if (handsRead === "quiet") {
    hands = [
      [-0.3, pose.pelvis[1] + 0.22, -0.22],
      [0.3, pose.pelvis[1] + 0.22, -0.22],
    ];
  } else if (handsRead === "active") {
    hands = [
      [-0.52, pose.pelvis[1] + 0.42, -0.48],
      [0.46, pose.pelvis[1] + 0.65, -0.48],
    ];
  } else if (handsRead === "reaching") {
    hands = [
      [-0.16, pose.pelvis[1] + 0.18, -0.82],
      [0.4, pose.pelvis[1] + 0.5, -0.4],
    ];
  }
  const pulse = Math.sin(Math.PI * motion);
  return {
    ...pose,
    pelvis: [pose.pelvis[0], pose.pelvis[1] + stance - pulse * 0.025, pose.pelvis[2] + lean],
    chest: [pose.chest[0], pose.chest[1] + stance, pose.chest[2] + lean - pulse * 0.05],
    head: [pose.head[0], pose.head[1] + stance, pose.head[2] + lean - pulse * 0.04],
    hands,
    feet: [
      [pose.feet[0][0], pose.feet[0][1] + heelLift, pose.feet[0][2]],
      [pose.feet[1][0], pose.feet[1][1] + heelLift, pose.feet[1][2]],
    ],
    toes: [
      [pose.toes[0][0], pose.toes[0][1] + toeLift, pose.toes[0][2]],
      [pose.toes[1][0], pose.toes[1][1] + toeLift, pose.toes[1][2]],
    ],
    pelvisYaw: (pose.pelvisYaw ?? 0) + hipsYaw,
  };
};

const jointFrame = (
  pose: PoseDef,
  root: Vec3Tuple,
  yaw: number,
  locked: Readonly<Partial<Record<Foot, Vec3Tuple>>>,
  proportions: BodyProportions = neutralProportions(),
): Readonly<Record<JointName, Vec3Tuple>> => {
  const bodyYaw = pose.pelvisYaw ?? 0;
  const heightScale = proportions.height;
  const shoulderHalf = 0.25 * proportions.shoulder;
  const hipHalf = 0.16 * proportions.shoulder;
  const armLengths: readonly [number, number] = [
    BASE_ARM_LENGTHS[0] * proportions.arm,
    BASE_ARM_LENGTHS[1] * proportions.arm,
  ];
  const legLengths: readonly [number, number] = [
    BASE_LEG_LENGTHS[0] * heightScale,
    BASE_LEG_LENGTHS[1] * heightScale,
  ];
  const scalePose = (point: Vec3Tuple): Vec3Tuple => [
    point[0] * proportions.shoulder,
    point[1] * heightScale,
    point[2] * proportions.shoulder,
  ];
  const bodyPoint = (point: Vec3Tuple): Vec3Tuple =>
    add(root, rotate(rotate(scalePose(point), bodyYaw), yaw));
  const limbPoint = (point: Vec3Tuple): Vec3Tuple => add(root, rotate(scalePose(point), yaw));
  const pelvis = bodyPoint(pose.pelvis);
  const chest = bodyPoint(pose.chest);
  const head = bodyPoint(pose.head);
  const leftHip = bodyPoint(add(pose.pelvis, [-hipHalf / heightScale, 0, 0]));
  const rightHip = bodyPoint(add(pose.pelvis, [hipHalf / heightScale, 0, 0]));
  const leftShoulder = bodyPoint(add(pose.chest, [-shoulderHalf / heightScale, 0, 0]));
  const rightShoulder = bodyPoint(add(pose.chest, [shoulderHalf / heightScale, 0, 0]));
  const leftWrist = bodyPoint(pose.hands[0]);
  const rightWrist = bodyPoint(pose.hands[1]);
  const leftAnkle = locked.left ?? limbPoint(pose.feet[0]);
  const rightAnkle = locked.right ?? limbPoint(pose.feet[1]);
  const leftToe =
    locked.left === undefined
      ? limbPoint(pose.toes[0])
      : add(locked.left, rotate([0, -0.03, -0.3], yaw));
  const rightToe =
    locked.right === undefined
      ? limbPoint(pose.toes[1])
      : add(locked.right, rotate([0, -0.03, -0.3], yaw));
  const leftElbow = solveTwoBone(
    leftShoulder,
    leftWrist,
    bodyPoint(pose.elbowHints[0]),
    armLengths,
  );
  const rightElbow = solveTwoBone(
    rightShoulder,
    rightWrist,
    bodyPoint(pose.elbowHints[1]),
    armLengths,
  );
  const leftKnee = solveTwoBone(leftHip, leftAnkle, limbPoint(pose.kneeHints[0]), legLengths);
  const rightKnee = solveTwoBone(rightHip, rightAnkle, limbPoint(pose.kneeHints[1]), legLengths);
  return {
    pelvis,
    chest,
    head,
    leftShoulder,
    rightShoulder,
    leftElbow,
    rightElbow,
    leftWrist,
    rightWrist,
    leftHip,
    rightHip,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    leftToe,
    rightToe,
  };
};

const segmentBallTrack = (segment: Segment): readonly BallTrackKey[] => {
  const value = segment as unknown as {
    readonly ballTrack?: readonly BallTrackKey[];
    readonly ball?: unknown;
  };
  if (value.ballTrack !== undefined) return value.ballTrack;
  return Array.isArray(value.ball) ? (value.ball as readonly BallTrackKey[]) : [];
};

const segmentBallSnapshots = (
  segment: Segment,
): { readonly start: BallSnapshot; readonly end: BallSnapshot } | undefined => {
  const value = segment as unknown as {
    readonly ball?: { readonly start?: BallSnapshot; readonly end?: BallSnapshot };
  };
  return value.ball?.start === undefined || value.ball.end === undefined
    ? undefined
    : { start: value.ball.start, end: value.ball.end };
};

const activeBallKey = (keys: readonly BallTrackKey[], t: number): BallTrackKey | undefined => {
  let active = keys[0];
  for (const key of keys) {
    if (key.t > t) break;
    active = key;
  }
  return active;
};

const midpoint = (a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple => mixVec(a, b, 0.5);

const ballFrame = (
  segment: Segment,
  t: number,
  progress: number,
  players: Readonly<Record<string, PlayerFrame>>,
): BallFrame => {
  const keys = segmentBallTrack(segment);
  const snapshots = segmentBallSnapshots(segment);
  const snapshot = progress < 0.5 ? snapshots?.start : snapshots?.end;
  const holder = snapshot?.holder ?? Object.keys(players)[0]!;
  const player = players[holder] ?? Object.values(players)[0]!;
  const authoredAt = activeBallKey(keys, t)?.at ?? "held_both";
  const targetPose = segment.tracks[holder]?.at(-1)?.pose;
  const authoredDribble = authoredAt.startsWith("dribble_") || authoredAt.startsWith("cross_to_");
  const ripThrough = targetPose === "bh_rip_through";
  const startsDribble =
    segment.part === "attempt" &&
    segment.ball.start.status === "triple_threat" &&
    (authoredDribble || ripThrough);
  const heldAt =
    segment.ball.start.hand === "both"
      ? "held_both"
      : segment.ball.start.hand === "weak"
        ? "held_weak"
        : "held_strong";
  const releaseProgress = startsDribble
    ? clamp01((progress - DRIBBLE_RELEASE_FRACTION) / (1 - DRIBBLE_RELEASE_FRACTION))
    : progress;
  const continuesRipDribble =
    segment.part === "resolution" && ripThrough && segment.ball.end.status === "live_dribble";
  const at =
    startsDribble && progress < DRIBBLE_RELEASE_FRACTION
      ? heldAt
      : ripThrough && (startsDribble || continuesRipDribble)
        ? "dribble_weak"
        : authoredAt;
  const left = player.joints.leftWrist;
  const right = player.joints.rightWrist;
  const hand = at.includes("weak") ? left : right;
  const positionRead = snapshot?.position;
  const readOffset: Vec3Tuple =
    positionRead === "high"
      ? [0, 0.22, 0]
      : positionRead === "low"
        ? [0, -0.08, 0]
        : positionRead === "protected"
          ? [0, 0, 0.12]
          : positionRead === "exposed"
            ? [0, 0, -0.14]
            : ZERO;
  if (at === "held_both" || at === "gather") {
    return { position: add(midpoint(left, right), readOffset), mode: "hand", at, holder };
  }
  if (at === "held_strong" || at === "held_weak") {
    return { position: add(hand, readOffset), mode: "hand", at, holder };
  }
  if (at.startsWith("dribble_")) {
    const cycle = startsDribble
      ? releaseProgress * Math.PI * 2
      : ((t - segment.t0) / 360) * Math.PI * 2;
    return {
      position: [
        hand[0],
        0.16 + Math.abs(Math.cos(cycle)) * Math.max(0.36, hand[1] - 0.16),
        hand[2],
      ],
      mode: "dribble",
      at,
      holder,
    };
  }
  if (at.startsWith("cross_to_")) {
    const toward = at.endsWith("strong") ? right : left;
    const from = at.endsWith("strong") ? left : right;
    return {
      position: [
        mix(from[0], toward[0], releaseProgress),
        0.16 + Math.abs(releaseProgress - 0.5) * 0.9,
        mix(from[2], toward[2], releaseProgress) - 0.12,
      ],
      mode: "dribble",
      at,
      holder,
    };
  }
  if (at === "flight_to_rim" || at === "release") {
    const flight = at === "release" ? Math.min(0.18, progress * 0.18) : progress;
    const start = add(right, [0, 0.12, -0.05]);
    return {
      position: [
        mix(start[0], 0, flight),
        mix(start[1], 3.05, flight) + Math.sin(Math.PI * flight) * 1.15,
        mix(start[2], 0, flight),
      ],
      mode: "flight",
      at,
    };
  }
  const looseStart = midpoint(left, right);
  return {
    position: [
      looseStart[0] + progress * 0.65,
      Math.max(0.16, looseStart[1] * (1 - progress)),
      looseStart[2] - progress * 0.35,
    ],
    mode: "loose",
    at,
  };
};

const segmentAt = (
  segments: readonly Segment[],
  t: number,
): { readonly segment: Segment; readonly index: number } => {
  if (segments.length === 0) throw new Error("frame() needs at least one segment");
  const index = segments.findIndex((segment) => t <= segment.t1);
  const bounded = index < 0 ? segments.length - 1 : index;
  return { segment: segments[bounded]!, index: bounded };
};

export const frame = (
  segments: readonly Segment[],
  t: number,
  proportions: Readonly<Record<string, BodyProportions>> = {},
): RenderFrame => {
  const selected = segmentAt(segments, t);
  const segment = selected.segment;
  const time = Math.max(segment.t0, Math.min(segment.t1, t));
  const progress = clamp01((time - segment.t0) / Math.max(1, segment.t1 - segment.t0));
  const travel = smoother(blendSegmentProgress(progress));
  const startMap = mapPlayers(segment.anchors.start);
  const endMap = mapPlayers(segment.anchors.end);
  const players: Record<string, PlayerFrame> = {};

  for (const [id, keys] of Object.entries(segment.tracks)) {
    const start = startMap[id]!;
    const end = endMap[id]!;
    const pair = posePair(keys, time);
    const basePose = interpolatePose(pair.from, pair.to, pair.amount);
    const pose = modifyPose(
      basePose,
      playerRead(segment.anchors.start[id]!),
      playerRead(segment.anchors.end[id]!),
      travel,
      pair.amount,
    );
    const arcSide = /strong/.test(pair.id) ? 1 : /weak/.test(pair.id) ? -1 : 0;
    const distance = Math.hypot(end.x - start.x, end.z - start.z);
    const root: Vec3Tuple = [
      mix(start.x, end.x, travel) +
        Math.sin(Math.PI * travel) * arcSide * Math.min(0.18, distance * 0.12),
      0,
      mix(start.z, end.z, travel),
    ];
    const yaw = angleMix(start.yaw, end.yaw, travel);
    const plantedFeet = distance < 0.02 ? (pose.planted ?? []) : [];
    const locked: Partial<Record<Foot, Vec3Tuple>> = {};
    for (const foot of plantedFeet) {
      const index = foot === "left" ? 0 : 1;
      locked[foot] = add([start.x, 0, start.z], rotate(pair.from.feet[index], start.yaw));
    }
    const playerRole =
      (segment.anchors.start[id]! as unknown as { readonly role?: string }).role ?? id;
    const body = proportions[playerRole] ?? neutralProportions();
    players[id] = {
      root,
      yaw,
      pelvisYaw: pose.pelvisYaw ?? 0,
      pose: pair.id,
      joints: jointFrame(pose, root, yaw, locked, body),
      plantedFeet,
    };
  }

  return {
    t: time,
    segmentIndex: selected.index,
    players,
    ball: ballFrame(segment, time, progress, players),
    camera: {
      courtside: [8.35, 1.7, 9.1],
      courtsideTarget: [0, 1.2, 3.7],
      topdown: [0, 24, 6.22],
      topdownTarget: [0, 0, 6.22],
    },
  };
};
