import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const LAMP_EVIDENCE = "evidence/step5";
const LAMP_OVERLAY_MARGIN = 4;
const PRIOR_REVISION = "4a2fc71";
const PRIOR_EMITTER_REVISION = "3d10fdc";
const PRIOR_LAYOUT_REVISION = "adb2990";
const desktopViewports = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1440x900", width: 1440, height: 900 },
] as const;
const regressionViewports = [
  { name: "821x720", width: 821, height: 720 },
  { name: "1440x720", width: 1440, height: 720 },
  { name: "1440x800", width: 1440, height: 800 },
  { name: "1920x720", width: 1920, height: 720 },
] as const;
const boundaryViewports = [
  { name: "820x720-narrow", width: 820, height: 720 },
  { name: "821x720-desktop", width: 821, height: 720 },
  { name: "1399x720", width: 1399, height: 720 },
  { name: "1400x720", width: 1400, height: 720 },
  { name: "1000x700", width: 1000, height: 700 },
  { name: "1440x799", width: 1440, height: 799 },
  { name: "1440x801", width: 1440, height: 801 },
  { name: "1920x1080", width: 1920, height: 1080 },
] as const;
const projectionSweep = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1440x800", width: 1440, height: 800 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1920x720", width: 1920, height: 720 },
] as const;
const priorRevisionLayout = `
  @media (min-width:821px){
    .explorer-header{top:96px!important;flex-wrap:nowrap!important}
    .explorer-mark{margin-left:0!important}
    .breadcrumbs{flex:1 1 auto!important;margin-right:280px!important;padding-right:0!important;margin-left:0!important}
  }
  @media (min-width:1400px){
    .explorer-header{top:108px!important}
    .explorer-mark{margin-left:0!important}
  }
`;
const priorEmitterLayout = `
  @media (min-width:821px){
    .explorer-header{top:22px!important;flex-wrap:nowrap!important}
    .explorer-mark{margin-left:156px!important}
    .breadcrumbs{flex:1 1 auto!important;margin-right:280px!important;padding-right:0!important;margin-left:0!important}
  }
  @media (min-width:1400px){
    .explorer-mark{margin-left:122px!important}
  }
`;
const priorFixedLayout = `
  @media (min-width:821px){
    .explorer-mark{margin-left:192px!important}
    .explorer-header{top:22px!important;flex-wrap:nowrap!important}
    .breadcrumbs{flex:1 1 auto!important;margin-right:280px!important;padding-right:0!important;margin-left:0!important}
  }
  @media (min-width:1400px){
    .explorer-mark{margin-left:164px!important}
  }
`;

const explorerUrl = "/?e2e=1";
const viewports = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
  ...regressionViewports,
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
    type OverlayRect = {
      readonly name: string;
      readonly left: number;
      readonly top: number;
      readonly right: number;
      readonly bottom: number;
    };
    const overlays: OverlayRect[] = [];
    const push = (name: string, element: Element) => {
      const html = element as HTMLElement;
      if (html.getAttribute("aria-hidden") === "true") return;
      const style = getComputedStyle(html);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0)
        return;
      const rect = html.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      overlays.push({
        name,
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      });
    };
    const selectors = [
      { name: "reads", selector: "[data-testid='state-caption']" },
      { name: "brand", selector: ".explorer-mark" },
      { name: "tools", selector: ".explorer-tools" },
      { name: "dock", selector: "[data-testid='decision-dock']" },
    ] as const;
    for (const { name, selector } of selectors) {
      const element = document.querySelector(selector);
      if (element !== null) push(name, element);
    }
    document.querySelectorAll<HTMLElement>(".name-bar").forEach((bar, index) => {
      if (bar.closest("[data-testid='name-bars']")?.getAttribute("aria-hidden") !== "true")
        push(`name-bar-${index}`, bar);
    });
    document
      .querySelectorAll<HTMLElement>("[data-testid='breadcrumbs'] button")
      .forEach((button, index) => push(`breadcrumbs-${index}`, button));
    return overlays;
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

async function assertChromeSeparation(page: Page, label: string) {
  const overlaps = await page.evaluate(() => {
    type DomRect = {
      readonly left: number;
      readonly top: number;
      readonly right: number;
      readonly bottom: number;
    };
    const overlapsRect = (a: DomRect, b: DomRect) =>
      !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const nameBars = [...document.querySelectorAll<HTMLElement>(".name-bar")].filter(
      (bar) => bar.closest("[data-testid='name-bars']")?.getAttribute("aria-hidden") !== "true",
    );
    const nameRects = nameBars.map((bar) => bar.getBoundingClientRect());
    const chrome: { name: string; rect: DomRect }[] = [];
    const brand = document.querySelector<HTMLElement>(".explorer-mark");
    if (brand !== null) chrome.push({ name: "brand", rect: brand.getBoundingClientRect() });
    document
      .querySelectorAll<HTMLElement>("[data-testid='breadcrumbs'] button")
      .forEach((button, index) => {
        chrome.push({ name: `breadcrumbs-${index}`, rect: button.getBoundingClientRect() });
      });
    const hits: string[] = [];
    for (const control of chrome) {
      for (const nameRect of nameRects) {
        if (overlapsRect(control.rect, nameRect)) {
          hits.push(
            `${control.name}×name-bar (${control.rect.left.toFixed(0)},${control.rect.top.toFixed(0)}-${control.rect.right.toFixed(0)},${control.rect.bottom.toFixed(0)})`,
          );
        }
      }
    }
    return hits;
  });
  expect(overlaps, `${label}: header chrome overlaps player name bars`).toEqual([]);
}

async function assertRestartHitTarget(page: Page, label: string) {
  const hit = await page.evaluate(() => {
    const restart = document.querySelector<HTMLElement>(".explorer-mark");
    const tools = document.querySelector<HTMLElement>(".explorer-tools");
    const matchup = document.querySelector<HTMLElement>("[data-panel-toggle='matchup']");
    if (restart === null || tools === null || matchup === null) return { missing: true as const };
    const restartRect = restart.getBoundingClientRect();
    const toolsRect = tools.getBoundingClientRect();
    const matchupRect = matchup.getBoundingClientRect();
    const clickX = restartRect.left + restartRect.width * 0.5;
    const clickY = restartRect.top + restartRect.height * 0.5;
    const blockedByTools =
      clickX >= toolsRect.left &&
      clickX <= toolsRect.right &&
      clickY >= toolsRect.top &&
      clickY <= toolsRect.bottom;
    const blockedByMatchup =
      clickX >= matchupRect.left &&
      clickX <= matchupRect.right &&
      clickY >= matchupRect.top &&
      clickY <= matchupRect.bottom;
    const topElement = document.elementFromPoint(clickX, clickY);
    const onRestart = topElement === restart || topElement?.closest(".explorer-mark") !== null;
    return {
      missing: false as const,
      clickX,
      clickY,
      blockedByTools,
      blockedByMatchup,
      onRestart,
    };
  });
  expect(hit.missing, `${label}: restart control present`).toBe(false);
  expect(hit.blockedByTools, `${label}: restart center blocked by toolbar`).toBe(false);
  expect(hit.blockedByMatchup, `${label}: restart center blocked by Matchup`).toBe(false);
  expect(hit.onRestart, `${label}: restart center on restart link`).toBe(true);
}

async function assertBreadcrumbHitTarget(page: Page, label: string) {
  const hit = await page.evaluate(() => {
    const crumb = document.querySelector<HTMLElement>("[data-testid='breadcrumbs'] button");
    const tools = document.querySelector<HTMLElement>(".explorer-tools");
    if (crumb === null || tools === null) return { missing: true as const };
    const crumbRect = crumb.getBoundingClientRect();
    const toolsRect = tools.getBoundingClientRect();
    const clickX = crumbRect.left + crumbRect.width * 0.75;
    const clickY = crumbRect.top + crumbRect.height * 0.5;
    const blockedByTools =
      clickX >= toolsRect.left &&
      clickX <= toolsRect.right &&
      clickY >= toolsRect.top &&
      clickY <= toolsRect.bottom;
    return { missing: false as const, clickX, clickY, blockedByTools };
  });
  expect(hit.missing, `${label}: breadcrumb present`).toBe(false);
  expect(hit.blockedByTools, `${label}: first breadcrumb 75% click blocked by tools`).toBe(false);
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

  const constrainedAspect =
    viewport!.width <= 900 || viewport!.height <= 799 || viewport!.width / viewport!.height >= 2;

  for (const point of landmarks) {
    const margin = isLampLandmark(point.id) ? LAMP_OVERLAY_MARGIN : 0;
    const lampViewportSlack = isLampLandmark(point.id) && constrainedAspect ? 96 : 0;
    expect(point.inFront, `${label}: ${point.id} in front of camera`).toBe(true);
    expect(point.x, `${label}: ${point.id} x in viewport`).toBeGreaterThanOrEqual(
      0 - lampViewportSlack,
    );
    expect(point.x, `${label}: ${point.id} x in viewport`).toBeLessThanOrEqual(viewport!.width);
    expect(point.y, `${label}: ${point.id} y in viewport`).toBeGreaterThanOrEqual(0);
    expect(point.y, `${label}: ${point.id} y in viewport`).toBeLessThanOrEqual(viewport!.height);
    const lampOverlayNames = new Set(["brand", "tools"]);
    for (const overlay of overlays) {
      if (isLampLandmark(point.id) && !lampOverlayNames.has(overlay.name)) continue;
      expect(
        pointInRect(point, overlay, margin),
        `${label}: ${point.id} inside ${overlay.name} at (${point.x.toFixed(1)}, ${point.y.toFixed(1)})`,
      ).toBe(false);
    }
  }

  if (viewport!.width >= 821) {
    await assertBreadcrumbHitTarget(page, label);
    await assertChromeSeparation(page, label);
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

for (const viewport of regressionViewports) {
  test(`lamp layout detects ${PRIOR_LAYOUT_REVISION} failures at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await injectProbeStyle(page, priorFixedLayout);
    const landmarks = (await page.evaluate(() => window.__bce!.landmarks())).points as Landmark[];
    const overlays = await overlayRects(page);
    const brand = overlays.find((overlay) => overlay.name === "brand");
    expect(brand, "brand overlay").toBeDefined();
    const emitterBlocked = emitterSamples(landmarks).some((point) =>
      pointInRect(point, brand!, LAMP_OVERLAY_MARGIN),
    );
    if (viewport.name === "1440x720" || viewport.name === "1440x800") {
      expect(emitterBlocked, `${PRIOR_LAYOUT_REVISION} emitter overlap at ${viewport.name}`).toBe(
        true,
      );
    }
    const hit = await page.evaluate(() => {
      const crumb = document.querySelector<HTMLElement>("[data-testid='breadcrumbs'] button");
      const tools = document.querySelector<HTMLElement>(".explorer-tools");
      if (crumb === null || tools === null) return false;
      const crumbRect = crumb.getBoundingClientRect();
      const toolsRect = tools.getBoundingClientRect();
      const clickX = crumbRect.left + crumbRect.width * 0.75;
      const clickY = crumbRect.top + crumbRect.height * 0.5;
      return (
        clickX >= toolsRect.left &&
        clickX <= toolsRect.right &&
        clickY >= toolsRect.top &&
        clickY <= toolsRect.bottom
      );
    });
    if (viewport.width <= 821) {
      expect(hit, `${PRIOR_LAYOUT_REVISION} breadcrumb/tools collision at ${viewport.name}`).toBe(
        true,
      );
    }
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

const screenshotViewports = [
  ...desktopViewports,
  ...regressionViewports.filter((viewport) =>
    ["821x720", "1440x720", "1440x800", "1920x720"].includes(viewport.name),
  ),
] as const;
for (const viewport of screenshotViewports) {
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

for (const viewport of boundaryViewports) {
  test(`desktop boundary framing at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await assertClearance(page, `${viewport.name} check-ball`);
  });
}

test("top down clears stale courtside lamp offset after Ref resize path", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 720 });
  await ready(page);
  await page.waitForFunction(() => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    return (
      explorer !== null &&
      Number.parseInt(getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left"), 10) >
        200
    );
  });
  await page.locator("[data-camera='topdown']").click();
  await page.setViewportSize({ width: 821, height: 720 });
  await page.waitForFunction(() => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    return (
      explorer !== null &&
      getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left").trim() === ""
    );
  });
  await assertRestartHitTarget(page, "topdown 821x720");
  await page.locator("[data-camera='courtside']").click();
  await page.waitForFunction(() => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    const api = window.__bce;
    if (explorer === null || api === undefined) return false;
    if (getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left").trim() === "")
      return false;
    const brand = document.querySelector<HTMLElement>(".explorer-mark")?.getBoundingClientRect();
    if (brand === undefined) return false;
    return api
      .landmarks()
      .points.filter((point) => point.id.startsWith("left-corner-lamp-emitter."))
      .every(
        (point) =>
          point.x + 4 < brand.left ||
          point.x - 4 > brand.right ||
          point.y + 4 < brand.top ||
          point.y - 4 > brand.bottom,
      );
  });
  await assertClearance(page, "courtside round-trip 821x720");
  await assertBreadcrumbHitTarget(page, "courtside round-trip 821x720");
});

test("stale courtside offset on top down blocks restart center like Ref repro", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 720 });
  await ready(page);
  await page.waitForFunction(() => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    if (explorer === null) return false;
    const value = Number.parseInt(
      getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left"),
      10,
    );
    return Number.isFinite(value) && value > 200;
  });
  const courtsideClearancePx = await page.evaluate(() => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    if (explorer === null) throw new Error("explorer missing");
    return Number.parseInt(
      getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left"),
      10,
    );
  });
  await page.locator("[data-camera='topdown']").click();
  await page.waitForFunction(() =>
    document
      .querySelector<HTMLButtonElement>("[data-camera='topdown']")
      ?.classList.contains("is-active"),
  );
  await injectProbeStyle(
    page,
    `.explorer[data-testid='explorer']{--lamp-clearance-left:${courtsideClearancePx}px!important}`,
  );
  await page.setViewportSize({ width: 821, height: 720 });
  await page.waitForFunction((expectedPx) => {
    const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
    return (
      explorer !== null &&
      getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left").trim() ===
        `${expectedPx}px`
    );
  }, courtsideClearancePx);
  const probe = await page.evaluate((expectedPx) => {
    const restart = document.querySelector<HTMLElement>(".explorer-mark");
    const matchup = document.querySelector<HTMLElement>("[data-panel-toggle='matchup']");
    if (restart === null || matchup === null) return { missing: true as const };
    const clearance = Number.parseInt(
      getComputedStyle(
        document.querySelector<HTMLElement>("[data-testid='explorer']")!,
      ).getPropertyValue("--lamp-clearance-left"),
      10,
    );
    const restartRect = restart.getBoundingClientRect();
    const matchupRect = matchup.getBoundingClientRect();
    const clickX = restartRect.left + restartRect.width * 0.5;
    const clickY = restartRect.top + restartRect.height * 0.5;
    return {
      missing: false as const,
      clearance,
      marginLeft: Number.parseInt(getComputedStyle(restart).marginLeft, 10),
      restartLeft: restartRect.left,
      blockedByMatchup:
        clickX >= matchupRect.left &&
        clickX <= matchupRect.right &&
        clickY >= matchupRect.top &&
        clickY <= matchupRect.bottom,
      expectedPx,
    };
  }, courtsideClearancePx);
  expect(probe.missing, "probe controls present").toBe(false);
  expect(probe.clearance, "stale courtside offset applied").toBe(courtsideClearancePx);
  expect(probe.marginLeft, "restart inherits stale clearance").toBe(courtsideClearancePx);
  expect(
    probe.restartLeft,
    "stale offset shifts restart right of default clearance",
  ).toBeGreaterThan(34 + 192);
  expect(probe.blockedByMatchup, "stale offset should block restart on Matchup").toBe(true);
});

test("courtside lamp chrome tracks viewport resize without playback", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ready(page);
  for (const viewport of projectionSweep) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForFunction(() => {
      const explorer = document.querySelector<HTMLElement>("[data-testid='explorer']");
      const api = window.__bce;
      if (explorer === null || api === undefined) return false;
      if (getComputedStyle(explorer).getPropertyValue("--lamp-clearance-left").trim() === "")
        return false;
      const brand = document.querySelector<HTMLElement>(".explorer-mark")?.getBoundingClientRect();
      if (brand === undefined) return false;
      const lampPoints = api
        .landmarks()
        .points.filter((point) => point.id.startsWith("left-corner-lamp-"));
      return lampPoints.every(
        (point) =>
          point.x + 4 < brand.left ||
          point.x - 4 > brand.right ||
          point.y + 4 < brand.top ||
          point.y - 4 > brand.bottom,
      );
    });
    await assertClearance(page, `${viewport.name} check-ball resize`);
    await assertBreadcrumbHitTarget(page, `${viewport.name} resize`);
    await assertChromeSeparation(page, `${viewport.name} resize`);
  }
});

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
