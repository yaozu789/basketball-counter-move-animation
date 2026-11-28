# Knowledge spec (schema v2)

Split from brief v8 and updated with `DECISIONS.md`. The schema code is the source of truth: `schema/enums.ts`, `schema/records.ts`, `schema/claims.ts`, `schema/match.ts`.

## The model

A possession is a chain of **decision windows** (states). In each, one role decides (sequential only, R12). A move leads through its **outcomes** to the next state, a terminal, or a reset. The moves offered in that next state are the other side's answers. Like a poker hand tree: every outcome has a likelihood tier, never a certainty, and nothing names a best move.

Knowledge is YAML, **one record per file**: `knowledge/<folder>/<id>.yaml`, folder by type, filename = id.

| Type | Folder | Key fields |
| --- | --- | --- |
| `scenario` | `scenarios/` | `start_state`, `possession` (team), `players` (`id`, `role`, `team`), `ruleset: nba` |
| `state` | `states/` | `decider` (role), `window` (`decision` / `setup` / `recovery` / `reset`), `players` keyed by **player id**, each with its role, anchor and every live read; `ball` |
| `move` | `moves/` | `side`, `name`, `why`, `explanation`, `branch` (openers only), `legality`, `from_states`, `counters`, `reads`, `matchup`, `mechanisms`, `outcomes`, `poses`, `level`, `verification` |
| `principle` | `principles/` | `side`, `rule`, `why`, `followed_by`, `broken_by`, `exploited_by` |
| `pose_sequence` | `pose-sequences/` | `part` (`attempt` / `resolution`), `beats`, per-role tracks of pose ids, ball keys. No numbers (L-8) |

Research claims live in `research/claims.yaml` (`schema/claims.ts`).

## States: anchors and reads

Every state lists, for every player, the role, `spot` / `facing` / `stance`, and **every** live read for that role (L-6: no defaults). Reads a player can see:

- On the ball handler: `strong_hand_shown`, `weight`, `shoulders_hips`, `momentum`, `eyes_on_rim`, plus the ball's `status`, `hand`, `position`.
- On the on-ball defender: `distance`, `position`, `shade`, `weight`, `hands`, `momentum`, `hips`.

Spots are a closed, center-line list in v0 (`top_deep`, `top`, `nail`, `paint`, `rim`; Y-5). The on-ball pair may share a spot; the renderer places the defender by `distance`, `shade` and `position`. Sides (strong/weak) are relative to the ball handler's strong hand.

## Moves: when offered, how likely

- **Offered** when every `reads` condition holds in the current state and every `matchup` condition holds. A condition is one value or a list.
- **Reads are keyed by the role being read** (`ball_handler`, `on_ball_defender`, `ball`), never "attacker"/"defender".
- `ball_hand_handle` in a matchup condition means the handle on the hand the ball is in (from the state's `ball.hand`; `both` uses the weak hand). Schema v2.
- **Tiers**: `rare < unlikely < even < likely`, relative within a move. Every matching shift moves the tier one step; the sum is clamped. A single-outcome move has no tier.
- `legality: illegal` flags a move that is a foul under NBA rules when done as described (Y-10, e.g. a defender-started hip check). It still appears, flagged.

**What a tier means to an author** (so two authors write the same thing):

| Tier | Meaning |
| --- | --- |
| likely | the usual result |
| even | about as common as the usual one |
| unlikely | clearly less common |
| rare | surprising, but you'd see it within a week of pickup |

A tier with no `base_claims` is an **estimate** and shows dotted in the UI and map (L-10).

## Outcomes and endings

An outcome has exactly one of:

- `next_state`;
- `terminal`: `finish_open`, `shot_open` (good for the offense); `finish_contested`, `shot_contested` (neutral); `stop`, `steal`, `turnover`, `offensive_foul` (bad); `not_modeled` (honest exit, no value);
- `reset: defensive_foul`: back to the scenario start to re-check the ball (Y-6). It counts as bad for a defender who causes it.

Make or miss is not modeled (shots end open or contested). Fouls are outcomes only when obvious (Y-13).

## Validators

`npm run validate`. Structural validators block merges from step 1a. Each has a bad fixture in `tests/fixtures/bad/` that must trip it and nothing else.

| ID | Checks |
| --- | --- |
| V01 | Schema, YAML syntax, filename = id, folder = type, duplicate ids, manifest. Schema errors stop the run |
| V02 | Every referenced id exists |
| V03 | Every state an outcome leads to offers a move to its decider. The decider is the other side, except a `setup` window right after the opener (Y-3) or a `recovery` window where the decider has been beaten (Y-1); those must then hand over to the other side. Authored `counters` must match the graph |
| V06 | Every move reads the other role (both sides, L-7) |
| V07 | 2+ outcomes: every outcome has a tier. 1 outcome: no tier. Outcome keys unique |
| V08 | A move that can end the possession has an outcome bad for its side |
| V09 | Every state is reachable, offers a move, and can reach a terminal or reset |
| V10 | A move's reads hold in every one of its `from_states` |
| V11 | Every move has reads or matchup conditions |
| V13 | Claim agreement matches its read, countable sources; `sourced` needs one qualifying claim (Y-2); single-source is flagged |
| V14 | Principle links: followed/broken by its side, exploited by the other |
| V16 | Every scenario player is anchored in every state with the right role; only the on-ball pair shares a spot |
| V18 | Every pose ID in a declared sequence has a definition in the production renderer vocabulary |
| V19 | Attempt vs resolution segments; key beats ascend within the segment |
| V20 | Only openers (moves from the start state) carry a `branch` |

Coverage validators (report only until step 3, then pass/fail; R4): V04 chain depth (≥4 alternating turns per branch), V05 side parity (≥40% per side), V12 matchup matters (≥3 traits per side, ≥2 physical; Y-7), V15 defensive style (≥3 defender windows differ between quickness defender edge and attacker edge). The report lists actual paths and trait flips. V17 (every blocking validator has a bad fixture) is a test.

## Research claims

Each source has a `kind` (`primary_video`, `coaching_article`, `rulebook`, `interview`, `profile`, `ai_summary`) and says what was `read` (`article_text`, `rulebook_text`, `captions`, `transcript_pasted`, `not_read`). `profile`, `ai_summary` and `not_read` never count. `counts: false` (with a note) marks a source that adds no independent support. `agreement` must match the count: 0 → `unread`, 1 → `single_source`, 2+ → `consistent`, or `conflicting` with a `conflict` note.
