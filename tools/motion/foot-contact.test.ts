import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { Vec3 } from "../../schema/vnext/contract.ts";
import {
  DEFAULT_CONTACT_CONFIG,
  inferFootContacts,
  type ContactSample,
  type FloorReference,
} from "./foot-contact.ts";

const marker = (offsetY: number) => ({ offsetY, uncertainty: 0 });
const floor: FloorReference = {
  y: 0,
  uncertainty: 0,
  reference: "fictional flat floor and marker offsets",
  markers: {
    left: { ankle: marker(0.08), toe: marker(0.02) },
    right: { ankle: marker(0.08), toe: marker(0.02) },
  },
};
type Pose = { ankle: Vec3; toe: Vec3 };
const pose = (x: number, lift = 0): Pose => ({
  ankle: [x, 0.08 + lift, 0],
  toe: [x, 0.02 + lift, -0.16],
});
const times = [0, 0.025, 0.06, 0.09, 0.13, 0.17, 0.21, 0.25, 0.29];
const series = (
  left: (t: number, i: number) => Pose = () => pose(-0.2),
  right: (t: number, i: number) => Pose = () => pose(0.2),
  ts = times,
): ContactSample[] =>
  ts.map((t, i) => {
    const l = left(t, i);
    const r = right(t, i);
    return {
      t,
      joints: { leftAnkle: l.ankle, leftToe: l.toe, rightAnkle: r.ankle, rightToe: r.toe },
    };
  });
const run = (samples = series()) => inferFootContacts(samples, floor);
const all = (r: ReturnType<typeof run>, side: "left" | "right", state: string) =>
  assert.ok(
    r.frames.every((f) => f.feet[side].state === state),
    JSON.stringify(r.frames.map((f) => f.feet[side])),
  );

describe("foot contact inference", () => {
  it("infers both standing feet and includes the start and end", () => {
    const result = run();
    all(result, "left", "planted");
    all(result, "right", "planted");
    assert.ok(
      result.frames.every(
        (f) => f.feet.left.source === "inferred" && f.diagnostics.left.lock === "candidate",
      ),
    );
    assert.deepEqual(result.transitions, []);
    assert.equal(result.method, "calibrated-contact-v1");
  });

  it("distinguishes lifted foot, stationary midair, and both airborne", () => {
    const one = run(series(() => pose(-0.2, 0.15)));
    all(one, "left", "airborne");
    all(one, "right", "planted");
    const both = run(
      series(
        (t) => pose(-0.2 + t, 0.2),
        (t) => pose(0.2 + t, 0.2),
      ),
    );
    all(both, "left", "airborne");
    all(both, "right", "airborne");
    assert.ok(both.frames.every((f) => f.diagnostics.left.lock === "not-applicable"));
  });

  it("does not mistake fast floor sliding for either flight or static support", () => {
    const result = run(series((t) => pose(-0.2 + t * 0.8)));
    all(result, "left", "unknown");
    assert.ok(result.frames.every((f) => f.diagnostics.left.reason === "near-floor-motion"));
  });

  it("rejects a stationary lock on slow cumulative drift", () => {
    const result = run(series((t) => pose(-0.2 + t * 0.1)));
    all(result, "left", "planted");
    assert.ok(result.frames.every((f) => f.diagnostics.left.lock === "moving"));
  });

  it("keeps toe contact during heel lift without fixing the ankle", () => {
    const result = run(
      series((t) => ({
        ankle: [-0.2, 0.08 + t * 0.3, -t * 0.12],
        toe: [-0.2, 0.02, -0.16],
      })),
    );
    all(result, "left", "planted");
    assert.ok(result.frames.every((f) => f.diagnostics.left.lock === "moving"));
  });

  it("permits a calibrated stationary ankle proxy when toes lift", () => {
    const result = run(
      series((t) => ({ ankle: [-0.2, 0.08, 0], toe: [-0.2, 0.02 + t * 0.3, -0.16] })),
    );
    all(result, "left", "planted");
    assert.ok(result.frames.every((f) => f.diagnostics.left.lock === "moving"));
  });

  it("uses a strong seed and weak band to suppress noisy threshold chatter", () => {
    const result = run(series((_t, i) => pose(-0.2, i % 2 ? 0.008 : 0.002)));
    all(result, "left", "planted");
    assert.ok(result.frames.some((f) => f.diagnostics.left.reason === "height-speed-band"));
    const biased = run(series((_t, i) => pose(-0.2, i % 2 ? 0.014 : 0.007)));
    all(biased, "left", "unknown");
    const weak = run(series(() => pose(-0.2, 0.019)));
    all(weak, "left", "unknown");
  });

  it("uses real dt and handles one-sided endpoint velocities", () => {
    const result = inferFootContacts(
      series((t) => pose(t * 0.4)),
      floor,
      { positionNoise: 0 },
    );
    for (const frame of result.frames) {
      assert.ok(Math.abs(frame.diagnostics.left.markers.toe.speed! - 0.4) < 1e-12);
      assert.equal(frame.feet.left.state, "unknown");
    }
  });

  it("is invariant under swapping anatomical feet and reflecting x", () => {
    const a = series(
      (t) => pose(-0.2 + t * 0.7),
      () => pose(0.2, 0.1),
    );
    const flip = (v: Vec3): Vec3 => [-v[0], v[1], v[2]];
    const b = a.map((f) => ({
      t: f.t,
      joints: {
        leftAnkle: flip(f.joints.rightAnkle!),
        leftToe: flip(f.joints.rightToe!),
        rightAnkle: flip(f.joints.leftAnkle!),
        rightToe: flip(f.joints.leftToe!),
      },
    }));
    const ar = run(a);
    const br = run(b);
    for (const [i, f] of ar.frames.entries()) {
      assert.deepEqual(f.feet.left, br.frames[i]!.feet.right);
      assert.deepEqual(f.diagnostics.left, br.frames[i]!.diagnostics.right);
      assert.deepEqual(f.feet.right, br.frames[i]!.feet.left);
    }
  });

  it("abstains for missing calibration, ambiguous floor, and penetration", () => {
    all(inferFootContacts(series(), null), "left", "unknown");
    const ambiguous = inferFootContacts(series(), { ...floor, uncertainty: 0.06 });
    all(ambiguous, "left", "unknown");
    const invalid = run(series(() => pose(-0.2, -0.05)));
    all(invalid, "left", "unknown");
    assert.equal(invalid.frames[0]!.diagnostics.left.reason, "penetration");
  });

  it("does not infer from one sample, too short a run, or missing/nonfinite joints", () => {
    all(run(series(undefined, undefined, [0])), "left", "unknown");
    all(run(series(undefined, undefined, [0, 0.01])), "left", "unknown");
    const a = series().map((s, i) =>
      i === 4 ? { ...s, joints: { ...s.joints, leftToe: null } } : s,
    );
    assert.equal(run(a).frames[4]!.feet.left.state, "unknown");
    assert.equal(run(a).frames[5]!.diagnostics.left.boundaryBefore, "missing");
    const b = series().map((s, i) =>
      i === 4 ? { ...s, joints: { ...s.joints, leftToe: [0, NaN, 0] as Vec3 } } : s,
    );
    assert.equal(run(b).frames[4]!.diagnostics.left.reason, "missing-marker");
    all(run(b), "right", "planted");
  });

  it("preserves authoritative labels, even explicit unknown, and flags conflicts", () => {
    const a = series().map((s): ContactSample => ({
      ...s,
      feet: {
        left: { state: "airborne", source: "source-label" },
        right: { state: "unknown", source: "annotated" },
      },
    }));
    const result = run(a);
    assert.ok(result.frames.every((f) => f.diagnostics.left.conflict));
    for (const [i, f] of result.frames.entries()) assert.deepEqual(f.feet, a[i]!.feet);
    assert.deepEqual(inferFootContacts(a, null).frames[0]!.feet, a[0]!.feet);
    assert.deepEqual(result.transitions, []);
  });

  it("does not convert a source-labelled sliding contact into a lock", () => {
    const a = series((t) => pose(-0.2 + t)).map((s): ContactSample => ({
      ...s,
      feet: { left: { state: "planted", source: "annotated" } },
    }));
    const result = run(a);
    all(result, "left", "planted");
    assert.ok(result.frames.every((f) => f.diagnostics.left.lock === "moving"));
  });

  it("returns transition brackets, not precise event times", () => {
    const ts = Array.from({ length: 18 }, (_, i) => i * 0.04);
    const a = series(
      (_t, i) => pose(-0.2, i < 5 || i >= 13 ? 0 : i === 5 || i === 12 ? 0.035 : 0.12),
      undefined,
      ts,
    );
    const result = run(a);
    assert.equal(result.transitions.length, 2);
    const [off, on] = result.transitions;
    assert.equal(off!.from, "planted");
    assert.equal(off!.to, "airborne");
    assert.ok(off!.earliest < ts[5]! && off!.latest >= ts[6]!);
    assert.equal(on!.from, "airborne");
    assert.equal(on!.to, "planted");
    assert.ok(on!.earliest <= ts[11]! && on!.latest >= ts[13]!);
    assert.ok(result.transitions.every((b) => b.side === "left" && b.latest > b.earliest));
  });

  it("never bridges a gap, jump, missing sample, or invalid timestamp", () => {
    const ts = [0, 0.04, 0.08, 0.5, 0.54, 0.58];
    const gap = run(series((_t, i) => pose(-0.2, i < 3 ? 0 : 0.15), undefined, ts));
    assert.equal(gap.frames[3]!.diagnostics.left.boundaryBefore, "gap");
    assert.deepEqual(gap.transitions, []);
    const jump = run(series((_t, i) => pose(i < 4 ? -0.2 : 50, i < 4 ? 0 : 0.15)));
    assert.equal(jump.frames[4]!.diagnostics.left.boundaryBefore, "jump");
    assert.deepEqual(jump.transitions, []);
    const bad = series().map((s, i) => (i === 4 ? { ...s, t: 0.06 } : s));
    all(run(bad), "left", "unknown");
    const missing = series((_t, i) => pose(-0.2, i < 4 ? 0 : 0.15)).map((s, i) =>
      i === 4 ? { ...s, t: null } : s,
    );
    assert.deepEqual(run(missing).transitions, []);
    assert.equal(run(missing).frames[4]!.t, null);
  });

  it("is floor-translation invariant and never chooses a floor from the clip minimum", () => {
    const a = series(() => pose(-0.2, 0.15));
    const shifted = a.map((s) => ({
      ...s,
      joints: Object.fromEntries(
        Object.entries(s.joints).map(([k, v]) => [k, [v![0], v![1] + 2, v![2]] as Vec3]),
      ),
    }));
    const result = inferFootContacts(shifted, { ...floor, y: 2 });
    assert.deepEqual(
      result.frames.map((f) => f.feet),
      run(a).frames.map((f) => f.feet),
    );
    all(inferFootContacts(a, null), "left", "unknown");
  });

  it("limits weak propagation and does not infer low hovering contact without a seed", () => {
    const ts = Array.from({ length: 21 }, (_, i) => i * 0.025);
    const input = series((_t, i) => pose(-0.2, i < 6 ? 0 : 0.012), undefined, ts);
    const result = run(input);
    assert.equal(result.frames[0]!.feet.left.state, "planted");
    assert.equal(result.frames.at(-1)!.feet.left.state, "unknown");
    all(run(series(() => pose(-0.2, 0.008))), "left", "unknown");
    const noSeed = run(series((_t, i) => pose(-0.2, i < 4 ? 0.12 : 0.012)));
    assert.equal(noSeed.frames.at(-1)!.feet.left.state, "unknown");
  });

  it("uses elapsed duration rather than count and does not invent brief flight labels", () => {
    const a = series(() => pose(-0.2, 0.12), undefined, [0, 0.025]);
    all(run(a), "left", "unknown");
    all(inferFootContacts(a, floor, { minAirborneSeconds: 0 }), "left", "airborne");
    all(run(series(() => pose(-0.2, 0.12), undefined, [0, 0.05])), "left", "airborne");
  });

  it("calibrates each anatomical side independently", () => {
    const f = {
      ...floor,
      markers: { ...floor.markers, right: { ankle: marker(0.11), toe: marker(0.05) } },
    };
    const a = series(undefined, () => pose(0.2, 0.03));
    const result = inferFootContacts(a, f);
    all(result, "left", "planted");
    all(result, "right", "planted");
    all(run(a), "right", "unknown");
  });

  it("does not bracket a state change across a penetrating observation", () => {
    const ts = Array.from({ length: 12 }, (_, i) => i * 0.04);
    const result = run(
      series((_t, i) => pose(-0.2, i < 5 ? 0 : i === 5 ? -0.06 : 0.12), undefined, ts),
    );
    assert.equal(result.frames[5]!.diagnostics.left.reason, "penetration");
    assert.deepEqual(result.transitions, []);
  });

  it("is deterministic, copies provenance and config, and never mutates input", () => {
    const a = series();
    const before = structuredClone(a);
    for (const f of a) {
      for (const p of Object.values(f.joints)) Object.freeze(p);
      Object.freeze(f.joints);
      Object.freeze(f);
    }
    Object.freeze(a);
    const x = run(a),
      y = run(a);
    assert.deepEqual(x, y);
    assert.deepEqual(a, before);
    assert.notEqual(x.floor, floor);
    assert.notEqual(x.floor!.markers.left.ankle, floor.markers.left.ankle);
    assert.notEqual(x.config, DEFAULT_CONTACT_CONFIG);
    assert.throws(() => inferFootContacts(a, floor, { retainHeight: -1 }), RangeError);
  });
});
