import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { createSyntheticPair, PairPlaybackProvider } from "../../render/provider-pair.ts";

const pair = createSyntheticPair();

describe("synthetic pair provider", () => {
  it("clamps endpoints and is seek-order independent", () => {
    assert.deepEqual(pair.sample(-2), pair.sample(0));
    assert.deepEqual(pair.sample(100), pair.sample(1));
    const expected = pair.sample(0.375);
    for (let i = 0; i < 1000; i += 1) {
      pair.sample((i % 131) / 100);
      assert.deepEqual(pair.sample(0.375), expected);
    }
    assert.throws(() => pair.sample(NaN));
  });

  it("uses a common time, stable actors and a single ball", () => {
    const f = pair.sample(0.125);
    assert.equal(f.t, 0.125);
    assert.deepEqual(
      Object.keys(f.players),
      pair.actors.map(({ id }) => id),
    );
    assert.equal(new Set(pair.actors.map(({ displayRole }) => displayRole)).size, 2);
    assert.notDeepEqual(f.players["pair-a"]!.joints, f.players["pair-b"]!.joints);
    assert.deepEqual(f.ball.position, [0, 1.12, 6.35]);
    assert.equal(f.ball.owner.kind, "actor");
    for (const [id, actor] of Object.entries(f.players)) {
      const a = pair.sample(0).players[id]!;
      const b = pair.sample(0.25).players[id]!;
      for (const key of ["rightAnkle", "rightWrist", "pelvis"] as const) {
        actor.joints[key].forEach((v, i) => {
          assert.ok(Math.abs(v - (a.joints[key][i]! + b.joints[key][i]!) / 2) < 1e-12);
        });
      }
    }
  });

  it("distinguishes exact and interpolated samples at every key and midpoint", () => {
    for (let i = 0; i <= 4; i += 1) {
      const t = i / 4;
      assert.equal(pair.sample(t).sampleIndex, i);
      assert.equal(pair.sample(t).interpolated, false);
      if (i < 4) {
        assert.equal(pair.sample(t + 0.125).sampleIndex, i);
        assert.equal(pair.sample(t + 0.125).interpolated, true);
      }
    }
  });

  it("keeps unknown separate from airborne, unowned and heading zero", () => {
    assert.equal(pair.sample(0.125).players["pair-a"]!.feet.right.state, "unknown");
    assert.equal(pair.sample(0.25).players["pair-a"]!.feet.right.state, "airborne");
    assert.equal(pair.sample(0.75).players["pair-b"]!.feet.right.state, "unknown");
    assert.equal(pair.sample(0.75).players["pair-b"]!.heading, null);
    assert.equal(pair.sample(0.625).players["pair-b"]!.heading, null);
    assert.equal(pair.sample(0.75).players["pair-a"]!.heading, 0);
    assert.equal(pair.sample(0.625).ball.owner.kind, "unknown");
    assert.equal(pair.sample(0.75).ball.owner.kind, "unknown");
    assert.equal(pair.sample(1).ball.owner.kind, "none");
  });

  it("sorts supplied markers by seconds and preserves tied input order", () => {
    assert.deepEqual(
      pair.markers.map(({ t }) => t),
      [0, 0.125, 0.375, 0.375, 0.5, 1],
    );
    assert.deepEqual(
      pair.markers.filter(({ t }) => t === 0.375).map(({ id }) => id),
      ["b-start", "b-off"],
    );
    assert.equal(pair.sample(0.125).players["pair-a"]!.feet.right.state, "unknown");
    assert.equal(pair.markers[1]!.kind, "foot-contact-off");
    assert.equal(pair.markers[1]!.provenance, "synthetic fixture annotation");
  });

  it("owns an immutable copy and does not expose writable aliases", () => {
    const actors = structuredClone(pair.actors);
    const frames = structuredClone([pair.sample(0), pair.sample(1)]);
    const markers = structuredClone(pair.markers);
    const copy = new PairPlaybackProvider(actors, frames, markers);
    Object.assign(frames[0]!.players["pair-a"]!, { heading: 99 });
    Object.assign(actors[0]!, { label: "modified" });
    Object.assign(markers[0]!, { t: 99 });
    assert.equal(copy.sample(0).players["pair-a"]!.heading, 0);
    assert.equal(copy.actors[0]!.label, "A / holder");
    assert.equal(copy.markers[0]!.t, 0);
    assert.ok(Object.isFrozen(copy.sample(0).players["pair-a"]!.joints.pelvis));
    assert.ok(Object.isFrozen(copy.sample(0.5).players["pair-a"]!.joints.pelvis));
  });

  it("rejects invalid timeline/actor/marker inputs and unknown owner IDs", () => {
    const frames = [pair.sample(0), pair.sample(1)];
    assert.throws(() => new PairPlaybackProvider(pair.actors, frames.slice(0, 1), []));
    assert.throws(() => new PairPlaybackProvider(pair.actors, [frames[0]!, frames[0]!], []));
    assert.throws(() => new PairPlaybackProvider([pair.actors[0]!, pair.actors[0]!], frames, []));
    assert.throws(
      () => new PairPlaybackProvider(pair.actors, frames, [{ ...pair.markers[0]!, t: 2 }]),
    );
    assert.throws(
      () => new PairPlaybackProvider(pair.actors, frames, [pair.markers[0]!, pair.markers[0]!]),
    );
    const bad = {
      ...frames[0]!,
      ball: {
        ...frames[0]!.ball,
        owner: { kind: "actor", actorId: "missing", source: "annotated" } as const,
      },
    };
    assert.throws(() => new PairPlaybackProvider(pair.actors, [bad, frames[1]!], []));
  });

  it("does not place court offsets or change scale in provider space", () => {
    const f = pair.sample(0);
    assert.deepEqual(f.players["pair-a"]!.groundAnchor, [0, 0, 6.75]);
    assert.deepEqual(f.players["pair-a"]!.joints.pelvis, [0, 0.88, 6.75]);
    assert.deepEqual(f.ball.position, [0, 1.12, 6.35]);
  });
});
