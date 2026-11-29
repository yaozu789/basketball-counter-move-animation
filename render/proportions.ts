export type TraitLevel = 1 | 2 | 3 | 4 | 5;

export interface BodyProportions {
  readonly height: number;
  readonly arm: number;
  readonly shoulder: number;
}

const SIZE_LENGTH_SCALE: Record<TraitLevel, BodyProportions> = {
  1: { height: 0.9, arm: 0.87, shoulder: 0.91 },
  2: { height: 0.96, arm: 0.94, shoulder: 0.95 },
  3: { height: 1, arm: 1, shoulder: 1 },
  4: { height: 1.07, arm: 1.06, shoulder: 1.05 },
  5: { height: 1.14, arm: 1.13, shoulder: 1.09 },
};

export const neutralProportions = (): BodyProportions => SIZE_LENGTH_SCALE[3];

export const proportionsForSizeLevel = (level: TraitLevel): BodyProportions =>
  SIZE_LENGTH_SCALE[level];

export const roleProportions = (
  attackerLevel: TraitLevel,
  defenderLevel: TraitLevel,
  role: string,
): BodyProportions =>
  proportionsForSizeLevel(role === "ball_handler" ? attackerLevel : defenderLevel);
