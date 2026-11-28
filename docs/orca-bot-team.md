# Orca Team: Basketball Counter Engine

One Orca bot and three windows. Claude leads in a window, Cursor does the 3D and UI in a window, Codex builds the engine in a window, and the Cover bot (Codex) takes over everything Claude does when Claude is down. A bot earns its place only by starting on its own; everything else is a window working from task cards. Everyone follows `docs/build-plan.md`, the Y list in `IDEAS.md`, and `DECISIONS.md`. None of them invent new plans.

Coach's rules live in `AGENTS.md`, which every Claude window loads through `CLAUDE.md`. Cover's instructions are its `SOUL.md`. Engine and Court windows start from the instructions below.

## The roster

| Role | Runs as | Job | Writes to | Never touches |
| --- | --- | --- | --- | --- |
| Coach | Claude Code window: the lead (Builder 1) | Orchestrator: runs the build plan, writes task cards, dispatches workers, owns schema and knowledge | `schema/`, `tools/validate/`, `research/`, `knowledge/`, `DECISIONS.md` drafts, `HANDOFF.md` | `IDEAS.md` |
| Cover | Codex, the one Orca bot | Woken automatically when Claude is down. While active it does Coach's whole job, so no Claude is used | Everything Coach writes: `schema/`, `tools/validate/`, `research/`, `knowledge/`, `DECISIONS.md` drafts, `HANDOFF.md`, `.coordinator` | `IDEAS.md` |
| Engine | Codex window, from task cards | Builds `engine/` and tests. Reviews Coach's knowledge and research claims | `engine/`, `tests/` | `IDEAS.md`, `knowledge/`, `render/` |
| Court | Cursor window, from task cards | 3D scene, poses, UI | `render/`, `poses/`, `ui/` | `IDEAS.md`, `knowledge/`, `engine/` |

## The handoff protocol (the part that matters most)

Your last run showed the risk. When Cover took over, Coach got locked out of messaging workers, and when Coach came back, its rebuild overwrote a fix Cover had made. Two coordinators touching the same work is how fixes get lost. So:

1. **One coordinator at a time.** The file `.coordinator` in the main checkout (`/Users/yaozuli/dev/basketball-counter-move-animation`, gitignored) has one line, `active: coach` or `active: cover`. Only the active one dispatches workers or merges. It lives outside git on purpose: branch protection would make a takeover wait for a PR approval. `HANDOFF.md` repeats it in its log
2. **Cover wakes automatically, the moment Claude fails.** Claude Code fires a `StopFailure` hook when a turn dies on an API error. The hook (`.claude/settings.json` in the repo, so every Claude window has it) matches `rate_limit`, `overloaded`, `server_error`, `billing_error`, `account_on_hold` and `authentication_failed`, and runs `ops/wake-cover.sh`, which messages the Cover bot (`orca orchestration send --to bot:Cover --type handoff`). That message wakes it. No schedule. If `.coordinator` already says `active: cover`, the hook does nothing. It only fires when a Claude turn actually fails, so a Coach window that closes or crashes without an API error won't wake Cover: open a new one
3. **Take over by writing first.** Before doing anything else, Cover sets `active: cover` in `.coordinator` and logs the time and reason in `HANDOFF.md`
4. **No Claude while Cover is active.** Cover does everything Coach would, including schema, research and knowledge. Every worker it launches runs a non-Claude model: Codex for engine work, Cursor pinned to `gpt-5.6-sol-xhigh` for scene and UI (never `auto`, which can pick Claude). Cover's own schema, research and knowledge PRs get their cross-model review from Cursor on `cursor-grok-4.5-high`, since Engine is the same model family as Cover
5. **Log as you go.** The active coordinator updates `HANDOFF.md` after every merge, dispatch or decision: current step, open PRs, workers in flight, what's done, what's next, questions waiting on Yao
6. **Hand back at a gate, not mid-step.** At each gate, Cover pings Claude once with `claude -p` (the only Claude use allowed while Cover is active). When Claude answers, Cover finishes or parks its current task, writes a summary, and sets `active: coach`. Coach never takes back control mid-task
7. **Read before you write.** On picking up, the incoming coordinator reads `HANDOFF.md`, `git log` since the handoff, and open PRs before touching anything. Coach re-reads every schema, research and knowledge diff Cover merged
8. **Never rebuild, always continue.** Nobody regenerates files from scratch over someone else's commits. Changes go on top of the latest commit, as a normal diff
9. **Same authority, same limits.** Cover can make every call Coach can. Anything that would change direction goes to Yao with options, for either coordinator, and Y ideas never change

`HANDOFF.md` template:

```markdown
active: coach            # copy of .coordinator: coach | cover
since: 2026-11-28 00:12
reason: (why the last switch happened)

## Current step
Step 3: engine (branch A approved, PRs #8 #9 merged)

## In flight
- Engine: task card tasks/step-3-engine.md, worktree step-3-engine
- Court: PR #7 step 1b, waiting on side-view stance shots

## Done since last handoff
- (one line per merge or decision, with commit or PR)

## Next
- (ordered list)

## Waiting on Yao
- (design questions, with the options)
```

## Instructions (each under 1000 characters)

Coach has no block here: its rules are the "Coordinating the build" section of `AGENTS.md`.

### Cover (Codex bot, its SOUL.md)

```markdown
You are Cover. Orca wakes you when Claude is down. Then you do Coach's whole job and no Claude is used. Repo: /Users/yaozuli/dev/basketball-counter-move-animation. Read docs/orca-bot-team.md first.

On wake: if .coordinator doesn't say "active: cover", set it, log time and reason in HANDOFF.md. Then read HANDOFF.md, git log, open PRs, the build plan, IDEAS.md, DECISIONS.md.

While active:
- Follow Coach's rules: gates, task cards, schema/research/knowledge, Yao's OK before merging, never change IDEAS.md
- No Claude: Codex workers for engine, Cursor pinned to gpt-5.6-sol-xhigh for scene/UI. Your schema/research/knowledge PRs get reviewed by Cursor on cursor-grok-4.5-high
- Log everything in HANDOFF.md

At each gate, ping once: claude -p "Reply with exactly: OK" --model opus
If OK: park at a clean point, summarize in HANDOFF.md, set "active: coach". Use WIP commits, never git stash.
```

### Engine (Codex window, paste as its first message)

```markdown
You are Engine. You build engine/ and tests/ for the Basketball Counter Engine and review Coach's work. Read docs/orca-bot-team.md first.

- Work only from task cards in tasks/. Confirm you read the whole card
- engine/rules.ts first (offered moves plus tier resolution, never a ranking). Then step(state, move, matchup, {seed}|{forcedOutcome}) turns knowledge plus matchup into a timeline. Tier weights from engine/likelihood.ts, seeded sampling
- Invariants hold for every branch and matchup combo
- Reviewing Coach's knowledge and research PRs: spot-check claims against sources, check the defender side isn't thinner, check no Y idea changes. Say what's wrong plainly
- Never touch IDEAS.md, knowledge/, schema/ or render/
```

### Court (Cursor window, paste as its first message)

```markdown
You are Court. You build the 3D scene, poses and UI for the Basketball Counter Engine. Read docs/orca-bot-team.md first.

- Work only from task cards in tasks/. List every checklist item back in your first message
- The look (Y22): white ball-stick figures with big ball heads, courtside POV, green court, night, one street lamp, minimal streetball vibe
- The renderer reads timelines from engine/ only, never knowledge/
- One timeline clock drives all motion: no setTimeout, setInterval or extra animation loops
- Every PR attaches the evidence its card asks for
- While the repo's .coordinator says "active: cover", use only gpt-5.6-sol-xhigh, never auto
- Never touch IDEAS.md, knowledge/ or engine/
```

## Setting up the automatic wake

Done on 2026-11-28. To redo it, the Cover bot must exist and this doc must be on `main` (the hook script runs from the main checkout):

- The Cover bot must be named `Cover`: `ops/wake-cover.sh` messages `bot:Cover`
- Wake log: `.cover-wake.log` in the main checkout
- Test: run `ops/wake-cover.sh` by hand and check Cover's chat gets the message

## Template bots to add

None of these are set up: Yao runs only Cover for now. Template bots only watch and report, so keep them few: each one is more noise to read and more usage spent. If one gets added, Orca creates bots only from a bot's chat, so ask Cover to create it from the template, and run it on a non-Claude model so it doesn't eat Coach's usage limit.

| Template | Add when | Setup notes |
| --- | --- | --- |
| Unreviewed agent work | When merges pile up | Every merge needs your OK, so you're the bottleneck. This is your daily "what's waiting on me" list |
| Daily standup notes | When you want a daily summary | Point it at `HANDOFF.md` and merged PRs, so it summarizes the same log the coordinators keep instead of guessing |
| Workspace cleanup | When worktrees pile up | The duel worktrees are already finished. Let it offer removals, but approve each one |
| CI failures | After step 1a, once CI is running | Explains failed checks and tracks flaky ones. Playwright and render checks are the likely flaky ones |
| Docs upkeep | After step 3 | Flags when `docs/`, `AGENTS.md` or the build plan drift from merged code |
| Pull request review | Optional | Only as a third look. The cross-model review (Engine reviews Coach, Coach reviews Court) stays the real gate |
| Security check | When the repo goes public | Scans merged changes for leaked keys before strangers can see them |

Skip the rest for this project. Release, deploy and support bots need users or deploys you don't have yet, and Dependency updates would add churn mid-build. The personal assistant ones (replies, email, meetings) aren't about this project.

## Turning rules into checks

Same principle as the build: if a rule matters, make it a check instead of trusting the bots to remember.

- **A check flags any PR that rewrites lines committed by the other coordinator since the last handoff.** This catches the overwrite problem. It's a warning that needs Yao's OK, not a hard block, since some rewrites are legit
- **A PR template with the evidence checklist.** CI fails if a box is unchecked or an evidence link is missing. This catches Court skipping parts of a card
- **`CODEOWNERS` on `IDEAS.md`**, with branch protection on, as before
- **`HANDOFF.md` must change in any PR the coordinator merges.** That keeps the log honest
