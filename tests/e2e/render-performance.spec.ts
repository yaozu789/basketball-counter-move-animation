import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, expect, test } from "@playwright/test";

test("measures the renderer in headed hardware Chromium", async () => {
  test.skip(process.env.REAL_GPU !== "1", "Run locally with REAL_GPU=1 for gate evidence");
  test.setTimeout(60_000);
  const browser = await chromium.launch({
    headless: false,
    args: ["--enable-gpu", "--use-angle=metal", "--disable-software-rasterizer"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const path = [
    "d-crowd.spaced",
    "d-force-weak.set",
    "o-drive-weak.drive",
    "d-beat-to-spot-early.contained",
    "o-retreat.back",
    "d-close-space.reset",
  ].join(",");
  await page.goto(
    `http://localhost:4173/?${new URLSearchParams({
      state: "w-check-ball",
      path,
      speed: "0.25",
    }).toString()}`,
  );
  await page.locator("#app[data-ready='true']").waitFor();
  await page.waitForTimeout(7000);
  const gpu = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl");
    if (gl === null) throw new Error("WebGL is unavailable");
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    return extension === null
      ? String(gl.getParameter(gl.RENDERER))
      : String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL));
  });
  const metrics = await page.evaluate(() => window.__RENDER_LAB__.getMetrics());
  expect(gpu).not.toMatch(/swiftshader|llvmpipe/i);
  expect(metrics.averageFrameMs).toBeGreaterThan(0);
  mkdirSync("evidence/render", { recursive: true });
  writeFileSync(
    "evidence/render/performance.json",
    JSON.stringify({ mode: "headed Chromium", gpu, ...metrics }, null, 2) + "\n",
  );
  console.log(
    `real GPU: ${gpu}; frame avg ${metrics.averageFrameMs.toFixed(2)} ms, p95 ${metrics.p95FrameMs.toFixed(2)} ms`,
  );
  await browser.close();
});
