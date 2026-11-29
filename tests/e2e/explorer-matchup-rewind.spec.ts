import { expect, test } from "@playwright/test";
import { openMatchupPanel } from "./matchup-ui.ts";
import { setTraitSidesLevels } from "./matchup-ui.ts";

const explorerUrl = "/?e2e=1";

async function levelActive(
  page: import("@playwright/test").Page,
  side: "attacker" | "defender",
): Promise<string | null> {
  return page
    .locator(`[data-matchup-trait='size_length'] [data-matchup-side='${side}'].is-active`)
    .getAttribute("data-level");
}

async function playCrowdSpaced(page: import("@playwright/test").Page): Promise<void> {
  await page.evaluate(() => window.__bce!.forceNext("spaced"));
  const playing = page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "playing",
    undefined,
    { timeout: 5000 },
  );
  await page.locator("[data-move-id='d-crowd']").click();
  await playing;
  await page.evaluate(() => window.__bce!.clock.runToEnd());
  await page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "idle",
    undefined,
    { timeout: 5000 },
  );
}

test("rewind preserves size-length levels and end-frame hash on replay", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(explorerUrl);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.evaluate(() => window.__bce!.clock.manual());
  await setTraitSidesLevels(page, "size_length", 5, 1);

  await playCrowdSpaced(page);
  const firstHash = await page.evaluate(() => window.__bce!.frameHash());

  await page.locator("[data-breadcrumb-index='0']").click();
  await page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "idle",
    undefined,
    { timeout: 5000 },
  );

  await openMatchupPanel(page);
  expect(await levelActive(page, "attacker")).toBe("5");
  expect(await levelActive(page, "defender")).toBe("1");

  await playCrowdSpaced(page);
  const replayHash = await page.evaluate(() => window.__bce!.frameHash());

  expect(replayHash).toBe(firstHash);
  expect(errors).toEqual([]);
});
