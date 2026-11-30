import {
  CharacterProfile as CharacterProfileSchema,
  type CharacterProfile,
  type JointName,
} from "../../../schema/vnext/contract.js";
import balanced from "../../../tests/fixtures/vnext/profile-fixture-balanced.json" with { type: "json" };

type TraitLevel = 1 | 2 | 3 | 4 | 5;
const legacyFactors = {
  1: { height: 0.9, arm: 0.87, shoulder: 0.91 },
  2: { height: 0.96, arm: 0.94, shoulder: 0.95 },
  3: { height: 1, arm: 1, shoulder: 1 },
  4: { height: 1.07, arm: 1.06, shoulder: 1.05 },
  5: { height: 1.14, arm: 1.13, shoulder: 1.09 },
} as const;
type Length = CharacterProfile["geometry"]["stature"];
type Bone = { readonly parent: JointName; readonly child: JointName; readonly length: number };
export type ProfileFinding = {
  readonly check: "schema" | "wingspan" | "stature" | "bilateral";
  readonly status: "pass" | "issue" | "unknown";
  readonly detail: string;
};
export type RigResult =
  | { readonly status: "known"; readonly bones: readonly Bone[] }
  | { readonly status: "unknown"; readonly missing: readonly string[] };

const value = (length: Length): number | null => ("value" in length ? length.value : null);
const sides = ["left", "right"] as const;
const bilateral = ["upperArm", "forearm", "thigh", "shank", "foot"] as const;

export function validateProfile(profile: unknown): ProfileFinding[] {
  const parsed = CharacterProfileSchema.safeParse(profile);
  if (!parsed.success)
    return parsed.error.issues.map((issue) => ({
      check: "schema",
      status: "issue",
      detail: `${issue.path.join(".")}: ${issue.message}`,
    }));
  const g = parsed.data.geometry;
  const findings: ProfileFinding[] = [];
  for (const segment of bilateral) {
    for (const side of sides) {
      const length = g[segment][side];
      findings.push({
        check: "bilateral",
        status: "unknown" in length ? "unknown" : length.value > 0 ? "pass" : "issue",
        detail: `geometry.${segment}.${side}${"unknown" in length ? `: ${length.unknown}` : " must be positive"}`,
      });
    }
  }
  for (const [name, total, parts] of [
    [
      "wingspan",
      g.wingspan,
      [g.shoulderWidth, g.upperArm.left, g.forearm.left, g.upperArm.right, g.forearm.right],
    ],
    ["stature", g.stature, [g.pelvisHeight, g.torso, g.neckHead]],
  ] as const) {
    const measures = [total, ...parts].map(value);
    const unknown = measures.some((item) => item === null);
    const minimum = parts.reduce<number>((sum, part) => sum + (value(part) ?? 0), 0);
    findings.push({
      check: name,
      status: unknown ? "unknown" : value(total)! + 1e-9 < minimum ? "issue" : "pass",
      detail: unknown
        ? `${name} or a required segment is unknown`
        : `${name} must be at least the modeled segment sum (${minimum} m)`,
    });
  }
  return findings;
}

export function rigFromProfile(profile: CharacterProfile): RigResult {
  const g = profile.geometry;
  const specs: readonly [JointName, JointName, Length][] = [
    ["pelvis", "chest", g.torso],
    ["chest", "head", g.neckHead],
    ["leftShoulder", "rightShoulder", g.shoulderWidth],
    ["leftHip", "rightHip", g.hipWidth],
    ...sides.flatMap((side): [JointName, JointName, Length][] => [
      [`${side}Shoulder`, `${side}Elbow`, g.upperArm[side]],
      [`${side}Elbow`, `${side}Wrist`, g.forearm[side]],
      [`${side}Hip`, `${side}Knee`, g.thigh[side]],
      [`${side}Knee`, `${side}Ankle`, g.shank[side]],
      [`${side}Ankle`, `${side}Toe`, g.foot[side]],
    ]),
  ];
  const missing = specs
    .filter(([, , length]) => value(length) === null || value(length)! <= 0)
    .map(([, child]) => child);
  if (missing.length) return { status: "unknown", missing };
  return {
    status: "known",
    bones: specs.map(([parent, child, length]) => ({ parent, child, length: value(length)! })),
  };
}

const baseProfile = CharacterProfileSchema.parse(balanced);

export function illustrativeProfileForSizeLevel(level: TraitLevel): CharacterProfile {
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
  return CharacterProfileSchema.parse({
    ...baseProfile,
    id: `profile-legacy-size-${level}`,
    label: `Illustrative legacy size/length level ${level}`,
    notes: `Scaled from fictional balanced fixture using legacy height ${factors.height}, arm ${factors.arm}, shoulder ${factors.shoulder}. Other capacities remain illustrative fixture values or unknown.`,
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
  });
}
