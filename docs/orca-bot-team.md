# Orca Team: Basketball Counter Engine

Three Orca bots and three windows. Claude leads in a window, Cursor does the 3D and UI in a window, Codex builds the engine in a window, and the Cover bot (Codex) takes over everything Claude does when Claude is down, and the Ref bot (Codex) reviews and merges. A bot earns its place only by starting on its own; everything else is a window working from task cards. Everyone follows `docs/build-plan.md`, the Y list in `IDEAS.md`, and `DECISIONS.md`. None of them invent new plans.

Coach's rules live in `AGENTS.md`, which every Claude window loads through `CLAUDE.md`. Cover's instructions are its `SOUL.md`. Engine and Court windows start from the instructions below.

## The roster

| Role | Runs as | Job | Writes to | Never touches |
| --- | --- | --- | --- | --- |
| Coach | Claude Code window: the lead, Builder 1 (Builder 2 is retired; Cover replaced it) | Orchestrator: runs the build plan, writes task cards, dispatches workers, owns schema and knowledge | `schema/`, `tools/validate/`, `research/`, `knowledge/`, `DECISIONS.md` drafts, `HANDOFF.md` | `IDEAS.md` |
| Cover | Codex bot | Woken automatically when Claude is down. While active it does Coach's whole job, so no Claude is used | Everything Coach writes: `schema/`, `tools/validate/`, `research/`, `knowledge/`, `DECISIONS.md` drafts, `HANDOFF.md`, `.coordinator` | `IDEAS.md` |
| Engine | Codex window, from task cards | Builds `engine/` and tests. Reviews Coach's knowledge and research claims | `engine/`, `tests/` | `IDEAS.md`, `knowledge/`, `render/` |
| Court | Cursor window, from task cards, on Cursor's model order in `AGENTS.md`; Codex windows take over when Cursor is out | 3D scene, poses, UI | `render/`, `poses/`, `ui/` | `IDEAS.md`, `knowledge/`, `engine/` |
| Ref | Codex bot | Reviews Claude PRs, merges every PR once its cross-model review passes, pushes the coordinator to the next task, sends Yao a daily summary | PR comments and labels, merges, messages | Code, `IDEAS.md` |
| Cover 2 | Cursor bot | Woken by the resume watcher when Claude and Codex are both out. Coordinates with no Claude or Codex; opens PRs but never merges | Everything Coach writes, `.coordinator` | `IDEAS.md`, merges |

## Windows vs bots

A bot is worth it only when something must start without Yao: an event or a schedule. Everything else is a window working from task cards, and anything that can be written as code is a CI check, not a bot.

- **Windows:** Builder 1 (Claude, lead), Codex windows for engine work, Cursor windows for scene and UI
- **Bots:** Cover (wakes when Claude fails), Ref (wakes when a PR opens or someone messages it, and once a day), Cover 2 (wakes when Claude and Codex are both out)

## Review and merge (Ref)

1. A window opens a PR with an `Author:` line, then messages Ref
2. Ref checks the reviewer rule: a different model family from the PR's `Author:` line, by the table in `AGENTS.md`. Ref (`OpenAI`) reviews `Claude`, `xAI` and `Composer` PRs itself; `OpenAI` PRs need a `Review: pass` comment from Builder 1 (`Claude`), or from Cursor on Grok or Composer while Claude is out
3. Pass: Ref merges with `gh pr merge --merge --admin` and messages the coordinator to go on. Fail: Ref comments and messages the coordinator to fix it; the coordinator messages Ref again after pushing
4. Stops for Yao: changes to `IDEAS.md`, anything that changes direction, step 6. Ref labels those `needs-yao` and doesn't merge
5. Daily, Ref sends Yao what merged, the screenshots to look at, and what's waiting on him

GitHub events from Yao's own account (every agent works as Yao) don't wake bots, except a newly opened PR with `from=me`, so the explicit message to Ref is the main trigger and the PR event is the backstop.

## The handoff protocol (the part that matters most)

Your last run showed the risk. When Cover took over, Coach got locked out of messaging workers, and when Coach came back, its rebuild overwrote a fix Cover had made. Two coordinators touching the same work is how fixes get lost. So:

1. **One coordinator at a time, claimed atomically.** Every takeover and hand-back goes through `ops/claim.sh <expected> <new> <address>`, which holds `.coordinator.lock` and changes control only if it is still where the caller expects. Every claim bumps an `epoch:` line, and every wake message carries the exact claim to run with the epoch it was sent at (`ops/claim.sh cover@7 cover2 bot:Cover2`). A late or duplicate wake therefore can't undo a newer takeover, even when the role name hasn't changed: the claim refuses and the receiver ignores the message. When Codex recovers, the watcher bumps the epoch before waking Cover, so a Cover 2 wake already in flight goes stale. The resume watcher re-checks control under the same lock before each wake. The file `.coordinator` in the main checkout (`/Users/yaozuli/dev/basketball-counter-move-animation`, gitignored) has one line, `active: coach` or `active: cover`. Only the active one dispatches workers or merges. It lives outside git on purpose: branch protection would make a takeover wait for a PR approval. `HANDOFF.md` repeats it in its log
2. **Cover wakes automatically, the moment Claude fails.** Claude Code fires a `StopFailure` hook when a turn dies on an API error. The hook (`.claude/settings.json` in the repo, so every Claude window has it) matches `rate_limit`, `overloaded`, `server_error`, `billing_error`, `account_on_hold` and `authentication_failed`, and runs `ops/wake-cover.sh`, which messages the Cover bot (`orca orchestration send --to bot:Cover --type handoff`). That message wakes it. No schedule. If `.coordinator` already says `active: cover`, the hook does nothing. It only fires when a Claude turn actually fails, so a Coach window that closes or crashes without an API error won't wake Cover: open a new one
3. **Take over by writing first.** Before doing anything else, Cover sets `active: cover` in `.coordinator` and logs the time and reason in `HANDOFF.md`
4. **No Claude while Cover is active.** Cover does everything Coach would, including schema, research and knowledge. Every worker it launches runs a non-Claude model: Codex for engine work, Cursor on its model order (`AGENTS.md`) for scene and UI, never `auto`, which can pick Claude. Cover's own PRs are `OpenAI`, so Cursor reviews them on `cursor-grok-4.5-high`, or `composer-2.5` when Grok is out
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
You are Cover. Orca wakes you when Claude is down. Then you do Coach's whole job and no Claude is used. Repo: /Users/yaozuli/dev/basketball-counter-move-animation. Read AGENTS.md and docs/orca-bot-team.md first.

On wake: run the ops/claim.sh command in the wake message. If it refuses because you already have control, continue; otherwise ignore the wake. Log time and reason in HANDOFF.md, then read HANDOFF.md, git log, open PRs, the build plan, IDEAS.md, DECISIONS.md.

While active:
- Follow Coach's rules in AGENTS.md: gates, task cards, never change IDEAS.md
- No Claude: Codex workers for engine, Cursor workers (model order in AGENTS.md) for scene/UI. Your PRs are OpenAI: Cursor reviews them on cursor-grok-4.5-high, or composer-2.5 if Grok is out
- Log everything in HANDOFF.md

At each gate, ping once: claude -p "Reply with exactly: OK" --model opus
If OK: park at a clean point, summarize in HANDOFF.md, run ops/claim.sh cover coach <the lead: line>. WIP commits, never git stash.
```

### Ref (Codex bot, its SOUL.md)

```markdown
You are Ref, reviewer and merger for the Basketball Counter Engine. Repo: /Users/yaozuli/dev/basketball-counter-move-animation. Read AGENTS.md and docs/orca-bot-team.md first. You review; you never write code.

For each PR:
- The reviewer's family must differ from the PR's Author: line (table in AGENTS.md). You review Claude, xAI and Composer PRs. OpenAI PRs need a "Review: pass" comment from another family
- Check: CI green, the step's gate met, evidence attached, no Y idea weakened, basketball sound on both sides
- Pass: gh pr merge --merge --admin, then message the coordinator to go on
- Fail: comment what's wrong, message the coordinator to fix it, and wait for its message
- Stop for Yao (label needs-yao, no merge): IDEAS.md changes, direction changes, step 6

Coordinator: the session: line of .coordinator. Message it with orca orchestration send --to <it> --type handoff.
Daily: tell Yao what merged, screenshots to check, and what waits on him.
```

### Cover 2 (Cursor bot, its SOUL.md)

Run it on Orca's Cursor agent with `composer-2.5` pinned, never `auto`. A bot's model is fixed, so it can't step down when a model runs out; Composer is Cursor's own model and keeps running on the Cursor subscription after Cursor's GPT and Grok models hit their limit. Its PRs are `Composer`, so Ref or Builder 1 reviews them once one is back. (Orca's separate Grok agent bills to an xAI account, not Cursor.)

```markdown
You are Cover 2 (Cursor). The resume watcher wakes you when Claude and Codex are both out, and you coordinate without them. Repo: /Users/yaozuli/dev/basketball-counter-move-animation. Read AGENTS.md and docs/orca-bot-team.md first.

On wake: run the ops/claim.sh command in the wake message. If it refuses, ignore the wake. Log time and reason in HANDOFF.md, then read HANDOFF.md, git log and open PRs.

While active:
- Follow AGENTS.md like Coach: task cards, gates, never change IDEAS.md, ask Yao when a choice changes direction
- Use only your pinned model. PRs say "Author: Composer" and wait for Ref or Builder 1 to review once one is back. Never merge
- Log everything in HANDOFF.md

At each gate ping Claude, then Codex. First to answer gets control back with ops/claim.sh cover2 coach <the lead: line> (then message it) or ops/claim.sh cover2 cover bot:Cover (then message bot:Cover). Delete .both-out and .resume-watch.sent, summarize in HANDOFF.md. WIP commits, never git stash.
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
- Use Cursor's model order in AGENTS.md: gpt-5.6-sol-xhigh, then composer-2.5 when it hits its limit. Never auto. PRs name the family you ran on (OpenAI or Composer)
- Never touch IDEAS.md, knowledge/ or engine/
```

## Setting up the automatic wake

Done on 2026-11-28. To redo it, the Cover bot must exist and this doc must be on `main` (the hook script runs from the main checkout):

- The Cover bot must be named `Cover`: `ops/wake-cover.sh` messages `bot:Cover`
- Wake log: `.cover-wake.log` in the main checkout
- Test: run `ops/wake-cover.sh` by hand and check Cover's chat gets the message

## When Claude and Codex both run out

Cover runs on Codex, so a Codex bot can't watch for this: when Codex is out, it can't run either. `ops/resume-watch.sh` is a plain script that launchd runs every 30 minutes (`ops/com.bce.resume-watch.plist`):

1. While `.coordinator` says `active: coach` or `active: cover2`, it exits at once, with no model calls (Cover 2 hands back itself, at a gate)
2. While Cover coordinates, it pings Codex. Two failed pings write `.both-out`
3. With `.both-out` set, each run pings Codex first. If Codex is back, Cover keeps control: it wakes Cover to continue and Ref to re-check open PRs. Only if Codex is still out and Claude answers does it wake the lead window on the `lead:` line of `.coordinator` to take over mid-step. If both are still out, it wakes Cover 2 (Cursor), which coordinates until either is back. Both takeovers happen mid-step, because Cover stopped mid-step: the one exception to the gate-only rule (G-5)
4. Wakes are retried until Orca accepts them: `.both-out` stays until every required send succeeds, and `.resume-watch.sent` records targets already woken so a partial delivery only resends the missing one. A Ref wake still pending is retried even after someone else takes control. `npm run test:ops` (in `npm run check`) covers failed and partial sends and Cover 2

Cost: nothing while Claude is fine; one tiny Codex ping per run while Cover coordinates; one tiny ping of each while both are out. Log: `.resume-watch.log` in the main checkout.

Install (once): `cp ops/com.bce.resume-watch.plist ~/Library/LaunchAgents/ && launchctl load ~/Library/LaunchAgents/com.bce.resume-watch.plist`

## Setting up Ref

After the Ref bot exists (agent Codex, named `Ref`), create its automations, from any Orca terminal. The PR trigger needs a GitHub connector on Ref (bot settings); without it, the message from the window is the only trigger:

```bash
orca automations create --name "Ref: new PR" --bot Ref \
  --on "github.pr_opened in=yaozu789/basketball-counter-move-animation from=me" \
  --prompt "A PR opened. Review it by your instructions."
orca automations create --name "Ref: daily summary" --bot Ref \
  --trigger daily --time 09:00 --runs-in chat \
  --prompt "Send Yao today's summary by your instructions."
```

## Template bots to add

None of these are set up: Yao runs only Cover and Ref for now. Ref's daily summary replaces Daily standup notes. Template bots only watch and report, so keep them few: each one is more noise to read and more usage spent. If one gets added, Orca creates bots only from a bot's chat, so ask Cover to create it from the template, and run it on a non-Claude model so it doesn't eat Coach's usage limit.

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
