import { expect, test, type Page } from "@playwright/test";
import type { Matchup } from "../../schema/index.ts";

const explorerUrl = "/?e2e=1";
const defaultMatchup: Matchup = {
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: "even",
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: { p1: "right" },
};
const trimmedMatchup: Matchup = { ...defaultMatchup, quickness: "attacker_edge" };
const prefix = [
  { move: "d-crowd", outcome: "spaced" },
  { move: "d-force-weak", outcome: "set" },
  { move: "o-drive-weak", outcome: "drive" },
] as const;
const invalidated = { move: "d-chest-to-chest", outcome: "contained" } as const;
const midState = "w-drive-weak";
const matchupTraits = [
  "quickness",
  "size_length",
  "strength",
  "strong_hand_handle",
  "weak_hand_handle",
  "shooting_threat",
] as const;

async function setMatchup(page: Page, matchup: Matchup) {
  await page.locator("[data-panel-toggle='matchup']").click({ force: true });
  for (const key of matchupTraits) {
    const field = page.locator(`[data-matchup-trait='${key}']`);
    const activeValue = await field.locator(".is-active").getAttribute("data-trait-value");
    const value = matchup[key];
    if (activeValue !== value) await field.locator(`[data-trait-value='${value}']`).click();
  }
  await page.locator("[data-panel-toggle='matchup']").click({ force: true });
}

async function play(page: Page, edge: { readonly move: string; readonly outcome: string }) {
  await page.evaluate((key) => window.__bce!.forceNext(key), edge.outcome);
  const playing = page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "playing",
    undefined,
    { timeout: 5000 },
  );
  await page.locator(`[data-move-id='${edge.move}']`).click();
  await playing;
  await page.evaluate(() => window.__bce!.clock.runToEnd());
  await page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "idle",
    undefined,
    { timeout: 3000 },
  );
}

test("matchup change restores trimmed history state and renderer frame", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto(explorerUrl);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.waitForFunction(() => window.__bce !== undefined, undefined, { timeout: 5000 });
  await page.evaluate(() => window.__bce!.clock.manual());
  await setMatchup(page, defaultMatchup);

  for (const edge of prefix) await play(page, edge);
  expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: midState });
  const expectedHash = await page.evaluate(() => window.__bce!.frameHash());
  expect(await page.locator("[data-breadcrumb-index]").count()).toBe(prefix.length + 1);

  await play(page, invalidated);
  expect(await page.evaluate(() => window.__bce!.current())).not.toEqual({ state: midState });
  expect(await page.locator("[data-breadcrumb-index]").count()).toBe(prefix.length + 2);

  await setMatchup(page, trimmedMatchup);

  const current = await page.evaluate(() => window.__bce!.current());
  const crumbState = await page
    .locator("[data-breadcrumb-index].is-current")
    .getAttribute("data-crumb-state");
  const frameHash = await page.evaluate(() => window.__bce!.frameHash());

  expect(current).toEqual({ state: midState });
  expect(crumbState).toBe(midState);
  expect(await page.locator("[data-breadcrumb-index]").count()).toBe(prefix.length + 1);
  expect(frameHash).toBe(expectedHash);
  expect(errors).toEqual([]);
});
