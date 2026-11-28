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

Cross-folder needs go in `TASKS.md`. Only Claude Code changes `schema/`, and every schema change bumps `SCHEMA_VERSION` and adds a `DECISIONS.md` line.

## The merge gate

```
npm ci            # npm 11+ (Node 24 ships it); npm 10 hits an install bug on this tree
npm run check     # format, types, lint, validate, unit tests, build, e2e
```

Nothing merges unless `npm run check` passes and the step's gate evidence is attached. Yao approves every merge to `main`.

- `npm run validate` checks the repo knowledge and every good fixture, and writes `evidence/`.
- `npm run map -- <kb root>` writes an interactive state map to `evidence/map-<name>.html`.
- Banned patterns are ESLint rules (`eslint.config.js`), each proven by `tests/lint/banned.test.ts`. Don't disable them; ask in `TASKS.md`.

## Coordinating the build

One coordinator at a time: the lead Claude window (Coach) or the Cover bot (Codex). `.coordinator` in the main checkout (gitignored) says `active: coach` or `active: cover`. Full protocol: `docs/orca-bot-team.md`.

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
