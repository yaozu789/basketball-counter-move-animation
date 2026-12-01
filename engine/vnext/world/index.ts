import {
  BallOwner,
  FootContact,
  WorldEvent,
  type ActorId,
  type DisplayRole,
  type InteractionAssessment,
} from "../../../schema/vnext/contract.js";

export type Foot = "left" | "right";
type Contact = ReturnType<typeof FootContact.parse>;
type Owner = ReturnType<typeof BallOwner.parse>;

export interface PivotState {
  readonly side: Foot | "either" | "none" | "unknown";
  readonly liftedAt: number | null;
  readonly returnedAt: number | null;
}

export interface WorldActor {
  readonly id: ActorId;
  readonly role: DisplayRole;
  readonly feet: Readonly<Record<Foot, Contact>>;
  readonly pivot: PivotState;
}
type MutableActor = { -readonly [K in keyof WorldActor]: WorldActor[K] };

export interface WorldSnapshot {
  readonly t: number;
  readonly actors: Readonly<Record<ActorId, WorldActor>>;
  readonly ball: {
    readonly phase: "held" | "dribble-control" | "free" | "unknown";
    readonly owner: Owner;
    readonly hand: Foot | "unknown" | null;
  };
  readonly events: readonly WorldEvent[];
  readonly violations: readonly string[];
  readonly uncertainties: readonly string[];
}

export interface ApplyResult {
  readonly next: WorldSnapshot;
  readonly violations: readonly string[];
  readonly assessment: InteractionAssessment;
}

const order = [
  "action-start",
  "action-end",
  "foot-contact-on",
  "foot-contact-off",
  "pivot-established",
  "pivot-lift",
  "ball-release",
  "ball-bounce",
  "ball-gather",
  "shot-release",
  "pass-release",
] as const;

function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

export function createWorld(
  actors: readonly WorldActor[],
  ball: WorldSnapshot["ball"],
): WorldSnapshot {
  const byId: Record<string, WorldActor> = {};
  for (const actor of actors) {
    if (byId[actor.id]) throw new Error(`duplicate actor: ${actor.id}`);
    byId[actor.id] = structuredClone(actor);
  }
  if (ball.owner.kind === "actor" && !byId[ball.owner.actorId])
    throw new Error("ball owner is not an actor");
  if ((ball.phase === "held") !== (ball.hand !== null))
    throw new Error("held ball needs hand attachment; other phases have none");
  return freeze({
    t: 0,
    actors: byId,
    ball: structuredClone(ball),
    events: [],
    violations: [],
    uncertainties: [],
  });
}

export function applyEvents(snapshot: WorldSnapshot, events: readonly WorldEvent[]): ApplyResult {
  const incoming = events.map((event) => WorldEvent.parse(event));
  const ids = new Set(snapshot.events.map((event) => event.id));
  for (const event of incoming) {
    if (event.t < snapshot.t) throw new Error("event precedes snapshot time");
    if (!snapshot.actors[event.actorId]) throw new Error(`unknown actor: ${event.actorId}`);
    if (ids.has(event.id)) throw new Error(`duplicate event: ${event.id}`);
    ids.add(event.id);
  }
  incoming.sort(
    (a, b) =>
      a.t - b.t ||
      a.actorId.localeCompare(b.actorId) ||
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      a.id.localeCompare(b.id),
  );

  const actors: Record<string, MutableActor> = structuredClone(snapshot.actors);
  let ball = structuredClone(snapshot.ball);
  const violations = [...snapshot.violations];
  const uncertainties = [...snapshot.uncertainties];
  const realized = incoming.filter((event) => event.status === "realized");
  const allRealized = [
    ...snapshot.events.filter((event) => event.status === "realized"),
    ...realized,
  ];
  for (const event of realized) {
    const pivotSide = snapshot.actors[event.actorId]!.pivot.side;
    const bothFeetOffAtTie =
      pivotSide === "either" &&
      (["left", "right"] as const).every((foot) =>
        allRealized.some(
          (other) =>
            other.actorId === event.actorId &&
            other.t === event.t &&
            other.kind === "foot-contact-off" &&
            other.foot === foot,
        ),
      );
    const tiedPivotLoss = (other: WorldEvent) =>
      (other.kind === "pivot-lift" && (other.foot === pivotSide || pivotSide === "either")) ||
      (other.kind === "foot-contact-off" && (other.foot === pivotSide || bothFeetOffAtTie));
    const tied = allRealized.some(
      (other) =>
        other.id !== event.id &&
        other.t === event.t &&
        other.actorId === event.actorId &&
        ((event.kind === "ball-release" && tiedPivotLoss(other)) ||
          (other.kind === "ball-release" && tiedPivotLoss(event)) ||
          ((event.kind === "shot-release" || event.kind === "pass-release") &&
            other.kind === "foot-contact-on" &&
            other.foot === pivotSide) ||
          ((other.kind === "shot-release" || other.kind === "pass-release") &&
            event.kind === "foot-contact-on" &&
            event.foot === pivotSide)),
    );
    if (tied) uncertainties.push(`${event.id}: rule-critical events tied at ${event.t}`);
  }

  for (const event of realized) {
    const actor = actors[event.actorId]!;
    const handler = ball.owner.kind === "actor" && ball.owner.actorId === actor.id;
    const side = event.foot;
    const pivot = actor.pivot;
    const isPivotFoot = side !== "unknown" && side !== undefined && pivot.side === side;

    if (event.kind === "pivot-established") {
      if (!handler || ball.phase !== "held")
        uncertainties.push(`${event.id}: pivot establishment without known held control`);
      else if (side === "unknown" || side === undefined) {
        const left = actor.feet.left.state === "planted";
        const right = actor.feet.right.state === "planted";
        actor.pivot = {
          side: left && right ? "either" : left ? "left" : right ? "right" : "unknown",
          liftedAt: null,
          returnedAt: null,
        };
      } else if (actor.feet[side].state === "planted") {
        actor.pivot = { side, liftedAt: null, returnedAt: null };
      } else uncertainties.push(`${event.id}: pivot foot contact unconfirmed`);
    }

    if ((event.kind === "foot-contact-off" || event.kind === "pivot-lift") && side) {
      if (side === "unknown")
        uncertainties.push(`${event.id}: unknown foot cannot establish pivot loss`);
      else {
        if (handler && pivot.side === "either") {
          actor.pivot = {
            side: side === "left" ? "right" : "left",
            liftedAt: null,
            returnedAt: null,
          };
        } else if (handler && isPivotFoot && pivot.liftedAt === null) {
          actor.pivot = { ...pivot, liftedAt: event.t };
        }
        if (event.kind === "foot-contact-off")
          actor.feet = { ...actor.feet, [side]: { state: "airborne", source: "inferred" } };
      }
    }

    if (event.kind === "foot-contact-on" && side) {
      if (side === "unknown") uncertainties.push(`${event.id}: unknown foot contact side`);
      else {
        if (handler && isPivotFoot && pivot.liftedAt !== null && pivot.returnedAt === null)
          actor.pivot = { ...pivot, returnedAt: event.t };
        actor.feet = { ...actor.feet, [side]: { state: "planted", source: "inferred" } };
      }
    }

    if (
      event.kind === "ball-release" ||
      event.kind === "shot-release" ||
      event.kind === "pass-release"
    ) {
      if (!handler || ball.phase !== "held") {
        uncertainties.push(`${event.id}: release without known held control`);
      } else {
        if (event.kind === "ball-release") {
          if (pivot.side === "unknown" || pivot.side === "none")
            uncertainties.push(`${event.id}: no established pivot history`);
          else if (pivot.liftedAt !== null && pivot.liftedAt < event.t)
            violations.push(`${event.id}: dribble released after pivot lift`);
          else if (pivot.liftedAt === event.t)
            uncertainties.push(`${event.id}: dribble release tied with pivot lift`);
          ball = { phase: "dribble-control", owner: ball.owner, hand: null };
        } else {
          if (pivot.returnedAt !== null && pivot.returnedAt < event.t)
            violations.push(`${event.id}: pivot returned before shot/pass release`);
          else if (pivot.returnedAt === event.t)
            uncertainties.push(`${event.id}: release tied with pivot return`);
          ball = { phase: "free", owner: { kind: "none", source: "inferred" }, hand: null };
        }
      }
    }
    if (event.kind === "ball-bounce") {
      if (ball.phase !== "dribble-control" || !handler)
        uncertainties.push(`${event.id}: bounce without known dribble control`);
    }
    if (event.kind === "ball-gather") {
      if (ball.phase !== "dribble-control" || !handler)
        uncertainties.push(`${event.id}: gather without known dribble control`);
      else {
        ball = { phase: "held", owner: ball.owner, hand: "unknown" };
        actor.pivot = { side: "unknown", liftedAt: null, returnedAt: null };
      }
    }
  }

  const history = [...snapshot.events, ...incoming].sort(
    (a, b) =>
      a.t - b.t ||
      a.actorId.localeCompare(b.actorId) ||
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      a.id.localeCompare(b.id),
  );
  const next = freeze({
    t: realized.length ? realized[realized.length - 1]!.t : snapshot.t,
    actors,
    ball,
    events: history,
    violations,
    uncertainties,
  });
  const assessment: InteractionAssessment = {
    feasibility: "uncertain",
    legality: violations.length ? "violation" : uncertainties.length ? "uncertain" : "legal",
    suitability: "unknown",
    execution: "unknown",
    outcome: { label: "unassessed", basis: "realized" },
    reasons: [...violations, ...uncertainties],
  };
  return { next, violations: violations.slice(snapshot.violations.length), assessment };
}
