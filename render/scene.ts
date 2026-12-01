import * as THREE from "three";
import type { Segment } from "../engine/timeline.ts";
import { SceneClock, type ClockSample, type PlaybackSpeed } from "./clock.ts";
import { populateCourt } from "./court.ts";
import { StickFigure } from "./figure.ts";
import { type RenderFrame } from "./frame.ts";
import { neutralProportions, type BodyProportions } from "./proportions.ts";
import {
  LegacySegmentsProvider,
  providerFrameToRenderFrame,
  renderFrameToProviderFrame,
} from "./provider.ts";
import type { PlaybackProvider, ProviderFrame } from "./provider-types.ts";

export type CameraMode = "courtside" | "topdown" | "front" | "side";

export interface RendererSnapshot {
  readonly timeMs: number;
  readonly durationMs: number;
  readonly averageFrameMs: number;
  readonly p95FrameMs: number;
  readonly drawCalls: number;
  readonly paused: boolean;
  readonly complete: boolean;
}

const COURT_OFFSET_Z = -5.72;
const CLIP_PROFILE_DISTANCE = 11;
const CLIP_PROFILE_LIFT = 1.45;
export {
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_PANEL_CORNERS,
  LEFT_CORNER_LAMP_PANEL_WORLD,
  LEFT_CORNER_LAMP_POST_SAMPLES,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
} from "./court.ts";
export const RIM_WORLD: readonly [number, number, number] = [0, 3.0400625, -5.72];
const COURTSIDE_FOV = 32;
const COURTSIDE_ASPECT = 16 / 9;
const NARROW_VIEW_MAX_WIDTH = 820;
// Mild desktop bias: clear overlays, keep rim in frame, leave some court around the pair.
const DESKTOP_LOOK_DOWN = 0.45;
const DESKTOP_CAM_LIFT = 0.18;
const DESKTOP_FOV_BUMP = 5.5;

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

export class RendererScene {
  private readonly host: HTMLElement;
  private readonly onFrame: (snapshot: RendererSnapshot, value: RenderFrame) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly courtCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 70);
  private readonly planCamera = new THREE.OrthographicCamera(-8.4, 8.4, 7.4, -7.4, 0.1, 70);
  private readonly figures = new Map<string, StickFigure>();
  private readonly figureRoles = new Map<string, string>();
  private readonly ball = createBall();
  private readonly clock = new SceneClock();
  private cameraMode: CameraMode = "courtside";
  private segments: readonly Segment[];
  private proportions: Readonly<Record<string, BodyProportions>> = {};
  private provider!: PlaybackProvider;
  private legacyProvider: LegacySegmentsProvider | null = null;
  private clipPlayback = false;
  private lastProviderFrame: ProviderFrame | null = null;
  private durationMs = 0;
  private snapshot: RendererSnapshot = {
    timeMs: 0,
    durationMs: 0,
    averageFrameMs: 0,
    p95FrameMs: 0,
    drawCalls: 0,
    paused: false,
    complete: false,
  };
  private onViewportChange: (() => void) | undefined;

  constructor(
    host: HTMLElement,
    segments: readonly Segment[],
    onFrame: (snapshot: RendererSnapshot, value: RenderFrame) => void,
  ) {
    this.host = host;
    this.segments = segments;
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
    this.scene.add(this.ball);
    this.planCamera.up.set(0, 0, -1);

    this.clock.subscribe(this.renderFrame);
    this.setTimeline(segments, false);
    window.addEventListener("resize", this.resize);
    this.resize();
    this.clock.start();
  }

  setCamera(mode: CameraMode): void {
    this.cameraMode = mode;
    this.renderFrame(this.clock.sample());
    this.onViewportChange?.();
  }

  setViewportChangeHandler(handler: () => void): void {
    this.onViewportChange = handler;
  }

  setProvider(provider: PlaybackProvider, autoplay: boolean): void {
    this.provider = provider;
    this.legacyProvider =
      provider.status === "legacy" ? (provider as LegacySegmentsProvider) : null;
    this.clipPlayback = provider.status !== "legacy";
    this.durationMs = provider.durationSeconds * 1000;
    const roles = new Map(provider.actors.map((actor) => [actor.id, actor.displayRole]));
    for (const [id, figure] of this.figures) {
      if (roles.has(id) && roles.get(id) === this.figureRoles.get(id)) continue;
      this.scene.remove(figure.group);
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      figure.group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
          materials.add(material);
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      this.figures.delete(id);
      this.figureRoles.delete(id);
    }
    for (const actor of provider.actors) {
      if (this.figures.has(actor.id)) continue;
      const color = actor.displayRole === "on_ball_defender" ? 0x3a8dff : 0xff6b20;
      const figure = new StickFigure(color);
      this.figures.set(actor.id, figure);
      this.figureRoles.set(actor.id, actor.displayRole);
      this.scene.add(figure.group);
    }
    this.clock.seek(0);
    if (autoplay) this.clock.play();
    else this.renderFrame(this.clock.sample());
  }

  setTimeline(segments: readonly Segment[], autoplay: boolean): void {
    if (segments.length === 0) throw new Error("A render timeline cannot be empty");
    this.segments = segments;
    this.setProvider(new LegacySegmentsProvider(segments, () => this.proportions), autoplay);
  }

  getProviderDisplayDiagnostics() {
    return {
      actorIds: [...this.figures.keys()],
      ballWorld: this.ball.visible ? this.ball.position.toArray() : null,
      // StickFigure creates the pelvis as its first joint mesh.
      pelvisWorld: Object.fromEntries(
        [...this.figures].map(([id, figure]) => [id, figure.group.children[0]!.position.toArray()]),
      ),
    };
  }

  getProviderFrame(): ProviderFrame | null {
    return this.lastProviderFrame;
  }

  play(): void {
    this.clock.play();
  }

  pause(): void {
    this.clock.pause();
  }

  seek(timeMs: number): void {
    this.clock.seek(Math.max(0, Math.min(this.durationMs, timeMs)) / 1000);
  }

  setSpeed(speed: PlaybackSpeed): void {
    this.clock.setSpeed(speed);
  }

  setProportions(proportions: Readonly<Record<string, BodyProportions>>): void {
    this.proportions = proportions;
    this.renderFrame(this.clock.sample());
  }

  getSnapshot(): RendererSnapshot {
    return this.snapshot;
  }

  /** Project scene-space points into CSS pixels relative to the viewport. */
  projectClient(
    points: ReadonlyArray<readonly [number, number, number]>,
  ): Array<{ readonly x: number; readonly y: number; readonly inFront: boolean }> {
    const camera = this.cameraMode === "topdown" ? this.planCamera : this.courtCamera;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const vector = new THREE.Vector3();
    return points.map(([x, y, z]) => {
      vector.set(x, y, z).project(camera);
      return {
        x: rect.left + (vector.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-vector.y * 0.5 + 0.5) * rect.height,
        inFront: vector.z < 1,
      };
    });
  }

  destroy(): void {
    this.clock.stop();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }

  private placeCamera(value: RenderFrame): THREE.Camera {
    if (this.cameraMode === "topdown") {
      const position = value.camera.topdown;
      const target = value.camera.topdownTarget;
      this.planCamera.position.set(position[0], position[1], position[2] + COURT_OFFSET_Z);
      this.planCamera.lookAt(target[0], target[1], target[2] + COURT_OFFSET_Z);
      return this.planCamera;
    }
    if (this.cameraMode === "front" || this.cameraMode === "side") {
      const actors = this.clipPlayback ? Object.values(value.players) : [];
      const center = (axis: 0 | 1 | 2) =>
        actors.reduce((sum, actor) => sum + actor.root[axis], 0) / Math.max(1, actors.length);
      const ax = center(0);
      const ay = center(1);
      const az = center(2);
      const targetZ = az + COURT_OFFSET_Z;
      if (this.cameraMode === "front") {
        this.courtCamera.position.set(
          ax,
          ay + CLIP_PROFILE_LIFT,
          az + CLIP_PROFILE_DISTANCE + COURT_OFFSET_Z,
        );
        this.courtCamera.lookAt(ax, ay, targetZ);
      } else {
        this.courtCamera.position.set(ax + CLIP_PROFILE_DISTANCE, ay + CLIP_PROFILE_LIFT, targetZ);
        this.courtCamera.lookAt(ax, ay, targetZ);
      }
      return this.courtCamera;
    }
    const desktopCourtside = this.host.clientWidth > NARROW_VIEW_MAX_WIDTH;
    const position = value.camera.courtside;
    const target = value.camera.courtsideTarget;
    this.courtCamera.position.set(
      position[0],
      position[1] + (desktopCourtside ? DESKTOP_CAM_LIFT : 0),
      position[2] + COURT_OFFSET_Z,
    );
    this.courtCamera.lookAt(
      target[0],
      target[1] - (desktopCourtside ? DESKTOP_LOOK_DOWN : 0),
      target[2] + COURT_OFFSET_Z,
    );
    return this.courtCamera;
  }

  private readonly resize = (): void => {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const aspect = width / height;
    this.renderer.setSize(width, height, false);
    this.courtCamera.aspect = aspect;
    if (width <= NARROW_VIEW_MAX_WIDTH) {
      const horizontalFov =
        2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(COURTSIDE_FOV) / 2) * COURTSIDE_ASPECT);
      this.courtCamera.fov = THREE.MathUtils.radToDeg(
        2 * Math.atan(Math.tan(horizontalFov / 2) / aspect),
      );
    } else {
      this.courtCamera.fov = COURTSIDE_FOV + DESKTOP_FOV_BUMP;
    }
    const halfHeight = 7.4;
    const halfWidth = Math.max(8.4, halfHeight * aspect);
    this.planCamera.left = -halfWidth;
    this.planCamera.right = halfWidth;
    this.planCamera.top = halfHeight;
    this.planCamera.bottom = -halfHeight;
    this.courtCamera.updateProjectionMatrix();
    this.planCamera.updateProjectionMatrix();
    this.renderFrame(this.clock.sample());
    this.onViewportChange?.();
  };

  private readonly renderFrame = (sample: ClockSample): void => {
    const timeMs = Math.min(this.durationMs, sample.seconds * 1000);
    const tSeconds = timeMs / 1000;
    let providerFrame: ProviderFrame;
    let value: RenderFrame;
    if (this.legacyProvider) {
      value = this.legacyProvider.legacyRenderFrame(tSeconds);
      providerFrame = renderFrameToProviderFrame(value);
    } else {
      providerFrame = this.provider.sample(tSeconds);
      value = providerFrameToRenderFrame(providerFrame, 0, true);
    }
    this.lastProviderFrame = providerFrame;
    for (const [id, player] of Object.entries(value.players)) {
      const anchor = this.segments[0]?.anchors.start[id] as { readonly role?: string } | undefined;
      const role = anchor?.role ?? id;
      const proportions = this.clipPlayback
        ? neutralProportions()
        : (this.proportions[role] ?? neutralProportions());
      this.figures.get(id)?.applyFrame(player, COURT_OFFSET_Z, proportions);
    }
    const ballPosition = providerFrame.ball.position;
    if (ballPosition === null) {
      this.ball.visible = false;
    } else {
      this.ball.visible = true;
      this.ball.position.set(ballPosition[0], ballPosition[1], ballPosition[2] + COURT_OFFSET_Z);
    }
    if (this.clipPlayback) this.ball.rotation.set(0, 0, 0);
    else this.ball.rotation.set(timeMs * 0.00045, timeMs * 0.0007, timeMs * 0.00022);
    const camera = this.placeCamera(value);
    this.renderer.render(this.scene, camera);
    this.snapshot = {
      timeMs,
      durationMs: this.durationMs,
      averageFrameMs: sample.averageFrameMs,
      p95FrameMs: sample.p95FrameMs,
      drawCalls: this.renderer.info.render.calls,
      paused: sample.paused,
      complete: timeMs >= this.durationMs,
    };
    this.onFrame(this.snapshot, value);
  };
}
