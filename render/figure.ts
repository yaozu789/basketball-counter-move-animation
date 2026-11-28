import * as THREE from "three";
import type { BodyPose, Vec3Tuple } from "../poses/types.ts";

type JointName =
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
  | "head";

const UP = new THREE.Vector3(0, 1, 0);
const ARM_LENGTHS: readonly [number, number] = [0.35, 0.35];
const LEG_LENGTHS: readonly [number, number] = [0.48, 0.48];

const vector = (value: Vec3Tuple): THREE.Vector3 => new THREE.Vector3(value[0], value[1], value[2]);

const solveTwoBone = (
  start: THREE.Vector3,
  target: THREE.Vector3,
  pole: THREE.Vector3,
  lengths: readonly [number, number],
): THREE.Vector3 => {
  const toTarget = target.clone().sub(start);
  const distance = Math.max(0.001, toTarget.length());
  const direction = toTarget.clone().normalize();
  const reachable = Math.min(distance, lengths[0] + lengths[1] - 0.001);
  const along =
    (lengths[0] * lengths[0] - lengths[1] * lengths[1] + reachable * reachable) / (2 * reachable);
  const height = Math.sqrt(Math.max(0, lengths[0] * lengths[0] - along * along));
  const poleDirection = pole
    .clone()
    .sub(start)
    .addScaledVector(direction, -pole.clone().sub(start).dot(direction));

  if (poleDirection.lengthSq() < 0.0001) poleDirection.set(1, 0, 0);
  return start
    .clone()
    .addScaledVector(direction, along)
    .addScaledVector(poleDirection.normalize(), height);
};

const placeBone = (mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void => {
  const direction = to.clone().sub(from);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.set(1, direction.length(), 1);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
};

export class StickFigure {
  readonly group = new THREE.Group();
  private readonly joints = new Map<JointName, THREE.Mesh>();
  private readonly bones: THREE.Mesh[] = [];
  private readonly basePosition: THREE.Vector3;
  private readonly baseYaw: number;

  constructor(basePosition: THREE.Vector3, baseYaw: number, ringColor: number) {
    this.basePosition = basePosition;
    this.baseYaw = baseYaw;

    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0xf5f8f7,
      roughness: 0.32,
      metalness: 0.02,
      emissive: 0xffffff,
      emissiveIntensity: 0.16,
    });
    const jointGeometry = new THREE.SphereGeometry(0.07, 18, 14);
    const headGeometry = new THREE.SphereGeometry(0.23, 28, 20);
    const boneGeometry = new THREE.CylinderGeometry(0.034, 0.034, 1, 10);

    const names: readonly JointName[] = [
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
      "head",
    ];
    for (const name of names) {
      const mesh = new THREE.Mesh(name === "head" ? headGeometry : jointGeometry, bodyMaterial);
      mesh.castShadow = true;
      this.joints.set(name, mesh);
      this.group.add(mesh);
    }

    for (let index = 0; index < 13; index += 1) {
      const bone = new THREE.Mesh(boneGeometry, bodyMaterial);
      bone.castShadow = true;
      this.bones.push(bone);
      this.group.add(bone);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.49, 64),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.018;
    this.group.add(ring);
  }

  applyPose(pose: BodyPose): void {
    this.group.position.copy(this.basePosition).add(vector(pose.travel));
    this.group.rotation.y = this.baseYaw + pose.yaw;

    const pelvis = vector(pose.pelvis);
    const chest = vector(pose.chest);
    const leftHip = pelvis.clone().add(new THREE.Vector3(-0.16, 0, 0));
    const rightHip = pelvis.clone().add(new THREE.Vector3(0.16, 0, 0));
    const leftShoulder = chest.clone().add(new THREE.Vector3(-0.25, 0, 0));
    const rightShoulder = chest.clone().add(new THREE.Vector3(0.25, 0, 0));
    const leftWrist = vector(pose.hands[0]);
    const rightWrist = vector(pose.hands[1]);
    const leftAnkle = vector(pose.feet[0]);
    const rightAnkle = vector(pose.feet[1]);
    const leftToe = vector(pose.toes[0]);
    const rightToe = vector(pose.toes[1]);
    const leftElbow = solveTwoBone(
      leftShoulder,
      leftWrist,
      vector(pose.elbowHints[0]),
      ARM_LENGTHS,
    );
    const rightElbow = solveTwoBone(
      rightShoulder,
      rightWrist,
      vector(pose.elbowHints[1]),
      ARM_LENGTHS,
    );
    const leftKnee = solveTwoBone(leftHip, leftAnkle, vector(pose.kneeHints[0]), LEG_LENGTHS);
    const rightKnee = solveTwoBone(rightHip, rightAnkle, vector(pose.kneeHints[1]), LEG_LENGTHS);

    const positions: Readonly<Record<JointName, THREE.Vector3>> = {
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
      head: vector(pose.head),
    };
    for (const [name, position] of Object.entries(positions) as [JointName, THREE.Vector3][]) {
      this.joints.get(name)?.position.copy(position);
    }

    const bonePairs: readonly (readonly [THREE.Vector3, THREE.Vector3])[] = [
      [leftShoulder, leftElbow],
      [leftElbow, leftWrist],
      [rightShoulder, rightElbow],
      [rightElbow, rightWrist],
      [leftHip, leftKnee],
      [leftKnee, leftAnkle],
      [leftAnkle, leftToe],
      [rightHip, rightKnee],
      [rightKnee, rightAnkle],
      [rightAnkle, rightToe],
      [leftShoulder, rightShoulder],
      [leftHip, rightHip],
      [pelvis, chest],
    ];
    for (const [index, pair] of bonePairs.entries()) {
      const bone = this.bones[index];
      if (bone !== undefined) placeBone(bone, pair[0], pair[1]);
    }
  }

  localPointToWorld(point: Vec3Tuple): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(vector(point));
  }
}
