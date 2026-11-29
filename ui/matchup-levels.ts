import type { ComparedTrait } from "../schema/enums.ts";
import type { Matchup } from "../schema/index.ts";

type TraitEdge = Matchup["quickness"];
type MatchupExtras = Pick<Matchup, "shooting_threat" | "scouted_strong_hand" | "strong_hand">;

const bumpLevel = (level: TraitLevel): TraitLevel => Math.min(5, level + 1) as TraitLevel;

export const TRAIT_LEVELS = [1, 2, 3, 4, 5] as const;
export type TraitLevel = (typeof TRAIT_LEVELS)[number];

export const LEVEL_LABELS: Record<TraitLevel, string> = {
  1: "Rec low",
  2: "Rec",
  3: "Amateur",
  4: "NBA",
  5: "Elite",
};

export const COMPARED_TRAITS = [
  "quickness",
  "size_length",
  "strength",
  "strong_hand_handle",
  "weak_hand_handle",
] as const satisfies readonly ComparedTrait[];

export type ComparedTraitKey = (typeof COMPARED_TRAITS)[number];

export interface TraitSides {
  readonly attacker: TraitLevel;
  readonly defender: TraitLevel;
}

export type MatchupLevels = Record<ComparedTraitKey, TraitSides>;

export const DEFAULT_TRAIT_LEVEL: TraitLevel = 3;

export const defaultMatchupLevels = (): MatchupLevels =>
  Object.fromEntries(
    COMPARED_TRAITS.map((trait) => [
      trait,
      { attacker: DEFAULT_TRAIT_LEVEL, defender: DEFAULT_TRAIT_LEVEL },
    ]),
  ) as MatchupLevels;

export const levelDiff = (attacker: TraitLevel, defender: TraitLevel): number =>
  attacker - defender;

export const levelsToEdge = (attacker: TraitLevel, defender: TraitLevel): TraitEdge => {
  const diff = levelDiff(attacker, defender);
  if (diff === 0) return "even";
  return diff > 0 ? "attacker_edge" : "defender_edge";
};

export const edgeMagnitude = (attacker: TraitLevel, defender: TraitLevel): number =>
  Math.abs(levelDiff(attacker, defender));

export const edgeToLevels = (
  edge: TraitEdge,
  base: TraitLevel = DEFAULT_TRAIT_LEVEL,
): TraitSides => {
  if (edge === "even") return { attacker: base, defender: base };
  if (edge === "attacker_edge") return { attacker: bumpLevel(base), defender: base };
  return { attacker: base, defender: bumpLevel(base) };
};

export const levelsToMatchup = (levels: MatchupLevels, base: MatchupExtras): Matchup =>
  ({
    ...base,
    quickness: levelsToEdge(levels.quickness.attacker, levels.quickness.defender),
    size_length: levelsToEdge(levels.size_length.attacker, levels.size_length.defender),
    strength: levelsToEdge(levels.strength.attacker, levels.strength.defender),
    strong_hand_handle: levelsToEdge(
      levels.strong_hand_handle.attacker,
      levels.strong_hand_handle.defender,
    ),
    weak_hand_handle: levelsToEdge(
      levels.weak_hand_handle.attacker,
      levels.weak_hand_handle.defender,
    ),
  }) satisfies Matchup;

export const matchupToLevels = (matchup: Matchup): MatchupLevels =>
  Object.fromEntries(
    COMPARED_TRAITS.map((trait) => [trait, edgeToLevels(matchup[trait])]),
  ) as MatchupLevels;

export const defaultMatchup = (): Matchup =>
  levelsToMatchup(defaultMatchupLevels(), {
    shooting_threat: "streaky",
    scouted_strong_hand: "known",
    strong_hand: { p1: "right" },
  });
