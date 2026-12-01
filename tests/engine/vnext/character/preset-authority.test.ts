import { describe, expect, it } from "vitest";
import { CharacterProfile } from "../../../../schema/vnext/contract.js";
import { illustrativeProfileForSizeLevel } from "../../../../engine/vnext/character/profile.js";
import { scaleIllustrativeSize } from "../../../../engine/vnext/character/preset.js";
import { proportionsForSizeLevel } from "../../../../render/proportions.js";
import balanced from "../../../fixtures/vnext/profile-fixture-balanced.json" with { type: "json" };
import preset from "../../../../engine/vnext/character/illustrative-balanced.json" with { type: "json" };

describe("illustrative preset boundary", () => {
  it("preserves the original synthetic baseline, including provenance and unknowns", () => {
    expect(preset).toEqual(balanced);
    const base = CharacterProfile.parse(balanced);
    for (const level of [1, 2, 3, 4, 5] as const) {
      const p = illustrativeProfileForSizeLevel(level);
      expect(p).toEqual(scaleIllustrativeSize(base, level));
      const f = proportionsForSizeLevel(level);
      expect(p.geometry.hipWidth).toMatchObject({
        value: balanced.geometry.hipWidth.value * f.shoulder,
      });
      expect(p.geometry.wingspan).toMatchObject({
        value: balanced.geometry.wingspan.value * f.arm,
      });
      expect(p.geometry.mass).toEqual(base.geometry.mass);
      expect(p.geometry.standingReach).toEqual(base.geometry.standingReach);
      expect(p.stance).toEqual(base.stance);
      expect(p.jump).toEqual(base.jump);
      expect(p.handling).toEqual(base.handling);
    }
  });
});
