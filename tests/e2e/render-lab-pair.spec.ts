import { expect, test, type Page } from "@playwright/test";

const openPair = async (page: Page): Promise<void> => {
  await page.goto("/?lab=clip");
  await page.locator("#app[data-ready='true']").waitFor();
  await page.locator("[data-mode='pair']").click();
};

const seek = (page: Page, ms: number) => page.evaluate((t) => window.__RENDER_LAB__.seek(t), ms);

test("pair shares the scene clock, displays unknowns and seeks supplied markers", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openPair(page);
  const controls = page.locator("[data-pair-controls]");
  await expect(controls).toHaveAttribute("data-actor-ids", "pair-a,pair-b");
  await expect(page.locator("[data-playback-provenance]")).toContainText("Synthetic diagnostic");
  await seek(page, 375);
  await expect(controls).toHaveAttribute("data-time-seconds", "0.375");
  await expect(controls).toHaveAttribute("data-interpolated", "true");
  const first = await page.evaluate(() => window.__RENDER_LAB__.frameHash());
  await seek(page, 750);
  await page.locator("[data-pair-controls] summary").click();
  await expect(page.locator("[data-pair-status]")).toContainText("Ball owner: unknown");
  await expect(page.locator("[data-pair-status]")).toContainText("heading unknown");
  await expect(page.locator("[data-pair-status]")).toContainText("R unknown (unknown)");
  await expect(controls).toHaveAttribute("data-interpolated", "false");
  await seek(page, 375);
  expect(await page.evaluate(() => window.__RENDER_LAB__.frameHash())).toBe(first);
  await page.locator("[data-pair-marker]").selectOption("a-release");
  await expect(controls).toHaveAttribute("data-time-seconds", "1");
  await expect(page.locator("[data-pair-status]")).toContainText("Ball owner: none (annotated)");
  await seek(page, -10);
  await expect(controls).toHaveAttribute("data-time-seconds", "0");
  const ball = JSON.parse((await controls.getAttribute("data-ball-world"))!) as number[];
  expect(ball[2]).toBeCloseTo(6.35 - 5.72, 10);
  const pelvis = JSON.parse((await controls.getAttribute("data-pelvis-world"))!) as Record<
    string,
    number[]
  >;
  expect(pelvis["pair-a"]![2]).toBeCloseTo(6.75 - 5.72, 10);
  expect(pelvis["pair-b"]![2]).toBeCloseTo(5.1 - 5.72, 10);
  expect(errors).toEqual([]);
});

test("switches clip, pair and legacy without stale actors or camera/transport changes", async ({
  page,
}) => {
  // Three full page loads (clip, legacy, clip); budget scales with parallel WebGL load.
  test.slow();
  await openPair(page);
  const controls = page.locator("[data-pair-controls]");
  for (const mode of ["front", "side", "courtside", "topdown"] as const) {
    await page.evaluate((camera) => window.__RENDER_LAB__.setCamera(camera), mode);
    await expect(page.locator("[data-camera].is-active")).toHaveCount(1);
    await expect(page.locator(`[data-camera='${mode}']`)).toHaveAttribute("aria-pressed", "true");
  }
  await page.locator("[data-speed='0.25']").click();
  await page.locator("[data-play]").click();
  await expect
    .poll(async () => (await page.evaluate(() => window.__RENDER_LAB__.getMetrics())).timeMs)
    .toBeGreaterThan(0);
  await page.locator("[data-pause]").click();
  await seek(page, 500);
  await expect(controls).toHaveAttribute("data-time-seconds", "0.5");
  await page.locator("[data-mode='clip']").click();
  await expect(controls).toBeHidden();
  await expect(controls).toHaveAttribute("data-actor-ids", "subject");
  expect((await page.evaluate(() => window.__RENDER_LAB__.getClipMetrics())).frameCount).toBe(31);
  await page.locator("[data-mode='pair']").click();
  await expect(controls).toHaveAttribute("data-actor-ids", "pair-a,pair-b");
  await expect(page.locator("[data-camera='topdown']")).toHaveClass("is-active");
  await page.locator("[data-mode='legacy']").click();
  await expect(page).toHaveURL(/\/render-lab/);
  await page.locator("#app[data-ready='true']").waitFor();
  expect((await page.evaluate(() => window.__RENDER_LAB__.getClipMetrics())).durationSeconds).toBe(
    0,
  );
  await page.locator("[data-open-clip]").click();
  await expect(page).toHaveURL(/lab=clip/);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.locator("[data-mode='pair']").click();
  await expect(page.locator("[data-pair-controls]")).toHaveAttribute(
    "data-actor-ids",
    "pair-a,pair-b",
  );
  await expect(page.locator("[data-testid='scene-canvas']")).toHaveCount(1);
});

test("clip exact interior sample uses its own index", async ({ page }) => {
  await page.goto("/?lab=clip");
  await page.locator("#app[data-ready='true']").waitFor();
  await seek(page, 500);
  const metrics = await page.evaluate(() => window.__RENDER_LAB__.getClipMetrics());
  expect(metrics.sampleIndex).toBe(15);
  expect(metrics.interpolated).toBe(false);
});
