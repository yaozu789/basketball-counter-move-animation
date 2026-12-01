import { describe, expect, it } from "vitest";
import { applyEvents, createWorld, type WorldActor } from "../../../../engine/vnext/world/index.js";
import type { WorldEvent } from "../../../../schema/vnext/contract.js";

const planted = { state: "planted", source: "annotated" } as const;
const unknown = { state: "unknown", source: "unknown" } as const;
const attacker: WorldActor = {
  id: "offense",
  role: "ball_handler",
  feet: { left: planted, right: planted },
  pivot: { side: "left", liftedAt: null, returnedAt: null },
};
const defender: WorldActor = {
  id: "defense",
  role: "on_ball_defender",
  feet: { left: planted, right: planted },
  pivot: { side: "none", liftedAt: null, returnedAt: null },
};
const start = () =>
  createWorld([attacker, defender], {
    phase: "held",
    hand: "right",
    owner: { kind: "actor", actorId: "offense", source: "annotated" },
  });
const event = (
  id: string,
  t: number,
  kind: WorldEvent["kind"],
  actorId = "offense",
  foot?: WorldEvent["foot"],
): WorldEvent => ({
  id,
  t,
  kind,
  actorId,
  ...(foot ? { foot } : {}),
  status: "realized",
  provenance: "synthetic-fixture",
});

describe("vNext world", () => {
  it("F00 keeps a neutral held ball and both actors on one snapshot", () => {
    const world = start();
    expect(world.ball.phase).toBe("held");
    expect(world.actors.offense?.pivot.side).toBe("left");
    expect(Object.isFrozen(world.actors.offense)).toBe(true);
  });

  it.each(["direct", "cross-step"])(
    "F06 %s launch requires release before pivot lift",
    (launch) => {
      const freeFoot =
        launch === "direct" ? [event("free", 0.05, "foot-contact-off", "offense", "right")] : [];
      const legal = applyEvents(start(), [
        ...freeFoot,
        event("lift", 0.2, "pivot-lift", "offense", "left"),
        event("release", 0.1, "ball-release"),
      ]);
      expect(legal.assessment.legality).toBe("legal");
      const illegal = applyEvents(start(), [
        ...freeFoot,
        event("release", 0.2, "ball-release"),
        event("lift", 0.1, "pivot-lift", "offense", "left"),
      ]);
      expect(illegal.assessment.legality).toBe("violation");
    },
  );

  it("marks same-time pivot lift and dribble release uncertain", () => {
    expect(
      applyEvents(start(), [
        event("release", 0.1, "ball-release"),
        event("lift", 0.1, "pivot-lift", "offense", "left"),
      ]).assessment.legality,
    ).toBe("uncertain");
  });

  it("keeps a rule-critical tie uncertain across separate event batches", () => {
    const released = applyEvents(start(), [event("release", 0.1, "ball-release")]).next;
    const result = applyEvents(released, [event("lift", 0.1, "pivot-lift", "offense", "left")]);
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("keeps explicit pivot lift tied with release uncertain when either foot was eligible", () => {
    const both: WorldActor = {
      ...attacker,
      pivot: { side: "either", liftedAt: null, returnedAt: null },
    };
    const world = createWorld([both, defender], start().ball);
    const result = applyEvents(world, [
      event("release", 0.1, "ball-release"),
      event("lift", 0.1, "pivot-lift", "offense", "left"),
    ]);
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("keeps a two-foot loss tied with release uncertain across batches", () => {
    const both: WorldActor = {
      ...attacker,
      pivot: { side: "either", liftedAt: null, returnedAt: null },
    };
    const world = createWorld([both, defender], start().ball);
    const released = applyEvents(world, [event("release", 0.1, "ball-release")]).next;
    const result = applyEvents(released, [
      event("left-off", 0.1, "foot-contact-off", "offense", "left"),
      event("right-off", 0.1, "foot-contact-off", "offense", "right"),
    ]);
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("allows one free-foot lift tied with release when either foot was eligible", () => {
    const both: WorldActor = {
      ...attacker,
      pivot: { side: "either", liftedAt: null, returnedAt: null },
    };
    const result = applyEvents(createWorld([both, defender], start().ball), [
      event("release", 0.1, "ball-release"),
      event("left-off", 0.1, "foot-contact-off", "offense", "left"),
    ]);
    expect(result.assessment.legality).toBe("legal");
  });

  it("keeps same-time contact loss and release uncertain without pivot history", () => {
    const unset: WorldActor = {
      ...attacker,
      pivot: { side: "unknown", liftedAt: null, returnedAt: null },
    };
    const result = applyEvents(createWorld([unset, defender], start().ball), [
      event("release", 0.1, "ball-release"),
      event("left-off", 0.1, "foot-contact-off", "offense", "left"),
    ]);
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("establishes either pivot from two planted feet and the planted foot from one", () => {
    const unset: WorldActor = {
      ...attacker,
      pivot: { side: "unknown", liftedAt: null, returnedAt: null },
    };
    const both = applyEvents(createWorld([unset, defender], start().ball), [
      event("establish", 0.1, "pivot-established", "offense", "unknown"),
    ]);
    expect(both.next.actors.offense?.pivot.side).toBe("either");
    const one: WorldActor = {
      ...unset,
      feet: { left: planted, right: { state: "airborne", source: "annotated" } },
    };
    const single = applyEvents(createWorld([one, defender], start().ball), [
      event("establish", 0.1, "pivot-established", "offense", "unknown"),
    ]);
    expect(single.next.actors.offense?.pivot.side).toBe("left");
  });

  it.each(["shot-release", "pass-release"] as const)(
    "allows pivot lift before %s, but forbids return",
    (kind) => {
      expect(
        applyEvents(start(), [
          event("lift", 0.1, "pivot-lift", "offense", "left"),
          event("release", 0.2, kind),
        ]).assessment.legality,
      ).toBe("legal");
      const result = applyEvents(start(), [
        event("lift", 0.1, "pivot-lift", "offense", "left"),
        event("return", 0.2, "foot-contact-on", "offense", "left"),
        event("release", 0.3, kind),
      ]);
      expect(result.assessment.legality).toBe("violation");
    },
  );

  it("F12 keeps dribble control through bounce and requires explicit gather", () => {
    const result = applyEvents(start(), [
      event("release", 0.1, "ball-release"),
      event("bounce", 0.2, "ball-bounce"),
    ]);
    expect(result.next.ball).toEqual({
      phase: "dribble-control",
      owner: start().ball.owner,
      hand: null,
    });
    expect(applyEvents(result.next, [event("gather", 0.3, "ball-gather")]).next.ball.phase).toBe(
      "held",
    );
  });

  it("keeps unknown foot contact unknown and does not infer a pivot", () => {
    const actor: WorldActor = {
      ...attacker,
      feet: { left: unknown, right: unknown },
      pivot: { side: "unknown", liftedAt: null, returnedAt: null },
    };
    const world = createWorld([actor, defender], start().ball);
    const result = applyEvents(world, [event("release", 0.1, "ball-release")]);
    expect(result.next.actors.offense?.feet.left.state).toBe("unknown");
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("does not turn unknown ownership into no owner", () => {
    const world = createWorld([attacker, defender], {
      phase: "unknown",
      owner: { kind: "unknown" },
      hand: null,
    });
    const result = applyEvents(world, [event("release", 0.1, "ball-release")]);
    expect(result.next.ball.owner.kind).toBe("unknown");
    expect(result.assessment.legality).toBe("uncertain");
  });

  it("does not apply handler travel rules to a stepping defender", () => {
    const result = applyEvents(start(), [
      event("step", 0.1, "foot-contact-off", "defense", "left"),
      event("plant", 0.2, "foot-contact-on", "defense", "left"),
    ]);
    expect(result.assessment.legality).toBe("legal");
    expect(result.next.actors.defense?.feet.left.state).toBe("planted");
  });

  it("replays byte-identically and branches without mutating prior history", () => {
    const first = applyEvents(start(), [event("a", 0.1, "action-start")]).next;
    const a = applyEvents(first, [event("release", 0.2, "ball-release")]).next;
    const b = applyEvents(first, [event("shot", 0.2, "shot-release")]).next;
    expect(JSON.stringify(a)).toBe(
      JSON.stringify(applyEvents(first, [event("release", 0.2, "ball-release")]).next),
    );
    expect(first.events).toHaveLength(1);
    expect(a.ball.phase).toBe("dribble-control");
    expect(b.ball.phase).toBe("free");
  });

  it("orders interleaved actors by one clock and deterministic tiebreak", () => {
    const result = applyEvents(start(), [
      event("z", 0.2, "action-end", "defense"),
      event("b", 0.1, "action-start", "offense"),
      event("a", 0.1, "action-start", "defense"),
    ]);
    expect(result.next.events.map((item) => item.id)).toEqual(["a", "b", "z"]);
    expect(result.next.t).toBe(0.2);
  });

  it("records planned events without moving the realized clock or ball", () => {
    const planned = { ...event("future", 0.5, "ball-release"), status: "planned" as const };
    const world = applyEvents(start(), [planned]).next;
    expect(world.t).toBe(0);
    expect(world.ball.phase).toBe("held");
    const realized = applyEvents(world, [event("now", 0.1, "action-start")]).next;
    expect(realized.events.map((item) => item.id)).toEqual(["now", "future"]);
  });
});
