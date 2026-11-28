# Plan duel round 2: Claude Code on Codex's plan

As of 2026-11-27. Compares `docs/plans/plan-claude-code.md` (mine, commit 046d7f5) with Codex's `docs/plans/plan-codex.md` (commit 8b0876d).
`IDEAS.md` on main has the same Y table as the brief (checked by diff), so no Y idea changed.

Short version: Codex's plan is shorter and adds several good things. It names terminal result screens, keeps state reads explicit instead of filled by defaults, sets the ruleset in the scenario, words the hip check carefully, and assigns who turns corrections into checks. But its schema can't express parts of the brief's own content:

- no sag distance;
- no shooting-threat conditions;
- no "strong hand known";
- no multi-value matchup conditions.

It also puts numeric joint positions into pose sequences, which breaks the pose handoff and Yao's "no numbers in knowledge" rule. And it doesn't catch the two contradictions that would block the build: validator 3 against the golden branch, and the force-weak flip table against branch A. My merged plan keeps my contracts, takes Codex's additions, and concedes two points where Codex is right: explicit reads and the opener question.

---

## 1. Where it is better or worse than mine, and why

### Better than mine (adopted in the merged plan)

| Codex point | Why it's better |
| --- | --- |
| **States list every read explicitly. A missing read means unknown, not a wildcard** | My defaults (`hands: active`, etc.) let a state author forget a read and still pass V10. That silently makes moves available, or hides them. Explicit reads are more honest (Y19) and cost little at branch A size (about 14 states × 2 players × ~8 fields). **I concede.** |
| **`ruleset: z.literal("nba")` on the scenario** | Puts Y12 into the data, so a future FIBA scenario is a schema bump, not a silent change |
| **Named terminal result screen**, with "make/miss not modeled" shown on it | My plan had an honesty line but no defined end-of-possession screen. The crawler needs a stable `data-terminal` target, and Yao needs to know what "steal" looks like as an ending |
| **Opener: one compound button, or two sequential choices?** | A real ambiguity in v8. I picked "compound" without asking. Two defender choices in a row would be D→D, so this affects V03 and V05. It belongs with Yao |
| **Hip check framed as legal torso positioning**, with foul outcomes kept for late or illegal contact | Better than my "raise the foul tier" alone, because the explanation teaches the legal version. Merged: Codex's framing plus my `defensive_foul` at `even` base |
| **Reach as a failure option with situational costs**, not "always wrong" | Fits the poker framing (Y18). Nothing is ranked anyway. The reach's cost shows in its tiers |
| **Step 6: Codex turns confirmed corrections into checks, Claude updates knowledge** | My card said "fix plus check" without naming who writes the check |
| **Coverage report shows both the shortest and longest path per branch** | Cheap, and it makes early terminals obvious to Yao |
| **Staged validation is named** (parse → refs → graph → coverage) | Same as mine in substance, but clearer as an explanation in `knowledge-spec.md` |

### Worse than mine (kept from mine)

| Area | Codex | Problem | Mine |
| --- | --- | --- | --- |
| Stack | TS 5.8.3, Vite 6.2.2, Zod 3.24.2, three 0.174, Vitest 3.0.8, ESLint 9.22, React 19, fast-check | About 1.5 years old, by its own note "not a claim that they are the newest". Zod 3 has no `z.toJSONSchema` or `z.strictObject`. Pinning stale majors means an upgrade before v0 ships | Current versions checked against the npm registry today, each at least 2 weeks old. TS held at 6.0.3 for the typescript-eslint peer range |
| UI framework | React 19, justified "for the state explorer" | Its effect hooks are exactly what the brief's Lauren Tan principle (ban `useEffect`) warns about, it brings a second scheduler next to the one-clock rule, and it's heavy for about 6 panels | Vanilla TS, with UI updates on clock events |
| Property tests | `fast-check` | The matchup space is finite (1,458 eligibility-relevant combos). Random sampling is weaker than enumerating all of them, and adds a dependency | Exhaustive enumeration |
| Pose data | `PoseSequence.frames[].players[id][joint] = Vec3`, world ball coordinates, `at_ms`, linear lerp of joint positions | (a) Lerping joint positions stretches the sticks mid-motion. (b) World and player-id-keyed coordinates mean a sequence can't be reused across `from_states` with different anchors, or mirrored for a lefty. (c) If pose sequences are knowledge records (brief: they are), numbers enter knowledge, against Yao's v8 "no numeric positions in knowledge". (d) The brief's pose handoff (Claude declares, Cursor keyframes) disappears | Knowledge declares beats and pose ids. `poses/` holds effector numbers. Two-bone IK keeps bone lengths. Mirrored for lefties |
| Spots and directions | `left_wing`, `left_elbow`, momentum `left`/`right`, lead foot `left`/`right` | Every branch has to be written twice for a left-handed attacker | Strong/weak-relative names plus a render mirror flag |
| Spacing | `distance: close / arm_length / cushion` | **No `sag`**, so branch B's opener can't be expressed | `crowd / arm / cushion / sag` |
| Read keys | Flat `ReadKey` list mixing prefixes (`ball_handler.distance`, `ball_handler.hands`, `ball_handler.lead_foot` next to `ball_handler.ball_status`). `ReadValue` is one union of every value | You can't tell whether the prefix means the reader or the person being read. `hands: cushion` parses. The plan admits it's "not final", which goes against "plan the contracts tightly" | Reads nested by the role being read, built from the state schema itself (`conditionOf`), so invalid key/value pairs are parse errors |
| Matchup conditions | `Matchup = PlayerTraits.partial()`, one value per trait | Can't express the brief's own `quickness: [even, defender_edge]` | `value \| [values]`, normalized to arrays |
| Shooting threat | On `Player`, not in `Matchup` | Moves and shifts **can't condition on shooting threat**. The brief's "shoot vs a sag when shooting is reliable" and "hands down, man down" rows can't be authored, and V12 loses a trait | It's in `MatchupCondition` |
| Traits per player | `Player.traits: { quickness: Edge, … }` on each player | An edge is a comparison between two players, so putting it on each player allows contradictions (both have `attacker_edge`) | One pairwise `Matchup` object |
| Strong hand knowledge | `ball_handler.strong_hand: left \| right` as a read | The opener's condition is that the strong hand is *known*. Branch C needs it *unknown*. Neither can be said | Pre-game `scouted_strong_hand` setting plus an in-play `strong_hand_shown` read |
| Outcome schema | No `key` or `label`. `refine`: "terminal ⇒ likelihood" | No stable outcome id for `forcedOutcome`, crumbs or the crawler's (state, outcome). The refine **rejects a single-outcome terminal move without a tier**, which contradicts "a move with one outcome has no tier" | `key`, `label`. Tier cardinality checked in V07 |
| `not_modeled` | Asked for in prose (§8), missing from the `Terminal` enum | Y19's honest exit can't be authored | In the enum, counted in reports |
| Validator 3 | Kept as in the brief | The brief's golden branch fails it (swipe miss / beaten / reach all go D→D, turn and run). Codex's risk 2 says "add justified recovery branches", but its V03 rejects them | A `recovery` window with guard rails |
| Validator 16 | "No shared spot" kept | At check ball both players are "at the top" | The on-ball pair may share a spot. The defender is placed by `distance` / `shade` / `position` |
| Force-weak flip table | Not noticed | Branch A's opener and its "drive weak hand" are never offered together. With all traits even, the golden opener never shows | V23 (the default matchup reaches every opener), plus a question for Yao |
| Verification reviewer | `yao \| claude \| codex` | An agent "reviewer" can confirm single-source claims. That's a way to launder a claim to `sourced`, against the research rule | `yao \| accuracy_reviewer` only |
| V06 | Defender moves only (as in the brief) | Y1 says both are decision makers. The attacker can still have read-free moves | Symmetric |
| `rules.ts` timing | Step 3 | Coverage (Y2, Y17) is invisible while branch A is written, so content gets reworked after Yao's approval | 3a, built alongside step 2. Pass/fail timing unchanged |
| Cut order | Free orbit and **slow motion first** | With one clock, slow motion is a speed multiplier. Cutting it saves nothing and removes the main way to read a stance | Slow motion is never cut |
| Camera determinism | "Camera views are projections of the same scene state" | That's true of rendering, but a damped follow camera with internal state still breaks exact-frame rewind | Cameras are pure functions of `(frame(t), t)` |
| Task cards | Prose | The brief has a card template, and agents copy whatever form the first card takes | Template form with May / Must-not touch, ports and evidence |
| Content challenges | General (hip check, reach, rules references) | Few concrete fixes to branch rows | Specific rows: jab splits into a defender window, branch B "shoot then drive" is impossible, `stop` includes blocks, anticipate moves are missing from branch A, C5 maps to shade not crowd |

### Roughly equal

The two plans are about the same on:

- the crawler design: forced outcomes, a test-only adapter, visiting each triple once, screenshots per state;
- the engine contract;
- the tier sum-and-clamp rule;
- one rAF clock;
- the lamp, floor and shadows;
- the lane cap.

Codex caps DPR at 1.5 and I cap it at 2. Merged: cap at 2, drop to 1.5 if the budget test fails.

---

## 2. Anything that changes or weakens a Y idea, or breaks a build principle or hard limit

**In Codex's plan**

1. **Y13 (7 traits, as Yao picked).** Codex counts "five pairwise edge traits plus one attacker shooting threat" and calls that the 7, with "strong-hand knowledge separate". That's 6. Strong hand (left/right per player) is Yao's seventh, a locked decision row. The data keeps `strong_hand` on `Player`, so nothing is dropped, but the miscount risks the matchup panel and V12 treating strong hand as not a trait. Shooting threat also can't be used in conditions, so one of the 7 traits is inert in practice.
2. **Y16 (know the weak hand and force him that way).** "Knowing it is the first defensive read", but the schema can only say which hand, not whether the defender knows it. The opener can't require knowledge. That doesn't change Y16, but Y16 can't be built as stated with this schema.
3. **Y19 (not modeled yet).** No `not_modeled` terminal in the schema, despite its own §8.
4. **Build principle "ban things that need fine judgment".** React is added without banning `useEffect`, which is the talk's own example.
5. **Build principle "plan the contracts tightly".** The read schema is declared "not final", with a catch-all value union.
6. **Yao's v8 "no numeric positions in knowledge" and the brief's pose handoff rule.** `PoseSequence` carries world `Vec3` frames, and the plan doesn't say it lives outside knowledge. Either numbers enter knowledge, or Claude can no longer declare sequences there.
7. **Hard limits** (no physics, no external 3D assets, no backend): not broken.

**Self-audit of my plan**

- **Recovery windows relax validator 3**, which is Claude-tagged but carries Y1 ("every move has a counter from the other side"). Y1 still holds: the recovery move must lead to an opposite-side window, so the attacker counters the recovery. No D→D→D.
- **Strong/weak spots and on-ball spot sharing** refine Yao's v8 spot decision. Both are already in my Questions for Yao. I build his stated version if he says no.
- **V06 symmetric, V12 "≥2 physical traits", V13 stricter.** These all strengthen. V12's extra rule is in Questions in case Yao finds it too strict.
- **Read defaults** risked silent satisfaction (Y19 honesty). Conceded above.

---

## 3. Is the defender a real decision maker? Are outcomes tiers, not certainties?

**Codex: mostly yes.**

- **Defender as decision maker.** The defender has moves, V06 forces reads on the ball handler, spacing and force are his opener, and V15 witnesses the Y17 contain-versus-anticipate split. But three things undercut it:
  - the defender's most important read (does he know the strong hand?) can't be stated;
  - read keys mix whose read is whose, so the defender's view of the ball handler is muddled;
  - the plan adds no defender decision points the brief lacks. In the jab-then-rip exchange the defender still only "reaches", and has no stay-down or bite choice.
- **Tiers.** Yes: four ordinal tiers, sum-and-clamp shifts, seeded sampling separate from forced outcomes, weights marked illustrative. One defect: its `Outcome` refine forces a tier on every terminal outcome, so a single-outcome terminal move fails. Its V08 has the same shot problem as the brief, since a shot move has no bad outcome. My answer is `stop` including blocks.

**Mine: yes.**

- **Defender.** V06 is symmetric. Recovery windows give the beaten defender his real choice (turn and run versus keep sliding). The jab splits into a defender window (stay down / reach / big retreat). Anticipate moves are added to branch A so Y17 isn't met on technicalities.
- **Tiers.** Same as Codex's, plus every outcome has a key so forced and sampled outcomes are addressable.
- **Gap both plans share:** tier provenance (see Shared blind spots).

---

## 4. Merged plan

Base: my round 1 plan (`plan-claude-code.md`). Everything there stands unless changed below. Each change is tagged **[C]** (from Codex), **[B]** (from a shared blind spot) or **[M]** (my original, restated because Codex disagreed).

### 4.1 Repo layout and stack

- Layout as in my round 1 §1, and the stack exactly as pinned there: Node 24 LTS, TypeScript 6.0.3, Vite 8.3.8, three 0.187.0, Zod 4.6.7, yaml 2.9.1, Vitest 5.1.0, Playwright 1.65.0, ESLint 10.14.0, typescript-eslint 8.72.2, Prettier 3.10.0, `@types/three` 0.187.0, `@types/node` 24.19.2, `@fontsource/barlow-condensed` 5.3.0. **[M]**
- No React, no fast-check, no tsx, no boundaries plugin. **[M]**
- Codex's "change a pin only through `DECISIONS.md`". **[C]**
- Commit `package-lock.json`. Use `npm ci` in CI. **[C]**

### 4.2 Schema

My round 1 §2, with these deltas:

```ts
// [C] Explicit reads: no defaults on live reads. Every state lists every read for every player.
//     Anchors (spot, facing, stance) were already required. Ball hand/position also become required.
export const OnBallDefender = z.strictObject({
  spot: E.Spot, facing: E.Facing, stance: E.Stance,
  distance: E.Distance, position: E.Position, shade: E.Shade,
  weight: E.Weight, hands: E.Hands, momentum: E.Momentum, hips: E.Hips,
});
export const BallHandler = z.strictObject({
  spot: E.Spot, facing: E.Facing, stance: E.Stance,
  strong_hand_shown: E.YesNo, weight: E.WeightShift, shoulders_hips: E.Turn,
  momentum: E.Momentum, eyes_on_rim: E.YesNo,
});
export const Ball = z.strictObject({ holder: E.Role, status: E.BallStatus, hand: E.BallHand, position: E.BallPosition });
// conditionOf() no longer needs to unwrap ZodDefault.

// [C] Ruleset in data (Y12)
export const Scenario = z.strictObject({ /* …as round 1… */ ruleset: z.literal("nba") });

// [B] Tier provenance: a tier is itself a basketball claim.
export const Likelihood = z.strictObject({
  base: E.Tier,
  base_claims: z.array(ClaimId).default([]),     // empty = estimate
  shifts: z.array(Shift).default([]),             // Shift.claims already exists
});

// [B] Foul value under NBA rules in a 1v1: a shooting foul pays free throws; a non-shooting foul
//     only gives the ball back at the check. One "defensive_foul = good" hides that.
//     Proposed split, which goes to Yao because it changes the brief's terminal table:
//     "shooting_foul" (good for offense), "non_shooting_foul" (neutral).
//     Until he decides, keep "defensive_foul" exactly as the brief has it.
```

Unchanged from my round 1, against Codex:

- reads nested by the role being read;
- `anyOf` multi-value conditions;
- pairwise `Matchup` with shooting threat inside `MatchupCondition`;
- `scouted_strong_hand` and `strong_hand_shown`;
- strong/weak spots;
- `distance` includes `sag`;
- outcome `key` and `label`, move `name` and `why`;
- `not_modeled`;
- `window: recovery | reset`;
- pose sequences in knowledge as beats and pose ids only;
- `reviewer: yao | accuracy_reviewer`. **[M]**

### 4.3 Validators, invariants, crawler

- My V01–V23 table stands. **[M]**
- **V10 tightened:** with explicit reads, a condition on a read the state doesn't list is impossible by construction, because Zod requires every field. **[C]**
- **New V24 (warning, [B]):** list every outcome tier with empty `base_claims` and no claim-backed shift. The report shows "tiers that are estimates" per branch.
- **Coverage reports** show the shortest and longest alternating path per branch, plus all early terminal paths. **[C]**
- **Crawler:** as in my round 1, plus Codex's separation of the seeded UI path from forced crawling (already the same in substance). The crawler asserts the terminal result screen (`[data-terminal]`, with the "make or miss not modeled" text present). **[C]**
- **Breadcrumb entries** store `(state, move, outcome, seed)` plus the timeline cursor at the end of the step. Codex's cursor makes the rewind assertion direct. **[C]**

### 4.4 Rig and one clock

- Effectors plus two-bone IK, a mirrored vocabulary, foot locking, auto-settle, pure `frame(t)` and pure cameras, all as in my round 1 §4. **[M]**
- **[B] Reads must be visible on the figure.** The state's reads choose its rest pose *and* apply parametric modifiers on top:
  - `weight: toes`: pelvis forward 4 cm, heels up;
  - `weight: heels`: pelvis back, toes up;
  - `hands: reaching`: lead hand extended toward the ball;
  - `hands: down`: both wrists below the hips;
  - `shade`: stance yaw 20° toward the overplayed side;
  - `hips: open_*` or `turned`: pelvis yaw;
  - `stance` sets pelvis height.

  These live in `poses/read-modifiers.ts`. The gate 4 screenshot grid is captioned with each state's reads, and Claude Code plus Yao confirm each read is visible.

### 4.5 Night court scene

As in my round 1 §5. Lights, materials and cameras are specified there with numbers; Codex's section is the same direction with fewer specifics. Codex's "dispose resources on teardown" and "no per-frame allocations" become lint-free review items in the gate 4 checklist. **[C]**

### 4.6 Task cards

My round 1 cards and lanes, including the 3a/3b split. **[M]** Changes:

- **Step 6:** Codex writes the check for each confirmed correction (validator, fixture, invariant or crawler assertion), and Claude Code updates the knowledge. The corrections log links both PRs. **[C]**
- **[B] Step 2 review in slices.** Yao reviews branch A in window clusters (opener; first exchange; contained subtree; beaten subtree), one PR each. Each cluster's playbook page is a fixed checklist:
  1. Are these the reads a player really uses here?
  2. Is each side's option list complete enough for rec level?
  3. Do the tiers look right under the default matchup and the listed trait flips?
  4. What's missing?

  Approving branch A means all clusters are approved.
- **[B] Playbook shows implied odds coarsely, for review only:** each outcome's share under the illustrative weights, bucketed as "most", "about half", "1 in 4", "1 in 10", "rare". Yao can then catch a tier set that implies nonsense (e.g. a steal one time in three). This is never shown in the app UI, so the "no exact probabilities" ban still holds there.
- **[C]** Kickoff owns `IDEAS.md` and the seed of `DECISIONS.md`. 1a never recreates them (already in my card's "Must not touch").

### 4.7 Risks and cuts

- My top 5 stand. Codex's risk 1 (thin or asymmetric claims) merges into my risk 3, and its "state schema too permissive or rigid" merges into my risk 2. **[M]**
- **New risk, a shared blind spot [B]: reads invisible on screen.** The figure may not show the read the button depends on. Mitigation: read modifiers and the captioned screenshot grid (§4.4).
- **Cut order:**
  1. stretch goals;
  2. backdrop extras;
  3. free orbit;
  4. custom B/C resolution poses;
  5. branch C;
  6. branch B.

  Slow motion and the scrubber are never cut. **[M]**

### 4.8 Brief issues

My §8 list stands in full (items 1–28). Added:

- **[C]** The terminal result screen is a UI contract: terminal name, which side it's good for, "make or miss not modeled", and "Rewind or New possession" buttons.
- **[C]** Hip check: the explanation teaches legal torso positioning and absorbing his line. Foul outcomes cover late or illegal contact, at base `even`.
- **[C]** Reach: an offered failure option with situational costs in its tiers, never "always wrong" wording.
- **[B]** Foul value split (§4.2) goes to Yao.
- **[B]** Tier provenance (§4.2, V24).

---

## Shared blind spots

Neither round 1 plan handled these.

1. **Tier provenance.** Both plans source the *technique* (the explanation) and show "draft" per move. But the tiers (steal `unlikely`, beaten `even`) are the most opinionated claims in the app, and both plans let them come from an agent's memory while the move shows as `sourced`. The chips will look authoritative. Fix: `base_claims` plus V24, and chips with no claim behind them get a dotted "estimate" style in the UI.
2. **What a tier means to an author.** Tiers are relative within a move and turned into weights, but neither plan tells the author what `even` means when a move has 3 outcomes. Two authors will write inconsistent tiers. Fix: a 5-line authoring guide in `knowledge-spec.md`:
   - likely = the usual result;
   - even = about as common as the usual one;
   - unlikely = clearly less common;
   - rare = surprising, but you'd see it within a week of pickup.

   Plus the playbook's coarse implied-odds buckets for Yao to sanity-check.
3. **Reads visible on screen.** Every button depends on a read (weight on his toes, hands reaching), yet no validator, invariant or crawler step checks that the animation *shows* it. A state can say `weight: toes` while the figure stands balanced. The product's whole point is learning to read cues. Fix: read modifiers (§4.4) and a captioned screenshot review at gate 4.
4. **Foul value is too coarse.** Under NBA rules in a 1v1, a reach at the top (non-shooting) gives the ball back at the check: close to neutral. A foul on the finish pays free throws. Both plans keep `defensive_foul = good`. That makes reaching look costlier than it really is in pickup, and it skews V08 ("bad outcome for the mover"). This goes to Yao, since it touches the brief's terminal table.
5. **Yao's review bandwidth.** Both plans gate step 2 and step 6 on Yao reading a playbook of about 30 moves × outcomes × tiers × matchup flips. Neither plans how a single human reviews that without rubber-stamping. Fix: cluster PRs with the fixed 4-question checklist (§4.6).

---

## Open disagreements

| Point | My position | Codex's position |
| --- | --- | --- |
| Pose data format | Knowledge declares beats + pose ids. `poses/` holds effector numbers with two-bone IK and a mirror | Per-frame joint `Vec3` positions plus world ball coordinates in the pose sequence, linear lerp |
| UI framework | Vanilla TS, updated from clock events | React 19 |
| Stack pins | Current versions verified today (TS 6.0.3, Vite 8.3.8, Zod 4.6.7, three 0.187) | 2025 baseline (TS 5.8.3, Vite 6.2.2, Zod 3.24.2, three 0.174) |
| Validator 3 | `recovery` window with guard rails, because the brief's golden branch fails strict alternation | Keep strict alternation as in the brief |
| Spot naming | Strong/weak-relative plus a render mirror | Absolute left/right |
| On-ball spot sharing | The pair may share. The defender is offset by `distance` / `shade` / `position` | No shared spot |
| Strong-hand knowledge | `scouted_strong_hand` setting + `strong_hand_shown` read | Read holds the hand (left/right). No known/unknown |
| Shooting threat in conditions | In `MatchupCondition` (gates and shifts) | On `Player` only, not usable in conditions |
| Matchup condition values | Single value or list | Single value only |
| Traits storage | One pairwise matchup object | Edge values stored per player |
| Read keys | Nested by the role being read, built from the state schema | Flat dotted keys, one catch-all value union |
| `not_modeled` | Terminal enum value | Prose only |
| Outcome identity | `key` + `label`. Move `name` + `why` | None |
| Single-outcome tier | Forbidden (V07) | The refine forces a tier on terminal outcomes |
| `rules.ts` timing | 3a, built alongside branch A | Step 3, after branch A |
| Property tests | Exhaustive enumeration, no fast-check | fast-check |
| V06 | Both sides must read the opponent | Defender only |
| Verification reviewer | `yao \| accuracy_reviewer` | `yao \| claude \| codex` |
| Slow motion | Never cut (free with one clock) | Among the first cuts |
| Force-weak flip table | A blocking contradiction. Add V23 and ask Yao | Not raised |

---

## Questions for Yao

Round 1 questions 1–8 in `plan-claude-code.md` still stand. These are new or sharpened by round 2:

1. **Opener shape** (raised by Codex). Is the defender's opener one compound button (spacing + force, e.g. "Crowd, force weak") or two choices in a row? Two in a row means D→D, which needs a recovery-style exception to validator 3. *Planned as:* compound buttons, with only the combinations that make basketball sense (crowd-force-weak, crowd-straight, balanced-shade, balanced-straight, sag-shade).
2. **Foul value under NBA rules** (touches Y12). Split `defensive_foul` into `shooting_foul` (good for the offense) and `non_shooting_foul` (neutral: ball back at the check)? *Planned as:* the brief's single `defensive_foul = good` until you decide.
3. **Tier provenance in the UI** (touches Y15, Y18). OK to show tier chips that have no research behind them in an "estimate" style, separate from the move's draft tag?
4. **Implied odds in the playbook.** OK for the review-only playbook to show coarse implied shares ("about 1 in 4") from the illustrative weights, never in the app? It's the fastest way for you to catch a nonsense tier set.
5. **Explicit reads.** Fine that every state spells out every read for both players (more YAML, no hidden defaults)? I conceded this to Codex.
