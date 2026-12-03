import { z } from "zod";

// vNext shared contract (CONTRACT-01). Additive: the knowledge schema and SCHEMA_VERSION are untouched.
// Units: meters, seconds, radians. Frame: y up, court-local x/z as in render/frame.ts.
export const VNEXT_CONTRACT_VERSION = "0.1.0";

export const Vec3 = z
  .tuple([z.number().finite(), z.number().finite(), z.number().finite()])
  .readonly();
export type Vec3 = z.infer<typeof Vec3>;

// Same 17 names as render/frame.ts JointName; tools/vnext/contract.test.ts asserts the match.
export const JOINT_NAMES = [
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
] as const;
export const JointName = z.enum(JOINT_NAMES);
export type JointName = z.infer<typeof JointName>;
export const Joints = z.strictObject(
  Object.fromEntries(JOINT_NAMES.map((name) => [name, Vec3])) as Record<JointName, typeof Vec3>,
);
export type Joints = z.infer<typeof Joints>;

export const ActorId = z.string().regex(/^[a-z][a-z0-9-]*$/);
export type ActorId = z.infer<typeof ActorId>;
export const TechniqueId = z.string().regex(/^t-[a-z0-9-]+$/);
export type TechniqueId = z.infer<typeof TechniqueId>;
export const ClipId = z.string().regex(/^clip-[a-z0-9-]+$/);
export const ProfileId = z.string().regex(/^profile-[a-z0-9-]+$/);

// Every number that describes a person says where it came from. Unknown is not zero.
const Provenance = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("measured"),
    protocol: z.string().min(1),
    evidenceRef: z.string().min(1),
    uncertainty: z.number().nonnegative().optional(),
  }),
  z.strictObject({
    kind: z.literal("fitted"),
    inputRefs: z.array(z.string().min(1)).min(1),
    method: z.string().min(1),
    residual: z.number().nonnegative().optional(),
  }),
  z.strictObject({ kind: z.literal("illustrative"), assumptionId: z.string().min(1) }),
]);
export const Unknown = z.strictObject({ unknown: z.string().min(1) });
// Each dimensioned field fixes its SI unit; values in other units are converted before they enter.
const measuredIn = <U extends string>(units: U) =>
  z.union([
    z.strictObject({ value: z.number().finite(), units: z.literal(units), provenance: Provenance }),
    Unknown,
  ]);
export const Length = measuredIn("m");
export const Mass = measuredIn("kg");
export const Acceleration = measuredIn("m/s^2");
export const Speed = measuredIn("m/s");
export type Measured = z.infer<typeof Length>;
const QualitativeSkill = z.union([
  z.strictObject({ level: z.enum(["weak", "average", "strong"]), provenance: Provenance }),
  Unknown,
]);

// W1. Stable capacity only; dynamic state (contacts, load, fatigue) belongs to W4.
export const SegmentGeometry = z.strictObject({
  stature: Length,
  pelvisHeight: Length,
  torso: Length,
  neckHead: Length,
  shoulderWidth: Length,
  hipWidth: Length,
  upperArm: z.strictObject({ left: Length, right: Length }),
  forearm: z.strictObject({ left: Length, right: Length }),
  thigh: z.strictObject({ left: Length, right: Length }),
  shank: z.strictObject({ left: Length, right: Length }),
  foot: z.strictObject({ left: Length, right: Length }),
  wingspan: Length,
  standingReach: Length,
  mass: Mass,
});
export const Direction = z.enum(["forward", "backward", "left", "right"]);
export const DirectionalCapacity = z.strictObject({
  launchAccel: Acceleration,
  brakeDecel: Acceleration,
  speedCap: Speed,
});
export const CharacterProfile = z.strictObject({
  contractVersion: z.literal(VNEXT_CONTRACT_VERSION),
  id: ProfileId,
  revision: z.number().int().positive(),
  label: z.string().min(1),
  fictional: z.boolean(),
  geometry: SegmentGeometry,
  stance: z.record(Direction, DirectionalCapacity),
  jump: z.strictObject({ quickTakeoffSpeed: Speed, preparedTakeoffSpeed: Speed }),
  handling: z.strictObject({ left: QualitativeSkill, right: QualitativeSkill }),
  preferredHand: z.enum(["left", "right", "unknown"]),
  notes: z.string().optional(),
});
export type CharacterProfile = z.infer<typeof CharacterProfile>;

// Per-foot contact. Unknown stays unknown; an empty list never means airborne.
export const ContactLabel = z.enum(["planted", "airborne", "unknown"]);
export const ContactSource = z.enum(["source-label", "annotated", "inferred", "unknown"]);
export const FootContact = z.strictObject({ state: ContactLabel, source: ContactSource });
export const BallOwner = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("unknown") }),
  z.strictObject({ kind: z.literal("none"), source: ContactSource }),
  z.strictObject({ kind: z.literal("actor"), actorId: ActorId, source: ContactSource }),
]);

// W2 normalized clip. Raw stays immutable and private; this is the shared shape.
export const RightsStatus = z.enum(["synthetic", "private-eval", "cleared-public"]);
export const ClipFrame = z.strictObject({
  t: z.number().nonnegative(),
  sourceRoot: Vec3,
  joints: Joints,
  ball: Vec3.nullable(),
  sourceHandBallContact: z.number().nullable(),
  feet: z.strictObject({ left: FootContact, right: FootContact }),
  ballOwner: BallOwner,
});
export const MotionClip = z
  .strictObject({
    contractVersion: z.literal(VNEXT_CONTRACT_VERSION),
    id: ClipId,
    label: z.string().min(1),
    kind: z.enum(["human-reference", "synthetic"]),
    source: z.strictObject({
      repo: z.string().optional(),
      commit: z.string().optional(),
      path: z.string().optional(),
      blobSha1: z.string().optional(),
      rigPath: z.string().optional(),
      rigBlobSha1: z.string().optional(),
      declaredFps: z.number().positive().nullable(),
    }),
    rights: z.strictObject({ status: RightsStatus, license: z.string().min(1), notes: z.string() }),
    actors: z.array(ActorId).length(1),
    transforms: z.array(z.string().min(1)),
    frames: z.array(ClipFrame).min(2),
  })
  .superRefine((clip, ctx) => {
    for (const [i, frame] of clip.frames.entries()) {
      if (i > 0 && frame.t <= clip.frames[i - 1]!.t)
        ctx.addIssue({ code: "custom", path: ["frames", i, "t"], message: "times must increase" });
      if (frame.ballOwner.kind === "actor" && !clip.actors.includes(frame.ballOwner.actorId))
        ctx.addIssue({
          code: "custom",
          path: ["frames", i, "ballOwner", "actorId"],
          message: "ball owner must be one of the clip's actors",
        });
    }
  });
export type MotionClip = z.infer<typeof MotionClip>;

// W4. One world writer; these are the event kinds rules may read.
export const EventKind = z.enum([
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
]);
const SIDED_EVENTS: ReadonlySet<string> = new Set([
  "foot-contact-on",
  "foot-contact-off",
  "pivot-established",
  "pivot-lift",
]);
// Foot events must name a side; "unknown" keeps an unknown side apart from a known one.
export const WorldEvent = z
  .strictObject({
    id: z.string().min(1),
    t: z.number().nonnegative(),
    actorId: ActorId,
    kind: EventKind,
    foot: z.enum(["left", "right", "unknown"]).optional(),
    status: z.enum(["planned", "realized"]),
    provenance: z.string().min(1),
  })
  .superRefine((event, ctx) => {
    if (SIDED_EVENTS.has(event.kind) !== (event.foot !== undefined))
      ctx.addIssue({
        code: "custom",
        path: ["foot"],
        message: SIDED_EVENTS.has(event.kind)
          ? "foot events need a foot (left, right or unknown)"
          : "only foot events carry a foot",
      });
  });
export type WorldEvent = z.infer<typeof WorldEvent>;
export const BallPhase = z.enum(["held", "dribble-control", "free", "unknown"]);
// Whether the handler has used his dribble since the catch; legality of a new dribble reads it.
export const DribbleStatus = z.enum(["unused", "used", "unknown"]);

// Five separate judgments; none implies another.
export const InteractionAssessment = z.strictObject({
  feasibility: z.enum(["feasible", "infeasible", "uncertain"]),
  legality: z.enum(["legal", "violation", "uncertain", "not-applicable"]),
  suitability: z.enum(["suited", "unsuited", "conditional", "unknown"]),
  execution: z.enum(["clean", "degraded", "failed", "unknown"]),
  outcome: z.strictObject({ label: z.string().min(1), basis: z.enum(["authored", "realized"]) }),
  reasons: z.array(z.string()),
});
export type InteractionAssessment = z.infer<typeof InteractionAssessment>;

// W6 read-only playback seam. Seconds throughout; legacy ms converts once in the legacy adapter.
// Role ids from schema/enums.ts; display code never names sides (lint rule).
export type DisplayRole = "ball_handler" | "on_ball_defender" | "subject";
export interface ActorDescriptor {
  readonly id: ActorId;
  readonly displayRole: DisplayRole;
  readonly label: string;
}
export interface ProviderPlayerFrame {
  readonly joints: Joints;
  readonly groundAnchor: Vec3;
  readonly heading: number | null;
  readonly feet: {
    readonly left: z.infer<typeof FootContact>;
    readonly right: z.infer<typeof FootContact>;
  };
}
export interface ProviderFrame {
  readonly t: number;
  readonly players: Readonly<Record<ActorId, ProviderPlayerFrame>>;
  readonly ball: { readonly position: Vec3 | null; readonly owner: z.infer<typeof BallOwner> };
  readonly interpolated: boolean;
}
export interface PlaybackProvider {
  readonly id: string;
  readonly contractVersion: typeof VNEXT_CONTRACT_VERSION;
  readonly status: "legacy" | "ingestion-fixture" | "synthetic" | "world-replay";
  readonly durationSeconds: number;
  readonly actors: readonly ActorDescriptor[];
  sample(tSeconds: number): ProviderFrame;
}
