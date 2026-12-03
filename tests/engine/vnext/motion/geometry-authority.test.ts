import { describe, expect, it } from "vitest";
import {
  CharacterProfile,
  MotionClip,
  JOINT_NAMES,
  type Joints,
} from "../../../../schema/vnext/contract.js";
import { rigFromProfile } from "../../../../engine/vnext/character/geometry.js";
import { illustrativeProfileForSizeLevel } from "../../../../engine/vnext/character/profile.js";
import { residuals, retarget, targetBones } from "../../../../engine/vnext/motion/retarget.js";
import balanced from "../../../fixtures/vnext/profile-fixture-balanced.json" with { type: "json" };
import tall from "../../../fixtures/vnext/profile-fixture-tall.json" with { type: "json" };
import asymmetric from "../../../fixtures/vnext/profile-fixture-asymmetric.json" with { type: "json" };
import longReach from "../../../fixtures/vnext/profile-fixture-long-reach.json" with { type: "json" };
import synthetic from "../../../fixtures/vnext/clip-synthetic-held-stance.json" with { type: "json" };

const clip = MotionClip.parse(synthetic);
const base = () => CharacterProfile.parse(balanced);
const unknown = { unknown: "synthetic missing value" };
const length = (value: number) => ({
  value,
  units: "m" as const,
  provenance: { kind: "illustrative" as const, assumptionId: "geometry-authority-test" },
});
const paths = ["torso", "neckHead", "shoulderWidth", "hipWidth"] as const;
const pairs = ["upperArm", "forearm", "thigh", "shank", "foot"] as const;
const sides = ["left", "right"] as const;
const profiles = () => [
  ...[balanced, tall, asymmetric, longReach].map((p) => CharacterProfile.parse(p)),
  ...([1, 2, 3, 4, 5] as const).map(illustrativeProfileForSizeLevel),
];
const geometryFailure = {
  status: "unknown",
  reason: "target segment geometry is unknown or nonpositive",
};
const statureFailure = { status: "unknown", reason: "target stature is unknown or nonpositive" };

function assertUnavailable(p: CharacterProfile, path: string, invalid: boolean) {
  const rig = rigFromProfile(p);
  expect(rig.status).toBe("unknown");
  if (rig.status !== "unknown") throw new Error("expected unavailable geometry");
  expect(rig[invalid ? "invalidFields" : "missingFields"]).toEqual([path]);
  expect(targetBones(p)).toBeNull();
  expect(retarget(clip, p, "bones")).toEqual(geometryFailure);
  expect(retarget(clip, p, "raw").status).toBe("feasible");
  expect(retarget(clip, p, "uniform").status).toBe("feasible");
}

describe("W1 geometry authority", () => {
  it("keeps ordered geometry and independent anatomy across four profiles and five presets", () => {
    for (const p of profiles()) {
      const rig = rigFromProfile(p);
      if (rig.status !== "known") throw new Error(rig.missing.join(","));
      expect(rig.bones).toHaveLength(14);
      expect(targetBones(p)).toEqual(rig.bones);
      const returned = targetBones(p)!;
      returned[0]!.length = 100;
      expect(targetBones(p)).toEqual(rig.bones);
      const result = retarget(clip, p, "bones", { lockFeet: false });
      if (result.status !== "feasible") throw new Error(result.reason);
      expect(residuals(clip, result.frames, p).maxBoneError).toBeLessThanOrEqual(0.001);
    }
  });

  it("rejects every unknown, zero, negative and nonfinite required segment in the bone path", () => {
    const values = [
      unknown,
      length(0),
      length(-1),
      length(NaN),
      length(Infinity),
      length(-Infinity),
    ];
    for (const invalid of values) {
      for (const key of paths) {
        const p = base();
        p.geometry[key] = invalid;
        assertUnavailable(p, `geometry.${key}`, "value" in invalid);
      }
      for (const segment of pairs) {
        for (const side of sides) {
          const p = base();
          p.geometry[segment][side] = invalid;
          assertUnavailable(p, `geometry.${segment}.${side}`, "value" in invalid);
        }
      }
    }
  });

  it("requires target stature only for uniform scaling", () => {
    const valid = base();
    const referenceRaw = retarget(clip, valid, "raw");
    const referenceBones = retarget(clip, valid, "bones");
    expect(referenceRaw.status).toBe("feasible");
    expect(referenceBones.status).toBe("feasible");
    for (const stature of [unknown, length(0), length(-1), length(NaN), length(Infinity)]) {
      const p = base();
      p.geometry.stature = stature;
      expect(retarget(clip, p, "raw")).toEqual(referenceRaw);
      expect(retarget(clip, p, "bones")).toEqual(referenceBones);
      expect(retarget(clip, p, "uniform")).toEqual(statureFailure);
    }
  });

  it("does not read unrelated stable capacities or aggregate geometry for bones", () => {
    const p = base();
    const before = retarget(clip, p, "bones");
    p.geometry.mass = { unknown: "mass not required" };
    p.geometry.wingspan = unknown;
    p.geometry.pelvisHeight = unknown;
    p.geometry.standingReach = unknown;
    p.stance.forward.launchAccel = { unknown: "launch not required" };
    p.stance.left.brakeDecel = { unknown: "brake not required" };
    p.jump.quickTakeoffSpeed = { unknown: "jump not required" };
    expect(retarget(clip, p, "bones")).toEqual(before);
  });

  it("does not require a source leg length for raw or uniform", () => {
    const collapsed = structuredClone(clip);
    for (const frame of collapsed.frames) {
      for (const side of sides) {
        frame.joints[`${side}Knee`] = frame.joints[`${side}Hip`];
        frame.joints[`${side}Ankle`] = frame.joints[`${side}Hip`];
      }
    }
    expect(retarget(collapsed, base(), "raw").status).toBe("feasible");
    expect(retarget(collapsed, base(), "uniform").status).toBe("feasible");
    expect(retarget(collapsed, base(), "bones")).toEqual({
      status: "infeasible",
      reason: "source leg length is zero",
    });
  });

  it("isolates first-frame vertical extent to uniform scaling", () => {
    const flat = structuredClone(clip);
    for (const frame of flat.frames) {
      frame.joints = Object.fromEntries(
        JOINT_NAMES.map((name) => [name, [frame.joints[name][0], 0, frame.joints[name][2]]]),
      ) as unknown as Joints;
    }
    expect(retarget(flat, base(), "raw").status).toBe("feasible");
    expect(retarget(flat, base(), "bones", { lockFeet: false }).status).toBe("feasible");
    expect(retarget(flat, base(), "uniform")).toEqual({
      status: "infeasible",
      reason: "source stature cannot be inferred",
    });
  });

  it("requires complete target bones for residuals even if raw and uniform can play", () => {
    const p = base();
    p.geometry.torso = unknown;
    for (const variant of ["raw", "uniform"] as const) {
      const result = retarget(clip, p, variant);
      if (result.status !== "feasible") throw new Error(result.reason);
      expect(() => residuals(clip, result.frames, p)).toThrow("target segment geometry is unknown");
    }
  });
});
