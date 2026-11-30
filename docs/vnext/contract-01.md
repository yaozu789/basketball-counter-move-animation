# CONTRACT-01: the narrow vNext shared contract (v0.1.0)

Owner: Claude Code (Builder 1, coordinator). Code: `schema/vnext/contract.ts`. Fixtures: `tests/fixtures/vnext/`. Conformance test: `tools/vnext/contract.test.ts`.

The contract is additive. The knowledge schema, `SCHEMA_VERSION` (2), the legacy engine, the explorer and all validators keep working unchanged. vNext code lives beside legacy code and reaches it only through adapters. A contract change bumps `VNEXT_CONTRACT_VERSION` and adds a `DECISIONS.md` line.

## Conventions (checked against live code)

| Item | Decision | Checked where |
| --- | --- | --- |
| Units | meters, seconds, radians | |
| Up axis | +y | `render/frame.ts`, `figure.ts` |
| Court-local frame | the frame `render/frame.ts` emits joints in (local rim near z = +0.35 per `spot-map.ts`) | `frame.ts`, `spot-map.ts` |
| World frame | court-local + `(0, 0, COURT_OFFSET_Z = -5.72)`, added exactly once by `StickFigure.applyFrame` and the scene's ball update | `scene.ts:20`, `figure.ts:93,119` |
| Heading | yaw 0 faces -z; at yaw 0 the actor's anatomical right is +x | `frame.ts:115` rotate, pose hands at z < 0 |
| Joint set | the 17 renderer names; the test fails if `render/frame.ts` and the contract diverge | `tools/vnext/contract.test.ts` |
| Clock | one clock (`render/clock.ts`). Providers take seconds; the legacy adapter converts the legacy ms timeline once | `scene.ts:252` |
| Source clips | Z-up `(x, y, z)` maps to Y-up `(x, z, -y)` once, in the importer; recorded in `MotionClip.transforms` | D0 extractor `rot()` |

Anatomical side, movement direction, support foot, ball hand and intended shade are separate fields. A mirrored clip is only used when its `transforms` say so.

## Records

| Record | Owner | Meaning |
| --- | --- | --- |
| `Length`, `Mass`, `Acceleration`, `Speed` | W1 | a value whose unit is fixed per field (`m`, `kg`, `m/s^2`, `m/s`) with provenance (`measured`, `fitted`, `illustrative`), or `{ unknown: reason }`. Other units are converted before entry. Unknown is never zero |
| `CharacterProfile` | W1 | stable geometry (independent bilateral segment lengths, wingspan, reach, mass stored only), per-direction launch/brake/speed capacity, jump, per-hand handling as a qualitative level with provenance (no numeric rating), preferred hand. No dynamic state |
| `MotionClip` | W2 | one actor, source timestamps kept, 17 joints, source root kept apart from pelvis, ball center or null, raw hand-ball contact label, per-foot contact `{planted, airborne, unknown}` with its source, ball owner `unknown`/`none`/`actor` (must be one of the clip's actors) with its source, rights status. Repo fixtures may only be `synthetic` or `cleared-public` (the conformance test enforces it) |
| `WorldEvent`, `BallPhase` | W4 | the event kinds rules read (contact on/off, pivot established/lift, ball release/bounce/gather, shot and pass release), planned vs realized. Foot events must carry `left`, `right` or `unknown`; other events carry none. `DribbleStatus` (`unused`, `used`, `unknown`) sits beside `BallPhase` (W5 request) |
| `InteractionAssessment` | W4 (W5 supplies meaning) | feasibility, legality, suitability, execution and outcome as five separate fields; the outcome says whether it is authored or realized |
| `PlaybackProvider` | W6 | read-only: duration in seconds, actor descriptors, `sample(t)` returning joints, a display ground anchor, heading or null, per-foot contact and ball. `interpolated` marks frames between source samples |

Rules carried by the shapes:

- An empty contact list never means airborne; per-foot `unknown` exists for that.
- A null owner in a source is `{ kind: "unknown" }`, never "no owner".
- The source hand-ball label is kept raw. It is not a legal release time.
- Profiles in fixtures are `fictional: true` and every number is `illustrative`. No real-player numbers anywhere in the repo.
- Providers clamp to `[0, duration]` and never extrapolate. Interpolated contacts are not measured events.
- Nothing in `schema/vnext/` imports Three.js, UI, legacy engine state or an external engine.

## Rights rule for motion assets

| Status | Where it may live |
| --- | --- |
| `synthetic` | repo fixtures |
| `private-eval` | only outside the repo (`~/dev/bcm-private/`), loaded into the local lab at runtime. Never committed, bundled, or attached to a PR. Screenshots of it stay private too |
| `cleared-public` | repo, after a recorded `DECISIONS.md` line |

PhysHOI (NVIDIA License, research or evaluation only) and SkillMimic (repo-wide Apache-2.0; its README gives no separate dataset license) are `private-eval` until Yao decides otherwise.

## Workstream paths (one owner each, under AGENTS.md folder ownership)

| Task | Owner (family) | May touch |
| --- | --- | --- |
| CONTRACT-01, BASE-01 | Claude Code (Claude) | `schema/vnext/`, `tests/fixtures/vnext/`, `tools/vnext/`, `docs/vnext/`, `DECISIONS.md` |
| W2-A01 motion import | Claude Code worker (Claude) | `tools/motion/`, `tests/fixtures/vnext/` (synthetic only), `research/vnext/motion/` |
| W5-K01 knowledge crosswalk | Claude Code worker (Claude) | `research/vnext/knowledge/` |
| W4-S01 world and rules | Codex (OpenAI) | `engine/vnext/world/`, `tests/engine/vnext/world/` |
| W3-M01 movement | Codex (OpenAI) | `engine/vnext/motion/`, `tests/engine/vnext/motion/` |
| W1-C01 character | Codex (OpenAI), after W3-M01 | `engine/vnext/character/`, `tests/engine/vnext/character/` |
| W6-U01 lab provider | Cursor (model per G-9) | `render/provider*.ts`, `render/scene.ts` (provider seam only), `ui/render-lab*.ts`, `tests/render/`, `tests/e2e/render-lab*.spec.ts` |

Cross-path needs go to `TASKS.md`. The contract owner merges contract changes before dependent code relies on them.
