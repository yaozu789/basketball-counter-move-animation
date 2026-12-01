// Geometry checks for the synthetic paired-jab fixtures (formerly ui/paired-jab-f/verify.mjs).
// Rule order is not judged here: W4 (engine/vnext/world) is the only legality authority.
export type V = readonly number[];
type Joints = Readonly<Record<string, V>>;
type Contact = { readonly state: string; readonly source: string };
type Feet = Readonly<Record<"left" | "right", Contact>>;

export interface PairPlayer {
  readonly joints: Joints;
  readonly groundAnchor: V;
  readonly heading: number;
  readonly feet: Feet;
}
export interface PairFrame {
  readonly t: number;
  readonly players: Readonly<Record<string, PairPlayer>>;
  readonly ball: { readonly position: V; readonly owner: unknown };
  readonly interpolated: boolean;
  readonly sampleIndex: number;
}
export interface PairEvent {
  readonly id: string;
  readonly t: number;
  readonly actorId: string;
  readonly kind: string;
  readonly foot?: string;
  readonly status: string;
  readonly provenance: string;
}
export interface PairGeometryInput {
  readonly contractVersion: string;
  readonly status: string;
  readonly rights: { readonly status: string };
  readonly actors: readonly { readonly id: string }[];
  readonly frames: readonly PairFrame[];
  readonly events: readonly PairEvent[];
  readonly durationSeconds: number;
  readonly scopeExitSeconds: number;
  readonly timing: { readonly release: number };
  readonly contactObservations: readonly {
    readonly actorId: string;
    readonly foot: string;
    readonly from: number;
    readonly to: number;
    readonly state: string;
  }[];
}

export const SIDES = ["left", "right"] as const;
export const JOINTS: readonly string[] = [
  "pelvis",
  "chest",
  "head",
  ...SIDES.flatMap((s) =>
    ["Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle", "Toe"].map((j) => s + j),
  ),
];
export const TOL = {
  bone: 0.002,
  plant: 0.000001,
  floor: 0.000001,
  speed: 4,
  pairClearance: 0.12,
  ballClearance: 0.16,
  heldRadius: 0.13,
} as const;
export const add = (a: V, b: V): number[] => a.map((v, i) => v + b[i]!);
export const sub = (a: V, b: V): number[] => a.map((v, i) => v - b[i]!);
export const mul = (a: V, k: number): number[] => a.map((v) => v * k);
export const dot = (a: V, b: V): number => a.reduce((s, v, i) => s + v * b[i]!, 0);
export const norm = (a: V): number => Math.hypot(...a);
export const dist = (a: V, b: V): number => norm(sub(a, b));
export const mix = (a: V, b: V, u: number): number[] => add(a, mul(sub(b, a), u));
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const rotate = (p: V, yaw: number): number[] => [
  p[0]! * Math.cos(yaw) + p[2]! * Math.sin(yaw),
  p[1]!,
  -p[0]! * Math.sin(yaw) + p[2]! * Math.cos(yaw),
];
export const ANKLE = 0.09;
export const TOE = 0.025;
export const RADIUS = Math.hypot(0.07, 0.1);
export const BONES: readonly (readonly [string, string, number])[] = [
  ["pelvis", "chest", 0.34],
  ["chest", "head", 0.27],
  ["leftShoulder", "rightShoulder", 0.4],
  ["leftHip", "rightHip", 0.22],
  ...SIDES.flatMap((s) =>
    (
      [
        ["Shoulder", "Elbow", 0.3],
        ["Elbow", "Wrist", 0.28],
        ["Hip", "Knee", 0.45],
        ["Knee", "Ankle", 0.45],
        ["Ankle", "Toe", Math.hypot(0.16, ANKLE - TOE)],
      ] as const
    ).map(([a, b, d]) => [s + a, s + b, d] as const),
  ),
];

const EDGES: readonly (readonly [string, string])[] = [
  ["pelvis", "chest"],
  ["chest", "head"],
  ...SIDES.flatMap((s) => [
    ["pelvis", s + "Hip"] as const,
    ["chest", s + "Shoulder"] as const,
    [s + "Shoulder", s + "Elbow"] as const,
    [s + "Elbow", s + "Wrist"] as const,
    [s + "Hip", s + "Knee"] as const,
    [s + "Knee", s + "Ankle"] as const,
    [s + "Ankle", s + "Toe"] as const,
  ]),
];

// Scalar forms of the original vector code, same operation order (bit-identical results), no allocation.
export function pointSegment(p: V, a: V, b: V): number {
  const d0 = b[0]! - a[0]!,
    d1 = b[1]! - a[1]!,
    d2 = b[2]! - a[2]!;
  const u = clamp(
    (0 + (p[0]! - a[0]!) * d0 + (p[1]! - a[1]!) * d1 + (p[2]! - a[2]!) * d2) /
      (0 + d0 * d0 + d1 * d1 + d2 * d2),
  );
  return Math.hypot(p[0]! - (a[0]! + d0 * u), p[1]! - (a[1]! + d1 * u), p[2]! - (a[2]! + d2 * u));
}
export function segmentDistance(a: V, b: V, c: V, d: V): number {
  const u0 = b[0]! - a[0]!,
    u1 = b[1]! - a[1]!,
    u2 = b[2]! - a[2]!,
    v0 = d[0]! - c[0]!,
    v1 = d[1]! - c[1]!,
    v2 = d[2]! - c[2]!,
    w0 = a[0]! - c[0]!,
    w1 = a[1]! - c[1]!,
    w2 = a[2]! - c[2]!,
    uu = 0 + u0 * u0 + u1 * u1 + u2 * u2,
    uv = 0 + u0 * v0 + u1 * v1 + u2 * v2,
    vv = 0 + v0 * v0 + v1 * v1 + v2 * v2,
    uw = 0 + u0 * w0 + u1 * w1 + u2 * w2,
    vw = 0 + v0 * w0 + v1 * w1 + v2 * w2,
    den = uu * vv - uv * uv;
  let result = Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
  if (den > 1e-12) {
    const s = (uv * vw - vv * uw) / den,
      t = (uu * vw - uv * uw) / den;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1)
      result = Math.min(
        result,
        Math.hypot(
          a[0]! + u0 * s - (c[0]! + v0 * t),
          a[1]! + u1 * s - (c[1]! + v1 * t),
          a[2]! + u2 * s - (c[2]! + v2 * t),
        ),
      );
  }
  return result;
}

const vec = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 3 && v.every((x) => Number.isFinite(x));
const sortedKeys = (o: object): string => Object.keys(o).sort().join(",");

// Linear interpolation between authored samples; feet and owner hold the earlier sample's labels.
export function samplePair(f: PairGeometryInput, time: number): PairFrame {
  if (!Number.isFinite(time)) throw Error("nonfinite time");
  const t = clamp(time, 0, f.durationSeconds);
  const frames = f.frames;
  const next = frames.findIndex((x) => x.t >= t);
  if (next < 0) throw Error("missing endpoint");
  if (frames[next]!.t === t) return structuredClone(frames[next]!);
  if (next === 0) throw Error("missing zero");
  const a = frames[next - 1]!,
    b = frames[next]!,
    u = (t - a.t) / (b.t - a.t);
  const players = Object.fromEntries(
    f.actors.map(({ id }) => {
      const p = a.players[id]!,
        q = b.players[id]!;
      return [
        id,
        {
          joints: Object.fromEntries(JOINTS.map((j) => [j, mix(p.joints[j]!, q.joints[j]!, u)])),
          groundAnchor: mix(p.groundAnchor, q.groundAnchor, u),
          heading: p.heading + (q.heading - p.heading) * u,
          feet: structuredClone(p.feet),
        },
      ];
    }),
  );
  return {
    t,
    players,
    ball: {
      position: mix(a.ball.position, b.ball.position, u),
      owner: structuredClone(a.ball.owner),
    },
    sampleIndex: next - 1,
    interpolated: true,
  };
}

export interface PairGeometryMetrics {
  maxBoneError: number;
  maxPlantedDrift: number;
  minY: number;
  maxJointSpeed: number;
  minPairSegmentDistance: number;
  minBallResponderDistance: number;
  maxHeldRadiusError: number;
  maxHeadingError: number;
  minSameBodyLegDistance: number;
  unknownSamples: number;
}
export interface PairGeometryReport {
  readonly failures: string[];
  readonly metrics: PairGeometryMetrics | null;
}

const reportCache = new Map<string, PairGeometryReport>();

// Fixture data is immutable once loaded; identical content gives an identical report.
export function verifyPairGeometry(f: PairGeometryInput): PairGeometryReport {
  const key = JSON.stringify(f);
  const cached = reportCache.get(key);
  if (cached) return structuredClone(cached);
  const report = computePairGeometry(f);
  if (reportCache.size >= 16) reportCache.delete(reportCache.keys().next().value!);
  reportCache.set(key, report);
  return structuredClone(report);
}

function computePairGeometry(f: PairGeometryInput): PairGeometryReport {
  const failures = new Set<string>();
  const metrics: PairGeometryMetrics = {
    maxBoneError: 0,
    maxPlantedDrift: 0,
    minY: Infinity,
    maxJointSpeed: 0,
    minPairSegmentDistance: Infinity,
    minBallResponderDistance: Infinity,
    maxHeldRadiusError: 0,
    maxHeadingError: 0,
    minSameBodyLegDistance: Infinity,
    unknownSamples: 0,
  };
  const require = (test: boolean, code: string): void => {
    if (!test) failures.add(code);
  };
  require(f.contractVersion === "0.1.0" &&
    f.status === "synthetic" &&
    f.rights.status === "synthetic", "metadata");
  require(f.actors.length === 2 && f.actors.map((a) => a.id).join(",") === "p1,p2", "actors");
  require(f.frames.length === 66 &&
    f.frames.every((x, i) => x.t === i / 50 && x.sampleIndex === i && x.interpolated === false) &&
    f.durationSeconds === f.frames.at(-1)?.t, "clock");
  require(f.events.every(
    (e, i) =>
      Number.isFinite(e.t) &&
      e.t >= 0 &&
      e.t <= f.durationSeconds &&
      (i === 0 || e.t >= f.events[i - 1]!.t) &&
      ["p1", "p2"].includes(e.actorId),
  ) && new Set(f.events.map((e) => e.id)).size === f.events.length, "event-clock");
  const release = f.events.filter((e) => e.kind === "ball-release" && e.actorId === "p1");
  require(release.length === 1 &&
    release[0]!.t === f.scopeExitSeconds &&
    release[0]!.t === f.timing.release, "release-marker");
  require(f.events.every((e) =>
    ["foot-contact-off", "foot-contact-on", "pivot-established", "pivot-lift"].includes(e.kind)
      ? (SIDES as readonly string[]).includes(e.foot ?? "") || e.foot === "unknown"
      : !("foot" in e),
  ), "event-side");
  require(f.frames.every(
    (x) =>
      sortedKeys(x.players) === "p1,p2" &&
      sortedKeys(x.ball) === "owner,position" &&
      vec(x.ball.position) &&
      (x.ball.owner as { kind?: unknown }).kind === "actor" &&
      (x.ball.owner as { actorId?: unknown }).actorId === "p1" &&
      Object.values(x.players).every(
        (p) =>
          sortedKeys(p.joints) === JOINTS.slice().sort().join(",") &&
          Object.values(p.joints).every(vec) &&
          SIDES.every((s) => ["planted", "airborne", "unknown"].includes(p.feet[s].state)),
      ),
  ), "frame-shape");
  if (failures.has("clock") || failures.has("frame-shape"))
    return { failures: [...failures], metrics: null };
  const anchors: Record<string, [V, V]> = {};
  const expected: Record<string, Record<string, string>> = {
    p1: { left: "planted", right: "planted" },
    p2: { left: "planted", right: "planted" },
  };
  let eventIndex = 0;
  let previous: PairFrame | undefined;
  for (let i = 0; i <= 1300; i++) {
    const t = i / 1000,
      frame = samplePair(f, t);
    while (eventIndex < f.events.length && f.events[eventIndex]!.t <= t) {
      const e = f.events[eventIndex++]!;
      if (e.status !== "realized") continue;
      if ((e.kind === "foot-contact-on" || e.kind === "foot-contact-off") && e.foot !== "unknown")
        expected[e.actorId]![e.foot!] = e.kind === "foot-contact-on" ? "planted" : "airborne";
    }
    for (const id of ["p1", "p2"]) {
      const p = frame.players[id]!,
        j = p.joints;
      for (const [a, b, len] of BONES)
        metrics.maxBoneError = Math.max(metrics.maxBoneError, Math.abs(dist(j[a]!, j[b]!) - len));
      metrics.minY = Math.min(metrics.minY, ...Object.values(j).map((v) => v[1]!));
      const right = rotate([1, 0, 0], p.heading);
      metrics.maxHeadingError = Math.max(
        metrics.maxHeadingError,
        norm(sub(mul(sub(j.rightHip!, j.leftHip!), 1 / 0.22), right)),
      );
      for (const s of SIDES) {
        const label = p.feet[s],
          key = id + s;
        const observation = f.contactObservations.find(
          (o) => o.actorId === id && o.foot === s && t >= o.from && t < o.to,
        );
        require(label.state ===
          (observation?.state ?? expected[id]![s]), "contact-marker-mismatch");
        require(label.source ===
          (label.state === "unknown" ? "unknown" : "annotated"), "contact-provenance");
        if (label.state === "planted") {
          anchors[key] ??= [j[s + "Ankle"]!, j[s + "Toe"]!];
          metrics.maxPlantedDrift = Math.max(
            metrics.maxPlantedDrift,
            dist(anchors[key][0], j[s + "Ankle"]!),
            dist(anchors[key][1], j[s + "Toe"]!),
          );
          require(Math.abs(j[s + "Ankle"]![1]! - ANKLE) < TOL.floor &&
            Math.abs(j[s + "Toe"]![1]! - TOE) < TOL.floor, "planted-floor");
        } else {
          delete anchors[key];
          if (label.state === "unknown") metrics.unknownSamples++;
        }
      }
      for (const [a, b] of [
        ["leftHip", "leftKnee"],
        ["leftKnee", "leftAnkle"],
        ["leftAnkle", "leftToe"],
      ] as const)
        for (const [c, d] of [
          ["rightHip", "rightKnee"],
          ["rightKnee", "rightAnkle"],
          ["rightAnkle", "rightToe"],
        ] as const)
          metrics.minSameBodyLegDistance = Math.min(
            metrics.minSameBodyLegDistance,
            segmentDistance(j[a]!, j[b]!, j[c]!, j[d]!),
          );
      if (previous)
        for (const n of JOINTS)
          metrics.maxJointSpeed = Math.max(
            metrics.maxJointSpeed,
            dist(j[n]!, previous.players[id]!.joints[n]!) / 0.001,
          );
    }
    const a = frame.players.p1!.joints,
      b = frame.players.p2!.joints,
      ball = frame.ball.position;
    for (const [u, v] of EDGES)
      for (const [w, x] of EDGES)
        metrics.minPairSegmentDistance = Math.min(
          metrics.minPairSegmentDistance,
          segmentDistance(a[u]!, a[v]!, b[w]!, b[x]!),
        );
    for (const [u, v] of EDGES)
      metrics.minBallResponderDistance = Math.min(
        metrics.minBallResponderDistance,
        pointSegment(ball, b[u]!, b[v]!),
      );
    if (t < f.timing.release)
      metrics.maxHeldRadiusError = Math.max(
        metrics.maxHeldRadiusError,
        Math.abs(dist(ball, a.rightWrist!) - RADIUS),
      );
    require(ball[1]! >= RADIUS, "ball-floor");
    previous = frame;
  }
  require(metrics.maxBoneError <= TOL.bone, "bone-length");
  require(metrics.maxPlantedDrift <= TOL.plant, "planted-drift");
  require(metrics.minY >= -TOL.floor, "ground-penetration");
  require(metrics.maxJointSpeed <= TOL.speed, "continuity");
  require(metrics.minPairSegmentDistance >= TOL.pairClearance, "pair-penetration-proxy");
  require(metrics.minBallResponderDistance >= TOL.ballClearance, "ball-penetration-proxy");
  require(metrics.maxHeldRadiusError <= 1e-6, "held-attachment");
  require(metrics.maxHeadingError < 0.002, "heading");
  require(metrics.minSameBodyLegDistance >= 0.08, "leg-crossing-proxy");
  return { failures: [...failures], metrics };
}
