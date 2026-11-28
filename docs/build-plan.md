# Build plan

Split from brief v8 and updated with `DECISIONS.md`. No deadlines (Y8). A step starts only when the step before it has passed its gate with evidence attached and Ref has merged it (Yao stops only `IDEAS.md` changes, direction changes and step 6). If a step stalls, don't lower its gate: cut scope in this order: stretch goals, backdrop extras, orbit camera, custom B/C resolution poses, branch C, branch B (slow motion is never cut, L-14). Never cut validators, gates, research links, or the defender's side.

| Step | Starts after | Who | Builds | Gate | Evidence |
| --- | --- | --- | --- | --- | --- |
| 0. Plan duel | kickoff 1–2 | Claude Code, Codex; Yao decides | Two plans, cross critiques | `DECISIONS.md` written | `docs/plans/`, `DECISIONS.md` |
| R. Research, branch A | kickoff 1–2 | Claude Code (Codex spot-checks) | `research/` | Every branch A row maps to a claim or is proposed; videos read or logged not read; 十字进攻 found or logged | Notes, `claims.yaml`, spot-check |
| 1a. Foundation | 0 | Claude Code | Repo, schema, structural validators, coverage report, fixtures, lint bans, CI, state map tool, docs | `npm run check` green on good fixtures, every bad fixture rejected by its own validator | CI log, `evidence/` |
| 1b. Scene spike (throwaway, parallel with 1a) | 0 | Cursor | Night court, lamp, green floor, two ball-stick figures, 6 poses, courtside camera | It feels like the vibe; each pose reads as a basketball body (Ref merges, Yao checks the screenshots later) | Screenshots (courtside, top-down), 10 s clip |
| R+. Defense top-up | R | Claude Code | More defender sources for rows 3, 4b, 6b (Codex's thinness finding) | Defender rows no thinner than attacker rows | Updated notes and claims |
| 2. Branch A | 1a, R | Claude Code writes, Codex checks claims, Yao checks basketball | Branch A in `knowledge/`, both sides; then B and C | Structural validators green, coverage report attached, map and playbook approved by Ref in 4 slices (L-15); Yao checks the basketball later | State map, playbook, reports |
| 3. Engine | 2 (A approved) | Codex | `engine/rules.ts` (offered moves + tiers), `step`, seeded weights, timelines | Coverage V04, V05, V12, V15 pass on A; unit and invariant tests across every branch and matchup | Test and coverage reports |
| 4. Renderer | 1b, 3 | Cursor, reviewed by Claude Code | Production scene from the spike; reads timelines only; reads visible on the figure (L-9) | Render checks pass; V18 confirms every declared pose has a production definition | Captioned screenshot grid per state and camera |
| 5. State explorer UI | 4 | Cursor UI, Codex wiring | Buttons with tier chips, breadcrumb rewind, reads panel, name-bar strong hand (Y-4), trait sliders (Y-14), state map toggle (Y-15), perspective and camera toggles | Crawler passes on every (state, outcome); 3 trait flips change each side's buttons or chips | Crawler report, Playwright video |
| 6. Accuracy pass | 5 | Yao (Y-16) | Click through every branch from both sides | Each correction becomes a fix plus a check (Claude Code fixes knowledge, Codex writes the check) | Corrections log |

## Agents and lanes

Max 2 agents building at once, plus 1 reviewing. One task, one worktree, one owner. Each worktree gets its own dev server port in its task card. Nothing parallel touches `knowledge/` until branch A is approved.

## Task card template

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

**Merge rule:** green checks, gate met, evidence attached, cross review by a different model family done, then Ref merges. Yao stops only `IDEAS.md` changes, direction changes and step 6.
