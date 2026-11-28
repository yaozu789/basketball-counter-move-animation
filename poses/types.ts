export type Vec3Tuple = readonly [number, number, number];

export interface BodyPose {
  readonly id: string;
  readonly label: string;
  readonly pelvis: Vec3Tuple;
  readonly chest: Vec3Tuple;
  readonly head: Vec3Tuple;
  readonly hands: readonly [Vec3Tuple, Vec3Tuple];
  readonly feet: readonly [Vec3Tuple, Vec3Tuple];
  readonly toes: readonly [Vec3Tuple, Vec3Tuple];
  readonly elbowHints: readonly [Vec3Tuple, Vec3Tuple];
  readonly kneeHints: readonly [Vec3Tuple, Vec3Tuple];
  readonly ball: Vec3Tuple;
  readonly travel: Vec3Tuple;
  readonly yaw: number;
}

export interface PoseBeat {
  readonly id: string;
  readonly label: string;
  readonly poses: readonly [BodyPose, BodyPose];
}
