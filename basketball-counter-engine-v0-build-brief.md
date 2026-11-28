# Basketball Counter Engine: v0 Build Brief

As of Nov 27, 2026 (v8: folds in the Claude Code + Codex brief review and Yao's answers: per-hand handle, NBA rules, coarse court spots, coverage checks gate from step 3. Review trail: `docs/review/`)

## Goal and scope

v0 plays one real 1v1 situation (check ball at the top) in 3D, with **both players reading and countering each other**. The core interaction: you see the current state, you click a transition button (a move for whichever side is deciding), the animation plays, and you land in the next state with new buttons. Like poker, no move wins every time. Each one has a likelihood that shifts with the matchup and with what you've read about your opponent.

**Must have**

- Knowledge schema v0 and a validator CLI, plus broken fixtures that prove the validator catches bad data
- **Research built in**: every move links to research notes with sources. Unsourced content shows as "draft" in the app
- One scenario: check ball at the top. The defender opens by picking his spacing (crowd, balanced, sag) and which way to force (weak hand or straight up)
- **Two-sided counter chains**: every move from either side has at least one counter from the other side, chained at least 4 moves deep in every branch, with failure and recovery paths
- **Likelihood tiers** on every outcome of a move with more than one outcome (likely / even / unlikely / rare), shifted by the matchup
- Engine: knowledge plus matchup settings in, a timeline of keyframes out
- **State explorer UI**: current state, transition buttons for the deciding side, animation plays on click, a breadcrumb trail of the chain so far (click any step to rewind)
- 3D scene: outdoor half court at night, white ball-stick figures with big ball heads, courtside camera (full look in the scene and UI section)
- Perspective toggle (attacker or defender) and a matchup panel with the 7 traits (Yao's 6, with handle split per hand)
- Every option and explanation on screen traces back to a knowledge record id

**Stretch (only once every must-have gate is green)**

- Tendencies and exploits: set what you've read on the opponent ("bites on shot fakes", "always reaches") and see how the best move changes
- Auto-play mode: the engine picks both sides by likelihood and plays a whole possession
- Static deploy and a demo GIF

**Out for v0**

- 2v2 and up, help defense, zones
- Physics, ML, RL, motion capture
- External 3D assets (skips license review entirely)
- Accounts, backend, database

Core rule: knowledge first. Delete the renderer and the knowledge files plus validator still stand on their own.

## Kickoff: how to start in Orca

Do these in order before any code gets written.

1. **Fresh repo, brief first.** Create an empty repo and make this brief the first commit, before any agent touches it, so agents start from a clean template
2. **Protect the Y list early.** Push to GitHub, add `IDEAS.md` with the Y list, set `CODEOWNERS` so Yao owns it, and turn on branch protection for `main`. `CODEOWNERS` only blocks anything once branch protection is on, so do this before agents open PRs
3. **Run the plan duel (Y7).** In Orca, give Claude Code and Codex each their own worktree. Paste the round 1 prompt from the planning duel section into both, with the instruction "plan only, no code yet." When both finish, give each the other's plan with the round 2 prompt and let them argue
4. **Yao decides.** Read both merged plans, make the calls, and write them into `DECISIONS.md` with one line of why each. Seed it with the v8 review decisions (`docs/review/Brief_review.md`). If either agent tries to change a Y idea, point it back to the Y list
5. **Expect pushback on Claude's parts.** Schema shape, validator count and tier names are all fair game. That's the point of the duel. Anything Yao is unsure about can go back to Claude for a second opinion
6. **Then start the build plan.** Step R (research) can start alongside the duel, since it writes only `research/`. Step 1a starts once `DECISIONS.md` is written

## Build principles

These come from the two videos you shared, plus the research rule you added. Every rule later in this brief traces back to one of them.

**From "All code is slop, except mine" (Lauren Tan)**

| Principle from the talk | What it means here |
| --- | --- |
| Agents copy whatever is already in the codebase, good or bad. One timer hack became 183 timers in about 5 weeks | The first branch is the template every agent will copy. Build it slowly, by hand with one agent, until it's clean. No parallel building before that |
| The inverted pyramid: fix it in the code or API first, then a deterministic check (lint, types, tests), then AGENTS.md, and human review last | Every correction to an agent becomes a schema rule, lint rule or test where possible. AGENTS.md stays short and points to where the rules live |
| Ban things that need fine judgment to use well (her team banned React's useEffect in product code) | The banned patterns list: no single right answer, no numeric ratings, no free-text conditions, no stray timers |
| Comments are notes too. Her team cut about 65,000 comments to about 1,200 | Basketball explanations live in knowledge records, not code comments |
| Verification is the most important step. Review the evidence, not every line. Her team used a tool that auto-clicks through the UI hunting for rule violations | Every build step has a gate plus required evidence. A graph crawler clicks every transition button in every state |
| Don't build the software factory yet | Max 2 agents building at once. Automation only after reviews stop finding problems |
| Keep the bad numbers on the chart | Gate reports list warnings and failures openly |

**From the planning video** (I couldn't open it; this is from your summary)

- Plan before building: this brief, then the plan duel, then `DECISIONS.md`
- Plan the contracts tightly (schema, folder ownership, gates) and keep content flexible
- A short throwaway spike counts as planning

**Research is part of the build, not a side task**

- No basketball claim enters `knowledge/` without a research note behind it, or it ships marked as a draft
- Each new branch or scenario starts with a research pass before any knowledge is written
- Claims backed by a single source get flagged until a second source or a reviewer confirms them

## Whose idea is what

**Ideas tagged Y are Yao's.** Agents may propose how to build them, but may not change, drop, weaken or contradict them. If an agent thinks a Y idea is wrong, it writes the concern as a question for Yao in `DECISIONS.md` and still builds it as stated.

**Everything else is Claude's proposal** (schema, validators, tier names, folder layout, agent roles, timings, branch content, UI details, colors). Those are open to debate in the plan duel.

In the repo, this list lives in `IDEAS.md`, protected by `CODEOWNERS` so only Yao can approve changes to it (a deterministic check, not a polite request).

| ID | Yao's idea |
| --- | --- |
| Y1 | Offense and defense counter each other dynamically. Both sides are shown, not just the attacker |
| Y2 | Physical athleticism changes the answer and has to be acknowledged |
| Y3 | Knowledge first, then build the visualization simulator on top of it |
| Y4 | 3D, but minimal viable first |
| Y5 | Built for himself first, potentially a product. A meaningful problem |
| Y6 | Good setup first so junk doesn't pile up later, and planning well is a skill (from the two videos he shared) |
| Y7 | Workflow: think it through with Claude, then Claude Code and Codex argue, then a comprehensive plan, then execute in Orca |
| Y8 | A lock-in vibe code project with no fixed timeline: build honestly at whatever speed it takes |
| Y9 | Verification at every building step |
| Y10 | 1v1 first, then 2v2, 3v3, other scenarios, 5v5 |
| Y11 | Start from check ball at the top into a basic triple threat |
| Y12 | Regular basketball rules |
| Y13 | Use traits actually sized up in real 1v1. He picked all 6 from Claude's list |
| Y14 | Defense-first, drawing on Jrue Holiday and Oliver Xu |
| Y15 | Online research is part of design and build, for defense and offense (e.g. 十字进攻) |
| Y16 | Know the attacker's weak hand and force him that way |
| Y17 | Speed sets the defensive style: a much faster defender can play safe; a slower one has to rely on prediction and probability |
| Y18 | There are optimal plays with probabilities, but it depends, like poker |
| Y19 | Basketball has a lot of variation, which is why it's hard to model |
| Y20 | The UI: all the possible states with transition buttons, then the animation plays |
| Y21 | The crowd branch is one example of many scenarios |
| Y22 | The look: white ball-stick figures with a big ball head, courtside POV, 1v1 half court, green floor, dark night, street lamp, minimal outdoor streetball vibe |
| Y23 | Fundamentals are built in, like "hands down, man down" |
| Y24 | Later scenarios: bully ball, small guarding big and how to steal |
| Y25 | His ideas are labeled so agents can't change them |

## Locked decisions

These are settled. The Origin column says whose call it was. Rows tagged only "Claude" can be challenged in the plan duel; after that, changes need a `DECISIONS.md` entry.

| Topic | Decision | Origin |
| --- | --- | --- |
| Perspective | Two-sided. Both players are decision makers with their own reads, options and counters | Y1 |
| Content emphasis | Defense-first. The defender's thinking draws on Jrue Holiday and Oliver Xu | Y14 |
| Defensive style by speed | Quickness defender edge: **contain** (mirror, stay in front, rarely gamble). Quickness attacker edge: **anticipate** (cushion, cut off his strong side early, studied swipes, beat him to the spot) | Y17 (the two mode names: Claude) |
| Start | Check ball at the top, attacker in triple threat | Y11 |
| Defender's opener | Picks spacing (crowd, balanced, sag) and force direction (weak hand or straight up) from the matchup | Y16 (the 3 spacing options: Claude) |
| Outcomes | Likelihood tiers, never guaranteed. A good decision can still lose | Y18 (tier names likely / even / unlikely / rare: Claude) |
| Modeling honesty | The graph covers common decisions, not all of basketball. Situations outside it show as "not modeled yet" instead of a made-up answer | Y19 (the label: Claude) |
| Fundamentals | Coaching basics like "hands down, man down" are their own records, linked to the moves they govern | Y23 (record format: Claude) |
| Rules | NBA rules (gather step and travel, carry, legal guarding position, verticality, restricted-area charge, fouls). No closely guarded 5-second count | Y12 (NBA as the ruleset: Yao, v8) |
| Decision windows | Sequential only in v0: one side decides per window. No simultaneous windows until a joint resolution model exists | Claude + Codex review, v8 |
| Court placement | Coarse and repeatable: each state places each player on a named spot with a facing. No numeric positions in knowledge | Yao, v8 |
| Outcome scope | Shots end the possession as open or contested. Make or miss is not modeled in v0, and the UI says so | Claude + Codex review, v8 |
| Rep format | One possession per rep, no game scoring | Claude |
| Matchup traits | Quickness, size/length, strength, strong-hand handle under pressure, weak-hand handle under pressure: compared between the players (attacker edge / even / defender edge) | Y13 (list proposed by Claude, picked by Yao; handle split into a parameter per hand: Yao, v8) |
| Shooting threat | Rated for the attacker only: none / streaky / reliable | Y13 (attacker-only rating: Claude) |
| Strong hand | Left or right, per player. Knowing it is the first defensive read | Y16 |
| Live reads: attacker reads the defender | Distance, stance height, lead foot, weight (heels / balanced / toes), hands (down / quiet / active / reaching), momentum, hip direction | Claude |
| Live reads: defender reads the attacker | Strong hand, ball position (high / low / protected), ball status (triple threat / live dribble / gathering / picked up), weight shift, shoulders and hips, momentum, eyes on rim | Claude |
| Main interaction | State explorer: transition buttons, then the animation plays | Y20 (breadcrumb, tier chips, perspective toggle: Claude) |
| 3D look | White ball-stick figures with big ball heads, outdoor court at night, green floor, one street lamp, courtside camera | Y22 (ball joints, foot rings, orange ball, extra cameras: Claude) |
| Target player | Rec and pickup hoopers. Every record carries a level tag | Picked by Yao |
| Team size | 1v1 now. Player ids and roles from day one so 2v2+ doesn't need a rewrite | Y10 (data model: Claude) |
| Research | Part of design and build, both sides | Y15 |
| Verification | A gate with evidence at every build step | Y9 |
| Agents | Claude Code, Codex, Cursor, coordinated in Orca | Y7 |
| Pace | No fixed timeline. Each step starts when the one before it passes its gate | Y8 |

## Research: sources and process

### Where v0's defensive thinking comes from

| Source | What it gives the knowledge base | Status |
| --- | --- | --- |
| Jrue Holiday breakdowns ([summary of Coach Mike's breakdown](https://summyt.app/summaries/entertainment/jrue-holiday-lockdown-breakdown-HgQMs_hbgOk), [The Ringer](https://www.theringer.com/nba/2020/6/17/21293838/top-5-nba-on-ball-defenders-kawhi-leonard), [ESPN profile](https://abc7ny.com/post/how-6-foot-4-guard-became-most-feared-defenders-nba/16347360/)) | Win the first dribble chest to chest. Same-side swipe at the gather. Hip check to pin the hips (foul risk if mistimed). Fight for position until you lose it, then poke the ball loose. Strength lets a smaller defender play bigger | Sourced from secondhand summaries. Watch the original breakdown to confirm |
| Forcing the weak hand ([NFHS](https://nfhs.org/articles/how-its-coached-and-how-its-called-basketball-guarding/), [US Sports Camps](https://www.ussportscamps.com/tips/basketball/3-tips-ball-defense), [Breakthrough Basketball](https://www.breakthroughbasketball.com/defense/onball)) | Overguard the strong side: drop the foot on that side, lead hand up, push him to his weak hand. At arm's length on a triple-threat catch, one hand high, one low, forcing the weak side | Sourced, multiple coaching sources agree |
| Oliver Xu, "The NBA Stopper" (Hong Kong pro guard, ex-Rice; [went viral guarding Klay Thompson](https://www.scmp.com/sport/hong-kong/article/3270839/video-nba-star-thompsons-shooting-woes-against-random-hooper-xu-goes-viral)). Posts as @howtomakethenba on [Instagram](https://www.instagram.com/howtomakethenba/), TikTok and YouTube, plus the bilingual [Gains Don't Stop podcast](https://podcasts.apple.com/nz/podcast/gains-dont-stop-podcast/id1800145512) | Defense as probability: angles, timing, being right more often than wrong, and taking studied risks on steals instead of always playing safe ([his LinkedIn post](https://www.linkedin.com/in/oliverxuu/)). Film study on where players put the ball when tired or pressured. On-ball key: mirror the attacker's movement, hand up to discourage the shot without fixating on one spot (his TikTok) | Sourced from his own posts. Next: pull transcripts from his YouTube defense videos ([good vs great defense](https://www.youtube.com/watch?v=xfQu5Yj5VjI), [defense workout](https://www.youtube.com/watch?v=gPVKHsBTBY0), [Asian Games defense clips](https://www.youtube.com/watch?v=80i1KSHfBTE)) and the podcast's defense episode |

### Offense research track (Claude Code runs this in the research pass)

Defense is where your own knowledge is strongest, so the offense side leans harder on outside sources. Same rules: claims with sources, summarized in our own words, single-source claims flagged.

| Lead | What to pull from it | Status |
| --- | --- | --- |
| 十字进攻 | Yao named it but has no link. Search Bilibili, Douyin, YouTube and Chinese coaching sites for the term and figure out whether it's a creator, a course or a concept | If nothing solid turns up, log it as "not found" in the research notes and move on. Don't invent what it means |
| Chinese breakdown articles on 突破 (e.g. [this one on driving technique](https://blog.sina.com.cn/s/blog_531855a50102dsaj.html)) | Before picking a lane, read the defender's position, distance, footwork and center of gravity. The first step's explosiveness decides the drive. Counter with a between-the-legs switch when he recovers | To verify against more sources |
| Read & React offense ([coaching notes](https://www.coachesclipboard.net/ReadandReactOffenseNotes.html)) | Layered reads and reactions to defensive adaptations | From your original spec, not yet re-checked |
| Bilibili, Douyin and YouTube 1v1 offense creators | Triple threat reads, jab series, attacking a forced weak hand, counters to chest-to-chest defense | Search in both English and Chinese. Use `yt-dlp` for captions |
| Oliver Xu's 1v1 videos as the attacker | How he attacks, and what beats defenders like him | Same transcript method |

Offense content must answer the defense, not just list moves: for every defender move in the knowledge base, the research should find at least one attacker counter and the conditions where it works.

**Defensive philosophy the knowledge base follows** (from Jrue and Oliver together)

- **Speed decides how safe you can play (Y17).** A much faster defender can contain: mirror, stay in front, almost never gamble. A slower defender can't win the race, so he plays the odds: predict where the attacker goes, take angles early, and take studied risks. Oliver Xu's trainer [describes him](https://nocapphysio.com/video) as not the most gifted athlete, which fits the second style. Jrue mixes both, using strength to stay in front
- For the slower defender, defense is a probability game, not a safety game. A good defender takes calculated risks he has studied, accepts getting burned sometimes, and stays right more often than wrong. This is why every outcome has a likelihood tier
- Know the attacker before the play starts: strong hand, where he puts the ball under pressure, what he does when tired. This feeds the force-the-weak-hand opener now and exploit mode later
- On the ball: mirror him, stay chest to chest, win the first dribble, and attack the ball when it's exposed at the gather
- Strength and angles let a smaller defender play bigger

**Getting video transcripts:** YouTube and Douyin pages usually block agents. On your own machine, `yt-dlp --write-auto-subs --sub-lang en,zh --skip-download <url>` saves just the captions, which Claude Code can then read. Research notes summarize in our own words; transcripts never get copied into the product.

### Research process (runs before every new branch or scenario)

1. **Collect**: Claude Code with web search pulls coaching articles, breakdowns and research. You add video links and transcripts (Douyin and YouTube often can't be read by agents, so paste transcripts like you did for the talk)
2. **Write notes**: readable notes per topic in `research/`, e.g. `research/on-ball-defense.md`, plus every claim in one machine-readable file, `research/claims.yaml`, so the validator can check claim ids. Each claim gets an id, a one-line summary in our own words, its sources with dates, and how much the sources agree
3. **Link**: every knowledge record lists the claim ids it's built on in `verification.claims`
4. **Check**: Codex spot-checks a sample of claims against their sources. You decide the conflicts
5. **Flag**: single-source claims and anything from memory stay `proposed` and show as draft in the app

Every source has a `kind`: `primary_video`, `coaching_article`, `rulebook`, `interview`, `profile`, or `ai_summary`. `profile` and `ai_summary` sources (like the summyt.app Jrue summary, or a LinkedIn profile page) can point the research somewhere but never count toward `sourced`. A link alone isn't evidence that a source was read: the note says what was read (article text, captions, or a transcript Yao pasted). Agents can't reliably read YouTube or Douyin, so Yao runs `yt-dlp` for captions; if a source can't be read, the note logs it as "not read" and its claims stay `proposed`.

```yaml
# research/claims.yaml
- id: rc-force-weak-hand
  claim: Overguard the strong side and push the ball handler to his weak hand
  sources:
    - url: https://nfhs.org/articles/how-its-coached-and-how-its-called-basketball-guarding/
      kind: coaching_article
      accessed: 2026-11-27
    - url: https://www.ussportscamps.com/tips/basketball/3-tips-ball-defense
      kind: coaching_article
      accessed: 2026-11-27
  agreement: consistent
```

## Knowledge model and schema

Basketball has a lot of variation, which is why it's hard to model (Y19). So the knowledge base doesn't pretend to cover everything. It maps the common decisions, puts conditions on every answer, uses likelihoods instead of certainties, and marks anything outside the graph as "not modeled yet."

A possession is a chain of **decision windows**. In each window one player picks a move based on his live reads and the matchup (sequential only in v0). Each outcome carries a likelihood tier. That gives a two-sided counter graph with odds, like a poker hand tree.

The graph is the truth: a move leads to states through its outcomes, and the moves available in those states are the other side's answers. The `counters` field on a move is an authored annotation that makes the YAML readable; the validator checks it against the graph so it can't drift.

Knowledge is authored as YAML in `knowledge/` and validated by a Zod schema in `schema/`, which also generates the TypeScript types the engine uses. Reads and conditions name players by role (`ball_handler`, `on_ball_defender`), never "attacker" or "defender"; the UI may label them that way.

**Record types**

| Type | What it is | Key fields |
| --- | --- | --- |
| `state` | A decision window. In the UI, a screen with transition buttons | `id`, `decider` (`ball_handler` or `on_ball_defender`), `anchors` per player (`spot`, `facing`, `stance`), `live_reads` per player, `ball` (holder, status), `description` |
| `move` | A transition button. Same record type for both sides | `id`, `side`, `from_states`, `counters` (checked annotation), `reads`, `matchup`, `mechanisms`, `outcomes`, `explanation`, `poses` (the attempt segment), `level`, `verification` |
| `outcome` | Where a move can lead, with odds | `next_state` or `terminal`, `likelihood`, `poses` (the resolution segment) |
| `pose_sequence` | Keyframes the renderer plays for one segment, both players | `id`, ordered pose ids with timing per player, a one-line description of the body motion |
| `scenario` | A start state plus the players in it | `id`, `start_state`, `players` (id, role, team) |
| `principle` | A fundamental like "hands down, man down" (Y23). Moves link to the principles they follow or break | `id`, `side`, `rule`, `why`, `moves`, `exploited_by` (the other side's move that punishes breaking it) |
| `tendency` (stretch) | Something you've read on the opponent | `id`, `side`, `shifts` (which outcomes get more or less likely) |

**Where reads come from.** Live-read values live on states, not only on moves. A move's outcomes lead to states that differ in what the other side can now read: crowding can land in a set stance (likely) or an overplay with weight on the toes (unlikely), and those are two different states with different buttons. A move's `reads` must be satisfiable in every one of its `from_states`. A player can only condition on what he can actually see; hidden facts (the opponent's matchup traits) work through likelihood shifts, not reads.

**Where players stand.** Each state places each player on a named `spot` (closed enum: `top`, `top_left`, `top_right`, `left_wing`, `right_wing`, `left_elbow`, `right_elbow`, `left_block`, `right_block`, `rim`, ...) with a `facing` and a `stance`. No numbers in knowledge. The renderer owns one deterministic map from spot to court coordinates and draws the curves between them. Every animation ends at its destination state's anchors.

**How a move animates.** A move plays a shared attempt segment (`move.poses`), then the resolution segment of whichever outcome happened (`outcome.poses`). A swipe that steals and a swipe that misses share the reach and differ after it.

**Terminals.** A closed list, each with a fixed value for the offense (the defense's is the inverse):

| Terminal | Offense |
| --- | --- |
| `finish_open`, `shot_open`, `defensive_foul` | good |
| `finish_contested`, `shot_contested` | neutral |
| `stop`, `steal`, `turnover`, `offensive_foul` | bad |

Make or miss is not modeled in v0. A possession that leaves the graph shows "not modeled yet".

**Example: a fundamental**

```yaml
id: p-hands-down-man-down
type: principle
side: on_ball_defender
rule: Keep your hands active and up on a shooter
why: Hands down gives him a free look, so a defender with his hands down is already beaten
moves: [d-crowd-force-weak, d-balanced-mirror, d-closeout-controlled]
exploited_by: [o-shoot-off-check]    # attacker reads on_ball_defender.hands = down and shoots
level: rec
verification: { status: proposed, claims: [], reviewer: yao }
```

Other fundamentals to seed in the research pass: stay between your man and the basket, don't reach, see the ball, chin the ball under pressure, stay low, no false steps. Each one gets a principle record and at least one move from the other side that punishes breaking it.

**Example: the defender's opening move**

```yaml
id: d-crowd-force-weak
type: move
side: on_ball_defender
from_states: [w-check-ball]
counters: []                          # opening move
reads:
  ball_handler.strong_hand: known
  ball_handler.ball: triple_threat
matchup:                              # when the move is offered at all
  quickness: [even, defender_edge]    # crowding a quicker player invites the blow-by
mechanisms: [displacement, commitment]
outcomes:
  - next_state: w-crowd-set
    likelihood: { base: likely }
    poses: ps-crowd-settle
  - next_state: w-crowd-overplayed    # weight on his toes, open to the cross back
    likelihood: { base: unlikely }
    poses: ps-crowd-lean
explanation: >
  Get up close and overguard his strong side: foot dropped on that side,
  lead hand up. He has to go weak hand or beat you with a counter.
poses: ps-crowd-force-weak
level: rec
verification:
  status: sourced
  claims: [rc-force-weak-hand]
  reviewer: null
```

**Example: an outcome with a likelihood that shifts with the matchup**

```yaml
id: d-same-side-swipe
type: move
side: on_ball_defender
from_states: [w-drive-defender-responds]
counters: [o-drive-weak-hand]
reads:
  ball_handler.ball: gathering
  ball_handler.ball_position: high
matchup:
  weak_hand_handle: [even, defender_edge]
outcomes:
  - terminal: steal
    likelihood:
      base: unlikely
      shifts:
        - when: { weak_hand_handle: defender_edge }
          step: +1                    # one tier more likely
    poses: ps-swipe-steal
  - terminal: defensive_foul
    likelihood: { base: unlikely }
    poses: ps-swipe-foul
  - next_state: w-defender-beaten
    likelihood: { base: even }        # miss the swipe and you're behind him
    poses: ps-swipe-miss
explanation: >
  Let his drive push you back a little while staying in front. When he
  gathers and the ball is exposed, swipe it on the same side as his dribble.
poses: ps-same-side-swipe
level: rec
verification:
  status: sourced
  claims: [rc-jrue-same-side-steal]
  reviewer: null
```

**How conditions and tiers resolve.** One mechanism per job:

- `reads` and `matchup` decide whether a move is offered at all. All listed conditions must hold. There is no separate `requires` field; ball legality is a read on ball status
- `likelihood.shifts` decide how likely each outcome is. Every matching shift applies, each moves the tier one step, and the result is clamped between rare and likely
- Outcomes have no conditions of their own: every listed outcome can happen, only its tier changes
- Tiers are relative within a move. A move with one outcome has no tier
- Nothing ranks moves or names a best one. The UI shows each move's outcomes with their tiers

Both rules live in one pure function, `engine/rules.ts` (eligibility plus tier resolution). The validator, the engine and the UI all import it, so they can't disagree.

Likelihood tiers are knowledge (what coaches and sources agree on). For animation and auto-play, the engine turns tiers into weights from one config file (`engine/likelihood.ts`). Those weights are illustrative, not measured, and the UI says so. Exact percentages are allowed only if a sourced dataset backs them.

Every enum (traits, live read values, ball status, tiers, terminals, spots, facings, mechanisms, sides) is a closed list in `schema/enums.ts`. Free-text fields are only `description` and `explanation`.

## The v0 scenario: check ball at the top

### How a possession flows

The defender opens by choosing spacing and force direction. Then the two sides trade moves until the possession ends. In the app, each box here is a state with transition buttons.

```mermaid
flowchart TD
    classDef off fill:#fde7d9,stroke:#d9622b,color:#000
    classDef def fill:#dbe9fb,stroke:#2b6cd9,color:#000
    classDef out fill:#eeeeee,stroke:#888888,color:#000

    CB([Check ball at the top,<br/>attacker in triple threat]):::out
    D0["DEFENSE: picks spacing and<br/>which way to force him"]:::def
    O1["OFFENSE: reads it,<br/>picks an attack"]:::off
    D1["DEFENSE: reads the attack,<br/>picks a counter"]:::def
    O2["OFFENSE: reads the counter,<br/>picks a counter-counter"]:::off
    D2["DEFENSE: recovers or<br/>contests legally"]:::def
    OUT([Outcome: shot, rim finish, stop,<br/>steal, turnover, foul]):::out
    RS([Reset: back to a fresh read]):::out

    CB --> D0 --> O1 --> D1 --> O2 --> D2 --> OUT
    D1 -->|offense contained| RS
    D2 -->|nobody gained an edge| RS
    RS --> O1
```

Orange is the attacker deciding, blue is the defender deciding.

### Window 0: triple threat after the check (Y11)

Every branch starts here. Windows are sequential in v0: the defender sets up first, then the attacker sizes him up from triple threat (shoot, drive, or probe). Once the defender's spacing shows, the attacker's options below carry into each branch, and the branch tables list the ones that fit that spacing.

| Side | Option | Picks it when |
| --- | --- | --- |
| D | Guard the triple threat: arm's length, one hand high on the shot, one hand low on the ball, shading his strong side if he knows it | Default. Then picks crowd, balanced or sag from the matchup |
| O | Shoot right off the check | Defender's hands are down or he's sagging, and shooting is reliable ("hands down, man down", Y23) |
| O | Jab series: jab and go, jab and shoot, jab and cross | To read his reaction before committing |
| O | Shot fake | He's crowding with hands up and likely to rise |
| O | Rocker step | Probe both directions without losing the pivot foot |
| O | Direct drive | He's flat-footed or leaning |
| O | Rip through | His hands are reaching for the ball |

### The golden branch: crowd and force the weak hand

One branch of many, fully built out on both sides. It's the template the other branches copy.

```mermaid
flowchart TD
    classDef off fill:#fde7d9,stroke:#d9622b,color:#000
    classDef def fill:#dbe9fb,stroke:#2b6cd9,color:#000
    classDef out fill:#eeeeee,stroke:#888888,color:#000

    D0["D: Crowd him, overguard<br/>his strong hand"]:::def
    O1["O: Drive weak hand,<br/>fast"]:::off
    O1b["O: Cross back to strong<br/>hand vs the overplay"]:::off
    O1c["O: Jab, then rip through<br/>vs reaching hands"]:::off
    D1["D: Win the first dribble,<br/>chest to chest"]:::def
    D1s["D: Same-side swipe<br/>at the gather"]:::def
    D1r["D: Reach<br/>(failure move)"]:::def
    O2["O: Cut off, so spin,<br/>pull up, or retreat"]:::off
    D2a["D: Stay square,<br/>contest high"]:::def
    D2b["D: Beaten, so turn and<br/>run rim-side"]:::def
    O3["O: Read his recovery:<br/>pull up if he overruns,<br/>finish if he trails"]:::off
    D3["D: Chase-down contest<br/>or go vertical"]:::def
    ST([Steal]):::out
    OUT([Shot, finish, stop, or foul]):::out

    D0 --> O1 & O1b & O1c
    O1 --> D1 & D1s
    O1b -->|he overplayed| D2b
    O1b -->|he recovers| D1
    O1c -->|he reaches| D1r
    D1r -->|foul or blow-by| D2b
    D1 -->|contained| O2 --> D2a --> OUT
    D1 -->|beaten| D2b
    D1s -->|clean| ST
    D1s -->|missed| D2b
    D2b --> O3 --> D3 --> OUT
```

### Exchange tables, all three branches

Each row is one decision window, which is one screen of buttons in the app. Claim ids point to the research notes.

**Branch A: crowd and force the weak hand**

| # | Side | Move | Picks it when | Likely result | Claims |
| --- | --- | --- | --- | --- | --- |
| 1 | D | Crowd, overguard his strong side, lead hand up | Strong hand known. Quickness even or defender edge (vs a quicker shooter, play balanced instead) | Takes away the jumper and the strong-hand drive. Usually he settles in a set stance; sometimes he overplays onto his toes | rc-force-weak-hand |
| 2 | O | Drive weak hand, fast | Weak-hand handle even or better, quickness even or better | Window 3 | proposed |
| 2 | O | Cross back to the strong hand | He's leaning hard to the strong side, weight on his toes | He's beaten if he overplayed, otherwise window 3 | proposed |
| 2 | O | Jab, then rip through | His hands are reaching | Foul or a lane | proposed |
| 3 | D | Win the first dribble: chest to chest, absorb the bump, beat him to the spot | Strength and quickness even or defender edge | Contained (likely), a charge if he's set outside the restricted area (rare), or beaten | rc-jrue-first-dribble |
| 3 | D | Same-side swipe at the gather | He gathers high or loose. Weak-hand handle even or defender edge | Steal (unlikely, one tier better with a weak-hand handle edge), else beaten. A studied risk, not a blind gamble | rc-jrue-same-side-steal, rc-oliver-studied-risk |
| 3 | D | Hip check: slide in to pin his hips | Strength defender edge | Knocks him off line. Foul if late | rc-jrue-hip-check |
| 3 | D | Reach | Never recommended. Failure move | Foul or blow-by | rc-no-reach (to research) |
| 4a | O | Spin back, pull up, or retreat dribble | Spin with a handle edge on the hand he's dribbling with. Pull up if shooting reliable. Otherwise reset | Window 5a, or reset | proposed |
| 5a | D | Stay square on the spin, contest the pull-up high, close space after a retreat | Read his hips and ball. No reaching | Outcome, or back to a crowd | proposed |
| 4b | D | Turn and sprint on a rim-side angle. Stop sliding | He's past your hip | Window 5b | proposed |
| 5b | O | Pull up if he overruns, finish if he trails. Far-side finish if he's longer | Read his recovery angle and length | Window 6b | proposed |
| 6b | D | Chase-down contest from behind, or go vertical at the rim | Length and timing. Don't foul the finish | Outcome | rc-jrue-chase-down |

Branches B and C get their claim ids in the research pass, the same way as branch A.

**Branch B: defender sags**

| # | Side | Move | Picks it when | Likely result |
| --- | --- | --- | --- | --- |
| 1 | D | Sag: a step or more off, wall the paint, still shade his strong hand | Attacker has the quickness edge and his shooting is none or streaky | Gives up the jumper on purpose |
| 2 | O | Shoot | Shooting reliable | Window 3 (closeout) |
| 2 | O | Go downhill to make him commit | Shooting not reliable | Window 3 (wall up) |
| 3 | D | Closeout: hard, controlled with a high hand, or stay home | Controlled is the default. Hard only with the quickness edge. Stay home vs a weak shooter | Window 4 |
| 3 | D | Wall up: chest in front, vertical, no reaching | He's driving at you | Window 4 |
| 4 | O | Drive by a hard closeout, one-dribble pull-up vs a controlled one, floater or bump vs the wall | Read his momentum. Floater if he's longer, bump if you're stronger | Window 5 |
| 5 | D | Beaten on the closeout: turn and run rim-side. Vs the floater: contest without leaving early | Same recovery rules as branch A | Outcome |

**Branch C: defender balanced**

| # | Side | Move | Picks it when | Likely result |
| --- | --- | --- | --- | --- |
| 1 | D | Balanced: arm's length, low stance, weight centered. Mirror his movement, hand up to discourage the shot without fixating on one spot | Traits mostly even, strong hand unknown | Neither side has an edge yet (claim: rc-oliver-mirror) |
| 2 | O | Probe: jab, shot fake, or hesitation | To force a commitment | Window 3 |
| 3 | D | Stay disciplined: small retreat on the jab without opening his hips, stay down on the fake | The right default | Window 4 |
| 3 | D | Bite: big retreat on the jab, or rises on the fake | Failure move | Retreat: now he's sagging (branch B). Rise: drive past him (branch A, window 4b) |
| 4 | O | Re-probe, attack his strong hand, or reset | He stayed disciplined | Window 5 |
| 5 | D | Learn his strong hand and switch to forcing his weak hand | You've seen which way he wants to go | Branch A, window 1 |

### Where the matchup changes the answer, both sides

**Defender**

| Default | Flips when | Do this instead |
| --- | --- | --- |
| Contain: mirror, stay in front, rarely gamble (Y17) | Quickness: attacker edge | Anticipate: give a cushion, cut off his strong side early, take studied swipes, beat him to the spot |
| Force the weak hand | Weak-hand handle: even or attacker edge | Play him straight up |
| Crowd a good shooter | Quickness: attacker edge | Play balanced, small cushion, contest late with length |
| Win the first dribble chest to chest | Strength: attacker edge | Beat him to the spot early instead of taking the bump late |
| Same-side swipe | Handle on his dribbling hand: attacker edge | Stay in front, don't gamble |
| Hard closeout | Quickness: attacker edge | Controlled closeout; give up the contested shot, not the drive |
| Slide to cut off the drive | Quickness: attacker edge | Turn and run early on a rim-side angle |

**Attacker**

| Default | Flips when | Do this instead |
| --- | --- | --- |
| Go where he forces you (weak hand) | Weak-hand handle: defender edge | Cross back to the strong hand when he overplays, or jab to back him off |
| First-step drive vs a crowd | Quickness: defender edge | Jab to back him off, then shoot if reliable, or reset |
| Drive through his body | Strength: defender edge | Change of pace, avoid the bump, finish with a floater |
| Shoot vs a sag | Shooting threat: none or streaky | Go downhill, make him close out |
| Layup when he trails | Size/length: defender edge | Far-side finish or reverse |
| Retreat and reset when cut off | Handle on his dribbling hand: attacker edge | Spin away from his momentum |

## Scene and UI

### The look (from your description)

| Element | Spec |
| --- | --- |
| Setting | Outdoor half court at night. Minimal, quiet streetball vibe |
| Floor | Green court with crisp white lines |
| Light | One street lamp, warm cone of light on the court, soft shadows. Dark sky, edges falling off into black |
| Background | Very minimal: maybe a faint chain-link fence silhouette and a distant skyline glow. Nothing busy |
| Players | White ball-stick figures: a big ball head, small balls at the joints (shoulders, elbows, wrists, hips, knees, ankles) and sticks between them. The joint balls make hips, knees and weight shifts easy to read. No faces. A thin glow ring at each player's feet: orange for the attacker, blue for the defender (same colors as the diagrams). Heads stay white so they never get confused with the orange ball |
| Ball | Orange, the brightest thing on screen |
| Default camera | Courtside POV: standing on the sideline about chest height, looking at the 1v1 at the top of the key with the hoop in frame |
| Other cameras | Top-down tactical view and free orbit, as toggles |

### The interaction

```mermaid
flowchart LR
    S[State screen:<br/>scene paused,<br/>reads shown] --> B[Pick a transition button<br/>for the deciding side]
    B --> A[Animation plays,<br/>courtside camera]
    A --> N[Next state screen,<br/>new buttons]
    N --> B
    N --> T[Breadcrumb trail:<br/>click any step to rewind]
    T --> S
```

- **Bottom bar**: transition buttons for whoever is deciding (orange for attacker, blue for defender). Each button shows a one-line "why" and its outcomes with their tiers as small chips (`steal · unlikely`, `beaten · even`). No single summary chip, and no button is marked best
- **Result of a click**: the outcome is sampled from the tiers with a seed, so a good decision can still lose. The scene says the weights are illustrative, and that shots end as open or contested with make or miss not modeled
- **Breadcrumb trail** across the top: D crowd → O drive weak → D chest to chest → ... Each step records state, move and outcome. Click any step to jump back and try another branch
- **Reads panel**: the key live reads for the side you're viewing, pinned near each player or in a slim side panel
- **Controls**: play, pause, scrubber, speed (1x, 0.5x, 0.25x), perspective toggle, camera toggle, matchup panel (collapsible)
- **Draft label**: moves without sourced claims show a small "draft" tag

### UI aesthetics prompt (for Cursor and Claude Code)

The [Claude frontend aesthetics cookbook](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics) helps with the 2D UI layer (buttons, panels, type), not the 3D scene. Its method: guide typography, color, motion and backgrounds separately, name inspirations, and call out defaults to avoid. Put this block in `AGENTS.md` for UI work:

```markdown
<frontend_aesthetics>
Theme: night streetball. Quiet, minimal, cinematic. The 3D court is the hero;
UI sits on top like a broadcast overlay, never a dashboard.
Typography: one distinctive condensed sans for labels and buttons, used with
strong weight contrast (very light vs very bold). Never Inter, Roboto, Arial,
Open Sans, or system defaults.
Color: near-black and deep navy base, white text, orange (attacker) and blue
(defender) as the only accents. Ball orange is the strongest color on screen.
Define everything as CSS variables.
Motion: buttons fade and rise in after each animation ends, staggered.
No bouncing, no spinners. Transitions under 250 ms.
Backgrounds: translucent dark panels with a subtle blur over the scene.
Avoid: purple gradients, white cards, rounded-everything SaaS look,
emoji, cluttered panels.
</frontend_aesthetics>
```

## Validators, invariants and banned patterns

Rules live in code, not in AGENTS.md. `npm run check` runs all of it, and nothing merges unless it passes.

**Knowledge validators** (`tools/validate`)

Structural validators (ship in step 1a, block merges from day one):

1. Schema: every record parses against Zod
2. References: every `from_states`, `counters`, `next_state`, `poses` and claim id exists
3. Two-sided counters: every state a non-terminal outcome leads to offers at least one move to its decider, and that decider is the other side from the move that led there. Every authored `counters` entry must match the graph (the countered move's outcomes reach this move's `from_states`); a reachable but unlisted counter is a warning
6. Defender reads: every defender move has `reads` on the ball handler
7. Likelihood: every outcome of a move with two or more outcomes has a tier
8. No sure things: every move that can end the possession has at least one outcome that's bad for the side that made it (by the terminal value table). Setup moves that only change the state (spacing, stance) are exempt
9. No dead ends: every state is reachable from the start and can reach a terminal or a reset
10. Reads satisfiable: every condition in a move's `reads`, ball status included, holds in every one of its `from_states`
11. Conditional only: every move has `reads` or `matchup` conditions
13. Research: `status: sourced` needs at least one claim id backed by a source that isn't `profile` or `ai_summary`; claims with one source are flagged in the report
14. Principles: every principle links to at least one move it governs and one move from the other side that punishes breaking it
16. Anchors: every state places every player on a spot with a facing and stance, and no two players share a spot
17. Each validator has a broken fixture in `tests/fixtures/bad/` that it must reject

Coverage validators (reported as evidence from step 1a; they become pass/fail once `engine/rules.ts` lands in step 3, before step 3's gate is claimed). Reports list the actual paths and trait flips so Yao can eyeball them, not only a count, so padding the graph doesn't pass:

4. Chain depth: a branch is one spacing subtree (crowd, sag, balanced). Each branch has at least one path of 4 or more moves that alternates sides. Paths that end earlier (swipe, then steal) are listed in the report
5. Side parity: in each branch, each side owns at least 40% of the decision windows
12. Matchup matters (Y2): a trait matters in a window if flipping it, all else equal, changes which moves are offered there or the resolved tier of some outcome. At least 3 traits matter for the attacker's windows, and at least 3 for the defender's
15. Defensive style (Y17): at least 3 defender windows offer different moves, or different outcome tiers, when quickness is defender edge (contain) versus attacker edge (anticipate)

**Engine contract:** `step(state, move, matchup, { seed } | { forcedOutcome })` returns the outcome, the next state and the timeline segment (attempt plus resolution). The engine keeps "offered moves" (from `engine/rules.ts`), "chosen move" (from the UI or auto-play) and "sampled outcome" separate. Auto-play has a step budget; running out ends the possession as "not modeled yet: possession ran long", not an invented shot clock.

**Engine invariants** (property tests over every branch and matchup combo)

- Every segment ends at its destination state's anchors, through the renderer's spot map
- Time only moves forward, and keyframes don't overlap
- Both players are always animated
- The ball is always in exactly one place: a hand, a legal dribble, or in flight
- Players never overlap and stay inside the half court
- Every timeline segment maps back to a move id and a side
- Tier-to-weight sampling is seeded, so the same seed replays the same possession

**UI and render checks**

- **Graph crawler** (the auto-clicker idea from the talk): Playwright starts at check ball and clicks every transition button in every state, forcing each of the move's outcomes in turn and visiting each (state, outcome) pair once. Every click must play an animation, land in the state that outcome names, and throw zero console errors
- A screenshot at every state from the courtside camera and the top-down camera, saved as evidence
- The breadcrumb rewinds to the exact frame and state
- A planted foot drifts less than 2 cm while its pose says planted (warning in v0)
- Every button and explanation carries an existing record id

**Banned patterns**

| Banned | Why | Enforced by |
| --- | --- | --- |
| `correct: true`, any single right answer, or a ranking that names a best move | Answers are conditional, like poker | Schema has no such field; `engine/rules.ts` returns offered moves and tiers, never a rank |
| `attacker.` / `defender.` in knowledge conditions | Roles, not sides, keep 2v2+ possible | Schema: reads are keyed by role |
| Exact probabilities without a sourced dataset | Fake precision | Schema allows tiers only, unless a dataset id is attached |
| A defender move with no `reads` | The defender is a decision maker | Validator 6 |
| Numeric trait ratings like `speed: 7` | Fake precision | Closed enums |
| Free-text conditions | Can't be checked | Schema |
| `setTimeout`, `setInterval`, extra `requestAnimationFrame` loops | One timeline clock drives all motion | ESLint outside `render/clock.ts` |
| `render/` importing from `knowledge/` | Renderer reads timelines only | ESLint import boundaries |
| Hardcoded "offense" and "defense" or a player count in engine or render | Keeps 2v2+ possible | Lint rule plus a 3-player fixture |
| Basketball explanations in code comments | They belong in knowledge records | Lint rule on comment length |
| External 3D models or animation files | No license audit in v0 | No asset loaders allowed |

## Build plan

No deadlines. Each step closes with a gate, and the next step starts only when the gate passes and the evidence is attached. The order matters, the clock doesn't. Speed comes from not redoing work, not from rushing a gate.

| Step | Starts after | Who | Builds | Gate (must pass) | Evidence |
| --- | --- | --- | --- | --- | --- |
| 0. Plan duel | Kickoff steps 1–2 | Claude Code, Codex, you decide | Two independent plans from this brief, then cross critiques | `DECISIONS.md` written, objections resolved or logged | Both plans, decision log |
| R. Research pass for branch A | Kickoff steps 1–2 (runs alongside the duel; writes only `research/`) | Claude Code with web search (English and Chinese sources), starting from the Oliver Xu and 十字进攻 leads. Yao runs `yt-dlp` for captions | `research/on-ball-defense.md`, `research/check-ball-offense.md` (offense track) | Every row in branch A maps to a claim or is marked proposed. Captions pulled for the linked Oliver Xu videos, or each one logged as "not read". 十字进攻 found or logged as not found | Research notes with sources and source kinds, `research/claims.yaml` |
| 1a. Foundation | 0 | Claude Code | Repo (Vite, strict TS, Three.js, Vitest, Playwright, ESLint), Zod schema, structural validators, coverage report, bad fixtures, CI. Splits this brief into repo files: `AGENTS.md`, `docs/knowledge-spec.md`, `docs/build-plan.md` (`IDEAS.md` and `DECISIONS.md` already exist from kickoff) | `npm run check` green on good fixtures, red on every bad fixture with the right error | CI log |
| 1b. Scene spike (parallel with 1a, throwaway) | 0 | Cursor | Night court, street lamp, green floor, two white ball-stick figures with big ball heads, 6 poses, courtside camera | You look at it and it feels like the vibe you described. Each pose reads as a basketball body | Screenshots from courtside and top-down, 10 s clip |
| 2. Golden branch | 1a and R | Claude Code writes, Codex checks claims, you check the basketball | Branch A in `knowledge/`, both sides, linked to research. Then B and C | Structural validators green, coverage report attached. Generated `playbook.md` approved by you from both sides | `playbook.md`, validator and coverage report |
| 3. Engine | 2 (branch A approved) | Codex | `engine/rules.ts` first (offered moves plus tier resolution), then the `step` API: knowledge plus matchup in, timeline out. Tier weights, seeded and forced outcomes | Coverage validators 4, 5, 12, 15 pass on branch A. Unit tests, invariant tests across every branch and matchup combo, a snapshot per branch | Test report, coverage report |
| 4. Renderer | 1b and 3 | Cursor, reviewed by Claude Code | Production scene grown from the spike. Reads timelines only | Render checks pass | Screenshot grid per state and camera |
| 5. State explorer UI | 4 | Cursor UI, Codex wiring | Transition buttons with per-outcome tier chips, breadcrumb rewind, reads panel, perspective and camera toggles, matchup panel | Graph crawler passes on every (state, outcome). Flipping 3 traits changes the attacker's buttons or their tier chips, and 3 do the same for the defender's | Crawler report, Playwright video |
| 6. Accuracy pass | 5 | You plus a hooper friend | Click through every branch from both sides | You learn or confirm a read on each side. Each correction becomes a fix plus a check where possible | Corrections log |

If a step stalls, don't lower its gate. Shrink its scope instead, in this order: stretch goals, orbit camera, slow motion, branch C, branch B. Never cut validators, gates, research links, or the defender's side. Getting branch A fully right end to end beats three half-built branches.

## Agent setup in Orca

Agents coordinate through files in the repo, not by talking to each other. [Orca](https://github.com/stablyai/orca) gives each one its own git worktree, and you merge.

| Agent | Role | Owns (writes) | Reads only | Reviews |
| --- | --- | --- | --- | --- |
| Claude Code | Lead: contracts, research, basketball content for both sides | `schema/`, `tools/validate/`, `research/`, `knowledge/`, `AGENTS.md`, `DECISIONS.md` | everything (validators import `engine/rules.ts`) | Cursor's scene and UI |
| Codex | Engine, tests, claim checking | `engine/` (including `engine/rules.ts`), `tests/` (except validator fixtures) | `schema/`, `research/`, `knowledge/` | Claude's knowledge and research: spot-checks claims against sources it can read, checks the defender side isn't thinner |
| Cursor | 3D scene and UI | `render/`, `poses/`, `ui/` | `engine/` types, timelines | Codex's engine output, visually |
| You | Basketball authority and merges | `DECISIONS.md` sign-off, Oliver Xu notes, corrections log | everything | everything that merges |

**Bot team:** the Orca bot setup (Coach, Cover, Engine, Court, the handoff protocol, and which template bots to add when) lives in `docs/orca-bot-team.md`. Commit it alongside this brief.

**Rules**

- Y ideas in `IDEAS.md` can't be changed by any agent. `CODEOWNERS` makes Yao the required reviewer for that file, and CI fails if a PR touches it without his approval
- One task, one worktree, one owner. Cross-folder needs go in `TASKS.md`
- Only Claude Code changes `schema/`; every schema change bumps `schema_version` and adds a `DECISIONS.md` line
- Pose handoff: Claude Code declares each pose sequence in `knowledge/` (id plus a one-line description of the body motion). Cursor implements the keyframes in `poses/`. A check lists declared poses with no keyframes: a warning until step 4, an error after
- Each worktree gets its own dev server port in its task card
- Max 2 agents building at once, plus 1 reviewing
- Nothing parallel touches `knowledge/` until branch A is done and approved
- Two-agents-one-task mode only for real forks in the road

**Task card template**

```markdown
## Task: <name>
Owner: <agent>   Worktree: <branch>   Port: <number>
Schema version: <n>
Goal: <one sentence>
May touch: <folders>
Must not touch: <folders>
Research claims used: <ids, or "none">
Done when:
- [ ] npm run check passes
- [ ] <step gate from the build plan>
- [ ] Evidence attached: <screenshots / clip / crawler report>
- [ ] Reviewed by: <other agent>
```

**Merge rule:** green checks, gate met, evidence attached, cross review done, then you merge. Every correction gets logged, and the fix becomes a check where possible.

## Planning duel prompt

Run round 1 in Claude Code and Codex separately with the same prompt. Then swap plans for round 2.

**Round 1**

```markdown
Attached: v0 Build Brief for the Basketball Counter Engine.
Ideas tagged Y1 to Y25 are Yao's. You may propose how to build them, never
change, drop or weaken them. If you think one is wrong, list it as a question
for Yao and plan it as stated anyway. Everything tagged Claude, and anything
untagged, is open: challenge it freely.

Core idea: offense and defense counter each other dynamically. Both players
are decision makers with their own reads. Outcomes are likelihood tiers, not
certainties, like poker. The UI is a state explorer: click a transition,
watch the animation, land in the next state.

Write an implementation plan (no fixed timeline, ordered by gates; 3 agents:
Claude Code, Codex, Cursor, coordinated in Orca). Include:
1. Repo layout and the exact stack with versions
2. The final Zod schema for state, move, outcome, likelihood, pose_sequence,
   scenario, and research claims
3. How each validator, invariant and the graph crawler gets implemented
4. The ball-stick figure rig: joints, pose format, interpolation, how one
   timeline clock drives both players and all cameras
5. The night court scene: lighting, materials, camera setup, performance
6. Task cards for steps R and 1 to 6, with owners and gates
7. The 5 biggest risks to getting v0 working and what you'd cut first
8. Anything in the brief that's wrong or missing, especially the
   basketball content for either side

Hard limits: no physics, no external 3D assets, no backend.
If a choice adds a dependency, justify it in one line.
```

**Round 2**

```markdown
Here is another agent's plan for the same brief.
1. Where is it better or worse than yours, and why
2. Anything that changes or weakens a Y idea, or breaks a build principle or hard limit
3. Is the defender a real decision maker in it? Are outcomes tiers, not certainties?
4. Write a merged plan taking the best of both
Do not just agree. If both plans share a blind spot, name it.
```

## Scaling path

v0 only has to avoid blocking this. Players are a list with ids, teams and roles; reads and traits attach to player ids; a 3-player fixture passes from day one.

**1v1 scenario backlog** (each starts with its own research pass and golden branch)

| Scenario | Core idea | Key traits |
| --- | --- | --- |
| Bully ball | Attacker uses size and strength: bump drives, shoulder into the chest, back-downs. Defender counters with early body, beating him to the spot, low leverage | Strength, size/length |
| Small guarding big | Smaller, quicker defender: get low, pressure the dribble, strip at the gather, take away deep position before he gets there. Jrue guarding bigs is a research lead ([example](https://inkl.com/news/how-does-jrue-holiday-guard-joel-embiid-karl-anthony-towns-effectively)) | Quickness, size/length (defender behind), handle |
| Live dribble at the wing | Attacking a set defender off the bounce, change of pace, hesitation | Quickness, handle |
| Closeout drill | Defender starts in the paint, attacker catches on the wing | Shooting threat, quickness |
| Post-up | Back-downs, drop step, spin, up-and-under vs post defense | Strength, size/length |
| Rebound battle | Box-out vs counter box-out | Strength, size/length |

**Exploit mode** (after v0): tendencies on the opponent shift the likelihoods, so the app can show a balanced default vs the best exploit, like poker strategy. This is Oliver Xu's film-study approach turned into a feature: "he puts the ball on his right hip when pressured" becomes a tendency that makes a swipe on that side more likely.

| Stage | New in the model |
| --- | --- |
| 2v2 | Ball moves between teammates, `screen` and `pass` moves, coverage choices, more than one defender deciding |
| 3v3 | Help positions, rotations, multi-player outcomes |
| 5v5 | Team-level states, zones as court regions |

## Open questions

- [ ] Who's the hooper friend for the accuracy pass?
- [ ] Public repo from the start, or private until v0 works?
- [ ] Does the tier list (likely / even / unlikely / rare) feel right, or do you want 5 tiers?
- [x] Are some windows truly simultaneous? Not in v0: windows are sequential until a joint resolution model exists (v8 review)
- [x] Weak-hand handle: a handle parameter per hand (Yao, v8)
- [x] Which ruleset: NBA (Yao, v8)
- [x] Court placement: coarse named spots are enough (Yao, v8)
- [x] Coverage checks: reported early, pass/fail from step 3 (Yao, v8)
