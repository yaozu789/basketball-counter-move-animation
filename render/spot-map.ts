import type { Segment } from "../engine/timeline.ts";

type Anchor = Segment["anchors"]["start"][string];

type Snapshot = {
  readonly role?: string;
  readonly spot?: string;
  readonly facing?: string;
  readonly distance?: string;
  readonly position?: string;
  readonly shade?: string;
};

export interface CourtAnchor {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export const COURT_BOUNDS = {
  minX: -7.6,
  maxX: 7.6,
  minZ: -1.08,
  maxZ: 12.92,
} as const;

const SPOTS: Readonly<Record<string, readonly [number, number]>> = {
  top_deep: [0, 8.2],
  top: [0, 6.75],
  nail: [0, 4.78],
  paint: [0, 2.15],
  rim: [0, 0.35],
};

const GAPS: Readonly<Record<string, number>> = {
  crowd: 0.72,
  arm: 1.05,
  cushion: 1.65,
  sag: 2.65,
};

const snapshot = (anchor: Anchor): Snapshot => anchor as unknown as Snapshot;

const yawToward = (fromX: number, fromZ: number, toX: number, toZ: number): number =>
  Math.atan2(-(toX - fromX), -(toZ - fromZ));

const facingYaw = (facing: string | undefined, x: number, z: number): number => {
  if (facing === "away") return Math.PI;
  if (facing === "basket") return yawToward(x, z, 0, 0);
  return 0;
};

export const mapSpot = (anchor: Anchor): CourtAnchor => {
  const value = snapshot(anchor);
  const [x, z] = SPOTS[value.spot ?? "top"] ?? SPOTS.top!;
  return { x, z, yaw: facingYaw(value.facing, x, z) };
};

export const mapPlayers = (
  anchors: Readonly<Record<string, Anchor>>,
): Readonly<Record<string, CourtAnchor>> => {
  const entries = Object.entries(anchors);
  const handler = entries.find(([, anchor]) => snapshot(anchor).role === "ball_handler");
  const handlerMapped = handler === undefined ? undefined : mapSpot(handler[1]);
  return Object.fromEntries(
    entries.map(([id, anchor]) => {
      const value = snapshot(anchor);
      const base = mapSpot(anchor);
      if (value.role !== "on_ball_defender" || handlerMapped === undefined) return [id, base];

      const gap = GAPS[value.distance ?? "arm"] ?? GAPS.arm!;
      const side = value.shade === "weak_side" ? -1 : value.shade === "strong_side" ? 1 : 0;
      let dx = side * gap * 0.28;
      let dz = gap;
      if (value.position === "on_hip") {
        dx = (side === 0 ? 1 : side) * gap * 0.72;
        dz = gap * 0.38;
      } else if (value.position === "trailing") {
        dx = side * gap * 0.32;
        dz = gap;
      } else if (value.position === "overrun") {
        dx = (side === 0 ? 1 : side) * gap * 0.38;
        dz = -gap * 0.78;
      }
      const x = handlerMapped.x + dx;
      const z = handlerMapped.z + dz;
      const yaw =
        value.facing === "ball_handler"
          ? yawToward(x, z, handlerMapped.x, handlerMapped.z)
          : facingYaw(value.facing, x, z);
      return [id, { x, z, yaw }];
    }),
  );
};
