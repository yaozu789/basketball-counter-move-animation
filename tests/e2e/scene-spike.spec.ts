import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { attackerJabStep } from "../../poses/library.ts";
import { isBallReleased, posePointInWorld, sampleJabToDrive } from "../../poses/timeline.ts";
import type { Vec3Tuple } from "../../poses/types.ts";

const EVIDENCE_DIR = "evidence/spike";
const VIEWPORT = { width: 1280, height: 720 };

test.use({ viewport: VIEWPORT });
test.describe.configure({ mode: "serial" });

const pointDistance = (from: Vec3Tuple, to: Vec3Tuple): number =>
  Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]);

test("keeps the pivot planted until the jab-to-drive dribble is released", () => {
  const plantedAnkle = posePointInWorld(attackerJabStep, attackerJabStep.feet[0]);
  const plantedToe = posePointInWorld(attackerJabStep, attackerJabStep.toes[0]);
  const startingStepFoot = posePointInWorld(attackerJabStep, attackerJabStep.feet[1]);
  let releaseSeen = false;
  let stepFootAdvancedBeforeRelease = false;
  let pivotMovedAfterRelease = false;
  let minimumBallHeightBeforePivotMove = Number.POSITIVE_INFINITY;

  for (let index = 0; index <= 100; index += 1) {
    const pose = sampleJabToDrive(index / 100);
    const pivotAnkle = posePointInWorld(pose, pose.feet[0]);
    const pivotToe = posePointInWorld(pose, pose.toes[0]);
    const pivotMoved =
      pointDistance(pivotAnkle, plantedAnkle) > 0.002 ||
      pointDistance(pivotToe, plantedToe) > 0.002;
    const released = isBallReleased(pose);

    if (!pivotMoved)
      minimumBallHeightBeforePivotMove = Math.min(minimumBallHeightBeforePivotMove, pose.ball[1]);
    if (!released) {
      expect(pointDistance(pivotAnkle, plantedAnkle)).toBeLessThan(0.002);
      expect(pointDistance(pivotToe, plantedToe)).toBeLessThan(0.002);
      if (pointDistance(posePointInWorld(pose, pose.feet[1]), startingStepFoot) > 0.02) {
        stepFootAdvancedBeforeRelease = true;
      }
    } else {
      releaseSeen = true;
      if (pivotMoved) pivotMovedAfterRelease = true;
    }
  }

  expect(releaseSeen).toBe(true);
  expect(stepFootAdvancedBeforeRelease).toBe(true);
  expect(minimumBallHeightBeforePivotMove).toBeLessThanOrEqual(0.2);
  expect(pivotMovedAfterRelease).toBe(true);
});

const watchErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
};

const openScene = async (page: Page): Promise<void> => {
  await page.goto("/");
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
};

test("captures both cameras and every named pose without a blank canvas", async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const errors = watchErrors(page);
  await openScene(page);

  await page.evaluate(() => {
    window.__SCENE_SPIKE__.setCamera("courtside");
    window.__SCENE_SPIKE__.setPose(0);
  });
  await page.screenshot({ path: `${EVIDENCE_DIR}/courtside.png` });

  const pixels = await page.locator("[data-testid='scene-canvas']").evaluate((canvas) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Scene canvas is missing");
    const probe = document.createElement("canvas");
    probe.width = 64;
    probe.height = 36;
    const context = probe.getContext("2d", { willReadFrequently: true });
    if (context === null) throw new Error("Pixel probe is unavailable");
    context.drawImage(canvas, 0, 0, probe.width, probe.height);
    const data = context.getImageData(0, 0, probe.width, probe.height).data;
    let litPixels = 0;
    let darkest = 255;
    let brightest = 0;
    for (let index = 0; index < data.length; index += 4) {
      const luminance = (data[index] ?? 0) + (data[index + 1] ?? 0) + (data[index + 2] ?? 0);
      const channelAverage = luminance / 3;
      if (luminance > 60) litPixels += 1;
      darkest = Math.min(darkest, channelAverage);
      brightest = Math.max(brightest, channelAverage);
    }
    return { litPixels, contrast: brightest - darkest };
  });
  expect(pixels.litPixels).toBeGreaterThan(250);
  expect(pixels.contrast).toBeGreaterThan(50);

  await page.evaluate(() => window.__SCENE_SPIKE__.setCamera("topdown"));
  await page.screenshot({ path: `${EVIDENCE_DIR}/topdown.png` });

  const poses = [
    { file: "attacker-triple-threat.png", index: 0, player: 0 },
    { file: "attacker-jab-step.png", index: 1, player: 0 },
    { file: "attacker-first-step-drive.png", index: 2, player: 0 },
    { file: "defender-crowd-stance.png", index: 0, player: 1 },
    { file: "defender-lateral-slide.png", index: 1, player: 1 },
    { file: "defender-hand-up-contest.png", index: 2, player: 1 },
  ] as const;
  await page.evaluate(() => {
    for (const selector of [".brand", ".camera-switch", ".scene-note", ".playback"]) {
      const element = document.querySelector<HTMLElement>(selector);
      if (element !== null) element.style.display = "none";
    }
  });
  for (const pose of poses) {
    await page.evaluate(({ index, player }) => {
      window.__SCENE_SPIKE__.setPose(index);
      window.__SCENE_SPIKE__.setStanceView(player);
    }, pose);
    await page.screenshot({ path: `${EVIDENCE_DIR}/${pose.file}` });
  }
  for (const pose of poses) {
    await page.evaluate(({ index, player }) => {
      window.__SCENE_SPIKE__.setPose(index);
      window.__SCENE_SPIKE__.setSideView(player);
    }, pose);
    await page.screenshot({ path: `${EVIDENCE_DIR}/side-${pose.file}` });
  }

  expect(errors).toEqual([]);
});

test("records one complete courtside loop", async ({ browser }) => {
  test.setTimeout(120_000);
  mkdirSync(`${EVIDENCE_DIR}/.video`, { recursive: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: `${EVIDENCE_DIR}/.video`, size: VIEWPORT },
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await openScene(page);
  await page.evaluate(() => {
    window.__SCENE_SPIKE__.setCamera("courtside");
    window.__SCENE_SPIKE__.setPose(0);
    window.__SCENE_SPIKE__.resume();
  });
  const video = page.video();
  await page.waitForTimeout(10_200);
  const metrics = await page.evaluate(() => window.__SCENE_SPIKE__.getMetrics());
  expect(metrics.averageFrameMs).toBeGreaterThan(0);
  expect(errors).toEqual([]);

  await page.close();
  if (video === null) throw new Error("Video recording did not start");
  await video.saveAs(`${EVIDENCE_DIR}/loop.webm`);
  await context.close();
  console.log(`[scene-spike] average frame ${metrics.averageFrameMs.toFixed(2)} ms`);
});
