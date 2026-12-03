# DECISIONS

The decision log for the v0 build. One line of why per entry. Yao signs off. Any later change to `schema/` adds a line here and bumps `schema_version`.

Sources: brief v8 (`basketball-counter-engine-v0-build-brief.md`), the v8 brief review (`docs/review/Brief_review.md`), the plan duel (`docs/plans/`), and Yao's answers on 2026-11-27.

Y1–Y25 live in `IDEAS.md` and are not changed by anything below.

## Current build priority (2026-11-28)

| # | Decision | Why |
| --- | --- | --- |
| P-1 | Yao will author the replacement state map with ChatGPT and return it in knowledge-spec format or as a table for conversion. Validate the result when it arrives. Pause H-2 through H-4, Branch B/C knowledge, and the tight-distance schema prototype until then. Continue visual work on the left-corner lamp, backboard and hoop, per-player matchup sliders and size/length proportions, and smoother pose playback. Continuous court positions and movement paths and player-volume collision require Yao's separate approval. | Yao's Step 5 feedback, relayed by Builder 1 |

## 1. Seed: v8 brief review (2026-11-27)

| # | Decision | Why |
| --- | --- | --- |
| R1 | Handle splits into `strong_hand_handle` and `weak_hand_handle`, each attacker edge / even / defender edge. 7 traits | Weak-hand rules (Y16) need a weak-hand parameter (Yao) |
| R2 | Ruleset is NBA | "Regular rules" (Y12) needed one rulebook (Yao) |
| R3 | Coarse named court spots, no numbers in knowledge | Enough for v0 and repeatable (Yao) |
| R4 | Coverage checks 4, 5, 12, 15 are reported from step 1a and pass/fail from step 3 | They need `engine/rules.ts`; verification still runs every step (Yao) |
| R5 | Each state has per-player anchors: `spot`, `facing`, `stance` | Invariants need spatial state |
| R6 | A move has an attempt segment; each outcome has its own resolution segment | A steal and a miss can't share one animation |
| R7 | Live reads live on states; `move.reads` must hold in every `from_state` | Otherwise reads are decoration |
| R8 | No `requires` field; eligibility is `reads` plus `matchup` | One mechanism per job |
| R9 | `counters` stays as an annotation, checked against the graph | The graph is the truth; annotations drift |
| R10 | Closed terminal list with a fixed offense value | Validator 8 needs a value per terminal (amended by Y-6 below) |
| R11 | Tiers are relative within a move; shifts are ordinal steps that stack and clamp; a single-outcome move has no tier | Absolute shifts conflict |
| R12 | Windows are sequential; no simultaneous windows in v0 | No joint resolution model exists |
| R13 | Reads and conditions are keyed by role (`ball_handler`, `on_ball_defender`) | Keeps 2v2+ possible |
| R14 | Every source has a `kind`; `profile` and `ai_summary` never count toward `sourced` | Several brief sources were summaries or profile pages |
| R15 | Nothing ranks moves or names a best one; one pure `engine/rules.ts` decides eligibility and tiers for the validator, engine and UI | Answers are conditional (Y18) |
| R16 | `step(state, move, matchup, { seed } \| { forcedOutcome })`; the crawler forces every outcome | Testable, replayable |
| R17 | Auto-play has a step budget that ends as "not modeled yet: possession ran long" | No invented shot clock |
| R18 | Duel first; step R in parallel; step 1a adds only `AGENTS.md` and `docs/*` | Fixes the brief's order and duplicate-setup conflicts |

## 2. Yao's calls from the plan duel (2026-11-27)

| # | Decision | Why |
| --- | --- | --- |
| Y-1 | **Recovery windows are allowed.** A beaten defender gets his own recovery decision, then the attacker decides. Both sides keep deciding until the point of no return (a terminal). Validator 3 allows a guarded defender→defender recovery edge; the next window must be the attacker's, and recovery windows are reported separately in parity and depth | Both sides are decision makers to the end (Y1) |
| Y-2 | **One read, countable source is enough for `sourced`.** Single-source claims are flagged in the report. Build the schema first, then see what's missing | Matches validator 13; the brief's research step 5 wording is superseded |
| Y-3 | **The defender's opener is two choices in a row:** spacing first, then force direction. Validator 3 allows this opener D→D the same way as Y-1 | Yao's call |
| Y-4 | **Strong hand can be revealed.** When the defender knows the attacker's strong hand, it shows on that player's name bar. Matchup panel setting: strong hand scouted / unknown (a setting, not an 8th trait) | Knowing it is the first defensive read (Y16) |
| Y-5 | **Spots start at the center.** v0 starts with the center spots; both sides (left/right) come later | Smallest useful set first (Y4) |
| Y-6 | **A defensive foul = re-check the ball** (back to `w-check-ball`), not a scored terminal. There is no game score | It's not a game; amends R10 |
| Y-7 | **Validator 12 is strict:** at least 3 traits matter per side, and at least 2 of them are physical (quickness, size/length, strength) | Athleticism must change the answer (Y2) |
| Y-8 | **The attacker's "drive weak hand" is offered whenever the defender forces him that way.** His weak-hand handle shifts the tiers; it doesn't hide the move | Removes the flip-table contradiction both plans found (see Q-2 to confirm) |
| Y-9 | **At even quickness, both contain and anticipate moves are offered;** tier shifts decide | Y17 is defined only at the edges |
| Y-10 | **The hip check stays, flagged as illegal** under NBA Rule 12B I(b) when the defender starts the contact, with a foul outcome | Real defenders do it; the app is honest that it's a foul |
| Y-11 | **No charge outcome in v0** | Not needed yet (Yao) |
| Y-12 | **Anticipate mode keeps studied swipes**, with the foul and beaten outcomes more likely against a quicker player | Lee Rose's "don't gamble vs quicker" becomes a tier shift, not a ban |
| Y-13 | **Fouls are called only when obvious**, e.g. clearly using a hand to drag him. Subtle contact is not a foul outcome | Realistic for 1v1 |
| Y-14 | **Default matchup:** all traits even, with a tunable slider per trait | First screen is neutral; Yao tunes from there (see Q-3) |
| Y-15 | **Visible state map**, toggled on/off, in addition to click-through and breadcrumb | All the possible states (Y20) |
| Y-16 | **Step 6 accuracy pass is Yao alone;** no second reviewer | Yao |
| Y-17 | **Repo is public**; `CODEOWNERS` + branch protection on `main` | Branch protection is free on public repos |

## 3. Lead calls (Claude Code, agreed in the duel or uncontested; Yao may veto)

| # | Decision | Why |
| --- | --- | --- |
| L-1 | Vanilla TypeScript UI over plain Three.js. No React, R3F or other UI framework | One clock owns motion; nothing like `useEffect` to ban (both round 2 plans agree) |
| L-2 | Stack: Node 24 LTS, TypeScript 6.0.3, Vite 8.3.8, three + @types/three 0.187.0, Zod 4.6.7, yaml 2.9.1, Vitest 5.1.0, @playwright/test 1.65.0, ESLint 10.14.0, typescript-eslint 8.72.2, Prettier 3.10.0. Exact pins, lockfile, `npm ci`. Verified installable together at step 1a; a pin changes only with a line here | Both round 2 plans adopt it |
| L-3 | States store players by player id; roles resolve to ids | Fits the 2v2+ path (Y10) |
| L-4 | Every outcome has a stable `key` and `label`; every move a `name` and `why` | Forced outcomes and UI chips need stable ids |
| L-5 | `not_modeled` is a terminal value | Y19 honesty needs a real value, not prose |
| L-6 | Every state lists every live read for both players; no defaults | No hidden values satisfying conditions by accident |
| L-7 | Validator 6 is symmetric: every move reads the other role | Both sides are decision makers (Y1) |
| L-8 | Pose sequences in `knowledge/` are beats + pose ids only; numbers live in `poses/`. The rig is hand/foot targets with two-bone IK and a left/right mirror | No numbers in knowledge (R3); a small pose vocabulary |
| L-9 | Reads must be visible on the figure (weight, hands, shade, hips modify the pose); gate 4's screenshot grid is captioned with reads | The product teaches reading cues |
| L-10 | Tier provenance: a likelihood may cite claims; tiers with none are reported as estimates (warning) | Tiers are the most opinionated content (see Q-1) |
| L-11 | Exhaustive enumeration for property tests; no fast-check | The graph and matchup space are finite |
| L-12 | `engine/rules.ts` may be built early (alongside branch A) for report previews; the coverage pass/fail gate stays at step 3 | Earlier feedback, same gate |
| L-13 | Font decided after the scene spike (1b) | Don't add a dependency before it's needed |
| L-14 | Slow motion leaves the cut order | Free with one clock |
| L-15 | Step 2 review is in slices (opener; first exchange; contained subtree; beaten subtree), each a PR with a fixed 4-question checklist | One person reviewing ~30 moves needs structure |
| L-16 | Step 6 corrections: Claude Code fixes the knowledge, Codex writes the check | Corrections become checks (build principles) |

## 4. Questions for Yao (answered: defaults accepted)

Yao, 2026-11-27: "Q1–Q6 feel trivial, continue." **Every default below is accepted** as the decision.

| # | Question | Decision (the default) |
| --- | --- | --- |
| Q-1 | Tier chips without research behind them: show them in a dotted "estimate" style? Keep 4 tiers (likely / even / unlikely / rare)? | Dotted estimate style; 4 tiers |
| Q-2 | Y-8 check: "drive weak hand" is always a button when he's forced weak, and a weak handle only makes it go worse more often. Right? | As Y-8 |
| Q-3 | Trait slider: snap to the 3 values (attacker edge / even / defender edge), or finer steps? Finer steps change the schema, and the brief bans numeric trait ratings | 3 steps |
| Q-4 | Force-weak foot cue: drop the strong-side foot back (US Sports Camps, the brief) or step it forward (Basketball For Coaches)? | Drop it back, as the brief says |
| Q-5 | Agents push with Yao's GitHub token, so admin bypass works for them too. Separate agent account now, or later? | Same token; gap logged here |
| Q-6 | Oliver Xu: nothing attributed to him could be read. A readable post or interview, if you know one | His claims stay draft |

## 5. Step 1a calls (Claude Code, 2026-11-27; Yao may veto)

| # | Decision | Why |
| --- | --- | --- |
| F-1 | Install with npm 11+ (`npm ci`). Node 24 in CI ships it; Node 22.18+ works locally | npm 10.9.8 crashes resolving vitest's optional peers (arborist `edgesOut` bug). Regenerate the lockfile with `npm install --package-lock-only --cpu=wasm32`, then `npm ci`: a plain macOS install drops the `@emnapi/*` entries that Linux CI's `npm ci` requires |
| F-2 | Keep `typescript-eslint` 8.72.2 and `eslint` 10.14.0 despite a moderate minimatch advisory; revisit 2026-12-11 | The fixed versions (8.74.0, 10.16.0) are under two weeks old. Dev-only lint globbing on our own files, no untrusted input |
| F-3 | A defensive foul is `reset: defensive_foul` on an outcome, not a terminal; V08 counts it as bad for the defender | Implements Y-6 without losing "no sure things" for defender moves |
| F-4 | Moves carry `legality: legal \| illegal` | Implements Y-10 |
| F-5 | Claim sources may say `counts: false` with a note; V13 checks `agreement` against the count mechanically | Two links to one text, or a source that doesn't back the specific detail, shouldn't count twice |
| F-6 | Schema errors (V01) stop the run; V11 owns moves with no conditions, V06 skips them | Each bad fixture must trip only its own validator |
| F-7 | V18 blocks any declared sequence pose ID missing from the production renderer vocabulary | The renderer owns pose definitions; validating the exported vocabulary keeps the handoff direct and fixture-independent |
| F-8 | Coverage (V04, V05, V12, V15) runs on a preview of offered-moves and tier logic in `tools/validate/coverage.ts`, replaced by `engine/rules.ts` in step 3 | R4 needs the report from 1a; `engine/` belongs to Codex |
| F-9 | The state map (`npm run map`) shows the default matchup only; trait sliders arrive in the step 5 UI | Avoids a third copy of the rules logic in the map page |
| F-10 | `ui/main.ts` and `index.html` are placeholders so the build and e2e harness run; Cursor replaces them in step 5 | Step 1a must prove Vite and Playwright work |

## 6. Step 2 calls (Claude Code, 2026-11-27; Yao may veto)

| # | Decision | Why |
| --- | --- | --- |
| F-11 | Schema v2: matchup conditions gain `ball_hand_handle`, the handle on the hand the ball is in, resolved from the state (`both` uses the weak hand) | The brief's flip tables condition on "handle on his dribbling hand" (spin, same-side swipe). Without it, one move per hand |
| F-12 | Crowd is offered at any quickness; vs a quicker attacker the blow-by tier goes up and the defender's drive answers switch to anticipate moves. Brief branch A row 1 gated crowd on quickness even or defender edge | Y-9 offers both styles and lets tiers decide; and V15 (Y17) can't pass on branch A if a quicker attacker never reaches it |
| F-13 | Crowd requires a scouted strong hand and the weak-hand handle even or defender edge (Y-8's flip: force weak unless his weak hand is better) | Until branches B and C exist, those matchups have no opener at the start; the coverage report shows it |
| F-14 | Branch A is authored in review slices (L-15). Outcomes leading into a later slice end as `not_modeled` with the slice named in the label | Each slice passes every structural validator on its own, honestly |
| F-15 | A recovered cross back goes to a defender window (`w-drive-strong`) with one move, recover in front, which leads to `w-contained-strong`. Spin, pull-up and retreat are one move each across both contained states; `ball_hand_handle` (F-11) carries the hand. The retreat's reset at the top is `not_modeled` for now | Keeps the attacker-defender alternation (V03) without a per-hand copy of every defender move; the live-dribble reset needs its own states later |
| F-16 | Every "beaten" exit lands in one recovery window, `w-defender-beaten`, with the ball marked `hand: both, position: protected` (in motion). Branch A's remaining `not_modeled` exits: the big retreat on the jab (it becomes branch B) and the retreat's reset at the top | One beaten state keeps the recovery subtree shared; the hand doesn't change any beaten-subtree option |
| F-17 | Yao correction: a jab steps with the foot on the side you jab toward; the other foot is the pivot. The jab never crosses over (that's a cross step). Written into `o-jab` and the offense notes; sent to Cursor for the spike's pose | Yao, 2026-11-28 |
| F-18 | Yao correction: starting a dribble from triple threat, the ball leaves the hand before the pivot foot lifts (NBA Rule 10 XIII(c); `rc-nba-gather-two-steps`). Written into drive weak, cross back and rip through; the spike gets a regression check; step 4 makes it a render invariant on every dribble start | Yao, 2026-11-28: the spike's loop travelled |
| F-19 | Coverage uses `engine/rules.ts` (one rules function for validator, engine and UI; R15). V04 chain depth is now searched per matchup (grouped by identical offered sets), and the report names the witness matchup | The union-of-matchups search reported a path no single matchup allows (Codex, step 3 review) |

## 7. Review and merge automation (Yao, 2026-11-28)

| # | Decision | Why |
| --- | --- | --- |
| G-1 | The Ref bot (Codex) reviews and merges PRs. Yao no longer approves each merge; he checks look and function later from Ref's daily summary | Yao, 2026-11-28: the main design is set, and he'll check function and aesthetics rather than every merge |
| G-2 | Only three things stop for Yao: changes to `IDEAS.md`, anything that changes direction, and step 6 (accuracy pass). Look and UI gates merge and queue their screenshots for him | Yao accepted this split |
| G-3 | The reviewer is always a different model family from the author. The `Author:` line names the family (`Claude`, `OpenAI`, `xAI`, `Composer`), not the tool; `AGENTS.md` has the review table (updated by G-7) | Keeps the cross-model review from the brief |
| G-4 | Builder 2 is retired. Cover is the only stand-in coordinator; Builder 1 is the only lead window | Builder 2 was the manual version of Cover |
| G-5 | When Claude and Codex have both run out, Cover stopped mid-step, so whoever takes over does it mid-step: the lead window when Claude is back first, Cover 2 while both are still out. The only exception to "hand back at a gate" | Yao, 2026-11-28: "auto resume the first one that is ready"; confirmed G-5 explicitly |
| G-6 | Cover 2 (Cursor bot on `composer-2.5`, see G-7) coordinates while Claude and Codex are both out. It opens PRs but never merges; they wait for a different-family review | Yao, 2026-11-28: keep the build going on the Cursor subscription; confirmed G-6 explicitly |
| G-7 | Cursor's model order, never `auto`: build on `gpt-5.6-sol-xhigh`, review `OpenAI` PRs on `cursor-grok-4.5-high`, and switch to `composer-2.5` (Cursor's own model) when those hit their limit. Cover 2 pins `composer-2.5`. When Cursor is out entirely, Codex windows take over `render/`, `poses/` and `ui/`. `Author:` lines name the model family, so Composer never reviews Composer and GPT in Cursor never reviews Codex | Yao, 2026-11-28: Cursor runs its best models first and its own model after they're out (GPT and Grok hit the monthly limit, resetting 2026-12-03, while Composer kept working); ChatGPT takes over Cursor work when Cursor is out. Family rule from Ref's review of PR #21 |
| G-8 | Cover 2 is dropped, reversing G-6. Orca bots can't run on Cursor, and Orca's Grok agent bills to xAI, not the Cursor subscription. While Claude and Codex are both out, the build waits and the resume watcher wakes whichever comes back first | Yao, 2026-11-28: only keep a fallback that runs on a subscription he has |
| G-9 | Cursor windows run the strongest model that fits the card (default `claude-opus-5-5-xhigh`; also `gpt-5.6-sol-xhigh`, `grok-4.7-xhigh`), then `composer-2.5` when Cursor's API models are out. While Claude Code is out, Cursor on Opus reviews `OpenAI` PRs (Claude in Cursor bills to Cursor). Replaces G-7's fixed order | Yao, 2026-11-28: "be flexible with picking the best one to build, can pick opus 5.5" |

## 8. vNext phase (Yao's v0.8 handoff, 2026-11-29)

| # | Call | Why |
| --- | --- | --- |
| V-1 | vNext builds beside the legacy app, never over it. New code lives in `schema/vnext/`, `engine/vnext/`, `render/provider*.ts`, `tools/motion/`, `research/vnext/`; legacy engine, explorer, knowledge and validators stay unchanged until parity and Yao's approval | Yao, 2026-11-29: build on the existing app, preserve code, records, IDs, tests and look; reuse-first (handoff source 24) |
| V-2 | The shared contract is `schema/vnext/contract.ts` with its own `VNEXT_CONTRACT_VERSION` (0.1.0), owned by the coordinator. It does not bump knowledge `SCHEMA_VERSION`; a contract change bumps the contract version and adds a line here | One owner per shared interface; the knowledge schema is not being changed yet |
| V-3 | Motion assets carry a rights status. `private-eval` assets (PhysHOI, NVIDIA License research/evaluation only; SkillMimic) stay outside the repo in `~/dev/bcm-private/` and are loaded into the local lab at runtime. Never committed, bundled or shown in PR evidence. Only `synthetic` and `cleared-public` clips enter the repo | Yao: no unapproved asset redistribution; the repo is public |
| V-4 | Unknown stays unknown: per-foot contact and ball owner have an explicit `unknown`; profile numbers are `Measured` with provenance or `{unknown}`. Fixture profiles are fictional and illustrative | Handoff rule: never convert unknown to false or invent a basketball number to pass a test |
| V-5 | Six workstreams (W1-W6) run as separate PR-sized tasks with the path map in `docs/vnext/contract-01.md`. Concurrency follows the subscriptions available, replacing the kickoff's "max 2 building" for this phase | Yao, 2026-11-29: keep all six streams advancing where work is independent |
| V-6 | `render/provider-types.ts` may `import type` from `schema/vnext/contract.ts` and nothing else under `schema/`. The render import ban stays for every other file and path; `tests/lint/banned.test.ts` proves both sides | The playback seam must use the one shared contract, not a copy (PR #36 review) |
| V-7 | Lab navigation: the legacy render lab gains a "Clip / pair lab" button (opens `/?lab=clip`; the legacy lab's query is not carried over, the clip lab does not read it). The clip lab's Legacy button opens `/render-lab` (it used to fall through to the explorer at `/`). Both labs have an Explorer button to `/`, so the original explorer stays one click away | ChatGPT integration v1 changed lab navigation; independent review asked for it to be declared, and Yao asked to keep the explorer easy to reach |
| V-8 | `ClipPlaybackProvider` returns a source sample exactly (not marked interpolated) when the requested time equals that sample's timestamp; between samples it interpolates as before. Seeks to annotated markers therefore land on measured frames | Deterministic seek to markers (integration v1, tested in `render-lab-pair.spec.ts`) |
| V-9 | Synthetic paired-jab fixtures: W4 (`engine/vnext/world`) is the only legality judge; no second order oracle. Data lives in `tests/fixtures/vnext/paired-jab/`, generated by `tools/motion/paired-jab-fixture.ts` and checked against it by a regeneration test; geometry checks in `engine/vnext/motion/paired-jab-geometry.ts`; admission in `engine/vnext/world/pair-admission.ts`; the lab loads fixtures lazily. `render/figure.ts` gains a read-only `jointPosition` accessor for diagnostics | Independent review of integration v1: rules in one place, owned paths, no 1.4 MB of fixtures in the up-front bundle |
| V-10 | Event provenance at the synthetic admission boundary: only the exact label `authored-synthetic-marker` counts as committed synthetic evidence. `inferred:`, `annotated:`, `source-label:` and `authored:` events keep their own kind, so realized ones are refused as untrusted in a synthetic exchange; unknown, unsupported or blank sources are refused | Inferred contacts must never become legal events automatically (V-4); review of integration v1 reproduced the gap |
| V-11 | No branch may contain the early PR #33 history (`1e7cab2` and descendants, which held private-eval clip measurements) or #38's pre-rewrite head. `ops/history-guard.sh` with `ops/forbidden-history.txt` fails CI on such a branch (checkout uses full history). PR #33 lands only as a squash; the vNext PRs built on its old history (#34-#39) are superseded by the clean integration branch, which carries their reviewed files without their history. Old commits stay viewable on GitHub by SHA: squashing does not erase what was already public | Yao, 2026-11-30: prepare the #33 squash and make sure later branches cannot reintroduce the sensitive commits |
