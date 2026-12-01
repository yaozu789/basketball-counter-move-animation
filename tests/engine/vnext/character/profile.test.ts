import { describe, expect, it } from "vitest";
import { CharacterProfile } from "../../../../schema/vnext/contract.js";
import {
  illustrativeProfileForSizeLevel,
  rigFromProfile,
  validateProfile,
} from "../../../../engine/vnext/character/profile.js";
import { plan1D } from "../../../../engine/vnext/motion/analytic.js";
import { proportionsForSizeLevel } from "../../../../render/proportions.js";
import balanced from "../../../fixtures/vnext/profile-fixture-balanced.json" with { type: "json" };
import asymmetric from "../../../fixtures/vnext/profile-fixture-asymmetric.json" with { type: "json" };

const base = CharacterProfile.parse(balanced);
const bones = (profile: CharacterProfile) => {
  const result = rigFromProfile(profile);
  if (result.status !== "known") throw new Error(result.missing.join(", "));
  return Object.fromEntries(result.bones.map((bone) => [bone.child, bone.length]));
};
const numeric = (field: CharacterProfile["geometry"]["stature"]) => {
  if ("unknown" in field) throw new Error(field.unknown);
  return field.value;
};

describe("character profile", () => {
  it("keeps arm and height geometry independent in the legacy adapter", () => {
    const neutral = illustrativeProfileForSizeLevel(3);
    const altered = CharacterProfile.parse({
      ...neutral,
      geometry: {
        ...neutral.geometry,
        upperArm: {
          ...neutral.geometry.upperArm,
          left: {
            value: 0.5,
            units: "m",
            provenance: { kind: "illustrative", assumptionId: "test-arm" },
          },
        },
      },
    });
    expect(bones(altered).leftElbow).toBe(0.5);
    expect(bones(altered).leftKnee).toBe(bones(neutral).leftKnee);
    expect(bones(altered).chest).toBe(bones(neutral).chest);
    const taller = CharacterProfile.parse({
      ...neutral,
      geometry: {
        ...neutral.geometry,
        stature: {
          value: 2,
          units: "m",
          provenance: { kind: "illustrative", assumptionId: "test-height" },
        },
      },
    });
    expect(bones(taller).leftElbow).toBe(bones(neutral).leftElbow);
    expect(bones(taller).leftKnee).toBe(bones(neutral).leftKnee);
  });

  it("keeps anatomical sides separate, including real asymmetry", () => {
    const a = CharacterProfile.parse(asymmetric);
    expect(bones(a).leftElbow).toBe(0.3);
    expect(bones(a).rightElbow).toBe(0.32);
    const mirrored = CharacterProfile.parse({
      ...a,
      geometry: {
        ...a.geometry,
        upperArm: { left: a.geometry.upperArm.right, right: a.geometry.upperArm.left },
      },
    });
    expect(bones(mirrored).leftElbow).toBe(0.32);
    expect(bones(mirrored).rightElbow).toBe(0.3);
  });

  it("reports missing and contradictory dimensions without replacing them", () => {
    const missing = CharacterProfile.parse({
      ...base,
      geometry: {
        ...base.geometry,
        forearm: { ...base.geometry.forearm, left: { unknown: "not measured" } },
      },
    });
    expect(rigFromProfile(missing)).toMatchObject({ status: "unknown", missing: ["leftWrist"] });
    expect(validateProfile(missing)).toContainEqual(
      expect.objectContaining({ check: "wingspan", status: "unknown" }),
    );
    const contradictory = CharacterProfile.parse({
      ...base,
      geometry: {
        ...base.geometry,
        wingspan: {
          value: 1,
          units: "m",
          provenance: { kind: "illustrative", assumptionId: "test" },
        },
      },
    });
    expect(validateProfile(contradictory)).toContainEqual(
      expect.objectContaining({ check: "wingspan", status: "issue" }),
    );
    expect(
      validateProfile({
        ...base,
        geometry: { ...base.geometry, thigh: { left: base.geometry.thigh.left } },
      }),
    ).toContainEqual(expect.objectContaining({ check: "schema", status: "issue" }));
  });

  it("keeps every adapted number fictional and illustrative, with SI lengths", () => {
    for (const level of [1, 2, 3, 4, 5] as const) {
      const profile = illustrativeProfileForSizeLevel(level);
      const factors = proportionsForSizeLevel(level);
      expect(profile.fictional).toBe(true);
      expect(CharacterProfile.safeParse(profile).success).toBe(true);
      expect(numeric(profile.geometry.stature) / factors.height).toBeCloseTo(
        numeric(base.geometry.stature),
      );
      expect(
        numeric(profile.geometry.upperArm.left) / numeric(base.geometry.upperArm.left),
      ).toBeCloseTo(factors.arm);
      expect(
        numeric(profile.geometry.shoulderWidth) / numeric(base.geometry.shoulderWidth),
      ).toBeCloseTo(factors.shoulder);
      for (const field of [
        profile.geometry.stature,
        profile.geometry.upperArm.left,
        profile.geometry.shoulderWidth,
      ]) {
        expect(
          "value" in field && field.units === "m" && field.provenance.kind === "illustrative",
        ).toBe(true);
      }
      expect(profile.geometry.mass).toEqual(base.geometry.mass);
    }
  });

  it("uses launch and brake independently for different curves to the same endpoint", () => {
    const weakBrake = CharacterProfile.parse({
      ...base,
      stance: {
        ...base.stance,
        forward: {
          ...base.stance.forward,
          brakeDecel: {
            value: 2,
            units: "m/s^2",
            provenance: { kind: "illustrative", assumptionId: "test-brake" },
          },
        },
      },
    });
    const fastLaunch = CharacterProfile.parse({
      ...base,
      stance: {
        ...base.stance,
        forward: {
          ...base.stance.forward,
          launchAccel: {
            value: 8,
            units: "m/s^2",
            provenance: { kind: "illustrative", assumptionId: "test-launch" },
          },
        },
      },
    });
    const plans = [
      plan1D(base, "forward", 2),
      plan1D(weakBrake, "forward", 2),
      plan1D(fastLaunch, "forward", 2),
    ];
    for (const plan of plans) {
      expect(plan.status).toBe("feasible");
      if (plan.status === "feasible") expect(plan.sample(plan.duration).position).toBeCloseTo(2);
    }
    if (plans.every((plan) => plan.status === "feasible")) {
      expect(plans[0]!.sample(0.3).position).not.toBeCloseTo(plans[2]!.sample(0.3).position);
      expect(plans[0]!.duration).not.toBeCloseTo(plans[1]!.duration);
    }
  });
});
