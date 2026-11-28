export type Vec3Tuple = readonly [number, number, number];

export type Foot = "left" | "right";

export interface PoseDef {
  readonly pelvis: Vec3Tuple;
  readonly chest: Vec3Tuple;
  readonly head: Vec3Tuple;
  readonly hands: readonly [Vec3Tuple, Vec3Tuple];
  readonly feet: readonly [Vec3Tuple, Vec3Tuple];
  readonly toes: readonly [Vec3Tuple, Vec3Tuple];
  readonly elbowHints: readonly [Vec3Tuple, Vec3Tuple];
  readonly kneeHints: readonly [Vec3Tuple, Vec3Tuple];
  readonly planted?: readonly Foot[];
  readonly pelvisYaw?: number;
}

export interface BodyPose extends PoseDef {
  readonly id: string;
  readonly label: string;
  readonly ball: Vec3Tuple;
  readonly travel: Vec3Tuple;
  readonly yaw: number;
}

export interface PoseBeat {
  readonly id: string;
  readonly label: string;
  readonly poses: readonly [BodyPose, BodyPose];
}
