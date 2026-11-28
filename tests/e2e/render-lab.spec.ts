import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { load } from "../../engine/load.ts";

const EVIDENCE_DIR = "evidence/render";
const VIEWPORT = { width: 1280, height: 720 };
const kb = load();

test.use({ viewport: VIEWPORT });
test.describe.configure({ mode: "serial" });

const watchErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
};

const openLab = async (page: Page, query: URLSearchParams): Promise<void> => {
  await page.goto(`/?${query.toString()}`);
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("[data-testid='scene-canvas']")).toBeVisible();
};

test("plays every authored state, move and outcome without browser errors", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openLab(page, new URLSearchParams({ state: [...kb.scenarios.values()][0]!.start_state }));
  let triples = 0;
  for (const move of kb.moves.values())
    for (const state of move.from_states)
      for (const outcome of move.outcomes) {
        await page.evaluate(
          ({ stateId, moveId, outcomeKey }) =>
            window.__RENDER_LAB__.loadTransition(stateId, moveId, outcomeKey),
          { stateId: state, moveId: move.id, outcomeKey: outcome.key },
        );
        await page.evaluate(() => window.__RENDER_LAB__.seek(Number.MAX_SAFE_INTEGER));
        const complete = await page.evaluate(() => window.__RENDER_LAB__.getMetrics());
        expect(complete.timeMs).toBe(complete.durationMs);
        const selection = await page.evaluate(() => window.__RENDER_LAB__.getSelection());
        expect(selection).toEqual({ state, move: move.id, outcome: outcome.key });
        triples += 1;
      }
  console.log(`render browser crawler: ${triples} authored triples`);
  expect(triples).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("captures every state from courtside and top-down with visible read captions", async ({
  page,
}) => {
  test.setTimeout(180_000);
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const errors = watchErrors(page);
  const cards: string[] = [];
  for (const state of kb.states.values()) {
    await openLab(page, new URLSearchParams({ state: state.id }));
    await expect(page.locator("[data-testid='state-caption']")).toContainText("Live reads");
    const reads = Object.entries(state.players)
      .map(
        ([id, player]) =>
          `${id}: ${Object.entries(player)
            .filter(([key]) => !["role", "spot", "facing", "stance"].includes(key))
            .map(([key, value]) => `${key}=${value}`)
            .join(", ")}`,
      )
      .join(" · ");
    for (const camera of ["courtside", "topdown"] as const) {
      await page.evaluate((mode) => window.__RENDER_LAB__.setCamera(mode), camera);
      const file = `${state.id}__${camera}.png`;
      await page.screenshot({ path: `${EVIDENCE_DIR}/${file}` });
      cards.push(
        `<figure><img src="${file}" alt="${state.id} ${camera}"><figcaption><b>${state.id}</b> · ${camera}<br>${state.label}<small>${reads}</small></figcaption></figure>`,
      );
    }
  }
  writeFileSync(
    `${EVIDENCE_DIR}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>Renderer state grid</title><style>
      :root{color-scheme:dark;background:#010306;color:#f3f6f4;font:14px "Avenir Next",sans-serif}
      body{margin:24px}h1{font-family:"Avenir Next Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase}
      main{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:18px}
      figure{margin:0;background:#071018;border:1px solid #26353d}img{display:block;width:100%}
      figcaption{padding:10px 12px;color:#9eaaad}b{color:#ff6820}small{display:block;margin-top:6px;line-height:1.4}
    </style><h1>Branch A · every state and camera</h1><main>${cards.join("")}</main>`,
  );
  expect(cards).toHaveLength(kb.states.size * 2);
  expect(errors).toEqual([]);
});

test("captures Yao's lamp comparison from both cameras", async ({ page }) => {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  const errors = watchErrors(page);
  const variant = process.env.LAMP_EVIDENCE === "before" ? "before" : "after";
  await openLab(page, new URLSearchParams({ state: [...kb.scenarios.values()][0]!.start_state }));
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  for (const camera of ["courtside", "topdown"] as const) {
    await page.evaluate((mode) => window.__RENDER_LAB__.setCamera(mode), camera);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${EVIDENCE_DIR}/lamp-${variant}__${camera}.png` });
  }
  expect(errors).toEqual([]);
});

test("records one full branch A possession from the courtside camera", async ({ browser }) => {
  test.setTimeout(90_000);
  mkdirSync(`${EVIDENCE_DIR}/.video`, { recursive: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: `${EVIDENCE_DIR}/.video`, size: VIEWPORT },
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  const path = [
    "d-crowd.spaced",
    "d-force-weak.set",
    "o-drive-weak.drive",
    "d-beat-to-spot-early.contained",
    "o-retreat.back",
    "d-close-space.reset",
  ].join(",");
  await openLab(
    page,
    new URLSearchParams({
      state: [...kb.scenarios.values()][0]!.start_state,
      path,
      speed: "0.25",
    }),
  );
  await page.evaluate(() => window.__RENDER_LAB__.setCamera("courtside"));
  await page.waitForFunction(
    () => {
      const metrics = window.__RENDER_LAB__.getMetrics();
      return metrics.timeMs === metrics.durationMs;
    },
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(5500);
  const video = page.video();
  const metrics = await page.evaluate(() => window.__RENDER_LAB__.getMetrics());
  expect(errors).toEqual([]);
  expect(metrics.averageFrameMs).toBeGreaterThan(0);
  await page.close();
  if (video === null) throw new Error("Possession recording did not start");
  await video.saveAs(`${EVIDENCE_DIR}/possession.webm`);
  await context.close();
});
