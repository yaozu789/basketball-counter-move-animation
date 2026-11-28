import type { Tier } from "../schema/enums.ts";

const weights: Record<Tier, number> = { likely: 4, even: 2, unlikely: 1, rare: 0.25 };

export function weight(tier: Tier | null): number {
  return tier === null ? 1 : weights[tier];
}
