import type {
  ActorDescriptor,
  BallOwner,
  FootContact,
  JointName,
  Joints,
  PlaybackProvider,
  ProviderFrame,
  ProviderPlayerFrame,
  Vec3,
  WorldEvent,
} from "./provider-types.ts";

type Keyframe = Omit<ProviderFrame, "sampleIndex" | "interpolated">;
export interface DiagnosticMarker {
  readonly id: string;
  readonly t: number;
  readonly actorId: string;
  readonly kind: WorldEvent["kind"];
  readonly status?: WorldEvent["status"];
  readonly foot?: WorldEvent["foot"];
  readonly provenance: string;
}

const jointNames = [
  "pelvis",
  "chest",
  "head",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
  "leftToe",
  "rightToe",
] as const satisfies readonly JointName[];

function freeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const mixVec = (a: Vec3, b: Vec3, u: number): Vec3 => [
  mix(a[0], b[0], u),
  mix(a[1], b[1], u),
  mix(a[2], b[2], u),
];
const mixHeading = (a: number | null, b: number | null, u: number): number | null =>
  a === null || b === null ? null : a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
const mixContact = (a: FootContact, b: FootContact): FootContact =>
  a.state === b.state && a.source === b.source ? a : { state: "unknown", source: "unknown" };
const mixOwner = (a: BallOwner, b: BallOwner): BallOwner => {
  if (a.kind === "actor" && b.kind === "actor" && a.actorId === b.actorId && a.source === b.source)
    return a;
  if (a.kind === "none" && b.kind === "none" && a.source === b.source) return a;
  return { kind: "unknown" };
};

const mixPlayer = (
  a: ProviderPlayerFrame,
  b: ProviderPlayerFrame,
  u: number,
): ProviderPlayerFrame => ({
  joints: Object.fromEntries(
    jointNames.map((key) => [key, mixVec(a.joints[key], b.joints[key], u)]),
  ) as Joints,
  groundAnchor: mixVec(a.groundAnchor, b.groundAnchor, u),
  heading: mixHeading(a.heading, b.heading, u),
  feet: {
    left: mixContact(a.feet.left, b.feet.left),
    right: mixContact(a.feet.right, b.feet.right),
  },
});

const finiteVec = (v: Vec3): boolean => v.length === 3 && v.every(Number.isFinite);

/** Internal typed synthetic fixture, not an external JSON parser or a world simulator. */
export class PairPlaybackProvider implements PlaybackProvider {
  readonly id: string;
  readonly contractVersion = "0.1.0";
  readonly status = "synthetic";
  readonly durationSeconds: number;
  readonly actors: readonly ActorDescriptor[];
  readonly frameCount: number;
  readonly markers: readonly DiagnosticMarker[];
  private readonly frames: readonly Keyframe[];

  constructor(
    actors: readonly ActorDescriptor[],
    frames: readonly Keyframe[],
    markers: readonly DiagnosticMarker[],
    id = "synthetic-pair-v1",
  ) {
    this.id = id;
    const ids = new Set(actors.map((actor) => actor.id));
    if (
      actors.length !== 2 ||
      ids.size !== 2 ||
      actors[0]!.displayRole === actors[1]!.displayRole ||
      actors.some((actor) => !/^[a-z][a-z0-9-]*$/.test(actor.id))
    )
      throw new Error("Pair requires two unique actors with distinct roles");
    if (frames.length < 2 || frames[0]!.t !== 0)
      throw new Error("Pair needs a zero-origin timeline");
    for (const [i, frame] of frames.entries()) {
      if (!Number.isFinite(frame.t) || (i > 0 && frame.t <= frames[i - 1]!.t))
        throw new Error("Pair times must strictly increase");
      if (
        Object.keys(frame.players).length !== ids.size ||
        actors.some((actor) => !Object.hasOwn(frame.players, actor.id))
      )
        throw new Error("Pair frame actor IDs must match descriptors");
      for (const player of Object.values(frame.players)) {
        if (
          !finiteVec(player.groundAnchor) ||
          (player.heading !== null && !Number.isFinite(player.heading)) ||
          jointNames.some((key) => !player.joints[key] || !finiteVec(player.joints[key]))
        )
          throw new Error("Invalid player geometry");
      }
      if (frame.ball.position !== null && !finiteVec(frame.ball.position))
        throw new Error("Invalid ball geometry");
      if (frame.ball.owner.kind === "actor" && !ids.has(frame.ball.owner.actorId))
        throw new Error("Unknown owner ID");
    }
    this.durationSeconds = frames.at(-1)!.t;
    const markerIds = new Set<string>();
    for (const marker of markers) {
      if (
        !Number.isFinite(marker.t) ||
        marker.t < 0 ||
        marker.t > this.durationSeconds ||
        !ids.has(marker.actorId) ||
        !marker.id ||
        !marker.provenance ||
        markerIds.has(marker.id) ||
        ["foot-contact-on", "foot-contact-off", "pivot-established", "pivot-lift"].includes(
          marker.kind,
        ) !==
          (marker.foot !== undefined) ||
        (marker.status !== undefined &&
          marker.status !== "planned" &&
          marker.status !== "realized") ||
        (marker.foot !== undefined && !["left", "right", "unknown"].includes(marker.foot))
      )
        throw new Error("Invalid diagnostic marker");
      markerIds.add(marker.id);
    }
    this.actors = freeze(structuredClone(actors));
    this.frames = freeze(structuredClone(frames));
    this.markers = freeze(structuredClone([...markers]).sort((a, b) => a.t - b.t));
    this.frameCount = frames.length;
  }

  sample(tSeconds: number): ProviderFrame {
    if (Number.isNaN(tSeconds)) throw new Error("Invalid seek time");
    const t = Math.max(0, Math.min(this.durationSeconds, tSeconds));
    let lo = 0;
    let hi = this.frames.length - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (this.frames[mid]!.t < t) lo = mid + 1;
      else hi = mid;
    }
    const b = this.frames[lo]!;
    if (b.t === t) return freeze({ ...b, sampleIndex: lo, interpolated: false });
    const a = this.frames[lo - 1]!;
    const u = (t - a.t) / (b.t - a.t);
    return freeze({
      t,
      players: Object.fromEntries(
        this.actors.map(({ id }) => [id, mixPlayer(a.players[id]!, b.players[id]!, u)]),
      ),
      ball: {
        position:
          a.ball.position === null || b.ball.position === null
            ? null
            : mixVec(a.ball.position, b.ball.position, u),
        owner: mixOwner(a.ball.owner, b.ball.owner),
      },
      sampleIndex: lo - 1,
      interpolated: true,
    });
  }
}

const planted: FootContact = { state: "planted", source: "annotated" };
const airborne: FootContact = { state: "airborne", source: "annotated" };
const unknown: FootContact = { state: "unknown", source: "unknown" };

// Fictional display coordinates in meters; not a validated motion or athlete profile.
function pose(
  x: number,
  z: number,
  facing: 1 | -1,
  lift: number,
  reach: number,
  feet: ProviderPlayerFrame["feet"],
  heading: number | null,
): ProviderPlayerFrame {
  const point = (a: number, b: number, c: number): Vec3 => [x + a * facing, b, z + c * facing];
  return {
    groundAnchor: [x, 0, z],
    heading,
    feet,
    joints: {
      pelvis: point(0, 0.88, 0),
      chest: point(0, 1.27, -0.08),
      head: point(0, 1.62, -0.05),
      leftShoulder: point(-0.22, 1.27, -0.08),
      rightShoulder: point(0.22, 1.27, -0.08),
      leftElbow: point(-0.32, 1.04, -0.21),
      rightElbow: point(0.32, 1.04, -0.21),
      leftWrist: point(-0.13, 1.12 + reach, -0.4),
      rightWrist: point(0.13, 1.12 + reach, -0.4),
      leftHip: point(-0.15, 0.88, 0),
      rightHip: point(0.15, 0.88, 0),
      leftKnee: point(-0.22, 0.48, -0.15),
      rightKnee: point(0.24, 0.48 + lift / 2, -0.2),
      leftAnkle: point(-0.24, 0.07, 0),
      rightAnkle: point(0.28, 0.07 + lift, -0.12 - lift),
      leftToe: point(-0.24, 0.02, -0.18),
      rightToe: point(0.28, 0.02 + lift, -0.3 - lift),
    },
  };
}

export const createSyntheticPair = (): PairPlaybackProvider => {
  const actors: readonly ActorDescriptor[] = [
    { id: "pair-a", displayRole: "ball_handler", label: "A / holder" },
    { id: "pair-b", displayRole: "on_ball_defender", label: "B / guard" },
  ];
  const held: BallOwner = { kind: "actor", actorId: "pair-a", source: "annotated" };
  const frames: readonly Keyframe[] = [0, 0.25, 0.5, 0.75, 1].map((t, i) => ({
    t,
    players: {
      "pair-a": pose(
        0,
        6.75,
        1,
        i === 1 ? 0.15 : 0,
        i >= 3 ? 0.35 : 0,
        { left: planted, right: i === 1 ? airborne : planted },
        0,
      ),
      "pair-b": pose(
        0.55,
        5.1,
        -1,
        i === 2 ? 0.12 : 0,
        0,
        { left: planted, right: i === 2 ? airborne : i === 3 ? unknown : planted },
        i === 3 ? null : Math.PI,
      ),
    },
    ball: {
      position: [0, i >= 3 ? 1.47 : 1.12, i === 4 ? 6.15 : 6.35],
      owner: i === 4 ? { kind: "none", source: "annotated" } : i === 3 ? { kind: "unknown" } : held,
    },
  }));
  const provenance = "synthetic fixture annotation";
  return new PairPlaybackProvider(actors, frames, [
    { id: "a-start", t: 0, actorId: "pair-a", kind: "action-start", provenance },
    {
      id: "a-off",
      t: 0.125,
      actorId: "pair-a",
      kind: "foot-contact-off",
      foot: "right",
      provenance,
    },
    { id: "b-start", t: 0.375, actorId: "pair-b", kind: "action-start", provenance },
    { id: "a-on", t: 0.5, actorId: "pair-a", kind: "foot-contact-on", foot: "right", provenance },
    {
      id: "b-off",
      t: 0.375,
      actorId: "pair-b",
      kind: "foot-contact-off",
      foot: "right",
      provenance,
    },
    { id: "a-release", t: 1, actorId: "pair-a", kind: "shot-release", provenance },
  ]);
};
