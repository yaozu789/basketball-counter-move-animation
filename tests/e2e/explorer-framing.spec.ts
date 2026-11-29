import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const LAMP_EVIDENCE = "evidence/step5";
const LAMP_OVERLAY_MARGIN = 4;
const PRIOR_REVISION = "4a2fc71";
const PRIOR_EMITTER_REVISION = "3d10fdc";
const desktopViewports = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1440x900", width: 1440, height: 900 },
] as const;
const priorRevisionLayout = `
  @media (min-width:821px){
    .explorer-header{top:96px!important}
    .explorer-mark{margin-left:0!important}
  }
  @media (min-width:1400px){
    .explorer-header{top:108px!important}
    .explorer-mark{margin-left:0!important}
  }
`;
const priorEmitterLayout = `
  @media (min-width:821px){
    .explorer-mark{margin-left:156px!important}
  }
  @media (min-width:1400px){
    .explorer-mark{margin-left:122px!important}
  }
`;

const explorerUrl = "/?e2e=1";
const viewports = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
] as const;
const drivePath = [
  { move: "d-crowd", outcome: "spaced" },
  { move: "d-force-weak", outcome: "set" },
  { move: "o-drive-weak", outcome: "drive" },
] as const;
const midDriveState = "w-drive-weak";

type Landmark = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly inFront: boolean;
};

const isLampLandmark = (id: string): boolean => id.startsWith("left-corner-lamp");

async function ready(page: Page) {
  await page.goto(explorerUrl);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.waitForFunction(() => window.__bce !== undefined, undefined, { timeout: 5000 });
  await page.evaluate(() => window.__bce!.clock.manual());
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

async function overlayRects(page: Page) {
  return page.evaluate(() => {
    const selectors = [
      { name: "reads", selector: "[data-testid='state-caption']" },
      { name: "brand", selector: ".explorer-mark" },
      { name: "breadcrumbs", selector: "[data-testid='breadcrumbs']" },
      { name: "tools", selector: ".explorer-tools" },
      { name: "name-bars", selector: "[data-testid='name-bars']" },
      { name: "dock", selector: "[data-testid='decision-dock']" },
    ] as const;
    return selectors.flatMap(({ name, selector }) => {
      const element = document.querySelector<HTMLElement>(selector);
      if (element === null) return [];
      if (element.getAttribute("aria-hidden") === "true") return [];
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0)
        return [];
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      return [{ name, left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }];
    });
  });
}

function pointInRect(
  point: { readonly x: number; readonly y: number },
  rect: {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
  },
  margin = 0,
) {
  return (
    point.x >= rect.left - margin &&
    point.x <= rect.right + margin &&
    point.y >= rect.top - margin &&
    point.y <= rect.bottom + margin
  );
}

function lampLandmarks(landmarks: readonly Landmark[]): Landmark[] {
  return landmarks.filter((point) => isLampLandmark(point.id));
}

function postSamples(landmarks: readonly Landmark[]): Landmark[] {
  return landmarks.filter((point) => point.id.startsWith("left-corner-lamp-post."));
}

function emitterSamples(landmarks: readonly Landmark[]): Landmark[] {
  return landmarks.filter((point) => point.id.startsWith("left-corner-lamp-emitter."));
}

async function assertClearance(page: Page, label: string) {
  const viewport = page.viewportSize();
  expect(viewport, label).not.toBeNull();
  const landmarks = (await page.evaluate(() => window.__bce!.landmarks())).points as Landmark[];
  const overlays = await overlayRects(page);
  expect(
    landmarks.some((point) => point.id === "rim"),
    `${label}: rim landmark`,
  ).toBe(true);
  expect(
    lampLandmarks(landmarks).length,
    `${label}: left-corner lamp landmarks`,
  ).toBeGreaterThanOrEqual(3);
  expect(postSamples(landmarks).length, `${label}: lamp post segment samples`).toBeGreaterThan(10);
  expect(emitterSamples(landmarks).length, `${label}: lamp emitter corners`).toBe(4);

  for (const point of landmarks) {
    const margin = isLampLandmark(point.id) ? LAMP_OVERLAY_MARGIN : 0;
    expect(point.inFront, `${label}: ${point.id} in front of camera`).toBe(true);
    expect(point.x, `${label}: ${point.id} x in viewport`).toBeGreaterThanOrEqual(0);
    expect(point.x, `${label}: ${point.id} x in viewport`).toBeLessThanOrEqual(viewport!.width);
    expect(point.y, `${label}: ${point.id} y in viewport`).toBeGreaterThanOrEqual(0);
    expect(point.y, `${label}: ${point.id} y in viewport`).toBeLessThanOrEqual(viewport!.height);
    for (const overlay of overlays) {
      expect(
        pointInRect(point, overlay, margin),
        `${label}: ${point.id} inside ${overlay.name} at (${point.x.toFixed(1)}, ${point.y.toFixed(1)})`,
      ).toBe(false);
    }
  }
}

async function injectProbeStyle(page: Page, rules: string) {
  await page.evaluate((css) => {
    document.getElementById("lamp-obstruct-probe")?.remove();
    document.head.insertAdjacentHTML("beforeend", `<style id="lamp-obstruct-probe">${css}</style>`);
  }, rules);
}

for (const viewport of desktopViewports) {
  test(`lamp emitter bounds detect ${PRIOR_EMITTER_REVISION} title overlap at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await injectProbeStyle(page, priorEmitterLayout);
    const landmarks = (await page.evaluate(() => window.__bce!.landmarks())).points as Landmark[];
    const overlays = await overlayRects(page);
    const brand = overlays.find((overlay) => overlay.name === "brand");
    expect(brand, "brand overlay").toBeDefined();
    const blocked = emitterSamples(landmarks).filter((point) =>
      pointInRect(point, brand!, LAMP_OVERLAY_MARGIN),
    );
    expect(
      blocked.length,
      `${PRIOR_EMITTER_REVISION} layout should cross the emitter at ${viewport.name}`,
    ).toBeGreaterThan(0);
  });
}

for (const viewport of desktopViewports) {
  test(`lamp post segment detects ${PRIOR_REVISION} title overlap at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await injectProbeStyle(page, priorRevisionLayout);
    const landmarks = (await page.evaluate(() => window.__bce!.landmarks())).points as Landmark[];
    const overlays = await overlayRects(page);
    const brand = overlays.find((overlay) => overlay.name === "brand");
    expect(brand, "brand overlay").toBeDefined();
    const blocked = postSamples(landmarks).filter((point) =>
      pointInRect(point, brand!, LAMP_OVERLAY_MARGIN),
    );
    expect(
      blocked.length,
      `${PRIOR_REVISION} layout should cross the post at ${viewport.name}`,
    ).toBeGreaterThan(0);
  });
}

for (const viewport of desktopViewports) {
  test(`captures left-corner lamp evidence at ${viewport.name}`, async ({ page }) => {
    mkdirSync(LAMP_EVIDENCE, { recursive: true });
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await injectProbeStyle(page, priorRevisionLayout);
    await page.screenshot({
      path: `${LAMP_EVIDENCE}/lamp-corner-before__${viewport.name}__${PRIOR_REVISION}.png`,
    });
    await page.evaluate(() => document.getElementById("lamp-obstruct-probe")?.remove());
    await page.screenshot({ path: `${LAMP_EVIDENCE}/lamp-corner-after__${viewport.name}.png` });
  });
}

for (const viewport of viewports) {
  test(`courtside landmarks clear overlays at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: "w-check-ball" });
    await assertClearance(page, `${viewport.name} check-ball`);

    for (const edge of drivePath) await play(page, edge);
    expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: midDriveState });
    await assertClearance(page, `${viewport.name} ${midDriveState}`);
  });
}
