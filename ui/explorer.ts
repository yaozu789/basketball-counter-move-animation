import kbData from "../generated/kb.json" with { type: "json" };
import { fromData } from "../engine/from-data.ts";
import type { Segment } from "../engine/timeline.ts";
import type { Matchup, Move, State } from "../schema/index.ts";
import {
  COMPARED_TRAITS,
  defaultMatchup,
  defaultMatchupLevels,
  edgeMagnitude,
  LEVEL_LABELS,
  levelsToEdge,
  levelsToMatchup,
  matchupToLevels,
  TRAIT_LEVELS,
  type MatchupLevels,
} from "./matchup-levels.ts";
import { roleProportions, type BodyProportions } from "../render/proportions.ts";
import type { PlaybackSpeed } from "../render/clock.ts";
import type { RenderFrame } from "../render/frame.ts";
import type { JointName } from "../render/frame.ts";
import {
  RendererScene,
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_PANEL_CORNERS,
  LEFT_CORNER_LAMP_POST_SAMPLES,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  RIM_WORLD,
  type CameraMode,
} from "../render/scene.ts";
import {
  createExplorerSession,
  type ExplorerMoveChoice,
  type ExplorerSession,
  type ExplorerSnapshot,
} from "./explorer-session.ts";
import { syncLampChromeLayout } from "./lamp-chrome.ts";

type Perspective = State["decider"];

interface ScreenPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly inFront: boolean;
}

interface ExplorerDebugApi {
  clock: {
    manual(): void;
    runToEnd(): Promise<void>;
    frames(): number;
  };
  current(): { state: string } | { terminal: string };
  forceNext(outcomeKey: string): void;
  frameHash(): string;
  landmarks(): { readonly points: readonly ScreenPoint[] };
}

const LANDMARK_JOINTS = [
  "head",
  "chest",
  "pelvis",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
] as const satisfies readonly JointName[];
const COURT_OFFSET_Z = -5.72;

declare global {
  interface Window {
    __bce?: ExplorerDebugApi;
  }
}

const kb = fromData(kbData);
const scenario = [...kb.scenarios.values()][0]!;
const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") ?? "courtside";
const compactLayout = window.matchMedia("(max-width: 820px)").matches;
const loopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(window.location.hostname);
const e2eMode = params.get("e2e") === "1" && loopback;

const label = (value: string): string => value.replaceAll("_", " ");
const roleLabel = (role: Perspective): string =>
  role === "ball_handler" ? "Attacker" : "Defender";
const roleInitial = (role: Perspective): string => (role === "ball_handler" ? "O" : "D");

const ballAtRest = (ball: State["ball"]): string => {
  if (ball.status === "live_dribble")
    return ball.hand === "weak" ? "dribble_weak" : "dribble_strong";
  if (ball.status === "gathering") return "gather";
  if (ball.hand === "both") return "held_both";
  return ball.hand === "weak" ? "held_weak" : "held_strong";
};

const poseAtRest = (state: State, player: State["players"][string]): string => {
  if (player.role === "ball_handler") {
    if (state.ball.status === "live_dribble") return "bh_dribble_drive";
    if (state.ball.status === "gathering") return "bh_gather";
    return "bh_triple_threat";
  }
  if (player.role === "on_ball_defender") {
    if (player.hands === "reaching") return "df_reach";
    if (player.distance === "sag") return "df_stance_sag";
    if (player.distance === "arm") return "df_stance_arm";
    return "df_stance_crowd_shade";
  }
  return "any_idle";
};

const restSegment = (state: State): Segment =>
  ({
    t0: 0,
    t1: 1000,
    move: "explorer-rest",
    side: state.decider,
    part: "attempt",
    tracks: Object.fromEntries(
      Object.entries(state.players).map(([id, player]) => [
        id,
        [
          { t: 0, pose: poseAtRest(state, player), ease: "hold" },
          { t: 1000, pose: poseAtRest(state, player), ease: "hold" },
        ],
      ]),
    ),
    ballTrack: [
      { t: 0, at: ballAtRest(state.ball) },
      { t: 1000, at: ballAtRest(state.ball) },
    ],
    anchors: { start: state.players, end: state.players },
    ball: { start: state.ball, end: state.ball },
  }) as unknown as Segment;

const app = document.getElementById("app");
if (app === null) throw new Error("Missing app mount");

app.innerHTML = `
  <main class="experience explorer" data-testid="explorer">
    <div class="viewport" data-testid="scene-host"></div>

    <header class="explorer-header">
      <a class="explorer-mark" href="/" aria-label="Restart Counter Engine">
        <span>Counter Engine v0</span>
        <strong>Read. Counter. Repeat.</strong>
      </a>
      <nav class="breadcrumbs" data-testid="breadcrumbs" aria-label="Possession trail"></nav>
    </header>

    <section class="name-bars" data-testid="name-bars" aria-label="Players"
      aria-hidden="${compactLayout}">
      <div class="name-bar name-bar--attacker" data-name-role="ball_handler"></div>
      <div class="name-bar name-bar--defender" data-name-role="on_ball_defender"></div>
    </section>

    <div class="explorer-tools">
      <button type="button" data-panel-toggle="map" aria-expanded="false">State map</button>
      <button type="button" data-panel-toggle="matchup" aria-expanded="false">Matchup</button>
      <button class="reads-toggle" type="button" data-panel-toggle="reads"
        aria-expanded="${String(!compactLayout)}">Reads</button>
      <div class="explorer-segment" role="group" aria-label="Camera">
        <button class="is-active" type="button" data-camera="courtside">Courtside</button>
        <button type="button" data-camera="topdown">Top down</button>
      </div>
    </div>

    <aside class="live-reads" data-testid="state-caption"
      aria-hidden="${compactLayout}"></aside>
    <aside class="matchup-panel" data-testid="matchup-panel" aria-hidden="true"></aside>
    <aside class="state-map" data-testid="state-map" aria-hidden="true"></aside>

    <section class="decision-dock" data-testid="decision-dock" aria-label="Current decisions">
      <div class="decision-dock__heading">
        <div>
          <p class="eyebrow" data-decision-label></p>
          <h1 data-state-label></h1>
        </div>
        <p class="state-description" data-state-description></p>
      </div>
      <div class="choice-list" data-testid="choices"></div>
      <p class="result-line" data-result aria-live="polite"></p>
      <div class="timeline-controls">
        <button class="transport transport--play" type="button" data-play aria-label="Play">
          <i></i><span>Play</span>
        </button>
        <button class="transport" type="button" data-pause>Pause</button>
        <label class="scrubber">
          <span>Timeline</span>
          <input type="range" min="0" max="1000" value="0" data-scrub />
        </label>
        <output data-time>0.00 / 0.00</output>
        <div class="speed" role="group" aria-label="Playback speed">
          <button class="is-active" type="button" data-speed="1">1×</button>
          <button type="button" data-speed="0.5">0.5×</button>
          <button type="button" data-speed="0.25">0.25×</button>
        </div>
      </div>
      <p class="model-note">
        Outcome weights are illustrative. Shots end open or contested; make or miss is not modeled.
      </p>
    </section>
  </main>
`;

const requireElement = <ElementType extends Element>(selector: string): ElementType => {
  const element = app.querySelector<ElementType>(selector);
  if (element === null) throw new Error(`Missing explorer element: ${selector}`);
  return element;
};

const host = requireElement<HTMLElement>("[data-testid='scene-host']");
const breadcrumbs = requireElement<HTMLElement>("[data-testid='breadcrumbs']");
const choices = requireElement<HTMLElement>("[data-testid='choices']");
const readsPanel = requireElement<HTMLElement>("[data-testid='state-caption']");
const matchupPanel = requireElement<HTMLElement>("[data-testid='matchup-panel']");
const mapPanel = requireElement<HTMLElement>("[data-testid='state-map']");
const stateLabel = requireElement<HTMLElement>("[data-state-label]");
const stateDescription = requireElement<HTMLElement>("[data-state-description]");
const decisionLabel = requireElement<HTMLElement>("[data-decision-label]");
const resultLine = requireElement<HTMLElement>("[data-result]");
const timeOutput = requireElement<HTMLOutputElement>("[data-time]");
const scrubber = requireElement<HTMLInputElement>("[data-scrub]");
const cameraButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-camera]")];
const speedButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-speed]")];

let matchupLevels = defaultMatchupLevels();
let matchup = defaultMatchup();
let session: ExplorerSession = createExplorerSession(kb, { matchup, seed });
let explorer: ExplorerSnapshot = session.getSnapshot();
let currentStateId = explorer.stateId ?? scenario.start_state;
let terminal = explorer.terminal;
let perspective: Perspective = kb.states.get(currentStateId)!.decider;
let pendingMove: Move | null = null;
let forcedOutcome: string | null = null;
let animationPending = false;
let frameCount = 0;
let camera: CameraMode = "courtside";
let lastResult = "";
let latestRenderFrame: RenderFrame | null = null;
const initialState = kb.states.get(currentStateId)!;
const initialSegments: readonly Segment[] = [restSegment(initialState)];
let currentSegments = initialSegments;

const outcomeChips = (move: ExplorerMoveChoice): string =>
  move.outcomes
    .map((outcome) => {
      return `<span class="outcome-chip${outcome.estimated ? " is-estimate" : ""}"
        data-outcome-key="${outcome.key}" data-record-id="${move.id}">
        <b>${outcome.label}</b><em>${outcome.tier ?? "only outcome"}</em>
      </span>`;
    })
    .join("");

const renderChoices = (): void => {
  if (terminal !== null) {
    choices.dataset.decider = "";
    choices.innerHTML = `
      <div class="terminal-card">
        <span>Possession ends</span>
        <strong>${label(terminal)}</strong>
        <button type="button" data-restart>Re-check ball</button>
      </div>`;
    return;
  }
  const state = kb.states.get(currentStateId)!;
  const moves = explorer.offered;
  choices.dataset.decider = state.decider;
  if (moves.length === 0) {
    choices.innerHTML = `
      <p class="empty-choice">This matchup has no authored answer from this state yet.</p>`;
    return;
  }
  choices.innerHTML = moves
    .map((choice, index) => {
      const move = kb.moves.get(choice.id)!;
      return `
        <button class="move-card move-card--${state.decider === "ball_handler" ? "attacker" : "defender"}"
          style="--choice-index:${index}" type="button" data-move-id="${choice.id}"
          data-record-id="${choice.id}">
          <span class="move-card__topline">
            <small>${roleInitial(move.side)} / ${move.level}</small>
            <i class="${move.verification.status === "proposed" ? "is-draft" : ""}">
              ${move.verification.status === "proposed" ? "Draft" : "Sourced"}
            </i>
            ${move.legality === "illegal" ? "<i class='is-illegal'>Illegal</i>" : ""}
          </span>
          <strong>${choice.name}</strong>
          <span class="move-card__why" data-move-explanation data-record-id="${choice.id}">
            ${choice.why}
          </span>
          <span class="move-card__outcomes">${outcomeChips(choice)}</span>
        </button>`;
    })
    .join("");
};

const observedPlayer = (state: State): State["players"][string] | undefined =>
  Object.values(state.players).find((player) =>
    perspective === "ball_handler"
      ? player.role === "on_ball_defender"
      : player.role === "ball_handler",
  );

const renderReads = (): void => {
  const state = kb.states.get(currentStateId)!;
  const observed = observedPlayer(state);
  const hidden = new Set(["role", "spot", "facing", "stance"]);
  const lines =
    observed === undefined ? [] : Object.entries(observed).filter(([key]) => !hidden.has(key));
  readsPanel.innerHTML = `
    <div class="live-reads__head">
      <div>
        <span>Live reads</span>
        <strong>${roleLabel(perspective)} perspective</strong>
      </div>
      <div class="perspective-switch" role="group" aria-label="Selected perspective">
        <button type="button" data-perspective="ball_handler"
          class="${perspective === "ball_handler" ? "is-active" : ""}">Attacker</button>
        <button type="button" data-perspective="on_ball_defender"
          class="${perspective === "on_ball_defender" ? "is-active" : ""}">Defender</button>
      </div>
    </div>
    <div class="read-grid">
      ${lines.map(([key, value]) => `<span>${label(key)}<b>${label(String(value))}</b></span>`).join("")}
      <span>ball status<b>${label(state.ball.status)}</b></span>
      <span>ball hand<b>${label(state.ball.hand)}</b></span>
      <span>ball position<b>${label(state.ball.position)}</b></span>
    </div>`;
};

const renderNameBars = (): void => {
  const state = kb.states.get(currentStateId)!;
  for (const role of ["ball_handler", "on_ball_defender"] as const) {
    const bar = requireElement<HTMLElement>(`[data-name-role="${role}"]`);
    const player = Object.entries(state.players).find(([, value]) => value.role === role);
    const playerId = player?.[0] ?? role;
    const hand =
      role === "ball_handler" && matchup.scouted_strong_hand === "known"
        ? `${matchup.strong_hand[playerId] ?? "right"} hand scouted`
        : role === "ball_handler"
          ? "strong hand unknown"
          : "on-ball";
    bar.classList.toggle("is-deciding", state.decider === role && terminal === null);
    bar.innerHTML = `
      <span>${roleLabel(role)} / ${playerId}</span>
      <strong>${role === "ball_handler" ? "Ball handler" : "On-ball defender"}</strong>
      <i>${hand}</i>`;
  }
};

const renderBreadcrumbs = (): void => {
  const currentIndex = explorer.breadcrumbs.length - 1;
  breadcrumbs.innerHTML = explorer.breadcrumbs
    .map(
      (entry, index) => `
        <button type="button" data-breadcrumb-index="${index}"
          data-crumb-state="${entry.stateId ?? ""}"
          class="${index === currentIndex ? "is-current" : ""}">
          <span>${String(index + 1).padStart(2, "0")}</span>
          <strong>${entry.label}</strong>
          <small>${entry.moveId === null ? "Check ball" : `${entry.moveId} · ${entry.outcomeKey}`}</small>
        </button>`,
    )
    .join("");
  breadcrumbs
    .querySelector<HTMLElement>(".is-current")
    ?.scrollIntoView({ inline: "nearest", block: "nearest" });
};

const edgeSummary = (trait: (typeof COMPARED_TRAITS)[number]): string => {
  const { attacker, defender } = matchupLevels[trait];
  const edge = levelsToEdge(attacker, defender);
  if (edge === "even") return "Even";
  const magnitude = edgeMagnitude(attacker, defender);
  const side = edge === "attacker_edge" ? "O" : "D";
  return magnitude >= 2 ? `${side} big edge` : `${side} edge`;
};

const levelButtons = (
  trait: (typeof COMPARED_TRAITS)[number],
  side: "attacker" | "defender",
): string =>
  TRAIT_LEVELS.map(
    (level) => `
      <button type="button" data-matchup-trait="${trait}" data-matchup-side="${side}"
        data-level="${level}"
        class="${matchupLevels[trait][side] === level ? "is-active" : ""}"
        aria-label="${side} ${LEVEL_LABELS[level]}">
        ${level}
      </button>`,
  ).join("");

const renderMatchup = (): void => {
  matchupPanel.innerHTML = `
    <div class="panel-title">
      <div><span>Matchup</span><strong>Per-side levels → edges</strong></div>
      <button type="button" data-panel-close="matchup" aria-label="Close matchup">Close</button>
    </div>
    <div class="matchup-key">
      <span class="matchup-key__side matchup-key__side--offense">O offense</span>
      <span class="matchup-key__side matchup-key__side--defense">D defense</span>
    </div>
    <div class="trait-list trait-list--levels">
      ${COMPARED_TRAITS.map(
        (trait) => `
          <fieldset data-matchup-trait="${trait}">
            <legend>${label(trait)} <em>${edgeSummary(trait)}</em></legend>
            <div class="trait-levels">
              <span class="trait-levels__label">O</span>
              <div class="trait-levels__row">${levelButtons(trait, "attacker")}</div>
              <span class="trait-levels__label">D</span>
              <div class="trait-levels__row">${levelButtons(trait, "defender")}</div>
            </div>
          </fieldset>`,
      ).join("")}
      <fieldset data-matchup-trait="shooting_threat">
        <legend>Shooting threat</legend>
        <div class="trait-row">
          ${(["none", "streaky", "reliable"] as const)
            .map(
              (value) => `
                <button type="button" data-trait-key="shooting_threat" data-trait-value="${value}"
                  class="${matchup.shooting_threat === value ? "is-active" : ""}">
                  ${label(value)}
                </button>`,
            )
            .join("")}
        </div>
      </fieldset>
    </div>
    <div class="scouting-settings">
      <span>Strong-hand scouting</span>
      <div>
        ${["known", "unknown"]
          .map(
            (value) => `
              <button type="button" data-scouting="${value}"
                class="${matchup.scouted_strong_hand === value ? "is-active" : ""}">
                ${value === "known" ? "Scouted" : "Unknown"}
              </button>`,
          )
          .join("")}
      </div>
      <span>Attacker's strong hand</span>
      <div>
        ${["left", "right"]
          .map(
            (value) => `
              <button type="button" data-strong-hand="${value}"
                class="${matchup.strong_hand.p1 === value ? "is-active" : ""}">${value}</button>`,
          )
          .join("")}
      </div>
    </div>`;
};

const renderMap = (): void => {
  mapPanel.innerHTML = `
    <div class="panel-title">
      <div><span>State map</span><strong>Branch A / all authored windows</strong></div>
      <button type="button" data-panel-close="map" aria-label="Close state map">Close</button>
    </div>
    <div class="map-key"><i></i> attacker decides <i></i> defender decides</div>
    <div class="map-grid">
      ${[...kb.states.values()]
        .map((state) => {
          const exits = [...kb.moves.values()]
            .filter((move) => move.from_states.includes(state.id))
            .flatMap((move) =>
              move.outcomes.flatMap((outcome) =>
                outcome.next_state === undefined ? [] : [outcome.next_state],
              ),
            );
          return `
            <article class="map-node map-node--${state.decider === "ball_handler" ? "attacker" : "defender"}
              ${state.id === currentStateId && terminal === null ? "is-current" : ""}"
              data-map-state="${state.id}">
              <span>${state.window}</span><strong>${state.label}</strong>
              <small>${exits.length === 0 ? "possession exit" : `${new Set(exits).size} next window${new Set(exits).size === 1 ? "" : "s"}`}</small>
            </article>`;
        })
        .join("")}
    </div>`;
};

const renderState = (): void => {
  const state = kb.states.get(currentStateId)!;
  if (terminal === null) {
    app.dataset.stateId = currentStateId;
    delete app.dataset.terminal;
  } else {
    delete app.dataset.stateId;
    app.dataset.terminal = terminal;
  }
  stateLabel.textContent = terminal === null ? state.label : label(terminal);
  stateDescription.textContent =
    terminal === null ? state.description : "The modeled possession stops here.";
  decisionLabel.textContent =
    terminal === null
      ? `${roleLabel(state.decider)} decides · ${label(state.window)} window`
      : "Possession result";
  resultLine.textContent = lastResult;
  renderChoices();
  renderReads();
  renderNameBars();
  renderBreadcrumbs();
  renderMap();
};

const syncBodyProportions = (state: State): void => {
  const { attacker, defender } = matchupLevels.size_length;
  const sizes: Record<string, BodyProportions> = {};
  for (const [, player] of Object.entries(state.players)) {
    sizes[player.role] = roleProportions(attacker, defender, player.role);
  }
  scene?.setProportions(sizes);
};

const updateMatchup = (next: Matchup, levels: MatchupLevels = matchupToLevels(next)): void => {
  if (scene === null) return;
  matchup = next;
  matchupLevels = levels;
  pendingMove = null;
  forcedOutcome = null;
  animationPending = false;
  explorer = session.setMatchup(next);
  matchup = explorer.matchup;
  terminal = explorer.terminal;
  currentStateId =
    explorer.stateId ??
    [...explorer.breadcrumbs].reverse().find((entry) => entry.stateId !== null)?.stateId ??
    scenario.start_state;
  perspective = kb.states.get(currentStateId)!.decider;
  currentSegments = explorer.segments ?? initialSegments;
  lastResult = explorer.breadcrumbs.at(-1)?.label ?? "";
  scene.setTimeline(currentSegments, false);
  scene.seek(explorer.frameTimeMs);
  syncBodyProportions(kb.states.get(currentStateId)!);
  app.dataset.animationState = "idle";
  renderMatchup();
  renderState();
};

const finishTransition = (): void => {
  if (pendingMove === null || explorer.playback === null) return;
  const move = pendingMove;
  const outcome = explorer.playback.result.outcome;
  animationPending = false;
  pendingMove = null;
  explorer = session.completePlayback();
  matchup = explorer.matchup;
  currentSegments = explorer.segments ?? currentSegments;
  lastResult = `${move.name} · ${outcome.label}`;
  if (explorer.stateId !== null) {
    currentStateId = explorer.stateId;
    terminal = null;
    perspective = kb.states.get(currentStateId)!.decider;
  } else {
    terminal = explorer.terminal;
  }
  app.dataset.animationState = "idle";
  renderState();
};

let scene: RendererScene | null = null;

const refreshLampChromeLayout = (): void => {
  const explorer = app.querySelector<HTMLElement>("[data-testid='explorer']");
  if (explorer === null) return;
  syncLampChromeLayout(scene, explorer, camera);
};

scene = new RendererScene(host, initialSegments, (snapshot, rendered) => {
  latestRenderFrame = rendered;
  frameCount += 1;
  const ratio = snapshot.durationMs === 0 ? 0 : snapshot.timeMs / snapshot.durationMs;
  scrubber.value = String(Math.round(ratio * 1000));
  timeOutput.value = `${(snapshot.timeMs / 1000).toFixed(2)} / ${(snapshot.durationMs / 1000).toFixed(2)}`;
  if (snapshot.complete && animationPending) finishTransition();
  else if (snapshot.complete && app.dataset.animationState === "playing")
    app.dataset.animationState = "idle";
});
scene.setViewportChangeHandler(refreshLampChromeLayout);

const playMove = (moveId: string): void => {
  if (animationPending || terminal !== null || scene === null) return;
  const choice = explorer.offered.find((candidate) => candidate.id === moveId);
  const move = kb.moves.get(moveId);
  if (choice === undefined || move === undefined)
    throw new Error(`Move ${moveId} is not offered at ${currentStateId}`);
  const requested = forcedOutcome;
  forcedOutcome = null;
  const result =
    requested === null
      ? session.select(move.id)
      : session.select(move.id, { forcedOutcome: requested });
  explorer = session.getSnapshot();
  pendingMove = move;
  currentSegments = result.segments;
  animationPending = true;
  lastResult = `${move.name} · playing`;
  resultLine.textContent = lastResult;
  app.dataset.animationState = "playing";
  scene.setTimeline(result.segments, true);
};

const restoreTrail = (index: number): void => {
  if (explorer.breadcrumbs[index] === undefined || scene === null || animationPending) return;
  explorer = session.rewind(index);
  matchup = explorer.matchup;
  terminal = explorer.terminal;
  currentStateId =
    explorer.stateId ??
    [...explorer.breadcrumbs].reverse().find((entry) => entry.stateId !== null)?.stateId ??
    scenario.start_state;
  perspective = kb.states.get(currentStateId)!.decider;
  currentSegments = explorer.segments ?? initialSegments;
  lastResult = explorer.breadcrumbs.at(-1)?.label ?? "";
  scene.setTimeline(currentSegments, false);
  scene.seek(explorer.frameTimeMs);
  syncBodyProportions(kb.states.get(currentStateId)!);
  app.dataset.animationState = "idle";
  renderMatchup();
  renderState();
};

const restart = (): void => {
  session = createExplorerSession(kb, { matchup, seed });
  explorer = session.getSnapshot();
  currentStateId = scenario.start_state;
  terminal = null;
  pendingMove = null;
  forcedOutcome = null;
  animationPending = false;
  perspective = kb.states.get(currentStateId)!.decider;
  lastResult = "";
  currentSegments = initialSegments;
  scene?.setTimeline(initialSegments, false);
  app.dataset.animationState = "idle";
  renderState();
};

choices.addEventListener("click", (event) => {
  const target = event.target as Element;
  const restartButton = target.closest<HTMLButtonElement>("[data-restart]");
  if (restartButton !== null) {
    restart();
    return;
  }
  const moveButton = target.closest<HTMLButtonElement>("[data-move-id]");
  if (moveButton?.dataset.moveId !== undefined) playMove(moveButton.dataset.moveId);
});

breadcrumbs.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("[data-breadcrumb-index]");
  if (button?.dataset.breadcrumbIndex !== undefined)
    restoreTrail(Number(button.dataset.breadcrumbIndex));
});

readsPanel.addEventListener("click", (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>("[data-perspective]");
  if (button?.dataset.perspective === "ball_handler") perspective = "ball_handler";
  else if (button?.dataset.perspective === "on_ball_defender") perspective = "on_ball_defender";
  else return;
  renderReads();
});

matchupPanel.addEventListener("click", (event) => {
  if (animationPending) return;
  const target = event.target as Element;
  const levelButton = target.closest<HTMLButtonElement>("[data-matchup-side][data-level]");
  if (
    levelButton?.dataset.matchupTrait !== undefined &&
    levelButton.dataset.matchupSide !== undefined &&
    levelButton.dataset.level !== undefined
  ) {
    const trait = levelButton.dataset.matchupTrait as (typeof COMPARED_TRAITS)[number];
    const side = levelButton.dataset.matchupSide as "attacker" | "defender";
    const level = Number(levelButton.dataset.level) as MatchupLevels[typeof trait][typeof side];
    const nextLevels: MatchupLevels = {
      ...matchupLevels,
      [trait]: { ...matchupLevels[trait], [side]: level },
    };
    updateMatchup(
      levelsToMatchup(nextLevels, {
        shooting_threat: matchup.shooting_threat,
        scouted_strong_hand: matchup.scouted_strong_hand,
        strong_hand: matchup.strong_hand,
      }),
      nextLevels,
    );
    return;
  }
  const trait = target.closest<HTMLButtonElement>("[data-trait-key]");
  if (trait?.dataset.traitKey !== undefined && trait.dataset.traitValue !== undefined) {
    updateMatchup(
      {
        ...matchup,
        [trait.dataset.traitKey]: trait.dataset.traitValue,
      } as typeof matchup,
      matchupLevels,
    );
    return;
  }
  const scouting = target.closest<HTMLButtonElement>("[data-scouting]");
  if (scouting?.dataset.scouting === "known" || scouting?.dataset.scouting === "unknown") {
    updateMatchup({ ...matchup, scouted_strong_hand: scouting.dataset.scouting }, matchupLevels);
    return;
  }
  const hand = target.closest<HTMLButtonElement>("[data-strong-hand]");
  if (hand?.dataset.strongHand === "left" || hand?.dataset.strongHand === "right")
    updateMatchup({ ...matchup, strong_hand: { p1: hand.dataset.strongHand } }, matchupLevels);
});

type PanelName = "map" | "matchup" | "reads";

const setPanel = (name: PanelName, open: boolean): void => {
  if (open && compactLayout)
    for (const other of ["map", "matchup", "reads"] as const) {
      if (other === name) continue;
      const otherPanel =
        other === "map" ? mapPanel : other === "matchup" ? matchupPanel : readsPanel;
      otherPanel.setAttribute("aria-hidden", "true");
      requireElement<HTMLButtonElement>(`[data-panel-toggle="${other}"]`).setAttribute(
        "aria-expanded",
        "false",
      );
      if (other === "reads")
        requireElement<HTMLElement>(".name-bars").setAttribute("aria-hidden", "true");
    }
  const panel = name === "map" ? mapPanel : name === "matchup" ? matchupPanel : readsPanel;
  panel.setAttribute("aria-hidden", String(!open));
  if (name === "reads")
    requireElement<HTMLElement>(".name-bars").setAttribute("aria-hidden", String(!open));
  const toggle = requireElement<HTMLButtonElement>(`[data-panel-toggle="${name}"]`);
  toggle.setAttribute("aria-expanded", String(open));
};

app.addEventListener("click", (event) => {
  const target = event.target as Element;
  const toggle = target.closest<HTMLButtonElement>("[data-panel-toggle]");
  if (
    toggle?.dataset.panelToggle === "map" ||
    toggle?.dataset.panelToggle === "matchup" ||
    toggle?.dataset.panelToggle === "reads"
  ) {
    const name = toggle.dataset.panelToggle;
    setPanel(name, toggle.getAttribute("aria-expanded") !== "true");
    return;
  }
  const close = target.closest<HTMLButtonElement>("[data-panel-close]");
  if (close?.dataset.panelClose === "map" || close?.dataset.panelClose === "matchup")
    setPanel(close.dataset.panelClose, false);
});

cameraButtons.forEach((button) => {
  button.addEventListener("click", () => {
    camera = button.dataset.camera as CameraMode;
    scene?.setCamera(camera);
    refreshLampChromeLayout();
    cameraButtons.forEach((candidate) =>
      candidate.classList.toggle("is-active", candidate === button),
    );
  });
});

speedButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const speed = Number(button.dataset.speed) as PlaybackSpeed;
    scene?.setSpeed(speed);
    speedButtons.forEach((candidate) =>
      candidate.classList.toggle("is-active", candidate === button),
    );
  });
});

requireElement<HTMLButtonElement>("[data-play]").addEventListener("click", () => {
  app.dataset.animationState = "playing";
  scene?.play();
});
requireElement<HTMLButtonElement>("[data-pause]").addEventListener("click", () => {
  scene?.pause();
  app.dataset.animationState = "paused";
});
scrubber.addEventListener("input", () => {
  if (scene === null) return;
  app.dataset.animationState = "scrubbing";
  scene.seek((Number(scrubber.value) / 1000) * scene.getSnapshot().durationMs);
});
scrubber.addEventListener("change", () => {
  app.dataset.animationState =
    Number(scrubber.value) >= 1000 && !animationPending ? "idle" : "paused";
});

const hashText = (text: string): string => {
  let hash = 5381;
  for (const character of text) hash = (hash * 33) ^ character.codePointAt(0)!;
  return (hash >>> 0).toString(16).padStart(8, "0");
};

if (e2eMode)
  window.__bce = {
    clock: {
      manual: () => scene?.pause(),
      runToEnd: async () => {
        scene?.seek(Number.MAX_SAFE_INTEGER);
        await Promise.resolve();
      },
      frames: () => frameCount,
    },
    current: () => (terminal === null ? { state: currentStateId } : { terminal }),
    forceNext: (outcomeKey) => {
      forcedOutcome = outcomeKey;
    },
    frameHash: () =>
      hashText(
        JSON.stringify({
          currentStateId,
          terminal,
          players: latestRenderFrame?.players ?? null,
          ball: latestRenderFrame?.ball ?? null,
        }),
      ),
    landmarks: () => {
      if (scene === null || latestRenderFrame === null)
        throw new Error("renderer landmarks are unavailable");
      const labeled: Array<{ id: string; point: readonly [number, number, number] }> = [];
      for (const [playerId, player] of Object.entries(latestRenderFrame.players)) {
        for (const joint of LANDMARK_JOINTS) {
          const [x, y, z] = player.joints[joint];
          labeled.push({
            id: `${playerId}.${joint}`,
            point: [x, y, z + COURT_OFFSET_Z],
          });
        }
      }
      labeled.push({ id: "rim", point: RIM_WORLD });
      labeled.push({ id: "left-corner-lamp-head", point: LEFT_CORNER_LAMP_HEAD_WORLD });
      labeled.push({ id: "left-corner-lamp-upper-post", point: LEFT_CORNER_LAMP_UPPER_POST_WORLD });
      LEFT_CORNER_LAMP_POST_SAMPLES.forEach((point, index) => {
        labeled.push({ id: `left-corner-lamp-post.${index}`, point });
      });
      LEFT_CORNER_LAMP_PANEL_CORNERS.forEach((point, index) => {
        labeled.push({ id: `left-corner-lamp-emitter.${index}`, point });
      });
      const projected = scene.projectClient(labeled.map((entry) => entry.point));
      return {
        points: projected.map((point, index) => ({
          id: labeled[index]!.id,
          x: point.x,
          y: point.y,
          inFront: point.inFront,
        })),
      };
    },
  };

renderMatchup();
renderState();
syncBodyProportions(initialState);
app.dataset.animationState = "idle";
refreshLampChromeLayout();
app.dataset.ready = "true";
