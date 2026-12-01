import syntheticClip from "../tests/fixtures/vnext/clip-synthetic-held-stance.json" with { type: "json" };
import { MotionClip } from "../schema/vnext/contract.ts";
import { ClipPlaybackProvider } from "../render/provider-clip.ts";
import type { PlaybackSpeed } from "../render/clock.ts";
import { RendererScene, type CameraMode } from "../render/scene.ts";
import type { MotionClipData, ProviderFrame } from "../render/provider-types.ts";
import type { Segment } from "../engine/timeline.ts";
import type { RenderFrame } from "../render/frame.ts";
import { installPairPreview } from "./render-lab-pair.ts";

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

const placeholderSegment = {
  t0: 0,
  t1: 1000,
  move: "clip-lab-placeholder",
  side: "p1",
  part: "attempt",
  tracks: {
    subject: [
      { t: 0, pose: "any_idle", ease: "hold" },
      { t: 1000, pose: "any_idle", ease: "hold" },
    ],
  },
  ballTrack: [{ t: 0, at: "held_both" }],
  anchors: {
    start: { subject: { role: "ball_handler", spot: "top", facing: "rim" } },
    end: { subject: { role: "ball_handler", spot: "top", facing: "rim" } },
  },
  ball: {
    start: { holder: "subject", status: "triple_threat", hand: "both", position: "high" },
    end: { holder: "subject", status: "triple_threat", hand: "both", position: "high" },
  },
} as unknown as Segment;

const hashText = (text: string): string => {
  let hash = 5381;
  for (const character of text) hash = (hash * 33) ^ character.codePointAt(0)!;
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const parseClip = (json: unknown): { clip: MotionClipData; error: string | null } => {
  const parsed = MotionClip.safeParse(json);
  if (!parsed.success)
    return { clip: syntheticClip as unknown as MotionClipData, error: parsed.error.message };
  return { clip: parsed.data as unknown as MotionClipData, error: null };
};

let clipProvider: ClipPlaybackProvider | null = null;
let latestRenderFrame: RenderFrame | null = null;
let latestProviderFrame: ProviderFrame | null = null;
let diagnosticsEnabled = false;
const pairPreviewRef: { current: ReturnType<typeof installPairPreview> | undefined } = {
  current: undefined,
};
let restoreCurrentClip: () => void;

const app = document.getElementById("app");
if (app === null) throw new Error("Missing app mount");

app.innerHTML = `
  <main class="experience">
    <div class="viewport" data-testid="scene-host"></div>

    <header class="brand">
      <p class="brand__overline">vNext render lab</p>
      <h1><b data-playback-title style="font-weight: inherit">Clip playback</b><br /><span data-clip-id>—</span></h1>
    </header>

    <div class="camera-switch" role="group" aria-label="Camera">
      <span>View</span>
      <button class="is-active" type="button" data-camera="courtside" aria-pressed="true">Courtside</button>
      <button type="button" data-camera="topdown" aria-pressed="false">Top down</button>
      <button type="button" data-camera="front" aria-pressed="false">Front</button>
      <button type="button" data-camera="side" aria-pressed="false">Side</button>
    </div>

    <aside class="reads clip-reads" data-testid="state-caption">
      <p class="reads__overline" data-playback-provenance>Ingestion fixture / read-only provider</p>
      <p class="reads__role" data-clip-label>Loading clip</p>
      <p class="reads__line" data-ingestion-status>synthetic</p>
      <p class="reads__line" data-display-placement>display placement: start pelvis -&gt; top spot</p>
      <p class="reads__line" data-foot-status>feet —</p>
    </aside>

    <section class="playback" aria-label="Timeline playback">
      <div class="pose-readout">
        <div class="pose-readout__role pose-readout__role--orange">
          <span data-playback-mode-label>Clip</span>
          <strong data-clip-kind>synthetic</strong>
        </div>
        <div class="pose-readout__beat">
          <span data-time>0.00 / 0.00</span>
          <strong data-sample-readout>t 0 · frame 0</strong>
        </div>
        <div class="pose-readout__role pose-readout__role--blue">
          <span>Fixture</span>
          <strong data-fixture-status>valid</strong>
        </div>
      </div>

      <div class="timeline">
        <label class="clip-load">
          <span>Motion clip JSON</span>
          <input type="file" accept="application/json,.json" data-clip-file hidden />
          <button type="button" data-clip-pick>Load file</button>
        </label>
        <div class="mode-toggle" role="group" aria-label="Lab mode">
          <button type="button" data-mode="clip" class="is-active" aria-pressed="true">Clip</button>
          <button type="button" data-mode="pair" aria-pressed="false">Pair</button>
          <button type="button" data-mode="legacy">Legacy</button>
          <button type="button" data-open-explorer>Explorer</button>
        </div>
        <div class="pair-controls" data-pair-controls hidden>
          <div class="pair-options">
            <label>Scrub <input type="range" min="0" max="1000" step="1" value="0" data-pair-scrub /></label>
            <select aria-label="Annotated event markers" data-pair-marker></select>
            <details><summary>Pair sample details</summary><output data-pair-status></output></details>
          </div>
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
        <button type="button" data-diagnostics>Diagnostics</button>
        <p data-frame-time hidden></p>
      </div>
    </section>

    <aside class="clip-diagnostics" data-testid="clip-diagnostics" hidden>
      <p data-diag-status>off</p>
      <p data-diag-ball>ball —</p>
      <p data-diag-root>root —</p>
      <p data-diag-feet>contacts —</p>
    </aside>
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
const frameTime = requireElement<HTMLElement>("[data-frame-time]");
const clipId = requireElement<HTMLElement>("[data-clip-id]");
const clipLabel = requireElement<HTMLElement>("[data-clip-label]");
const clipKind = requireElement<HTMLElement>("[data-clip-kind]");
const fixtureStatus = requireElement<HTMLElement>("[data-fixture-status]");
const ingestionStatus = requireElement<HTMLElement>("[data-ingestion-status]");
const footStatus = requireElement<HTMLElement>("[data-foot-status]");
const sampleReadout = requireElement<HTMLElement>("[data-sample-readout]");
const diagnosticsPanel = requireElement<HTMLElement>("[data-testid='clip-diagnostics']");
const diagStatus = requireElement<HTMLElement>("[data-diag-status]");
const diagBall = requireElement<HTMLElement>("[data-diag-ball]");
const diagRoot = requireElement<HTMLElement>("[data-diag-root]");
const diagFeet = requireElement<HTMLElement>("[data-diag-feet]");
const cameraButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-camera]")];
const speedButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-speed]")];
const clipFile = requireElement<HTMLInputElement>("[data-clip-file]");

const refreshDiagnostics = (): void => {
  if (!diagnosticsEnabled || latestProviderFrame === null) {
    diagnosticsPanel.hidden = true;
    return;
  }
  diagnosticsPanel.hidden = false;
  if (pairPreviewRef.current?.active()) {
    pairPreviewRef.current.refresh(latestProviderFrame);
    return;
  }
  const actor = Object.values(latestProviderFrame.players)[0];
  diagStatus.textContent = clipProvider?.status ?? "unknown";
  diagBall.textContent =
    latestProviderFrame.ball.position === null
      ? "ball null"
      : `ball ${latestProviderFrame.ball.position.map((value) => value.toFixed(3)).join(",")}`;
  diagRoot.textContent = actor
    ? `root ${actor.groundAnchor.map((value) => value.toFixed(3)).join(",")}`
    : "root —";
  diagFeet.textContent = actor
    ? `L ${actor.feet.left.state} · R ${actor.feet.right.state}`
    : "contacts —";
};

const applyClip = (clip: MotionClipData, error: string | null): void => {
  pairPreviewRef.current?.deactivate();
  restoreCurrentClip = () => applyClip(clip, error);
  clipProvider = new ClipPlaybackProvider(clip);
  scene.setProvider(clipProvider, false);
  clipId.textContent = clip.id;
  clipLabel.textContent = clip.label;
  clipKind.textContent = clip.kind;
  fixtureStatus.textContent = error === null ? "valid" : "invalid";
  ingestionStatus.textContent = clipProvider.status;
  const actor = Object.values(clipProvider.sample(0).players)[0];
  if (actor !== undefined)
    footStatus.textContent = `left ${actor.feet.left.state} · right ${actor.feet.right.state}`;
  scene.seek(0);
  refreshDiagnostics();
};

const sceneHolder: { current?: RendererScene } = {};
const scene = new RendererScene(host, [placeholderSegment], (snapshot, value) => {
  latestRenderFrame = value;
  latestProviderFrame = sceneHolder.current?.getProviderFrame() ?? null;
  const ratio = snapshot.durationMs === 0 ? 0 : snapshot.timeMs / snapshot.durationMs;
  time.textContent = `${(snapshot.timeMs / 1000).toFixed(2)} / ${(snapshot.durationMs / 1000).toFixed(2)}`;
  progress.style.transform = `scaleX(${ratio})`;
  if (snapshot.averageFrameMs > 0) {
    frameTime.hidden = false;
    frameTime.textContent = `Frame ${snapshot.averageFrameMs.toFixed(1)} ms · p95 ${snapshot.p95FrameMs.toFixed(1)}`;
  } else {
    frameTime.hidden = true;
    frameTime.textContent = "";
  }
  if (clipProvider !== null && latestProviderFrame !== null) {
    sampleReadout.textContent = `t ${latestProviderFrame.t.toFixed(3)} · frame ${latestProviderFrame.sampleIndex}${latestProviderFrame.interpolated ? " · interpolated" : ""}`;
    const actor = Object.values(latestProviderFrame.players)[0];
    if (actor !== undefined)
      footStatus.textContent = `left ${actor.feet.left.state} · right ${actor.feet.right.state}`;
  }
  app.classList.toggle("is-complete", snapshot.complete);
  if (latestProviderFrame !== null) pairPreviewRef.current?.refresh(latestProviderFrame);
  refreshDiagnostics();
});
sceneHolder.current = scene;

applyClip(syntheticClip as unknown as MotionClipData, null);
pairPreviewRef.current = installPairPreview(app, scene, () => restoreCurrentClip());

const chooseCamera = (mode: CameraMode): void => {
  scene.setCamera(mode);
  cameraButtons.forEach((button) => {
    const active = button.dataset.camera === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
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
requireElement<HTMLButtonElement>("[data-play]").addEventListener("click", () => scene.play());
requireElement<HTMLButtonElement>("[data-pause]").addEventListener("click", () => scene.pause());
requireElement<HTMLButtonElement>("[data-clip-pick]").addEventListener("click", () =>
  clipFile.click(),
);
requireElement<HTMLButtonElement>("[data-diagnostics]").addEventListener("click", () => {
  diagnosticsEnabled = !diagnosticsEnabled;
  refreshDiagnostics();
});
requireElement<HTMLButtonElement>("[data-open-explorer]").addEventListener("click", () => {
  window.location.href = "/";
});
requireElement<HTMLButtonElement>("[data-mode='legacy']").addEventListener("click", () => {
  const url = new URL(window.location.href);
  url.pathname = "/render-lab";
  url.searchParams.delete("lab");
  window.location.href = url.toString();
});
clipFile.addEventListener("change", async () => {
  const file = clipFile.files?.[0];
  if (file === undefined) return;
  const text = await file.text();
  const json: unknown = JSON.parse(text);
  const parsed = parseClip(json);
  applyClip(parsed.clip, parsed.error);
});

window.__RENDER_LAB__ = {
  setCamera: chooseCamera,
  setSpeed: (speed) => scene.setSpeed(speed),
  loadTransition: () => {
    throw new Error(
      "Clip lab does not load legacy transitions; use ?lab=legacy or remove ?lab=clip",
    );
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
  getSelection: () => ({
    state: pairPreviewRef.current?.active() ? "pair-lab" : "clip-lab",
    move: pairPreviewRef.current?.selectionId() ?? clipProvider?.id ?? null,
    outcome: null,
  }),
  loadClip: (json) => {
    const parsed = parseClip(json);
    applyClip(parsed.clip, parsed.error);
    return parsed.error;
  },
  getClipMetrics: () => {
    const provider = clipProvider;
    const frame = latestProviderFrame;
    if (pairPreviewRef.current?.active() || provider === null || frame === null)
      return { durationSeconds: 0, frameCount: 0, t: 0, sampleIndex: 0, interpolated: false };
    return {
      durationSeconds: provider.durationSeconds,
      frameCount: provider.frameCount,
      t: frame.t,
      sampleIndex: frame.sampleIndex,
      interpolated: frame.interpolated,
    };
  },
  frameHash: () =>
    hashText(
      JSON.stringify({
        players: latestRenderFrame?.players ?? null,
        ball: latestRenderFrame?.ball ?? null,
        provider: latestProviderFrame,
      }),
    ),
  setDiagnostics: (enabled) => {
    diagnosticsEnabled = enabled;
    refreshDiagnostics();
  },
};

app.dataset.ready = "true";
