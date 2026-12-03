import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CharacterProfile,
  MotionClip,
  JOINT_NAMES,
  type Joints,
} from "../../../../schema/vnext/contract.js";
import { advance, braking, plan1D } from "../../../../engine/vnext/motion/analytic.js";
import { residuals, retarget } from "../../../../engine/vnext/motion/retarget.js";

const fixture = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../../../fixtures/vnext/${name}.json`, import.meta.url), "utf8"),
  ) as unknown;
const clip = MotionClip.parse(fixture("clip-synthetic-held-stance"));
const profiles = ["balanced", "tall", "asymmetric", "long-reach"].map((name) =>
  CharacterProfile.parse(fixture(`profile-fixture-${name}`)),
);
const feasible = <T extends { status: string }>(result: T): Extract<T, { status: "feasible" }> => {
  expect(result.status).toBe("feasible");
  if (result.status !== "feasible") throw new Error(JSON.stringify(result));
  return result as Extract<T, { status: "feasible" }>;
};

describe("analytic 1D motion", () => {
  it("advances a constant-acceleration phase exactly", () => {
    expect(advance(2, 3, -4, 0.5)).toEqual({ position: 3, velocity: 1 });
  });
  it("solves rest-to-rest triangular and capped profiles", () => {
    const short = feasible(plan1D(profiles[0]!, "forward", 2));
    expect(short.phases).toHaveLength(2);
    expect(short.phases[0]!.duration * 4).toBeCloseTo(Math.sqrt((2 * 2 * 4 * 5) / 9));
    expect(short.sample(short.duration).position).toBe(2);
    const long = feasible(plan1D(profiles[0]!, "forward", 20));
    expect(long.phases).toHaveLength(3);
    expect(long.phases[1]!.acceleration).toBe(0);
    expect(long.sample(long.duration).velocity).toBe(0);
    expect(long.sample(long.duration).position).toBe(20);
  });
  it("solves nonzero entry and exit boundaries", () => {
    const plan = feasible(plan1D(profiles[0]!, "forward", 4, 1, 2));
    expect(plan.sample(0).velocity).toBe(1);
    expect(plan.sample(plan.duration).velocity).toBe(2);
    expect(plan.sample(plan.duration).position).toBe(4);
    const before = plan.sample(plan.phases[0]!.duration - 1e-7);
    const after = plan.sample(plan.phases[0]!.duration + 1e-7);
    expect(Math.abs(after.velocity - before.velocity)).toBeLessThan(1e-5);
  });
  it("computes braking and rejects an impossible boundary", () => {
    expect(braking(3, 6)).toEqual({ time: 0.5, distance: 0.75 });
    expect(plan1D(profiles[0]!, "forward", 0.1, 4, 0).status).toBe("infeasible");
  });
  it("preserves signed entry momentum through reversal", () => {
    const plan = feasible(plan1D(profiles[0]!, "left", 1, -2, 0));
    expect(plan.sample(0).velocity).toBe(-2);
    expect(plan.sample(plan.phases[0]!.duration).velocity).toBeCloseTo(0);
    expect(plan.sample(plan.phases[0]!.duration).position).toBeLessThan(0);
    expect(plan.sample(plan.duration).position).toBe(1);
  });
  it("uses profile capacities and preserves unknowns", () => {
    const balanced = feasible(plan1D(profiles[0]!, "forward", 2));
    const asymmetric = feasible(plan1D(profiles[2]!, "forward", 2));
    expect(balanced.duration).not.toBeCloseTo(asymmetric.duration);
    expect(balanced.sample(0.2).position).not.toBeCloseTo(asymmetric.sample(0.2).position);
    const unknown = structuredClone(profiles[0]!);
    unknown.stance.forward.launchAccel = { unknown: "unmeasured" };
    expect(plan1D(unknown, "forward", 2).status).toBe("unknown");
  });
});

describe("clip retarget", () => {
  it("reports all three variants on four synthetic profiles", () => {
    for (const profile of profiles)
      for (const variant of ["raw", "uniform", "bones"] as const) {
        const result = feasible(retarget(clip, profile, variant));
        const m = residuals(clip, result.frames, profile);
        console.log(
          JSON.stringify({
            profile: profile.id,
            variant,
            maxBoneError: m.maxBoneError,
            plantedDrift: m.plantedDrift,
            rootVelocityRatio: m.rootVelocityRatio,
            maxJointJump: m.maxJointJump,
            hasNaN: m.hasNaN,
            durationEqual: m.durationEqual,
          }),
        );
        expect(m.hasNaN).toBe(false);
        expect(m.durationEqual).toBe(true);
        if (variant === "bones") {
          expect(m.maxBoneError).toBeLessThanOrEqual(0.001);
          expect(m.plantedDrift).toBeLessThanOrEqual(0.005);
        }
      }
  });
  it("retargets each anatomical side to its own asymmetric lengths", () => {
    const profile = profiles[2]!;
    const frame = feasible(retarget(clip, profile, "bones")).frames[0]!;
    const length = (a: keyof Joints, b: keyof Joints) =>
      Math.hypot(...frame.joints[a].map((v, i) => v - frame.joints[b][i]!));
    const left = profile.geometry.upperArm.left,
      right = profile.geometry.upperArm.right;
    if (!("value" in left && "value" in right)) throw new Error("fixture arms need lengths");
    expect(length("leftShoulder", "leftElbow")).toBeCloseTo(left.value);
    expect(length("rightShoulder", "rightElbow")).toBeCloseTo(right.value);
    const shoulderWidth = profile.geometry.shoulderWidth;
    const hipWidth = profile.geometry.hipWidth;
    if (!("value" in shoulderWidth && "value" in hipWidth)) throw new Error("fixture needs widths");
    expect(length("leftShoulder", "rightShoulder")).toBeCloseTo(shoulderWidth.value);
    expect(length("leftHip", "rightHip")).toBeCloseTo(hipWidth.value);
    expect(frame.joints.leftShoulder[0]).toBeLessThan(frame.joints.chest[0]);
    expect(frame.joints.rightShoulder[0]).toBeGreaterThan(frame.joints.chest[0]);
  });
  it("can leave planted feet unlocked for comparison", () => {
    const unlocked = feasible(retarget(clip, profiles[0]!, "bones", { lockFeet: false }));
    expect(residuals(clip, unlocked.frames, profiles[0]!).plantedDrift).toBeGreaterThan(0);
  });
  it("F08: rejects a locked foot when the pelvis target exceeds leg reach", () => {
    const unreachable = structuredClone(clip);
    const frame = unreachable.frames[1]!;
    frame.sourceRoot = [frame.sourceRoot[0] + 2, frame.sourceRoot[1], frame.sourceRoot[2]];
    frame.joints = Object.fromEntries(
      JOINT_NAMES.map((joint) => [
        joint,
        [frame.joints[joint][0] + 2, frame.joints[joint][1], frame.joints[joint][2]],
      ]),
    ) as unknown as Joints;
    const result = retarget(unreachable, profiles[0]!, "bones");
    expect(result.status).toBe("infeasible");
    if (result.status === "infeasible")
      expect(result.reason).toMatch(/planted foot beyond leg reach/);
  });
});

const privatePath = process.env.BCM_PRIVATE_CLIP;
it.skipIf(!privatePath)("prints private clip metrics without assertions or artifacts", () => {
  const privateClip = MotionClip.parse(JSON.parse(readFileSync(privatePath!, "utf8")));
  for (const profile of profiles)
    for (const variant of ["raw", "uniform", "bones"] as const) {
      const result = retarget(privateClip, profile, variant);
      console.log(
        JSON.stringify({
          clip: privateClip.id,
          profile: profile.id,
          variant,
          status: result.status,
          ...(result.status === "feasible"
            ? residuals(privateClip, result.frames, profile)
            : { reason: result.reason }),
        }),
      );
    }
});
