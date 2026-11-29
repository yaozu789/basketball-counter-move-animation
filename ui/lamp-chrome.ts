import {
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_PANEL_CORNERS,
  LEFT_CORNER_LAMP_POST_SAMPLES,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  type RendererScene,
} from "../render/scene.ts";
import type { CameraMode } from "../render/scene.ts";

const DESKTOP_HEADER_LEFT_PX = 34;
const LAMP_CLEARANCE_GAP_PX = 4;
const NARROW_VIEW_MAX_WIDTH = 820;

const LAMP_PROJECTION_POINTS = [
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  ...LEFT_CORNER_LAMP_POST_SAMPLES,
  ...LEFT_CORNER_LAMP_PANEL_CORNERS,
] as const;

export function syncLampChromeLayout(
  scene: RendererScene | null,
  explorer: HTMLElement,
  camera: CameraMode,
): void {
  if (window.matchMedia(`(max-width: ${NARROW_VIEW_MAX_WIDTH}px)`).matches) {
    explorer.style.removeProperty("--lamp-clearance-left");
    return;
  }
  if (scene === null || camera !== "courtside") {
    explorer.style.removeProperty("--lamp-clearance-left");
    return;
  }
  const projected = scene.projectClient(LAMP_PROJECTION_POINTS);
  const maxX = projected.reduce(
    (right, point) => (point.inFront && point.x > right ? point.x : right),
    Number.NEGATIVE_INFINITY,
  );
  if (!Number.isFinite(maxX)) return;
  const clearanceLeft = Math.max(
    0,
    Math.ceil(maxX + LAMP_CLEARANCE_GAP_PX - DESKTOP_HEADER_LEFT_PX),
  );
  explorer.style.setProperty("--lamp-clearance-left", `${clearanceLeft}px`);
}
