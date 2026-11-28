import { poseBeats } from "../poses/library.ts";
import { SceneSpike, type CameraMode } from "../render/scene.ts";

interface SceneSpikeApi {
  setCamera(mode: CameraMode): void;
  setPose(index: number): void;
  setStanceView(player: 0 | 1): void;
  setSideView(player: 0 | 1): void;
  resume(): void;
  getMetrics(): { readonly averageFrameMs: number };
}

declare global {
  interface Window {
    __SCENE_SPIKE__: SceneSpikeApi;
  }
}

const app = document.getElementById("app");
if (app === null) throw new Error("Missing app mount");

app.innerHTML = `
  <main class="experience">
    <div class="viewport" data-testid="scene-host"></div>

    <header class="brand">
      <p class="brand__overline">Counter Engine v0 / Scene study</p>
      <h1>After Hours<br /><span>Half Court</span></h1>
    </header>

    <div class="camera-switch" role="group" aria-label="Camera">
      <span>View</span>
      <button class="is-active" type="button" data-camera="courtside">Courtside</button>
      <button type="button" data-camera="topdown">Top down</button>
    </div>

    <aside class="scene-note">
      <span class="scene-note__index">01</span>
      <p>Top of key<br />Night run</p>
    </aside>

    <section class="playback" aria-label="Pose loop">
      <div class="pose-readout">
        <div class="pose-readout__role pose-readout__role--orange">
          <span>Ball handler</span>
          <strong data-pose-a>Triple threat</strong>
        </div>
        <div class="pose-readout__beat">
          <span data-beat-number>01 / 03</span>
          <strong data-beat-label>Read</strong>
        </div>
        <div class="pose-readout__role pose-readout__role--blue">
          <span>On-ball</span>
          <strong data-pose-b>Crowd stance · shade</strong>
        </div>
      </div>

      <div class="timeline">
        <div class="timeline__track"><i data-progress></i></div>
        <nav class="timeline__beats" aria-label="Pose beats">
          ${poseBeats
            .map(
              (beat, index) => `
                <button type="button" data-pose-index="${index}">
                  <span>0${index + 1}</span>${beat.label}
                </button>
              `,
            )
            .join("")}
        </nav>
      </div>

      <div class="playback__meta">
        <button class="playback__play" type="button" data-resume>
          <i></i><span>Play loop</span>
        </button>
        <p>10.0 sec loop · paired movement</p>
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
const poseA = requireElement<HTMLElement>("[data-pose-a]");
const poseB = requireElement<HTMLElement>("[data-pose-b]");
const beatNumber = requireElement<HTMLElement>("[data-beat-number]");
const beatLabel = requireElement<HTMLElement>("[data-beat-label]");
const progress = requireElement<HTMLElement>("[data-progress]");
const frameTime = requireElement<HTMLElement>("[data-frame-time]");
const poseButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-pose-index]")];
const cameraButtons = [...app.querySelectorAll<HTMLButtonElement>("[data-camera]")];

const scene = new SceneSpike(host, (snapshot) => {
  poseA.textContent = snapshot.poseLabels[0];
  poseB.textContent = snapshot.poseLabels[1];
  beatNumber.textContent = `0${snapshot.beatIndex + 1} / 03`;
  beatLabel.textContent = snapshot.beatLabel;
  progress.style.transform = `scaleX(${snapshot.progress})`;
  frameTime.textContent =
    snapshot.averageFrameMs > 0 ? `Frame ${snapshot.averageFrameMs.toFixed(1)} ms` : "Frame — ms";
  poseButtons.forEach((button, index) => {
    button.classList.toggle("is-active", index === snapshot.beatIndex);
  });
});

const chooseCamera = (mode: CameraMode): void => {
  scene.setCamera(mode);
  cameraButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.camera === mode);
  });
};

cameraButtons.forEach((button) => {
  button.addEventListener("click", () => chooseCamera(button.dataset.camera as CameraMode));
});
poseButtons.forEach((button, index) => {
  button.addEventListener("click", () => scene.setPose(index));
});
requireElement<HTMLButtonElement>("[data-resume]").addEventListener("click", () => scene.resume());

window.__SCENE_SPIKE__ = {
  setCamera: chooseCamera,
  setPose: (index) => scene.setPose(index),
  setStanceView: (player) => scene.setStanceView(player),
  setSideView: (player) => scene.setSideView(player),
  resume: () => scene.resume(),
  getMetrics: () => ({ averageFrameMs: scene.getSnapshot().averageFrameMs }),
};

app.dataset.ready = "true";
