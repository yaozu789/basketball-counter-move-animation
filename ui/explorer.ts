import kbData from "../generated/kb.json" with { type: "json" };
import { fromData } from "../engine/from-data.ts";
import { offered, resolveTier } from "../engine/rules.ts";
import { step } from "../engine/step.ts";
import type { Segment } from "../engine/timeline.ts";
import type { Matchup, Move, State } from "../schema/index.ts";
import type { PlaybackSpeed } from "../render/clock.ts";
import { RendererScene, type CameraMode } from "../render/scene.ts";

type Perspective = State["decider"];
type Destination =
  | { readonly kind: "state"; readonly id: string }
  | { readonly kind: "terminal"; readonly id: string };

interface PendingTransition {
  readonly sourceStateId: string;
  readonly destination: Destination;
  readonly move: Move;
  readonly outcomeKey: string;
  readonly outcomeLabel: string;
  readonly segments: readonly Segment[];
}

interface TrailEntry {
  readonly displayStateId: string;
  readonly destination: Destination;
  readonly label: string;
  readonly detail: string;
  readonly segments: readonly Segment[];
  readonly timeMs: number;
  readonly matchup: Matchup;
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
}

declare global {
  interface Window {
    __bce: ExplorerDebugApi;
  }
}

const kb = fromData(kbData);
const scenario = [...kb.scenarios.values()][0]!;
const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") ?? "courtside";

const defaultMatchup = (): Matchup => ({
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: "even",
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: { p1: "right" },
});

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

    <section class="name-bars" aria-label="Players">
      <div class="name-bar name-bar--attacker" data-name-role="ball_handler"></div>
      <div class="name-bar name-bar--defender" data-name-role="on_ball_defender"></div>
    </section>

    <div class="explorer-tools">
      <button type="button" data-panel-toggle="map" aria-expanded="false">State map</button>
      <button type="button" data-panel-toggle="matchup" aria-expanded="false">Matchup</button>
      <div class="explorer-segment" role="group" aria-label="Camera">
        <button class="is-active" type="button" data-camera="courtside">Courtside</button>
        <button type="button" data-camera="topdown">Top down</button>
      </div>
    </div>

    <aside class="live-reads" data-testid="state-caption"></aside>
    <aside class="matchup-panel" data-testid="matchup-panel" aria-hidden="true"></aside>
    <aside class="state-map" data-testid="state-map" aria-hidden="true"></aside>

    <section class="decision-dock" aria-label="Current decisions">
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

let matchup = defaultMatchup();
let currentStateId = scenario.start_state;
let terminal: string | null = null;
let perspective: Perspective = kb.states.get(currentStateId)!.decider;
let pending: PendingTransition | null = null;
let forcedOutcome: string | null = null;
let animationPending = false;
let frameCount = 0;
let camera: CameraMode = "courtside";
let trailIndex = 0;
let lastResult = "";
const initialState = kb.states.get(currentStateId)!;
const initialSegments: readonly Segment[] = [restSegment(initialState)];
let currentSegments = initialSegments;
const trail: TrailEntry[] = [
  {
    displayStateId: initialState.id,
    destination: { kind: "state", id: initialState.id },
    label: initialState.label,
    detail: "Check ball",
    segments: initialSegments,
    timeMs: 0,
    matchup: structuredClone(matchup),
  },
];

const destinationFor = (result: ReturnType<typeof step>): Destination => {
  if ("state" in result.next) return { kind: "state", id: result.next.state };
  if ("reset" in result.next) return { kind: "state", id: result.next.reset };
  return { kind: "terminal", id: result.next.terminal };
};

const outcomeChips = (move: Move, stateId: string): string =>
  move.outcomes
    .map((outcome) => {
      const tier = resolveTier(kb, move.id, outcome.key, matchup, stateId);
      const estimate =
        outcome.likelihood !== undefined && outcome.likelihood.base_claims.length === 0;
      return `<span class="outcome-chip${estimate ? " is-estimate" : ""}"
        data-outcome-key="${outcome.key}" data-record-id="${move.id}">
        <b>${outcome.label}</b><em>${tier ?? "only outcome"}</em>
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
  const moves = offered(kb, currentStateId, matchup);
  choices.dataset.decider = state.decider;
  if (moves.length === 0) {
    choices.innerHTML = `
      <p class="empty-choice">This matchup has no authored answer from this state yet.</p>`;
    return;
  }
  choices.innerHTML = moves
    .map(
      (move, index) => `
        <button class="move-card move-card--${state.decider === "ball_handler" ? "attacker" : "defender"}"
          style="--choice-index:${index}" type="button" data-move-id="${move.id}"
          data-record-id="${move.id}">
          <span class="move-card__topline">
            <small>${roleInitial(move.side)} / ${move.level}</small>
            <i class="${move.verification.status === "proposed" ? "is-draft" : ""}">
              ${move.verification.status === "proposed" ? "Draft" : "Sourced"}
            </i>
            ${move.legality === "illegal" ? "<i class='is-illegal'>Illegal</i>" : ""}
          </span>
          <strong>${move.name}</strong>
          <span class="move-card__why" data-move-explanation data-record-id="${move.id}">
            ${move.why}
          </span>
          <span class="move-card__outcomes">${outcomeChips(move, currentStateId)}</span>
        </button>`,
    )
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
  breadcrumbs.innerHTML = trail
    .map(
      (entry, index) => `
        <button type="button" data-breadcrumb-index="${index}"
          data-crumb-state="${entry.displayStateId}"
          class="${index === trailIndex ? "is-current" : ""}">
          <span>${String(index + 1).padStart(2, "0")}</span>
          <strong>${entry.label}</strong>
          <small>${entry.detail}</small>
        </button>`,
    )
    .join("");
  breadcrumbs
    .querySelector<HTMLElement>(".is-current")
    ?.scrollIntoView({ inline: "nearest", block: "nearest" });
};

const renderMatchup = (): void => {
  const traits = [
    ["quickness", "Quickness", ["attacker_edge", "even", "defender_edge"]],
    ["size_length", "Size / length", ["attacker_edge", "even", "defender_edge"]],
    ["strength", "Strength", ["attacker_edge", "even", "defender_edge"]],
    ["strong_hand_handle", "Strong-hand handle", ["attacker_edge", "even", "defender_edge"]],
    ["weak_hand_handle", "Weak-hand handle", ["attacker_edge", "even", "defender_edge"]],
    ["shooting_threat", "Shooting threat", ["none", "streaky", "reliable"]],
  ] as const;
  matchupPanel.innerHTML = `
    <div class="panel-title">
      <div><span>Matchup</span><strong>What changes the answer</strong></div>
      <button type="button" data-panel-close="matchup" aria-label="Close matchup">Close</button>
    </div>
    <div class="trait-list">
      ${traits
        .map(
          ([key, name, values]) => `
            <fieldset data-matchup-trait="${key}">
              <legend>${name}</legend>
              <div>
                ${values
                  .map(
                    (value) => `
                      <button type="button" data-trait-key="${key}" data-trait-value="${value}"
                        class="${matchup[key] === value ? "is-active" : ""}">
                        ${value === "attacker_edge" ? "Attacker" : value === "defender_edge" ? "Defender" : label(value)}
                      </button>`,
                  )
                  .join("")}
              </div>
            </fieldset>`,
        )
        .join("")}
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

const updateMatchup = (next: Matchup): void => {
  matchup = next;
  renderMatchup();
  renderChoices();
  renderReads();
  renderNameBars();
};

const finishTransition = (): void => {
  if (pending === null) return;
  const finished = pending;
  animationPending = false;
  pending = null;
  currentSegments = finished.segments;
  lastResult = `${finished.move.name} · ${finished.outcomeLabel}`;
  if (finished.destination.kind === "state") {
    currentStateId = finished.destination.id;
    terminal = null;
    perspective = kb.states.get(currentStateId)!.decider;
  } else {
    currentStateId = finished.sourceStateId;
    terminal = finished.destination.id;
  }
  trail.splice(trailIndex + 1);
  trail.push({
    displayStateId: currentStateId,
    destination: finished.destination,
    label: `${roleInitial(finished.move.side)} ${finished.move.name}`,
    detail: finished.outcomeLabel,
    segments: finished.segments,
    timeMs: finished.segments.at(-1)!.t1,
    matchup: structuredClone(matchup),
  });
  trailIndex = trail.length - 1;
  app.dataset.animationState = "idle";
  renderState();
};

let scene: RendererScene | null = null;
scene = new RendererScene(host, initialSegments, (snapshot) => {
  frameCount += 1;
  const ratio = snapshot.durationMs === 0 ? 0 : snapshot.timeMs / snapshot.durationMs;
  scrubber.value = String(Math.round(ratio * 1000));
  timeOutput.value = `${(snapshot.timeMs / 1000).toFixed(2)} / ${(snapshot.durationMs / 1000).toFixed(2)}`;
  if (snapshot.complete && animationPending) finishTransition();
  else if (snapshot.complete && app.dataset.animationState === "playing")
    app.dataset.animationState = "idle";
});

const playMove = (moveId: string): void => {
  if (animationPending || terminal !== null || scene === null) return;
  const move = offered(kb, currentStateId, matchup).find((candidate) => candidate.id === moveId);
  if (move === undefined) throw new Error(`Move ${moveId} is not offered at ${currentStateId}`);
  const requested = forcedOutcome;
  forcedOutcome = null;
  const result =
    requested === null
      ? step(kb, currentStateId, move.id, matchup, {
          seed,
          stepIndex: trailIndex,
        })
      : step(kb, currentStateId, move.id, matchup, { forcedOutcome: requested });
  const destination = destinationFor(result);
  pending = {
    sourceStateId: currentStateId,
    destination,
    move,
    outcomeKey: result.outcome.key,
    outcomeLabel: result.outcome.label,
    segments: result.segments,
  };
  currentSegments = result.segments;
  animationPending = true;
  lastResult = `${move.name} · playing`;
  resultLine.textContent = lastResult;
  app.dataset.animationState = "playing";
  scene.setTimeline(result.segments, true);
};

const restoreTrail = (index: number): void => {
  const entry = trail[index];
  if (entry === undefined || scene === null || animationPending) return;
  trailIndex = index;
  matchup = structuredClone(entry.matchup);
  currentStateId = entry.displayStateId;
  terminal = entry.destination.kind === "terminal" ? entry.destination.id : null;
  perspective = kb.states.get(currentStateId)!.decider;
  currentSegments = entry.segments;
  lastResult = entry.detail;
  scene.setTimeline(entry.segments, false);
  scene.seek(entry.timeMs);
  app.dataset.animationState = "idle";
  renderMatchup();
  renderState();
};

const restart = (): void => {
  trail.splice(1);
  trailIndex = 0;
  currentStateId = scenario.start_state;
  terminal = null;
  perspective = kb.states.get(currentStateId)!.decider;
  lastResult = "";
  currentSegments = initialSegments;
  scene?.setTimeline(initialSegments, false);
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
  const trait = target.closest<HTMLButtonElement>("[data-trait-key]");
  if (trait?.dataset.traitKey !== undefined && trait.dataset.traitValue !== undefined) {
    updateMatchup({
      ...matchup,
      [trait.dataset.traitKey]: trait.dataset.traitValue,
    } as Matchup);
    return;
  }
  const scouting = target.closest<HTMLButtonElement>("[data-scouting]");
  if (scouting?.dataset.scouting === "known" || scouting?.dataset.scouting === "unknown") {
    updateMatchup({ ...matchup, scouted_strong_hand: scouting.dataset.scouting });
    return;
  }
  const hand = target.closest<HTMLButtonElement>("[data-strong-hand]");
  if (hand?.dataset.strongHand === "left" || hand?.dataset.strongHand === "right")
    updateMatchup({ ...matchup, strong_hand: { p1: hand.dataset.strongHand } });
});

const setPanel = (name: "map" | "matchup", open: boolean): void => {
  const panel = name === "map" ? mapPanel : matchupPanel;
  panel.setAttribute("aria-hidden", String(!open));
  const toggle = requireElement<HTMLButtonElement>(`[data-panel-toggle="${name}"]`);
  toggle.setAttribute("aria-expanded", String(open));
};

app.addEventListener("click", (event) => {
  const target = event.target as Element;
  const toggle = target.closest<HTMLButtonElement>("[data-panel-toggle]");
  if (toggle?.dataset.panelToggle === "map" || toggle?.dataset.panelToggle === "matchup") {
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
        timeMs: scene?.getSnapshot().timeMs ?? 0,
        durationMs: scene?.getSnapshot().durationMs ?? 0,
        segments: currentSegments.map((segment) => `${segment.move}.${segment.part}`),
      }),
    ),
};

renderMatchup();
renderState();
app.dataset.animationState = "idle";
app.dataset.ready = "true";
