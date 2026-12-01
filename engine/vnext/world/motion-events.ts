import { FootContact, Vec3, WorldEvent } from "../../../schema/vnext/contract.js";
import { applyEvents, type ApplyResult, type WorldSnapshot } from "./index.js";

type Contact = ReturnType<typeof FootContact.parse>;
type Feet = Readonly<Record<"left" | "right", Contact>>;
type Evidence =
  | { readonly kind: "authored" | "annotated" | "inferred" | "source-label"; readonly ref: string }
  | { readonly kind: "reconciled" | "synthetic-fixture"; readonly ref: string };

export interface MotionSample {
  readonly t: number;
  readonly root: Vec3;
  readonly velocity?: Vec3;
  readonly feet?: Feet;
}

export interface EventMarker {
  readonly event: Omit<WorldEvent, "actorId" | "provenance">;
  readonly evidence: Evidence;
}

export interface MotionSpan {
  readonly id: string;
  readonly actorId: string;
  readonly worldStart: number;
  readonly samples: readonly MotionSample[];
  readonly markers: readonly EventMarker[];
}

export interface MotionExchange {
  readonly mode: "reconciled" | "synthetic-fixture";
  readonly spans: readonly MotionSpan[];
  // W4 has no dribble-status field yet; the caller must supply this precondition.
  readonly dribbleStatus: "unused" | "used" | "unknown";
}

export interface ContactBracket {
  readonly spanId: string;
  readonly actorId: string;
  readonly foot: "left" | "right";
  readonly from: number;
  readonly to: number;
  readonly before: Contact;
  readonly after: Contact;
}

export interface MotionEndpoint {
  readonly actorId: string;
  readonly spanId: string;
  readonly t: number;
  readonly sample: MotionSample;
  readonly exactAtCutoff: boolean;
}

type Exit = { readonly t: number; readonly eventId: string; readonly kind: WorldEvent["kind"] };
export type MotionEventResult =
  | { readonly status: "rejected"; readonly reason: string; readonly next: WorldSnapshot }
  | {
      readonly status: "applied";
      readonly applied: ApplyResult;
      readonly planned: readonly WorldEvent[];
      readonly excluded: readonly WorldEvent[];
      readonly brackets: readonly ContactBracket[];
      readonly endpoints: readonly MotionEndpoint[];
      readonly scopeExit: Exit | null;
      readonly cutoff: number;
    };

const sides = ["left", "right"] as const;
const release = (event: WorldEvent) =>
  ["ball-release", "shot-release", "pass-release"].includes(event.kind);
const ballEvent = (event: WorldEvent) =>
  release(event) || event.kind === "ball-bounce" || event.kind === "ball-gather";
const actionEvent = (event: WorldEvent) =>
  event.kind === "action-start" || event.kind === "action-end";
const compare = (a: WorldEvent, b: WorldEvent) =>
  a.t - b.t || a.actorId.localeCompare(b.actorId) || a.id.localeCompare(b.id);
const nonblank = (value: string) => typeof value === "string" && value.trim().length > 0;
const validTime = (value: number) => Number.isFinite(value) && value >= 0;
const fail = (reason: string): never => {
  throw new Error(reason);
};

interface NormalizedSpan {
  readonly span: MotionSpan;
  readonly start: number;
  readonly end: number;
  readonly samples: readonly MotionSample[];
}

function normalize(snapshot: WorldSnapshot, input: MotionExchange) {
  if (!["reconciled", "synthetic-fixture"].includes(input.mode)) fail("invalid exchange mode");
  if (!["unused", "used", "unknown"].includes(input.dribbleStatus)) fail("invalid dribble status");
  const ids = new Set(snapshot.events.map((event) => event.id));
  const spanIds = new Set<string>();
  const spans: NormalizedSpan[] = [];
  const planned: WorldEvent[] = [];
  const realized: WorldEvent[] = [];
  const brackets: ContactBracket[] = [];
  for (const span of input.spans) {
    if (!Object.hasOwn(snapshot.actors, span.actorId)) fail(`unknown actor: ${span.actorId}`);
    if (!nonblank(span.id) || spanIds.has(span.id)) fail(`invalid or duplicate span: ${span.id}`);
    spanIds.add(span.id);
    if (!validTime(span.worldStart) || span.worldStart < snapshot.t || !span.samples.length)
      fail(`invalid span start or empty samples: ${span.id}`);
    const origin = span.samples[0]!.t;
    const toWorld = (t: number) => span.worldStart + (t - origin);
    const samples = span.samples.map((sample, i) => {
      if (!validTime(sample.t) || (i && sample.t <= span.samples[i - 1]!.t))
        fail(`non-increasing sample times: ${span.id}`);
      const t = toWorld(sample.t);
      if (!validTime(t) || (i && t <= toWorld(span.samples[i - 1]!.t)))
        fail(`unrepresentable shared sample times: ${span.id}`);
      return {
        t,
        root: Vec3.parse(sample.root),
        ...(sample.velocity === undefined ? {} : { velocity: Vec3.parse(sample.velocity) }),
        ...(sample.feet === undefined
          ? {}
          : {
              feet: {
                left: FootContact.parse(sample.feet.left),
                right: FootContact.parse(sample.feet.right),
              },
            }),
      };
    });
    const end = samples[samples.length - 1]!.t;
    spans.push({ span, start: span.worldStart, end, samples });
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1]!;
      const b = samples[i]!;
      if (!a.feet && !b.feet) continue;
      for (const foot of sides) {
        const before = a.feet?.[foot] ?? ({ state: "unknown", source: "unknown" } as const);
        const after = b.feet?.[foot] ?? ({ state: "unknown", source: "unknown" } as const);
        if (before.state !== after.state || before.state === "unknown" || after.state === "unknown")
          brackets.push({
            spanId: span.id,
            actorId: span.actorId,
            foot,
            from: a.t,
            to: b.t,
            before,
            after,
          });
      }
    }
    const localAt = new Map<number, number>();
    for (const marker of span.markers) {
      const { event, evidence } = marker;
      if (
        !nonblank(evidence.ref) ||
        ![
          "authored",
          "annotated",
          "inferred",
          "source-label",
          "reconciled",
          "synthetic-fixture",
        ].includes(evidence.kind)
      )
        fail(`invalid provenance: ${event.id}`);
      if (
        !validTime(event.t) ||
        event.t < origin ||
        event.t > span.samples[span.samples.length - 1]!.t
      )
        fail(`marker outside span: ${event.id}`);
      const item = WorldEvent.parse({
        ...event,
        actorId: span.actorId,
        t: toWorld(event.t),
        provenance: `${evidence.kind}:${evidence.ref}`,
      });
      if (!validTime(item.t) || ids.has(item.id)) fail(`invalid or duplicate event: ${item.id}`);
      ids.add(item.id);
      const previous = localAt.get(item.t);
      if (previous !== undefined && previous !== event.t)
        fail(`collapsed marker times: ${item.id}`);
      localAt.set(item.t, event.t);
      if (item.status === "planned") planned.push(item);
      else {
        if (evidence.kind !== input.mode) fail(`untrusted realized marker: ${item.id}`);
        if (item.foot === "unknown") fail(`unknown realized event side: ${item.id}`);
        if (snapshot.events.some((old) => old.status === "realized" && old.t === item.t))
          fail(`shared timestamp already committed: ${item.id}`);
        realized.push(item);
      }
    }
  }
  spans.sort(
    (a, b) =>
      a.span.actorId.localeCompare(b.span.actorId) ||
      a.start - b.start ||
      a.end - b.end ||
      a.span.id.localeCompare(b.span.id),
  );
  for (let i = 1; i < spans.length; i++) {
    const a = spans[i - 1]!;
    const b = spans[i]!;
    if (a.span.actorId !== b.span.actorId) continue;
    if (b.start < a.end) fail(`overlapping spans for ${b.span.actorId}`);
    if (b.start === a.end) {
      const last = a.samples[a.samples.length - 1]!;
      const first = b.samples[0]!;
      if (
        JSON.stringify(last.root) !== JSON.stringify(first.root) ||
        JSON.stringify(last.velocity) !== JSON.stringify(first.velocity)
      )
        fail(`discontinuous motion boundary: ${b.span.id}`);
    }
  }
  brackets.sort(
    (a, b) =>
      a.from - b.from ||
      a.actorId.localeCompare(b.actorId) ||
      a.foot.localeCompare(b.foot) ||
      a.spanId.localeCompare(b.spanId),
  );
  realized.sort(compare);
  for (let i = 1; i < realized.length; i++) {
    const a = realized[i - 1]!;
    const b = realized[i]!;
    const scale = Math.max(
      1,
      Math.abs(a.t),
      Math.abs(b.t),
      ...spans.map(({ span }) => span.samples[span.samples.length - 1]!.t),
    );
    if (a.t !== b.t && b.t - a.t <= 4 * Number.EPSILON * scale)
      fail(`shared clock order below numerical resolution: ${a.id}, ${b.id}`);
  }
  return { spans, planned: planned.sort(compare), realized, brackets };
}

function checkGroup(group: readonly WorldEvent[], current: WorldSnapshot) {
  if (group.filter(ballEvent).length > 1) fail("ambiguous simultaneous ball writers");
  const owner = current.ball.owner;
  for (const a of group) {
    if (ballEvent(a) && (owner.kind !== "actor" || owner.actorId !== a.actorId))
      fail(`ball writer is not the known control owner: ${a.id}`);
    if (a.kind === "pivot-established") {
      if (owner.kind !== "actor" || owner.actorId !== a.actorId)
        fail(`pivot establishment without control: ${a.id}`);
      if (current.actors[a.actorId]!.pivot.side !== "unknown")
        fail(`pivot history already established: ${a.id}`);
    }
    if (a.kind === "pivot-lift" && current.actors[a.actorId]!.pivot.side !== a.foot)
      fail(`explicit pivot loss does not name an established pivot: ${a.id}`);
    for (const b of group) {
      if (a === b || a.actorId !== b.actorId) continue;
      if (actionEvent(a) && actionEvent(b)) fail("ambiguous simultaneous action markers");
      if (actionEvent(a) || actionEvent(b)) continue;
      if (owner.kind === "actor" && owner.actorId === a.actorId) {
        const pivot = current.actors[a.actorId]!.pivot.side;
        const independentLoss =
          a.kind === "foot-contact-off" &&
          b.kind === "foot-contact-off" &&
          a.foot !== b.foot &&
          (pivot === "left" || pivot === "right");
        if (!independentLoss) fail(`ambiguous rule-critical timestamp: ${a.t}`);
      }
      if (a.foot === b.foot) fail(`ambiguous same-foot timestamp: ${a.t}`);
    }
  }
}

function checkRelease(
  event: WorldEvent,
  current: WorldSnapshot,
  initial: WorldSnapshot,
  input: MotionExchange,
  spans: readonly NormalizedSpan[],
  brackets: readonly ContactBracket[],
  realized: readonly WorldEvent[],
) {
  if (!release(event)) return;
  if (current.ball.phase !== "held") fail(`release outside held-ball scope: ${event.id}`);
  if (event.kind === "ball-release" && input.dribbleStatus !== "unused")
    fail(`first dribble entitlement not established: ${event.id}`);
  const pivot = current.actors[event.actorId]!.pivot;
  if (pivot.side === "unknown" || pivot.side === "none")
    fail(`pivot history not established: ${event.id}`);
  if (
    (pivot.side === "left" || pivot.side === "right") &&
    pivot.liftedAt === null &&
    current.actors[event.actorId]!.feet[pivot.side].state !== "planted"
  )
    fail(`pivot contact history unresolved: ${event.id}`);
  if (
    pivot.side === "either" &&
    sides.some((foot) => current.actors[event.actorId]!.feet[foot].state !== "planted")
  )
    fail(`either-pivot support unresolved: ${event.id}`);
  const initialActor = initial.actors[event.actorId]!;
  for (const span of spans) {
    if (span.span.actorId !== event.actorId) continue;
    for (const sample of span.samples) {
      if (sample.t > event.t || !sample.feet) continue;
      for (const foot of sides) {
        if (pivot.side !== "either" && pivot.side !== foot) continue;
        let expected = initialActor.feet[foot].state;
        if (
          initialActor.pivot.side === foot &&
          initialActor.pivot.liftedAt !== null &&
          initialActor.pivot.returnedAt === null
        )
          expected = "airborne";
        for (const marker of realized) {
          if (marker.t > sample.t) break;
          if (marker.actorId !== event.actorId || marker.foot !== foot) continue;
          if (marker.kind === "foot-contact-off" || marker.kind === "pivot-lift")
            expected = "airborne";
          if (marker.kind === "foot-contact-on") expected = "planted";
        }
        if (sample.feet[foot].state === "unknown" || sample.feet[foot].state !== expected)
          fail(`sampled pivot contact conflicts with explicit history: ${span.span.id}`);
      }
    }
  }
  // A free-foot landing after both feet leave is not tracked by W4's pivot-only return check.
  if (
    event.kind !== "ball-release" &&
    pivot.liftedAt !== null &&
    pivot.returnedAt === null &&
    pivot.side !== "either"
  ) {
    const free = pivot.side === "left" ? "right" : "left";
    const past = current.events.filter(
      (marker) => marker.status === "realized" && marker.actorId === event.actorId,
    );
    const loss = past.find((marker) => marker.foot === free && marker.kind === "foot-contact-off");
    if (
      loss &&
      past.some(
        (marker) =>
          marker.foot === free &&
          marker.kind === "foot-contact-on" &&
          marker.t > loss.t &&
          marker.t > pivot.liftedAt!,
      )
    )
      fail(`unsupported free-foot return during held jump: ${event.id}`);
  }
  for (const bracket of brackets) {
    if (bracket.actorId !== event.actorId || bracket.from >= event.t) continue;
    if (pivot.side !== "either" && pivot.side !== bracket.foot) continue;
    if (bracket.before.state === "unknown" || bracket.after.state === "unknown")
      fail(`unknown pivot contact interval: ${bracket.spanId}`);
    const kind = bracket.after.state === "airborne" ? "foot-contact-off" : "foot-contact-on";
    const matches = realized.filter(
      (marker) =>
        marker.actorId === event.actorId &&
        marker.foot === bracket.foot &&
        marker.t >= bracket.from &&
        marker.t <= bracket.to &&
        (marker.kind === kind || (kind === "foot-contact-off" && marker.kind === "pivot-lift")),
    );
    if (matches.length !== 1) fail(`unresolved pivot contact bracket: ${bracket.spanId}`);
  }
}

export function applyMotionExchange(
  snapshot: WorldSnapshot,
  input: MotionExchange,
): MotionEventResult {
  try {
    if (snapshot.ball.phase !== "held") fail("exchange starts outside held-ball scope");
    const { spans, planned, realized, brackets } = normalize(snapshot, input);
    let result = applyEvents(snapshot, []);
    let scopeExit: Exit | null = null;
    let consumed = 0;
    while (consumed < realized.length) {
      const t = realized[consumed]!.t;
      const group = realized.slice(consumed).filter((event) => event.t === t);
      checkGroup(group, result.next);
      for (const event of group) {
        if (event.kind === "ball-bounce" || event.kind === "ball-gather")
          fail(`unsupported before scope exit: ${event.id}`);
        checkRelease(event, result.next, snapshot, input, spans, brackets, realized);
      }
      result = applyEvents(result.next, group);
      consumed += group.length;
      const exit = group.find(release);
      if (exit) {
        scopeExit = { t, eventId: exit.id, kind: exit.kind };
        break;
      }
    }
    const cutoff = scopeExit?.t ?? Math.max(snapshot.t, ...spans.map((span) => span.end));
    const endpoints = new Map<string, MotionEndpoint>();
    for (const span of spans) {
      const sample = span.samples.filter((item) => item.t <= cutoff).at(-1);
      if (sample)
        endpoints.set(span.span.actorId, {
          actorId: span.span.actorId,
          spanId: span.span.id,
          t: sample.t,
          sample,
          exactAtCutoff: sample.t === cutoff,
        });
    }
    return {
      status: "applied",
      applied: {
        ...result,
        violations: result.next.violations.filter((v) => !snapshot.violations.includes(v)),
      },
      planned,
      excluded: realized.slice(consumed),
      brackets,
      endpoints: [...endpoints.values()],
      scopeExit,
      cutoff,
    };
  } catch (error) {
    return {
      status: "rejected",
      reason: error instanceof Error ? error.message : String(error),
      next: snapshot,
    };
  }
}

export interface SyntheticPairStream {
  readonly id: string;
  readonly scopeExitSeconds: number;
  readonly events: readonly WorldEvent[];
  readonly spans: readonly Omit<MotionSpan, "markers">[];
  readonly dribbleStatus: MotionExchange["dribbleStatus"];
}

// Projection only; geometry admission belongs to the fixture adapter.
// Only these exact source labels may enter as committed synthetic events; others keep their own kind.
const APPROVED_SYNTHETIC_SOURCES: ReadonlySet<string> = new Set(["authored-synthetic-marker"]);
const EVIDENCE_PREFIXES = ["authored", "annotated", "inferred", "source-label"] as const;

export function evidenceForProvenance(provenance: string): Evidence {
  if (APPROVED_SYNTHETIC_SOURCES.has(provenance))
    return { kind: "synthetic-fixture", ref: provenance };
  const prefix = EVIDENCE_PREFIXES.find((kind) => provenance.startsWith(`${kind}:`));
  if (prefix === undefined || !nonblank(provenance.slice(prefix.length + 1)))
    return fail(`unsupported event provenance: ${provenance}`);
  return { kind: prefix, ref: provenance.slice(prefix.length + 1) };
}

export function projectSyntheticPair(snapshot: WorldSnapshot, input: SyntheticPairStream) {
  const original = input.events.map((event) => WorldEvent.parse(event));
  const ids = new Set<string>();
  const actorIds = new Set(input.spans.map((span) => span.actorId));
  if (
    snapshot.t !== 0 ||
    snapshot.events.length !== 0 ||
    snapshot.ball.phase !== "held" ||
    actorIds.size !== 2 ||
    input.spans.length !== 2 ||
    Object.keys(snapshot.actors).length !== 2 ||
    !nonblank(input.id) ||
    !validTime(input.scopeExitSeconds)
  )
    fail("invalid initial pair");
  for (const span of input.spans) {
    if (
      !snapshot.actors[span.actorId] ||
      span.worldStart !== 0 ||
      span.samples[0]?.t !== 0 ||
      !span.samples.some((sample) => sample.t === input.scopeExitSeconds)
    )
      fail("invalid pair clock");
  }
  const releaseMarkers = original.filter((event) => event.status === "realized" && release(event));
  if (
    releaseMarkers.length !== 1 ||
    releaseMarkers[0]!.t !== input.scopeExitSeconds ||
    releaseMarkers[0]!.kind !== "ball-release"
  )
    fail("invalid first release marker");
  for (const [i, event] of original.entries()) {
    const span = input.spans.find((item) => item.actorId === event.actorId);
    if (
      !span ||
      ids.has(event.id) ||
      !nonblank(event.id) ||
      !nonblank(event.provenance) ||
      !validTime(event.t) ||
      event.t > span.samples.at(-1)!.t ||
      (i > 0 && event.t < original[i - 1]!.t)
    )
      fail("invalid pair marker history");
    ids.add(event.id);
  }
  const omitted: { event: WorldEvent; reason: string }[] = [];
  const projected = original.filter((event) => {
    const actor = snapshot.actors[event.actorId]!;
    let reason: string | undefined;
    if (event.kind === "action-start" || event.kind === "action-end")
      reason = "descriptive phase boundary";
    if (
      event.kind === "pivot-established" &&
      event.status === "realized" &&
      event.t === 0 &&
      (event.foot === "left" || event.foot === "right") &&
      actor.pivot.side === event.foot &&
      actor.pivot.liftedAt === null &&
      actor.pivot.returnedAt === null &&
      actor.feet[event.foot].state === "planted" &&
      snapshot.ball.owner.kind === "actor" &&
      snapshot.ball.owner.actorId === event.actorId &&
      original.filter(
        (other) =>
          other.kind === "pivot-established" &&
          other.actorId === event.actorId &&
          other.status === "realized" &&
          other.t === 0,
      ).length === 1
    )
      reason = "equivalent initial pivot";
    if (
      event.kind === "pivot-lift" &&
      (event.foot === "left" || event.foot === "right") &&
      actor.pivot.side === event.foot &&
      event.provenance === "authored-synthetic-marker" &&
      original.filter(
        (other) =>
          other.kind === "foot-contact-off" &&
          other.actorId === event.actorId &&
          other.foot === event.foot &&
          other.t === event.t &&
          other.status === event.status &&
          other.provenance === event.provenance,
      ).length === 1 &&
      original.filter(
        (other) =>
          other.kind === "pivot-lift" &&
          other.actorId === event.actorId &&
          other.foot === event.foot &&
          other.t === event.t &&
          other.status === event.status,
      ).length === 1 &&
      !original.some(
        (other) =>
          other.kind === "pivot-established" &&
          other.actorId === event.actorId &&
          other.t > 0 &&
          other.t <= event.t,
      )
    )
      reason = "equivalent authored loss marker";
    if (reason) omitted.push({ event, reason });
    return reason === undefined;
  });
  const spans: MotionSpan[] = input.spans.map((span) => ({
    ...span,
    markers: projected
      .filter((event) => event.actorId === span.actorId)
      .map((event) => {
        const { actorId, provenance, ...rest } = event;
        const source = evidenceForProvenance(provenance);
        return {
          event: rest,
          evidence: { kind: source.kind, ref: `${input.id}:${actorId}:${rest.id}:${source.ref}` },
        };
      }),
  }));
  const result = applyMotionExchange(snapshot, {
    mode: "synthetic-fixture",
    dribbleStatus: input.dribbleStatus,
    spans,
  });
  if (
    result.status === "applied" &&
    (result.cutoff !== input.scopeExitSeconds ||
      result.endpoints.length !== 2 ||
      result.endpoints.some((endpoint) => !endpoint.exactAtCutoff) ||
      result.applied.next.events.some((event) => event.t > result.cutoff))
  )
    fail("invalid committed scope");
  return { original, projected, omitted, result };
}
