# Brief review: merged result (Claude Code + Codex)

Brief: `basketball-counter-engine-v0-build-brief.md` v7. Full debate: `docs/review/Brief_review_debate.md`.
No Y idea is changed. Concerns touching Y ideas are listed as questions for Yao.

## Yao's answers (2026-11-27), folded into brief v8

1. Handle gets a parameter per hand: `strong_hand_handle` and `weak_hand_handle`, each compared attacker edge / even / defender edge. Traits go from 6 to 7.
2. NBA rules.
3. Coarse named spots are enough.
4. Coverage checks reported early, pass/fail from step 3.

## Questions for Yao (answered above)

1. **Weak-hand handle (touches Y13, Y16).** Several rules depend on weak-hand quality ("force weak hand flips when his handle is good with both hands"), but only one `handle` trait exists. Options: add `strong_hand: both`, add a weak-hand rating, or keep 6 traits and leave those rules `proposed`.
2. **Which ruleset is "regular rules" (Y12)?** NBA, FIBA and NFHS differ on gather/travel, closely guarded 5 seconds, and charge/restricted area.
3. **Court placement precision.** Is coarse, repeatable placement (closed spot enum like `top`, `left_elbow`) enough for v0?
4. **Early coverage gates (Y9).** OK for steps 1a/2 to report coverage (chain depth, side parity, trait flips) as evidence, and make it pass/fail once the engine's rules module exists (step 3)? Verification still runs every step; only the timing of these specific checks moves.

## Schema changes (Claude-tagged, so open)

| # | Change | Why |
|---|---|---|
| 1 | Each state gets per-player anchors: `spot`, `facing`, `stance` (closed enums, no numbers). Renderer owns the spot→coordinate map and the curves | Brief has no spatial state, yet invariants need no-overlap, in-bounds, and animation continuity into states reached from several moves |
| 2 | Animation = shared attempt segment on the move + resolution segment per outcome | A swipe that steals and one that misses can't share one animation |
| 3 | Live-read values live on states; moves' outcomes lead to states that differ in reads (e.g. crowd → `set` likely / `overplayed on toes` unlikely). Validator: every `move.reads` satisfiable by its `from_states` | Otherwise reads are decoration: nothing sets the defender's weight |
| 4 | Drop `requires`; eligibility = `reads` only | Two mechanisms for one job |
| 5 | Keep `counters` as an authored annotation; validator checks it matches the graph | It will drift otherwise; graph is the truth |
| 6 | Closed terminal list with fixed offense valence: `steal`, `turnover`, `defensive_foul`, `offensive_foul`, `shot_open`, `shot_contested`, `finish_open`, `finish_contested`, `stop`. Make/miss out of scope, said in the UI | "foul" and "shot" are ambiguous; validator 8 needs valence |
| 7 | Tiers are relative within a move. Shifts are ordinal steps that stack with a clamp, with defined precedence. Remove `works_when`/`weak_when` or compile them into shifts. Single-outcome setup moves have no tier | Absolute `to:` shifts conflict; two mechanisms again |
| 8 | No `decider: both` in v0; window 0 = defender sets up, then attacker decides | No joint resolution model exists; flowcharts are already sequential. Answers open question 4 |
| 9 | Use role ids (`ball_handler.`, `on_ball_defender.`) in reads, not `attacker.`/`defender.` | Clashes with the role enum and the no-hardcoded-sides lint |
| 10 | Claims get `source.kind`; `ai_summary` and `profile` never count toward `sourced` | Jrue claims rest on summyt.app (AI summary); Oliver Xu LinkedIn link is a profile, not a post |

## Engine, validators, UI

- **No "recommended move" anywhere.** Validators 12/15 and the step 5 gate are redefined: a trait matters in a window if flipping it changes the eligible move set or a resolved outcome tier. One pure function in `engine/rules.ts` does eligibility + tier resolution; validator, engine and UI all import it.
- **Engine step API:** `step(state, move, matchup, { seed | forcedOutcome })`. Crawler forces every outcome and visits each (state, outcome) once.
- **Auto-play** has a step budget that ends in "not modeled yet: possession ran long". No invented shot clock.
- **Button chips** show each outcome with its tier (`steal · unlikely`, `beaten · even`), not one summary chip.
- **Chain depth (validator 4):** branch = spacing subtree; needs ≥1 alternating path of ≥4 moves. Report early terminal paths too (branch A swipe → steal ends at 3).
- **Validator timing:** structural checks (1, 2, 3, 6–11, 13, 14) in step 1a; coverage checks (4, 5, 12, 15) arrive with `engine/rules.ts`, before step 3's gate. Reports show the actual trait flips so Yao can eyeball them, not only a count (prevents padding).
- **Charge and picked-up dribble:** add only where branch A needs them.

## Brief process fixes

- **Order conflict:** Kickoff runs the duel before step R; the build plan says R starts "Now" and the duel after R. Recommend: duel first; R can run in parallel since it writes only `research/`.
- **Duplicate setup:** `IDEAS.md`/`DECISIONS.md` are created in kickoff 2/4 and again in 1a. 1a should add only `AGENTS.md` and `docs/*`.
- **Research access:** R's task card must say Yao runs `yt-dlp` for captions, and what happens when a source can't be read. A link is not evidence that an agent read the source.

## Biggest risk

Animation volume: ~15 branch A moves × outcome segments × 2 players. Mitigation: a small procedural pose vocabulary (~15 base poses) composed by data. Branch A renders end to end before B/C get poses.
