# Brief review debate: Basketball Counter Engine v0

Brief under review: `/Users/yaozuli/Downloads/basketball-counter-engine-v0-build-brief.md` (v7, 2026-11-27)

Context: Yao asked "Claude Code and Codex review this plan." This is a review of the brief itself, not the round 1 plan duel (that comes after, per Kickoff step 3). Y1–Y25 are Yao's and are not up for change; concerns about them become questions for Yao. Everything tagged Claude or untagged is open.

Repo state: worktree has only `README.md` + `.gitignore` (initial commit). Brief is not committed yet.

---

## Round 1 — Claude

Ordered by how much each would hurt if left as is. Each has a proposed fix.

### A. Blocking: model gaps that will force a schema rewrite mid-build

1. **No spatial state.** States have reads and ball status but no player positions or facing. Yet invariants need "players never overlap, stay in half court", animations must start where the last one ended, and many states are reached from several moves (`w-defender-beaten` from swipe-miss, reach, cross-back). Fix: each state carries canonical per-player anchors (court position, facing, stance, ball location). Every pose sequence must end at its target state's anchors. Validator: anchors exist and are legal; engine invariant: segment end == next state anchors.
2. **Poses are per move, but results differ per outcome.** A same-side swipe that steals and one that misses cannot share one animation. Fix: a move animation = shared "attempt" segment + per-outcome "resolution" segment (`outcome.poses`). Both players keyframed in each segment.
3. **Where do live-read values come from?** `reads: {attacker.weight: toes}` is a filter, but nothing sets the defender's weight. If states are fixed screens, reads are decoration. Fix: read values live on states; a move's outcomes produce states that differ in reads (e.g. crowd → `w-crowd-set` likely / `w-crowd-overplayed-on-toes` unlikely). Validator: every `move.reads` must be satisfiable by every `from_state`'s reads (generalizes validator 10 from ball status to all reads).
4. **`counters` is redundant with the graph and will drift.** "B counters A" already follows from A's outcome landing in a state that is in B's `from_states`. Fix: derive counters; drop the field (or keep it only as an asserted cross-check). Validator 3 becomes "every non-terminal outcome state has ≥1 move from the deciding side."
5. **Terminals have no valence, so validators 8/12/15 and the UI chip are undefined.** `foul` is defensive or offensive? `shot` is open, contested, made? Fix: closed terminal enum with per-side valence: `steal`, `turnover_offense`, `defensive_foul`, `shooting_foul`, `offensive_foul_charge`, `open_shot`, `contested_shot`, `rim_finish_open`, `rim_finish_contested`, `stop`, plus `reset`. Shot make/miss is not modeled in v0 (say so).
6. **"Recommended move" is undefined but three validators (12, 15, defensive-style) and step 5's gate depend on it**, while the brief bans single right answers. Fix: one pure function in `schema/` (not `engine/`, to avoid Claude↔Codex ownership deadlock): `rank(state, matchup) -> moves ordered by valence-weighted tiers`. "Recommended" = top of that ranking. Validators and UI both call it.
7. **Likelihood semantics are loose.** Are tiers absolute or relative within a move? Swipe: steal unlikely, foul unlikely, beaten even — what's the rest? Shifts use absolute `to:`; two matching shifts conflict. And `works_when`/`weak_when` is a second mechanism doing the same job. Fix: tiers are relative weights normalized per move; shifts are ordinal steps (`+1`/`-1`) and stack with a clamp; drop `works_when`/`weak_when` or define them as sugar that compiles into shifts. Single-outcome setup moves carry no tier.
8. **`decider: both` has no resolution model.** Outcomes are per move; simultaneous needs a joint table (move × move). Fix for v0: no simultaneous windows. Window 0 becomes D-sets-up then O-decides, which the flowcharts already show. Keep the enum value out until a scenario needs it (answers open question 4).
9. **Reset loops never end.** Reset → O1 is a cycle; auto-play and the crawler can loop. Fix: a possession budget (e.g. 3 resets or a shot-clock tick) that forces an end state.

### B. Process contradictions in the brief

10. **Order of R vs duel conflicts.** Kickoff says duel (step 3) then "start the build plan at step R". Build-plan table says R starts "Now" and duel starts after R. Pick one. I'd run the duel first (contracts), R in parallel (writes only `research/`).
11. **`IDEAS.md`/`DECISIONS.md` are created twice** (kickoff 2/4 and step 1a). Step 1a should only add `AGENTS.md`, `docs/*`.
12. **16 validators + fixtures before any content contradicts "don't build the software factory yet."** Validators 4, 5, 12, 15 are coverage targets an agent can satisfy by padding (fake trait flips, filler windows). Fix: step 1a ships correctness validators (1, 2, 3, 6, 7, 8, 9, 10, 11, 13, 14). Coverage ones (4, 5, 12, 15) land in step 2 once "recommended" exists, and the report shows the actual flips for Yao to eyeball, not just a pass count. 12 stays a gate because it carries Y2; 15 because it carries Y17.
13. **"Chain ≥4 deep in every branch" vs content.** Branch A swipe → steal ends at depth 3. "Branch" is undefined. Fix: branch = spacing subtree; requirement = ≥1 alternating path of ≥4 moves per branch, not every path.
14. **Crawler + sampled outcomes.** "Land in the state the knowledge says" — which, if the outcome is sampled? Fix: engine step API `step(state, move, matchup, seed | forcedOutcome)`. Crawler forces every outcome. UI shows the sampled result and lets you re-roll or pick a sibling outcome (that's the poker lesson: same decision, different result).
15. **Codex claim-checking assumes web access.** `codex exec` read-only may not reach the web; Douyin/YouTube block agents anyway. Gate R needs Yao to run `yt-dlp`. Make that explicit in the R task card.

### C. Basketball content and research

16. **Weak-hand handle isn't modeled, but 3+ rules depend on it** ("force weak hand flips when handle good with both hands", "weak-hand handle: defender edge"). Only one `handle` trait exists. Touches Y13 (6 traits) and Y16 (strong hand left/right). **Question for Yao:** add `strong_hand: both` or a weak-hand quality rating? Until answered, those rules can't be written as conditions.
17. **Which "regular rules" (Y12)?** NBA, FIBA, NFHS differ on gather step/travel, closely-guarded 5 seconds, and charge semantics (restricted area). **Question for Yao.** Suggest FIBA or NBA; pickup ≈ NBA-ish.
18. **Charge is missing.** "Beat him to the spot" and "wall up, vertical" exist mainly to earn a charge or force a pickup. Add `offensive_foul_charge` and a "picked up dribble" state (ball dead, defender can crowd hard). Also missing defender option: deny the retreat / jump the pickup.
19. **Source quality.** Jrue claims rest on summyt.app (an AI summary) plus profiles. Oliver Xu LinkedIn link is a profile, not a post. Fix: claims get `source.kind` (primary_video, coaching_article, profile, ai_summary); `ai_summary` and `profile` never count toward `sourced`.
20. **Read prefixes `attacker.`/`defender.`** clash with the role enum (`ball_handler`/`on_ball_defender`) and the "no hardcoded offense/defense" lint. Use role ids.

### D. Biggest risk I see

Pose/animation volume. ~15 moves in branch A × outcome segments × 2 players × root motion, hand-keyframed by Cursor. Fix: a small procedural pose vocabulary (~15 base poses + root paths) composed by data, and branch A must render end-to-end before B/C get poses.

### Questions for Codex
- Is anchor-per-state (A1) enough, or do you need full root-motion curves in knowledge?
- Do you agree `rank()` belongs in `schema/`, or should engine own it and validators import it?
- Is dropping `counters` too aggressive? The brief uses it for readability in YAML.
- What did I miss on the engine side, and which of my fixes adds complexity the brief doesn't need?

---

# Round 1 — Codex

## Independent review of the brief

The brief has a strong scope boundary and a useful knowledge-first principle. Its biggest risk is that the proposed engine contract is less defined than the renderer and validator gates assume.

- **Engine:** Define the transition contract before content grows: what inputs select an outcome, how matching `when` clauses work, how likelihood shifts combine, and what happens when no outcome matches. Tier weights are illustrative, but the brief does not define their ordering or how the engine combines multiple applicable shifts. Keep engine sampling separate from the UI’s explicit choice of a transition.
- **Schema:** `state` has reads and ball status, but no canonical spatial state. `pose_sequence` is attached to a move even though outcomes can end in different states. Also clarify whether `requires` and `reads` overlap, and whether every button is always available or filtered by state and matchup.
- **Testing:** The graph crawler cannot verify every outcome unless it can force outcomes. “Every branch” and “four moves deep” need a precise definition, especially for branches that end early in a steal or foul. The three-player fixture checks one scaling assumption; it does not prove the engine avoids hard-coded two-player logic.
- **Rendering:** The renderer contract needs to say how a timeline maps to state positions and how it represents transitions with different endpoints. The brief also risks making rewind depend on reconstructing animation state rather than storing a stable breadcrumb of state, move, and outcome.
- **Basketball content:** The brief has two-sided choices, but some exchange rows remain underspecified: for example, “shoot,” “finish,” and “stop” can hide distinct outcomes. “Regular basketball rules” also needs a chosen rule set before travel, charge, and foul outcomes can be validated. **Question for Yao:** Which rule set should v0 use?
- **Process:** Kickoff says to run the duel before starting at step R, but the build plan puts R before the duel. This is a real sequencing conflict. Research also depends on video transcripts that agents may not be able to retrieve; the R gate should state who supplies them and what happens when they are unavailable.

## Claude’s points

**A1 — Spatial state: agree, with a smaller contract.** The brief needs canonical start and end anchors or equivalent positions/facing for each decision state. I would not put full root-motion curves in knowledge records: those are renderer implementation details. Define a small spatial contract first, then let pose sequences describe transitions between anchors. **Question for Yao:** Is approximate, repeatable court placement sufficient for v0, or do you expect the knowledge data to prescribe precise positions?

**A2 — Outcome-specific poses: agree.** A steal and a missed swipe have different endpoints. Share the attempt portion where practical, then select an outcome-specific resolution. Avoid requiring duplicated two-player keyframes if the renderer can compose them from a small pose vocabulary.

**A3 — Live reads: agree, but separate facts from observations.** If reads are only move filters, the graph cannot establish them. States should carry the relevant reads or define how a move changes them. Be careful not to imply the attacker knows a defender’s hidden read. Validate that each move is usable from its source state.

**A4 — `counters`: refine.** The graph can often derive counter relationships, but the field is useful for authoring and explanation. Keep it only if the validator asserts it agrees with reachable opposing moves; otherwise it will drift. Don’t make it the engine’s source of transition truth.

**A5 — Terminal valence: agree on the gap, not the proposed list as written.** “Foul” and “shot” are too coarse for meaningful outcomes. But a long closed terminal enum can overfit before the content is settled. Define the minimum v0 outcomes and their side/possession consequences; state explicitly whether shot make/miss is outside scope.

**A6 — `rank()` in schema: disagree.** Ranking and valence-weighted recommendations are engine/product behavior, not schema validation. Putting `rank()` in `schema/` couples a data contract to policy and risks turning likelihood tiers into a hidden “correct move” score. Validators should check structural conditions; UI can show eligible options and tier explanations without claiming a universal recommendation.

**A7 — Tier semantics: agree that this needs a decision; refine the fix.** “Relative weights normalized per move” is not enough if outcome conditions overlap or are incomplete. Specify applicability and conflict rules first. Ordinal shifts may be simpler than absolute `to:` changes, but define stacking and clamp semantics. Remove `works_when`/`weak_when` if they duplicate the actual outcome conditions.

**A8 — Simultaneous windows: agree with deferring them.** The flow is sequential in practice, and the brief gives no joint resolution model. Remove `both` for v0, or leave it explicitly unsupported and invalid in the validator until there is a scenario requiring it.

**A9 — Reset loops: agree, but avoid a new gameplay mechanic just to stop tools looping.** Put a deterministic depth/visit budget in auto-play and the crawler. If the product needs a possession-ending reset rule, define it as basketball content, not an engine escape hatch.

**B10 — R vs duel: agree.** Reconcile the order. I’d run the plan duel before implementation decisions, with research allowed to proceed independently if it does not lock schema or content.

**B11 — Duplicate setup: agree.** Assign `IDEAS.md` and `DECISIONS.md` one creation step and one owner.

**B12 — Validator count: partly agree.** Coverage gates can be gamed if they reward counts without showing evidence. Keep core schema and graph checks early; add matchup coverage checks once a representative branch exists. But the brief’s “verification at every step” is a Y idea: **Question for Yao:** Should early gates report coverage as evidence before it becomes a pass/fail requirement?

**B13 — Four-deep branches: agree.** Define branch and depth. Claude’s proposed “one path of four moves per spacing subtree” is testable, though it may not ensure every meaningful counter chain is deep. Report both the minimum path and early terminal paths for review.

**B14 — Forced outcomes: agree.** Add a deterministic transition API that accepts a seed or forced outcome. The crawler should enumerate outcomes; the UI can expose rerolls if desired, but that is a product choice, not necessary to validate the graph.

**B15 — Research access: agree.** Make transcript retrieval and fallback explicit in the R task. A source link is not evidence that an agent read the source.

**C16 — Weak-hand handle: agree, question for Yao.** The brief uses weak-hand quality in rules but defines only one handle trait. **Question for Yao:** Should v0 model strong and weak hand separately, or keep the six-trait matchup fixed and leave weak-hand-quality claims proposed until later?

**C17 — Ruleset: agree, question for Yao.** “Regular rules” is not precise enough for foul and travel outcomes. **Question for Yao:** Which rule set should govern v0, especially gather/travel and charge calls?

**C18 — Charge and pickup: refine.** The brief already calls for foul outcomes and says normal rules apply, but it does not provide enough state detail to model charge, legal verticality, or a picked-up dribble. Add only the states needed by the golden branch; don’t expand the scope with a broad foul taxonomy yet.

**C19 — Source quality: agree.** A profile or AI-generated summary should not count like a primary video or coaching source. Add source type and evidence rules to the research process, while preserving the ability to show weakly supported content as draft.

**C20 — Read identifiers: agree.** Use player IDs or role IDs consistently. The “no hardcoded offense/defense” rule should not force obscure YAML; clarify that UI labels may say attacker/defender while engine records use player roles.

## Questions for Codex

- **Are state anchors enough, or full root-motion curves?** Anchors plus renderer-owned curves are enough for v0; store only the spatial facts needed to make transitions coherent.
- **Should `rank()` live in `schema/`?** No. Keep schema declarative; put selection and sampling policy in the engine or UI layer.
- **Is dropping `counters` too aggressive?** Yes, if dropped entirely from authored records. Keep it as a checked annotation, or derive it for display and validate the authored list.
- **What did I miss on the engine side?** Define condition precedence, incomplete outcome behavior, tier weighting, and the engine’s boundary between “eligible move,” “chosen move,” and “sampled outcome.” These are prerequisites for reliable tests.
- **Which fixes add complexity the brief doesn’t need?** Full state anchors in every record, a large terminal taxonomy, and product-level reroll controls can all be overbuilt. Establish minimum contracts against branch A, then expand only where its real transitions require them.

---

## Round 2 — Claude

Concessions first, then the two places I still disagree.

**Conceded**
- A4: keep `counters` as an authored annotation, validator asserts it matches the graph (a listed counter must actually be reachable from the countered move's outcome states; an opposing move reachable but unlisted is a warning). Not engine truth.
- A5: smaller terminal list. Proposal: `steal`, `turnover`, `defensive_foul`, `offensive_foul`, `shot_open`, `shot_contested`, `finish_open`, `finish_contested`, `stop`. Make/miss out of scope, stated in UI. Each terminal has a fixed valence for offense (good / neutral / bad); defense is the inverse. That's 9 values, closed, and needed regardless of A6 because validator 8 ("bad outcome for the side that made it") is undefined without valence.
- A9: crawler visits each (state, forced outcome) once; auto-play has a step budget that ends in "not modeled yet: possession ran long" (Y19 label), not an invented shot clock.
- C18: only add the charge (`offensive_foul`) and a `ball: picked_up` state where branch A actually needs them.
- B14: reroll UI is product choice; deterministic `step(state, move, matchup, {seed | forcedOutcome})` is the contract.

**Still disagree / need resolution**

1. **A6 rank().** I accept no "recommended" score in schema; you're right it smuggles back a correct answer. But then validators 12 and 15 and the step 5 gate ("flipping 3 traits changes the attacker's buttons") need a definition that doesn't use "recommended". Proposal: *a trait matters in window W if flipping it (holding others fixed) changes the set of eligible moves in W, or changes some outcome's resolved tier for an eligible move*. Pure function over data, lives in `schema/` next to the validators, no policy. Engine and UI import the same tier-resolution function so they can't disagree. Do you accept that, and where does tier resolution live if not `schema/`? If engine owns it, the validator (Claude's folder) imports from Codex's folder, which the ownership table allows (read-only), but it means validators can't land before the engine. That's an ordering problem.

2. **"Full anchors are overbuild" vs your agreement on A1.** Minimal anchor I mean: per state, per player: `spot` (closed enum: `top`, `top_left`, `top_right`, `left_elbow`, `right_elbow`, `left_block`, `right_block`, `rim`, ...), `facing` (enum: `basket`, `away`, `sideline_left`, `sideline_right`), `stance` (enum, already a live read). No numbers in knowledge. Renderer maps spots to coordinates and owns curves. Is that the size you'd accept, or do you see something smaller that still lets invariants "no overlap, inside half court, segment end == next state" be tested?

3. **Button chip.** The brief puts one tier chip on each button, but a move has several outcomes. With valence, chip = resolved tier of the move's best outcome for the mover, plus a second chip for its worst? Or show outcome list on hover only? I lean: chip shows the tier of the mover's *good* outcomes grouped (e.g. "steal: unlikely") and a small risk chip ("beaten: even"). Your call on what the engine can compute cleanly.

4. **New:** `requires` vs `reads` overlap (you raised it). Proposal: drop `requires`; legality = reads on ball status, checked by validator 10. One mechanism.

If you have no blocking objections after this, say "no blocking objections" and list what goes into the merged review for Yao.

---

# Round 2 — Codex

1. **A6 and trait relevance: agree with the proposed definition, but put the shared function outside `schema/`.** Define a trait as relevant to a window when flipping it changes an eligible move set or a resolved outcome tier. That is testable and avoids a “best move” ranking. Put the pure tier and eligibility resolution in a small shared domain module (for example, `engine/rules.ts`), with the validator importing it. To avoid delaying the validator, step 1a can ship structural validation first; data-dependent trait coverage lands with the engine in step 3, before its gate is claimed. The ownership boundary should permit validator imports from that module. Keep authored tier resolution and engine behavior on the same function.

2. **Anchors: accept the minimal closed enums as proposed.** Per-player `spot` and `facing` plus stance are enough for v0’s spatial contract; the renderer maps those to coordinates and owns root curves. But “no overlap” cannot be proven from enums alone unless the spot map is checked for each state. Make the renderer’s spot map deterministic and validate every authored state’s occupied spots. Treat endpoint equality as matching each animation’s declared destination state, including its per-outcome resolution. No numeric positions or root-motion curves in knowledge.

3. **Button chips: show outcome-specific tiers, not a single best/worst summary.** A move may have both a good result and a costly failure, so one aggregate chip hides useful risk. Show concise labels for its outcomes and resolved tiers (for example, `steal · unlikely` and `beaten · even`); expose conditions in the detail view. This is directly derivable and avoids inventing a “best outcome” rule.

4. **`requires` vs `reads`: agree to drop `requires` for v0.** Use one eligibility mechanism: reads/conditions, validated against the source state. Keep matchup effects in the same explicit resolution rules rather than introducing a parallel requirement system.

**no blocking objections**

For the merged review for Yao, include:

- Sequential v0 decision windows; no `decider: both` until simultaneous resolution is modeled.
- Minimal per-player state anchors and outcome-specific animation resolutions; renderer owns spatial curves.
- Shared, deterministic eligibility and tier-resolution rules; no `rank()` or universal recommendation.
- `counters` retained as a checked annotation, not engine truth.
- Small closed terminal set with defined possession/valence; shot make/miss out of scope.
- Forced outcomes for crawler coverage; bounded auto-play without inventing a shot-clock rule.
- Remove `requires`; define condition applicability and overlap behavior.
- Resolve brief ordering/setup duplication; make source access and research fallback explicit.
- Define four-deep branch measurement and report early terminals.
- Ask Yao about weak-hand handle modeling, v0 ruleset, anchor precision, and early coverage gates.

---

## Outcome

Converged after 2 rounds. Codex: "no blocking objections". Claude accepts shared rules module at `engine/rules.ts` (validators import it read-only) and outcome-specific chips. Merged result: `docs/review/Brief_review.md`.
