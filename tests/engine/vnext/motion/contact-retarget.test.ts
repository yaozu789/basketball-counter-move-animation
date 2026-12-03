import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import {
  JOINT_NAMES,
  type CharacterProfile,
  type Joints,
  type MotionClip,
  type Vec3,
} from "../../../../schema/vnext/contract.js";
import { rigFromProfile } from "../../../../engine/vnext/character/geometry.js";
import { retarget } from "../../../../engine/vnext/motion/retarget.js";
import {
  contactRetarget,
  measureContactMotion,
  type AcceptedContact,
  type ContactRetargetOptions,
  type ContactRetargetResult,
} from "../../../../engine/vnext/motion/contact-retarget.js";
import {
  add,
  sub,
  norm,
  solveLeg,
  projectShift,
  blendDirection,
} from "../../../../engine/vnext/motion/contact-geometry.js";
const profile = (name = "balanced"): CharacterProfile =>
  JSON.parse(
    readFileSync(
      new URL(`../../../fixtures/vnext/profile-fixture-${name}.json`, import.meta.url),
      "utf8",
    ),
  ) as CharacterProfile;
const sides = ["left", "right"] as const;
const fixed: ContactRetargetOptions = { mode: "fixed", maxRootShift: 0, maxGapSeconds: 0.2 };
const projected: ContactRetargetOptions = { ...fixed, mode: "projected", maxRootShift: 0.2 };
const getRig = (p: CharacterProfile) => {
  const r = rigFromProfile(p);
  assert.equal(r.status, "known");
  if (r.status !== "known") throw new Error("missing fixture rig");
  return r.bones;
};
const feasible = (r: ContactRetargetResult) => {
  if (r.status !== "feasible") throw new Error(JSON.stringify(r));
  assert.ok(r.metrics.maxBoneError < 1e-8);
  assert.ok(r.metrics.maxAnchorError < 1e-8);
  assert.ok(r.metrics.durationEqual && !r.metrics.hasNonfinite);
  return r;
};
const close = (a: number, b: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);
// Independent synthetic rig with fixed hip/shoulder offsets and nonzero source-root/pelvis separation.
function clip(p = profile(), times = [0, 0.05, 0.1, 0.15], rootRise = 0): MotionClip {
  const len = Object.fromEntries(getRig(p).map((b) => [b.child, b.length]));
  const pelvis: Vec3 = [0, 0.8 + rootRise, 2];
  const chest = add(pelvis, [0, len.chest!, 0]);
  const joints = { pelvis, chest, head: add(chest, [0, len.head!, 0]) } as Joints;
  for (const side of sides) {
    const sign = side === "left" ? -1 : 1;
    const shoulder = add(chest, [(sign * len.rightShoulder!) / 2, 0, 0]);
    const hip = add(pelvis, [(sign * len.rightHip!) / 2, 0, 0]);
    const knee = add(hip, [0, -0.8 * len[`${side}Knee`]!, -0.6 * len[`${side}Knee`]!]);
    const ankle = add(knee, [0, -0.8 * len[`${side}Ankle`]!, 0.6 * len[`${side}Ankle`]!]);
    const elbow = add(shoulder, [0, -len[`${side}Elbow`]!, 0]);
    joints[`${side}Shoulder`] = shoulder;
    joints[`${side}Elbow`] = elbow;
    joints[`${side}Wrist`] = add(elbow, [0, 0, -len[`${side}Wrist`]!]);
    joints[`${side}Hip`] = hip;
    joints[`${side}Knee`] = knee;
    joints[`${side}Ankle`] = ankle;
    joints[`${side}Toe`] = add(ankle, [0, 0, -len[`${side}Toe`]!]);
  }
  return {
    contractVersion: "0.1.0",
    id: "clip-c-holdout",
    label: "Synthetic solver controls",
    kind: "synthetic",
    source: { declaredFps: null },
    rights: { status: "synthetic", license: "project-original", notes: "Algorithmic controls" },
    actors: ["p1"],
    transforms: ["court-local y-up"],
    frames: times.map((t) => ({
      t,
      sourceRoot: [0, 0, 2],
      joints: structuredClone(joints),
      ball: null,
      sourceHandBallContact: null,
      ballOwner: { kind: "unknown" },
      feet: {
        left: { state: "planted", source: "annotated" },
        right: { state: "planted", source: "annotated" },
      },
    })),
  };
}
function lock(
  c: MotionClip,
  side: "left" | "right" = "left",
  start = 0,
  end = c.frames.length - 1,
): AcceptedContact {
  const j = c.frames[start]!.joints;
  return {
    side,
    region: "full-foot",
    ankle: j[`${side}Ankle`],
    toe: j[`${side}Toe`],
    start: c.frames[start]!.t,
    end: c.frames[end]!.t,
    provenance: "synthetic-authored",
    evidence: "holdout anchor",
  };
}
const translate = (c: MotionClip, index: number, d: Vec3) => {
  const f = c.frames[index]!;
  f.joints = Object.fromEntries(JOINT_NAMES.map((j) => [j, add(f.joints[j], d)])) as Joints;
};
describe("explicit contact constrained retarget", () => {
  it("uses W1 exact lengths on all four fictional profiles and preserves timestamps", () => {
    for (const name of ["balanced", "tall", "asymmetric", "long-reach"]) {
      const p = profile(name),
        c = clip(p),
        constraints = [lock(c), lock(c, "right")];
      const before = JSON.stringify([c, p, constraints]);
      const r = feasible(contactRetarget(c, p, constraints, fixed));
      assert.deepEqual(r, contactRetarget(c, p, constraints, fixed));
      assert.equal(JSON.stringify([c, p, constraints]), before);
      assert.equal(r.metrics.maxPlantedDrift, 0);
      assert.equal(r.metrics.maxRootShift, 0);
      assert.equal(r.ballConsistency, "unverified");
      assert.ok(Object.isFrozen(r.accepted) && Object.isFrozen(r.accepted[0]));
      assert.ok(
        Object.isFrozen(
          (
            r.accepted[0] as Extract<
              AcceptedContact,
              {
                region: "full-foot";
              }
            >
          ).ankle,
        ),
      );
      assert.notDeepEqual(r.frames[0]!.root, r.frames[0]!.joints.pelvis);
    }
  });
  it("does not lock inferred candidates, low hover, or moving source-label geometry implicitly", () => {
    const p = profile(),
      c = clip(p);
    for (const [i, f] of c.frames.entries()) {
      f.feet.left = { state: "planted", source: "inferred" };
      f.feet.right = { state: "unknown", source: "unknown" };
      translate(c, i, [0.02 * i, 0.001, 0]);
    }
    const r = feasible(contactRetarget(c, p, [], fixed));
    const baseline = retarget(c, p, "bones", { lockFeet: false });
    assert.equal(baseline.status, "feasible");
    if (baseline.status === "feasible") assert.deepEqual(r.frames, baseline.frames);
    assert.equal(r.accepted.length, 0);
    assert.equal(contactRetarget(c, p, [lock(c)], fixed).status, "unknown");
    assert.equal(contactRetarget(c, p, [lock(c, "right")], fixed).status, "unknown");
  });
  it("rejects label disagreement and invalid, overlapping, or adjacent contradictory anchors", () => {
    const p = profile(),
      c = clip(p),
      a = lock(c);
    c.frames[1]!.feet.left = { state: "airborne", source: "annotated" };
    assert.equal(contactRetarget(c, p, [a], fixed).status, "unknown");
    c.frames[1]!.feet.left = { state: "planted", source: "annotated" };
    assert.equal(contactRetarget(c, p, [a, a], fixed).status, "invalid");
    assert.equal(contactRetarget(c, p, [{ ...a, start: 0.001 }], fixed).status, "invalid");
    const short = {
      ...lock(c, "left", 0, 1),
      region: "ankle",
      ankle: c.frames[0]!.joints.leftAnkle,
    } as const;
    const other = {
      ...lock(c, "left", 2, 3),
      region: "ankle",
      ankle: add(c.frames[2]!.joints.leftAnkle, [0.01, 0, 0]),
    } as const;
    const pure = (x: typeof short) => ({
      side: x.side,
      region: x.region,
      ankle: x.ankle,
      start: x.start,
      end: x.end,
      provenance: x.provenance,
      evidence: x.evidence,
    });
    assert.equal(contactRetarget(c, p, [pure(short), pure(other)], fixed).status, "invalid");
    const full = a as Extract<
      AcceptedContact,
      {
        region: "full-foot";
      }
    >;
    assert.equal(contactRetarget(c, p, [{ ...full, toe: full.ankle }], fixed).status, "infeasible");
  });
  it("rejects impossible double support and separates exhausted budget from impossibility", () => {
    const p = profile(),
      c = clip(p);
    const a = {
      side: "left",
      region: "ankle",
      ankle: [-2, 0, 2],
      start: 0,
      end: 0.15,
      provenance: "synthetic-authored",
      evidence: "impossible pair",
    } as const;
    const b = { ...a, side: "right", ankle: [2, 0, 2] } as const;
    const impossible = contactRetarget(c, p, [a, b], { ...projected, maxRootShift: 3 });
    assert.equal(impossible.status, "infeasible");
    if (impossible.status === "infeasible") assert.match(impossible.reason, /disjoint/);
    const limited = contactRetarget(c, p, [lock(c)], { ...projected, maxProjectionSweeps: 1 });
    assert.equal(limited.status, "unknown");
    if (limited.status === "unknown") assert.match(limited.reason, /budget/);
  });
  it("handles a toe-only plant with free heel articulation and an ankle-only point", () => {
    const p = profile(),
      c = clip(p),
      j0 = c.frames[0]!.joints,
      toe = j0.leftToe;
    const len = norm(sub(j0.leftToe, j0.leftAnkle));
    for (const [i, f] of c.frames.entries()) {
      const a = 0.15 * i;
      f.joints.leftToe = add(f.joints.leftAnkle, [0, -Math.sin(a) * len, -Math.cos(a) * len]);
    }
    const t = {
      side: "left",
      region: "toe",
      toe,
      start: 0,
      end: 0.15,
      provenance: "synthetic-authored",
      evidence: "toe pivot",
    } as const;
    const r = feasible(contactRetarget(c, p, [t], fixed));
    for (const f of r.frames) {
      assert.deepEqual(f.joints.leftToe, toe);
      close(norm(sub(f.joints.leftAnkle, toe)), len);
    }
    assert.ok(r.frames.at(-1)!.joints.leftAnkle[1] > r.frames[0]!.joints.leftAnkle[1]);
    const a = {
      side: "left",
      region: "ankle",
      ankle: j0.leftAnkle,
      start: 0,
      end: 0.15,
      provenance: "synthetic-authored",
      evidence: "ankle point",
    } as const;
    const ankle = feasible(contactRetarget(c, p, [a], fixed));
    assert.deepEqual(ankle.frames.at(-1)!.joints.leftAnkle, j0.leftAnkle);
    assert.notDeepEqual(ankle.frames.at(-1)!.joints.leftToe, toe);
  });
  it("rejects unknown/nonfinite geometry and nonfinite inputs without substituting a default", () => {
    const p = profile(),
      c = clip(p);
    const missing = structuredClone(p);
    missing.geometry.shank.left = { unknown: "test" };
    assert.equal(contactRetarget(c, missing, [], fixed).status, "unknown");
    const bad = structuredClone(p);
    bad.geometry.thigh.left = {
      ...bad.geometry.thigh.left,
      value: NaN,
    } as CharacterProfile["geometry"]["stature"];
    assert.equal(contactRetarget(c, bad, [], fixed).status, "unknown");
    const absent = {
      ...p,
      geometry: { ...p.geometry, thigh: undefined },
    } as unknown as CharacterProfile;
    assert.equal(contactRetarget(c, absent, [], fixed).status, "unknown");
    c.frames[1]!.joints.pelvis = [0, NaN, 2];
    assert.equal(contactRetarget(c, p, [], fixed).status, "invalid");
  });
  it("releases and replants independently and rejects an unreviewed time gap", () => {
    const p = profile(),
      c = clip(p, [0, 0.04, 0.08, 0.12, 0.16, 0.2, 0.24]);
    for (let i = 2; i <= 4; i++) {
      c.frames[i]!.feet.left = { state: "airborne", source: "annotated" };
      translate(c, i, [0.03 * (i - 1), 0.02, 0]);
    }
    for (let i = 5; i <= 6; i++) translate(c, i, [0.1, 0, 0]);
    const a = lock(c, "left", 0, 1),
      b = lock(c, "left", 5, 6);
    const r = feasible(contactRetarget(c, p, [a, b], projected));
    assert.deepEqual(r.frames[1]!.joints.leftAnkle, c.frames[0]!.joints.leftAnkle);
    assert.deepEqual(r.frames[6]!.joints.leftAnkle, c.frames[5]!.joints.leftAnkle);
    assert.notDeepEqual(r.frames[1]!.joints.leftAnkle, r.frames[6]!.joints.leftAnkle);
    c.frames[3]!.t = 0.3;
    assert.equal(contactRetarget(c, p, [], projected).status, "invalid");
    const gap = clip(p, [0, 0.04, 0.4]);
    assert.equal(contactRetarget(gap, p, [], projected).status, "invalid");
  });
  it("preserves asymmetric segment lengths under reflection and side swap", () => {
    const p = profile("asymmetric"),
      c = clip(p),
      mirror = structuredClone(p);
    for (const key of ["upperArm", "forearm", "thigh", "shank", "foot"] as const)
      mirror.geometry[key] = { left: p.geometry[key].right, right: p.geometry[key].left };
    const flipped = structuredClone(c);
    for (const f of flipped.frames) {
      const old = f.joints;
      f.joints = Object.fromEntries(
        JOINT_NAMES.map((name) => {
          const other = name.startsWith("left")
            ? `right${name.slice(4)}`
            : name.startsWith("right")
              ? `left${name.slice(5)}`
              : name;
          const v = old[other as keyof Joints];
          return [name, [-v[0], v[1], v[2]]];
        }),
      ) as unknown as Joints;
    }
    const result = feasible(
      contactRetarget(flipped, mirror, [lock(flipped), lock(flipped, "right")], fixed),
    );
    const original = feasible(contactRetarget(c, p, [lock(c), lock(c, "right")], fixed));
    close(
      norm(sub(result.frames[0]!.joints.leftHip, result.frames[0]!.joints.leftKnee)),
      norm(sub(original.frames[0]!.joints.rightHip, original.frames[0]!.joints.rightKnee)),
    );
  });
  it("solves bounded root displacement on a nonuniform clock and reports continuity violations", () => {
    const p = profile(),
      c = clip(p, [0, 0.03, 0.08, 0.11, 0.17, 0.24]);
    const a = lock(c),
      b = lock(c, "right");
    for (let i = 1; i < c.frames.length - 1; i++) translate(c, i, [0, 0.25, 0]);
    assert.equal(contactRetarget(c, p, [a, b], fixed).status, "infeasible");
    const r = feasible(contactRetarget(c, p, [a, b], { ...projected, mode: "temporal" }));
    assert.ok(r.metrics.maxRootShift > 0 && r.metrics.maxRootShift < 0.2);
    assert.deepEqual(
      r.frames.map((f) => f.t),
      c.frames.map((f) => f.t),
    );
    assert.deepEqual(r.metrics.rootEndpointDelta, [0, 0]);
    assert.equal(
      contactRetarget(c, p, [a, b], { ...projected, mode: "temporal", maxJointSpeed: 0.01 }).status,
      "unknown",
    );
  });
  it("uses midpoint velocity differences on irregular intervals, not nominal FPS", () => {
    const p = profile(),
      c = clip(p, [0, 0.1, 0.25]);
    const base = retarget(c, p, "bones", { lockFeet: false });
    assert.equal(base.status, "feasible");
    if (base.status !== "feasible") return;
    const frames = base.frames.map((f) => {
      const d: Vec3 = [f.t * f.t, 0, 0];
      return {
        t: f.t,
        root: add(f.root, d),
        joints: Object.fromEntries(JOINT_NAMES.map((j) => [j, add(f.joints[j], d)])) as Joints,
      };
    });
    const m = measureContactMotion(frames, base.frames, c, getRig(p), []);
    close(m.maxRootAcceleration, 2);
    close(m.maxJointAcceleration, 2);
    close(m.maxHipAcceleration, 2);
    close(m.maxRootSpeed, 0.35);
    close(m.maxRootShift, 0.0625);
  });
  it("handles straight/folded reach, rejects ambiguous planes and does not clamp", () => {
    const zero: Vec3 = [0, 0, 0];
    const straight = solveLeg(zero, [0, -1, 0], [0, -0.5, 0], 0.5, 0.5);
    assert.ok(straight);
    close(norm(straight.knee), 0.5);
    const near = solveLeg(zero, [0, -0.999999, 0], [0, -0.5, 0.1], 0.5, 0.5);
    assert.ok(near);
    close(norm(near.knee), 0.5);
    const folded = solveLeg(zero, [0, -0.600001, 0], [0, -0.7, 0.1], 0.8, 0.2);
    assert.ok(folded);
    close(norm(folded.knee), 0.8);
    close(norm(sub(folded.knee, [0, -0.600001, 0])), 0.2);
    assert.equal(solveLeg(zero, [0, -0.5, 0], [0, -0.7, 0.1], 0.8, 0.2), null);
    assert.equal(solveLeg(zero, [0, -1.001, 0], [0, -0.5, 0.1], 0.5, 0.5), null);
    assert.equal(solveLeg(zero, zero, [0, -0.5, 0.1], 0.5, 0.5), null);
    assert.equal(solveLeg(zero, [0, -0.8, 0], [0, -0.5, 0], 0.5, 0.5), null);
    assert.ok(solveLeg(zero, [0, -0.8, 0], [0, -0.5, 0], 0.5, 0.5, [0, 0, 1]));
    assert.equal(blendDirection([1, 0, 0], [-1, 0, 0], 0.5), null);
    assert.equal(projectShift(zero, [{ center: [2, 0, 0], radius: 0.5 }], 1), null);
  });
});
