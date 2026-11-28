# Basketball Counter Engine v0: implementation plan (Claude Code, duel round 1)

As of 2026-11-27. Source of truth: `basketball-counter-engine-v0-build-brief.md` (v8) plus `docs/review/Brief_review.md`.
Plan only. Nothing here is built yet. Zod text in section 2 is the proposed schema, not repo code.

**Input note.** `IDEAS.md` is not in the repo yet (kickoff step 2 has not run). I planned from the Y1–Y25 table in the brief, which is the same list. Kickoff step 2 (push, `IDEAS.md`, `CODEOWNERS`, branch protection) should land before any agent opens a PR.

**How to read this.** Y ideas are built as stated. Wherever I change a Claude-tagged or untagged part of the brief, the line says **Change** and why. Concerns that touch Y ideas or Yao's v8 calls go to "Questions for Yao" at the end, and the plan builds the stated version anyway.

## Summary of positions

1. **Validator 3 contradicts the golden branch.** "Next decider must be the other side" breaks on swipe-miss, chest-to-chest-beaten and reach, which all go D then D (turn and run). Fix: a `recovery` window kind, checked so it can't be abused.
2. **The force-weak flip table makes branch A unreachable.** Read literally, crowd-and-force-weak is offered only when weak-hand handle is `defender_edge`, while "drive weak hand" needs `even` or better. Those two sets never overlap, and with all traits even the golden opener never shows. Fix the content (section 8) and add a check that the default matchup reaches every branch opener.
3. **Spots must be strong/weak-relative, not left/right**, or every branch has to be written twice for left-handed attackers. Knowledge says `wing_weak`, and the renderer mirrors the whole scene for a lefty. The on-ball pair may share a named spot, and the defender is offset by his `distance` and `shade` reads.
4. **One pure function of time drives everything.** `frame(t)` gives the rig, ball and cameras from the timeline, with no stateful tweens. That makes rewind exact, screenshots deterministic and the crawler reliable. The renderer is plain Three.js: no React Three Fiber and no UI framework, because each brings its own scheduler and the brief wants one clock.
5. **Split `engine/rules.ts` out as step 3a**, so it runs alongside branch A authoring. Then coverage (Y2, Y17) is visible while the content is written, not only after. The pass/fail timing Yao picked stays the same.
6. **Animation volume is the biggest risk.** Mitigations: an effector + two-bone IK rig, a mirrored pose vocabulary of about 30 poses, and an auto "settle" resolution for outcomes with no distinctive motion.

---

## 1. Repo layout and the exact stack with versions

### Stack

Versions are pinned exactly. Each was published at least two weeks before 2026-11-27 (checked against the npm registry today). Each line justifies the dependency.

| Package | Version | Kind | Why it's here |
| --- | --- | --- | --- |
| Node.js | 24 LTS (`.nvmrc` = `24`; `engines: ">=22.18"`) | runtime | Runs the `tools/` TypeScript directly through built-in type stripping, so no `tsx` dependency. Local 22.23 also works |
| `typescript` | 6.0.3 | dev | Strict types. **Not 7.x**: `typescript-eslint` 8.72 supports TS `<6.1.0` only |
| `vite` | 8.3.8 | dev | Dev server and static build (named in the brief) |
| `three` | 0.187.0 | runtime | The 3D renderer (named in the brief). `OrbitControls` comes from `three/examples/jsm`, no extra package |
| `@types/three` | 0.187.0 | dev | Types matching three 0.187 |
| `zod` | 4.6.7 | dev | Schema plus inferred types (named in the brief). The app gets pre-validated JSON, so Zod never ships in the bundle |
| `yaml` | 2.9.1 | dev | YAML parsing with source ranges, so validator errors carry `file:line` |
| `vitest` | 5.1.0 | dev | Unit, invariant and validator-fixture tests (named in the brief) |
| `@playwright/test` | 1.65.0 | dev | The graph crawler and screenshot evidence (named in the brief). Chromium only |
| `eslint` | 10.14.0 | dev | Banned-pattern enforcement (named in the brief) |
| `typescript-eslint` | 8.72.2 | dev | Type-aware lint for TypeScript |
| `prettier` | 3.10.0 | dev | One formatter, so agents don't copy each other's style drift (the "agents copy the codebase" principle) |
| `@types/node` | 24.19.2 | dev | Types for the `tools/` scripts |
| `@fontsource/barlow-condensed` | 5.3.0 | runtime | Self-hosted, OFL-licensed condensed sans for the aesthetics block. No font fetch from the network. It's a 2D UI font, not a 3D asset |

**Deliberately not added:**

- React, Preact, React Three Fiber: they bring their own render loops and effects, which conflicts with the one-clock rule. The UI is about 6 panels, so vanilla TS is enough.
- `fast-check`: the matchup space is finite (3⁶ × 2 = 1,458 eligibility-relevant combos), so the tests enumerate all of it instead of sampling.
- `eslint-plugin-boundaries`: built-in `no-restricted-imports` per folder covers it.
- A Vite YAML plugin: knowledge is compiled to JSON by the validator.
- `tsx`: Node strips types natively.
- `lil-gui` and `stats.js`: not needed.
- A postprocessing library: `three/examples` has bloom if we ever want it, and it's the first thing cut.

**TypeScript config.** `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly` (no TS `enum` or `namespace`, so Node can run tools directly), `allowImportingTsExtensions` with `noEmit`. Vite does the bundling.

### Layout

```
/
├── AGENTS.md                 # short; points to where the rules live (step 1a)
├── IDEAS.md                  # Y list, Yao-owned via CODEOWNERS (kickoff 2)
├── DECISIONS.md              # Yao's calls, one line of why each (kickoff 4)
├── TASKS.md                  # cross-folder requests between agents
├── .github/CODEOWNERS, .github/workflows/check.yml
├── docs/
│   ├── knowledge-spec.md     # split from the brief (1a)
│   ├── build-plan.md         # split from the brief (1a)
│   ├── playbook.md           # GENERATED from knowledge, committed, CI checks it's fresh
│   ├── corrections.md        # step 6 log
│   ├── plans/  review/
├── research/                 # Claude Code; step R
│   ├── claims.yaml
│   ├── on-ball-defense.md  check-ball-offense.md  rules-nba.md
│   └── .transcripts/         # gitignored: yt-dlp captions Yao pulls; never committed
├── knowledge/                # Claude Code; one record per file, filename = id
│   ├── manifest.yaml         # { schema_version: 1 }
│   ├── scenarios/  states/  moves/  principles/  pose-sequences/
│   └── tendencies/           # stretch only
├── schema/                   # Claude Code; Zod only, no logic beyond matching
│   ├── enums.ts  records.ts  claims.ts  match.ts  index.ts
│   └── knowledge.schema.json # GENERATED via z.toJSONSchema, for YAML editor autocompletion
├── engine/                   # Codex
│   ├── rules.ts              # offered moves + tier resolution (pure; imported by validators, engine, UI)
│   ├── likelihood.ts         # tier → illustrative weight config
│   ├── rng.ts                # seeded mulberry32; the only randomness allowed
│   ├── load.ts  step.ts  timeline.ts  crawl-plan.ts  autoplay.ts (stretch)  index.ts
├── poses/                    # Cursor; numeric pose data, TS
│   ├── vocabulary.ts  rest-poses.ts  index.ts
├── render/                   # Cursor; reads timelines only
│   ├── clock.ts              # the only rAF / time source
│   ├── frame.ts              # frame(t): pure sample of timeline → rig, ball, camera inputs
│   ├── spot-map.ts           # Spot → court coords, defender offsets, mirror
│   ├── rig/ (dims.ts, ik.ts, solve.ts)
│   ├── scene/ (court.ts, hoop.ts, lamp.ts, backdrop.ts, players.ts, ball.ts)
│   ├── cameras.ts  index.ts
├── ui/                       # Cursor (UI), Codex (wiring in step 5)
│   ├── main.ts  store.ts  url.ts  debug-hook.ts (test mode only)
│   ├── panels/ (moves.ts, breadcrumb.ts, reads.ts, matchup.ts, controls.ts)
│   └── styles.css
├── tools/                    # Claude Code
│   ├── validate/ (cli.ts, load.ts, findings.ts, registry.ts, validators/V01-schema.ts … , coverage/ , fixtures.test.ts)
│   ├── build-kb.ts           # validated knowledge → generated/kb.json
│   ├── playbook.ts           # knowledge → docs/playbook.md (+ mermaid per branch)
│   └── eslint/local-rules.js # max-comment-length rule (no plugin dependency)
├── tests/                    # Codex
│   ├── engine/  render/  e2e/crawler.spec.ts  e2e/rewind.spec.ts  e2e/trait-flips.spec.ts
│   └── fixtures/ good/{minimal,three-player}/  bad/V01-…/ … (bad/ owned by Claude Code)
├── generated/                # gitignored: kb.json
├── evidence/                 # gitignored locally; CI uploads it as an artifact
└── index.html  vite.config.ts  vitest.config.ts  playwright.config.ts  eslint.config.js  tsconfig.json  package.json
```

**Change (layout):** one YAML record per file in a folder per type, with filename = id. It gives small diffs, makes ownership obvious, and lets the validator check that the filename matches the id.

**Data flow.** `knowledge/*.yaml` → `tools/validate` (parse + all validators) → `generated/kb.json` → `engine/load.ts` (typed, no re-parse) → `engine/step.ts` → `Timeline` → `render/frame.ts`. The UI calls the engine and hands timelines to the renderer. Only `tools/` and `tests/` ever read YAML.

**Scripts.**

```
npm run typecheck   tsc -b
npm run lint        eslint .
npm run validate    node tools/validate/cli.ts      # writes evidence/validate.json + evidence/coverage.md, builds generated/kb.json
npm run playbook    node tools/playbook.ts           # CI fails if docs/playbook.md differs
npm run test        vitest run
npm run e2e         playwright test                  # crawler, rewind, trait flips (from step 5)
npm run check       all of the above, in order       # the merge gate
npm run check:fast  typecheck + lint + validate + test  # inner loop
```

---

## 2. The final Zod schema

Principle: **Zod checks shape. Validators check meaning.** Cross-record and cross-field rules (tier present when there are 2+ outcomes, counters match the graph, and so on) live in validators. Then each bad fixture fails on its own validator id, not a generic parse error. The one helper below that holds semantics, `schema/match.ts`, defines what a condition means. Validator 10 needs it in step 1a, and `engine/rules.ts` imports it later, so the two can never disagree.

### `schema/enums.ts`

```ts
import { z } from "zod";

export const SCHEMA_VERSION = 1;

// Roles, not sides. off_ball exists only for the 3-player fixture in v0.
export const Role = z.enum(["ball_handler", "on_ball_defender", "off_ball"]);

// Matchup (Y13: 7 traits; handle split per hand, Yao v8)
export const Edge = z.enum(["attacker_edge", "even", "defender_edge"]);
export const ComparedTrait = z.enum([
  "quickness", "size_length", "strength", "strong_hand_handle", "weak_hand_handle",
]);
export const ShootingThreat = z.enum(["none", "streaky", "reliable"]); // ball handler only
export const Hand = z.enum(["left", "right"]);
export const Known = z.enum(["known", "unknown"]);

// Likelihood tiers, ordinal: array index is the rank (rare = 0 … likely = 3)
export const Tier = z.enum(["rare", "unlikely", "even", "likely"]);

// Terminals, closed. Value is for the team in possession; the defense's is the inverse.
export const Terminal = z.enum([
  "finish_open", "shot_open", "defensive_foul",
  "finish_contested", "shot_contested",
  "stop", "steal", "turnover", "offensive_foul",
  "not_modeled", // honest exit: "not modeled yet" (Y19); no value, counted in reports
]);
export const TERMINAL_VALUE = {
  finish_open: "good", shot_open: "good", defensive_foul: "good",
  finish_contested: "neutral", shot_contested: "neutral",
  stop: "bad", steal: "bad", turnover: "bad", offensive_foul: "bad",
  not_modeled: null,
} as const satisfies Record<z.infer<typeof Terminal>, "good" | "neutral" | "bad" | null>;

// Court placement (Yao v8: coarse named spots). Strong/weak are relative to the
// ball handler's strong hand; the renderer mirrors for a left-handed attacker.
export const Spot = z.enum([
  "top_deep", "top", "slot_strong", "slot_weak",
  "wing_strong", "wing_weak", "corner_strong", "corner_weak",
  "elbow_strong", "elbow_weak", "nail",
  "short_corner_strong", "short_corner_weak",
  "block_strong", "block_weak", "paint", "rim",
]);
export const Facing = z.enum(["basket", "ball_handler", "sideline_strong", "sideline_weak", "away"]);
export const Stance = z.enum(["high", "mid", "low", "running", "airborne"]);

// What the defender can read on the ball handler
export const BallStatus = z.enum(["triple_threat", "live_dribble", "gathering", "picked_up"]);
export const BallHand = z.enum(["strong", "weak", "both"]);
export const BallPosition = z.enum(["high", "low", "protected", "exposed"]);
export const WeightShift = z.enum(["back", "centered", "forward"]);
export const Turn = z.enum(["square", "turned_strong", "turned_weak"]);
export const Momentum = z.enum(["none", "toward_basket", "away_from_basket", "strong_side", "weak_side"]);
export const YesNo = z.enum(["yes", "no"]);

// What the ball handler can read on the defender
export const Distance = z.enum(["crowd", "arm", "cushion", "sag"]);
export const Position = z.enum(["in_front", "on_hip", "trailing", "overrun"]);
export const Shade = z.enum(["strong_side", "square", "weak_side"]);
export const Weight = z.enum(["heels", "balanced", "toes"]);
export const Hands = z.enum(["down", "quiet", "active", "reaching"]);
export const Hips = z.enum(["square", "open_strong", "open_weak", "turned"]);

export const Mechanism = z.enum([
  "displacement", "commitment", "deception", "speed", "leverage", "timing", "length", "space",
]);
export const Level = z.enum(["fundamental", "rec", "advanced"]);
export const Branch = z.enum(["crowd", "balanced", "sag"]);
export const WindowKind = z.enum(["decision", "recovery", "reset"]);

// Animation vocabulary (numbers live in poses/, never here)
export const Ease = z.enum(["linear", "in", "out", "inout", "hold"]);
export const RootPath = z.enum(["direct", "arc_strong", "arc_weak"]);
export const BallAt = z.enum([
  "held_both", "held_strong", "held_weak", "dribble_strong", "dribble_weak",
  "cross_to_strong", "cross_to_weak", "gather", "release", "flight_to_rim",
  "stripped", "loose",
]);
export const PoseId = z.enum([
  // ball handler (authored for strong = right; *_weak may be declared mirror_of in poses/)
  "bh_triple_threat", "bh_jab_strong", "bh_jab_weak", "bh_shot_fake", "bh_rocker_back",
  "bh_rip_through", "bh_first_step_strong", "bh_first_step_weak", "bh_dribble_drive",
  "bh_crossover", "bh_spin", "bh_retreat_dribble", "bh_chin_ball", "bh_gather",
  "bh_layup_takeoff", "bh_floater", "bh_jumper_rise", "bh_jumper_release", "bh_land", "bh_stumble",
  // on-ball defender
  "df_stance_arm", "df_stance_crowd_shade", "df_stance_sag", "df_slide_strong", "df_slide_weak",
  "df_absorb_bump", "df_hip_check", "df_reach", "df_swipe_same_side", "df_hand_up_contest",
  "df_closeout_chop", "df_bite_rise", "df_open_and_run", "df_sprint", "df_chase_contest",
  "df_vertical", "df_land", "df_hold_ball",
  // shared
  "any_idle",
]);
```

### `schema/records.ts`

```ts
import { z } from "zod";
import * as E from "./enums.ts";

// ids: prefix per record type
export const StateId = z.string().regex(/^w-[a-z0-9]+(-[a-z0-9]+)*$/);
export const MoveId = z.string().regex(/^[od]-[a-z0-9]+(-[a-z0-9]+)*$/);
export const PoseSequenceId = z.string().regex(/^ps-[a-z0-9]+(-[a-z0-9]+)*$/);
export const PrincipleId = z.string().regex(/^p-[a-z0-9]+(-[a-z0-9]+)*$/);
export const ScenarioId = z.string().regex(/^sc-[a-z0-9]+(-[a-z0-9]+)*$/);
export const ClaimId = z.string().regex(/^rc-[a-z0-9]+(-[a-z0-9]+)*$/);
export const OutcomeKey = z.string().regex(/^[a-z0-9]+(_[a-z0-9]+)*$/);
export const PlayerId = z.string().regex(/^[a-z][a-z0-9_]*$/);
export const TeamId = z.string().regex(/^[a-z][a-z0-9_]*$/);

// Free text: display and explanation only, never conditions
const Label = z.string().min(1).max(32);   // button, chip, breadcrumb text
const Line = z.string().min(1).max(120);   // one-line "why", rule, description
const Text = z.string().min(1).max(600);   // explanation

// "value" or "[values]", normalized to an array
const anyOf = <T extends z.ZodType>(t: T) =>
  z.union([t, z.array(t).min(1)]).transform((v) => (Array.isArray(v) ? v : [v]));

// Builds a condition schema from a state schema: same keys, each optional, value or list.
// Static type: Condition<T> = { [K in keyof T]?: T[K][] } (declared in match.ts).
function conditionOf(obj: z.ZodObject) {
  const shape: Record<string, z.ZodType> = {};
  for (const [k, field] of Object.entries(obj.shape)) {
    const base = field instanceof z.ZodDefault ? field.unwrap() : field;
    shape[k] = anyOf(base as z.ZodType).optional();
  }
  return z.strictObject(shape);
}

// ---------- per-player state: anchor + live reads (one source; stance is both) ----------
export const BallHandler = z.strictObject({
  spot: E.Spot, facing: E.Facing, stance: E.Stance,
  strong_hand_shown: E.YesNo.default("no"),     // revealed during play (branch C)
  weight: E.WeightShift.default("centered"),
  shoulders_hips: E.Turn.default("square"),
  momentum: E.Momentum.default("none"),
  eyes_on_rim: E.YesNo.default("no"),
});
export const OnBallDefender = z.strictObject({
  spot: E.Spot, facing: E.Facing, stance: E.Stance,
  distance: E.Distance,                          // required: also places him (section 4)
  position: E.Position.default("in_front"),
  shade: E.Shade.default("square"),
  weight: E.Weight.default("balanced"),
  hands: E.Hands.default("active"),
  momentum: E.Momentum.default("none"),
  hips: E.Hips.default("square"),
});
export const OffBall = z.strictObject({ spot: E.Spot, facing: E.Facing, stance: E.Stance });
export const Ball = z.strictObject({
  holder: E.Role,
  status: E.BallStatus,
  hand: E.BallHand.default("both"),
  position: E.BallPosition.default("low"),
});

export const Reads = z.strictObject({
  ball_handler: conditionOf(BallHandler).optional(),
  on_ball_defender: conditionOf(OnBallDefender).optional(),
  off_ball: conditionOf(OffBall).optional(),
  ball: conditionOf(Ball).optional(),
});

// ---------- matchup ----------
// Engine/UI input. Not authored in knowledge.
export const Matchup = z.strictObject({
  quickness: E.Edge, size_length: E.Edge, strength: E.Edge,
  strong_hand_handle: E.Edge, weak_hand_handle: E.Edge,
  shooting_threat: E.ShootingThreat,
  strong_hand: z.strictObject({ ball_handler: E.Hand, on_ball_defender: E.Hand }), // render mirror only
  scouted_strong_hand: E.Known, // pre-possession knowledge, not a trait (see Questions)
});
// Authored on moves (eligibility) and shifts (tiers). No left/right: knowledge is strong/weak-relative.
export const MatchupCondition = z.strictObject({
  quickness: anyOf(E.Edge).optional(),
  size_length: anyOf(E.Edge).optional(),
  strength: anyOf(E.Edge).optional(),
  strong_hand_handle: anyOf(E.Edge).optional(),
  weak_hand_handle: anyOf(E.Edge).optional(),
  shooting_threat: anyOf(E.ShootingThreat).optional(),
  scouted_strong_hand: anyOf(E.Known).optional(),
});

// ---------- likelihood ----------
export const Shift = z.strictObject({
  when: MatchupCondition.refine((w) => Object.keys(w).length > 0, "shift needs a condition"),
  step: z.union([z.literal(1), z.literal(-1)]),   // YAML "+1" parses as 1
  claims: z.array(ClaimId).default([]),            // the matchup effect is itself a claim
});
export const Likelihood = z.strictObject({
  base: E.Tier,
  shifts: z.array(Shift).default([]),
});
// Resolution (engine/rules.ts): rank(base) + sum(matching steps), clamped to [rare, likely].
// Sum-then-clamp, so shift order never matters. No numeric probabilities: strict objects reject them.

// ---------- outcome ----------
export const Outcome = z.strictObject({
  key: OutcomeKey,                      // unique within the move; used by forcedOutcome, crumbs, crawler
  label: Label,                         // chip text: "steal", "beaten"
  next_state: StateId.optional(),
  terminal: E.Terminal.optional(),
  likelihood: Likelihood.optional(),    // required iff the move has 2+ outcomes (validator 7)
  poses: PoseSequenceId.optional(),     // resolution segment; omitted = engine auto-settle (section 4)
}).refine((o) => (o.next_state === undefined) !== (o.terminal === undefined),
  "outcome needs exactly one of next_state or terminal");

// ---------- verification ----------
export const Verification = z.strictObject({
  status: z.enum(["proposed", "sourced"]),        // proposed shows as "draft" in the app
  claims: z.array(ClaimId).default([]),
  reviewer: z.enum(["yao", "accuracy_reviewer"]).nullable().default(null),
});

// ---------- records ----------
export const State = z.strictObject({
  id: StateId, type: z.literal("state"),
  label: Label, description: Text,
  decider: E.Role,
  window: E.WindowKind.default("decision"),      // recovery: see validator 3
  players: z.strictObject({
    ball_handler: BallHandler, on_ball_defender: OnBallDefender, off_ball: OffBall.optional(),
  }),
  ball: Ball,
  level: E.Level,
});

export const Move = z.strictObject({
  id: MoveId, type: z.literal("move"),
  side: E.Role,
  name: Label,                                   // button text
  why: Line,                                     // the one-line "why" on the button
  explanation: Text,
  branch: E.Branch.optional(),                   // only on openers (moves from the scenario start)
  from_states: z.array(StateId).min(1),
  counters: z.array(MoveId).default([]),         // checked annotation (validator 3)
  reads: Reads.default({}),
  matchup: MatchupCondition.default({}),
  mechanisms: z.array(E.Mechanism).min(1),
  outcomes: z.array(Outcome).min(1),
  poses: PoseSequenceId,                         // attempt segment, shared by all outcomes
  level: E.Level,
  verification: Verification,
});

export const Principle = z.strictObject({
  id: PrincipleId, type: z.literal("principle"),
  side: E.Role,
  rule: Line,                                    // scope goes in the rule: "while you're still in front, …"
  why: Text,
  followed_by: z.array(MoveId).min(1),
  broken_by: z.array(MoveId).default([]),        // failure moves (reach, bite)
  exploited_by: z.array(MoveId).min(1),          // the other side's punishment
  level: E.Level,
  verification: Verification,
});

const PoseKey = z.strictObject({ beat: z.int().min(0).max(64), pose: E.PoseId, ease: E.Ease.default("inout") });
const Track = z.strictObject({
  keys: z.array(PoseKey).min(1),
  travel: z.strictObject({                       // resolution only (validator 19)
    from_beat: z.int().min(0), to_beat: z.int().min(1), path: E.RootPath.default("direct"),
  }).optional(),
});
export const PoseSequence = z.strictObject({
  id: PoseSequenceId, type: z.literal("pose_sequence"),
  description: Line,                             // one-line body motion (Cursor implements from it)
  part: z.enum(["attempt", "resolution"]),
  beats: z.int().min(1).max(64),                 // 1 beat = 100 ms at 1x (engine/timeline.ts)
  tracks: z.strictObject({
    ball_handler: Track, on_ball_defender: Track, off_ball: Track.optional(),
  }),
  ball: z.array(z.strictObject({ beat: z.int().min(0), at: E.BallAt })).min(1),
});

export const Scenario = z.strictObject({
  id: ScenarioId, type: z.literal("scenario"),
  label: Label, description: Text,
  start_state: StateId,
  possession: TeamId,                            // terminal values are relative to this team
  players: z.array(z.strictObject({ id: PlayerId, role: E.Role, team: TeamId })).min(2),
}).refine((s) => new Set(s.players.map((p) => p.role)).size === s.players.length, "roles must be unique")
  .refine((s) => s.players.some((p) => p.role === "ball_handler" && p.team === s.possession),
    "ball handler must be on the team in possession");

// stretch: exploit mode
export const Tendency = z.strictObject({
  id: z.string().regex(/^t-[a-z0-9-]+$/), type: z.literal("tendency"),
  side: E.Role, label: Label, description: Line,
  shifts: z.array(z.strictObject({ move: MoveId, outcome: OutcomeKey, step: z.union([z.literal(1), z.literal(-1)]) })).min(1),
  verification: Verification,
});

export const KnowledgeRecord = z.discriminatedUnion("type", [State, Move, Principle, PoseSequence, Scenario, Tendency]);
export const Manifest = z.strictObject({ schema_version: z.literal(E.SCHEMA_VERSION) });
```

### `schema/claims.ts` (research claims, `research/claims.yaml`)

```ts
import { z } from "zod";
import { ClaimId } from "./records.ts";

export const SourceKind = z.enum([
  "primary_video", "coaching_article", "analysis_article", // analysis_article: e.g. The Ringer
  "rulebook", "interview", "profile", "ai_summary",
]);
export const QUALIFYING_KINDS = ["primary_video", "coaching_article", "analysis_article", "rulebook", "interview"] as const;

export const ReadAs = z.enum(["article_text", "captions", "transcript_pasted", "rulebook_text", "not_read"]);

export const Source = z.strictObject({
  url: z.url(),
  kind: SourceKind,
  accessed: z.iso.date(),                 // yaml 2.x core schema keeps dates as strings
  read_as: ReadAs,                        // a link is not evidence it was read
  lang: z.enum(["en", "zh", "other"]).default("en"),
  locator: z.string().max(80).optional(), // timestamp or section
});

export const Claim = z.strictObject({
  id: ClaimId,
  claim: z.string().min(1).max(200),      // our own words
  side: z.enum(["ball_handler", "on_ball_defender", "both", "rules"]),
  sources: z.array(Source).min(1),
  agreement: z.enum(["consistent", "mixed", "conflicting", "single_source"]),
  confirmed_by: z.enum(["yao"]).nullable().default(null),
  notes: z.string().regex(/^research\/[a-z0-9-]+\.md(#[a-z0-9-]+)?$/),
});
export const ClaimsFile = z.array(Claim);

// A claim is QUALIFIED when it has (2+ qualifying sources with read_as != not_read)
// or (1 such source and confirmed_by: yao), and agreement != conflicting. (validator 13)
```

### `schema/match.ts` (the one semantic helper)

```ts
// Condition<T>: every listed field's actual value must be in its list. Empty condition holds.
export function holds<T extends Record<string, string>>(cond: { [K in keyof T]?: readonly T[K][] } | undefined, actual: T): boolean;
export function readsHold(reads: Reads, state: State): boolean;          // all role blocks + ball
export function matchupHolds(cond: MatchupCondition, m: Matchup): boolean;
```

### Example (brief's opener, in this schema)

```yaml
# knowledge/moves/d-crowd-force-weak.yaml
id: d-crowd-force-weak
type: move
side: on_ball_defender
name: Crowd, force weak
why: Overguard his strong hand so he has to go weak
branch: crowd
from_states: [w-check-ball]
reads:
  ball: { status: triple_threat }
matchup:
  scouted_strong_hand: known
  quickness: [even, defender_edge]
mechanisms: [displacement, commitment]
outcomes:
  - key: set
    label: he's set
    next_state: w-crowd-set
    likelihood: { base: likely }
  - key: overplayed
    label: overplayed
    next_state: w-crowd-overplayed
    likelihood: { base: unlikely }
    poses: ps-crowd-lean
explanation: >
  Get up close and overguard his strong side, lead hand up. He has to go weak
  hand or beat you with a counter.
poses: ps-crowd-force-weak
level: rec
verification: { status: sourced, claims: [rc-force-weak-hand] }
```

**Changes vs the brief's examples:**

- `ball_handler.ball` becomes `ball.status` (ball facts live on `state.ball`).
- Reads are nested by role, so strict objects reject typos.
- Outcomes get `key` and `label`.
- `name` and `why` are display strings, still not conditions.
- `outcome.poses` is optional, because of auto-settle.
- Principles split `moves` into `followed_by` and `broken_by`.
- Claims get `read_as` and `notes`.

---

## 3. Validators, invariants and the graph crawler

### Shared machinery

- `tools/validate/load.ts` parses each file with `yaml.parseDocument` (keeping a `LineCounter`), runs `KnowledgeRecord.safeParse`, and maps each Zod issue path to the YAML node range to get `file:line`. Duplicate ids, a filename that doesn't match the id, or a folder that doesn't match the type are reported as V01.
- Each validator is a pure `(kb: LoadedKb, ctx) => Finding[]`, where `Finding = { id: "V03", severity: "error" | "warning", record, path, file, line, message }`.
- `tools/validate/registry.ts` lists them. The CLI runs all of them, prints a grouped report, writes `evidence/validate.json` and `evidence/coverage.md`, and writes `generated/kb.json` **only when there are zero errors**. Warnings are listed openly and never hidden ("keep the bad numbers on the chart").
- **Fixtures:** `tests/fixtures/bad/<Vnn>-<case>/` is a mini knowledge tree plus `expect.json` (`{ "validator": "V03", "record": "d-x", "severity": "error" }`). `tools/validate/fixtures.test.ts` asserts each bad fixture yields that finding and **no error from any other validator**, which keeps fixtures surgical. A meta-test asserts every registered validator id has at least one bad fixture (this is V17). `tests/fixtures/good/minimal/` must pass everything. `good/three-player/` adds an `off_ball` player and must pass schema, V02, V03, V09 and V16, and later the engine invariants.

### Structural validators (step 1a, blocking from day one)

| ID | What | How |
| --- | --- | --- |
| V01 | Schema | Above. YAML syntax errors are V01 too |
| V02 | References | Index ids by type. Walk `from_states`, `counters`, `outcomes[].next_state`, `poses` (move and outcome), `verification.claims`, `shifts[].claims`, principle move lists, `scenario.start_state`, tendency refs. Any miss is an error |
| V03 | Two-sided counters | For each move M and each non-terminal outcome leading to state S: (a) some move lists S in `from_states` with `side == S.decider`. (b) `S.decider != M.side`, **unless** `S.window == recovery`. A recovery state must show its decider losing the exchange: a defender decider has `position` of `on_hip`, `trailing` or `overrun`, and a ball-handler decider has ball `status: picked_up` or `position: exposed`. Every move offered from a recovery state must lead only to states the other side decides (no D→D→D). (c) Each authored `counters: [C]` entry needs some outcome of C landing in one of M's `from_states`. A miss is an error. An opposite-side move whose outcomes reach M's `from_states` but isn't listed is a warning |
| V06 | Decider reads (**strengthened, both sides**) | Every move has a non-empty reads block on the **other** role. Ball conditions count as ball-handler reads. The brief requires this for the defender only. Making it symmetric enforces Y1 for both decision makers |
| V07 | Likelihood | 2+ outcomes: every outcome has `likelihood`. 1 outcome: it must not (brief: "a move with one outcome has no tier"). Outcome keys are unique |
| V08 | No sure things | If a move has any terminal outcome other than `not_modeled`, at least one outcome must be a terminal that's `bad` for the mover (`TERMINAL_VALUE`, inverted for the defense). Setup moves with no terminal outcomes are exempt. Kept as strict as the brief (Y18). See section 8 on `stop` covering blocks so shot moves can comply honestly |
| V09 | No dead ends | Union graph (ignoring matchup): forward BFS from `scenario.start_state`, so every state is reachable. Reverse BFS from terminal outcomes, so every state reaches a terminal. **Change:** "or a reset" is dropped. A reset is a state (`window: reset`) and must itself reach a terminal |
| V10 | Reads satisfiable | For each move and each of its `from_states`: `readsHold(move.reads, resolvedState)` (defaults applied) via `schema/match.ts` |
| V11 | Conditional only | `reads` or `matchup` is non-empty. Now implied by V06, but kept for the brief's numbering |
| V13 | Research | `status: sourced` needs at least one **qualified** claim (definition in `claims.ts`). Single-source claims are listed. A claim nobody cites is a warning. A `profile` or `ai_summary` source never counts. **Change:** "qualified" follows the research process ("single-source stays proposed"), where the brief's validator text allowed a single qualifying source. See section 8 |
| V14 | Principles | `followed_by` non-empty. `exploited_by` non-empty and all on the other side. `broken_by` on the principle's side. Warning if no `exploited_by` move is offered from any state a `broken_by` move can lead to (the punishment should actually be reachable) |
| V16 | Anchors | Every scenario role has an anchor in every state (Zod enforces the shape). No two players share a spot, **except** the on-ball pair: the defender may share the ball handler's spot, and is then placed by `distance`, `shade` and `position` (section 4). The geometric no-overlap check is an engine invariant |
| V17 | Fixtures | Meta-test above |
| V18 | Pose handoff (**new**, from the brief's rules) | Every `PoseId` used in sequences has data in `poses/vocabulary.ts` (directly or by `mirror_of`). Warning until the step 4 gate, then error: one flag in `tools/validate/config.ts`. Unused pose sequences are a warning |
| V19 | Segment shape (**new**) | `move.poses` must be `part: attempt` and `outcome.poses` must be `part: resolution`. `travel` appears only in resolution. Key beats ascend and stay within `beats`. Every scenario role has a track. The first ball key matches the from-state ball holder. Warning if a resolution's first pose differs from its attempt's last pose (the renderer crossfades anyway) |
| V20 | Openers (**new**) | Moves from the start state carry `branch`. No other move does |
| V22 | Indistinguishable states (**new**, warning) | Two states with identical anchors, reads and ball, which pad the graph. Listed for Yao |

### Coverage validators

From step 1a they are reported as evidence. They become pass/fail once `engine/rules.ts` lands (step 3a, see section 6), and the step 3 gate needs them green.

Shared precomputation: enumerate all 1,458 matchups (5 compared traits × 3, shooting × 3, scouting × 2; left/right hand is excluded because it only mirrors). For each matchup m, BFS from the start over `offered(state, m)` and all outcomes, giving the reachable graph G_m. This is cheap: about 1.5k × ~50 states.

| ID | What | How | Report shows |
| --- | --- | --- | --- |
| V04 | Chain depth | Branch = paths starting with an opener tagged `branch`. DFS for simple paths (no repeated state) in G_m, keeping the longest that alternates sides (recovery windows count as the same side's turn, not as alternation). Needs ≥1 path of ≥4 moves per branch for some m | The path, its matchup, and every shorter terminal path |
| V05 | Side parity | Per branch, the distinct decision windows reachable in any G_m, counted by `decider`. Each side ≥40% | Counts and window ids |
| V12 | Matchup matters (Y2) | Trait T matters for a window W if there is a matchup m with W reachable in G_m, and m' = m with only T changed and W reachable in G_m', such that the offered moves or any offered outcome's resolved tier differ. Needs ≥3 traits for attacker-decided windows and ≥3 for defender-decided ones. **Strengthened for Y2 (see Questions):** of those 3, at least 2 are physical (quickness, size/length, strength). Requiring reachability in both matchups blocks padding with dead conditions | Per trait: windows, an example (m, m′) and the diff. Yao eyeballs this |
| V15 | Defensive style (Y17) | Defender windows W where quickness `defender_edge` versus `attacker_edge` (rest held, W reachable in both) changes offered moves or tiers. Needs ≥3 | The windows and both move lists side by side |
| V09b | No stuck screens (**new**) | For every m, every state reachable in G_m offers at least one move. Otherwise the UI would show a screen with no buttons | Each (state, m) failure |
| V21 | No dead conditions (**new**) | Every move is offered in some reachable (state, m) | Moves never offered |
| V23 | Default matchup reaches every opener (**new**) | With `DEFAULT_MATCHUP` (all even, shooting streaky, strong hand right, scouted known), each `branch` opener is offered at the start. This is the check that catches the flip-table contradiction in section 8 | Openers not offered |

### `engine/rules.ts` (Codex)

```ts
offered(kb, stateId, m): MoveId[]          // readsHold(move.reads, state) && matchupHolds(move.matchup, m); stable authored order, never ranked
resolveTier(kb, moveId, outcomeKey, m): Tier | null   // null for single-outcome moves
resolveAll(kb, stateId, m): { move, outcomes: { key, label, tier }[] }[]
```

No ranking, no "best", no aggregate score. The validators, engine and UI all import this. Tier math exists only here. Lint bans importing `engine/likelihood.ts` outside `engine/`, and review catches any copy.

### Engine contract and invariants (Codex, `tests/engine/`)

```ts
step(kb, stateId, moveId, m, { seed } | { forcedOutcome }): {
  outcome: OutcomeKey; tier: Tier | null;
  next: { state: StateId } | { terminal: Terminal };
  segments: [Segment /* attempt */, Segment /* resolution */];
}
// Throws if moveId isn't offered. Per-step seed = hash(possessionSeed, stepIndex, stateId, moveId), so
// rewinding and picking a different move stays deterministic.
```

The engine keeps offered, chosen and sampled separate: `offered` comes from rules, the move comes from the caller, and the outcome comes from `rng.ts` with `likelihood.ts` weights. Illustrative weights: likely 4, even 2, unlikely 1, rare 0.25. Auto-play (stretch) stops after a 24-step budget with `not_modeled` and the reason "possession ran long".

**Invariant tests.** Segments depend only on (state, move, outcome, mirror), and matchup changes only which segments are reachable. So: take the union of reachable (state, move, outcome) triples over all 1,458 matchups, build each segment once per mirror value, and check it. Then, separately, run the eligibility and tier tests over all matchups. From gate 4, each segment is also sampled at 120 Hz through the pure `render/frame.ts` math, which runs in Node because Three.js math needs no WebGL. That covers the coordinate rows below.

| Invariant | Check |
| --- | --- |
| Ends at destination anchors | Root positions and yaw at `t1` equal `spotMap(nextState anchors)` within 1 mm / 0.5°. Attempt segments end where their resolution starts |
| Time only forward, no overlap | Segments contiguous (`t0[n+1] == t1[n]`); keys strictly increasing within each track |
| Both players animated | Every scenario player has a track with ≥1 key in every segment |
| Ball in exactly one place | The ball track covers [t0, t1] with no gaps. The holder exists. `stripped` only follows a defender move outcome `steal` |
| No overlap, in bounds | Pelvis distance ≥ 0.35 m at every sample. Both roots inside the half court (with a 0.3 m apron) |
| Maps to a record | Each segment has `move` (an existing id) and `side == move.side` |
| Seeded replay | The same seed and choices give a byte-identical timeline JSON. The forced outcome always wins |
| Planted foot | While a foot is planted, its world position drifts < 2 cm (warning in v0, as the brief says) |
| 3-player fixture | Engine and frame run on `good/three-player` with no special case. Lint backs this |

A golden snapshot per branch: forced-outcome walk of the branch's V04 path, timeline JSON, committed via `toMatchSnapshot`.

**Headless crawler (from step 3).** `engine/crawl-plan.ts` builds the job list. For each reachable (state, move, outcome) it picks a matchup m and the shortest path to that state in G_m, then groups jobs by m to cut reloads. A vitest walks every job through `step()` with `forcedOutcome` and asserts the landing state or terminal. The Playwright crawler reuses the same plan.

### Graph crawler (Playwright, step 5, Codex)

- **Test hook:** `vite --mode test` exposes `window.__bce` (`ui/debug-hook.ts`, dead-code-eliminated in production):
  ```ts
  { clock: { manual(): void; runToEnd(): Promise<void>; frames(): number },
    current(): { state?: string; terminal?: string },
    forceNext(outcomeKey: string): void,
    frameHash(): string }   // hash of all joint + ball positions at the current t
  ```
- **Deep links:** `?m=<matchup code>&p=<move.outcome,…>&seed=n` replays a path without animating (`ui/url.ts`). It's also handy for sharing a position.
- **Per job:** load the deep link for the path, call `__bce.forceNext(key)`, then **click the real button** `[data-move-id="…"]`. Then call `__bce.clock.runToEnd()` and assert:
  - the frame count increased and the segment duration is > 0;
  - `[data-state-id]` or `[data-terminal]` equals what the outcome names;
  - there were no `console.error` or `pageerror` events;
  - every button, chip and explanation has `data-record-id` pointing at a record in kb.json.
- **Coverage:** each (state, move, outcome) is visited once. The report (`evidence/crawler.json`) lists the jobs, matchups and results.
- **Screenshots:** the first time a state is reached, the crawler captures it from the courtside and top-down cameras into `evidence/screens/<state>__<camera>.png`. Headless Chromium uses SwiftShader WebGL (`--use-angle=swiftshader`), which is slow but deterministic on one machine.
- **Rewind spec:** go 4 deep, record `frameHash()` at the end of each step, click crumb 2, and assert the state id and `frameHash()` equal the stored ones. Hashes are compared instead of pixels, so GPU noise doesn't cause flakes.
- **Trait-flip spec** (step 5 gate): for 3 attacker and 3 defender examples taken from the V12 report, load the state under m and m′ and assert the button set or chip text differs.

### Banned patterns: enforcement map

| Banned | Enforcement |
| --- | --- |
| `correct`, `best`, ranking fields | Strict Zod objects reject unknown keys. `rules.ts` has no rank output. A lint bans identifiers matching `/best|recommend|rank/i` in `engine/` and `ui/` |
| `attacker.` / `defender.` in conditions | Reads are nested by role, so there's no such key |
| Exact probabilities | No numeric field exists in `Likelihood`. Weights live only in `engine/likelihood.ts`, and the UI shows tiers only |
| Defender move without reads | V06 (now both sides) |
| Numeric trait ratings | Closed enums |
| Free-text conditions | Strict objects. Free text only in `label`, `name`, `why`, `description`, `explanation`, `rule` |
| `setTimeout`, `setInterval`, extra rAF, `performance.now`, `Date.now` | `no-restricted-globals` plus `no-restricted-properties` (`window.*`) everywhere except `render/clock.ts` |
| `Math.random` | `no-restricted-properties` everywhere except `engine/rng.ts` (**new**: determinism) |
| `render/` importing `knowledge/`, `schema/`, `tools/`, `yaml`, `zod` | `no-restricted-imports` override for `render/**`. It may `import type` from `engine/timeline.ts` only, plus `poses/` |
| `engine/` importing `render/` or `ui/`; `schema/` importing anything but zod | Same mechanism |
| Hardcoded offense/defense or a player count in engine/render | `no-restricted-syntax`: string literals and identifiers matching `/\b(offense|defense|attacker|defender)\b/i` and computed `players[0]`/`players[1]`, in `engine/**` and `render/**`. `ui/` may use the words as labels. Backed by the 3-player fixture |
| Basketball explanations in comments | `tools/eslint/local-rules.js` `max-comment`: a comment block ≤ 2 lines and ≤ 160 chars, outside `docs/` |
| External 3D models or animation files | `no-restricted-imports` bans `three/examples/jsm/loaders/*`. A CI grep fails on `*.glb`, `*.gltf`, `*.fbx`, `*.obj`, `*.bvh` in the tree |

---

## 4. The ball-stick figure rig

### Joints and dimensions (`render/rig/dims.ts`)

Effectors are what poses author. Joints are what gets drawn. Base player height is 1.88 m.

| Joint | Drawn as | Notes |
| --- | --- | --- |
| head | ball r = 0.15 m (big, Y22) | White, no face. Sits 0.17 m above the neck |
| neck | stick end only | Top of the spine |
| chest | small ball r = 0.03 | Spine top. Pelvis→chest 0.48 m |
| pelvis | ball r = 0.04 | Root. Hip width 0.26 m |
| shoulder L/R | ball r = 0.035 | Shoulder width 0.40 m |
| elbow L/R | ball r = 0.035 | Upper arm 0.30 m |
| wrist L/R | ball r = 0.03 | Forearm 0.27 m |
| hip L/R | ball r = 0.035 | |
| knee L/R | ball r = 0.035 | Thigh 0.46 m |
| ankle L/R | ball r = 0.03 | Shin 0.45 m |
| toe L/R | stick end only | Foot 0.20 m, which shows foot direction and "lead foot" |

That is 15 joint balls plus a head per player, and 16 sticks (radius 0.018 m) per player.

### Pose format (`poses/vocabulary.ts`, Cursor, numbers allowed here only)

A pose is **effectors in player-local space**: origin on the floor between the feet, +z facing, metres and degrees. The rig solves the limbs. Authoring 7 targets per pose is tractable for an agent. Authoring 30 joint rotations is not, and lerping raw joint positions would stretch the sticks.

```ts
type Pose = {
  id: PoseId;
  mirror_of?: PoseId;                     // derive by mirroring x and swapping L/R
  pelvis: { y: number; dx: number; dz: number; yaw: number; pitch: number; roll: number };
  chest: { pitch: number; yaw: number; roll: number };   // relative to pelvis
  head: { pitch: number; yaw: number };
  hands: { l: Vec3 | "ball"; r: Vec3 | "ball" };        // "ball" = attach to the ball
  feet: { l: Foot; r: Foot };                            // Foot = { x, z, y?, yaw, planted: boolean }
  poles?: { elbows?: Vec3; knees?: Vec3 };               // IK bend hints; defaults: knees forward-out, elbows back-out
};
```

`poses/rest-poses.ts` maps (role, stance, ball status, hands read) to a rest pose. For example (defender, low, –, active) → `df_stance_crowd_shade`. Auto-settle uses this.

### Solving (pure, `render/rig/solve.ts`)

1. Root (world) is position + yaw from the segment's root path at time t.
2. Pelvis and chest come from the effectors, and the shoulders and hips are offsets from them.
3. Each arm and leg uses **analytic two-bone IK** (law of cosines with a pole vector). Reach is clamped to 0.999 × (l1 + l2) so a straightened limb never snaps. This is geometry, not physics.
4. **Foot locking:** when a foot turns `planted`, its world position is latched for as long as it stays planted, so the root can move while the IK keeps the foot still. Drift happens only if the latched foot is out of reach, and that is exactly what the < 2 cm check measures.
5. **Mirror:** `timeline.mirror = (strong_hand.ball_handler === "left")`. The renderer flips x and swaps L/R for every pose, spot and ball key. The knowledge is written once.

### Interpolation

- Within a track, effectors interpolate between keys: lerp for positions, slerp (via quaternions) for orientations, eased by the key's `ease`. `hold` means a step. Beats are converted to ms in `engine/timeline.ts` (1 beat = 100 ms at 1x).
- **Segment start crossfade:** the first 2 beats of every segment blend from the previous segment's final effectors. The attempt→resolution and state→next-move boundaries then never pop, even when V19's continuity check only warns.
- **Root travel:** attempt segments keep roots on the from-state anchors, and pose `dx`/`dz` give local steps such as a jab or first step. Resolution segments move each root from where the attempt ended to the destination anchor between `travel.from_beat` and `travel.to_beat`. The path is `direct`, or a quadratic Bézier bowed to the strong or weak side (`arc_*`), with ease in-out. Facing yaw slerps to the destination facing over the same window.
- **Auto-settle resolution** (outcome with no `poses`): the engine synthesizes a 6-beat resolution where each player travels to the destination anchor and blends into the destination rest pose. The ball goes to the destination's `ball.hand`/status. Terminals (shots, steals, fouls) must author real sequences. This is a validator rule (V19 extension: `terminal ⇒ poses required`).
- **Ball:** a pure function of t from ball keys.
  - Held: the midpoint of the holding hand(s), or one hand.
  - Dribble: hand → floor → hand on |sin| over 4 beats, with the hand effector following.
  - Crossover: a bounce between the hands.
  - Release / flight to rim: a parabola from the release hand to the rim with a 1.2 m apex. Make or miss isn't shown: the ball reaches the rim plane and the segment ends.
  - Stripped: a short loose arc to the defender's hand.

### Defender placement from reads (`render/spot-map.ts`)

The ball handler is on a named spot. An on-ball defender sharing that spot is placed on the line from the ball handler to the rim:

- **Distance:** crowd 0.55 m, arm 0.85 m, cushion 1.4 m, sag 2.4 m.
- **Shade:** ±0.25 m lateral toward the overplayed side.
- **Position:** `on_hip` 0.5 m lateral and 0.1 m behind; `trailing` 0.8 m behind; `overrun` 0.6 m past, toward the rim side.

This keeps knowledge free of numbers, keeps Yao's coarse spots, and makes `distance` (an attacker read) the same fact that places the defender, so it's one source of truth.

### One clock drives both players and all cameras

```
render/clock.ts   (the only requestAnimationFrame, via renderer.setAnimationLoop)
  timelineTime += min(dtWall, 50ms) * speed      when playing; speed ∈ {1, 0.5, 0.25}
  seek(t), play(), pause(), manual mode for tests (advance/runToEnd)
  each tick:  S = frame(timeline, t)            // pure: players' effectors+roots, ball pos
              rig.write(S)                      // instanced matrices for both players
              cameras.update(S, t)              // pure in (S, t)
              renderer.render(scene, activeCamera)   // skipped when paused and nothing changed
              emits 'segment-end' / 'timeline-end' events (UI listens; no timers)
```

- Both players and the ball are sampled at the same t from the same timeline, so they can't desync.
- Cameras are functions of (S, t), not stateful lerps. The courtside look-at target is `0.65 × mid(players at t, averaged with players at t − 0.25 s) + 0.35 × rim`. That is smooth and frame-rate independent, and the same t gives the same frame. This is what makes rewind "exact frame" and screenshots reproducible.
- `OrbitControls` (free orbit) is updated inside the tick with damping off. That is the only camera with input state, and it is excluded from evidence screenshots.
- Scrubbing calls `seek(t)`. The slow-motion speeds are a multiplier on the same clock, so they cost close to nothing.

---

## 5. The night court scene

All geometry is procedural (Three.js primitives plus canvas-generated textures). No external assets.

### Court and geometry

- NBA half court, 15.24 m wide × 14.33 m deep. Origin at baseline centre; +z runs toward half court.
- Rim centre at (0, 3.05, 1.6). Backboard 1.83 × 1.07 m, 1.2 m from the baseline.
- Key 4.88 m wide. Free-throw line at z = 5.8. 3-pt arc radius 7.24 m with 6.71 m corners. **Restricted-area arc 1.22 m**: NBA charge rules make this matter, so it's drawn.
- Spot coordinates are in `render/spot-map.ts`, e.g. top (0, 9.3), wing_strong (5.6, 7.1), elbow_strong (2.44, 5.8). The strong side is drawn on +x for a right-hander.
- **Floor:** one plane 22 × 20 m.
  - Court area: green `#1f5a3e`, `MeshStandardMaterial` roughness 0.85.
  - Surround: darker asphalt `#121614`.
  - Lines: **merged thin-quad geometry** (5 cm wide, off-white `#ecebe4`, same lit material) instead of a texture. It's crisp at any camera distance, a single draw call and no big texture memory.
- **Hoop:** dark grey pole, white slightly translucent backboard with a box outline, rim `TorusGeometry` in `#c94a1c` (darker and redder than the ball, so the ball stays the most orange thing), and a net of 12 line segments at low opacity.
- **Lamp post:** a 6 m cylinder near the strong-side sideline behind the hoop, with an emissive bulb (`MeshBasicMaterial #ffd9a0`) and a canvas radial-gradient sprite for the glow (additive).
- **Backdrop** (cut first if needed):
  - A chain-link fence: planes 2 m outside the court with a canvas diamond alpha texture (`alphaTest`), dark grey, fading into fog.
  - A skyline glow: a far plane with a vertical gradient `ShaderMaterial` (`#0a0f1f` → `#1a2440` at the horizon, `fog: false`) and seeded random dark building boxes.

### Lighting

| Light | Settings | Purpose |
| --- | --- | --- |
| Street lamp `SpotLight` | colour `#ffb56b` (~3000 K), at the lamp head (−6.5, 6.0, 3.5), target top of key (0, 0, 7), angle 0.78 rad, penumbra 0.65, decay 2, intensity tuned so the floor centre reads mid-grey-green, `castShadow` with a 2048² map, bias −0.0004, normalBias 0.02 | The warm cone. Long soft shadows of the figures across the floor |
| `HemisphereLight` | sky `#0d1a33`, ground `#050806`, intensity 0.12 | Keeps the unlit sides of the figures from going pure black |
| Moon `DirectionalLight` | `#7f9bd1`, intensity 0.06, no shadow, from behind and above the far baseline | Cool rim on the figures, separating them from the black |
| Fog | `FogExp2('#05070d', 0.05)`, background `#05070d` | Edges fall off into black |

The renderer uses `ACESFilmicToneMapping` at exposure 1.0, `SRGBColorSpace` output, `PCFSoftShadowMap`, `antialias: true`, and pixel ratio capped at `min(devicePixelRatio, 2)`.

### Materials

- **Figures:** `MeshStandardMaterial` off-white `#dcdcd6` (not pure white, so the ball wins), roughness 0.5, emissive `#1a1a1a`. Joint balls and heads share one `InstancedMesh` (one sphere geometry with per-instance scale), and the sticks share another (a unit cylinder stretched per frame).
- **Ball:** `MeshStandardMaterial #ff7a1a` with emissive `#ff5a00` at intensity 0.4. It's the brightest and most saturated thing on screen. Seams come from a canvas texture of 4 dark curves.
- **Foot rings:** `RingGeometry(0.30, 0.34)` slightly above the floor, `MeshBasicMaterial` additive, orange `#ff8a3d` for the ball handler and blue `#3d8bff` for the defender (the diagram colours), opacity 0.85.

### Cameras (`render/cameras.ts`)

| Camera | Setup |
| --- | --- |
| Courtside (default, Y22) | `PerspectiveCamera` fov 40, at the strong-side sideline (8.6, 1.45, 7.5), chest height. The look-at target is the pure function in section 4. Clamped so the hoop stays in frame |
| Top-down | `OrthographicCamera` above (0, 20, 7.2), framing the half court. The tactical view |
| Free orbit | `PerspectiveCamera` + `OrbitControls` (from three/examples), target at the top of the key, clamped above the floor |

The perspective toggle (attacker/defender) switches the reads panel and which side's buttons are highlighted. It doesn't add cameras, which keeps scope down.

### Performance budget

- **Targets:** 60 fps at DPR 2 on an M-series laptop. ≤ 30 draw calls plus the shadow pass, < 60k triangles, < 50 MB GPU memory. Expected draw calls are about 15: floor, lines, hoop parts, lamp, rings, 2 instanced meshes, ball, backdrop.
- **Pause:** the loop keeps ticking but skips `render()` while paused and unchanged.
- **Static shadows:** shadows are on (the lamp is static), with `shadowMap.autoUpdate` off while paused.
- **Checks:** a dev overlay shows `renderer.info`. The e2e suite asserts `info.render.calls ≤ 30` at a fixed state, so a performance regression shows up as a red test.
- Bloom (`UnrealBloomPass` from three/examples) is **not** in v0 unless the spike shows the lamp looks flat without it. It's the first visual cut.

---

## 6. Task cards (steps R and 1 to 6)

### Lanes (max 2 building + 1 reviewing, per the brief)

| Phase | Building | Reviewing |
| --- | --- | --- |
| Duel / kickoff | — (step R may run: Claude Code, `research/` only) | — |
| After `DECISIONS.md` | 1a Claude Code ‖ 1b Cursor | Codex reviews 1a |
| After 1a + R | 2 (branch A) Claude Code ‖ **3a `rules.ts`** Codex | Cursor reviews 3a's API from the UI's side |
| After branch A approved | 2 (B, C) Claude Code ‖ 3b engine Codex | Cursor |
| After 3 | 4 Cursor ‖ (Claude finishes B/C or reviews) | Claude Code reviews 4 |
| After 4 | 5 Cursor UI ‖ Codex wiring + crawler | Claude Code |
| After 5 | 6 Yao + hooper friend | everyone fixes |

**Change: 3a / 3b split.** `rules.ts` is small and depends only on the schema. Building it while branch A is authored makes V04/V05/V12/V15/V09b/V21/V23 runnable during step 2, so Claude can see whether the content meets Y2 and Y17 before Yao reviews it. Pass/fail timing is unchanged: coverage still turns red/green as of step 3, as Yao decided. The lane chart stays at 2 builders.

Ports: 1a 5173, 1b 5174, 2 5175, 3 5176, 4 5177, 5 5178 (UI) and 5179 (wiring).

---

```markdown
## Task: R — Research pass for branch A (+ offense track + NBA rules)
Owner: Claude Code   Worktree: research-a   Port: none
Schema version: n/a (claims.yaml follows schema/claims.ts once 1a lands; before that, its shape as in plan §2)
Goal: Every branch A row is backed by a claim or honestly marked proposed, with what was actually read.
May touch: research/
Must not touch: everything else
Research claims used: creates them
Inputs from Yao: run `yt-dlp --write-auto-subs --sub-lang en,zh --skip-download <url>` for the 3 Oliver Xu
  videos + the Jrue breakdown into research/.transcripts/ (gitignored), or say which can't be pulled.
Builds:
- research/on-ball-defense.md (Jrue, Oliver Xu, force-weak, contain vs anticipate, fundamentals)
- research/check-ball-offense.md (triple threat, jab series, attacking a forced weak hand, 十字进攻 search, 突破)
- research/rules-nba.md (NEW: gather/travel incl. zero step, legal guarding position, restricted area,
  verticality, rip-through, reaching/hand-check fouls) from the official NBA rulebook (kind: rulebook)
- research/claims.yaml
Done when:
- [ ] Every branch A table row (and every flip-table row it uses) maps to ≥1 claim id or is marked proposed, with the sources tried
- [ ] Every source has kind + read_as; `profile`/`ai_summary` never the only support of a non-proposed claim
- [ ] Oliver Xu videos: captions read, or each logged "not read" with reason
- [ ] 十字进攻: found (what it is, with sources) or logged "not found" with the searches tried. Nothing invented
- [ ] Defensive fundamentals seeded as claims: stay between man and basket, don't reach, see the ball, chin the ball, stay low, no false steps, hands down man down
- [ ] Evidence attached: claims count by agreement and by source kind, single-source list
- [ ] Reviewed by: Codex (spot-check ≥10 claims against sources it can read; logs which it couldn't)
```

```markdown
## Task: 1a — Foundation
Owner: Claude Code   Worktree: foundation   Port: 5173
Schema version: 1
Goal: Contracts and checks exist and are proven to catch bad data, before any content.
May touch: package.json, configs, schema/, tools/, tests/fixtures/, knowledge/manifest.yaml, AGENTS.md, docs/knowledge-spec.md, docs/build-plan.md, .github/workflows/, index.html, ui/main.ts (empty shell only)
Must not touch: IDEAS.md, DECISIONS.md (exist from kickoff), engine/, render/, poses/
Research claims used: none
Builds:
- Stack and scripts from plan §1, exact versions, .nvmrc, eslint config incl. local max-comment rule and every banned-pattern rule in §3
- schema/ (enums, records, claims, match) + generated knowledge.schema.json
- tools/validate: loader with file:line, all structural validators (V01–V03, V06–V11, V13, V14, V16–V20, V22), coverage report scaffold (V04/V05 on the union graph as "report"; V12/V15/V09b/V21/V23 marked "pending rules.ts")
- tools/build-kb.ts, tools/playbook.ts (renders whatever knowledge exists)
- tests/fixtures/good/{minimal,three-player}, one bad fixture per validator
- CI: Node 24, npm ci, playwright install chromium, npm run check, upload evidence/
- AGENTS.md (≤ 60 lines: ownership table, where rules live, the aesthetics block, "run npm run check")
Done when:
- [ ] npm run check passes on good fixtures
- [ ] Every bad fixture fails with exactly its validator id (fixtures.test.ts green, meta-test green)
- [ ] A planted `setTimeout` in render/, `Math.random` in engine/, and `import "../knowledge"` in render/ each fail lint (shown in CI log, then reverted)
- [ ] Evidence attached: CI log
- [ ] Reviewed by: Codex
```

```markdown
## Task: 1b — Scene spike (throwaway)
Owner: Cursor   Worktree: spike-scene   Port: 5174
Schema version: n/a
Goal: Prove the look (Y22) and that ball-stick figures read as basketball bodies.
May touch: spike/ (deleted after step 4 starts; nothing imports it)
Must not touch: everything else
Research claims used: none
Builds: night court per plan §5 (lamp, green floor, lines, hoop, fog), two figures with the §4 rig (effectors + IK),
  6 poses: bh_triple_threat, bh_jab_strong, bh_first_step_weak, df_stance_arm, df_stance_crowd_shade, df_slide_weak;
  courtside + top-down cameras; one clock driving a 10 s loop through the 6 poses
Done when:
- [ ] Yao looks at it and it feels like the vibe he described; each pose reads as a basketball body
- [ ] Measured: draw calls and fps at DPR 2 recorded
- [ ] Evidence attached: screenshots courtside + top-down, 10 s clip
- [ ] Reviewed by: Claude Code (basketball body read), Yao (vibe)
```

```markdown
## Task: 2 — Golden branch (A), then B and C
Owner: Claude Code (writes)   Worktree: knowledge-a (then knowledge-bc)   Port: 5175
Schema version: 1 (any change: bump + DECISIONS.md line)
Goal: Branch A in knowledge/, both sides, linked to research; then B and C the same way.
May touch: knowledge/, schema/ (only with a DECISIONS.md entry), tools/, docs/playbook.md
Must not touch: research/ except adding claims via a follow-up R task, engine/, render/, poses/, ui/
Research claims used: R's claim ids
Order inside the step: defender moves first for each window (Y14), then the attacker's answers; scenario sc-check-ball-1v1;
  pose sequences declared (id, description, beats, pose ids) for every move and every terminal outcome;
  non-terminal outcomes use auto-settle unless the motion is distinctive
Done when:
- [ ] Structural validators green
- [ ] Coverage report attached (and, once 3a lands, V04/V05/V12/V15/V09b/V21/V23 green on branch A as a preview)
- [ ] Every flip-table row from the brief (both sides) is either implemented by a move/shift pair (listed in playbook) or logged "not in v0" in DECISIONS.md
- [ ] Generated docs/playbook.md approved by Yao from both sides (per window: buttons, why, outcomes × tiers under DEFAULT_MATCHUP and the V12 flip examples; mermaid per branch)
- [ ] Evidence attached: playbook.md, validate + coverage report
- [ ] Reviewed by: Codex (claims spot-check, "is the defender side thinner?"), Yao (basketball)
Gate to start 3b: branch A approved. B and C continue in this step afterwards.
```

```markdown
## Task: 3a — engine/rules.ts
Owner: Codex   Worktree: engine-rules   Port: 5176
Schema version: 1
Goal: The single pure source of eligibility and tier resolution.
May touch: engine/rules.ts, engine/index.ts, tests/engine/rules.test.ts
Must not touch: schema/, knowledge/, tools/ (Claude wires coverage validators to it in 2 via TASKS.md)
Research claims used: none
Done when:
- [ ] Unit tests: sum-then-clamp, order independence, single-outcome → null, anyOf normalization, all 1,458 matchups on fixtures
- [ ] Imports only schema/ (lint)
- [ ] npm run check passes
- [ ] Reviewed by: Claude Code (semantics match docs/knowledge-spec.md)
```

```markdown
## Task: 3b — Engine step API and timelines
Owner: Codex   Worktree: engine-step   Port: 5176
Schema version: 1
Goal: Knowledge + matchup in, seeded or forced outcome, timeline out.
May touch: engine/, tests/ (except tests/fixtures/bad)
Must not touch: schema/, knowledge/, render/ (may import render/frame.ts + spot-map.ts in tests only)
Builds: load.ts, rng.ts, likelihood.ts, timeline.ts (beats→ms, auto-settle, crossfade metadata, mirror), step.ts, crawl-plan.ts, headless crawler test, invariant suite, per-branch snapshots
Done when:
- [ ] Coverage validators V04, V05, V12, V15 (+ V09b, V21, V23) pass on branch A, now blocking
- [ ] Unit tests; invariant tests across every reachable (state, move, outcome) × mirror; eligibility/tier tests across all 1,458 matchups
- [ ] Headless crawler: every (state, move, outcome) via forcedOutcome lands where knowledge says
- [ ] One snapshot per branch
- [ ] Evidence attached: test report, coverage report
- [ ] Reviewed by: Claude Code (contract), Cursor (timeline type is renderable)
Note: render/ doesn't exist yet. At gate 3, anchor invariants are checked symbolically (segment end anchors ==
  destination state anchors; time, tracks, ball, record ids, replay). Coordinate invariants (overlap, bounds,
  foot drift) need render/spot-map.ts + frame.ts and are part of gate 4.
```

```markdown
## Task: 4 — Renderer
Owner: Cursor   Worktree: render   Port: 5177
Schema version: 1
Goal: Production scene grown from the spike; plays any engine timeline; reads timelines only.
May touch: render/, poses/
Must not touch: knowledge/, schema/, engine/ (requests go in TASKS.md), ui/ beyond a dev harness page
Builds: clock.ts, frame.ts, spot-map.ts, rig/, scene/, cameras.ts; pose vocabulary for every PoseId branch A uses
  (mirror_of where possible), rest-poses.ts; dev harness that loads a timeline JSON and scrubs it
Done when:
- [ ] Render checks pass: engine invariants re-run against real spot-map + frame; foot drift report (warn ≥ 2 cm);
      info.render.calls ≤ 30; zero console errors over every branch snapshot timeline
- [ ] V18 pose handoff flipped to error and green
- [ ] Evidence attached: screenshot grid per state × {courtside, top-down}, clip of the branch A V04 path at 1x and 0.25x
- [ ] Reviewed by: Claude Code (each pose reads as the move it claims), Yao (vibe check vs the spike)
```

```markdown
## Task: 5 — State explorer UI
Owner: Cursor (UI) + Codex (wiring, crawler)   Worktrees: ui, ui-wiring   Ports: 5178, 5179
Schema version: 1
Goal: Y20: current state, transition buttons for the decider, animation on click, next state, breadcrumb rewind.
May touch: Cursor: ui/ (panels, styles); Codex: ui/store.ts, ui/url.ts, ui/debug-hook.ts, tests/e2e/
Must not touch: knowledge/, schema/, engine/ (Codex may fix engine bugs under its own engine task)
Builds:
- Bottom bar: buttons for the decider only (orange / blue), `name`, one-line `why`, one chip per outcome `label · tier`,
  draft tag when verification.status = proposed; no button marked best; data-move-id + data-record-id
- Breadcrumb: D crowd → O drive weak → …; each crumb = (state, move, outcome, seed); click to rewind to exact frame
- Reads panel for the viewed side; perspective toggle; camera toggle; matchup panel (7 traits + scouting setting),
  collapsible; changing the matchup replays the crumbs and truncates at the first move no longer offered
- Controls: play, pause, scrubber, 1x / 0.5x / 0.25x
- Honesty line: "Weights are illustrative. Shots end open or contested; make or miss is not modeled." Terminal
  not_modeled shows "Not modeled yet"
- Vanilla TS, CSS variables, aesthetics block from AGENTS.md; buttons fade and rise in after timeline-end (CSS only)
Done when:
- [ ] Graph crawler passes on every (state, move, outcome); zero console errors
- [ ] Trait-flip spec: 3 traits change the attacker's buttons or chips, 3 change the defender's
- [ ] Rewind spec passes (frameHash equality)
- [ ] Evidence attached: crawler report, screenshots, Playwright video of the branch A V04 path
- [ ] Reviewed by: Claude Code
```

```markdown
## Task: 6 — Accuracy pass
Owner: Yao + hooper friend   Worktree: main (read), fixes in owners' worktrees   Port: n/a
Goal: Click through every branch from both sides; learn or confirm a read on each side.
Done when:
- [ ] Every branch walked from the attacker's and the defender's perspective
- [ ] Yao records ≥1 learned or confirmed read per side
- [ ] Each correction logged in docs/corrections.md with: record id, what was wrong, fix PR, and the check added
      (validator, fixture, invariant or crawler assertion) or "no check possible: why"
- [ ] Evidence attached: corrections log
```

---

## 7. The 5 biggest risks and what I'd cut first

| # | Risk | Why it bites | Mitigation built into the plan |
| --- | --- | --- | --- |
| 1 | **Animation volume and quality.** Branch A is about 25 moves and about 60 outcomes, all × 2 players. Stick figures can look robotic or unreadable | Without the animation the app is a flowchart, and the brief puts the "read" in hips, knees and weight | Effector + IK rig (bones never stretch). About 30 pose ids, with weak variants mirrored. Auto-settle for non-distinctive outcomes (expected to cover ~half the outcomes). Spike 1b proves the look and 6 poses before step 2. Branch A renders end to end before B/C get any custom poses |
| 2 | **Graph content fights the validators** (alternation, state explosion from reads, coverage targets), so authoring churns or gets contorted to pass | Every read difference is a new state. Strict rules plus 4-deep chains plus Y2/Y17 counts can push padding | Recovery windows (V03). Defaults on reads. V22 flags duplicate states. 3a makes coverage visible during authoring. V12 requires reachability in both matchups, so padding fails. The playbook puts it in front of Yao's eyes |
| 3 | **Research can't be read.** YouTube and Douyin block agents, the Jrue material rests on an AI summary and profiles, and 十字进攻 may be unfindable. So most moves stay "draft" | Y15 makes research part of the build. A sea of draft tags undercuts trust | Yao pulls captions in kickoff week. The NBA rulebook and coaching articles qualify easily. `read_as` keeps us honest. Draft is acceptable output, invention is not |
| 4 | **Contract churn between 3 agents.** A schema change mid-step ripples into the engine, renderer and fixtures | Lauren Tan's point: the first branch becomes the template, and churn spreads | Schema is owned by Claude only, with a version bump and a DECISIONS line. The timeline type is frozen at the 3b gate. Cross-folder needs go in `TASKS.md`. Schema freeze after branch A approval, with changes only for B/C needs |
| 5 | **Headless WebGL crawler is slow or flaky**, and screenshot evidence isn't reproducible | The crawler is the brief's main verification idea (Y9) | Manual clock. Pure `frame(t)`. `frameHash` instead of pixel diffs. A crawl plan that visits each triple once. The headless engine crawler from step 3 catches logic bugs early, so the browser crawler only checks wiring |

**Cut order if a step stalls** (gates never lower):

1. Stretch goals: tendencies, auto-play, deploy and GIF.
2. Backdrop extras: fence, skyline. Bloom was never in.
3. Free-orbit camera.
4. Custom resolution poses for branch C, then branch B (they fall back to auto-settle and rest poses).
5. Branch C.
6. Branch B.

**Never cut:** validators, gates, research links, the defender's side, the courtside camera, or the breadcrumb.

**Change:** the brief cuts slow motion early. With one clock, slow motion is a speed multiplier of about 5 lines, and it's the main way to *read* a stance. Cutting it saves nothing.

---

## 8. What's wrong or missing in the brief

### Contradictions that would block the build

1. **Validator 3 vs the golden branch.** The rule "the next decider is the other side from the move that led there" is broken by the brief's own graph: `D1s` swipe missed → `D2b`, `D1` beaten → `D2b`, and `D1r` reach → `D2b` all go defender → defender (turn and run). The basketball is right, since the beaten defender does choose how to recover. The rule is wrong. Fix: `window: recovery` with the guard rails in V03.
2. **The force-weak flip table makes branch A unreachable.** The flip table says "Force the weak hand; flips when weak-hand handle even or attacker edge → play straight up". So force-weak is offered only at `defender_edge`. But branch A row 2 offers "Drive weak hand, fast" only with weak-hand handle "even or better". Those sets never overlap, so the golden branch's main drive is never offered, and with all traits even the golden opener isn't offered at all. The brief's YAML example quietly drops the weak-hand condition, so the brief disagrees with itself. Proposed content fix:
   - force weak whenever the strong hand is known, unless weak-hand handle is `attacker_edge` (then play straight up);
   - offer "drive weak hand" at all weak-hand values, with its outcomes shifted by `weak_hand_handle` (contained more likely at `defender_edge`).

   This reads Y16 at full strength. It's a question for Yao because it touches Y16. V23 is the check that would have caught it.
3. **"Matchup traits are hidden, they act only through shifts"** (Knowledge model, reads paragraph) contradicts `matchup` gating eligibility (the brief's own `d-crowd-force-weak` gates on quickness). Y13 says traits are "actually sized up in real 1v1", so both players know them. Fix: matchup is sized-up knowledge shared by both players and may gate eligibility. Truly hidden facts are tendencies (stretch). One sentence in `knowledge-spec.md`.
4. **"Strong hand known" has no home.** Branch A needs it known and branch C needs it unknown, but there's one start state and reads are fixed per state. Fix:
   - pre-possession knowledge becomes the matchup setting `scouted_strong_hand: known | unknown`;
   - learning it in play becomes the state read `ball_handler.strong_hand_shown`;
   - C5 ("learn his strong hand, switch to forcing weak") is its own move from a `strong_hand_shown: yes` state.
5. **Left/right spots don't survive a left-handed attacker.** Strong hand is "left or right, per player", but spots are absolute (`left_wing`). Every branch would need a mirrored copy. Fix: strong/weak-relative spots and ball hands, with a renderer mirror flag. The defender's own strong hand is carried but unused in v0, which should be said.
6. **Validator 16 "no two players share a spot" vs on-ball defense.** At check ball both players are "at the top". Fix: the on-ball pair may share a spot, and the defender's `distance`, `shade` and `position` place him. This keeps Yao's coarse spots (question below).
7. **The research rules disagree.** Process step 5 says single-source claims "stay proposed", but validator 13 allows `sourced` with one qualifying source and only flags it. I planned the stricter reading (2 qualifying read sources, or 1 plus Yao's confirmation).
8. **Nothing in the data defines "Reset".** It's in the flowchart and validator 9 but not in the schema. Fix: a state with `window: reset` (for example, retreat dribble back to `top_deep` with a fresh read). It must reach a terminal like any other state.

### Missing pieces in the model

9. **Display strings and outcome ids.** Buttons need `name` and `why`, chips need `label`, and the crawler, breadcrumb and `forcedOutcome` need outcome `key`s. The brief allows only `description` and `explanation` as free text. These are display-only and never conditions.
10. **`not_modeled` as an explicit terminal** (Y19), counted in the coverage report so authors can't hide behind it unseen.
11. **Who writes pose timing.** The brief says knowledge has "pose ids with timing per player" and Cursor writes keyframes. Fix: knowledge declares integer **beats** and **pose vocabulary ids** (coarse, like spots), and `poses/` holds all numbers.
12. **Principles mix "follows" and "breaks"** in one `moves` list. The reach failure move "governed by" "don't reach" is ambiguous. Split into `followed_by` and `broken_by`. Also, "stay low / don't cross your feet" is wrong once beaten, where turning and running is correct (4b). The rule text must carry its scope ("while you're still in front").
13. **Undefined enums:** `level` values (proposed `fundamental | rec | advanced`), `mechanisms` (proposed list in §2), source kind for journalism/analysis (The Ringer is neither a `coaching_article` nor a `profile`, so I propose `analysis_article`), and `read_as`.
14. **Handle traits "compared between players"** needs one sentence of meaning: the attacker's handle with that hand versus the defender's hands and ball pressure.
15. **Lead foot is ambiguous.** "Drop the foot on that side" means opposite things in different coaching conventions. I replaced the read with `shade: strong_side | square | weak_side` (which side he overplays), which is what the attacker actually sees. If Yao wants lead foot too, it can be added as a separate read.

### Basketball content: defense

16. **Jab-then-rip (`O1c`) skips the defender's decision.** The flowchart has the attacker "jab, then rip through vs reaching hands", then `D1r` reach. But if the hands are already reaching in the from-state, the reach already happened. Split it: O jab → **D window: stay down (small retreat, hands quiet) / reach (failure) / big retreat (bite)** → O rip-through only from the reaching state. That gives the defender a real choice in the most common pickup exchange (Y1, Y14, Y23 "don't reach").
17. **Anticipate mode (Y17) is in the flip tables but not in branch A's rows.** The flip table has "beat him to the spot early", "turn and run early" and "studied swipes", but only the swipe is a branch A move. Add D3 "beat him to the spot early (cushion first)", offered at quickness `attacker_edge`, and "turn and run early" as the anticipate twin of sliding. Without these, V15 may pass on technicalities rather than on Oliver Xu-style reads. More generally: **every flip-table row should map to a move or shift pair**, which is in the step 2 gate.
18. **Hip check foul risk is understated.** Under NBA rules, displacing the ball handler with the hip is a foul whenever it moves him off his line, early or late. I'd start `defensive_foul` at `even`, not just "foul if late", and let R confirm.
19. **The picked-up dribble in 1v1.** With no teammate to pass to, a picked-up dribble means he has to shoot or travel. NBA has no closely guarded 5-second count (per Yao's v8 call), so the defender can't force a violation by time. Add `w-picked-up` (defender: crowd the pickup, hands up, no foul), with outcomes `shot_contested` likely, `turnover` (travel) unlikely, and `defensive_foul` unlikely. Only if branch A reaches it (the brief review already said this).
20. **Charges** need legal guarding position (both feet down, torso facing) before the offensive player starts his upward motion, and outside the restricted area. At a top-of-key 1v1 that mostly happens on the drive into the lane. `offensive_foul` should be `rare` almost everywhere, and the restricted-area arc is drawn so the court explains it.

### Basketball content: offense

21. **Branch B row 2 "Shoot" then window 3 "closeout" then window 4 "drive by a hard closeout"** is impossible: once he shoots, he can't drive. Split it:
    - "Rise and shoot" is terminal (`shot_open` / `shot_contested` / `stop` (block, rare)). The closeout quality comes from the sag.
    - "Shot fake / ball fake to draw the closeout" leads to window 3.
    - "Downhill" leads to the wall-up.
22. **Shots and V08.** "Shoot off the check" has only `shot_open` or `shot_contested`, neither of which is bad, so V08 fails it. Instead of weakening V08, `stop` explicitly includes a **blocked shot**, and shot moves carry a `stop` outcome at `rare`. That's honest, since blocks happen, and it keeps Y18's "a good decision can still lose".
23. **Missing attacker counters in branch A:**
    - hesitation / change of pace vs chest-to-chest (the classic answer to a defender who wins the first dribble);
    - step-back vs a crowd who's sitting on the drive;
    - chinning the ball at the gather vs the same-side swipe. This is the counter that makes the swipe a *studied* risk, and it's already seeded as a fundamental.
24. **Branch C: "learn his strong hand → branch A, window 1"** means crowding, but learning the strong hand means shading, not necessarily crowding. Map C5 to a balanced-shade state (`distance: arm`, `shade: strong_side`), not into the crowd branch. Otherwise C quietly becomes A.
25. **NBA gather rules shape the finishing moves.** Two steps after the gather, plus the zero step, make euro-step and far-side finishes legal moves vs a trailing defender in 5b. Pull them from `rules-nba.md` so the travel boundary isn't guessed.

### Process

26. **Kickoff step 2 isn't done** (no `IDEAS.md`, `CODEOWNERS` or branch protection in the repo). It has to land before agent PRs, as the brief itself says.
27. **The step 4 dependency on 3 leaves Cursor idle** for steps 2 and 3. Optional: once branch A's pose sequences are declared and a builder slot is free, Cursor may start the rig and pose vocabulary in `poses/` and `render/rig/` (pure, unit-tested) early. It's not in the lane chart by default, to respect the 2-builder cap.
28. **Step R's gate is satisfiable by marking everything proposed.** I added "with the sources tried" so a proposed row shows effort, not just a label.

---

## Questions for Yao

Each is planned as stated in the brief unless Yao answers otherwise.

1. **Y16 and the force-weak flip.** Should the defender force the weak hand whenever he knows the strong hand (flip to straight up only when the weak-hand handle is `attacker_edge`), or only when the weak hand is actually worse (`defender_edge`), as the flip table says today? The second reading makes the golden branch's "drive weak hand" unreachable (§8.2). *Planned as:* the brief's rows, with V23 reporting the conflict until you decide.
2. **Y17 at `even` quickness.** Contain is defined at `defender_edge` and anticipate at `attacker_edge`. What should a defender do when quickness is even: contain-leaning, mixed, or decided by another trait (strength, like Jrue)? *Planned as:* both styles' moves offered at even, with tier shifts deciding.
3. **Y2 strictness.** V12 needs 3 traits that matter per side. Do you also want at least 2 of those to be physical (quickness, size/length, strength), so "athleticism changes the answer" can't be met by handle and shooting alone? *Planned as:* yes, stricter. Drop it if you think it's too much.
4. **Y13 and the scouting setting.** OK to add "strong hand scouted: known / unknown" as a matchup-panel **setting** that is not a trait? The 7 traits stay exactly as you picked.
5. **Court spots (your v8 call).** Two refinements, both still coarse and named: (a) spots named strong/weak instead of left/right, so a lefty is a mirror and not a rewrite; (b) the on-ball defender may share the ball handler's spot, placed by his distance read. OK?
6. **Y12 and fouls in practice.** NBA rules decide *what* is a foul. Should the *likelihood* of a foul being called reflect NBA officiating or pickup "call your own" (where charges are almost never called and the offense calls defensive fouls)? *Planned as:* NBA definitions with tiers for a reasonable NBA-style official, plus a note in the UI.
7. **Y20 "all the possible states".** Is the click-through explorer plus breadcrumb enough, or do you want a visible map of every state (a small graph overview you can jump from)? *Planned as:* click-through plus breadcrumb, as the brief describes.
8. **Default matchup.** All traits even, shooting streaky, both players right-handed, strong hand scouted. Is that the right "first screen"?

---

## Appendix A: where each Y idea is built

| Y | Where |
| --- | --- |
| Y1 | Two-sided move records. V03 (counters). V06 strengthened to both sides. Decider buttons for both colours |
| Y2 | V12 (strengthened). Matchup panel. Shifts with claims |
| Y3 | Knowledge, schema and validator stand alone. The renderer can be deleted |
| Y4 | Primitive-only scene. Vanilla UI. Cut list |
| Y5 | Static build, no backend. Deep links. Stretch deploy |
| Y6 | Step 1a before content. Lint-enforced bans. One-record-per-file template |
| Y7 | This duel. DECISIONS.md. Lanes |
| Y8 | Gates, no dates |
| Y9 | A gate and evidence on every task card. Coverage reported early, pass/fail from step 3 |
| Y10 | Roles + player ids. `off_ball` 3-player fixture. Lint bans on player counts |
| Y11 | `sc-check-ball-1v1` → `w-check-ball` (triple threat) |
| Y12 | `research/rules-nba.md`. Terminals. Restricted area drawn |
| Y13 | 7 traits in `Matchup`, exactly as picked |
| Y14 | Defender moves authored first. V05 parity. Jrue and Oliver Xu claims |
| Y15 | Step R. `claims.yaml`. V13. Draft tags |
| Y16 | `d-crowd-force-weak` opener. Strong hand is the first read. Scouting setting |
| Y17 | V15. Contain and anticipate moves (§8.17) |
| Y18 | Tiers. Seeded sampling. V08 kept strict |
| Y19 | `not_modeled` terminal and the "Not modeled yet" label |
| Y20 | State explorer (step 5) |
| Y21 | Branch A as the template, B and C as copies, backlog untouched |
| Y22 | §5 scene. §4 rig |
| Y23 | Principle records. V14. "Hands down, man down" |
| Y24 | Backlog only. Traits (strength, size/length) already present, so nothing blocks it |
| Y25 | IDEAS.md + CODEOWNERS (kickoff 2). Never edited by agents |

## Appendix B: branch A sketch (content proposal, to be researched in R)

**States** (decider):

- `w-check-ball` (D)
- `w-crowd-set` (O)
- `w-crowd-overplayed` (O)
- `w-jab-read` (D)
- `w-defender-reaching` (O)
- `w-drive-defender-responds` (D)
- `w-contained` (O)
- `w-defender-beaten` (D, recovery)
- `w-recovery-trailing` (O)
- `w-recovery-overrun` (O)
- `w-rim-attack` (D)
- `w-spin-read` (D)
- `w-picked-up` (D, only if reached)
- `w-reset-top` (O, reset)

**Defender moves:**

- `d-crowd-force-weak`
- `d-jab-stay-down`
- `d-jab-reach` (failure)
- `d-jab-big-retreat` (bite)
- `d-first-dribble-chest`
- `d-beat-to-spot-early` (anticipate)
- `d-same-side-swipe`
- `d-hip-check`
- `d-drive-reach` (failure)
- `d-turn-run-rim-side`
- `d-keep-sliding` (failure once beaten)
- `d-stay-square-spin`
- `d-contest-pullup-high`
- `d-close-after-retreat`
- `d-chase-down-contest`
- `d-go-vertical`

**Attacker moves:**

- `o-shoot-off-check`
- `o-jab`
- `o-rip-through`
- `o-drive-weak-fast`
- `o-cross-back-strong`
- `o-hesitation`
- `o-step-back`
- `o-chin-and-protect`
- `o-spin-back`
- `o-pull-up`
- `o-retreat-dribble`
- `o-finish-vs-trailer`
- `o-pull-up-vs-overrun`
- `o-far-side-finish`

That is about 30 moves and 14 states. Expected pose sequences: about 30 attempts plus about 25 custom resolutions (terminals and distinctive non-terminals), with the rest auto-settled, over about 30 pose ids.
