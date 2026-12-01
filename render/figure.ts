import * as THREE from "three";
import type { JointName, PlayerFrame } from "./frame.ts";
import { neutralProportions, type BodyProportions } from "./proportions.ts";

const UP = new THREE.Vector3(0, 1, 0);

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
  private readonly ring: THREE.Mesh;

  constructor(ringColor: number) {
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

    const names = Object.keys({
      pelvis: true,
      chest: true,
      head: true,
      leftShoulder: true,
      rightShoulder: true,
      leftElbow: true,
      rightElbow: true,
      leftWrist: true,
      rightWrist: true,
      leftHip: true,
      rightHip: true,
      leftKnee: true,
      rightKnee: true,
      leftAnkle: true,
      rightAnkle: true,
      leftToe: true,
      rightToe: true,
    }) as JointName[];
    for (const name of names) {
      const geometry = name === "head" ? headGeometry : jointGeometry;
      const mesh = new THREE.Mesh(geometry, bodyMaterial);
      mesh.castShadow = true;
      this.joints.set(name, mesh);
      this.group.add(mesh);
    }

    for (let index = 0; index < 14; index += 1) {
      const bone = new THREE.Mesh(boneGeometry, bodyMaterial);
      bone.castShadow = true;
      this.bones.push(bone);
      this.group.add(bone);
    }

    this.ring = new THREE.Mesh(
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
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.018;
    this.group.add(this.ring);
  }

  jointPosition(name: JointName): readonly [number, number, number] {
    const position = this.joints.get(name)!.position;
    return [position.x, position.y, position.z];
  }

  applyFrame(
    player: PlayerFrame,
    courtOffsetZ: number,
    proportions: BodyProportions = neutralProportions(),
  ): void {
    const head = this.joints.get("head")!;
    const headScale = 0.82 + proportions.height * 0.18;
    head.scale.set(headScale, headScale, headScale);
    const positions = Object.fromEntries(
      Object.entries(player.joints).map(([name, position]) => [
        name,
        new THREE.Vector3(position[0], position[1], position[2] + courtOffsetZ),
      ]),
    ) as Record<JointName, THREE.Vector3>;
    for (const [name, position] of Object.entries(positions) as [JointName, THREE.Vector3][]) {
      this.joints.get(name)!.position.copy(position);
    }

    const bonePairs: readonly (readonly [THREE.Vector3, THREE.Vector3])[] = [
      [positions.leftShoulder, positions.leftElbow],
      [positions.leftElbow, positions.leftWrist],
      [positions.rightShoulder, positions.rightElbow],
      [positions.rightElbow, positions.rightWrist],
      [positions.leftHip, positions.leftKnee],
      [positions.leftKnee, positions.leftAnkle],
      [positions.leftAnkle, positions.leftToe],
      [positions.rightHip, positions.rightKnee],
      [positions.rightKnee, positions.rightAnkle],
      [positions.rightAnkle, positions.rightToe],
      [positions.leftShoulder, positions.rightShoulder],
      [positions.leftHip, positions.rightHip],
      [positions.pelvis, positions.chest],
      [positions.chest, positions.head],
    ];
    for (const [index, pair] of bonePairs.entries()) {
      placeBone(this.bones[index]!, pair[0], pair[1]);
    }
    this.ring.position.set(player.root[0], 0.018, player.root[2] + courtOffsetZ);
  }
}
