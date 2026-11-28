import type { BodyPose, Vec3Tuple } from "./types.ts";

const mixNumber = (from: number, to: number, amount: number): number => from + (to - from) * amount;

const mixVector = (from: Vec3Tuple, to: Vec3Tuple, amount: number): Vec3Tuple => [
  mixNumber(from[0], to[0], amount),
  mixNumber(from[1], to[1], amount),
  mixNumber(from[2], to[2], amount),
];

const mixPair = (
  from: readonly [Vec3Tuple, Vec3Tuple],
  to: readonly [Vec3Tuple, Vec3Tuple],
  amount: number,
): readonly [Vec3Tuple, Vec3Tuple] => [
  mixVector(from[0], to[0], amount),
  mixVector(from[1], to[1], amount),
];

export const smoothstep = (value: number): number => value * value * (3 - 2 * value);

export const interpolatePose = (from: BodyPose, to: BodyPose, amount: number): BodyPose => ({
  id: amount < 0.5 ? from.id : to.id,
  label: amount < 0.5 ? from.label : to.label,
  pelvis: mixVector(from.pelvis, to.pelvis, amount),
  chest: mixVector(from.chest, to.chest, amount),
  head: mixVector(from.head, to.head, amount),
  hands: mixPair(from.hands, to.hands, amount),
  feet: mixPair(from.feet, to.feet, amount),
  toes: mixPair(from.toes, to.toes, amount),
  elbowHints: mixPair(from.elbowHints, to.elbowHints, amount),
  kneeHints: mixPair(from.kneeHints, to.kneeHints, amount),
  ball: mixVector(from.ball, to.ball, amount),
  travel: mixVector(from.travel, to.travel, amount),
  yaw: mixNumber(from.yaw, to.yaw, amount),
});
