import { interpolatePose, smoothstep } from "./interpolate.ts";
import { attackerDribbleRelease, attackerFirstStepDrive, attackerJabStep } from "./library.ts";
import type { BodyPose, Vec3Tuple } from "./types.ts";

export const JAB_RELEASE_FRACTION = 0.58;
export const BALL_RELEASE_DISTANCE = 0.2;

const distance = (from: Vec3Tuple, to: Vec3Tuple): number =>
  Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]);

export const isBallReleased = (pose: BodyPose): boolean =>
  pose.hands.every((hand) => distance(hand, pose.ball) > BALL_RELEASE_DISTANCE);

export const posePointInWorld = (pose: BodyPose, point: Vec3Tuple): Vec3Tuple => {
  const cosine = Math.cos(pose.yaw);
  const sine = Math.sin(pose.yaw);
  return [
    pose.travel[0] + point[0] * cosine + point[2] * sine,
    pose.travel[1] + point[1],
    pose.travel[2] - point[0] * sine + point[2] * cosine,
  ];
};

export const sampleJabToDrive = (amount: number): BodyPose => {
  const clamped = Math.max(0, Math.min(1, amount));
  if (clamped <= JAB_RELEASE_FRACTION) {
    const releaseAmount = smoothstep(clamped / JAB_RELEASE_FRACTION);
    return interpolatePose(attackerJabStep, attackerDribbleRelease, releaseAmount);
  }
  const driveAmount = smoothstep((clamped - JAB_RELEASE_FRACTION) / (1 - JAB_RELEASE_FRACTION));
  return interpolatePose(attackerDribbleRelease, attackerFirstStepDrive, driveAmount);
};
