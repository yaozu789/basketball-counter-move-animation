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

export const TOP_SPOT: readonly [number, number] = [0, 6.75];

const SPOTS: Readonly<Record<string, readonly [number, number]>> = {
  top_deep: [0, 8.2],
  top: TOP_SPOT,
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

const RIM = { x: SPOTS.rim![0], z: SPOTS.rim![1] };

const snapshot = (anchor: Anchor): Snapshot => anchor as unknown as Snapshot;

const yawToward = (fromX: number, fromZ: number, toX: number, toZ: number): number =>
  Math.atan2(-(toX - fromX), -(toZ - fromZ));

const facingYaw = (facing: string | undefined, x: number, z: number): number => {
  if (facing === "away") return Math.PI;
  if (facing === "basket") return yawToward(x, z, RIM.x, RIM.z);
  return 0;
};

const towardRim = (x: number, z: number) => {
  const dx = RIM.x - x;
  const dz = RIM.z - z;
  const length = Math.hypot(dx, dz);
  // At the rim the attacker→basket axis is undefined; keep facing the baseline.
  if (length < 0.05) return { x: 0, z: -1 };
  return { x: dx / length, z: dz / length };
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
      const forward = towardRim(handlerMapped.x, handlerMapped.z);
      const side = value.shade === "weak_side" ? -1 : value.shade === "strong_side" ? 1 : 0;
      const lateralX = -forward.z;
      const lateralZ = forward.x;
      // Square shade stays near the line; keep enough offset that pose lean during lerps stays clear.
      const squareNudge = 0.72;
      let along = gap;
      let across = side === 0 ? squareNudge : side * gap * 0.28;
      if (value.position === "on_hip") {
        along = -gap * 0.18;
        across = (side === 0 ? 1 : side) * gap * 0.85;
      } else if (value.position === "trailing") {
        along = -gap;
        across = side === 0 ? squareNudge : side * gap * 0.28;
      } else if (value.position === "overrun") {
        along = gap * 1.2;
        across = side === 0 ? squareNudge : side * gap * 0.28;
      }
      const x = handlerMapped.x + forward.x * along + lateralX * across;
      const z = handlerMapped.z + forward.z * along + lateralZ * across;
      const yaw =
        value.facing === "ball_handler"
          ? yawToward(x, z, handlerMapped.x, handlerMapped.z)
          : facingYaw(value.facing, x, z);
      return [id, { x, z, yaw }];
    }),
  );
};
