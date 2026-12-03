import kbData from "../generated/kb.json" with { type: "json" };
import { fromData } from "../engine/from-data.ts";
import { offered } from "../engine/rules.ts";
import { step } from "../engine/step.ts";
import type { Segment } from "../engine/timeline.ts";
import type { Matchup, State } from "../schema/index.ts";
import type { PlaybackSpeed } from "../render/clock.ts";
import { RendererScene, type CameraMode } from "../render/scene.ts";

interface RenderLabApi {
  setCamera(mode: CameraMode): void;
  setSpeed(speed: PlaybackSpeed): void;
  loadTransition(state: string, move: string, outcome: string): void;
  seek(timeMs: number): void;
  play(): void;
  pause(): void;
  getMetrics(): {
    readonly timeMs: number;
    readonly durationMs: number;
    readonly averageFrameMs: number;
    readonly p95FrameMs: number;
    readonly drawCalls: number;
  };
  getSelection(): {
    readonly state: string;
    readonly move: string | null;
    readonly outcome: string | null;
  };
  loadClip(json: unknown): string | null;
  getClipMetrics(): {
    readonly durationSeconds: number;
    readonly frameCount: number;
    readonly t: number;
    readonly sampleIndex: number;
    readonly interpolated: boolean;
  };
  frameHash(): string;
  setDiagnostics(enabled: boolean): void;
}

declare global {
  interface Window {
    __RENDER_LAB__: RenderLabApi;
  }
}

const kb = fromData(kbData);
const params = new URLSearchParams(window.location.search);
const stateId = params.get("state") ?? [...kb.scenarios.values()][0]!.start_state;
const moveId = params.get("move");
const outcomeKey = params.get("outcome");
const pathSpec = params.get("path");
const state = kb.states.get(stateId);
if (state === undefined) throw new Error(`Unknown render-lab state: ${stateId}`);

const edges = ["attacker_edge", "even", "defender_edge"] as const;
const matchup = (strongHand: Matchup["strong_hand_handle"] = "even"): Matchup => ({
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: strongHand,
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: { p1: "right" },
});

const findMatchup = (targetState: string, targetMove: string): Matchup => {
  const neutral = matchup();
  if (offered(kb, targetState, neutral).some((move) => move.id === targetMove)) return neutral;
  for (const quickness of edges)
    for (const size_length of edges)
      for (const strength of edges)
        for (const strong_hand_handle of edges)
          for (const weak_hand_handle of edges)
            for (const shooting_threat of ["none", "streaky", "reliable"] as const)
              for (const scouted_strong_hand of ["known", "unknown"] as const) {
                const candidate: Matchup = {
                  quickness,
                  size_length,
                  strength,
                  strong_hand_handle,
                  weak_hand_handle,
                  shooting_threat,
                  scouted_strong_hand,
                  strong_hand: { p1: "right" },
                };
                if (offered(kb, targetState, candidate).some((move) => move.id === targetMove))
                  return candidate;
              }
  throw new Error(`Move ${targetMove} is not reachable at ${targetState}`);
};

const ballAtRest = (value: State["ball"]): string => {
  if (value.status === "live_dribble")
    return value.hand === "weak" ? "dribble_weak" : "dribble_strong";
  if (value.status === "gathering") return "gather";
  if (value.hand === "both") return "held_both";
  return value.hand === "weak" ? "held_weak" : "held_strong";
};

const poseAtRest = (player: State["players"][string]): string => {
  if (player.role === "ball_handler") {
    if (state.ball.status === "live_dribble") return "bh_dribble_drive";
    if (state.ball.status === "gathering") return "bh_gather";
    return "bh_triple_threat";
  }
  if (player.role === "on_ball_defender") {
    if (player.hands === "reaching") return "df_reach";
    if (player.distance === "sag") return "df_stance_sag";
    return "df_stance_crowd_shade";
  }
  return "any_idle";
};

const restSegment = (): Segment =>
  ({
    t0: 0,
    t1: 1000,
    move: "render-lab-rest",
    side: state.decider,
    part: "attempt",
    tracks: Object.fromEntries(
      Object.entries(state.players).map(([id, player]) => [
        id,
        [
          { t: 0, pose: poseAtRest(player), ease: "hold" },
          { t: 1000, pose: poseAtRest(player), ease: "hold" },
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

let segments: readonly Segment[] = [restSegment()];
let moveLabel = "State at rest";
let outcomeLabel = "Reads held";
if (pathSpec !== null) {
  const path = pathSpec.split(",").map((edge) => {
    const separator = edge.indexOf(".");
    if (separator < 1) throw new Error(`Invalid possession edge: ${edge}`);
    return { move: edge.slice(0, separator), outcome: edge.slice(separator + 1) };
  });
  const possessionMatchup: Matchup = {
    ...matchup(),
    quickness: "attacker_edge",
  };
  let currentState = stateId;
  let offset = 0;
  const possession: Segment[] = [];
  for (const edge of path) {
    const result = step(kb, currentState, edge.move, possessionMatchup, {
      forcedOutcome: edge.outcome,
    });
    for (const original of result.segments) {
      const shifted = structuredClone(original) as unknown as {
        t0: number;
        t1: number;
        tracks: Record<string, { t: number }[]>;
        ballTrack: { t: number }[];
      };
      shifted.t0 += offset;
      shifted.t1 += offset;
      for (const keys of Object.values(shifted.tracks)) for (const key of keys) key.t += offset;
      for (const key of shifted.ballTrack) key.t += offset;
      possession.push(shifted as unknown as Segment);
    }
    offset = possession.at(-1)!.t1;
    if ("state" in result.next) currentState = result.next.state;
    else if ("reset" in result.next) currentState = result.next.reset;
  }
  segments = possession;
  moveLabel = "Full branch A possession";
  outcomeLabel = `${path.length} forced transitions`;
} else if (moveId !== null || outcomeKey !== null) {
  if (moveId === null || outcomeKey === null)
    throw new Error("Render-lab move and outcome query parameters must be used together");
  const selectedMatchup = findMatchup(stateId, moveId);
  const result = step(kb, stateId, moveId, selectedMatchup, { forcedOutcome: outcomeKey });
  segments = result.segments;
  moveLabel = kb.moves.get(moveId)!.name;
  outcomeLabel = result.outcome.label;
}

const readLines = Object.entries(state.players).flatMap(([id, player]) => [
  `${id} · ${player.role.replaceAll("_", " ")}`,
  Object.entries(player)
    .filter(([key]) => key !== "role")
    .map(([key, value]) => `${key.replaceAll("_", " ")} ${value}`)
    .join(" · "),
]);
readLines.push(
  `ball · ${state.ball.status.replaceAll("_", " ")} · ${state.ball.hand} hand · ${state.ball.position}`,
);

const app = document.getElementById("app");
if (app === null) throw new Error("Missing app mount");

app.innerHTML = `
  <main class="experience">
    <div class="viewport" data-testid="scene-host"></div>

    <header class="brand">
      <p class="brand__overline">Counter Engine v0 / Render lab</p>
      <h1>${state.label}<br /><span>${state.id}</span></h1>
    </header>

    <div class="camera-switch" role="group" aria-label="Camera">
      <span>View</span>
      <button class="is-active" type="button" data-camera="courtside">Courtside</button>
      <button type="button" data-camera="topdown">Top down</button>
    </div>

    <aside class="reads" data-testid="state-caption">
      <p class="reads__overline">Live reads / ${state.decider.replaceAll("_", " ")} decides</p>
      ${readLines
        .map(
          (line, index) =>
            `<p class="${index % 2 === 0 ? "reads__role" : "reads__line"}">${line}</p>`,
        )
        .join("")}
    </aside>

    <section class="playback" aria-label="Timeline playback">
      <div class="pose-readout">
        <div class="pose-readout__role pose-readout__role--orange">
          <span>Move</span>
          <strong>${moveLabel}</strong>
        </div>
        <div class="pose-readout__beat">
          <span data-time>0.00 / 0.00</span>
          <strong data-ball-mode>Held</strong>
        </div>
        <div class="pose-readout__role pose-readout__role--blue">
          <span>Forced outcome</span>
          <strong>${outcomeLabel}</strong>
        </div>
      </div>

      <div class="timeline">
        <div class="mode-toggle" role="group" aria-label="Lab mode">
          <button type="button" data-open-clip>Clip / pair lab</button>
          <button type="button" data-open-explorer>Explorer</button>
        </div>
        <div class="timeline__track"><i data-progress></i></div>
      </div>

      <div class="playback__meta">
        <button class="playback__play" type="button" data-play>
          <i></i><span>Play</span>
        </button>
        <button class="playback__pause" type="button" data-pause>Pause</button>
        <div class="speed" role="group" aria-label="Playback speed">
          ${[1, 0.5, 0.25]
            .map(
              (speed) =>
                `<button type="button" data-speed="${speed}" class="${speed === 1 ? "is-active" : ""}">${speed}×</button>`,
            )
            .join("")}
        </div>
        <p data-frame-time>Frame — ms</p>
      </div>
    </section>
  </main>
`;

const requireElement = <ElementType extends Element>(selector: string): ElementType => {
  const element = app.querySelector<ElementType>(selector);
  if (element === null) throw new Error(`Missing UI element: ${selector}`);
  return element;
};

const host = requireElement<HTMLElement>("[data-testid='scene-host']");
const progress = requireElement<HTMLElement>("[data-progress]");
const time = requireElement<HTMLElement>("[data-time]");
const ballMode = requireElement<HTMLElement>("[data-ball-mode]");
const frameTime = requireElement<HTMLElement>("[data-frame-time]");
const cameraButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-camera]")];
const speedButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-speed]")];

const scene = new RendererScene(host, segments, (snapshot, value) => {
  const ratio = snapshot.durationMs === 0 ? 0 : snapshot.timeMs / snapshot.durationMs;
  time.textContent = `${(snapshot.timeMs / 1000).toFixed(2)} / ${(snapshot.durationMs / 1000).toFixed(2)}`;
  ballMode.textContent = value.ball.at.replaceAll("_", " ");
  progress.style.transform = `scaleX(${ratio})`;
  frameTime.textContent =
    snapshot.averageFrameMs > 0
      ? `Frame ${snapshot.averageFrameMs.toFixed(1)} ms · p95 ${snapshot.p95FrameMs.toFixed(1)}`
      : "Frame — ms";
  app.classList.toggle("is-complete", snapshot.complete);
});
let currentSelection = {
  state: stateId,
  move: pathSpec ?? moveId,
  outcome: pathSpec === null ? outcomeKey : "possession",
};

const chooseCamera = (mode: CameraMode): void => {
  scene.setCamera(mode);
  cameraButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.camera === mode);
  });
};

cameraButtons.forEach((button) => {
  button.addEventListener("click", () => chooseCamera(button.dataset.camera as CameraMode));
});
speedButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const speed = Number(button.dataset.speed) as PlaybackSpeed;
    scene.setSpeed(speed);
    speedButtons.forEach((candidate) =>
      candidate.classList.toggle("is-active", candidate === button),
    );
  });
});
requireElement<HTMLButtonElement>("[data-open-explorer]").addEventListener("click", () => {
  window.location.href = "/";
});
requireElement<HTMLButtonElement>("[data-open-clip]").addEventListener("click", () => {
  window.location.href = "/?lab=clip";
});
requireElement<HTMLButtonElement>("[data-play]").addEventListener("click", () => scene.play());
requireElement<HTMLButtonElement>("[data-pause]").addEventListener("click", () => scene.pause());

window.__RENDER_LAB__ = {
  setCamera: chooseCamera,
  setSpeed: (speed) => scene.setSpeed(speed),
  loadTransition: (nextState, nextMove, nextOutcome) => {
    const selectedMatchup = findMatchup(nextState, nextMove);
    const result = step(kb, nextState, nextMove, selectedMatchup, {
      forcedOutcome: nextOutcome,
    });
    currentSelection = { state: nextState, move: nextMove, outcome: nextOutcome };
    scene.setTimeline(result.segments, false);
  },
  seek: (timeMs) => scene.seek(timeMs),
  play: () => scene.play(),
  pause: () => scene.pause(),
  getMetrics: () => ({
    timeMs: scene.getSnapshot().timeMs,
    durationMs: scene.getSnapshot().durationMs,
    averageFrameMs: scene.getSnapshot().averageFrameMs,
    p95FrameMs: scene.getSnapshot().p95FrameMs,
    drawCalls: scene.getSnapshot().drawCalls,
  }),
  getSelection: () => currentSelection,
  loadClip: () => "legacy lab does not load clips; open ?lab=clip",
  getClipMetrics: () => ({
    durationSeconds: 0,
    frameCount: 0,
    t: 0,
    sampleIndex: 0,
    interpolated: false,
  }),
  frameHash: () => "legacy",
  setDiagnostics: () => undefined,
};

const requestedSpeed = Number(params.get("speed") ?? "1");
if (requestedSpeed === 1 || requestedSpeed === 0.5 || requestedSpeed === 0.25)
  scene.setSpeed(requestedSpeed);
if (moveId !== null || pathSpec !== null) scene.play();
app.dataset.ready = "true";
