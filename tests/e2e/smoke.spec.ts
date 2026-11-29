import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test("app shell loads with no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await page.locator("#app[data-ready='true']").waitFor();
  await expect(page.locator("#app")).toContainText("Counter Engine v0");
  expect(errors).toEqual([]);
});

test("state map renders the fixture graph and follows outcome chips", async ({ page }) => {
  const root = process.cwd();
  execFileSync("node", ["tools/map.ts", "tests/fixtures/good/minimal"], { cwd: root });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("file://" + join(root, "evidence/map-minimal.html"));
  await expect(page.locator("g.node")).toHaveCount(6);
  await expect(page.locator("aside h2")).toHaveText("Check ball");
  await page.locator(".chip.go").first().click();
  await expect(page.locator("aside h2")).toHaveText("Crowding");
  await page.screenshot({ path: "evidence/map-minimal.png", fullPage: true });
  expect(errors).toEqual([]);
});
