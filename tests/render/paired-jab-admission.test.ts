import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { admitPairedJab, profilePairPreview } from "../../ui/render-lab-pair-profile.ts";
import { illustrativeProfileForSizeLevel } from "../../engine/vnext/character/profile.js";
import type { PairFixture as Fixture } from "../../engine/vnext/world/pair-admission.js";

const DIR = join(import.meta.dirname, "../fixtures/vnext/paired-jab");
const fixtures: Record<string, unknown> = Object.fromEntries(
  readdirSync(DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => [
      name.replace(/\.json$/, ""),
      JSON.parse(readFileSync(join(DIR, name), "utf8")),
    ]),
);

describe("reviewed paired exchange admission", () => {
  for (const variant of ["hold", "drop"] as const) {
    const fixture = fixtures[`paired-jab-${variant}`] as Fixture;
    it(`preserves all ${variant} markers and the exact first-release boundary`, () => {
      const admitted = admitPairedJab(fixture);
      assert.equal(admitted.status, "eligible");
      if (admitted.status !== "eligible" || !admitted.provider) throw Error(admitted.reason);
      const { provider, projection } = admitted;
      assert.deepEqual(provider.markers, fixture.events);
      assert.equal(projection.original.length, variant === "hold" ? 12 : 14);
      assert.equal(projection.projected.length, variant === "hold" ? 4 : 6);
      assert.equal(projection.result.status, "applied");
      if (projection.result.status !== "applied") throw Error("world was not applied");
      assert.equal(projection.result.cutoff, 1.2);
      assert.equal(projection.result.applied.next.ball.phase, "dribble-control");
      assert.ok(projection.result.endpoints.every((endpoint) => endpoint.exactAtCutoff));
      assert.ok(projection.result.applied.next.events.every((event) => event.t <= 1.2));
      assert.equal(provider.sample(1.2).interpolated, false);
      assert.equal(provider.sample(1.3).t, 1.3);
      assert.deepEqual(provider.sample(0).players.p1, fixture.frames[0]!.players.p1);
      for (let i = 0; i <= 1300; i++) {
        const frame = provider.sample(i / 1000);
        provider.sample(1.3 - i / 1000);
        assert.deepEqual(provider.sample(i / 1000), frame);
        assert.deepEqual(frame.ball.owner, fixture.frames[0]!.ball.owner);
      }
    });
  }
  for (const [variant, legality] of [
    ["hold-early", "violation"],
    ["hold-tie", "uncertain"],
    ["hold-unknown", "uncertain"],
  ] as const) {
    it(`requires explicit rule diagnostic for ${variant}`, () => {
      const fixture = fixtures[`paired-jab-${variant}`];
      const denied = admitPairedJab(fixture),
        allowed = admitPairedJab(fixture, true);
      assert.equal(denied.status, "rule-diagnostic");
      assert.equal(denied.provider, null);
      assert.equal(allowed.status, "rule-diagnostic");
      if (allowed.status !== "rule-diagnostic") throw Error(allowed.reason);
      assert.equal(allowed.legality, legality);
      assert.ok(allowed.provider);
      assert.deepEqual(allowed.provider.markers, (fixture as Fixture).events);
    });
  }
  for (const variant of ["hold-clock-mismatch", "drop-geometry-mismatch"]) {
    it(`blocks ${variant} even with diagnostic opt-in`, () => {
      const fixture = fixtures[`paired-jab-${variant}`];
      for (const diagnostic of [false, true]) {
        const result = admitPairedJab(fixture, diagnostic);
        assert.equal(result.status, "invalid-fixture");
        assert.equal(result.provider, null);
      }
    });
  }
  it("preserves planned markers as planned without committing them", () => {
    const fixture = structuredClone(fixtures["paired-jab-hold"]) as Fixture;
    fixture.events.push({
      id: "planned-pivot",
      t: 0.7,
      actorId: "p1",
      kind: "pivot-lift",
      foot: "left",
      status: "planned",
      provenance: "authored:diagnostic plan",
    });
    fixture.events.sort((a, b) => a.t - b.t);
    const result = admitPairedJab(fixture);
    assert.equal(result.status, "eligible");
    if (result.status !== "eligible" || result.projection.result.status !== "applied")
      throw Error(result.reason);
    assert.ok(
      result.provider?.markers.some(
        (event) => event.id === "planned-pivot" && event.status === "planned",
      ),
    );
    assert.ok(result.projection.result.planned.some((event) => event.id === "planned-pivot"));
    assert.ok(
      !result.projection.result.applied.next.events.some((event) => event.id === "planned-pivot"),
    );
  });
  it("rejects conflicting initial pivot evidence even in diagnostic mode", () => {
    const fixture = structuredClone(fixtures["paired-jab-hold"]) as Fixture;
    fixture.events[0] = { ...fixture.events[0]!, foot: "right" };
    const result = admitPairedJab(fixture, true);
    assert.equal(result.status, "invalid-fixture");
    assert.equal(result.provider, null);
  });
  it("profile diagnostics use actual W1/C/I output, not original joints", () => {
    const f = fixtures["paired-jab-hold"];
    const base = admitPairedJab(f);
    assert.ok(base.provider);
    for (const level of [3, 5] as const) {
      const result = profilePairPreview(
        f,
        illustrativeProfileForSizeLevel(level),
        illustrativeProfileForSizeLevel(3),
      );
      assert.equal(result.status, "profile-diagnostic");
      if (result.status !== "profile-diagnostic") throw Error("profile gate blocked");
      assert.notDeepEqual(
        result.provider.sample(0).players.p1!.joints,
        base.provider.sample(0).players.p1!.joints,
      );
      assert.equal(result.cutoff, 1.2);
      assert.ok(result.metrics.bone <= 0.002);
      assert.ok(result.metrics.heldOffset <= 1e-6);
      assert.deepEqual(result.provider.markers, base.provider.markers);
    }
  });
});
