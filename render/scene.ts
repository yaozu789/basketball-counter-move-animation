import * as THREE from "three";
import { interpolatePose, smoothstep } from "../poses/interpolate.ts";
import { poseBeats } from "../poses/library.ts";
import { sampleJabToDrive } from "../poses/timeline.ts";
import type { BodyPose } from "../poses/types.ts";
import { SceneClock, type ClockSample } from "./clock.ts";
import { populateCourt } from "./court.ts";
import { StickFigure } from "./figure.ts";

export type CameraMode = "courtside" | "topdown";

export interface SceneSnapshot {
  readonly beatIndex: number;
  readonly beatLabel: string;
  readonly poseLabels: readonly [string, string];
  readonly progress: number;
  readonly averageFrameMs: number;
  readonly paused: boolean;
}

const LOOP_SECONDS = 10;
const HOLD_FRACTION = 0.56;

const createBall = (): THREE.Group => {
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 28, 20),
    new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      roughness: 0.3,
      metalness: 0.02,
      emissive: 0xff3900,
      emissiveIntensity: 1.35,
    }),
  );
  sphere.castShadow = true;
  group.add(sphere);

  const seamMaterial = new THREE.MeshBasicMaterial({ color: 0x2a1108 });
  const seamGeometry = new THREE.TorusGeometry(0.146, 0.005, 6, 40);
  const seamA = new THREE.Mesh(seamGeometry, seamMaterial);
  const seamB = new THREE.Mesh(seamGeometry, seamMaterial);
  const seamC = new THREE.Mesh(seamGeometry, seamMaterial);
  seamB.rotation.x = Math.PI / 2;
  seamC.rotation.y = Math.PI / 2;
  group.add(seamA, seamB, seamC);

  const glow = new THREE.PointLight(0xff5c16, 0.35, 1.1, 2);
  group.add(glow);
  return group;
};

export class SceneSpike {
  private readonly host: HTMLElement;
  private readonly onFrame: (snapshot: SceneSnapshot) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly courtCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 70);
  private readonly planCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 70);
  private readonly stanceCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  private readonly playerA = new StickFigure(new THREE.Vector3(0.5, 0, 2.45), 0, 0xff6b20);
  private readonly playerB = new StickFigure(new THREE.Vector3(-0.22, 0, 0.7), Math.PI, 0x3a8dff);
  private readonly ball = createBall();
  private readonly clock = new SceneClock();
  private cameraMode: CameraMode | "stance" = "courtside";
  private stancePlayer: 0 | 1 = 0;
  private stanceViewOffsetZ = 0;
  private snapshot: SceneSnapshot = {
    beatIndex: 0,
    beatLabel: poseBeats[0]?.label ?? "",
    poseLabels: ["", ""],
    progress: 0,
    averageFrameMs: 0,
    paused: false,
  };

  constructor(host: HTMLElement, onFrame: (snapshot: SceneSnapshot) => void) {
    this.host = host;
    this.onFrame = onFrame;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.domElement.className = "scene-canvas";
    this.renderer.domElement.dataset.testid = "scene-canvas";
    this.renderer.domElement.setAttribute("aria-label", "Night half-court scene");
    this.host.append(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x010306);
    this.scene.fog = new THREE.FogExp2(0x010306, 0.026);
    populateCourt(this.scene);
    this.scene.add(this.playerA.group, this.playerB.group, this.ball);

    this.courtCamera.position.set(9.35, 2.12, 4.9);
    this.courtCamera.lookAt(0, 1.5, -1.8);
    this.planCamera.position.set(0, 24, 0.5);
    this.planCamera.up.set(0, 0, -1);
    this.planCamera.lookAt(0, 0, 0.2);

    window.addEventListener("resize", this.resize);
    this.resize();
    this.clock.subscribe(this.renderFrame);
    this.clock.start();
  }

  setCamera(mode: CameraMode): void {
    this.cameraMode = mode;
    this.playerA.group.visible = true;
    this.playerB.group.visible = true;
    this.ball.visible = true;
    this.renderFrame(this.clock.sample());
  }

  setStanceView(player: 0 | 1): void {
    this.stanceViewOffsetZ = player === 0 ? -2.8 : 2.8;
    this.useStanceCamera(player);
  }

  setSideView(player: 0 | 1): void {
    this.stanceViewOffsetZ = 0;
    this.useStanceCamera(player);
  }

  private useStanceCamera(player: 0 | 1): void {
    this.cameraMode = "stance";
    this.stancePlayer = player;
    this.playerA.group.visible = player === 0;
    this.playerB.group.visible = player === 1;
    this.ball.visible = player === 0;
    this.renderFrame(this.clock.sample());
  }

  setPose(index: number): void {
    const bounded = Math.max(0, Math.min(poseBeats.length - 1, Math.floor(index)));
    this.clock.seek((bounded * LOOP_SECONDS) / poseBeats.length + 0.05);
  }

  resume(): void {
    this.clock.play();
  }

  getSnapshot(): SceneSnapshot {
    return this.snapshot;
  }

  destroy(): void {
    this.clock.stop();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }

  private readonly resize = (): void => {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.courtCamera.aspect = width / height;
    this.planCamera.aspect = width / height;
    this.stanceCamera.aspect = width / height;
    this.courtCamera.updateProjectionMatrix();
    this.planCamera.updateProjectionMatrix();
    this.stanceCamera.updateProjectionMatrix();
    this.renderFrame(this.clock.sample());
  };

  private readonly renderFrame = (sample: ClockSample): void => {
    const loopTime = ((sample.seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
    const segmentSeconds = LOOP_SECONDS / poseBeats.length;
    const beatIndex = Math.floor(loopTime / segmentSeconds);
    const nextIndex = (beatIndex + 1) % poseBeats.length;
    const localTime = (loopTime - beatIndex * segmentSeconds) / segmentSeconds;
    const transition =
      localTime <= HOLD_FRACTION
        ? 0
        : smoothstep((localTime - HOLD_FRACTION) / (1 - HOLD_FRACTION));
    const currentBeat = poseBeats[beatIndex] ?? poseBeats[0];
    const nextBeat = poseBeats[nextIndex] ?? poseBeats[0];
    if (currentBeat === undefined || nextBeat === undefined) return;

    const poseA: BodyPose =
      currentBeat.id === "probe" && nextBeat.id === "commit"
        ? sampleJabToDrive(transition)
        : interpolatePose(currentBeat.poses[0], nextBeat.poses[0], transition);
    const poseB: BodyPose = interpolatePose(currentBeat.poses[1], nextBeat.poses[1], transition);
    this.playerA.applyPose(poseA);
    this.playerB.applyPose(poseB);
    this.ball.position.copy(this.playerA.localPointToWorld(poseA.ball));
    this.ball.rotation.set(sample.seconds * 0.45, sample.seconds * 0.7, sample.seconds * 0.22);
    if (this.cameraMode === "stance") {
      const targetGroup = this.stancePlayer === 0 ? this.playerA.group : this.playerB.group;
      const target = targetGroup.position.clone();
      target.y = 0.96;
      this.stanceCamera.position.set(target.x + 4.8, 1.02, target.z + this.stanceViewOffsetZ);
      this.stanceCamera.lookAt(target);
    }

    const visibleBeat = transition < 0.5 ? currentBeat : nextBeat;
    const visibleIndex = transition < 0.5 ? beatIndex : nextIndex;
    this.snapshot = {
      beatIndex: visibleIndex,
      beatLabel: visibleBeat.label,
      poseLabels: [poseA.label, poseB.label],
      progress: loopTime / LOOP_SECONDS,
      averageFrameMs: sample.averageFrameMs,
      paused: sample.paused,
    };
    const camera =
      this.cameraMode === "courtside"
        ? this.courtCamera
        : this.cameraMode === "topdown"
          ? this.planCamera
          : this.stanceCamera;
    this.renderer.render(this.scene, camera);
    this.onFrame(this.snapshot);
  };
}
