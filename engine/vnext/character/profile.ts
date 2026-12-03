import {
  CharacterProfile as CharacterProfileSchema,
  type CharacterProfile,
} from "../../../schema/vnext/contract.js";
import balanced from "./illustrative-balanced.json" with { type: "json" };
import { profileDimensions, type ProfileFinding } from "./geometry.js";
import { scaleIllustrativeSize, type TraitLevel } from "./preset.js";

export { rigFromProfile, type RigResult, type ProfileFinding } from "./geometry.js";

export function validateProfile(profile: unknown): ProfileFinding[] {
  const parsed = CharacterProfileSchema.safeParse(profile);
  if (!parsed.success)
    return parsed.error.issues.map((issue) => ({
      check: "schema",
      status: "issue",
      path: issue.path.join("."),
      detail: `${issue.path.join(".")}: ${issue.message}`,
    }));
  return [
    { check: "schema", status: "pass", detail: "CONTRACT-01 schema accepted" },
    ...profileDimensions(parsed.data),
  ];
}

const baseProfile = CharacterProfileSchema.parse(balanced);

export function illustrativeProfileForSizeLevel(level: TraitLevel): CharacterProfile {
  return CharacterProfileSchema.parse(scaleIllustrativeSize(baseProfile, level));
}
