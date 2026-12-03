# First-slice canonical techniques (W5-K01)

Draft, 2026-11-30, Claude Code worker. Research only. Nothing here is wired into `knowledge/`, the engine, the validators or the renderer; legacy records stay as they are (V-1). Every basketball statement cites a claim or is marked `inference` or `unknown`. Nothing ranks techniques, picks a winner, or gives odds.

Files in this folder:

| File | Holds |
| --- | --- |
| `techniques.md` | canonical technique records (this file) |
| `interactions.md` | bilateral interaction tables |
| `crosswalk.md` | every legacy state and move id mapped to canonical ids, the corrections applied, and the 2 unreached edge pairs |
| `status.md` | status grid, the M01/M02 remaining inventory, the M03–M12 index |
| `evidence.md` | claim index (live `rc-*` ids and M01/M02 packet ids with public sources) and proposed `research/claims.yaml` changes |
| `questions.md` | open basketball-accuracy questions for Yao |

## Scope

First slice = M01 × M02: check ball at the top, 1v1, NBA rules, held ball with an unused dribble and a legal pivot. It runs through the first legal dribble release or the shot release, including the defender movement needed to explain the opening (handoff source 19 §8.1). Live dribble, finishing, passing and help defense are outside it.

## Conventions

- **Roles.** O is the ball handler (`ball_handler`), D the on-ball defender (`on_ball_defender`).
- **Sides.** Feet and hands use anatomical left/right. Lanes are named from O's feet, not from his strong hand:
  - **J lane**: the lane on O's free-foot side, the one a jab threatens.
  - **X lane**: the lane on O's pivot-foot side, reached by a cross-step.
  - Face to face, O's right lane is in front of D's left side.
- **Strong/weak hand is a separate field.** The legacy graph jabs at O's weak side, so there the free foot is the weak-side foot and the pivot is the strong-side foot (pose `bh_jab_weak`: left foot steps, right foot stays planted, for a right-hander). The common coaching default for a right-hander is the mirror, a left pivot and a right-foot jab (Opus-A:m0102-term-jab-foot). The records below hold for either.
- **Ball phase** uses the contract's `BallPhase` (`held`, `dribble-control`, `free`, `unknown`) plus a dribble status (`unused`, `used`). The contract has no dribble status yet (contract request in the PR).
- **Events** use the contract's `EventKind` names (`foot-contact-on`, `foot-contact-off`, `pivot-established`, `pivot-lift`, `ball-release`, `ball-bounce`, `shot-release`). F is the free foot, P the pivot foot. The contract's foot events carry `left`, `right` or `unknown`: F and P become a side once the pivot is known, and stay `unknown` while it is not (legacy records no catch). A sequence gives order, not timing. No durations, distances or rates are adopted anywhere.
- **Variants** are parameters of one technique, written `t-id/variant`.
- **Evidence words**: `rule-text` (an NBA rule as recorded by a read claim; one authority, so single-source by count), `multi-source` (2+ independent read sources), `single-source`, `conflicting`, `inference` (our reasoning, basis named), `unknown`. Agreement between models is not evidence.
- **Claim ids.** `rc-*` live in `research/claims.yaml`. `Opus-A:*`, `GPT-B:*` and `Sol:D*` (source 19's `Sol-discovery:`) are claims from the M01/M02 research packets (not in this repo). `evidence.md` lists each with its public source. "src NN §x" points to the v0.8 handoff source behind a correction.

## Legal frame for every O technique (NBA)

- **Pivot.** After a stationary catch with both feet down, O may use either foot as the pivot; it is fixed once one foot lifts (Opus-A:m0102-rule-pivot-establish). After a one-foot first step and a simultaneous two-foot landing on the second step, neither foot can pivot (GPT-B addendum on `rc-nba-gather-two-steps`; src 09 C1). Legacy states do not record the catch, so the legacy pivot status is `unknown`.
- **Free foot and pivot.** The free foot may move any number of times in any direction. The pivot may not slide or re-plant (Opus-A:m0102-rule-free-foot, m0102-rule-pivot-slide).
- **Dribble start.** `ball-release` before `pivot-lift` (`rc-nba-gather-two-steps`; DECISIONS F-18). The test is the end of the pivot's floor contact. A heel rising while the forefoot stays down is not, by itself, a lift (inference from the rule's lift test; src 09 C1).
- **Shot or pass.** The pivot may lift first, but the ball must leave before the pivot returns to the floor; after a two-foot jump, before either foot returns (Opus-A:m0102-rule-pivot-lift-shot; GPT-B:m0102-shotrule). Once the pivot has lifted, O can no longer dribble or jab again (GPT-B:m0102-shotrule note).
- **Defender contact.** Contact started by D that impedes a face-up holder is a foul. Contact with O's hand while it is on the ball is legal (`rc-nba-defender-contact-illegal`; Opus-A:m0102-rule-hand-on-ball). D has no pivot or step rule while he does not have the ball (src 20 E04).
- **No holding count.** NBA rules have no closely guarded count for this face-up holder (Opus-A:m0102-rule-no-count-nba). Other codes do (Opus-A:m0102-rule-closely-guarded).

## Legal frame and context for every D technique

- D may go to any spot he reaches first without contact and keep moving, but not toward the opponent (`rc-legal-guarding-position`). He may not move into O's path once O's upward shooting motion has started (Opus-A:m0102-rule-shot-motion). Jumping straight up with arms up is legal; leaning in or jumping forward or sideways into the shooter is a foul (`rc-contest-vertical`).
- A held ball (both players' hands firmly on it) is not modeled in v0 (Opus-A:m0102-rule-held-ball).
- **Context predicates** every D record reads (src 19 §6.1; src 21 §3): gap (tight, crowd, arm, cushion, sag), shade (neutral, toward J, toward X; also toward O's strong- or weak-hand lane), stance (parallel or which foot forward), chest and hip orientation, hands (height, side, tracing), pressure (hold, close, yield, restore) and anticipation (none, mental, preload, partial move, full commitment). Force weak, guide to own side, neutral, dynamic and bait are presets built from these. They are not techniques and do not guarantee a lane (src 19 §6.4).

## Technique index

| ID | Name | Role | Family |
| --- | --- | --- | --- |
| `t-jab` | Direct jab (`short`, `deep`) | O | held foot probe |
| `t-jab-hold` | Hold the jab base | O | held foot probe |
| `t-jab-retract` | Retract the free foot | O | held foot probe |
| `t-rocker` | Rocker (forward, back, renewed launch) | O | rocker |
| `t-launch-direct` | Direct launch, free-foot lane | O | drive initiation |
| `t-launch-cross-step` | Cross-step launch, pivot-foot lane | O | drive initiation |
| `t-shot-held` | Held-ball shot from a grounded base | O | shooting |
| `t-shot-fake` | Grounded shot fake | O | deception |
| `t-def-hold` | Hold | D | jab response |
| `t-def-retreat` | Straight retreat (`micro`, `large`) | D | jab response |
| `t-def-drop` | Directional drop step | D | jab response |
| `t-def-hop-back` | Two-foot hop back | D | jab response |
| `t-def-reclose` | Controlled re-close or step-in | D | pressure |
| `t-def-lateral` | Lateral commitment | D | jab response |
| `t-def-contest-high-hand` | High-hand contest (`grounded`, `rise`, `airborne`) | D | contest |

IDs follow the contract's `TechniqueId` pattern (`^t-[a-z0-9-]+$`).

---

## Offense

### `t-jab`: direct jab toward the free-foot side

- **Aliases (labels only):** jab step; drive fake (WABC); 试探步 and 刺探步 (Opus-A:m0102-term-zh, GPT-B:m0102-zh). "Cross jab" and "crossover jab step" name other techniques (Opus-A:m0102-term-cross-jab-meanings).
- **Role and ball phase:** O; held, dribble unused, before and after.
- **Initial support and pivot:** pivot established, or a stationary two-foot catch where the first free-foot lift fixes the other foot as pivot. Not available after a no-pivot second-step landing (legal frame): a jab there would put a lifted foot back down with the ball still held, which is a travel. The lift itself is not: one or both feet may leave the floor for a shot or a pass if the ball is released before either foot returns (NBA Rule 10 XIII(b)(5), as recorded in src 07 §8, which also rules out a held-ball jab from this stop).
- **Goal:** threaten the J lane enough to get information from D's response while keeping the next options open.
- **Variants:**
  - `short` (light): a small step; mass stays over the base, and the free foot stays light enough to step again, retract or shoot. This is the legacy `o-jab` ("short, hard jab").
  - `deep` (loaded): a longer step, mass moving onto the free foot to sell a real launch. Coaches use it to escalate when D does not react (`rc-probe-escalate`). The loaded free foot cannot step again until it is unloaded (src 09 C5).
  - **Free-foot side is fixed by definition:** the jab steps toward the lane on the free foot's own side (F-17). A step across the body is `t-launch-cross-step` or the P6 cross-body probe, never a jab.
  - Ball: kept still in the pocket, or moved outside the stepping leg with the eyes and shoulders. Sources disagree (Opus-A:m0102-jab-ball, GPT-B:m0102-ball).
  - A repeated (double) jab is a P6 combination, not a variant here (GPT-B:m0102-double).
- **Foot and ball sequence:** P planted (`pivot-established`) → F `foot-contact-off` → F `foot-contact-on`, toward J → weight shift (little for `short`, onto F for `deep`; load is inferred, not seen) → hold or the next technique. The ball stays held: no `ball-release`, no `pivot-lift`.
- **Legal preconditions:** legal pivot; the pivot neither slides nor lifts; the ball stays held.
- **Cues D can see:** F's contact point and direction, chest and pelvis moving toward J, shoulders and eyes, ball path, step depth. Not visible: load on F, intent. No known cue reliably separates a jab from a real launch or a shot set-up (GPT-B:m0102-tell, unresolved; src 09 C2).
- **Conditional tactical use:** coaching pairs D's response with an exit. D steps in or doesn't react: continue down J. D backs off: shoot if in range and balanced. D slides or leans to J: cross to X (`rc-jab-series`, `rc-cross-vs-overplay`; Opus-A:m0102-resp-none-go, m0102-resp-retreat-shot, m0102-resp-lateral-cross). These are coaching pairings, not measured results.
- **D responses:** `t-def-hold`, `t-def-retreat`, `t-def-drop`, `t-def-hop-back`, `t-def-lateral`, `t-def-reclose/step-in`, and hand actions (exposed-ball tap, P6). Interactions A1–A9, A16.
- **Counter-counters (O, after D responds):** `t-jab-hold`, `t-jab-retract`, `t-jab/deep`, `t-rocker`, `t-launch-direct`, `t-launch-cross-step`, `t-shot-held`, `t-shot-fake`.
- **Failures:**
  - No reaction and no lane: D's chest still covers J. O learned little and stands in a staggered base (neutral).
  - Overextension (a deep jab, or any jab held too far out): O needs an extra recovery before a shot or a change of direction, and D gains time (`rc-jab-series`; Opus-A:m0102-jab-short; GPT-B:m0102-length).
  - Ball exposed low or outside the leg: a D tap or deflection becomes possible (Opus-A:m0102-jab-ball; `rc-swipe-exposed-ball`).
  - Rule failure, shown only as a labeled illegal demonstration: the pivot slides, or lifts with the ball still held and no shot or pass, which is a travel.
- **Recovery:** `t-jab-hold` or `t-jab-retract` back to a balanced base with the same pivot and the dribble unused, then a new probe or another technique.
- **Handoff state:** held, dribble unused, same pivot; staggered base with F forward on the J side; F load labeled `light` (`short`) or `loaded` (`deep`) as authored, not measured.
- **Motion reference:** none. W2 has no held-ball jab clip (handoff START-HERE: held jab references still missing). Legacy pose `bh_jab_weak` is an authored renderer pose, not a reference.
- **Claims:** `rc-jab-series`, `rc-probe-escalate`, `rc-read-before-attack`, `rc-cross-vs-overplay`, `rc-pullup-vs-space`, `rc-swipe-exposed-ball`; Opus-A:m0102-term-jab, m0102-term-jab-foot, m0102-jab-short, m0102-jab-length, m0102-jab-weight, m0102-jab-sell, m0102-jab-ball, m0102-rule-free-foot, m0102-rule-pivot-establish; GPT-B:m0102-length, m0102-ball, m0102-tell.
- **Evidence status:** mechanics multi-source coaching. "Short" is multi-source; the stated lengths conflict (Opus-A:m0102-jab-length) and none is adopted. Weight placement conflicting (Opus-A:m0102-jab-weight). Tactical pairings multi-source coaching, no measured outcome. Legality rule-text.
- **Unknowns:** step length and load per variant; what D actually reads; whether a short jab moves a disciplined D at all; shot timing from a deep jab.

### `t-jab-hold`: hold the jab base

- **Aliases:** the "count of one" pause (Opus-A:m0102-jab-tempo); hold the probe (GPT-B:m0102-hold-probe).
- **Role and ball phase:** O; held, unused.
- **Initial support:** the staggered base left by `t-jab` (F forward, P planted).
- **Goal:** read D's ongoing response before committing, with every exit still available.
- **Variants:** after `t-jab/short` (light F) or after `t-jab/deep` (loaded F: harder to stay balanced, fewer immediate exits; inference).
- **Foot and ball sequence:** no contact change. The ball stays held; O may move it to protect it and may move his upper body.
- **Legal preconditions:** as `t-jab`.
- **Cues D can see:** O still, ball position, O's eyes.
- **Conditional tactical use:** while D's response is still under way or unclear.
- **D responses:** D continues his current motion, `t-def-reclose` during the pause, `t-def-hold`.
- **Counter-counters:** `t-shot-held/staggered`, `t-launch-direct/continuation`, `t-launch-cross-step`, `t-jab-retract`, `t-rocker` (back phase), `t-shot-fake`.
- **Failures:** D recovers the gap or re-closes during the pause (GPT-B:m0102-hold-probe); an open J lane goes unused; a loaded F held long costs balance (inference).
- **Recovery:** `t-jab-retract` or a new probe. Nothing is lost legally: pivot and dribble intact.
- **Handoff state:** the same staggered base; time has passed and D's action has moved on.
- **Motion reference:** none.
- **Claims:** GPT-B:m0102-hold-probe; Opus-A:m0102-jab-tempo, m0102-jab-reread.
- **Evidence status:** pausing to read is multi-source coaching. No measured duration.
- **Unknowns:** how long a hold stays useful against a re-closing D.

### `t-jab-retract`: retract the free foot

- **Aliases:** pull the jab back; "bring the foot back and shoot" (the jab-and-shoot set-up).
- **Role and ball phase:** O; held, unused.
- **Initial support:** the staggered base left by `t-jab`.
- **Goal:** get back to a balanced base for a shot, a new probe or a reset.
- **Variants:** `full` (back to the starting base), `partial` (part-way, still staggered). Retract-to-shoot is the coached jab-and-shoot form (Opus-A:m0102-jab-shoot-mech).
- **Foot and ball sequence:** F `foot-contact-off` → F `foot-contact-on`, back toward the base. P stays planted and the ball stays held. **Retracting is not required before a shot** (src 19 §8.2 and §8.5; src 20 C08).
- **Legal preconditions:** the free foot may move any number of times; P fixed. In pickup games a "negative step" can draw a travel call even though the rule allows it (Opus-A:m0102-rule-negative-step).
- **Cues D can see:** F moving back, weight returning: it looks like a reset.
- **Conditional tactical use:** D gave ground (shot set-up: `rc-jab-series`); D did not react (reset and probe again); O over-extended.
- **D responses:** `t-def-reclose` (early or delayed), `t-def-hold`, getting a hand ready to contest.
- **Counter-counters:** `t-shot-held/after-retract`, `t-jab` again, `t-shot-fake`. `t-rocker` uses the same reset look to set up a renewed launch.
- **Failures:** retracting while the J lane was open wastes it (Opus-A:m0102-jab-reread); D re-closes and the shot window shuts; the ball is exposed while the base resets.
- **Recovery:** a new `t-jab` or `t-shot-fake`; pivot and dribble intact.
- **Handoff state:** balanced or partly staggered base; held, unused, same pivot.
- **Motion reference:** none.
- **Claims:** `rc-jab-series`; Opus-A:m0102-jab-shoot-mech, m0102-jab-reread, m0102-rule-free-foot, m0102-rule-negative-step.
- **Evidence status:** retract-then-shoot multi-source coaching. Legality rule-text. No rule or source makes the retract mandatory.
- **Unknowns:** whether a full or partial retract is more common before a shot; time from retract to release.

### `t-rocker`: rocker (forward, back, renewed launch)

- **Aliases:** rocker step; jab rocker (M14 Hoops). Not a double jab, and not necessarily an opposite-direction move (src 20 A04).
- **Role and ball phase:** O; held, unused → held (if it ends in a reset or shot set-up) or dribble-control (renewed launch).
- **Initial support and pivot:** legal pivot, from a balanced base or a jab. **The original pivot is kept throughout**; readings that give O a new pivot are rejected (src 20 C09).
- **Goal:** use D's response to an apparent reset (relaxing, or closing back in) to launch back in the original direction (`rc-rocker-step`; Opus-A:m0102-term-rocker).
- **Phases (the variants live inside them):**
  1. `forward`: a `t-jab` toward J, `short` or `deep`. In the NBPA version the lead (free) leg is loaded (Opus-A:m0102-jab-weight).
  2. `back`: mass rocks back toward the start while P stays anchored. Either the free foot draws back (M14's "draw back") or it stays forward while the body rocks; which one is unresolved. The ball stays held; in one version it moves low toward the other side with the shoulders (Sol:D35, Navarro, single-source).
  3. `renew`: F steps toward J again and the ball is released before P lifts. This is `t-launch-direct/renewed`. Other exits from `back`: `t-shot-held/rocker`, `t-launch-cross-step`, `t-jab-hold`, or a reset.
- **Foot and ball sequence:** `forward` as `t-jab` → `back`: F `foot-contact-off` and `foot-contact-on` if the foot draws back, no contact change if only the body rocks → `renew`: F steps toward J, then `ball-release`, then `pivot-lift`. The order of F's landing and the release is not fixed (unknown); release before `pivot-lift` is.
- **Legal preconditions:** P never slides or re-plants during the rock; the loaded free foot unloads before it steps again (src 09 C5); the renewed launch follows the dribble-start rule.
- **Cues D can see:** a forward probe, then a backward rock that looks like a reset or a shot set-up; the ball path.
- **Conditional tactical use:** against a D who sits on the jab-and-go or anticipates (`rc-rocker-step`), or who steps in as O withdraws (src 09 §5 T5). Against a D who neither gave ground nor re-closes, the rocker may gain nothing: if both players are resetting, it has no built-in tempo edge (src 09 §5 T5).
- **D responses:** `t-def-reclose/early` (steps in on the withdrawal), `t-def-reclose/delayed`, `t-def-hold` (waits on the rock), `t-def-retreat`, `t-def-drop`. Interactions A12–A15.
- **Counter-counters:** renew against an early re-close (A12); shoot against a genuine retreat (A15); stop and reset against a hold (A13).
- **Failures:** D holds, so the rock costs time and finds no lane (neutral or worse for O); the renew comes after D has already braked; the ball is exposed during the rock (Navarro's low path can meet D's hand: Sol:D35 limit). Illegal demonstrations: the pivot moves during the rock, or lifts before the release on the renew.
- **Recovery:** stop at `back`: hold, retract fully, probe again or shoot. Pivot and dribble stay intact until a ball release.
- **Handoff state:** after a renew: dribble-control, O moving toward J, and D's forward or braking motion recorded as it is (not reset). Otherwise held and unused, at a balanced or staggered base.
- **Motion reference:** none. No held-ball rocker clip exists for W2 (START-HERE).
- **Claims:** `rc-rocker-step`; Opus-A:m0102-term-rocker, m0102-jab-weight; GPT-B's scoped `rc-rocker-step` and the addendum adding M14 Hoops as a second instructor; Sol:D35.
- **Evidence status:** the shared forward–back–go sequence is multi-source (NBPA, M14 Hoops); each version's specific cues are single-source; tactical use is coaching opinion; no measured outcome. Live `rc-rocker-step` says `single_source`; `evidence.md` proposes the upgrade.
- **Unknowns:** whether the free foot draws back; how loaded each phase is; time to push off; how often D re-closes on the rock.

### `t-launch-direct`: direct launch down the free-foot lane

- **Aliases:** direct drive, same-side drive, straight drive, 顺步突破 (Opus-A:m0102-term-direct-drive; GPT-B:m0102-zh); Krause's "direction-foot direct drive" (Opus-A:m0102-epf-krause). "Jab and go" means this only in Hyman's and Wootten's usage; NBPA's "Jab & Go" goes the other way (Opus-A:m0102-term-jab-and-go; GPT-B:m0102-go-name). Labels name the exit lane.
- **Role and ball phase:** O; held, unused → dribble-control. The first `ball-release` is the module boundary.
- **Initial support:** legal pivot with F on the J side: a balanced base, after a short jab, after a deep jab, or the rocker's renew.
- **Goal:** get head and shoulders past D on the J side with the ball protected, before D seals J (`rc-first-step`).
- **Variants:**
  - `from-base`: no probe first (a jab is optional: GPT-B's scoped `rc-first-step`).
  - `after-short`: F steps again.
  - `continuation`: after a deep jab, release the ball while P is still down and let P follow, rather than re-stepping the loaded foot (src 09 §5, "Long jab; T2 direct").
  - `renewed`: the rocker's third phase.
  - Line: straight at D's J-side shoulder or hip, not wide, so D cannot recover laterally (Opus-A:m0102-jab-go-straight).
- **Foot and ball sequence:** F `foot-contact-off` → F `foot-contact-on` toward J, unless F is already planted forward (`continuation`). Separately, `ball-release` (first dribble) → `pivot-lift`, with `ball-bounce` after the release. `ball-release` before `pivot-lift` is the one strict invariant (the dribble-start rule). F's landing relative to the release is variant-specific: in `continuation` F is down before the release (src 09 §5, "Long jab; T2 direct"); in `from-base`, `after-short` and `renewed` the order is unknown, and either order is legal because the rule constrains only P. Where `ball-bounce` falls relative to F's landing and `pivot-lift` is unknown too. The dribble hand is usually the one on the drive side, with the off arm protecting (`rc-first-step` names the off arm; no read claim names the hand: inference).
- **Legal preconditions:** the dribble-start rule (`rc-nba-gather-two-steps`; F-18). After the release, O may not charge into a D who has legal guarding position (`rc-nba-dribbler-contact`, `rc-legal-guarding-position`).
- **Cues D can see:** F extending with the chest following; the ball pushed out; P's heel rising (not itself a lift).
- **Conditional tactical use:** the J lane is not sealed: D held while a quicker O is close, D stepped in or re-closed toward O, or D's weight went back or sideways (Opus-A:m0102-resp-none-go, m0102-resp-balance-drive; src 19 §8.3).
- **D responses:** at the boundary, `t-def-lateral`, a `t-def-drop` already under way, or a `t-def-hold` that already seals J. After the boundary the contest belongs to M03 (slide, cut off, beat to the spot, reach).
- **Counter-counters:** M03 (first-step battle), after the boundary.
- **Failures:** D already seals J with legal position, so O is contained at the first dribble, or commits an offensive foul if he causes the contact (`rc-nba-dribbler-contact`); a wide, rounded line lets D recover (Opus-A:m0102-jab-go-straight); the ball is exposed at the release (tap or steal, M03). Illegal demonstration: P lifts before the release (travel).
- **Recovery:** before `ball-release`, if P has not lifted, O can stop and stay held (`t-jab-hold`, `t-jab-retract`). After it, the dribble is live and recovery belongs to M03 and M04 (retreat dribble, change of direction) or M07 (pick up, pull up).
- **Handoff state (to M03):** dribble-control; first bounce pending or done; O's momentum toward J and his ball hand recorded; D's position, momentum and hips recorded as they are, not collapsed into one "beaten" state (src 22 §7; src 19 §5.2).
- **Motion reference:** none for the held-ball launch. Legacy pose `bh_first_step_weak` is authored.
- **Claims:** `rc-first-step`, `rc-read-before-attack`, `rc-jab-series`, `rc-probe-escalate`, `rc-nba-gather-two-steps`, `rc-nba-dribbler-contact`, `rc-legal-guarding-position`; Opus-A:m0102-term-direct-drive, m0102-jab-go-straight, m0102-epf-krause, m0102-rule-dribble-start, m0102-resp-none-go, m0102-resp-balance-drive; GPT-B:m0102-go-name.
- **Evidence status:** mechanics multi-source coaching. Legality rule-text. Krause's first-step versus hip-contact comparison is single-source coaching opinion. One study timed first-foot landings in a prescribed direct-drive task (Opus-A:m0102-margin-xing; src 09 §8 S37): single-source, and not a release time. No measured success rate.
- **Unknowns:** dribble hand by context; release timing relative to F's landing; how close D must be to contain it.

### `t-launch-cross-step`: cross-step launch to the pivot-foot lane

- **Aliases:** crossover-step drive; cross-step; "jab and cross(over)" in Wootten's, Hyman's and Krause's usage (the FIBA Europe glossary defines jab-and-cross the other way: Opus-A:m0102-term-jab-and-cross, GPT-B:m0102-cross-gloss, conflicting); legacy "cross back" (`o-cross-back`); 交叉步持球突破.
- **What it is not:** a live crossover dribble (the ball is held during the step: src 19 §8.5; src 22 §7); the P6 held cross-body probe (NRBA's "cross jab"); the live-dribble "cross jab" (Opus-A:m0102-term-cross-jab-live).
- **Role and ball phase:** O; held, unused → dribble-control.
- **Initial support:** legal pivot; F unloaded or able to unload. After a deep jab F must unload first, so the cross is slower; it is never an instant reversal (src 09 C5 and the Codex review §5).
- **Goal:** attack the X lane after D has moved toward, or committed to, J.
- **Variants:** from a base, after a short jab, after a deep jab (slower). Ball path low, below the knee, or higher when the low route is covered; a below-knee transfer is not compulsory (src 09 §5 T4).
- **Foot and ball sequence:** F `foot-contact-off` → F crosses in front of the body toward X → F `foot-contact-on` past D's X-side foot. The body turns about the fixed pivot while the held ball moves across to the side away from D. Separately, `ball-release` with the far hand (Opus-A:m0102-term-crossover-step) → `pivot-lift`. `ball-release` before `pivot-lift` is the one strict invariant (the dribble-start rule). F's landing relative to the release is unknown in every variant: none of the cited sources fixes it, and the rule constrains only P.
- **Legal preconditions:** the dribble-start rule. Moving the ball across in the hands is neither a dribble nor a crossover. Clearing D's arm with an elbow or a push is illegal (src 20 C03; Sol:D20 limit). After the release, `rc-nba-dribbler-contact` applies.
- **Cues D can see:** F unloading and crossing, the ball swinging across, a shoulder dip.
- **Conditional tactical use:** D slid, leaned or overcommitted toward J (`rc-cross-vs-overplay`; Opus-A:m0102-resp-lateral-cross, m0102-jab-cross-mech). The opposite drive helps only while D's return is slower than O's legal cross (GPT-B:m0102-slide, inference).
- **D responses (at the boundary):** brake and push back toward X; drop or open toward X; turn and run if beaten (M09).
- **Counter-counters:** M03.
- **Failures:** D was not committed (square, or already returning), so O crosses into a covered X lane and is contained or charges (feasible but unfavorable, kept); the ball sweeps through D's active hand (deflection); a slow cross out of a loaded deep jab. Illegal demonstrations: P lifts before the release; an arm clearance.
- **Recovery:** before the release, O can stop and keep the ball held; F now sits on the X side, and the pivot is unchanged. After it, M03.
- **Handoff state (to M03):** dribble-control; ball in the far hand (recorded); O's shoulder relative to D's hip as observed; D's momentum toward J recorded, since that is why the cross may work.
- **Motion reference:** none. Legacy pose `bh_crossover` is authored (ball low, right foot planted).
- **Claims:** `rc-cross-vs-overplay`, `rc-jab-series`, `rc-first-step`, `rc-nba-gather-two-steps`; Opus-A:m0102-term-crossover-step, m0102-jab-cross-mech, m0102-resp-lateral-cross, m0102-term-jab-and-cross, m0102-term-cross-jab-live, m0102-epf-krause; GPT-B:m0102-slide, m0102-cross-gloss; Sol:D20.
- **Evidence status:** mechanics multi-source coaching; naming conflicting; legality rule-text; tactical use multi-source coaching; no measured outcome.
- **Unknowns:** how far D must commit before the cross gains anything; choice of ball path against D's hands; F's landing relative to the release.

### `t-shot-held`: held-ball shot from a grounded base

- **Aliases:** shot from triple threat; jab and shoot (after a jab); rocker shot.
- **Role and ball phase:** O; held, unused → free at `shot-release`, which ends the module.
- **Initial support:** legal pivot, from a balanced base, a retracted base, a staggered jab base or the rocker's back phase.
- **Goal:** a balanced, in-range release before D's hand can affect it.
- **Variants:**
  - `immediate`: no probe, when D gives space or is out of position (`rc-pullup-vs-space`).
  - `after-retract` (Opus-A:m0102-jab-shoot-mech).
  - `staggered`: from the jab base without retracting. The rule allows it; whether it suits a given shooter needs checking (src 19 §8.5, "Jab shot").
  - `deep-loaded`: from a deep jab; timing unresolved (src 19 §8.5).
  - `rocker`: from the rocker's back phase.
  - Jump shot or set shot; both are legal under the release rule below.
- **Foot and ball sequence:** shooting motion starts (the ball moving upward marks its start for contact purposes: Opus-A:m0102-rule-shot-motion) → feet may leave (`foot-contact-off` for both, `pivot-lift` allowed) → `shot-release` before P (or, after a two-foot jump, either foot) returns.
- **Legal preconditions:** the shot exception (Opus-A:m0102-rule-pivot-lift-shot; GPT-B:m0102-shotrule). Landing while still holding the ball after leaving the floor is a travel. D may not move into O's path once the upward motion has started.
- **Cues D can see:** the ball rising, eyes up, knees bending. The early cues match a shot fake; telling them apart is unresolved (GPT-B:m0102-tell).
- **Conditional tactical use:** D gave ground (retreat, drop or hop) and O is in range and balanced (`rc-jab-series`, `rc-pullup-vs-space`; Opus-A:m0102-resp-retreat-shot); D's hand is low ("hands down, man down", Y23; `rc-triple-threat-hands`). Range and shooting threat are matchup facts (legacy `shooting_threat`).
- **D responses:** `t-def-contest-high-hand` (`grounded`, `rise`, `airborne`); a late `t-def-reclose/long` (closeout).
- **Counter-counters:** none inside the slice after the release (make or miss is not modeled).
- **Failures:** a contested or blocked release (D's hand arrives in time); an off-balance shot from an overextended base; a shot started into a close D with a high hand (feasible but unfavorable, kept). Illegal demonstrations: P returns before the release; landing with the ball.
- **Recovery:** before P lifts, O can stop the motion, which turns it into `t-shot-fake`. After P lifts, only a shot or a pass remains, and passing is outside 1v1.
- **Handoff state (module exit):** `shot-release`, ball free. Open or contested is an authored label (legacy terminals `shot_open` and `shot_contested`), with D's contest variant and landing state recorded.
- **Motion reference:** none from a held stagger. W2's only shot clip is private-eval (BASE-01, D0 reproduction); whether it fits a held-ball triple-threat shot is not assessed here.
- **Claims:** `rc-pullup-vs-space`, `rc-jab-series`, `rc-triple-threat-hands`, `rc-contest-vertical`, `rc-nba-gather-two-steps`; Opus-A:m0102-rule-pivot-lift-shot, m0102-jab-shoot-mech, m0102-resp-retreat-shot, m0102-rule-shot-motion; GPT-B:m0102-shotrule, m0102-back, m0102-tell.
- **Evidence status:** legality rule-text; "shoot when he gives space" multi-source coaching; the staggered-base shot is allowed by the rule, but no read coaching source for it was checked here (unknown). No shot-quality model.
- **Unknowns:** how often shooters use a staggered base versus a retract; release time from each base; contest reach needed (W1 profiles; handoff F contract).

### `t-shot-fake`: grounded shot fake

- **Aliases:** pump fake, shot fake; 瞄篮 / 上举假动作 (`rc-shot-fake-vs-riser` note).
- **Role and ball phase:** O; held, unused, before and after.
- **Initial support:** legal pivot, any base.
- **Goal:** get D to rise, lean forward or leave the floor, then launch past or shoot while D cannot contest in time (`rc-shot-fake-vs-riser`).
- **Variants:** `ball-and-eyes` (ball to the shot pocket, eyes up) or `full` (with knee extension), at real shot tempo (Opus-A:m0102-jab-tempo). Head, shoulder and weight-shift fakes and the shimmy are separate P6 techniques; fixed shoes do not mean a still center of mass (src 09 C8).
- **Foot and ball sequence:** the ball rises and hips and knees flex and extend, with no `shot-release` and no `pivot-lift`; the ball returns to the pocket; both feet stay down (P's heel may rise).
- **Legal preconditions:** P must not lift. If it does, O must shoot or pass before it returns and can no longer dribble or jab (GPT-B:m0102-shotrule). A jump fake that lands holding the ball is a travel and appears only as a labeled illegal demonstration (src 19 §8.6). How the shooting-motion contact rule treats a fake that is never released was not checked here (unknown).
- **Cues D can see:** the same early cues as a real shot (GPT-B:m0102-tell, unresolved). The pump-fake inhibition experiment (PLOS ONE, doi 10.1371/journal.pone.0332823) is task evidence about stopping a jump, not a timing rule for this app; no number from it is adopted (src 20, F audit).
- **Conditional tactical use:** D is close and eager with a high hand, or loaded to jump; O is a credible shooter (a fake from a non-shooter may not move D: inference).
- **D responses:** `t-def-contest-high-hand/grounded` (stays down: `rc-no-bite-on-fakes`), `/rise` (straightens while grounded), `/airborne` (bites). Interactions B10–B12.
- **Counter-counters:** D in the air: `t-launch-direct` or `t-launch-cross-step` past him, or a shot after he has passed or landed (legacy `d-fly-at-shooter`, "he waits you out"). D rising while grounded: launch while D lowers again. D staying down: shoot anyway, fake again, or jab (the balanced-defense notes record Coach Princeton saying a good shot remains).
- **Failures:** D stays down and O's own base got worse (no gain); a fake that is too slow or too high gives D time; the ball is exposed overhead; P lifts (forced shot or travel).
- **Recovery:** back to triple threat, pivot and dribble intact; probe again.
- **Handoff state:** held, unused, same pivot; D's state (grounded, rising, airborne, landing) recorded, since that is why the next action may work.
- **Motion reference:** none.
- **Claims:** `rc-shot-fake-vs-riser`, `rc-no-bite-on-fakes`, `rc-closeout-fly-by`, `rc-contest-vertical`; Opus-A:m0102-jab-tempo, m0102-resp-no-rise; GPT-B:m0102-shotrule, m0102-rise, m0102-tell.
- **Evidence status:** "a fake gets an eager D up" is multi-source coaching; legality rule-text; timing is task evidence only.
- **Unknowns:** what makes a fake credible to a given D; how a never-released fake is treated by the contact rule.

---

## Defense

### `t-def-hold`: hold

- **Aliases:** stay down; "barely move" (Opus-A:m0102-resp-pop-back); part of legacy `d-stay-disciplined`.
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet planted in the current stance, at any gap and shade.
- **Goal:** keep both lanes and the shot covered without giving O information or committing, when D's current gap and chest already cross the threatened route (GPT-B:m0102-hold, inference).
- **Variants:** square or staggered. Hands: tracing the ball; high hand on the jab or ball side (USA Basketball: Opus-A:m0102-resp-drop-step); one high and one low (Opus-A:m0102-hands-high-low, conflicting on which hand). Weight may shift while the feet stay.
- **Foot and ball sequence:** no `foot-contact-off`; weight and hands may move.
- **Legal preconditions:** legal. A hand-only touch on the ball is legal; on the arm or body it is a foul.
- **Cues O can see:** D's feet still, his hands, his chest centered or shaded.
- **Conditional tactical use:** a shallow jab that does not threaten D's front foot and hip (src 19 §8.3, row 1); a tight half-body overplay where O's free foot is not outside D's front foot (Paye: Opus-A:m0102-overplay-half-body, m0102-jab-pullback-tight, single-source); an in-range shooter, where any retreat concedes a shot (Opus-A:m0102-resp-retreat-shot).
- **Feasible but unfavorable (kept):** a credible close-range launch from a quicker O: a hold can lose the first step (src 19 §8.3, owner insight); a deep jab landing outside D's front foot (a cue, not an automatic blow-by: src 09 C3).
- **O responses:** `t-jab/deep`, `t-rocker`, `t-launch-direct`, `t-shot-held` (if D's hands are low), `t-shot-fake`, `t-jab-hold`.
- **Counter-counters:** answer a real launch with `t-def-lateral` or `t-def-drop`; contest a shot with `t-def-contest-high-hand`; stay down on a fake.
- **Failures:** late against a real launch, so O gets head and shoulders past (M03; beaten or partly beaten); feet still but weight on the wrong side (a still foot does not mean a still center of mass: src 19 §8.3, src 09 §5 R1); hands drifting into a lunge.
- **Recovery:** start `t-def-lateral` or `t-def-drop` from the hold; if beaten, M09 (turn and run, `rc-turn-and-run`).
- **Handoff state:** unchanged position; D's hands and weight recorded.
- **Motion reference:** none. No paired defender reference exists (START-HERE).
- **Claims:** `rc-jab-stay-balanced`, `rc-balanced-stance`, `rc-triple-threat-hands`, `rc-low-hand-on-ball`, `rc-no-reach`, `rc-jab-series`, `rc-turn-and-run`; Opus-A:m0102-resp-dont-chase, m0102-resp-footwork-conflict, m0102-overplay-half-body, m0102-jab-pullback-tight, m0102-tight-tradeoff, m0102-hands-high-low, m0102-resp-pop-back, m0102-resp-drop-step; GPT-B:m0102-hold.
- **Evidence status:** "don't chase every probe" is multi-source coaching. When a hold covers enough is inference; no measured cutoff exists (GPT-B:m0102-hopcutoff, unresolved). No source ranks the responses; the comparison is conflicting and unresolved (src 09, Codex cross-review §3).
- **Unknowns:** the jab depth or threat at which a hold stops covering J; hand assignment.

### `t-def-retreat`: straight retreat (`micro` or `large`)

- **Aliases:** give ground, back off, sag (`large`); "pop back" is an alias candidate for `micro` (unresolved, below); 后撤步, retreat step (Opus-A:m0102-term-zh).
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet down in the current stance (square or staggered), at any gap. No pivot rule applies to D without the ball (src 20 E04).
- **Variants:**
  - `micro`: a small, square give of ground without opening the hips; one foot then the other, never both off the floor.
  - `large`: a big step or steps back; legacy `d-big-retreat`.
  - **Pop-back:** its foot pattern (one-foot step or two-foot hop) is not established, so it stays an alias candidate between `t-def-retreat/micro` and `t-def-hop-back` until a contact sequence is verified (src 20 A04; src 22 §7).
- **Goal:** `micro` adds reaction space against a credible jab while keeping both lanes and a contest; `large` buys drive time on purpose and concedes shot space (GPT-B:m0102-back, inference).
- **Foot and ball sequence:** back foot `foot-contact-off` → `foot-contact-on` behind → front foot follows. At least one foot is always down; hips stay square.
- **Legal preconditions:** legal.
- **Cues O can see:** D's chest moving back; the gap growing.
- **Conditional tactical use:** `micro` against a credible jab from close range that threatens D's front foot and hip. `large` against a poor or streaky shooter, or a quicker attacker (`rc-sag-by-threat`, `rc-cushion-vs-quicker`, `rc-sag-protect-paint`). **A large retreat is not automatically an error** (src 22 §7).
- **Feasible but unfavorable (kept):** `large` against an in-range, balanced shooter, which concedes a shot D may not be able to contest (`rc-jab-series`; Opus-A:m0102-resp-retreat-shot); `micro` against a launch already under way, where it may be too small.
- **O responses:** `t-shot-held` (staggered, or after `t-jab-retract`), `t-launch-direct` into the new space (`rc-drive-vs-sag`), `t-rocker`, `t-jab-hold`.
- **Counter-counters:** `t-def-reclose` (early or delayed) when O resets (`rc-jab-stay-balanced`: close back in when he resets); a contest if O shoots.
- **Failures:** O shoots from range before D can contest (`large` against a shooter); O launches while D is still moving back, so D must stop and redirect first (inference); D's later re-close is timed by O's rocker.
- **Recovery:** brake and re-close under control, or hold the new depth. If O shoots, contest only if the release is reachable; avoid a late lunge (src 19 §8.3, "Excessive retreat").
- **Handoff state:** larger gap; D's backward momentum, if any, recorded.
- **Motion reference:** none.
- **Claims:** `rc-jab-stay-balanced`, `rc-sag-by-threat`, `rc-cushion-vs-quicker`, `rc-sag-protect-paint`, `rc-jab-series`, `rc-drive-vs-sag`; Opus-A:m0102-resp-pop-back, m0102-resp-retreat-shot, m0102-term-zh; GPT-B:m0102-pop, m0102-back, m0102-hopcutoff.
- **Evidence status:** a small, square retreat is taught by more than one source (GPT-B:m0102-pop, multi-source). That a large retreat concedes a shot to a shooter is multi-source coaching. The depth at which a shot opens is unknown (GPT-B:m0102-hopcutoff).
- **Unknowns:** the pop-back's foot pattern; how much space opens a shot for a given shooter.

### `t-def-drop`: directional drop step

- **Aliases:** drop step (the defensive meaning; the offensive post drop step is unrelated: Opus-A:m0102-term-drop-step).
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet planted, square or staggered; which stance the drop starts from is not settled by the sources (Opus-A:m0102-stance-types).
- **Goal:** buy depth toward the J lane against a credible jab or launch while keeping X reachable (GPT-B:m0102-drop, inference).
- **Variants:** depth `small` or `deep` (not fixed: src 19 §8.3); hip opening `slight` or `open` (the degree matters: GPT-B:m0102-drop). WABC treats the drop step as a reverse pivot (Opus-A:m0102-term-drop-step). Some coaches teach a two-foot "quick turn" instead of the pivoting drop step, in a dribbler context (Opus-A:m0102-resp-quick-turn, conflicting).
- **Foot and ball sequence:** D's J-side foot `foot-contact-off` → swings back diagonally → `foot-contact-on`; the other foot stays planted; hips open toward J by the chosen degree. Hands: the active hand high on the jab or ball side (USA Basketball: Opus-A:m0102-resp-drop-step).
- **Legal preconditions:** legal.
- **Cues O can see:** D's J-side foot going back; hips turning toward J.
- **Conditional tactical use:** a credible jab that threatens D's front foot and hip (src 19 §8.3, row 2). USA Basketball teaches a drop step against the jab (Opus-A:m0102-resp-drop-step, single-source).
- **Feasible but unfavorable (kept):** hips opened wide against an O who can cross-step, which opens X (GPT-B:m0102-drop); a deep drop against an in-range shooter (shot window).
- **O responses:** `t-launch-direct` if J is still open; `t-launch-cross-step` if D overcommits; `t-shot-held` if the gap opened (src 19 §8.3, row 2).
- **Counter-counters:** brake on the dropped foot and push back toward X; keep containing; contest; re-close.
- **Failures:** too open, so the cross-step beats D's return; too deep, so a shot is conceded; too small, so the J launch gets by (inference; no measured threshold).
- **Recovery:** plant and push back (src 09 §5 R3); `t-def-reclose`; slide.
- **Handoff state:** D's hip orientation, depth, and backward or diagonal motion recorded.
- **Motion reference:** none.
- **Claims:** `rc-jab-stay-balanced`; Opus-A:m0102-resp-drop-step, m0102-term-drop-step, m0102-resp-quick-turn, m0102-no-negative-steps, m0102-resp-footwork-conflict; GPT-B:m0102-drop.
- **Evidence status:** a drop step against the jab is single-source (USA Basketball guidebook; the USA Basketball caption videos are the same institution). Footwork against the other responses is conflicting (Opus-A:m0102-resp-footwork-conflict). Depth and hip angle unknown.
- **Unknowns:** how far the foot drops; the hip angle; whether a drop beats a hop or a hold in any matchup.

### `t-def-hop-back`: two-foot hop back

- **Aliases:** two-footed drop, low hop (HoopTactics); possibly "pop back" (unresolved).
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet down, square or nearly square; the hop takes off from both feet.
- **Goal:** gain reaction space in one motion without twisting, staying square.
- **Variants:** depth not adopted; HoopTactics describes a quick, low hop.
- **Foot and ball sequence:** both feet `foot-contact-off` together → flight, during which no new ground push is possible → both `foot-contact-on` → stance re-established. Hands can move in flight.
- **Legal preconditions:** legal.
- **Cues O can see:** D leaving the floor slightly, backward.
- **Conditional tactical use:** one pressure system prescribes it against a jab toward the basket, with a short two-foot hop back in when O resets (`rc-jab-stay-balanced`, HoopTactics; single-source for the hop itself: GPT-B's re-scope of `rc-jab-stay-balanced`).
- **Feasible but unfavorable (kept):** against an O who can shoot or launch during D's flight or landing; D can lose a close contest during the flight or before re-entry (GPT-B:m0102-hop, inference).
- **O responses:** `t-launch-direct` or `t-launch-cross-step` timed to D's flight or landing; `t-shot-held`; `t-jab-hold`.
- **Counter-counters:** land balanced, then slide, contest, or hop back in (`t-def-reclose/hop`).
- **Failures:** the landing is not automatically safe (src 20 A04); in flight D cannot brake or redirect (src 09 R2 and C6); shot space conceded.
- **Recovery:** land, re-establish the base, then slide, contest or re-close.
- **Handoff state:** D's flight state (airborne, landing, grounded) recorded.
- **Motion reference:** none.
- **Claims:** `rc-jab-stay-balanced`; Opus-A:m0102-resp-hop, m0102-resp-footwork-conflict; GPT-B:m0102-hop, m0102-pop.
- **Evidence status:** single-source (HoopTactics) for the specific hop; what flight allows is physics inference (src 09 R2, C6).
- **Unknowns:** whether game-speed versions really leave the floor (a narrated "pop" does not prove flight: src 09 R2); depth.

### `t-def-reclose`: controlled re-close or step-in

- **Aliases:** close back in; hop in; close out (`long`); step up or crowd (`step-in`).
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet down at the gap D holds now: after a retreat, drop or hop, or at a set gap for `step-in`. After a hop, only once D has landed; there is no new push in flight (src 09 C6).
- **Goal:** restore shot pressure and a working gap after D gave ground, or after O retracted or rocked back. It helps only if D can stop before O's next release (GPT-B:m0102-reclose, inference).
- **Variants:**
  - `early`: right after the jab.
  - `delayed`: after a pause.
  - `hop`: a short two-foot hop in (HoopTactics).
  - `step-in`: forward pressure from a neutral gap; the approach in legacy `d-crowd`. Candidate: only interactions A10 and B4 cover it.
  - `long`: a closeout from a sag; sprint, then short choppy steps, under control, a hand high (`rc-closeout-controlled`).
- **Foot and ball sequence:** forward steps (or a short hop) toward O, braking steps at the end, hands up.
- **Legal preconditions:** D may close to any spot he reaches first without contact. He may not move into O's path once the upward shooting motion has started (Opus-A:m0102-rule-shot-motion). Contact D starts on the holder is a foul.
- **Cues O can see:** D coming forward, weight forward, braking or not.
- **Conditional tactical use:** O retracted or reset (`rc-jab-stay-balanced`; USA Basketball's "step and come back", one lesson: GPT-B addendum on D07/D08); a set shooter after a D retreat.
- **Feasible but unfavorable (kept):** re-closing into O's rocker renew, where D's forward momentum must be braked (`rc-rocker-step`); a flying closeout that gets driven past (`rc-closeout-fly-by`).
- **O responses:** `t-rocker` (renew into `t-launch-direct`), `t-launch-cross-step`, `t-shot-fake`, `t-shot-held` while D is still far.
- **Counter-counters:** short choppy braking steps; stop before O's release, then slide or contest.
- **Failures:** caught moving forward by a renewed launch (beaten or partly beaten); flying past on a fake; a foul for moving into a shooter after the upward motion started.
- **Recovery:** brake, then drop or slide; if beaten, M09.
- **Handoff state:** D's forward momentum and braking state recorded.
- **Motion reference:** none.
- **Claims:** `rc-jab-stay-balanced`, `rc-closeout-controlled`, `rc-closeout-fly-by`, `rc-closeout-depth`, `rc-rocker-step`; GPT-B:m0102-reclose, m0102-in, the addendum on D07/D08; Opus-A:m0102-rule-shot-motion, m0102-resp-follow-retreat (unresolved).
- **Evidence status:** closing back in on a reset: single-source for the hop-in (HoopTactics) plus one USA Basketball lesson. Closeouts are multi-source (branch B). The rocker trap rests on the coached rocker sequence (multi-source).
- **Unknowns:** the early versus delayed trade-off; when a re-close can still stop in time.

### `t-def-lateral`: lateral commitment

- **Aliases:** slide to the jab; overplay the jab side; "mirror" is Oliver Xu's word (`rc-oliver-mirror`, unread).
- **Role and ball phase:** D; O's ball held.
- **Initial support:** both feet down in the current stance, at any gap; D's anticipation level (none to full commitment: src 19 §6.1) is recorded, since a slide may already be under way when the jab lands.
- **Goal:** seal the J lane before a launch.
- **Variants:** `reactive` (after a cue) or `anticipatory` (before confirmation, with low or high commitment: src 19 §6.2); small to full.
- **Foot and ball sequence:** the travel-side foot `foot-contact-off` → steps toward J → the trail foot follows; the feet don't cross (`rc-slide-no-cross`); the chest moves toward J. A shoe moving sideways without the chest moving is not this technique (src 09 §5 R4).
- **Legal preconditions:** legal; a hand reaching out during the slide risks a foul.
- **Cues O can see:** D's chest moving toward J and his X side opening.
- **Conditional tactical use:** the jab clearly suggests a launch to J; D is quicker or anticipating.
- **Feasible but unfavorable (kept):** against an O who can cross-step, X stays open until D can brake (`rc-cross-vs-overplay`; GPT-B:m0102-slide, m0102-guess).
- **O responses:** `t-launch-cross-step`; `t-shot-held` (a D moving sideways is not contesting); `t-rocker`.
- **Counter-counters:** plant the outside foot, brake, push back toward X; if beaten, run to a deeper intercept (src 09 §5 R4) or turn and run (M09).
- **Failures:** a wrong-way commitment exposes X (GPT-B:m0102-guess); a hand reaching across opens a lane or fouls.
- **Recovery:** brake and reverse; open the hips and run if needed (src 19 §8.3, row 4). Opening up to run costs square containment (GPT-B:m0102-run).
- **Handoff state:** the direction of D's lateral momentum recorded.
- **Motion reference:** none.
- **Claims:** `rc-slide-no-cross`, `rc-cross-vs-overplay`, `rc-balanced-stance`, `rc-oliver-mirror`; Opus-A:m0102-resp-lateral-cross, m0102-stance-slide-turn, m0102-lateral-first-step; GPT-B:m0102-slide, m0102-guess, m0102-run, m0102-brake.
- **Evidence status:** that a lateral overcommit gets beaten by the cross is multi-source coaching. Slide-direction asymmetry comes from one small study of slides, not of jab responses (Opus-A:m0102-stance-slide-turn).
- **Unknowns:** how much commitment seals J; braking time per profile (W1, W3).

### `t-def-contest-high-hand`: high-hand contest

- **Aliases:** hand up; contest high; verticality; "hands down, man down" (the Y23 principle phrase).
- **Role and ball phase:** D; O's ball held, then O's shot.
- **Initial support:** any stance with both feet down, including one D is still recovering into; `airborne` takes off from whatever support D has at that moment.
- **Goal:** lower the shot's quality without fouling and without giving up the drive.
- **Variants (kept distinct for recovery: src 22 §7; src 09 C6; src 19 §8.5):**
  - `grounded`: hand high, feet down, base kept (`rc-triple-threat-hands`).
  - `rise`: straightening or extending while still grounded, including a partial jump preparation and a jump preparation canceled before takeoff (src 21 §3; src 22 §7, "fake preparation/cancel/jump"); D can still push sideways.
  - `airborne`: jumping straight up, legal verticality (`rc-contest-vertical`); the coaching cue is not to leave the floor until the shooter does.
- **Foot and ball sequence:** `grounded`: the hand rises and the feet stay. `rise`: hips and knees extend and the feet stay. `airborne`: both feet `foot-contact-off`, flight, then `foot-contact-on`.
- **Legal preconditions:** straight up with arms up is legal; leaning in, or jumping forward or sideways into the shooter, is a foul (`rc-contest-vertical`); so is moving into his path after the upward motion starts.
- **Cues O can see:** D's hand height, his feet (grounded or not), his weight.
- **Conditional tactical use:** O is in range and shooting; against a held ball, a hand above the low ball (`rc-triple-threat-hands`); stay on the floor on fakes (`rc-no-bite-on-fakes`).
- **Feasible but unfavorable (kept):** going airborne early on a fake (biting: `rc-no-bite-on-fakes`, `rc-closeout-fly-by`); a low hand against a shooter (Y23).
- **O responses:** against `grounded`: shoot over it, `t-shot-fake`, or launch. Against `rise`: launch while D lowers again. Against `airborne`: launch past, or wait and shoot after D lands.
- **Counter-counters:** stay grounded until O leaves the floor (`rc-contest-vertical`).
- **Failures:** biting on a fake (beaten); a foul (jumping forward or sideways, or contact); a late hand (open look); a grounded rise lowers lateral readiness (inference).
- **Recovery:** after `airborne`, land and re-establish the stance before any new push (src 09 C6); after `grounded` or `rise`, lower and slide; if beaten, M09.
- **Handoff state:** D's grounded or airborne state and hand height at `shot-release` recorded, for the authored open or contested label.
- **Motion reference:** none for D; W2 has no paired defender clip.
- **Claims:** `rc-contest-vertical`, `rc-triple-threat-hands`, `rc-no-bite-on-fakes`, `rc-closeout-fly-by`; Opus-A:m0102-resp-no-rise, m0102-hands-by-range, m0102-hand-down-man-down; GPT-B:m0102-rise. Handoff source 20's F audit: in a reactive countermovement-jump study, preparation and achieved jump height are separate (no numbers adopted).
- **Evidence status:** verticality rule-text; staying down on fakes multi-source coaching; grounded versus airborne mechanics physics inference.
- **Unknowns:** reach timing against the release (needs W1 profiles and the F contract); when a grounded hand is enough.

---

## Not canonicalized here

| Label | Status | Where it goes |
| --- | --- | --- |
| pop-back | alias candidate; foot pattern unresolved | `t-def-retreat/micro` or `t-def-hop-back` once a contact sequence is verified (src 20 A04; src 22 §7) |
| 十字进攻 | meaning unknown (`rc-shizi-jingong`, unread) | stays a lead |
| double or repeated jab | combination of `t-jab` (GPT-B:m0102-double, single-source) | P6 combination index |
| held cross-body probe (NRBA's "cross jab") | distinct technique (GPT-B:m0102-cross-name) | P6 |
| partial, slow-to-go, step-over, shimmy, trigger | trainer variants (Opus-A:m0102-jab-variants-hall; shimmy correction src 09 C8) | P6 |
| low sweep, high rip, overhead reposition, rip-through launch | ball reposition (`rc-rip-through`) | P6 |
| front or reverse pivot, pivot to shot or drive, post-up turn | pivot family | P6; post continuation M11 |
| head, shoulder or weight-shift fake | distinct fakes | P6 |
| hand-only ball tap at an exposed ball | D hand strategy; legal on the ball (Opus-A:m0102-rule-hand-on-ball) | P6 |
| lunge reach | a failure mode of D techniques, not a technique | `crosswalk.md`, `d-reach-at-jab` |
| straddling the pivot; arm-bar jam | straddle needs a contact check (Opus-A:m0102-tight-straddle); arm bar illegal (Opus-A:m0102-resp-arm-bar) | P6 legality fixtures |
| force weak, guide to own side, neutral, dynamic, bait | setup presets over the context predicates | not techniques |

## Machine-readable twin

`npm run validate` walks every `research/**/*.yaml` file. It reports a V01 error for invalid YAML or a duplicate key, and otherwise ignores every file except `research/claims.yaml` (`tools/validate/load.ts`; checked by experiment, see the PR). A `techniques.yaml` here would therefore be safe, but it would be a second hand-written copy of these records, so none ships. A generated one belongs with a generator in `tools/`, which is outside this task's paths.
