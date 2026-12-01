import { describe, expect, it } from "vitest";
import { CharacterProfile } from "../../../../schema/vnext/contract.js";
import {
  illustrativeProfileForSizeLevel,
  rigFromProfile,
  validateProfile,
} from "../../../../engine/vnext/character/profile.js";
import {
  accelerationFromSI,
  accelerationToSI,
  kgToMass,
  lengthToMeters,
  massToKg,
  metersToLength,
  mpsToSpeed,
  speedToMps,
} from "../../../../engine/vnext/character/units.js";
import { scaleIllustrativeSize } from "../../../../engine/vnext/character/preset.js";
import { advance, plan1D } from "../../../../engine/vnext/motion/analytic.js";
import { targetBones } from "../../../../engine/vnext/motion/retarget.js";
import { proportionsForSizeLevel } from "../../../../render/proportions.js";
import balanced from "../../../fixtures/vnext/profile-fixture-balanced.json" with { type: "json" };
import asymmetric from "../../../fixtures/vnext/profile-fixture-asymmetric.json" with { type: "json" };
import longReach from "../../../fixtures/vnext/profile-fixture-long-reach.json" with { type: "json" };
import tall from "../../../fixtures/vnext/profile-fixture-tall.json" with { type: "json" };

const profile = () => CharacterProfile.parse(balanced);
const known = <U extends string>(value: number, units: U) => ({
  value,
  units,
  provenance: { kind: "illustrative" as const, assumptionId: "fictional-w1-audit" },
});
const value = (field: CharacterProfile["geometry"]["stature"]) => {
  if ("unknown" in field) throw new Error(field.unknown);
  return field.value;
};
const getBones = (p: CharacterProfile) => {
  const result = rigFromProfile(p);
  if (result.status !== "known") throw new Error(result.missing.join(", "));
  return result.bones;
};
const freeze = <T>(x: T): T => {
  if (x !== null && typeof x === "object") {
    Object.values(x).forEach(freeze);
    Object.freeze(x);
  }
  return x;
};

describe("W1 profile audit", () => {
  it("matches the complete ordered 14-bone W3 mapping on each fictional fixture", () => {
    for (const raw of [balanced, asymmetric, longReach, tall]) {
      const p = CharacterProfile.parse(raw);
      const g = p.geometry;
      const expected = [
        ["pelvis", "chest", value(g.torso)],
        ["chest", "head", value(g.neckHead)],
        ["leftShoulder", "rightShoulder", value(g.shoulderWidth)],
        ["leftHip", "rightHip", value(g.hipWidth)],
        ["leftShoulder", "leftElbow", value(g.upperArm.left)],
        ["leftElbow", "leftWrist", value(g.forearm.left)],
        ["leftHip", "leftKnee", value(g.thigh.left)],
        ["leftKnee", "leftAnkle", value(g.shank.left)],
        ["leftAnkle", "leftToe", value(g.foot.left)],
        ["rightShoulder", "rightElbow", value(g.upperArm.right)],
        ["rightElbow", "rightWrist", value(g.forearm.right)],
        ["rightHip", "rightKnee", value(g.thigh.right)],
        ["rightKnee", "rightAnkle", value(g.shank.right)],
        ["rightAnkle", "rightToe", value(g.foot.right)],
      ].map(([parent, child, length]) => ({ parent, child, length }));
      expect(getBones(p)).toEqual(expected);
      expect(targetBones(p)).toEqual(expected);
    }
  });

  it("reports equality and recorded asymmetry without treating either as a defect", () => {
    const p = CharacterProfile.parse(asymmetric);
    const f = validateProfile(p);
    expect(f).toContainEqual(
      expect.objectContaining({
        check: "bilateral",
        path: "geometry.thigh",
        status: "pass",
        deltaMeters: 0,
      }),
    );
    const arm = f.find((x) => x.check === "bilateral" && x.path === "geometry.upperArm");
    expect(arm?.status).toBe("pass");
    expect(arm?.deltaMeters).toBeCloseTo(0.02);
    for (const segment of ["upperArm", "forearm", "thigh", "shank", "foot"] as const) {
      const { left, right } = p.geometry[segment];
      p.geometry[segment] = { left: right, right: left };
    }
    const mirror = validateProfile(p).find(
      (x) => x.check === "bilateral" && x.path === "geometry.upperArm",
    );
    expect(mirror?.deltaMeters).toBeCloseTo(-0.02);
    expect(getBones(p)).toEqual(targetBones(p));
    expect(getBones(p).find((b) => b.child === "leftElbow")?.length).toBe(0.32);
  });

  it("keeps schema failure separate from finite but invalid dimension values", () => {
    const p = profile();
    for (const bad of [
      { value: 1, units: "m" },
      known(1, "kg"),
      known(NaN, "m"),
      known(Infinity, "m"),
      { unknown: "" },
    ]) {
      expect(validateProfile({ ...p, geometry: { ...p.geometry, stature: bad } })).toContainEqual(
        expect.objectContaining({ check: "schema", status: "issue" }),
      );
    }
    p.geometry.stature = known(0, "m");
    p.geometry.mass = known(-1, "kg");
    p.geometry.upperArm.left = known(-1, "m");
    p.stance.forward.brakeDecel = known(0, "m/s^2");
    p.jump.quickTakeoffSpeed = known(0, "m/s");
    p.jump.preparedTakeoffSpeed = known(-1, "m/s");
    expect(CharacterProfile.safeParse(p).success).toBe(true);
    const f = validateProfile(p);
    for (const path of [
      "geometry.stature",
      "geometry.mass",
      "geometry.upperArm.left",
      "stance.forward.brakeDecel",
      "jump.preparedTakeoffSpeed",
    ]) {
      expect(f).toContainEqual(expect.objectContaining({ path, status: "issue" }));
    }
    expect(f).toContainEqual(
      expect.objectContaining({ path: "jump.quickTakeoffSpeed", status: "pass" }),
    );
    expect(plan1D(p, "forward", 2).status).toBe("infeasible");
  });

  it("reports unknown and invalid required geometry paths separately", () => {
    const p = profile();
    p.geometry.hipWidth = known(0, "m");
    p.geometry.forearm.left = { unknown: "not measured" };
    expect(rigFromProfile(p)).toEqual({
      status: "unknown",
      missing: ["rightHip", "leftWrist"],
      missingFields: ["geometry.forearm.left"],
      invalidFields: ["geometry.hipWidth"],
    });
    expect(targetBones(p)).toBeNull();
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "bilateral", path: "geometry.forearm", status: "unknown" }),
    );
    p.geometry.hipWidth = known(NaN, "m");
    expect(rigFromProfile(p)).toMatchObject({
      status: "unknown",
      invalidFields: ["geometry.hipWidth"],
    });
    p.geometry.hipWidth = profile().geometry.hipWidth;
    p.geometry.forearm.left = profile().geometry.forearm.left;
    p.geometry.stature = { unknown: "not measured" };
    expect(rigFromProfile(p).status).toBe("known");
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "stature", status: "unknown" }),
    );
  });

  it("limits aggregate checks to their stated geometric convention", () => {
    const p = profile();
    p.geometry.stature = known(1, "m");
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "stature", status: "pass" }),
    );
    p.geometry.stature = known(0.5, "m");
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "stature", status: "issue" }),
    );
    p.geometry.wingspan = known(1, "m");
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "wingspan", status: "issue" }),
    );
    p.geometry.wingspan = {
      value: 1,
      units: "m",
      provenance: {
        kind: "measured",
        protocol: "unspecified landmark protocol",
        evidenceRef: "fictional-test-only",
      },
    };
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "wingspan", status: "unknown" }),
    );
  });

  it("retains all five existing scale factors and illustrative provenance", () => {
    const p = profile();
    for (const level of [1, 2, 3, 4, 5] as const) {
      const adapted = illustrativeProfileForSizeLevel(level);
      const f = proportionsForSizeLevel(level);
      expect(adapted.fictional).toBe(true);
      expect(adapted.id).toBe(`profile-legacy-size-${level}`);
      for (const key of ["stature", "pelvisHeight", "torso", "neckHead"] as const) {
        expect(adapted.geometry[key]).toEqual({
          value: value(p.geometry[key]) * f.height,
          units: "m",
          provenance: { kind: "illustrative", assumptionId: `legacy-size-level-${level}` },
        });
      }
      for (const key of ["shoulderWidth", "hipWidth", "wingspan"] as const) {
        expect(adapted.geometry[key]).toEqual({
          value: value(p.geometry[key]) * (key === "wingspan" ? f.arm : f.shoulder),
          units: "m",
          provenance: { kind: "illustrative", assumptionId: `legacy-size-level-${level}` },
        });
      }
      for (const key of ["upperArm", "forearm", "thigh", "shank", "foot"] as const) {
        for (const side of ["left", "right"] as const) {
          const factor = key === "upperArm" || key === "forearm" ? f.arm : f.height;
          expect(adapted.geometry[key][side]).toEqual({
            value: value(p.geometry[key][side]) * factor,
            units: "m",
            provenance: { kind: "illustrative", assumptionId: `legacy-size-level-${level}` },
          });
        }
      }
      for (const key of ["standingReach", "mass"] as const) {
        expect(adapted.geometry[key]).toEqual(p.geometry[key]);
      }
      for (const key of ["stance", "jump", "handling", "preferredHand"] as const) {
        expect(adapted[key]).toEqual(p[key]);
      }
      expect(getBones(adapted)).toEqual(targetBones(adapted));
      expect(validateProfile(adapted).filter((x) => x.status === "issue")).toEqual([]);
    }
    expect(() => illustrativeProfileForSizeLevel(0 as never)).toThrow(RangeError);
  });

  it("does not mutate inputs or share mutable preset state", () => {
    const p = freeze(profile());
    const before = structuredClone(p);
    validateProfile(p);
    rigFromProfile(p);
    expect(p).toEqual(before);
    const a = illustrativeProfileForSizeLevel(3);
    a.geometry.torso = known(9, "m");
    a.stance.left.launchAccel = known(9, "m/s^2");
    expect(illustrativeProfileForSizeLevel(3).geometry.torso).toEqual({
      value: value(p.geometry.torso),
      units: "m",
      provenance: { kind: "illustrative", assumptionId: "legacy-size-level-3" },
    });
    expect(illustrativeProfileForSizeLevel(3).stance).toEqual(p.stance);
  });

  it("rejects a nonillustrative preset source and a nonfinite segment sum", () => {
    const p = profile();
    p.geometry.upperArm.left = known(Number.MAX_VALUE, "m");
    p.geometry.upperArm.right = known(Number.MAX_VALUE, "m");
    expect(validateProfile(p)).toContainEqual(
      expect.objectContaining({ check: "wingspan", status: "issue" }),
    );
    const source = profile();
    source.stance.forward.launchAccel = {
      value: 4,
      units: "m/s^2",
      provenance: { kind: "measured", protocol: "fictional-test", evidenceRef: "test" },
    };
    expect(() => scaleIllustrativeSize(source, 3)).toThrow();
  });

  it("integrates the existing W3 phases to equal endpoints with different curves", () => {
    const base = profile();
    const weakBrake = profile();
    const fastLaunch = profile();
    weakBrake.stance.forward.brakeDecel = known(2, "m/s^2");
    fastLaunch.stance.forward.launchAccel = known(8, "m/s^2");
    const plans = [base, weakBrake, fastLaunch].map((p) => {
      const plan = plan1D(p, "forward", 2);
      if (plan.status !== "feasible") throw new Error(plan.reason);
      let state = { position: 0, velocity: 0 };
      for (const phase of plan.phases) {
        state = advance(state.position, state.velocity, phase.acceleration, phase.duration);
      }
      expect(state.position).toBeCloseTo(2, 10);
      expect(state.velocity).toBeCloseTo(0, 10);
      return plan;
    });
    expect(plans[0]!.duration).not.toBeCloseTo(plans[1]!.duration);
    expect(plans[0]!.sample(0.3).position).not.toBeCloseTo(plans[2]!.sample(0.3).position);
  });

  it("converts units without fitting, including round trips and known zero", () => {
    expect(lengthToMeters(1, "in")).toBe(0.0254);
    expect(lengthToMeters(1, "ft")).toBe(0.3048);
    expect(lengthToMeters(100, "cm")).toBe(1);
    expect(massToKg(1, "lb")).toBe(0.45359237);
    expect(speedToMps(36, "km/h")).toBe(10);
    expect(accelerationToSI(1, "ft/s^2")).toBe(0.3048);
    expect(metersToLength(lengthToMeters(70, "in"), "in")).toBeCloseTo(70);
    expect(kgToMass(massToKg(100, "lb"), "lb")).toBeCloseTo(100);
    expect(mpsToSpeed(speedToMps(12, "mph"), "mph")).toBeCloseTo(12);
    expect(accelerationFromSI(accelerationToSI(12, "ft/s^2"), "ft/s^2")).toBeCloseTo(12);
    expect(lengthToMeters(0, "cm")).toBe(0);
    expect(lengthToMeters(-1, "cm")).toBe(-0.01);
    expect(() => lengthToMeters(Infinity, "m")).toThrow(RangeError);
    expect(() => lengthToMeters(1, "invalid" as never)).toThrow(RangeError);
  });
});
