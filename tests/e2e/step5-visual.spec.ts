import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { load } from "../../engine/load.ts";
import { setMatchupLevelsFromMatchup } from "./matchup-ui.ts";
import { defaultMatchup } from "../../ui/matchup-levels.ts";

const EVIDENCE_DIR = "evidence/step5";
const VIEWPORT = { width: 1280, height: 720 };
const kb = load();
const startState = [...kb.scenarios.values()][0]!.start_state;

test.use({ viewport: VIEWPORT });

test("captures hoop and lamp evidence at matching camera angles", async ({ page }) => {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`/?state=${startState}`);
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const camera of ["courtside", "topdown"] as const) {
    await page.evaluate((mode) => window.__RENDER_LAB__?.setCamera(mode), camera);
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${EVIDENCE_DIR}/hoop-after__${camera}.png` });
    await page.screenshot({ path: `${EVIDENCE_DIR}/lamp-after__${camera}.png` });
  }
  expect(errors).toEqual([]);
});

test("shows neutral and extreme size or length proportions", async ({ page }) => {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.goto("/?e2e=1");
  await page.locator("#app[data-ready='true']").waitFor();
  await page.evaluate(() => window.__bce!.clock.manual());

  const cases = [
    { label: "size-neutral", attacker: 3, defender: 3 },
    { label: "size-attacker-elite", attacker: 5, defender: 1 },
    { label: "size-defender-elite", attacker: 1, defender: 5 },
  ] as const;

  for (const sample of cases) {
    await page.locator("[data-panel-toggle='matchup']").click({ force: true });
    for (const side of ["attacker", "defender"] as const) {
      const level = side === "attacker" ? sample.attacker : sample.defender;
      const active = page.locator(
        `[data-matchup-trait='size_length'] [data-matchup-side='${side}'].is-active`,
      );
      if ((await active.getAttribute("data-level")) !== String(level))
        await page
          .locator(
            `[data-matchup-trait='size_length'] [data-matchup-side='${side}'][data-level='${level}']`,
          )
          .click();
    }
    await page.locator("[data-panel-toggle='matchup']").click({ force: true });
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${EVIDENCE_DIR}/${sample.label}__courtside.png` });
  }
});

test("records the same possession clip after smoother pose playback", async ({ browser }) => {
  mkdirSync(`${EVIDENCE_DIR}/.video`, { recursive: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: `${EVIDENCE_DIR}/.video`, size: VIEWPORT },
  });
  const page = await context.newPage();
  const path = [
    "d-crowd.spaced",
    "d-force-weak.set",
    "o-drive-weak.drive",
    "d-beat-to-spot-early.contained",
  ].join(",");
  await page.goto(`/?state=${startState}&path=${path}&speed=0.25`);
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
  await page.evaluate(() => window.__RENDER_LAB__?.setCamera("courtside"));
  await page.waitForFunction(
    () => {
      const metrics = window.__RENDER_LAB__?.getMetrics();
      return metrics !== undefined && metrics.timeMs === metrics.durationMs;
    },
    undefined,
    { timeout: 40_000 },
  );
  await page.waitForTimeout(3500);
  const video = page.video();
  await page.close();
  if (video === null) throw new Error("Step 5 possession clip did not record");
  await video.saveAs(`${EVIDENCE_DIR}/interpolation-after.webm`);
  await context.close();
});

test("explorer matchup controls retain replay after level edits", async ({ page }) => {
  await page.goto("/?e2e=1");
  await page.locator("#app[data-ready='true']").waitFor();
  await setMatchupLevelsFromMatchup(page, defaultMatchup());
  await setMatchupLevelsFromMatchup(page, { ...defaultMatchup(), quickness: "attacker_edge" });
  const offered = await page.locator("[data-move-id]").count();
  expect(offered).toBeGreaterThan(0);
});
