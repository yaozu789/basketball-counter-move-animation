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

interface HeldSupportHistory {
  readonly completeness: "known" | "unknown";
  readonly selectionBlocked: boolean;
  readonly flightStartedAt: number | null;
  readonly flightReturnedAt: number | null;
}

export interface PivotState {
  readonly side: Foot | "either" | "none" | "unknown";
  readonly liftedAt: number | null;
  readonly returnedAt: number | null;
  readonly heldSupport?: HeldSupportHistory;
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
  readonly openBoundary?: WorldBoundary;
}

// Re-evaluate only the most recent realized timestamp if more events arrive at that time.
type WorldBoundary = Pick<WorldSnapshot, "actors" | "ball" | "violations" | "uncertainties">;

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

const feet = ["left", "right"] as const;
const otherFoot = (foot: Foot): Foot => (foot === "left" ? "right" : "left");
const isFoot = (foot: WorldEvent["foot"]): foot is Foot => foot === "left" || foot === "right";
const isRelease = (event: WorldEvent) =>
  event.kind === "ball-release" || event.kind === "shot-release" || event.kind === "pass-release";
const compareEvents = (a: WorldEvent, b: WorldEvent) =>
  a.t - b.t ||
  a.actorId.localeCompare(b.actorId) ||
  order.indexOf(a.kind) - order.indexOf(b.kind) ||
  a.id.localeCompare(b.id);

function initialSupport(actor: WorldActor): HeldSupportHistory {
  return {
    completeness:
      actor.feet.left.state === "planted" &&
      actor.feet.right.state === "planted" &&
      actor.feet.left.source !== "unknown" &&
      actor.feet.right.source !== "unknown" &&
      actor.pivot.liftedAt === null &&
      actor.pivot.returnedAt === null
        ? "known"
        : "unknown",
    selectionBlocked: actor.pivot.liftedAt !== null || actor.pivot.returnedAt !== null,
    flightStartedAt: null,
    flightReturnedAt: null,
  };
}

function applyFootGroup(
  actor: MutableActor,
  group: readonly WorldEvent[],
  held: boolean,
  uncertainties: string[],
) {
  const t = group[0]!.t;
  const before = actor.feet;
  let pivot = actor.pivot;
  let support = pivot.heldSupport ?? { ...initialSupport(actor), completeness: "unknown" as const };
  const note = (message: string) => uncertainties.push(`${actor.id} @ ${t}: ${message}`);
  const establishments = group.filter((event) => event.kind === "pivot-established");
  const contacts = group.filter(
    (event) =>
      event.kind === "foot-contact-off" ||
      event.kind === "foot-contact-on" ||
      event.kind === "pivot-lift",
  );
  const unknownContact = contacts.some((event) => !isFoot(event.foot));
  const sidesFor = (kind: WorldEvent["kind"]) =>
    new Set(contacts.filter((event) => event.kind === kind).map((event) => event.foot));
  const on = sidesFor("foot-contact-on");
  const off = sidesFor("foot-contact-off");
  const explicitLift = sidesFor("pivot-lift");

  if (establishments.length) {
    const sides = new Set(establishments.map((event) => event.foot));
    const side = establishments[0]!.foot;
    const redundant =
      (isFoot(side) && pivot.side === side) || (side === "unknown" && pivot.side === "either");
    if (!held) note("pivot establishment without known held control");
    else if (sides.size !== 1) note("conflicting pivot establishment markers");
    else if (pivot.liftedAt !== null || pivot.returnedAt !== null || support.selectionBlocked)
      note("pivot re-establishment ignored after held support history");
    else if (!redundant && pivot.side !== "unknown" && pivot.side !== "either") {
      note("conflicting established pivot ignored");
    } else if (
      !redundant &&
      (contacts.length || (pivot.side === "unknown" && group.some(isRelease)))
    ) {
      note("pivot establishment tied with rule-critical event");
      support = { ...support, completeness: "unknown", selectionBlocked: true };
    } else if (!redundant && isFoot(side)) {
      if (before[side].state === "planted") pivot = { ...pivot, side };
      else note("pivot foot contact unconfirmed");
    } else if (!redundant && pivot.side === "unknown") {
      const left = before.left.state;
      const right = before.right.state;
      const selected =
        left === "planted" && right === "planted"
          ? "either"
          : left === "planted" && right === "airborne"
            ? "left"
            : right === "planted" && left === "airborne"
              ? "right"
              : "unknown";
      pivot = { ...pivot, side: selected };
      if (selected === "unknown") note("pivot foot contact unconfirmed");
    }
  }

  if (unknownContact) {
    note("unknown foot contact side");
    support = { ...support, completeness: "unknown", selectionBlocked: true };
  }

  if (held && pivot.side === "either" && pivot.liftedAt === null && !unknownContact) {
    const losses = feet.filter((foot) => off.has(foot) || explicitLift.has(foot));
    const named = feet.filter((foot) => explicitLift.has(foot));
    const bothOff = feet.every((foot) => off.has(foot));
    if (
      losses.length === 2 &&
      !feet.some((foot) => on.has(foot)) &&
      (bothOff || (!support.selectionBlocked && named.length < 2))
    ) {
      // The loss of both contacts is known; their relative order and pivot side need not be.
      pivot = {
        ...pivot,
        liftedAt: t,
        ...(named.length === 1 && !support.selectionBlocked ? { side: named[0]! } : {}),
      };
      if (named.length === 2) note("conflicting explicit pivot loss sides");
    } else if (losses.length === 2) {
      note("two-foot loss or return order unconfirmed");
      support = { ...support, completeness: "unknown", selectionBlocked: true };
    } else if (losses.length && support.selectionBlocked) {
      note("pivot side remains unresolved after earlier contact history");
      support = { ...support, completeness: "unknown" };
    } else if (named.length === 1 && !on.has(named[0]!)) {
      pivot = { ...pivot, side: named[0]! };
    } else if (losses.length === 1) {
      const remaining = otherFoot(losses[0]!);
      if (before[remaining].state === "planted" && !on.has(losses[0]!))
        pivot = { ...pivot, side: remaining };
      else {
        note("pivot selection contact order unknown");
        support = { ...support, completeness: "unknown", selectionBlocked: true };
      }
    }
  }

  const after = { ...before };
  const returned: Foot[] = [];
  let knownLoss = false;
  for (const foot of feet) {
    const namedLift = explicitLift.has(foot);
    const validLift =
      !held || pivot.side === foot || (pivot.side === "either" && !support.selectionBlocked);
    if (namedLift && !validLift) note("explicit pivot loss does not match known pivot");
    const loss = off.has(foot) || (namedLift && validLift);
    const plant = on.has(foot);
    if (loss && plant) {
      note("contact loss and return tied on one foot");
      after[foot] = { state: "unknown", source: "unknown" };
      support = { ...support, completeness: "unknown", selectionBlocked: true };
    } else if (unknownContact) {
      after[foot] = { state: "unknown", source: "unknown" };
    } else if (loss) {
      after[foot] = { state: "airborne", source: "inferred" };
      knownLoss = true;
      if (held && pivot.side === foot && pivot.liftedAt === null) pivot = { ...pivot, liftedAt: t };
    } else if (plant) {
      after[foot] = { state: "planted", source: "inferred" };
      returned.push(foot);
      if (held && pivot.side === foot && pivot.liftedAt !== null && pivot.returnedAt === null)
        pivot = { ...pivot, returnedAt: t };
    }
  }
  actor.feet = after;
  if (!held) return;

  if (contacts.length) support = { ...support, selectionBlocked: true };
  if (pivot.side === "unknown" && contacts.length) {
    note("contact changes before pivot history established");
    support = { ...support, completeness: "unknown" };
  }
  if (
    feet.some(
      (foot) =>
        before[foot].state === "airborne" &&
        on.has(foot) &&
        (off.has(otherFoot(foot)) || explicitLift.has(otherFoot(foot))),
    )
  ) {
    note("opposite-foot support exchange tied; flight order unknown");
    support = { ...support, completeness: "unknown" };
  }
  if (
    support.flightStartedAt === null &&
    knownLoss &&
    pivot.liftedAt !== null &&
    feet.every((foot) => after[foot].state === "airborne") &&
    !feet.every((foot) => before[foot].state === "airborne")
  ) {
    support = { ...support, flightStartedAt: t };
  }
  if (support.flightStartedAt !== null && support.flightReturnedAt === null && returned.length)
    support = { ...support, flightReturnedAt: t };
  actor.pivot = { ...pivot, heldSupport: support };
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
  if (ball.phase === "held" && ball.owner.kind === "actor") {
    const actor = byId[ball.owner.actorId]!;
    byId[actor.id] = {
      ...actor,
      pivot: { ...actor.pivot, heldSupport: actor.pivot.heldSupport ?? initialSupport(actor) },
    };
  }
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
  incoming.sort(compareEvents);
  const history = [...snapshot.events, ...incoming].sort(compareEvents);
  let realized = incoming.filter((event) => event.status === "realized");
  let base: WorldBoundary = snapshot;
  const oldTail = snapshot.events.filter(
    (event) => event.status === "realized" && event.t === snapshot.t,
  );
  if (oldTail.length && realized.some((event) => event.t === snapshot.t)) {
    if (!snapshot.openBoundary) throw new Error("cannot reopen timestamp without boundary history");
    base = snapshot.openBoundary;
    realized = [...oldTail, ...realized].sort(compareEvents);
  }

  const actors: Record<string, MutableActor> = structuredClone(base.actors);
  let ball = structuredClone(base.ball);
  const violations = [...base.violations];
  const uncertainties = [...base.uncertainties];
  let openBoundary = snapshot.openBoundary;
  for (let i = 0; i < realized.length;) {
    const t = realized[i]!.t;
    let end = i + 1;
    while (end < realized.length && realized[end]!.t === t) end++;
    const group = realized.slice(i, end);
    openBoundary = structuredClone({ actors, ball, violations, uncertainties });
    const groups = new Map<ActorId, WorldEvent[]>();
    for (const event of group) {
      const items = groups.get(event.actorId) ?? [];
      items.push(event);
      groups.set(event.actorId, items);
    }
    for (const [id, items] of groups) {
      const held =
        ball.phase === "held" && ball.owner.kind === "actor" && ball.owner.actorId === id;
      applyFootGroup(actors[id]!, items, held, uncertainties);
    }
    for (const event of group) {
      const actor = actors[event.actorId]!;
      const handler = ball.owner.kind === "actor" && ball.owner.actorId === actor.id;
      const pivot = actor.pivot;
      const support = pivot.heldSupport;
      if (isRelease(event)) {
        if (!handler || ball.phase !== "held") {
          uncertainties.push(`${event.id}: release without known held control`);
        } else {
          if (pivot.side === "unknown" || pivot.side === "none")
            uncertainties.push(`${event.id}: no established pivot history`);
          if (!support || support.completeness === "unknown")
            uncertainties.push(`${event.id}: held support history incomplete`);
          if (event.kind === "ball-release") {
            if (pivot.liftedAt !== null && pivot.liftedAt < t)
              violations.push(`${event.id}: dribble released after pivot lift`);
            else if (pivot.liftedAt === t)
              uncertainties.push(`${event.id}: dribble release tied with pivot lift`);
            ball = { phase: "dribble-control", owner: ball.owner, hand: null };
          } else {
            const returns = [pivot.returnedAt, support?.flightReturnedAt ?? null].filter(
              (value): value is number => value !== null,
            );
            if (returns.some((value) => value < t)) {
              const subject =
                pivot.returnedAt !== null && pivot.returnedAt < t
                  ? "pivot"
                  : "foot after two-foot flight";
              violations.push(`${event.id}: ${subject} returned before shot/pass release`);
            } else if (returns.includes(t))
              uncertainties.push(`${event.id}: release tied with foot return`);
            ball = { phase: "free", owner: { kind: "none", source: "inferred" }, hand: null };
          }
        }
      }
      if (event.kind === "ball-bounce" && (ball.phase !== "dribble-control" || !handler))
        uncertainties.push(`${event.id}: bounce without known dribble control`);
      if (event.kind === "ball-gather") {
        if (ball.phase !== "dribble-control" || !handler)
          uncertainties.push(`${event.id}: gather without known dribble control`);
        else {
          ball = { phase: "held", owner: ball.owner, hand: "unknown" };
          actor.pivot = { side: "unknown", liftedAt: null, returnedAt: null };
          actor.pivot = { ...actor.pivot, heldSupport: initialSupport(actor) };
        }
      }
    }
    i = end;
  }

  const next = freeze({
    t: realized.length ? realized[realized.length - 1]!.t : snapshot.t,
    actors,
    ball,
    events: history,
    violations,
    uncertainties,
    ...(openBoundary ? { openBoundary } : {}),
  });
  const assessment: InteractionAssessment = {
    feasibility: "uncertain",
    legality: violations.length ? "violation" : uncertainties.length ? "uncertain" : "legal",
    suitability: "unknown",
    execution: "unknown",
    outcome: { label: "unassessed", basis: "realized" },
    reasons: [...violations, ...uncertainties],
  };
  return {
    next,
    violations: violations.filter((message) => !snapshot.violations.includes(message)),
    assessment,
  };
}
