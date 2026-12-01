import { expect, test } from "@playwright/test";

test("reviewed fixture admission, diagnostic toggle and single court transform", async ({
  page,
}) => {
  await page.goto("/?lab=clip");
  await page.locator("#app[data-ready='true']").waitFor();
  await page.locator("[data-mode='pair']").click();
  const select = page.locator("[data-pair-fixture]");
  const admission = page.locator("[data-pair-admission]");
  const controls = page.locator("[data-pair-controls]");
  await select.selectOption("paired-jab-hold");
  await expect(admission).toContainText("12 original / 4 projected");
  expect((await page.evaluate(() => window.__RENDER_LAB__.getSelection())).move).toBe(
    "paired-jab-hold",
  );
  await expect(controls).toHaveAttribute("data-actor-ids", "p1,p2");
  await page.locator("[data-pair-marker]").selectOption("release");
  await expect(controls).toHaveAttribute("data-time-seconds", "1.2");
  await expect(controls).toHaveAttribute("data-interpolated", "false");
  await page.evaluate(() => window.__RENDER_LAB__.seek(0));
  const pelvis = JSON.parse((await controls.getAttribute("data-pelvis-world"))!) as Record<
    string,
    number[]
  >;
  expect(pelvis.p1![2]).toBeCloseTo(6.75 - 5.72, 10);
  await select.selectOption("paired-jab-hold-early");
  await expect(admission).toContainText("Selection blocked");
  expect((await page.evaluate(() => window.__RENDER_LAB__.getSelection())).move).toBe(
    "synthetic-pair-v1",
  );
  await page.locator("[data-pair-diagnostic]").check();
  await expect(admission).toContainText("violation");
  await expect(controls).toHaveAttribute("data-actor-ids", "p1,p2");
  await page.locator("[data-pair-diagnostic]").uncheck();
  await expect(controls).toHaveAttribute("data-actor-ids", "pair-a,pair-b");
  await select.selectOption("paired-jab-drop-geometry-mismatch");
  await page.locator("[data-pair-diagnostic]").check();
  await expect(admission).toContainText("invalid-fixture");
  await expect(controls).toHaveAttribute("data-actor-ids", "pair-a,pair-b");
  await select.selectOption("paired-jab-drop");
  await expect(admission).toContainText("14 original / 6 projected");
  expect((await page.evaluate(() => window.__RENDER_LAB__.getSelection())).move).toBe(
    "paired-jab-drop",
  );
  await page.locator("[data-mode='clip']").click();
  await expect(controls).toBeHidden();
  await expect(controls).toHaveAttribute("data-actor-ids", "subject");
});
