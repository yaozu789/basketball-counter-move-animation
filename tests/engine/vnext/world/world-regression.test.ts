import { describe, expect, it } from "vitest";
import { applyEvents, createWorld, type WorldActor } from "../../../../engine/vnext/world/index.js";
import type { WorldEvent } from "../../../../schema/vnext/contract.js";

const planted = { state: "planted", source: "annotated" } as const;
const airborne = { state: "airborne", source: "annotated" } as const;
const unknown = { state: "unknown", source: "unknown" } as const;
const holder: WorldActor = {
  id: "p1",
  role: "ball_handler",
  feet: { left: planted, right: planted },
  pivot: { side: "left", liftedAt: null, returnedAt: null },
};
const start = (actor = holder) =>
  createWorld([actor], {
    phase: "held",
    owner: { kind: "actor", actorId: "p1", source: "annotated" },
    hand: "right",
  });
const e = (
  id: string,
  t: number,
  kind: WorldEvent["kind"],
  foot?: WorldEvent["foot"],
): WorldEvent => ({
  id,
  t,
  kind,
  actorId: "p1",
  ...(foot ? { foot } : {}),
  status: "realized",
  provenance: "synthetic-fixture",
});
const leftOff = e("left-off", 0.25, "foot-contact-off", "left");
const rightOff = e("right-off", 0.25, "foot-contact-off", "right");
const rightOn = e("right-on", 0.5, "foot-contact-on", "right");
const leftOn = e("left-on", 0.5, "foot-contact-on", "left");
const release = e("release", 0.75, "ball-release");
const shot = e("shot", 0.75, "shot-release");
const either: WorldActor = { ...holder, pivot: { ...holder.pivot, side: "either" } };
const unset: WorldActor = { ...holder, pivot: { ...holder.pivot, side: "unknown" } };

describe("W4-S02R held support and pivot history", () => {
  it.each(["shot-release", "pass-release"] as const)(
    "detects free foot first before %s",
    (kind) => {
      const result = applyEvents(start(), [leftOff, rightOff, rightOn, e("exit", 0.75, kind)]);
      expect(result.assessment.legality).toBe("violation");
      expect(result.next.actors.p1!.pivot.side).toBe("left");
      expect(result.next.actors.p1!.pivot.returnedAt).toBe(null);
      expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(0.25);
      expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(0.5);
      expect(result.next.ball.owner.kind).toBe("none");
      expect(result.violations).toHaveLength(1);
    },
  );
  it.each(["shot-release", "pass-release"] as const)("detects pivot first before %s", (kind) => {
    const result = applyEvents(start(), [leftOff, rightOff, leftOn, e("exit", 0.75, kind)]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.returnedAt).toBe(0.5);
    expect(result.violations).toHaveLength(1);
  });
  it("permits a shot while both feet remain airborne", () => {
    const result = applyEvents(start(), [rightOff, leftOff, shot]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(null);
  });
  it("permits free-foot replant with anchored pivot and later release", () => {
    const result = applyEvents(start(), [rightOff, rightOn, release]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(null);
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(null);
    expect(result.next.ball.owner).toEqual(start().ball.owner);
  });
  it("does not mistake a grounded free-foot step after single pivot lift for flight", () => {
    const result = applyEvents(start(), [leftOff, rightOn, shot]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(null);
  });
  it("detects staggered departure and both simultaneous returns", () => {
    const result = applyEvents(start(), [rightOff, { ...leftOff, t: 0.3 }, rightOn, leftOn, shot]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(0.3);
    expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(0.5);
    expect(result.violations).toHaveLength(1);
  });
  it("retains flight history after the first return and another lift", () => {
    const result = applyEvents(start(), [
      leftOff,
      rightOff,
      rightOn,
      e("again", 0.6, "foot-contact-off", "right"),
      shot,
    ]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(0.5);
  });
  it("keeps return and release tied uncertain, in either batch order", () => {
    const flight = applyEvents(start(), [leftOff, rightOff]).next;
    const tiedShot = { ...shot, t: 0.5 };
    const batch = applyEvents(flight, [rightOn, tiedShot]);
    expect(batch.assessment.legality).toBe("uncertain");
    for (const [a, b] of [
      [rightOn, tiedShot],
      [tiedShot, rightOn],
    ] as const) {
      const incremental = applyEvents(applyEvents(flight, [a]).next, [b]);
      expect(incremental.next).toEqual(batch.next);
      expect(incremental.assessment).toEqual(batch.assessment);
    }
  });
  it("does not infer flight across a simultaneous exchange of support", () => {
    const result = applyEvents(start(), [leftOff, { ...rightOff, t: 0.5 }, leftOn, shot]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(null);
    expect(result.next.uncertainties.length > 0).toBe(true);
  });
  it("abstains when free-foot return and pivot loss share a boundary", () => {
    const result = applyEvents(start(), [rightOff, { ...leftOff, t: 0.5 }, rightOn, shot]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(null);
  });
  it("does not infer an earlier flight from initially unknown support", () => {
    const result = applyEvents(start({ ...holder, feet: { left: planted, right: unknown } }), [
      leftOff,
      rightOn,
      shot,
    ]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.violations).toHaveLength(0);
    expect(result.next.actors.p1!.pivot.heldSupport?.flightStartedAt).toBe(null);
  });
  it("does not infer held takeoff from an initially airborne snapshot", () => {
    const result = applyEvents(start({ ...holder, feet: { left: airborne, right: airborne } }), [
      rightOn,
      shot,
    ]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.violations).toHaveLength(0);
  });
  it("does not turn an unknown-side return into a known violation", () => {
    const result = applyEvents(start(), [leftOff, rightOff, { ...rightOn, foot: "unknown" }, shot]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(null);
  });
  it.each(["left", "right", "unknown"] as const)(
    "preserves history through %s reset attempt",
    (foot) => {
      const lifted = applyEvents(start(), [leftOff, leftOn]).next;
      const reset = e("reset", 0.6, "pivot-established", foot);
      const result = applyEvents(lifted, [reset, release]);
      expect(result.assessment.legality).toBe("violation");
      expect(result.next.actors.p1!.pivot.side).toBe("left");
      expect(result.next.actors.p1!.pivot.liftedAt).toBe(0.25);
      expect(result.next.actors.p1!.pivot.returnedAt).toBe(0.5);
      expect(result.next.uncertainties.length > 0).toBe(true);
      expect(lifted.events).toHaveLength(2);
    },
  );
  it("redundant initial establishment is harmless; conflicting initial side is not adopted", () => {
    const result = applyEvents(start(), [e("repeat", 0, "pivot-established", "left"), release]);
    expect(result.assessment.legality).toBe("legal");
    const conflict = applyEvents(start(), [
      e("conflict", 0, "pivot-established", "right"),
      release,
    ]);
    expect(conflict.assessment.legality).toBe("uncertain");
    expect(conflict.next.actors.p1!.pivot.side).toBe("left");
  });
  it("establishes either on a known stationary base then fixes the opposite side", () => {
    const result = applyEvents(start(unset), [
      e("establish", 0, "pivot-established", "unknown"),
      rightOff,
      rightOn,
      release,
    ]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.side).toBe("left");
  });
  it("does not reset unknown history after prior loss", () => {
    const result = applyEvents(start(unset), [
      rightOff,
      rightOn,
      e("late", 0.6, "pivot-established", "left"),
      release,
    ]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.side).toBe("unknown");
  });
  it("detects same-batch selection followed by a release/loss tie", () => {
    const events = [rightOff, { ...leftOff, t: 0.75 }, release];
    const result = applyEvents(start(either), events);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.side).toBe("left");
    expect(result.next).toEqual(
      applyEvents(applyEvents(start(either), [rightOff, release]).next, [events[1]!]).next,
    );
  });
  it("does not invent a pivot side on simultaneous two-foot departure", () => {
    const result = applyEvents(start(either), [rightOff, leftOff, rightOn, shot]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.side).toBe("either");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(0.25);
  });
  it("abstains rather than sorting same-foot loss and return into a travel", () => {
    const result = applyEvents(start(either), [rightOff, leftOff, { ...leftOn, t: 0.25 }, release]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(null);
    expect(result.violations).toHaveLength(0);
  });
  it("does not count planned lift, return or re-establishment as realized", () => {
    const events = [leftOff, leftOn, e("reset", 0.6, "pivot-established", "right")].map(
      (event) => ({ ...event, status: "planned" as const }),
    );
    const result = applyEvents(start(), [...events, release]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(null);
    expect(result.next.events).toHaveLength(4);
  });
  it("rejects repeated event IDs, including across planned and realized batches", () => {
    const before = applyEvents(start(), [{ ...leftOff, status: "planned" }]).next;
    let rejected = false;
    try {
      applyEvents(before, [leftOff]);
    } catch {
      rejected = true;
    }
    expect(rejected).toBe(true);
    expect(before.ball.phase).toBe("held");
    expect(before.events).toHaveLength(1);
  });
  it("keeps heel rotation or other action-only evidence separate from foot loss", () => {
    const result = applyEvents(start(), [e("heel-rotation", 0.25, "action-start"), release]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.feet.left).toEqual(planted);
  });
  it("keeps a later known lift from replacing earlier lift history", () => {
    const result = applyEvents(start(), [
      leftOff,
      e("description", 0.3, "pivot-lift", "left"),
      release,
    ]);
    expect(result.assessment.legality).toBe("violation");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(0.25);
  });
  it("does not choose a pivot from an unknown other foot", () => {
    const world = start({ ...unset, feet: { left: planted, right: unknown } });
    const result = applyEvents(world, [e("establish", 0, "pivot-established", "unknown"), release]);
    expect(result.next.actors.p1!.pivot.side).toBe("unknown");
    expect(result.assessment.legality).toBe("uncertain");
  });
  it("keeps establishment tied with the first release uncertain", () => {
    const result = applyEvents(start(unset), [
      e("establish", 0.75, "pivot-established", "left"),
      release,
    ]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.side).toBe("unknown");
  });
  it("does not select an arbitrary pivot following ambiguous contact history", () => {
    const result = applyEvents(start(either), [
      leftOff,
      { ...leftOn, t: 0.25 },
      { ...rightOff, t: 0.5 },
      release,
    ]);
    expect(result.next.actors.p1!.pivot.side).toBe("either");
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.violations).toHaveLength(0);
  });
  it("rejects a reopened older snapshot with no pre-boundary state", () => {
    const result = applyEvents(start(), [release]);
    const old = { ...result.next };
    delete (old as { openBoundary?: unknown }).openBoundary;
    let rejected = false;
    try {
      applyEvents(old, [{ ...leftOff, t: release.t }]);
    } catch {
      rejected = true;
    }
    expect(rejected).toBe(true);
  });
  it("does not retroactively grade a return after shot release as travel", () => {
    const result = applyEvents(start(), [leftOff, rightOff, { ...shot, t: 0.4 }, rightOn]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.p1!.pivot.heldSupport?.flightReturnedAt).toBe(null);
    expect(result.next.actors.p1!.feet.right.state).toBe("planted");
  });
  it("does not use conflicting explicit pivot declarations to prove a late dribble", () => {
    const result = applyEvents(start(either), [
      e("left-marker", 0.25, "pivot-lift", "left"),
      e("right-marker", 0.25, "pivot-lift", "right"),
      release,
    ]);
    expect(result.assessment.legality).toBe("uncertain");
    expect(result.next.actors.p1!.pivot.liftedAt).toBe(null);
    expect(result.violations).toHaveLength(0);
  });
  it("replays all same-time event permutations and splits with immutable history", () => {
    const events = [leftOff, rightOff, { ...release, t: 0.25 }];
    const expected = applyEvents(start(either), events);
    expect(expected.assessment.legality).toBe("uncertain");
    for (const first of events)
      for (const second of events) {
        if (first.id === second.id) continue;
        const third = events.find((event) => event.id !== first.id && event.id !== second.id)!;
        const initial = start(either);
        const partial = applyEvents(initial, [first]).next;
        const serialized = JSON.stringify(partial);
        const middle = applyEvents(partial, [second]).next;
        const actual = applyEvents(middle, [third]);
        expect(actual.next).toEqual(expected.next);
        expect(actual.assessment).toEqual(expected.assessment);
        expect(JSON.stringify(partial)).toBe(serialized);
        expect(initial.events).toHaveLength(0);
        expect(Object.isFrozen(actual.next.openBoundary)).toBe(true);
      }
  });
});
