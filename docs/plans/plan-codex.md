# Codex plan — Basketball Counter Engine v0

Planning basis: brief v8 and `docs/review/Brief_review.md`. Y1–Y25 are carried forward exactly as stated in the brief. The standalone `IDEAS.md` is absent from this worktree; kickoff must restore it from the brief and enable its ownership protection before implementation begins.

## 1. Repo layout and exact stack

```text
AGENTS.md                     short project rules and links to contracts
DECISIONS.md                  Yao's calls and one-line rationale per open choice
IDEAS.md                      protected verbatim Y1–Y25 list
schema/                       enums.ts, records.ts, index.ts
knowledge/                    scenario and move YAML, authored graph only
research/                     topic notes and claims.yaml
engine/                       rules.ts, step.ts, likelihood.ts, timeline.ts
poses/                        procedural pose definitions/sequences
render/                       scene.ts, rig.ts, clock.ts, spot-map.ts
ui/                           state explorer and controls
tools/validate/               parse, reference, graph, research, coverage reports
tests/fixtures/{good,bad}/     minimal fixtures, one targeted failure per validator
 tests/                        unit, property/invariant, crawler helpers
scripts/                      validation and evidence commands
docs/{knowledge-spec,build-plan}.md
```

Remove the accidental leading space in the conceptual `tests/` path when creating it; actual path is `tests/`.

Pin the toolchain in `.nvmrc`, `package.json` exact versions (no `^`/`~`), and lockfile. Proposed reproducible baseline: Node.js 22.14.0; TypeScript 5.8.3; Vite 6.2.2; React 19.0.0 and React DOM 19.0.0; Three.js 0.174.0; Zod 3.24.2; Vitest 3.0.8; Playwright 1.51.1; ESLint 9.22.0 with typescript-eslint 8.27.0; yaml 2.7.0; fast-check 3.23.2. Use npm 10.9.2 and commit `package-lock.json`. These are a proposed fixed baseline, not a claim that they are the newest releases; confirm Node support and peer compatibility during 1a, changing a pin only through DECISIONS.md. React is justified for the state explorer; Three.js for the required 3D scene; Zod validates authored YAML and supplies inferred TS types; yaml parses YAML; Vitest runs deterministic tests; Playwright is required for browser crawling and screenshots; fast-check exercises generated invariant combinations; ESLint enforces boundaries and banned timer patterns. No physics, asset loader, backend, CSS framework, or animation dependency.

## 2. Final Zod schema

Schema version is `1` for the first authored contract. Keep closed enums in `schema/enums.ts`; parse YAML as `unknown`, validate each record, then perform graph-wide semantic validation. The snippets below describe the runtime contract and should be implemented directly, with role-keyed reads and records referencing ids.

```ts
import { z } from 'zod';

const Id = z.string().regex(/^[a-z][a-z0-9-]*$/);
const Side = z.enum(['ball_handler', 'on_ball_defender']);
const Tier = z.enum(['rare', 'unlikely', 'even', 'likely']);
const Edge = z.enum(['attacker_edge', 'even', 'defender_edge']);
const Hand = z.enum(['left', 'right']);
const Level = z.enum(['rec', 'pickup', 'advanced']);
const Verification = z.object({
  status: z.enum(['proposed', 'sourced']),
  claims: z.array(Id),
  reviewer: z.enum(['yao', 'claude', 'codex']).nullable(),
}).strict();

const PlayerTraits = z.object({
  quickness: Edge, size_length: Edge, strength: Edge,
  strong_hand_handle: Edge, weak_hand_handle: Edge,
}).strict();
const Matchup = PlayerTraits.partial().strict();
const AttackerThreat = z.enum(['none', 'streaky', 'reliable']);
const Player = z.object({
  id: Id, role: Side, team: Id, strong_hand: Hand,
  traits: PlayerTraits, shooting_threat: AttackerThreat.optional(),
}).strict();
const Scenario = z.object({
  schema_version: z.literal(1), id: Id, start_state: Id,
  ruleset: z.literal('nba'), players: z.array(Player).min(2),
}).strict();

const Spot = z.enum([
  'check_top', 'top', 'top_left', 'top_right', 'left_wing', 'right_wing',
  'left_elbow', 'right_elbow', 'left_block', 'right_block', 'rim',
  'left_baseline', 'right_baseline',
]);
const Facing = z.enum(['rim', 'ball_handler', 'on_ball_defender', 'left', 'right']);
const Stance = z.enum(['triple_threat', 'low', 'balanced', 'upright', 'running', 'airborne']);
const Weight = z.enum(['heels', 'balanced', 'toes']);
const Hands = z.enum(['down', 'quiet', 'active', 'reaching']);
const Momentum = z.enum(['still', 'left', 'right', 'forward', 'backward']);
const BallPosition = z.enum(['high', 'low', 'protected', 'loose']);
const BallStatus = z.enum(['check', 'triple_threat', 'live_dribble', 'gathering', 'picked_up', 'in_flight']);
const LiveRead = z.object({
  distance: z.enum(['close', 'arm_length', 'cushion']).optional(),
  stance_height: z.enum(['low', 'upright']).optional(),
  lead_foot: z.enum(['left', 'right', 'square']).optional(),
  weight: Weight.optional(), hands: Hands.optional(), momentum: Momentum.optional(),
  hip_direction: z.enum(['left', 'right', 'square']).optional(),
  strong_hand: Hand.optional(), ball_position: BallPosition.optional(),
  ball_status: BallStatus.optional(), weight_shift: Momentum.optional(),
  shoulders: z.enum(['left', 'right', 'square']).optional(),
  hips: z.enum(['left', 'right', 'square']).optional(),
  eyes_on_rim: z.boolean().optional(),
}).strict();
const Anchor = z.object({ spot: Spot, facing: Facing, stance: Stance }).strict();
const PlayerState = z.object({ anchor: Anchor, reads: LiveRead }).strict();
const Ball = z.object({
  holder: Id.nullable(), status: BallStatus,
  location: z.enum(['left_hand', 'right_hand', 'dribble', 'flight']).optional(),
}).strict();
const State = z.object({
  schema_version: z.literal(1), id: Id,
  decider: Side, players: z.record(Id, PlayerState), ball: Ball,
  description: z.string().min(1), terminal: z.never().optional(),
}).strict();

const ReadKey = z.enum([
  'ball_handler.distance', 'ball_handler.stance_height', 'ball_handler.lead_foot',
  'ball_handler.weight', 'ball_handler.hands', 'ball_handler.momentum',
  'ball_handler.hip_direction', 'ball_handler.strong_hand', 'ball_handler.ball_position',
  'ball_handler.ball_status', 'ball_handler.weight_shift', 'ball_handler.shoulders',
  'ball_handler.hips', 'ball_handler.eyes_on_rim',
  'on_ball_defender.distance', 'on_ball_defender.stance_height',
  'on_ball_defender.lead_foot', 'on_ball_defender.weight', 'on_ball_defender.hands',
  'on_ball_defender.momentum', 'on_ball_defender.hip_direction',
]);
const ReadValue = z.union([
  z.enum(['close', 'arm_length', 'cushion', 'low', 'upright', 'left', 'right', 'square',
    'heels', 'balanced', 'toes', 'down', 'quiet', 'active', 'reaching', 'still',
    'forward', 'backward', 'high', 'protected', 'loose', 'check', 'triple_threat',
    'live_dribble', 'gathering', 'picked_up']), z.boolean(),
]);
const Reads = z.record(ReadKey, ReadValue);
const Shift = z.object({ when: Matchup, step: z.union([z.literal(-1), z.literal(1)]) }).strict();
const Likelihood = z.object({ base: Tier, shifts: z.array(Shift).default([]) }).strict();
const Terminal = z.enum([
  'finish_open', 'finish_contested', 'shot_open', 'shot_contested',
  'defensive_foul', 'offensive_foul', 'stop', 'steal', 'turnover',
]);
const Outcome = z.object({
  next_state: Id.optional(), terminal: Terminal.optional(),
  likelihood: Likelihood.optional(), poses: Id,
}).strict().refine(o => Number(o.next_state !== undefined) + Number(o.terminal !== undefined) === 1,
  'exactly one of next_state or terminal').refine(
  o => o.terminal === undefined || o.likelihood !== undefined,
  'terminal outcomes in a multi-outcome move require a tier');
const Mechanism = z.enum(['displacement', 'commitment', 'deception', 'recovery', 'contest', 'reach', 'shot', 'finish', 'reset']);
const Move = z.object({
  schema_version: z.literal(1), id: Id, side: Side, from_states: z.array(Id).min(1),
  counters: z.array(Id), reads: Reads.default({}), matchup: Matchup.default({}),
  mechanisms: z.array(Mechanism).min(1), outcomes: z.array(Outcome).min(1),
  explanation: z.string().min(1), poses: Id, level: Level, verification: Verification,
}).strict();

const Joint = z.enum([
  'pelvis', 'chest', 'head', 'left_shoulder', 'right_shoulder',
  'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
  'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
]);
const Vec3 = z.tuple([z.number(), z.number(), z.number()]);
const PoseFrame = z.object({
  at_ms: z.number().int().nonnegative(),
  players: z.record(Id, z.record(Joint, Vec3)),
  ball: z.object({ position: Vec3, holder: Id.nullable(), in_flight: z.boolean() }).strict(),
  planted_feet: z.array(z.string()),
}).strict();
const PoseSequence = z.object({
  schema_version: z.literal(1), id: Id, description: z.string().min(1),
  frames: z.array(PoseFrame).min(2), duration_ms: z.number().int().positive(),
}).strict();

const Source = z.object({
  url: z.string().url(), kind: z.enum(['primary_video', 'coaching_article', 'rulebook', 'interview', 'profile', 'ai_summary']),
  accessed: z.string().date(), evidence: z.enum(['text_read', 'captions_read', 'transcript_read', 'not_read']),
}).strict();
const ResearchClaim = z.object({
  id: Id, claim: z.string().min(1), sources: z.array(Source).min(1),
  agreement: z.enum(['consistent', 'mixed', 'single_source', 'not_assessed']),
  status: z.enum(['proposed', 'sourced']),
}).strict();
```

The brief's “7 traits” means five pairwise edge traits (quickness, size/length, strength, strong-hand handle, weak-hand handle) plus attacker-only shooting threat. Store those two categories separately as above. Player role ids are scenario data; engine APIs resolve role to ids and never bake a 1v1 player count into the renderer. Move reads use typed closed vocabularies; implement each read key's value enum as its own discriminated union in production rather than the compact union shown here, so invalid key/value pairs fail at parse time. `Outcome` needs cross-field move-level validation: one outcome has no tier, every outcome in a multi-outcome move has one. `State.players` must exactly match scenario player ids. YAML state records carry complete live reads explicitly; absence means unknown, not a wildcard.

## 3. Validators, invariants, graph crawler

Use staged validation: (a) YAML parse and Zod per-record checks, (b) referential/index checks over all records, (c) graph rules, (d) coverage simulation through `engine/rules.ts`. Each error includes file, record id, validator id and actionable path; warnings remain in report. Every validator has a small invalid fixture isolating its failure.

Structural validators from the brief: **1** parse every record and validate move-level outcome tier cardinality; **2** resolve all state, move, pose and claim ids; **3** build state→move→outcome adjacency, require each nonterminal destination to have a move for its declared decider on the opposite side, check authored `counters` against actual predecessor outcomes and warn on unannotated reachable counters; **6** require a ball-handler read on every defender move; **7** enforce likelihood on all outcomes when count >1 and forbid it for singleton setup moves; **8** use the fixed terminal valence table and ensure each possession-ending move has at least one adverse outcome for its choosing side, exempting pure setup; **9** forward traverse from scenario start and reverse traverse from terminal/reset nodes to detect unreachable states and dead ends; **10** evaluate every read predicate against every origin state's role-keyed reads; **11** demand at least one read or matchup predicate; **13** sourced moves must link to a claim with at least one actually read source not `profile`/`ai_summary`, with single-source claims reported; **14** principles must reference a governed move plus opposing punishment move; **16** anchors must contain every scenario player exactly once, with valid spot/facing/stance and no shared spot; **17** one bad fixture per check, including tier cardinality and counter mismatch.

Coverage checks **4, 5, 12, 15** initially run as reports in 1a/2, then become gates when `engine/rules.ts` exists in step 3. The coverage tool enumerates reachable windows per spacing subtree, reports shortest and longest paths and early terminal paths, and verifies one alternating path of ≥4 decisions plus each side >=40% of windows. For each declared matchup axis, compare baseline to edge flips with all other values fixed, call the same rules resolver used by the UI, and record concrete changed move ids or tiers; require at least 3 axes to affect attacker windows and 3 to affect defender windows. For Y17, specifically compare quickness defender-edge to attacker-edge and show at least three defender windows changing offered moves or outcome tier. These comparisons are witness reports, not counts alone.

`engine/rules.ts` is a pure function returning eligible moves plus resolved tiers. Match `when` conditions against matchup, apply every matching +/- one shift, clamp ordinal tier index to rare..likely, then sample only in `step` using a seeded PRNG and a documented illustrative tier-weight map. Fixed precedence: there is no separate `works_when`/`weak_when`; reads/matchup govern eligibility, shifts govern outcome likelihood. Test exact boundary clamping and deterministic seeds.

Engine properties: state/anchors resolve to the destination; times are monotonic; segment keyframes do not overlap; both players appear in every segment; ball has exactly one valid location/holder state; spots stay within half court and player volumes do not overlap; segments identify move and side; same seed replays same graph path; `forcedOutcome` can choose each legal outcome. Position bounds and overlap are checked in normalized court coordinates in the renderer mapping, without introducing physics.

Graph crawler: Playwright loads the start scenario and queries buttons by `data-record-id`; for each `(state, move, outcome)` reachable tuple, reset from breadcrumb/state fixture, select the move and force the outcome through a test-only UI adapter, assert animation clock advances, destination state or named terminal appears, record ids resolve, and browser console/page errors remain empty. Visit each state/outcome once, store JSON result plus courtside and top-down screenshots per state. Separately rewind each breadcrumb to check exact state/frame. Keep seeded sampling UI path distinct from forced crawling so random odds do not make coverage flaky.

## 4. Ball-stick rig and one timeline clock

Rig uses pelvis and chest, oversized white head, bilateral shoulder/elbow/wrist, hip/knee/ankle joints; render joint spheres and capsule/line segments. Ball is separate vivid orange mesh and only parented to a hand during held frames. A thin orange or blue foot ring marks role visually. No facial geometry or external models.

Pose files are data, not animation code: each sequence has ordered frames at integer `at_ms`, per-player joint positions in local body coordinates, ball world/court coordinate and holder/flight state, plus planted-foot ids. Sequence endpoints must equal the state anchors after the renderer's deterministic spot transform. For body joints, interpolate positions with linear interpolation for MVP; interpolate facing via shortest-angle interpolation. Do not smooth through foot plants; hold planted ankle position, and report drift under 2 cm as the specified v0 warning. Blend attempt and outcome sequences at a shared boundary, with resolution end exactly matching target anchors.

`render/clock.ts` owns the sole `requestAnimationFrame` loop and a timeline cursor in milliseconds. Play/pause/scrub/speed alter that cursor; a single update samples both players, ball, and all camera controls from the same cursor each frame. Camera views are projections of the same scene state, never separate animation loops. No setTimeout/setInterval. When paused on a state, cursor is at its endpoint; breadcrumbs store timeline id, frame cursor, state id, move and outcome so rewind restores exactly.

## 5. Night court scene

Build geometry procedurally: flat half-court plane, line meshes, hoop/backboard/rim, one lamp post and simple fence/skyline silhouettes only if inexpensive. Use dark green floor roughness ~0.85, matte near-black background, warm point/spot light under one lamp, restrained ambient fill, soft shadow map, white emissive-tinted rig, orange ball, role rings orange/blue. Keep contrast strong enough to read joints without making the scene glossy. Courtside perspective is fixed chest-height orbit target framing both players and hoop; top-down uses orthographic camera; free orbit remains optional and first cut if performance/gate slips.

Reuse sphere/cylinder geometries and materials across all joints; avoid per-frame allocations, shadow casting from only key objects, cap DPR at 1.5, use one renderer/canvas and dispose resources on teardown. Measure frame time and collect screenshots at both fixed cameras on representative low/high keyframe scenes; prioritize stable smooth playback over decorative background detail. Three.js only, no asset loaders.

## 6. Task cards, gates and owners

No calendar deadlines. Every task runs in its Orca worktree with declared owned paths, schema version, research ids, port if dev server is used, and evidence path. No parallel knowledge edits before branch A approval; max two builders plus one reviewer.

### R — Research pass for branch A

Owner: Claude Code; Yao supplies inaccessible video captions; Codex spot-checks claims. May touch `research/` only. Gather defense and offense, including Chinese and English sources, 十字进攻 disposition, and Oliver Xu transcripts or explicit “not read” notes. Each claim records accessed date, source kind and what evidence was read; inaccessible and single-source claims stay proposed. Gate: every branch A move maps to a claim or proposed state; required captions pulled or logged unread; 十字进攻 found or logged not found. Evidence: two topic notes and machine-readable claims YAML.

### 1 — Foundation (brief's 1a)

Owner: Claude Code. May touch schema, validator, fixtures, CI, `AGENTS.md`, docs. Confirm toolchain pins, implement closed schema and staged structural validators; make a good fixture plus isolated bad fixtures. Coverage reports are emitted but not yet gates. Gate: `npm run check` passes good data and rejects each bad fixture with the expected validator id; CI reproduces it. Evidence: CI log and validator report. Kickoff must first restore/protect `IDEAS.md` and seed `DECISIONS.md`; 1a must not recreate either.

### 1b — Scene spike (parallel with 1)

Owner: Cursor. Throwaway scene only, no knowledge/engine coupling. Six readable poses, night court, ball, two rigs, courtside and top-down. Gate: Yao confirms the requested look and every pose reads clearly. Evidence: screenshot pair and 10-second capture. Port and worktree listed on task card.

### 2 — Golden branch

Owner: Claude Code writes; Codex checks cited claims and coverage report; Yao checks basketball content and approves generated playbook. May touch `knowledge/` only after R and 1 gates. Build crowd/weak-hand branch through both sides, including bad decisions, recovery, terminal/reset and grounded offense counters. Gate: all structural checks green; coverage report attached; source status honest; Yao approves both-side playbook. Evidence: playbook, validator output, claim review.

### 3 — Engine

Owner: Codex. May touch `engine/` and engine tests, not schema/knowledge. Implement `rules.ts` first, then `step` (seed or forced outcome), timeline composition and weights. Gate: coverage checks 4/5/12/15 pass, all graph branches and matchup combinations satisfy invariants, deterministic snapshots per branch. Evidence: unit/property report and coverage witnesses.

### 4 — Production renderer

Owner: Cursor; Claude Code reviews. Grow 1b spike into `render/` and `poses/`, consume timelines only. Gate: all declared poses implemented; endpoints, ball continuity, cameras and plant drift checks pass; screenshot grid by state/camera. Evidence: render report and screenshots.

### 5 — State explorer UI

Owner: Cursor UI, Codex engine wiring. Own `ui/` and crawler integration. Buttons include per-outcome tier chips and record ids; reads, breadcrumbs, rewind, perspective, matchup and camera controls. Gate: crawler covers every state/outcome; no console errors; flipping at least three traits changes attacker choices/tiers and three changes defender choices/tiers. Evidence: crawler JSON, screenshots and video.

### 6 — Accuracy pass

Owner: Yao and a hooper friend; Codex converts confirmed corrections to checks, Claude Code updates knowledge. Click every branch from both perspectives. Gate: each side's reads are learned or explicitly confirmed, corrections logged and encoded as checks where practical. Evidence: corrections log and final approval. Friend identity is an unresolved kickoff question; do not invent a reviewer.

## 7. Five biggest risks and first cuts

1. **Basketball claims are thin or asymmetric.** Jrue summary is secondhand; several offense branch moves are proposed; 十字进攻 may be unfindable. Keep unsupported moves visibly draft and narrow branch scope; cut branches B/C before research or defense-side choices.
2. **Graph size and coverage gates conflict with sparse branch A paths.** A steal can terminate early and branch tables mix decisions and outcomes. Report early terminal paths faithfully; add justified recovery branches rather than padding. If needed, cut optional branch B/C, never lower alternation or parity gates.
3. **Pose authoring volume and readability.** Shared attempts plus distinct resolutions multiply animations. Reuse a small procedural vocabulary and compose variations; cut orbit and decorative scenery, not either player or ball continuity.
4. **State schema may be too permissive or too rigid.** Key/value mismatches or missing read values can make eligibility dishonest. Implement key-discriminated read schemas and explicit unknowns; test fixture coverage before bulk authoring. Cut optional read dimensions if truly unused only through a logged schema decision, never change Y ideas.
5. **Browser/render determinism and performance.** Screenshots, multiple views and a single timeline can expose drift, camera mismatch, or flaky crawler state. Use forced outcomes and one clock, deterministic poses, resource reuse. Cut free orbit and slow motion first, then decorative background; preserve courtside/top-down evidence and gates.

## 8. Challenges and missing content

- **Kickoff ordering is inconsistent:** step 6 says research can start alongside duel; build plan R says it starts alongside duel, while the review recommends duel first and research in parallel. Make kickoff 1–3 prerequisites explicit; R can start alongside planning because it writes only research, and 1a waits for Yao's decisions.
- **Step 1a lists `IDEAS.md` and `DECISIONS.md` in one place as pre-existing, but another sentence says 1a splits this brief into repo files.** Kickoff owns the protected Y list and initial decision log; 1a documents them but does not overwrite them.
- **Schema's role model is not yet sufficient for team scaling.** State anchors/read maps should key by player id; reads should compile role aliases to ids from scenario. A closed role enum is acceptable for v0 but future team roles need a deliberate schema version bump.
- **“7 traits” needs explicit counting:** five matchup edge traits plus one attacker shooting threat, with strong-hand knowledge separate. The plan keeps this exact v8 interpretation.
- **Likelihood shifts are illustrative, not calibrated.** The UI must say so, and no tier should be presented as a measured percentage. A seed makes a path reproducible, not empirically valid.
- **Basketball logic gaps:** the defender's opening “arm's length guard” and the crowd/balanced/sag spacing selection are described in multiple places as one or two moves; authoring should clarify whether spacing and force are a single decision or composable buttons while retaining defender choice. The listed branch A can be shallow on clean steal; coverage must document early terminals while preserving failure/recovery in other paths. Shot/foul terminals and the specified NBA rules need explicit rule references in research, especially gather/travel, carry, verticality, legal guarding position, charge/restricted area. “Hip check” wording risks teaching illegal contact; define it as legal torso positioning and retain foul outcomes for late/illegal contact. Avoid asserting a reach is always wrong; encode it as a failure option with situational costs, consistent with probability framing.
- **Missing UI contract:** terminal outcomes need a named result screen with “make/miss not modeled”; reset needs a concrete state edge; “not modeled yet” should be represented as an explicit terminal/status rather than a missing graph edge.
- **Missing pose contract:** current frame data must define coordinate space and orientation conventions. Use court-local meters, +Y vertical and +Z toward rim; include root transform via anchor spot map so authored poses remain portable.

## Questions for Yao

1. The standalone `IDEAS.md` is absent in this worktree; please ensure the canonical Y1–Y25 file is present and protected at kickoff. The plan uses the brief's unchanged list meanwhile.
2. Should the defender choose spacing (crowd/balanced/sag) and force direction as one compound button or two sequential choices? Both descriptions occur in v8 and affect the number of windows, but the plan preserves both choices.
3. Who is the hooper friend for step 6, and can they review the offense as well as defense?
4. Is the proposed exact dependency baseline acceptable as the initial pin set, subject to Node peer compatibility and a DECISIONS.md record if any pin changes?
5. When a branch is cleanly terminal early (for example a steal), is it acceptable that the ≥4-move alternating path exists in another path of the same spacing subtree, as the review currently states? The plan implements that reading and reports shorter paths.
