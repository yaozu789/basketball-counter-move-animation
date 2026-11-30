# BASE-01: known baseline for the vNext phase

Recorded 2026-11-29 by Builder 1 (coordinator, epoch 15).

## Commit

`origin/main` = `9e6f5f8` (merge of PR #32). This is the same commit the v0.8 handoff archive exported. GitHub CI `check` on `9e6f5f8`: success.

## Local `npm run check` at 9e6f5f8 (Node 22.23.1, npm 11.6.2)

| Stage | Result |
| --- | --- |
| `npm ci` | ok |
| format, typecheck, lint, validate | pass |
| unit (Vitest) | 13 files, 75 tests pass |
| ops shell tests | pass |
| build | pass |
| e2e (Playwright, default workers) | 45 pass, 3 skipped, 2 timed out |
| the 2 timed-out specs rerun with `--workers=1` | 33 pass, 2 skipped |

The two parallel-only timeouts: `explorer-crawler.spec.ts:382` (waits 5 s for `data-animation-state=playing`) and `explorer-framing.spec.ts:527` at 1280x720 (waits 3 s for `idle`). Both pass serially and in CI. Known load flake, not a regression; logged for the test owner.

## Archive vs live knowledge

`legacy-baseline-extract-v0.8.json` was checked file by file against live `knowledge/` and `research/claims.yaml`:

- 92 of 92 extracted records byte-identical (SHA-256). Only live-only file: `knowledge/manifest.yaml` (schema version marker, no records).
- `research/claims.yaml` identical (62 claims).
- The 11 implementation files the extract hashed (`render/frame.ts`, `figure.ts`, `scene.ts`, `proportions.ts`, `ui/render-lab.ts`, `engine/timeline.ts`, `poses/vocabulary.ts`, `schema/records.ts`, `AGENTS.md`, `DECISIONS.md`, `package.json`) are identical.

So the extract is a faithful inventory of live main. Live files stay the source of truth.

## Count reconciliation

| Reported | Actual meaning |
| --- | --- |
| 76 outcomes | explicit `outcomes` entries across the 34 move records |
| 87 | (from-state, outcome) pairs: moves listed in more than one `from_states` count once per state |
| 85 outcomes / edges | the crawler's union of edges reachable under some matchup. 2 of the 87 pairs are not offered under any crawled matchup or reads. Identifying them is in W5-K01 |
| 39 poses | named pose vocabulary (`PoseId` enum, `poses/vocabulary.ts`) |
| 35 pose sequences | `knowledge/pose-sequences/*.yaml` records, which sequence those 39 poses per move |
| 1,458 matchup cases | `tests/engine/engine.test.ts` enumeration: 3^5 trait edges x 3 shooting-threat levels x 2 scouting states. Ran in the unit suite above |

## Open PRs at baseline

| PR | State | Note |
| --- | --- | --- |
| #24 | needs-yao | DECISIONS H-1..H-5, F-20 |
| #26 | needs-yao | IDEAS Y26-Y29 |
| #29 | needs-yao, draft | superseded in content by merged #31; carries P-1 |
| #30 | needs-yao, draft | P-1 state-map handoff only |

None touches the paths vNext adds.

## D0 reproduction (W2 groundwork, executed)

The supplied extractor (`sha256 bbe2d792...b495fc`, unchanged) ran locally in a private folder outside any repo:

- `self-test`: PASS.
- `pass --fetch` (PhysHOI `6095c60`, blob `4986a37`): 36 frames, 1.4 s, root = pelvis exactly, left thigh 0.3828 m constant to 0.1 mm, hand-ball contact 1 to 0 at frame 20.
- `shot --fetch` (SkillMimic `75e9646`, blob `c0f18f9`): 104 frames, 1.7167 s, root vs pelvis 2-23 mm, left thigh 0.4619 m, contact 1 to 0 at frame 59.

Rights read at the pinned commits: PhysHOI `LICENSE.txt` is the NVIDIA License (use "non-commercially", defined as research or evaluation); SkillMimic `LICENSE` is Apache-2.0. Both allow private local evaluation. Neither raw files nor derived JSON enter this repo; see `docs/vnext/contract-01.md` rights rule.
