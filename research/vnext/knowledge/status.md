# Status (W5-K01)

Draft, 2026-11-30. Knowledge completeness is tracked separately from animation: a technique without motion stays in the catalog, labeled "not yet animated" (src 22 §7).

## Status grid

Status dimensions are independent (src 22 §7). Values:

- `yes`: done for this dimension.
- `draft`: done by K01, not reviewed.
- `partial`: some of it done; the note says what.
- `no`: not started.
- `legacy approx.`: the legacy app renders an authored approximation, not a vNext rendering.

The columns are:

- **Discovered**: the technique is found in sources.
- **Evidence reviewed**: claims read and cross-checked.
- **Canonicalized**: a canonical record exists.
- **Interaction authored**: rows in `interactions.md`.
- **Legal reviewed**: checked against NBA rule claims.
- **Motion referenced**: a W2 motion reference exists.
- **Rendered**: shown by the vNext renderer.
- **Validated**: checked by a validator or test.
- **Owner reviewed**: Yao has reviewed it.

| Technique | Discovered | Evidence reviewed | Canonicalized | Interaction authored | Legal reviewed | Motion referenced | Rendered | Validated | Owner reviewed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `t-jab` (`short`, `deep`) | yes | partial (1) | draft | draft: A1–A9, A16 | partial (2) | no | legacy approx. (`ps-jab`, short only) | no | no (F-17 is Yao's footwork call) |
| `t-jab-hold` | yes | partial (1) | draft | draft: A10 | partial (2) | no | no | no | no |
| `t-jab-retract` | yes | partial (1) | draft | draft: A11 | partial (2) | no | no | no | no |
| `t-rocker` | yes | partial (1); variants unresolved | draft | draft: A12–A15, B4 | partial (2) | no (no held rocker clip) | no (the legacy pose vocabulary has a `bh_rocker_back` pose that no sequence uses) | no | no |
| `t-launch-direct` | yes | partial (1) | draft | draft: A2, A5, B1–B4 | partial (2); release before pivot lift is F-18 | no | legacy approx. (`ps-drive-weak`) | no (legacy has a render invariant on dribble starts, F-18) | no |
| `t-launch-cross-step` | yes | partial (1); naming conflicting | draft | draft: A4, A7, B3, B5, B6 | partial (2) | no | legacy approx. (`ps-cross-back`, ball path only) | no | no |
| `t-shot-held` | yes | partial (1); staggered base not separately sourced | draft | draft: A8, A15, B7–B9, B13 | partial (2) | no (W2's private-eval shot clip not assessed for this) | no | no | no |
| `t-shot-fake` | yes | partial (1) | draft | draft: B10–B12 | partial (2) | no | legacy approx. (`ps-shot-fake-pivot`, dead dribble) | no | no |
| `t-def-hold` | yes | partial (1) | draft | draft: A1, A2, A5, A13, B1, B6, B9 | partial (2) | no | legacy approx. (`ps-stay-disciplined`) | no | no |
| `t-def-retreat` (`micro`, `large`) | yes | partial (1); pop-back unresolved | draft | draft: A3, A8, A9, A15 | partial (2) | no | legacy approx. (`ps-big-retreat`, large only) | no | no |
| `t-def-drop` | yes | partial (1); single-source | draft | draft: A4, A15, B2 | partial (2) | no | no | no | no |
| `t-def-hop-back` | yes | partial (1); single-source | draft | draft: A6, B3 | partial (2) | no | no | no | no |
| `t-def-reclose` | yes | partial (1) | draft | draft: A10–A12, A14, B4, B8 | partial (2) | no | no | no | no |
| `t-def-lateral` | yes | partial (1) | draft | draft: A7, B1, B5 | partial (2) | no | no (legacy slide poses are live-dribble) | no | no |
| `t-def-contest-high-hand` (`grounded`, `rise`, `airborne`) | yes | partial (1) | draft | draft: B7, B10–B13 | partial (2) | no | legacy approx. (`ps-contest-high`, `ps-fly-at-shooter`, live pull-up) | no | no |

Notes:

1. Evidence was reviewed at the level of the M01/M02 packet ledgers and their two cross-reviews (src 09 §8 spot-checks), plus the live `research/claims.yaml`. K01 re-opened no web source. Source 20 calls its rows a section-level intake, not a claim-by-claim audit (src 20 header; src 22 §7), and the live claims K01 relies on were not re-read either. `evidence.md` lists every claim used and its public sources.
2. Checked against the rule claims recorded in `research/claims.yaml` and the packets (Rule 4, 10 §XIII, 12B). The rule text itself was not re-read: agents do not fetch NBA.com (common card).

## Synthesis artifacts (src 19 §11.2; src 22 §7)

| Artifact | First-slice version |
| --- | --- |
| Technique inventory | `techniques.md` |
| Technique research | `evidence.md` (claim index and proposed claims) |
| Bilateral tactical graphs | `interactions.md` (tables; no graph yet) |
| Motion reference library | none: no W2 reference for any first-slice technique |
| Cross-review | not done in K01 (the PR review is the first one) |
| Conflicts and gaps | the Unknowns entries in `techniques.md`, the inventory below, and `questions.md` |
| Proposed graph corrections | `crosswalk.md`, corrections C-1 to C-20 |
| Owner discussion guide | `questions.md` |

## M01/M02 remaining inventory (not in this first slice)

Offense (M02, P6):

- Double or repeated jab (GPT-B:m0102-double); the combination index with its sequences (jab → rocker, shot fake → launch, sweep → launch), referencing `t-*` ids, interruptible.
- Held cross-body probe (NRBA's "cross jab": GPT-B:m0102-cross-name; USA Basketball's "crossover jab step": Opus-A:m0102-term-crossover-jab).
- Partial, slow-to-go, step-over, shimmy and trigger variants (Opus-A:m0102-jab-variants-hall; shimmy correction src 09 C8).
- Ball reposition: low sweep, high rip, overhead reposition, protected pockets, hand transfers, and the rip-through launch (`rc-rip-through`; Opus-A:m0102-rip-too-close).
- Pivots: front and reverse, pivot to shot, drive or protection; post-up turn (continuation in M11).
- Distinct fakes: head, shoulder, weight shift.
- H-4 (PR #24, waiting on Yao) lists the broader triple-threat options; each needs research first (Y15).

Defense (M01):

- Setup presets (force weak, guide to own side, neutral, dynamic, bait) as predicate combinations, with mirrored-geometry fixtures (src 19 §13.1). Stagger efficacy stays unknown (GPT-B:m0102-stagger-test).
- Hand strategies: tracing, exposed-ball tap versus lunge (C-6), hands by range (Opus-A:m0102-hands-by-range), which hand goes high (conflicting).
- Pressure levels: H-3's tight, crowd and arm's length (PR #24, waiting on Yao). A forearm on the ball versus on the player is a legality question (Opus-A:m0102-rule-h3-forearm, inference).
- Straddling the pivot (Opus-A:m0102-tight-straddle) and the arm-bar jam (illegal: Opus-A:m0102-resp-arm-bar).
- Pop-back verification; the quick turn versus the drop step (Opus-A:m0102-resp-quick-turn, conflicting); stance types, staggered or parallel (Opus-A:m0102-stance-types).
- Anticipation levels as their own interaction rows; a held-ball tie-up (not modeled in v0).

Rules fixtures (both sides):

- Catch history: stationary catch, jump stop, and the no-pivot second-step landing.
- Heel lift versus pivot loss.
- Pickup "negative step" whistles (Opus-A:m0102-rule-negative-step).
- Other codes' closely guarded counts (Opus-A:m0102-rule-closely-guarded), for later rule formats.

Evidence gaps (source 20 queue):

- G05: controlled comparisons of the stagger, own-side versus opponent-side guidance, jab cue discrimination, hold, drop, hop, pop-back and re-close, short, deep and staggered shots, and rocker variants.
- G06: technique-specific bilateral evidence for the non-jab families.
- G01 and G07: source repair for the raw A and C claims actually used, and claim-level synthesis.

## M03–M12 index (names and leads only)

| Module | Name | Leads |
| --- | --- | --- |
| M03 | First-step battle | `w-drive-weak`, `w-drive-strong`, `w-contained*`, `d-chest-to-chest`, `d-beat-to-spot-early`, `d-hip-check`, `d-reach`, `d-recover-in-front`; `rc-win-first-dribble`, `rc-first-two-dribbles`, `rc-legal-guarding-position`, `rc-take-contact-legally`, `rc-nba-dribbler-contact`; Opus-A:m0102-epf-krause (hip contact on step two) |
| M04 | Live dribble | `w-spin-read`, `o-spin`, `d-stay-square`, `d-jump-the-spin`, `d-reach-spin`, `d-swipe-same-side`; `rc-spin-when-cut-off`, `rc-swipe-exposed-ball`, `rc-jrue-same-side-steal`; the live "cross jab" (Opus-A:m0102-term-cross-jab-live) |
| M05 | Rhythm | `rc-hesitation`; GPT-B:m0102-brake; no legacy record |
| M06 | Contact | `d-hip-check`; `rc-nba-defender-contact-illegal`, `rc-nba-dribbler-contact`, `rc-wall-up`, `rc-finish-through-contact`; Y24 (bully ball) |
| M07 | Separation | `w-pullup-read`, `w-retreat-read`, `w-overrun`, `w-dead-dribble`, `o-pull-up`, `o-pull-up-overrun`, `o-retreat`, `o-forced-shot`, `o-shot-fake-pivot`, `d-contest-high`, `d-fly-at-shooter`, `d-close-space`; `rc-pullup-vs-space`, `rc-retreat-reset`, `rc-attack-closeout-pullup` |
| M08 | Advantage conversion (斩杀线) | src 19 §7.4; raw report C11; no legacy record |
| M09 | Defensive recovery | `w-defender-beaten`, `w-trailing`, `d-turn-and-run`, `d-keep-sliding`, `d-chase-contest`; `rc-turn-and-run`, `rc-jrue-chase-down` (unread); C-7 |
| M10 | Finishing | `w-rim-contest`, `w-far-side`, `w-trailing`, `o-finish-at-rim`, `o-far-side-finish`, `o-floater`, `d-go-vertical`; `rc-floater-vs-length`, `rc-floater-stop-short`, `rc-contest-floater-late`, `rc-nba-restricted-area-secondary-only` |
| M11 | Post play | post-up turn handoff from the P6 pivots; Y24 (small guarding big); no legacy record |
| M12 | Rebounding | no legacy record |
