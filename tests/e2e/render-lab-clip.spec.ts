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

const assertClipChromeSeparation = async (page: Page, label: string): Promise<void> => {
  const hits = await page.evaluate(() => {
    const brand = document.querySelector<HTMLElement>(".brand");
    const reads = document.querySelector<HTMLElement>(".clip-reads");
    if (brand === null || reads === null) return ["missing chrome"];
    const overlaps = (
      a: {
        readonly left: number;
        readonly top: number;
        readonly right: number;
        readonly bottom: number;
      },
      b: {
        readonly left: number;
        readonly top: number;
        readonly right: number;
        readonly bottom: number;
      },
    ) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const a = brand.getBoundingClientRect();
    const b = reads.getBoundingClientRect();
    return overlaps(a, b)
      ? [
          `brand×reads (${a.left.toFixed(0)},${a.top.toFixed(0)}-${a.right.toFixed(0)},${a.bottom.toFixed(0)})`,
        ]
      : [];
  });
  expect(hits, `${label}: title and provenance panel overlap`).toEqual([]);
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

  test("keeps exactly one camera button active after rapid switches", async ({ page }) => {
    await openClipLab(page);
    for (const mode of ["front", "side", "courtside", "topdown", "front", "side"] as const) {
      await page.evaluate((camera) => window.__RENDER_LAB__.setCamera(camera), mode);
      const activeCount = await page.locator("[data-camera].is-active").count();
      const pressedCount = await page.locator("[data-camera][aria-pressed='true']").count();
      expect(activeCount, `is-active count after ${mode}`).toBe(1);
      expect(pressedCount, `aria-pressed count after ${mode}`).toBe(1);
    }
  });

  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1440, height: 900 },
  ] as const) {
    test(`keeps title clear of provenance panel at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await openClipLab(page);
      await assertClipChromeSeparation(page, `${viewport.width}px`);
    });
  }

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
