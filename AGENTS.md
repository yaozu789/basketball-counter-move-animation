# AGENTS.md

Short on purpose. Rules live in code (schema, validators, lint, tests); this file points to them.

## Before you change anything

- `IDEAS.md`: Yao's Y1–Y25. Never change, drop or weaken them. Concerns go into `DECISIONS.md` as a question for Yao, and you still build the idea as stated.
- `DECISIONS.md`: every call made so far, with one line of why. A pin, schema or rule change adds a line there.
- `docs/build-plan.md`: steps, gates, folder ownership, task card template.
- `docs/knowledge-spec.md`: how knowledge is modeled and what each validator checks.

## Folder ownership (one task, one worktree, one owner)

| Folder | Owner |
| --- | --- |
| `schema/`, `tools/`, `research/`, `knowledge/`, `tests/fixtures/`, `AGENTS.md`, `DECISIONS.md` | Claude Code |
| `engine/`, `tests/` (except `tests/fixtures/`) | Codex |
| `render/`, `poses/`, `ui/` | Cursor |

If Cursor is out, Codex windows take over `render/`, `poses/` and `ui/`. Cursor windows run the strongest model that fits the card, never `auto`: `claude-opus-5-5-xhigh` by default, or `gpt-5.6-sol-xhigh` or `grok-4.7-xhigh`. When Cursor's API models hit their limit, switch to `composer-2.5`, Cursor's own model. Claude models in Cursor bill to the Cursor subscription, not Claude's.

Cross-folder needs go in `TASKS.md`. Only Claude Code changes `schema/`, and every schema change bumps `SCHEMA_VERSION` and adds a `DECISIONS.md` line.

## The merge gate

```
npm ci            # npm 11+ (Node 24 ships it); npm 10 hits an install bug on this tree
npm run check     # format, types, lint, validate, unit tests, build, e2e
```

Nothing merges unless `npm run check` passes and the step's gate evidence is attached. The Ref bot (Codex) reviews and merges (`docs/orca-bot-team.md`). Yao reviews look and function later from Ref's daily summary. Only three things stop for Yao: changes to `IDEAS.md`, anything that changes direction, and step 6.

- Every PR body has an `Author:` line naming the model family that wrote it, not the tool: `Claude` (Claude Code, or Claude in Cursor), `OpenAI` (Codex, or GPT in Cursor), `xAI` (Grok in Cursor) or `Composer` (Cursor's own model). The reviewer is always a different family, and comments `Review: pass (<family>)` or what's wrong:

  | Author | Reviewed by |
  | --- | --- |
  | `Claude` | Ref (`OpenAI`) |
  | `OpenAI` | Builder 1 (`Claude`); while Claude Code is out, Cursor on `claude-opus-5-5-xhigh`, or `grok-4.7-xhigh` or `composer-2.5` if that's out too |
  | `xAI` | Ref (`OpenAI`) or Builder 1 (`Claude`) |
  | `Composer` | Ref (`OpenAI`) or Builder 1 (`Claude`) |

- After you open a PR, push fixes, or post a review, message Ref: `orca orchestration send --to bot:Ref --type handoff --subject "Review PR #<n>"`

- `npm run validate` checks the repo knowledge and every good fixture, and writes `evidence/`.
- `npm run map -- <kb root>` writes an interactive state map to `evidence/map-<name>.html`.
- Banned patterns are ESLint rules (`eslint.config.js`), each proven by `tests/lint/banned.test.ts`. Don't disable them; ask in `TASKS.md`.

## Coordinating the build

One coordinator at a time: the lead Claude window (Builder 1) or the Cover bot (Codex). `.coordinator` in the main checkout (gitignored) says `active: coach` or `active: cover`, and on its `session:` line the coordinator's Orca address, so Ref can reach it. Take or hand back control only with `ops/claim.sh <expected>[@<epoch>] <new> <address>` (for example `ops/claim.sh coach cover bot:Cover`): it changes `.coordinator` only if control is still where you expect, one claim at a time, and bumps the `epoch:` line. A wake message gives you the exact claim to run, with the epoch it was sent at. If the claim refuses, the message was stale: ignore it. Addresses: `orca_session_id:$ORCA_AGENT_SESSION_ID` for a window, `bot:Cover` for Cover. The lead window also keeps its address on a `lead:` line, which stays when Cover takes over, so the resume watcher can wake it. Full protocol: `docs/orca-bot-team.md`.

- Coordinate (dispatch, merge, write task cards) only while `.coordinator` names you. Otherwise do only what your task card says
- Keep `HANDOFF.md` current after every merge, dispatch or decision. Before you near your usage limit, write it in full: current step, in flight, done, next, waiting on Yao
- Picking up after a handoff: read `HANDOFF.md`, `git log` since it and open PRs first, and re-read what the other coordinator merged. Build on the latest commits; never regenerate files over someone else's work
- Hand back only at a gate, never mid-step
- A Claude turn that fails on a rate limit or outage wakes Cover automatically (`ops/wake-cover.sh`)
- Never `git stash` (the stash is shared by every worktree); park work as a WIP commit on your branch

## Writing style in code

- Basketball explanations go in knowledge records, never in comments (comments are capped at 2 lines).
- No timers outside `render/clock.ts`, no `Math.random` outside `engine/rng.ts`, no "best move" anywhere.

## UI work (Cursor, Claude Code)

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
