import type { MotionClip, Vec3 } from "../../schema/vnext/contract.ts";

type Feet = MotionClip["frames"][number]["feet"];
export type FootSide = keyof Feet;
type Label = Feet[FootSide];
type State = Label["state"];
type KnownState = Exclude<State, "unknown">;
type Marker = "ankle" | "toe";
type FootJoint = `${FootSide}${"Ankle" | "Toe"}`;
const SIDES = ["left", "right"] as const;
const MARKERS = ["ankle", "toe"] as const;

export interface ContactSample {
  readonly t: number | null;
  readonly joints: Readonly<Partial<Record<FootJoint, Vec3 | null>>>;
  readonly feet?: Readonly<Partial<Feet>>;
}

export interface MarkerCalibration {
  readonly offsetY: number;
  readonly uncertainty: number;
}

export interface FloorReference {
  readonly y: number;
  readonly uncertainty: number;
  readonly reference: string;
  readonly markers: Readonly<Record<FootSide, Readonly<Record<Marker, MarkerCalibration>>>>;
}

export interface ContactConfig {
  readonly enterHeight: number;
  readonly retainHeight: number;
  readonly airborneHeight: number;
  readonly penetrationTolerance: number;
  readonly enterSpeed: number;
  readonly retainSpeed: number;
  readonly positionNoise: number;
  readonly minPlantedSeconds: number;
  readonly maxWeakSeconds: number;
  readonly minAirborneSeconds: number;
  readonly maxGapSeconds: number;
  readonly maxMarkerSpeed: number;
  readonly maxLockExcursion: number;
}

// Algorithm parameters in SI units; synthetic-tested, not measured human thresholds.
export const DEFAULT_CONTACT_CONFIG: ContactConfig = Object.freeze({
  enterHeight: 0.006,
  retainHeight: 0.018,
  airborneHeight: 0.045,
  penetrationTolerance: 0.02,
  enterSpeed: 0.12,
  retainSpeed: 0.22,
  positionNoise: 0.002,
  minPlantedSeconds: 0.06,
  maxWeakSeconds: 0.08,
  minAirborneSeconds: 0.04,
  maxGapSeconds: 0.12,
  maxMarkerSpeed: 12,
  maxLockExcursion: 0.015,
});

export type ContactReason =
  | "invalid-time"
  | "missing-marker"
  | "unknown-floor"
  | "penetration"
  | "possible-penetration"
  | "no-neighbor"
  | "clearance"
  | "stationary-near-floor"
  | "height-speed-band"
  | "near-floor-motion"
  | "ambiguous-height"
  | "short-or-unseeded-run";
export type LockEvidence = "candidate" | "moving" | "unknown" | "not-applicable";
export type Boundary = "start" | "continuous" | "invalid-time" | "gap" | "missing" | "jump";
export interface MarkerEvidence {
  readonly clearance: readonly [number, number] | null;
  readonly speed: number | null;
}
export interface FootDiagnostic {
  readonly markers: Readonly<Record<Marker, MarkerEvidence>>;
  readonly reason: ContactReason;
  readonly geometryState: State;
  readonly authoritative: boolean;
  readonly conflict: boolean;
  readonly boundaryBefore: Boundary;
  readonly lock: LockEvidence;
}
export interface ContactFrameResult {
  readonly t: number | null;
  readonly feet: Feet;
  readonly diagnostics: Readonly<Record<FootSide, FootDiagnostic>>;
}
export interface TransitionBracket {
  readonly side: FootSide;
  readonly from: KnownState;
  readonly to: KnownState;
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly earliest: number;
  readonly latest: number;
  readonly fromSource: Label["source"];
  readonly toSource: Label["source"];
}
export interface ContactResult {
  readonly method: "calibrated-contact-v1";
  readonly config: ContactConfig;
  readonly floor: FloorReference | null;
  readonly frames: readonly ContactFrameResult[];
  readonly transitions: readonly TransitionBracket[];
}

type Points = Record<Marker, Vec3>;
type Edge = { boundary: Boundary; speed: Record<Marker, number> | null };
type Evidence = {
  markers: Record<Marker, MarkerEvidence>;
  reason: ContactReason;
  state: State;
  seed: boolean;
};
type Working = FootDiagnostic & { label: Label };

const unknown = (): Label => ({ state: "unknown", source: "unknown" });
const validPoint = (p: Vec3 | null | undefined): p is Vec3 =>
  Array.isArray(p) && p.length === 3 && [p[0], p[1], p[2]].every(Number.isFinite);
const validTime = (t: number | null): t is number => t !== null && Number.isFinite(t) && t >= 0;
const dist = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nonnegative = (n: number): boolean => Number.isFinite(n) && n >= 0;
const near = (m: MarkerEvidence, height: number, speed: number): boolean =>
  m.clearance !== null && m.clearance[1] <= height && m.speed !== null && m.speed <= speed;
const authority = (label: Label | undefined): label is Label =>
  label !== undefined && (label.source === "annotated" || label.source === "source-label");

function checkedConfig(overrides: Partial<ContactConfig>): ContactConfig {
  const c = { ...DEFAULT_CONTACT_CONFIG, ...overrides };
  if (
    !Object.values(c).every(nonnegative) ||
    c.enterHeight > c.retainHeight ||
    c.retainHeight >= c.airborneHeight ||
    c.enterSpeed > c.retainSpeed ||
    c.retainSpeed >= c.maxMarkerSpeed ||
    c.maxGapSeconds <= 0 ||
    c.maxLockExcursion <= 0
  ) {
    throw new RangeError("invalid contact configuration");
  }
  return c;
}

function checkedFloor(f: FloorReference | null): FloorReference | null {
  if (
    f === null ||
    !Number.isFinite(f.y) ||
    !nonnegative(f.uncertainty) ||
    typeof f.reference !== "string" ||
    !f.reference.trim()
  )
    return null;
  for (const side of SIDES) {
    for (const marker of MARKERS) {
      const m = f.markers?.[side]?.[marker];
      if (!m || !nonnegative(m.offsetY) || !nonnegative(m.uncertainty)) return null;
    }
  }
  return {
    y: f.y,
    uncertainty: f.uncertainty,
    reference: f.reference,
    markers: {
      left: { ankle: { ...f.markers.left.ankle }, toe: { ...f.markers.left.toe } },
      right: { ankle: { ...f.markers.right.ankle }, toe: { ...f.markers.right.toe } },
    },
  };
}

function points(s: ContactSample, side: FootSide): Points | null {
  const ankle = s.joints?.[`${side}Ankle`];
  const toe = s.joints?.[`${side}Toe`];
  return validPoint(ankle) && validPoint(toe) ? { ankle, toe } : null;
}

function edge(
  a: ContactSample,
  b: ContactSample,
  p: Points | null,
  q: Points | null,
  c: ContactConfig,
): Edge {
  if (!validTime(a.t) || !validTime(b.t) || b.t <= a.t)
    return { boundary: "invalid-time", speed: null };
  const dt = b.t - a.t;
  if (dt > c.maxGapSeconds) return { boundary: "gap", speed: null };
  if (p === null || q === null) return { boundary: "missing", speed: null };
  const ankle = dist(p.ankle, q.ankle);
  const toe = dist(p.toe, q.toe);
  if (Math.max(ankle, toe) / dt > c.maxMarkerSpeed)
    return { boundary: "jump", speed: null };
  return {
    boundary: "continuous",
    speed: {
      ankle: Math.max(0, ankle - 2 * c.positionNoise) / dt,
      toe: Math.max(0, toe - 2 * c.positionNoise) / dt,
    },
  };
}

function evidence(
  p: Points | null,
  f: FloorReference | null,
  side: FootSide,
  speeds: readonly Record<Marker, number>[],
  timeOK: boolean,
  c: ContactConfig,
): Evidence {
  const marker = (name: Marker): MarkerEvidence => {
    let clearance: MarkerEvidence["clearance"] = null;
    if (p !== null && f !== null) {
      const m = f.markers[side][name];
      const h = p[name][1] - f.y - m.offsetY;
      const error = f.uncertainty + m.uncertainty + c.positionNoise;
      if (Number.isFinite(h - error) && Number.isFinite(h + error))
        clearance = [h - error, h + error];
    }
    return {
      clearance,
      speed: speeds.length ? Math.max(...speeds.map((s) => s[name])) : null,
    };
  };
  const markers = { ankle: marker("ankle"), toe: marker("toe") };
  const values = [markers.ankle, markers.toe];
  const result = (reason: ContactReason, state: State = "unknown", seed = false): Evidence => ({
    markers,
    reason,
    state,
    seed,
  });
  if (!timeOK) return result("invalid-time");
  if (p === null) return result("missing-marker");
  if (f === null || values.some((m) => m.clearance === null)) return result("unknown-floor");
  if (values.some((m) => m.clearance![1] < -c.penetrationTolerance)) return result("penetration");
  if (values.some((m) => m.clearance![0] < -c.penetrationTolerance))
    return result("possible-penetration");
  if (!speeds.length) return result("no-neighbor");
  if (values.every((m) => m.clearance![0] >= c.airborneHeight))
    return result("clearance", "airborne", true);
  if (values.some((m) => near(m, c.enterHeight, c.enterSpeed)))
    return result("stationary-near-floor", "planted", true);
  if (values.some((m) => near(m, c.retainHeight, c.retainSpeed)))
    return result("height-speed-band", "planted");
  if (values.some((m) => m.clearance![0] <= c.retainHeight && m.speed! > c.retainSpeed))
    return result("near-floor-motion");
  return result("ambiguous-height");
}

function inferSide(
  samples: readonly ContactSample[],
  side: FootSide,
  floor: FloorReference | null,
  c: ContactConfig,
  ordered: boolean,
): Working[] {
  const ps = samples.map((s) => points(s, side));
  const edges: Edge[] = samples.map((s, i) =>
    i === 0
      ? { boundary: "start", speed: null }
      : edge(samples[i - 1]!, s, ps[i - 1]!, ps[i]!, c),
  );
  const ev = samples.map((s, i) => {
    const speeds = [edges[i]?.speed, edges[i + 1]?.speed].filter(
      (v): v is Record<Marker, number> => v !== null && v !== undefined,
    );
    return evidence(ps[i]!, floor, side, speeds, ordered && validTime(s.t), c);
  });
  const states: State[] = ev.map(() => "unknown");
  const reasons = ev.map((e) => e.reason);
  // Weak evidence can extend a nearby strong seed, but never an arbitrarily long run.
  const seedDistance = ev.map(() => Infinity);
  for (let i = 0; i < ev.length; i++) {
    if (ev[i]!.seed) seedDistance[i] = 0;
    else if (
      i > 0 &&
      ev[i]!.state === "planted" &&
      ev[i - 1]!.state === "planted" &&
      edges[i]!.boundary === "continuous"
    )
      seedDistance[i] = seedDistance[i - 1]! + (samples[i]!.t! - samples[i - 1]!.t!);
  }
  for (let i = ev.length - 2; i >= 0; i--) {
    if (
      ev[i]!.state === "planted" &&
      ev[i + 1]!.state === "planted" &&
      edges[i + 1]!.boundary === "continuous"
    )
      seedDistance[i] = Math.min(
        seedDistance[i]!,
        seedDistance[i + 1]! + (samples[i + 1]!.t! - samples[i]!.t!),
      );
  }
  const candidate = ev.map((e, i): State => {
    if (e.state === "planted" && seedDistance[i]! > c.maxWeakSeconds + 1e-12) {
      reasons[i] = "short-or-unseeded-run";
      return "unknown";
    }
    return e.state;
  });
  for (let i = 0; i < ev.length; ) {
    const state = candidate[i]!;
    if (state === "unknown") {
      i++;
      continue;
    }
    let j = i + 1;
    let seeded = ev[i]!.seed;
    while (j < ev.length && edges[j]!.boundary === "continuous" && candidate[j] === state) {
      seeded ||= ev[j]!.seed;
      j++;
    }
    const duration = samples[j - 1]!.t! - samples[i]!.t!;
    const minimum = state === "planted" ? c.minPlantedSeconds : c.minAirborneSeconds;
    for (let k = i; k < j; k++) {
      if (seeded && j - i >= 2 && duration + 1e-12 >= minimum) states[k] = state;
      else reasons[k] = "short-or-unseeded-run";
    }
    i = j;
  }
  const out: Working[] = samples.map((s, i) => {
    const original = s.feet?.[side];
    const geometric = states[i]!;
    const label: Label = authority(original)
      ? { ...original }
      : geometric === "unknown"
        ? unknown()
        : { state: geometric, source: "inferred" };
    return {
      label,
      markers: ev[i]!.markers,
      reason: reasons[i]!,
      geometryState: geometric,
      authoritative: authority(original),
      conflict:
        authority(original) &&
        original.state !== "unknown" &&
        geometric !== "unknown" &&
        original.state !== geometric,
      boundaryBefore: edges[i]!.boundary,
      lock: label.state === "airborne" ? "not-applicable" : "unknown",
    };
  });
  // Whole-pose lock evidence is separate; check both markers over the entire planted run.
  for (let i = 0; i < out.length; ) {
    if (out[i]!.label.state !== "planted") {
      i++;
      continue;
    }
    let j = i + 1;
    while (
      j < out.length &&
      edges[j]!.boundary === "continuous" &&
      out[j]!.label.state === "planted"
    )
      j++;
    const anchor = ps[i];
    let moving = false;
    let supported = j - i >= 2 && anchor !== null && anchor !== undefined;
    for (let k = i; k < j; k++) {
      const frame = out[k]!;
      const p = ps[k];
      supported &&= frame.geometryState === "planted" && !frame.conflict;
      for (const m of MARKERS) {
        const speed = frame.markers[m].speed;
        if (speed === null) supported = false;
        else if (speed > c.retainSpeed) moving = true;
        if (p && anchor && dist(p[m], anchor[m]) > c.maxLockExcursion) moving = true;
      }
    }
    const lock: LockEvidence = moving ? "moving" : supported ? "candidate" : "unknown";
    for (let k = i; k < j; k++) out[k] = { ...out[k]!, lock };
    i = j;
  }
  return out;
}

export function inferFootContacts(
  samples: readonly ContactSample[],
  floor: FloorReference | null,
  overrides: Partial<ContactConfig> = {},
): ContactResult {
  const config = checkedConfig(overrides);
  const reference = checkedFloor(floor);
  let previous = -Infinity;
  let ordered = true;
  for (const sample of samples) {
    if (!validTime(sample.t)) continue;
    if (sample.t <= previous) ordered = false;
    previous = sample.t;
  }
  const left = inferSide(samples, "left", reference, config, ordered);
  const right = inferSide(samples, "right", reference, config, ordered);
  const diagnostic = (d: Working): FootDiagnostic => ({
    markers: d.markers,
    reason: d.reason,
    geometryState: d.geometryState,
    authoritative: d.authoritative,
    conflict: d.conflict,
    boundaryBefore: d.boundaryBefore,
    lock: d.lock,
  });
  const frames = samples.map((s, i): ContactFrameResult => ({
    t: validTime(s.t) ? s.t : null,
    feet: { left: left[i]!.label, right: right[i]!.label },
    diagnostics: { left: diagnostic(left[i]!), right: diagnostic(right[i]!) },
  }));
  const transitions: TransitionBracket[] = [];
  if (ordered) {
    for (const side of SIDES) {
      let last: number | null = null;
      for (const [i, frame] of frames.entries()) {
        const label = frame.feet[side];
        const d = frame.diagnostics[side];
        const invalidGeometry = d.reason === "penetration" || d.reason === "possible-penetration";
        if (
          d.boundaryBefore !== "continuous" ||
          frame.t === null ||
          d.conflict ||
          invalidGeometry ||
          (d.authoritative && label.state === "unknown")
        )
          last = null;
        if (frame.t === null || d.conflict || invalidGeometry || label.state === "unknown")
          continue;
        if (last !== null) {
          const prior = frames[last]!;
          const old = prior.feet[side];
          if (old.state !== "unknown" && old.state !== label.state) {
            transitions.push({
              side,
              from: old.state,
              to: label.state,
              fromIndex: last,
              toIndex: i,
              earliest: prior.t!,
              latest: frame.t,
              fromSource: old.source,
              toSource: label.source,
            });
          }
        }
        last = i;
      }
    }
  }
  transitions.sort(
    (a, b) =>
      a.earliest - b.earliest ||
      a.latest - b.latest ||
      (a.side === b.side ? 0 : a.side === "left" ? -1 : 1),
  );
  return { method: "calibrated-contact-v1", config, floor: reference, frames, transitions };
}
