import type { CharacterProfile } from "../../../schema/vnext/contract.js";

export type TraitLevel = 1 | 2 | 3 | 4 | 5;
const legacyFactors = {
  1: { height: 0.9, arm: 0.87, shoulder: 0.91 },
  2: { height: 0.96, arm: 0.94, shoulder: 0.95 },
  3: { height: 1, arm: 1, shoulder: 1 },
  4: { height: 1.07, arm: 1.06, shoulder: 1.05 },
  5: { height: 1.14, arm: 1.13, shoulder: 1.09 },
} as const;
type Length = CharacterProfile["geometry"]["stature"];
const bilateral = ["upperArm", "forearm", "thigh", "shank", "foot"] as const;

function isIllustrativeTree(value: unknown): boolean {
  if (value === null || typeof value !== "object") return true;
  if ("provenance" in value) {
    const p = value.provenance;
    return p !== null && typeof p === "object" && "kind" in p && p.kind === "illustrative";
  }
  return Object.values(value).every(isIllustrativeTree);
}

export function scaleIllustrativeSize(base: CharacterProfile, level: TraitLevel): CharacterProfile {
  if (!base.fictional || !isIllustrativeTree(base))
    throw new Error("Legacy size preset must be fictional with illustrative provenance");
  if (typeof level !== "number" || !Object.hasOwn(legacyFactors, level))
    throw new RangeError("Unknown legacy size level");
  const baseProfile = structuredClone(base);
  const factors = legacyFactors[level];
  const scale = (length: Length, factor: number): Length =>
    "unknown" in length
      ? length
      : {
          value: length.value * factor,
          units: "m",
          provenance: { kind: "illustrative", assumptionId: `legacy-size-level-${level}` },
        };
  const g = baseProfile.geometry;
  const pair = (segment: (typeof bilateral)[number], factor: number) => ({
    left: scale(g[segment].left, factor),
    right: scale(g[segment].right, factor),
  });
  return {
    ...baseProfile,
    id: `profile-legacy-size-${level}`,
    label: `Illustrative legacy size/length level ${level}`,
    notes: `Scaled from fictional balanced preset using legacy height ${factors.height}, arm ${factors.arm}, shoulder ${factors.shoulder}. Hip width uses the shoulder factor; wingspan uses the arm factor. Standing reach is not fitted. Other capacities remain illustrative preset values or unknown.`,
    geometry: {
      ...g,
      stature: scale(g.stature, factors.height),
      pelvisHeight: scale(g.pelvisHeight, factors.height),
      torso: scale(g.torso, factors.height),
      neckHead: scale(g.neckHead, factors.height),
      shoulderWidth: scale(g.shoulderWidth, factors.shoulder),
      hipWidth: scale(g.hipWidth, factors.shoulder),
      upperArm: pair("upperArm", factors.arm),
      forearm: pair("forearm", factors.arm),
      thigh: pair("thigh", factors.height),
      shank: pair("shank", factors.height),
      foot: pair("foot", factors.height),
      wingspan: scale(g.wingspan, factors.arm),
      standingReach: g.standingReach,
      mass: g.mass,
    },
  };
}
