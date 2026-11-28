import { z } from "zod";
import * as E from "./enums.ts";

const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}[a-z0-9]+(-[a-z0-9]+)*$`));
export const StateId = id("w-");
export const MoveId = id("[od]-");
export const PoseSequenceId = id("ps-");
export const PrincipleId = id("p-");
export const ScenarioId = id("sc-");
export const ClaimId = id("rc-");
export const OutcomeKey = z.string().regex(/^[a-z0-9]+(_[a-z0-9]+)*$/);
export const PlayerId = z.string().regex(/^[a-z][a-z0-9_]*$/);
export const TeamId = z.string().regex(/^[a-z][a-z0-9_]*$/);

// Free text is display and explanation only, never a condition.
const Label = z.string().min(1).max(32);
const Line = z.string().min(1).max(120);
const Text = z.string().min(1).max(600);

// Per-role fields. Every field is required in a state (DECISIONS L-6: no defaults).
export const BALL_HANDLER_FIELDS = {
  spot: E.Spot,
  facing: E.Facing,
  stance: E.Stance,
  strong_hand_shown: E.YesNo,
  weight: E.WeightShift,
  shoulders_hips: E.Turn,
  momentum: E.Momentum,
  eyes_on_rim: E.YesNo,
};
export const ON_BALL_DEFENDER_FIELDS = {
  spot: E.Spot,
  facing: E.Facing,
  stance: E.Stance,
  distance: E.Distance,
  position: E.Position,
  shade: E.Shade,
  weight: E.Weight,
  hands: E.Hands,
  momentum: E.Momentum,
  hips: E.Hips,
};
export const OFF_BALL_FIELDS = { spot: E.Spot, facing: E.Facing, stance: E.Stance };
export const BALL_FIELDS = { status: E.BallStatus, hand: E.BallHand, position: E.BallPosition };

export const PlayerState = z.discriminatedUnion("role", [
  z.strictObject({ role: z.literal("ball_handler"), ...BALL_HANDLER_FIELDS }),
  z.strictObject({ role: z.literal("on_ball_defender"), ...ON_BALL_DEFENDER_FIELDS }),
  z.strictObject({ role: z.literal("off_ball"), ...OFF_BALL_FIELDS }),
]);
export type PlayerState = z.infer<typeof PlayerState>;

export const Ball = z.strictObject({ holder: PlayerId, ...BALL_FIELDS });
export type Ball = z.infer<typeof Ball>;

// A condition value is one enum value or a list of them; normalized to a list.
const anyOf = <T extends z.ZodEnum>(t: T) =>
  z.union([t, z.array(t).min(1)]).transform((v): z.infer<T>[] => (Array.isArray(v) ? v : [v]));

function conditionOf<S extends Record<string, z.ZodEnum>>(fields: S) {
  const shape = Object.fromEntries(
    Object.entries(fields).map(([k, f]) => [k, anyOf(f).optional()]),
  ) as { [K in keyof S]: z.ZodOptional<ReturnType<typeof anyOf<S[K]>>> };
  return z.strictObject(shape);
}

// Reads are keyed by the role being read, never "attacker" or "defender".
export const Reads = z.strictObject({
  ball_handler: conditionOf(BALL_HANDLER_FIELDS).optional(),
  on_ball_defender: conditionOf(ON_BALL_DEFENDER_FIELDS).optional(),
  off_ball: conditionOf(OFF_BALL_FIELDS).optional(),
  ball: conditionOf(BALL_FIELDS).optional(),
});
export type Reads = z.infer<typeof Reads>;

// Engine and UI input, never authored in knowledge. strong_hand is for the render mirror only.
export const Matchup = z.strictObject({
  quickness: E.Edge,
  size_length: E.Edge,
  strength: E.Edge,
  strong_hand_handle: E.Edge,
  weak_hand_handle: E.Edge,
  shooting_threat: E.ShootingThreat,
  scouted_strong_hand: E.Known,
  strong_hand: z.record(PlayerId, E.Hand),
});
export type Matchup = z.infer<typeof Matchup>;

export const MatchupCondition = z.strictObject({
  quickness: anyOf(E.Edge).optional(),
  size_length: anyOf(E.Edge).optional(),
  strength: anyOf(E.Edge).optional(),
  strong_hand_handle: anyOf(E.Edge).optional(),
  weak_hand_handle: anyOf(E.Edge).optional(),
  // Handle on the hand the ball is in, resolved from the state (schema v2, DECISIONS F-11).
  ball_hand_handle: anyOf(E.Edge).optional(),
  shooting_threat: anyOf(E.ShootingThreat).optional(),
  scouted_strong_hand: anyOf(E.Known).optional(),
});
export type MatchupCondition = z.infer<typeof MatchupCondition>;

export const Shift = z.strictObject({
  when: MatchupCondition.refine((w) => Object.keys(w).length > 0, "a shift needs a condition"),
  step: z.union([z.literal(1), z.literal(-1)]),
  claims: z.array(ClaimId).default([]),
});
// base_claims empty means the tier is an estimate (DECISIONS L-10).
export const Likelihood = z.strictObject({
  base: E.Tier,
  base_claims: z.array(ClaimId).default([]),
  shifts: z.array(Shift).default([]),
});
export type Likelihood = z.infer<typeof Likelihood>;

export const Outcome = z
  .strictObject({
    key: OutcomeKey,
    label: Label,
    next_state: StateId.optional(),
    terminal: E.Terminal.optional(),
    reset: E.Reset.optional(),
    likelihood: Likelihood.optional(),
    poses: PoseSequenceId.optional(),
  })
  .refine(
    (o) => [o.next_state, o.terminal, o.reset].filter((v) => v !== undefined).length === 1,
    "an outcome needs exactly one of next_state, terminal or reset",
  );
export type Outcome = z.infer<typeof Outcome>;

export const Verification = z.strictObject({
  status: z.enum(["proposed", "sourced"]),
  claims: z.array(ClaimId).default([]),
  reviewer: z.enum(["yao"]).nullable().default(null),
});

export const State = z.strictObject({
  id: StateId,
  type: z.literal("state"),
  label: Label,
  description: Text,
  decider: z.enum(E.DECIDER_ROLES),
  window: E.WindowKind,
  players: z.record(PlayerId, PlayerState),
  ball: Ball,
  level: E.Level,
});
export type State = z.infer<typeof State>;

export const Move = z.strictObject({
  id: MoveId,
  type: z.literal("move"),
  side: z.enum(E.DECIDER_ROLES),
  name: Label,
  why: Line,
  explanation: Text,
  branch: E.Branch.optional(),
  legality: E.Legality.default("legal"),
  from_states: z.array(StateId).min(1),
  counters: z.array(MoveId).default([]),
  reads: Reads.default({}),
  matchup: MatchupCondition.default({}),
  mechanisms: z.array(E.Mechanism).min(1),
  outcomes: z.array(Outcome).min(1),
  poses: PoseSequenceId,
  level: E.Level,
  verification: Verification,
});
export type Move = z.infer<typeof Move>;

export const Principle = z.strictObject({
  id: PrincipleId,
  type: z.literal("principle"),
  side: z.enum(E.DECIDER_ROLES),
  rule: Line,
  why: Text,
  followed_by: z.array(MoveId).min(1),
  broken_by: z.array(MoveId).default([]),
  exploited_by: z.array(MoveId).min(1),
  level: E.Level,
  verification: Verification,
});
export type Principle = z.infer<typeof Principle>;

const PoseKey = z.strictObject({
  beat: z.int().min(0).max(64),
  pose: E.PoseId,
  ease: E.Ease.default("inout"),
});
const Track = z.strictObject({
  keys: z.array(PoseKey).min(1),
  travel: z
    .strictObject({
      from_beat: z.int().min(0),
      to_beat: z.int().min(1),
      path: E.RootPath.default("direct"),
    })
    .optional(),
});
// Beats and pose ids only. Numbers live in poses/ (DECISIONS L-8).
export const PoseSequence = z.strictObject({
  id: PoseSequenceId,
  type: z.literal("pose_sequence"),
  description: Line,
  part: z.enum(["attempt", "resolution"]),
  beats: z.int().min(1).max(64),
  tracks: z.strictObject({
    ball_handler: Track,
    on_ball_defender: Track,
    off_ball: Track.optional(),
  }),
  ball: z.array(z.strictObject({ beat: z.int().min(0), at: E.BallAt })).min(1),
});
export type PoseSequence = z.infer<typeof PoseSequence>;

export const Scenario = z
  .strictObject({
    id: ScenarioId,
    type: z.literal("scenario"),
    label: Label,
    description: Text,
    ruleset: z.literal("nba"),
    start_state: StateId,
    possession: TeamId,
    players: z.array(z.strictObject({ id: PlayerId, role: E.Role, team: TeamId })).min(2),
  })
  .refine(
    (s) => new Set(s.players.map((p) => p.role)).size === s.players.length,
    "roles must be unique",
  )
  .refine(
    (s) => new Set(s.players.map((p) => p.id)).size === s.players.length,
    "player ids must be unique",
  )
  .refine(
    (s) => s.players.some((p) => p.role === "ball_handler" && p.team === s.possession),
    "the ball handler must be on the team in possession",
  );
export type Scenario = z.infer<typeof Scenario>;

export const KnowledgeRecord = z.discriminatedUnion("type", [
  State,
  Move,
  Principle,
  PoseSequence,
  Scenario,
]);
export type KnowledgeRecord = z.infer<typeof KnowledgeRecord>;
export const RECORD_FOLDERS = {
  state: "states",
  move: "moves",
  principle: "principles",
  pose_sequence: "pose-sequences",
  scenario: "scenarios",
} as const;

export const Manifest = z.strictObject({ schema_version: z.literal(E.SCHEMA_VERSION) });
