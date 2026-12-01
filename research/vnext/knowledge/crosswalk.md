# Legacy crosswalk (W5-K01)

Draft, 2026-11-30. It maps every legacy state (19) and move (34) in `knowledge/` to canonical first-slice ids or to a later module. Legacy ids, records and claim ids are unchanged, and the legacy app keeps running on them (V-1). Conventions and the technique records are in `techniques.md`.

Target kinds:

- **technique**: one or more `t-*` ids, with a variant where it matters.
- **context**: setup or state fields (the context predicates in `techniques.md`), not a technique.
- **window**: the decision window that opens after a technique.
- **outside**: not in the first slice; the module that owns it, and why.

## Corrections applied

Each correction names the handoff source row that requires it. C-1 to C-10 are the "first migration" list in source 22 §7 (its nine items; pivot history and the jab retract share one item there).

| ID | Correction | Source rows |
| --- | --- | --- |
| C-1 | `d-stay-disciplined` splits into hold, small retreat and a separate re-close; jab defense is not one response | src 22 §7; src 19 §8.5 ("Jab defense collapsed into one response"); src 20 A04; src 09 Codex cross-review §3 (hold, hop, pop-back or drop: unresolved, keep all) |
| C-2 | `d-big-retreat` is not an automatic error: it can be suited (non-shooter, quicker attacker) or unsuited (in-range shooter) | src 22 §7; src 09 §5 R6; src 19 §8.3 ("Excessive retreat"); GPT-B:m0102-back |
| C-3 | Crowding with an unknown strong hand, and with a neutral shade, stays a candidate | src 22 §7 |
| C-4 | Record geometry (anatomical foot, chest offset, lane) and the actual hand and exit, not an inverted force-weak foot cue. The USSC/BFC cue conflict is a coordinate ambiguity; efficacy stays unresolved | src 22 §7; src 19 §8.5 row 1; src 09 C4 and the Opus-A addendum; GPT-B's scoped `rc-force-weak-foot-cue` |
| C-5 | `o-cross-back` is a held-ball cross-step with the ball moved in the hands, not a live crossover dribble | src 22 §7; src 19 §8.5 ("Held-ball crossover"); src 09 G2 |
| C-6 | `d-reach` family splits into a hand-only tap and a whole-body lunge; foul and steal are conditional on actual contact, never automatic | src 22 §7; src 20 A04; src 09 §5 R7; GPT-B:m0102-swipe |
| C-7 | Keep the beaten defender's ball hand and momentum at the module boundary; do not collapse every beaten exit into one state | src 22 §7; src 19 §5.2 |
| C-8 | Track pivot and catch history: stationary catch (either foot), no-pivot second-step two-foot landing, heel lift is not pivot loss | src 22 §7; src 09 C1 and §9 item 1; src 19 §8.5 ("Pivot/heel/dribble"); GPT-B addendum on `rc-nba-gather-two-steps` |
| C-9 | No mandatory jab retract before a shot; staggered-base and retract shots are both allowed | src 22 §7; src 19 §8.2 and §8.5 ("Jab shot"); src 20 C08 |
| C-10 | A grounded rise and an airborne contest are different: grounded, D can still push sideways; airborne, he can move his hands but cannot push again until he lands | src 22 §7; src 09 C6; src 19 §8.5 ("Airborne recovery") |
| C-11 | A hold is not full coverage; still feet do not mean a still center of mass | src 20 A04; src 09 §5 R1; src 19 §8.3 |
| C-12 | The rocker is not a double jab and not necessarily an opposite-direction move; it keeps the original pivot | src 20 A04, C09 |
| C-13 | Name exits by the actual lane and contact sequence, not by an alias ("jab and go" means both lanes in different sources) | src 09 G4; src 20 C06; src 19 §8.2 |
| C-14 | A hop's landing is not an automatic safe reset; no ground push in flight | src 20 A04; src 09 §5 R2 |
| C-15 | A loaded deep jab cannot step again with the same foot until unloaded; no instant reversal into a cross | src 09 C5; Codex cross-review §5 in src 09 |
| C-16 | A free foot outside D's front foot is a cue, not a terminal outcome | src 09 C3 |
| C-17 | Separate a legal cutoff (beat him to the spot, take the contact) from contact the defender starts | src 19 §8.5 ("Ball pressure and hip check"); `rc-nba-defender-contact-illegal` |
| C-18 | Keep the defensive-foul re-check (Y-6) and add no charge outcome (Y-11) | src 19 §8.5 ("Foul and scope") |
| C-19 | No jump fake that lands holding the ball in an established-pivot scenario; keep it only as a labeled illegal demonstration | src 19 §8.6 |
| C-20 | No passing or help defense in the 1v1 first slice | src 20 A08 |

## States (19)

| Legacy id | Window | Legacy meaning | Canonical target | Corrections | Scope |
| --- | --- | --- | --- | --- | --- |
| `w-check-ball` | decision, D | ball checked at the top; O in triple threat; D at arm's length, square, one hand high and one low | **context**: the first-slice start. O held, dribble unused, pivot `unknown` (no catch recorded; vNext needs a stationary-catch status: either foot may become the pivot until the first free-foot lift). D: gap arm, shade neutral, stance mid, hands active | C-3, C-8 | first slice |
| `w-crowd-spacing` | setup, D | D has stepped up to crowd range, still square; he picks the force next | **context**: gap crowd, shade neutral, after a `t-def-reclose/step-in` approach. Crowd with a neutral shade stays a candidate | C-3 | first slice |
| `w-crowd-set` | decision, O | crowd, shaded to O's strong side, weight centered | **context**: gap crowd, shade toward O's strong-hand lane, hips open to the weak side, weight balanced, anticipation none. "Forced weak" is D's intent; whether the weak lane is open is a geometry fact | C-4 | first slice |
| `w-crowd-overplayed` | decision, O | as `w-crowd-set`, weight on the toes | **context**: as `w-crowd-set` with anticipation `preload`. "Weight on toes" is an authored, inferred load, not an observation | C-4, C-11 | first slice |
| `w-jab-read` | decision, D | O jabbed at the weak side; D answers | **window** after `t-jab/short` toward J, with J = O's weak side (free foot = weak-side foot, pivot = strong-side foot; pose `bh_jab_weak`). Legacy offers D 3 answers. vNext offers `t-def-hold`, `t-def-retreat` (`micro`, `large`), `t-def-drop`, `t-def-hop-back`, `t-def-lateral`, and a hand tap (P6). O's jab keeps moving while D decides | C-1, C-2, C-6, C-8, C-11 | first slice |
| `w-defender-reaching` | decision, O | D reached on the jab: hands out, weight on the toes | **context** after a D lunge: hands reaching, weight on the toes, gap crowd, anticipation committed. A hand-only tap does not land here. O protects and launches away from the hand (interaction A16) | C-6 | first slice |
| `w-drive-weak` | decision, D | O drives to his weak hand; D slides in front; live dribble | **outside**: M03, first-step battle. Entered from the handoff state of `t-launch-direct` (or `t-launch-cross-step`) toward O's weak side | C-7 | M03 |
| `w-drive-strong` | decision, D | O crossed back to his strong hand; D recovers | **outside**: M03. Entered from `t-launch-cross-step` (legacy `o-cross-back`) | C-5, C-7 | M03 |
| `w-contained` | decision, O | D won the first dribble; O keeps the dribble, weak hand | **outside**: M03, M04, M07 | none | M03 |
| `w-contained-strong` | decision, O | as `w-contained`, strong hand | **outside**: M03, M04, M07 | none | M03 |
| `w-spin-read` | decision, D | O spins off D, ball switching hands; live dribble | **outside**: M04, live dribble | none | M04 |
| `w-dead-dribble` | decision, O | O picked up his dribble; D crowds and traces the ball | **outside**: a held ball with the dribble used, reached only after a live dribble. `t-shot-fake` and `t-shot-held` apply there with dribble status `used`; launches do not (a new dribble is illegal). Pivots are P6. The pivot after a pickup depends on the gather and steps, which legacy does not record | C-8 | M04, M07 |
| `w-defender-beaten` | recovery, D | O has a shoulder past D toward the rim; ball "both", protected | **outside**: M09, defensive recovery. vNext keeps each entry's ball hand and momentum instead of one shared state | C-7 | M09 |
| `w-trailing` | decision, O | D turned and ran but trails O to the rim | **outside**: M09, M10 | C-7 | M10 |
| `w-overrun` | decision, O | D ran past O's stop | **outside**: M07, M09 | C-7 | M07 |
| `w-pullup-read` | decision, D | O stops and rises for a pull-up | **outside**: M07, separation. D's answers reuse `t-def-contest-high-hand` (`grounded`, `rise`, `airborne`) | C-10 | M07 |
| `w-retreat-read` | decision, D | O backs out with a retreat dribble | **outside**: M07. D's answer reuses `t-def-reclose/long` mechanics | none | M07 |
| `w-rim-contest` | decision, D | O goes up at the rim, ball high; D closes from behind | **outside**: M10, finishing | C-10 | M10 |
| `w-far-side` | decision, D | O shields the ball on the far side | **outside**: M10 | none | M10 |

## Moves (34)

### Defense (21)

| Legacy id | From | Legacy meaning | Canonical target | Corrections | Legacy claims |
| --- | --- | --- | --- | --- | --- |
| `d-crowd` | `w-check-ball` | step up from arm's length to crowd, one hand high, one low; gated on a scouted strong hand and a weak-hand handle even or defender edge (F-13) | **context** change: gap arm → crowd (pressure: close), through `t-def-reclose/step-in`. vNext keeps crowding available with an unknown strong hand and with a neutral shade as candidates. The legacy gate stays in legacy | C-3 | `rc-force-weak-hand`, `rc-triple-threat-hands` |
| `d-force-weak` | `w-crowd-spacing` | overguard the strong side, lead hand up (`ps-force-weak`: strong-side foot dropped) | **context**: shade toward O's strong-hand lane, stance stagger, hand. Geometry is recorded separately (D's anatomical foot back, chest offset, lane); "forced weak" is intent. Facing a right-hander, D's right foot back puts his left foot forward on O's right, which is the stagger both USSC and BFC describe (src 09 C4); DECISIONS Q-4 ("drop it back") is unchanged. Legacy outcomes `set` and `overplayed` become anticipation none and preload | C-4 | `rc-force-weak-hand` |
| `d-stay-disciplined` | `w-jab-read` | a small retreat step without opening the hips; hands stay; outcome "held" returns to `w-crowd-set` | **technique**: `t-def-hold` or `t-def-retreat/micro`, then an optional, separate `t-def-reclose`. Legacy folds the return to a crowd set into the move; in vNext that return is its own choice with its own failure (interactions A10–A12). Legacy lists no claims, but `rc-jab-stay-balanced` (added in the branch B/C research pass) and `rc-jab-series` apply | C-1, C-11 | none (`proposed`) |
| `d-big-retreat` | `w-jab-read` | a big step back on the jab, labeled a failure move; ends `not_modeled` ("branch B") | **technique**: `t-def-retreat/large` (or `t-def-drop/deep`). Suited against a non-shooter or a quicker attacker, unsuited against an in-range shooter (A8, A9). It continues into shot and launch rows instead of ending | C-2 | none (`proposed`) |
| `d-reach-at-jab` | `w-jab-read` | lunge a hand at the ball on the jab, a failure move; always ends in `w-defender-reaching` | **split**: a hand-only tap with the base intact is a P6 hand strategy over `t-def-hold` or `t-def-retreat` (legal on the ball); a whole-body lunge is a failure mode (A16). Outcomes are conditional: deflection, steal, a tie-up (not modeled), a foul only for arm or body contact, or nothing if O protects. No automatic "reached" | C-6 | `rc-no-reach` |
| `d-chest-to-chest` | `w-drive-weak` | win the first dribble chest to chest | **outside**: M03 (legal guarding position; meets the `t-launch-direct` handoff) | C-7, C-17 | `rc-win-first-dribble`, `rc-take-contact-legally` |
| `d-beat-to-spot-early` | `w-drive-weak` | give ground and cut off a quicker driver | **outside**: M03 | C-7 | `rc-cushion-vs-quicker`, `rc-legal-guarding-position` |
| `d-hip-check` | `w-drive-weak` | bump the driver's hip; flagged illegal | **outside**: M03, M06. Stays `legality: illegal` (Y-10) | C-17 | `rc-nba-defender-contact-illegal` |
| `d-reach` | `w-drive-weak` | reach at the dribble, a failure move | **outside**: M03, M04. The hand-only versus lunge split applies there | C-6 | `rc-no-reach` |
| `d-swipe-same-side` | `w-drive-weak` | studied swipe up at the low dribble | **outside**: M04 (live-dribble ball pressure) | C-6 | `rc-swipe-exposed-ball`, `rc-jrue-same-side-steal` |
| `d-recover-in-front` | `w-drive-strong` | flip the hips and get back in front after the cross | **outside**: M03, M09. Drop-step mechanics like `t-def-drop`, in a live-dribble context | C-7 | `rc-win-first-dribble` |
| `d-stay-square` | `w-spin-read` | stay square through the spin | **outside**: M04 | none | `rc-no-reach`, `rc-stay-low` |
| `d-jump-the-spin` | `w-spin-read` | step to the spin's landing spot | **outside**: M04 | none | `rc-cushion-vs-quicker`, `rc-legal-guarding-position` |
| `d-reach-spin` | `w-spin-read` | swipe on the spin, a failure move | **outside**: M04 | C-6 | `rc-no-reach` |
| `d-keep-sliding` | `w-defender-beaten` | keep sliding once beaten, a failure move | **outside**: M09 | C-7 | `rc-turn-and-run` |
| `d-turn-and-run` | `w-defender-beaten` | open up and sprint on a pursuit angle | **outside**: M09 | C-7 | `rc-turn-and-run` |
| `d-contest-high` | `w-pullup-read` | contest high; stay down until he leaves the floor | **outside**: M07 (pull-up off the dribble). Technique `t-def-contest-high-hand`: `grounded`, then `airborne` once the shooter is up | C-10 | `rc-contest-vertical` |
| `d-fly-at-shooter` | `w-pullup-read` | leave the feet early, a failure move | **outside**: M07. Technique `t-def-contest-high-hand/airborne`, early: a failure mode (B13) | C-10 | `rc-no-bite-on-fakes`, `rc-contest-vertical` |
| `d-close-space` | `w-retreat-read` | follow him out to arm's length | **outside**: M07. Mechanics as `t-def-reclose/long` | none | none (`proposed`) |
| `d-go-vertical` | `w-rim-contest` | jump straight up at the rim | **outside**: M10. Technique `t-def-contest-high-hand/airborne` | C-10 | `rc-contest-vertical`, `rc-nba-restricted-area-secondary-only` |
| `d-chase-contest` | `w-rim-contest`, `w-far-side` | chase-down contest from behind | **outside**: M09, M10 | C-7 | `rc-jrue-chase-down`, `rc-contest-vertical` |

### Offense (13)

| Legacy id | From | Legacy meaning | Canonical target | Corrections | Legacy claims |
| --- | --- | --- | --- | --- | --- |
| `o-jab` | `w-crowd-set` | short, hard jab toward D's weak-side foot with O's foot on that side; the other foot is the pivot (F-17) | **technique**: `t-jab/short` toward J, with J = O's weak side (pivot = strong-side foot). `t-jab/deep` is new. Legacy implies the pivot through F-17 and the pose but does not record it | C-8, C-13 | `rc-jab-series` |
| `o-drive-weak` | `w-crowd-set`, `w-crowd-overplayed` | attack D's weak-side hip, ball low, ball out before the pivot lifts | **technique**: `t-launch-direct` toward J when the free foot is the weak-side foot (as after `o-jab`; pose `bh_first_step_weak`: left foot steps, right planted, for a right-hander), or `t-launch-cross-step` if the pivot is the weak-side foot. Legacy does not record which. The first `ball-release` is the boundary to M03 (`w-drive-weak`) | C-8, C-13 | `rc-first-step`, `rc-read-before-attack`, `rc-nba-gather-two-steps` |
| `o-cross-back` | `w-crowd-overplayed` | show the weak side, then cross low back to the strong hand; ball out before the pivot lifts | **technique**: `t-launch-cross-step` toward the strong-side lane, which is X when the pivot is the strong-side foot (pose `bh_crossover` keeps the right foot planted, for a right-hander). The ball moves across in the hands, then the first dribble is with the strong hand. **Not a live crossover dribble.** "Show the weak side" is a preceding probe toward J (`t-jab/short`) or a ball or shoulder fake (P6) | C-5, C-8, C-13 | `rc-cross-vs-overplay`, `rc-force-weak-hand`, `rc-nba-gather-two-steps` |
| `o-rip-through` | `w-defender-reaching` | swing the ball low across the body away from D's hands, step past his lead foot, ball down before the pivot lifts | **technique** plus P6: a low rip (ball reposition, P6) then `t-launch-cross-step` or `t-launch-direct`, depending on which foot steps and which lane (not recorded). Interaction A16. Opus-A:m0102-rip-too-close adds a single-source gap trigger for the rip | C-6, C-8 | `rc-rip-through`, `rc-nba-gather-two-steps` |
| `o-shot-fake-pivot` | `w-dead-dribble` | sell the shot, then pivot or step through for a shot | **outside** the first slice (dribble used; reached only after a live dribble): `t-shot-fake`, a P6 pivot, then `t-shot-held`, all with dribble status `used` | C-19 | `rc-shot-fake-vs-riser`, `rc-nba-gather-two-steps` |
| `o-forced-shot` | `w-dead-dribble` | rise over him from where you are | **outside** the first slice: `t-shot-held/immediate` with the dribble used | none | none (`proposed`) |
| `o-pull-up` | `w-contained`, `w-contained-strong` | stop on the dribble and rise | **outside**: M07 | none | `rc-pullup-vs-space` |
| `o-pull-up-overrun` | `w-overrun` | stop short and rise | **outside**: M07 | none | `rc-pullup-vs-space` |
| `o-retreat` | `w-contained`, `w-contained-strong` | two hard dribbles back to reset | **outside**: M07 | none | `rc-retreat-reset` |
| `o-spin` | `w-contained`, `w-contained-strong` | plant into D and spin away | **outside**: M04. Its two `w-contained` pairs are the unreached ones below | none | `rc-spin-when-cut-off` |
| `o-finish-at-rim` | `w-trailing` | two steps after the gather, finish strong | **outside**: M10 | none | `rc-nba-gather-two-steps` |
| `o-far-side-finish` | `w-trailing` | finish on the far side, away from the longer D | **outside**: M10 | none | none (`proposed`) |
| `o-floater` | `w-trailing` | high, soft shot over a longer, closing D | **outside**: M10 | none | `rc-floater-vs-length` |

### Principles (3, for completeness)

| Legacy id | Canonical reading |
| --- | --- |
| `p-dont-reach` | Stays a principle (Y23). In vNext terms it warns against the lunge failure mode, not against every hand action: a hand-only tap at an exposed ball is a separate P6 hand strategy (C-6) |
| `p-stay-down` | Stays a principle. It is the timing cue for `t-def-contest-high-hand`: grounded until the shooter leaves the floor (`rc-no-bite-on-fakes`; C-10) |
| `p-turn-and-run` | Stays a principle; M09 |

The one scenario, `sc-check-ball-1v1` (start state `w-check-ball`), is the first-slice start context described in the `w-check-ball` row.

Pose sequences (35) are legacy renderer authoring. They are approximations for some first-slice techniques (`ps-jab`, `ps-drive-weak`, `ps-cross-back`, `ps-stay-disciplined`, `ps-big-retreat`, `ps-reach-at-jab`, `ps-shot-fake-pivot`, `ps-contest-high`), not motion references (`status.md`).

## The 2 of 87 pairs the crawler never reaches

**Counts** (from BASE-01): 76 explicit outcomes across the 34 moves; 87 (from-state, outcome) pairs, since 5 moves list 2 from-states (`d-chase-contest` +4, `o-drive-weak` +3, `o-spin` +2, `o-pull-up` +1, `o-retreat` +1); 85 edges in the crawler's union.

**The two pairs:**

- `w-contained` / `o-spin` / `spun`
- `w-contained` / `o-spin` / `lost`

**Why.** `o-spin` requires `matchup.ball_hand_handle: attacker_edge`. In `w-contained` the ball is in O's weak hand, so `matchupHolds` (`schema/match.ts`) resolves `ball_hand_handle` to `weak_hand_handle`. The only opener at `w-check-ball` is `d-crowd`, which requires `weak_hand_handle: [even, defender_edge]` and a known strong hand (F-13). Traits stay fixed for a possession, and a reset returns to `w-check-ball` under the same matchup. So every matchup that reaches `w-contained` has a weak-hand handle of even or defender edge, and `o-spin` is never offered there. In `w-contained-strong` the ball is in the strong hand, `strong_hand_handle` can be `attacker_edge`, and both `o-spin` pairs from that state are reached.

**How this was checked** (read-only; no test or knowledge changed). A scratch script outside the repo mirrored the enumeration in `tests/e2e/explorer-crawler.spec.ts`: 3^5 trait edges × 3 shooting threats × 2 scouting states = 1,458 matchups, strong hand fixed right. It used `offered` (`engine/rules.ts`) and `step` (`engine/step.ts`) on `generated/kb.json` from `npm run validate`, and ran a BFS from `w-check-ball` per matchup, following `next_state` and `reset` exactly as the crawler does. Result: 87 authored pairs, 85 reached, all 19 states reached, the 2 missing pairs above. 486 matchups reach `w-contained` (all with `weak_hand_handle` even or defender edge); 486 satisfy `o-spin`'s condition there in isolation (`weak_hand_handle` attacker edge); none does both. The script and its output are in the PR body.

**What it means:** a weak-hand spin out of `w-contained` is authored but unreachable while `d-crowd` is the only opener. It would become reachable only through an opener that admits a weak-hand handle at attacker edge (for example the pending "4 openers" in H-2, PR #24, waiting on Yao). Nothing is changed here; the legacy owner decides.
