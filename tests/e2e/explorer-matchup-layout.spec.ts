import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { openMatchupPanel } from "./matchup-ui.ts";

const EVIDENCE_DIR = "evidence/step5";

async function assertDefenderRowAligned(page: import("@playwright/test").Page): Promise<void> {
  const label = page.locator("[data-matchup-trait='quickness'] .trait-levels__label").last();
  const firstButton = page.locator(
    "[data-matchup-trait='quickness'] [data-matchup-side='defender'][data-level='1']",
  );
  const labelBox = await label.boundingBox();
  const buttonBox = await firstButton.boundingBox();
  expect(labelBox, "defender label is laid out").toBeTruthy();
  expect(buttonBox, "defender buttons are laid out").toBeTruthy();
  expect(buttonBox!.y + buttonBox!.height).toBeGreaterThan(labelBox!.y);
  expect(buttonBox!.y).toBeLessThan(labelBox!.y + labelBox!.height);
  expect(buttonBox!.x).toBeGreaterThan(labelBox!.x);
}

test.describe("matchup panel layout", () => {
  test("aligns offense and defense rows at desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/?e2e=1");
    await page.locator("#app[data-ready='true']").waitFor();
    await openMatchupPanel(page);
    await assertDefenderRowAligned(page);
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: `${EVIDENCE_DIR}/matchup-panel__1280.png` });
  });

  test("aligns offense and defense rows at narrow width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?e2e=1");
    await page.locator("#app[data-ready='true']").waitFor();
    await openMatchupPanel(page);
    await assertDefenderRowAligned(page);
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: `${EVIDENCE_DIR}/matchup-panel__390.png` });
  });
});
