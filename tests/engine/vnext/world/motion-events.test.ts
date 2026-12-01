import { describe, expect, it } from "vitest";
import { createWorld, applyEvents, type WorldActor } from "../../../../engine/vnext/world/index.js";
import {
  applyMotionExchange,
  type EventMarker,
  type MotionExchange,
  type MotionSample,
  type MotionSpan,
} from "../../../../engine/vnext/world/motion-events.js";
import type { WorldEvent } from "../../../../schema/vnext/contract.js";

const planted = { state: "planted", source: "annotated" } as const;
const airborne = { state: "airborne", source: "inferred" } as const;
const unknown = { state: "unknown", source: "unknown" } as const;
const holder: WorldActor = {
  id: "p1",
  role: "ball_handler",
  feet: { left: planted, right: planted },
  pivot: { side: "left", liftedAt: null, returnedAt: null },
};
const peer: WorldActor = {
  id: "p2",
  role: "on_ball_defender",
  feet: { left: planted, right: planted },
  pivot: { side: "none", liftedAt: null, returnedAt: null },
};
const start = (actor = holder) =>
  createWorld([actor, peer], {
    phase: "held",
    hand: "right",
    owner: { kind: "actor", actorId: "p1", source: "annotated" },
  });
const marker = (
  id: string,
  t: number,
  kind: WorldEvent["kind"],
  foot?: WorldEvent["foot"],
): EventMarker => ({
  event: { id, t, kind, ...(foot === undefined ? {} : { foot }), status: "realized" },
  evidence: { kind: "synthetic-fixture", ref: `fixture-${id}` },
});
const sample = (t: number, x = 0, v = 0): MotionSample => ({
  t,
  root: [x, 1, 0],
  velocity: [v, 0, 0],
});
const span = (
  markers: readonly EventMarker[],
  actorId = "p1",
  samples: readonly MotionSample[] = [sample(0), sample(1)],
  worldStart = 0,
  id = actorId,
): MotionSpan => ({ id, actorId, samples, worldStart, markers });
const exchange = (...spans: MotionSpan[]): MotionExchange => ({
  mode: "synthetic-fixture",
  dribbleStatus: "unused",
  spans,
});
const run = (...spans: MotionSpan[]) => applyMotionExchange(start(), exchange(...spans));
const applied = (result: ReturnType<typeof applyMotionExchange>) => {
  if (result.status !== "applied") throw new Error(result.reason);
  return result;
};
const release = marker("release", 0.25, "ball-release");
const lift = marker("lift", 0.5, "pivot-lift", "left");

describe("motion to world events", () => {
  it("sorts unsorted markers and exits at a legal first release", () => {
    const result = applied(run(span([lift, release])));
    expect(result.applied.assessment.legality).toBe("legal");
    expect(result.applied.next.ball.phase).toBe("dribble-control");
    expect(result.applied.next.events.map((event) => event.id)).toEqual(["release"]);
    expect(result.excluded.map((event) => event.id)).toEqual(["lift"]);
    expect(result.scopeExit?.t).toBe(0.25);
  });
  it("uses W4 to detect release after pivot lift", () => {
    const result = applied(run(span([marker("release", 0.75, "ball-release"), lift])));
    expect(result.applied.assessment.legality).toBe("violation");
    expect(result.applied.violations).toHaveLength(1);
  });
  it("rejects a rule-critical exact tie without changing the input world", () => {
    const world = start();
    const result = applyMotionExchange(
      world,
      exchange(span([marker("release", 0.5, "ball-release"), lift])),
    );
    expect(result.status).toBe("rejected");
    if (result.status === "rejected") expect(result.next).toBe(world);
  });
  it.each(["shot-release", "pass-release"] as const)(
    "distinguishes pivot return for %s",
    (kind) => {
      const shot = marker("shot", 0.75, kind);
      expect(applied(run(span([shot, lift]))).applied.assessment.legality).toBe("legal");
      const returned = marker("return", 0.625, "foot-contact-on", "left");
      expect(applied(run(span([returned, shot, lift]))).applied.assessment.legality).toBe(
        "violation",
      );
      expect(
        run(span([marker("return", 0.75, "foot-contact-on", "left"), shot, lift])).status,
      ).toBe("rejected");
    },
  );
  it("does not promote inferred contact or unknown samples to world events", () => {
    const samples = [
      { ...sample(0), feet: { left: planted, right: unknown } },
      { ...sample(0.5), feet: { left: airborne, right: unknown } },
    ];
    const result = applied(run(span([], "p1", samples)));
    expect(result.brackets).toHaveLength(2);
    expect(result.applied.next.events).toHaveLength(0);
    expect(result.applied.next.actors.p1?.feet.left).toEqual(planted);
    expect(run(span([release], "p1", samples)).status).toBe("rejected");
  });
  it("requires an explicit event to resolve a pivot bracket", () => {
    const samples = [
      { ...sample(0), feet: { left: planted, right: planted } },
      { ...sample(1), feet: { left: airborne, right: planted } },
    ];
    expect(run(span([release], "p1", samples)).status).toBe("rejected");
    expect(applied(run(span([release, lift], "p1", samples))).applied.assessment.legality).toBe(
      "legal",
    );
  });
  it("keeps planned evidence apart and rejects untrusted realized evidence", () => {
    const planned: EventMarker = {
      ...release,
      event: { ...release.event, status: "planned" },
      evidence: { kind: "authored", ref: "plan" },
    };
    const result = applied(run(span([planned])));
    expect(result.planned).toHaveLength(1);
    expect(result.applied.next.ball.phase).toBe("held");
    expect(result.applied.next.t).toBe(0);
    for (const kind of ["authored", "annotated", "inferred", "source-label", "reconciled"] as const)
      expect(run(span([{ ...release, evidence: { kind, ref: "source" } }])).status).toBe(
        "rejected",
      );
  });
  it("allows independent actors at the same timestamp and deterministic replay", () => {
    const a = span([release]);
    const b = span([marker("step", 0.25, "foot-contact-off", "right")], "p2");
    const first = applied(run(a, b));
    expect(first.applied.next.actors.p2?.feet.right.state).toBe("airborne");
    expect(first.applied.next.events).toHaveLength(2);
    expect(JSON.stringify(run(a, b))).toBe(JSON.stringify(run(b, a)));
    expect(JSON.stringify(run(a, b))).toBe(JSON.stringify(run(a, b)));
  });
  it("rejects duplicate ids, invalid spans, unknown actors and sides", () => {
    expect(run(span([release, release])).status).toBe("rejected");
    expect(run(span([release]), span([release], "p2")).status).toBe("rejected");
    expect(run(span([release], "p3")).status).toBe("rejected");
    expect(run(span([marker("unknown", 0.25, "pivot-established", "unknown")])).status).toBe(
      "rejected",
    );
    expect(run(span([release], "p1", [sample(1), sample(0)])).status).toBe("rejected");
    expect(run(span([release], "p1", [sample(0), sample(0.1)])).status).toBe("rejected");
    expect(run(span([], "p1", [sample(0), sample(Number.NaN)])).status).toBe("rejected");
  });
  it("does not manufacture establishment or accept another ball writer", () => {
    const world = start({
      ...holder,
      pivot: { side: "unknown", liftedAt: null, returnedAt: null },
    });
    const result = applied(
      applyMotionExchange(
        world,
        exchange(span([marker("plant", 0.125, "foot-contact-on", "left")])),
      ),
    );
    expect(result.applied.next.actors.p1?.pivot.side).toBe("unknown");
    expect(run(span([release], "p2")).status).toBe("rejected");
    expect(run(span([marker("bounce", 0.25, "ball-bounce")])).status).toBe("rejected");
    expect(run(span([marker("gather", 0.25, "ball-gather")])).status).toBe("rejected");
  });
  it("maps a nonzero source origin to a nonzero world origin", () => {
    const world = applyEvents(start(), [
      {
        id: "prior",
        t: 2,
        actorId: "p1",
        kind: "action-start",
        status: "realized",
        provenance: "synthetic-fixture",
      },
    ]).next;
    const result = applied(
      applyMotionExchange(
        world,
        exchange(
          span(
            [marker("r", 10.25, "ball-release")],
            "p1",
            [sample(10), sample(10.25, 0.4, 1), sample(11)],
            3,
          ),
        ),
      ),
    );
    expect(result.scopeExit?.t).toBe(3.25);
    expect(result.endpoints[0]?.sample.root).toEqual([0.4, 1, 0]);
    expect(result.endpoints[0]?.exactAtCutoff).toBe(true);
    expect(result.endpoints[0]?.sample.velocity).toEqual([1, 0, 0]);
    expect(
      applyMotionExchange(
        world,
        exchange(span([marker("prior", 10.25, "ball-release")], "p1", [sample(10), sample(11)], 3)),
      ).status,
    ).toBe("rejected");
  });
  it("preserves the actual interruption boundary and rejects a reset", () => {
    const first = span(
      [marker("begin", 0, "action-start"), marker("interrupt", 0.5, "action-end")],
      "p2",
      [sample(0), sample(0.5, 0.4, 1)],
      0,
      "first",
    );
    const recovery = span(
      [marker("recover", 0.125, "action-start"), marker("end", 0.5, "action-end")],
      "p2",
      [sample(0, 0.4, 1), sample(0.5, 0.7, 0)],
      0.5,
      "recover",
    );
    const result = applied(run(first, recovery));
    expect(result.endpoints[0]?.sample.root).toEqual([0.7, 1, 0]);
    expect(result.endpoints[0]?.sample.velocity).toEqual([0, 0, 0]);
    expect(result.applied.next.events.map((event) => event.id)).toEqual([
      "begin",
      "interrupt",
      "recover",
      "end",
    ]);
    expect(run(first, { ...recovery, samples: [sample(0), sample(0.5)] }).status).toBe("rejected");
  });
  it("does not assert an interpolated endpoint or a second dribble", () => {
    const result = applied(run(span([release])));
    expect(result.endpoints[0]?.exactAtCutoff).toBe(false);
    expect(result.endpoints[0]?.t).toBe(0);
    expect(
      applyMotionExchange(start(), { ...exchange(span([release])), dribbleStatus: "used" }).status,
    ).toBe("rejected");
  });
  it("preserves post-exit diagnostic bounce and gather without committing either", () => {
    const result = applied(
      run(
        span([
          release,
          marker("bounce", 0.5, "ball-bounce"),
          marker("gather", 0.75, "ball-gather"),
        ]),
      ),
    );
    expect(result.excluded.map((event) => event.id)).toEqual(["bounce", "gather"]);
    expect(result.applied.next.ball.phase).toBe("dribble-control");
  });
  it("rejects near ties at numerical resolution, not frame resolution", () => {
    expect(
      run(span([marker("r", 0.3, "ball-release"), marker("l", 0.1 + 0.2, "pivot-lift", "left")]))
        .status,
    ).toBe("rejected");
    expect(
      applied(
        run(span([marker("r", 0.3, "ball-release"), marker("l", 0.300001, "pivot-lift", "left")])),
      ).applied.assessment.legality,
    ).toBe("legal");
  });
  it("accepts only matching reconciled authority and checks explicit pivot identity", () => {
    const reconciled: EventMarker = {
      ...release,
      evidence: { kind: "reconciled", ref: "reviewed-event" },
    };
    expect(
      applied(applyMotionExchange(start(), { ...exchange(span([reconciled])), mode: "reconciled" }))
        .applied.assessment.legality,
    ).toBe("legal");
    expect(run(span([marker("bad", 0.125, "pivot-lift", "right"), release])).status).toBe(
      "rejected",
    );
    expect(run(span([marker("reset", 0.125, "pivot-established", "right"), release])).status).toBe(
      "rejected",
    );
  });
  it("rejects conflicting initial observations and same-time competing writers", () => {
    const samples = [{ ...sample(0), feet: { left: airborne, right: planted } }, sample(1)];
    expect(run(span([release], "p1", samples)).status).toBe("rejected");
    expect(
      run(span([release]), span([marker("other-release", 0.25, "shot-release")], "p2")).status,
    ).toBe("rejected");
  });
  it("supports a two-foot takeoff with a known pivot and quarantines unsupported return", () => {
    const left = marker("left-off", 0.25, "foot-contact-off", "left");
    const right = marker("right-off", 0.25, "foot-contact-off", "right");
    const shot = marker("shot", 0.75, "shot-release");
    expect(applied(run(span([right, left, shot]))).applied.assessment.legality).toBe("legal");
    expect(
      applied(run(span([right, left, marker("left-on", 0.5, "foot-contact-on", "left"), shot])))
        .applied.assessment.legality,
    ).toBe("violation");
    expect(
      run(span([right, left, marker("right-on", 0.5, "foot-contact-on", "right"), shot])).status,
    ).toBe("rejected");
  });
});
