import type { Page } from "@playwright/test";
import type { Matchup } from "../../schema/index.ts";
import {
  COMPARED_TRAITS,
  edgeToLevels,
  matchupToLevels,
  TRAIT_LEVELS,
  type ComparedTraitKey,
} from "../../ui/matchup-levels.ts";

export async function openMatchupPanel(page: Page): Promise<void> {
  const toggle = page.locator("[data-panel-toggle='matchup']");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click({ force: true });
}

export async function closeMatchupPanel(page: Page): Promise<void> {
  const toggle = page.locator("[data-panel-toggle='matchup']");
  if ((await toggle.getAttribute("aria-expanded")) === "true") await toggle.click({ force: true });
}

export async function setTraitLevel(
  page: Page,
  trait: ComparedTraitKey,
  side: "attacker" | "defender",
  level: number,
): Promise<void> {
  const active = page.locator(
    `[data-matchup-trait='${trait}'] [data-matchup-side='${side}'].is-active`,
  );
  if ((await active.getAttribute("data-level")) === String(level)) return;
  await page
    .locator(`[data-matchup-trait='${trait}'] [data-matchup-side='${side}'][data-level='${level}']`)
    .click();
}

export async function setMatchupLevelsFromMatchup(page: Page, matchup: Matchup): Promise<void> {
  await openMatchupPanel(page);
  const levels = matchupToLevels(matchup);
  for (const trait of COMPARED_TRAITS) {
    const desired = levels[trait];
    const fallback = edgeToLevels(matchup[trait]);
    for (const side of ["attacker", "defender"] as const) {
      const level = desired[side] ?? fallback[side];
      if (!TRAIT_LEVELS.includes(level as (typeof TRAIT_LEVELS)[number])) continue;
      await setTraitLevel(page, trait, side, level);
    }
  }
  const activeThreat = await page
    .locator("[data-matchup-trait='shooting_threat'] .is-active")
    .getAttribute("data-trait-value");
  if (activeThreat !== matchup.shooting_threat)
    await page
      .locator(
        `[data-matchup-trait='shooting_threat'] [data-trait-value='${matchup.shooting_threat}']`,
      )
      .click();
  const activeScouting = await page
    .locator("[data-scouting].is-active")
    .getAttribute("data-scouting");
  if (activeScouting !== matchup.scouted_strong_hand)
    await page.locator(`[data-scouting='${matchup.scouted_strong_hand}']`).click();
  if (matchup.scouted_strong_hand === "known") {
    const activeHand = await page
      .locator("[data-strong-hand].is-active")
      .getAttribute("data-strong-hand");
    const hand = matchup.strong_hand.p1 ?? "right";
    if (activeHand !== hand) await page.locator(`[data-strong-hand='${hand}']`).click();
  }
  await closeMatchupPanel(page);
}

export async function setTraitSidesLevels(
  page: Page,
  trait: ComparedTraitKey,
  attacker: number,
  defender: number,
): Promise<void> {
  await openMatchupPanel(page);
  await setTraitLevel(page, trait, "attacker", attacker);
  await setTraitLevel(page, trait, "defender", defender);
  await closeMatchupPanel(page);
}
