import {
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_PANEL_CORNERS,
  LEFT_CORNER_LAMP_POST_SAMPLES,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  type RendererScene,
} from "../render/scene.ts";
import type { CameraMode } from "../render/scene.ts";

export const DESKTOP_HEADER_LEFT_PX = 34;
export const DEFAULT_LAMP_CLEARANCE_LEFT_PX = 192;
export const LAMP_CLEARANCE_GAP_PX = 4;
export const NARROW_VIEW_MAX_WIDTH = 820;

const LAMP_PROJECTION_POINTS = [
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  ...LEFT_CORNER_LAMP_POST_SAMPLES,
  ...LEFT_CORNER_LAMP_PANEL_CORNERS,
] as const;

export type ClientRect = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
};

export function lampClearanceLeftPx(maxProjectedLampX: number): number {
  return Math.max(0, Math.ceil(maxProjectedLampX + LAMP_CLEARANCE_GAP_PX - DESKTOP_HEADER_LEFT_PX));
}

export function explorerMarkRect(
  headerLeftPx: number,
  clearanceLeftPx: number,
  markWidth: number,
  markHeight: number,
  markTop: number,
): ClientRect {
  const left = headerLeftPx + clearanceLeftPx;
  return {
    left,
    top: markTop,
    right: left + markWidth,
    bottom: markTop + markHeight,
    width: markWidth,
    height: markHeight,
  };
}

export function restartCenterPoint(restart: ClientRect): {
  readonly x: number;
  readonly y: number;
} {
  return { x: restart.left + restart.width * 0.5, y: restart.top + restart.height * 0.5 };
}

export function pointInsideRect(x: number, y: number, rect: ClientRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

export function restartCenterBlockedByRect(restart: ClientRect, target: ClientRect): boolean {
  const center = restartCenterPoint(restart);
  return pointInsideRect(center.x, center.y, target);
}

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
  explorer.style.setProperty("--lamp-clearance-left", `${lampClearanceLeftPx(maxX)}px`);
}
