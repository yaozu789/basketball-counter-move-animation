import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { load } from "../../engine/load.ts";

const EVIDENCE_DIR = "evidence/vnext/w6";
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;

const legacyState = [...load().scenarios.values()][0]!.start_state;

const watchErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
};

const openClipLab = async (page: Page): Promise<void> => {
  await page.goto("/?lab=clip");
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
};

test.describe("render lab clip mode", () => {
  test("loads the synthetic fixture with exact duration and seek determinism", async ({ page }) => {
    const errors = watchErrors(page);
    await openClipLab(page);
    const metrics = await page.evaluate(() => window.__RENDER_LAB__.getClipMetrics());
    expect(metrics.durationSeconds).toBe(1);
    expect(metrics.frameCount).toBe(31);
    await page.evaluate(() => window.__RENDER_LAB__.seek(500));
    const first = await page.evaluate(() => window.__RENDER_LAB__.frameHash());
    await page.evaluate(() => window.__RENDER_LAB__.seek(500));
    const second = await page.evaluate(() => window.__RENDER_LAB__.frameHash());
    expect(first).toBe(second);
    expect(errors).toEqual([]);
  });

  test("keeps the legacy render lab route unchanged", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/?state=${legacyState}`);
    await page.locator("#app[data-ready='true']").waitFor();
    await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
    const legacyClip = await page.evaluate(() => window.__RENDER_LAB__.getClipMetrics());
    expect(legacyClip.durationSeconds).toBe(0);
    await page.evaluate(() => window.__RENDER_LAB__.seek(500));
    const metrics = await page.evaluate(() => window.__RENDER_LAB__.getMetrics());
    expect(metrics.durationMs).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  for (const viewport of VIEWPORTS) {
    test(`renders without console errors at ${viewport.width}px`, async ({ page }) => {
      mkdirSync(EVIDENCE_DIR, { recursive: true });
      const errors = watchErrors(page);
      await page.setViewportSize(viewport);
      await openClipLab(page);
      await page.evaluate(() => window.__RENDER_LAB__.setCamera("courtside"));
      await page.evaluate(() => window.__RENDER_LAB__.seek(333));
      await page.screenshot({
        path: `${EVIDENCE_DIR}/clip-synthetic-${viewport.width}-courtside.png`,
      });
      await page.evaluate(() => window.__RENDER_LAB__.setCamera("topdown"));
      await page.screenshot({
        path: `${EVIDENCE_DIR}/clip-synthetic-${viewport.width}-topdown.png`,
      });
      expect(errors).toEqual([]);
    });
  }
});
