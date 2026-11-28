import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { load } from "../../engine/load.ts";
import { offered, resolveTier } from "../../engine/rules.ts";
import { step } from "../../engine/step.ts";
import type { Matchup } from "../../schema/index.ts";

const kb = load();
const scenario = [...kb.scenarios.values()][0]!;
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
const matchupTraits = [
  "quickness",
  "size_length",
  "strength",
  "strong_hand_handle",
  "weak_hand_handle",
  "shooting_threat",
] as const;
const edges = ["attacker_edge", "even", "defender_edge"] as const;
const matchups: Matchup[] = [];
for (const quickness of edges)
  for (const size_length of edges)
    for (const strength of edges)
      for (const strong_hand_handle of edges)
        for (const weak_hand_handle of edges)
          for (const shooting_threat of ["none", "streaky", "reliable"] as const)
            for (const scouted_strong_hand of ["known", "unknown"] as const)
              matchups.push({
                ...defaultMatchup,
                quickness,
                size_length,
                strength,
                strong_hand_handle,
                weak_hand_handle,
                shooting_threat,
                scouted_strong_hand,
              });

type Edge = { move: string; outcome: string };
type Job = {
  state: string;
  move: string;
  outcome: string;
  path: Edge[];
  target: string | null;
  terminal: string | null;
  reset: boolean;
};
type Group = { matchup: Matchup; jobs: Job[]; statePaths: Map<string, Edge[]> };
const edgeKey = (state: string, move: string, outcome: string) => `${state}/${move}/${outcome}`;
const pathKey = (edge: Edge) => `${edge.move}.${edge.outcome}`;

// Enumerate the complete union of reachable authored edges, retaining one shortest witness per edge.
const candidates = new Map<string, Group>();
const allEdges = new Set<string>();
const allStates = new Set<string>();
for (const matchup of matchups) {
  const jobs = new Map<string, Job>();
  const statePaths = new Map<string, Edge[]>();
  const queue = [{ state: scenario.start_state, path: [] as Edge[] }];
  const seen = new Set<string>();
  while (queue.length) {
    const current = queue.shift()!;
    if (seen.has(current.state)) continue;
    seen.add(current.state);
    allStates.add(current.state);
    statePaths.set(current.state, current.path);
    for (const move of offered(kb, current.state, matchup))
      for (const outcome of move.outcomes) {
        const result = step(kb, current.state, move.id, matchup, { forcedOutcome: outcome.key });
        const target =
          "state" in result.next
            ? result.next.state
            : "reset" in result.next
              ? result.next.reset
              : null;
        const key = edgeKey(current.state, move.id, outcome.key);
        allEdges.add(key);
        jobs.set(key, {
          state: current.state,
          move: move.id,
          outcome: outcome.key,
          path: current.path,
          target,
          terminal: "terminal" in result.next ? result.next.terminal : null,
          reset: "reset" in result.next,
        });
        if (target !== null)
          queue.push({
            state: target,
            path: [...current.path, { move: move.id, outcome: outcome.key }],
          });
      }
  }
  if (jobs.size > 0)
    candidates.set(JSON.stringify(matchup), { matchup, jobs: [...jobs.values()], statePaths });
}

// Greedy set cover keeps the browser work bounded while preserving every union edge.
const uncovered = new Set(allEdges);
const groups: Group[] = [];
while (uncovered.size > 0) {
  let chosen: Group | undefined;
  let best = 0;
  for (const candidate of candidates.values()) {
    const count = candidate.jobs.filter((job) =>
      uncovered.has(edgeKey(job.state, job.move, job.outcome)),
    ).length;
    if (count > best) {
      chosen = candidate;
      best = count;
    }
  }
  if (chosen === undefined || best === 0)
    throw new Error("No matchup witness for remaining authored edges");
  const jobs = chosen.jobs.filter((job) =>
    uncovered.delete(edgeKey(job.state, job.move, job.outcome)),
  );
  groups.push({ matchup: chosen.matchup, jobs, statePaths: chosen.statePaths });
}

type TraitFlip = {
  side: "ball_handler" | "on_ball_defender";
  state: string;
  trait: (typeof matchupTraits)[number];
  before: Matchup;
  after: Matchup;
  path: Edge[];
  beforeSignature: string;
  afterSignature: string;
};
const signature = (state: string, matchup: Matchup) =>
  JSON.stringify(
    offered(kb, state, matchup).map((move) => ({
      id: move.id,
      outcomes: move.outcomes.map((outcome) => ({
        key: outcome.key,
        tier: resolveTier(kb, move.id, outcome.key, matchup, state) ?? "only outcome",
      })),
    })),
  );
const traitFlips: TraitFlip[] = [];
for (const matchup of matchups) {
  const source = candidates.get(JSON.stringify(matchup));
  if (source === undefined) continue;
  for (const trait of matchupTraits) {
    const values = trait === "shooting_threat" ? (["none", "streaky", "reliable"] as const) : edges;
    for (const value of values) {
      if (value === matchup[trait]) continue;
      const after = { ...matchup, [trait]: value } as Matchup;
      const target = candidates.get(JSON.stringify(after));
      if (target === undefined) continue;
      for (const [state, path] of source.statePaths) {
        const role = kb.states.get(state)!.decider;
        if (!target.statePaths.has(state)) continue;
        const beforeSignature = signature(state, matchup);
        const afterSignature = signature(state, after);
        if (
          beforeSignature === afterSignature ||
          traitFlips.some((flip) => flip.side === role && flip.trait === trait)
        )
          continue;
        traitFlips.push({
          side: role,
          state,
          trait,
          before: matchup,
          after,
          path,
          beforeSignature,
          afterSignature,
        });
        break;
      }
    }
  }
}

const errorsOn = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
};

async function setMatchup(page: Page, matchup: Matchup) {
  await page.locator("[data-panel-toggle='matchup']").click({ force: true });
  for (const key of matchupTraits) {
    const field = page.locator(`[data-matchup-trait='${key}']`);
    const activeValue = await field.locator(".is-active").getAttribute("data-trait-value");
    const value = matchup[key];
    if (activeValue !== value) await field.locator(`[data-trait-value='${value}']`).click();
  }
  const activeScouting = await page
    .locator("[data-scouting].is-active")
    .getAttribute("data-scouting");
  if (activeScouting !== matchup.scouted_strong_hand)
    await page.locator(`[data-scouting='${matchup.scouted_strong_hand}']`).click();
  await page.locator("[data-panel-toggle='matchup']").click({ force: true });
}

async function play(page: Page, edge: Edge) {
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

async function moveToPath(page: Page, currentPath: Edge[], nextPath: Edge[]) {
  let common = 0;
  while (
    common < currentPath.length &&
    common < nextPath.length &&
    pathKey(currentPath[common]!) === pathKey(nextPath[common]!)
  )
    common++;
  if (common < currentPath.length) {
    await page.locator(`[data-breadcrumb-index='${common}']`).click();
  }
  const path = currentPath.slice(0, common);
  for (const edge of nextPath.slice(common)) {
    await play(page, edge);
    path.push(edge);
  }
  return path;
}

async function runGroup(page: Page, group: Group, jobs = group.jobs) {
  const errors = errorsOn(page);
  await page.goto(explorerUrl);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.waitForFunction(() => window.__bce !== undefined, undefined, { timeout: 5000 });
  await page.evaluate(() => window.__bce!.clock.manual());
  await setMatchup(page, group.matchup);
  let currentPath: Edge[] = [];
  const results = [];
  for (const job of jobs) {
    currentPath = await moveToPath(page, currentPath, job.path);
    expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: job.state });
    const sourceHash = await page.evaluate(() => window.__bce!.frameHash());
    const framesBefore = await page.evaluate(() => window.__bce!.clock.frames());
    await play(page, { move: job.move, outcome: job.outcome });
    expect(await page.evaluate(() => window.__bce!.clock.frames())).toBeGreaterThan(framesBefore);
    expect(await page.evaluate(() => window.__bce!.current())).toEqual(
      job.terminal === null ? { state: job.target } : { terminal: job.terminal },
    );
    await page.locator(`[data-breadcrumb-index='${job.path.length}']`).click();
    expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: job.state });
    expect(await page.evaluate(() => window.__bce!.frameHash())).toBe(sourceHash);
    currentPath = job.path;
    results.push({
      state: job.state,
      move: job.move,
      outcome: job.outcome,
      target: job.target,
      terminal: job.terminal,
      reset: job.reset,
      side: kb.moves.get(job.move)!.side,
    });
  }
  expect(errors).toEqual([]);
  return results;
}

async function domSignature(page: Page) {
  return page.evaluate(() =>
    JSON.stringify(
      [...document.querySelectorAll<HTMLButtonElement>("[data-move-id]")].map((button) => ({
        id: button.dataset.moveId,
        outcomes: [...button.querySelectorAll<HTMLElement>("[data-outcome-key]")].map((chip) => ({
          key: chip.dataset.outcomeKey,
          tier: chip.querySelector("em")?.textContent?.trim(),
        })),
      })),
    ),
  );
}

async function verifyTraitFlips(page: Page) {
  const errors = errorsOn(page);
  const selected: TraitFlip[] = [];
  for (const side of ["ball_handler", "on_ball_defender"] as const) {
    const flips = traitFlips.filter((flip) => flip.side === side);
    const byTrait = new Map<string, TraitFlip>();
    for (const flip of flips) if (!byTrait.has(flip.trait)) byTrait.set(flip.trait, flip);
    expect(
      byTrait.size,
      `${side} has three distinct observable trait flips`,
    ).toBeGreaterThanOrEqual(3);
    selected.push(...[...byTrait.values()].slice(0, 3));
  }
  const rows = [];
  for (const flip of selected) {
    await page.goto(explorerUrl);
    await page.locator("#app[data-ready='true']").waitFor();
    await page.waitForFunction(() => window.__bce !== undefined, undefined, { timeout: 5000 });
    await page.evaluate(() => window.__bce!.clock.manual());
    await setMatchup(page, flip.before);
    let current: Edge[] = [];
    current = await moveToPath(page, current, flip.path);
    expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: flip.state });
    const before = await domSignature(page);
    expect(JSON.parse(before)).toEqual(JSON.parse(flip.beforeSignature));
    await setMatchup(page, flip.after);
    const after = await domSignature(page);
    expect(JSON.parse(after)).toEqual(JSON.parse(flip.afterSignature));
    rows.push({
      side: flip.side,
      state: flip.state,
      trait: flip.trait,
      before: flip.before,
      after: flip.after,
      beforeButtonsAndTiers: JSON.parse(before),
      afterButtonsAndTiers: JSON.parse(after),
      witness: flip.path,
    });
  }
  expect(errors).toEqual([]);
  return rows;
}

test("smoke: one non-default matchup and a short multi-edge witness group", async ({ page }) => {
  test.skip(process.env.CRAWL_SMOKE !== "1", "Set CRAWL_SMOKE=1 for bounded integration smoke");
  test.setTimeout(180_000);
  const group = groups.find(
    (item) =>
      JSON.stringify(item.matchup) !== JSON.stringify(defaultMatchup) && item.jobs.length >= 3,
  );
  expect(group, "a non-default matchup with multiple edges is available").toBeDefined();
  const results = await runGroup(page, group!, group!.jobs.slice(0, 3));
  expect(results).toHaveLength(3);
  const flips = await verifyTraitFlips(page);
  expect(flips.filter((flip) => flip.side === "ball_handler")).toHaveLength(3);
  expect(flips.filter((flip) => flip.side === "on_ball_defender")).toHaveLength(3);
});

test("records a representative forced-outcome browser video", async ({ browser }) => {
  test.skip(process.env.CRAWL_SMOKE !== "1", "Video check runs with the bounded smoke");
  mkdirSync("evidence/explorer", { recursive: true });
  const group = groups.find(
    (item) => JSON.stringify(item.matchup) !== JSON.stringify(defaultMatchup),
  )!;
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: "evidence/explorer/video", size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  const errors = errorsOn(page);
  await page.goto(explorerUrl);
  await page.locator("#app[data-ready='true']").waitFor();
  await page.waitForFunction(() => window.__bce !== undefined, undefined, { timeout: 5000 });
  await page.evaluate(() => window.__bce!.clock.manual());
  await setMatchup(page, group.matchup);
  await moveToPath(page, [], group.jobs[0]!.path);
  const job = group.jobs[0]!;
  expect(await page.evaluate(() => window.__bce!.current())).toEqual({ state: job.state });
  await page.evaluate((key) => window.__bce!.forceNext(key), job.outcome);
  await page.locator(`[data-move-id='${job.move}']`).click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__bce!.clock.runToEnd());
  await page.waitForFunction(
    () => document.querySelector("#app")?.getAttribute("data-animation-state") === "idle",
    undefined,
    { timeout: 3000 },
  );
  expect(errors).toEqual([]);
  const video = page.video();
  await page.close();
  await context.close();
  if (video === null) throw new Error("Playwright video recording did not start");
  await video.saveAs("evidence/explorer/crawler.webm");
});

test("crawler covers every reachable authored state, move and outcome witness", async ({
  page,
}) => {
  test.skip(process.env.CRAWL_SMOKE === "1", "Smoke mode runs the bounded integration test only");
  test.setTimeout(1_800_000);
  mkdirSync("evidence/explorer", { recursive: true });
  console.log(`crawler plan: ${allEdges.size} edges across ${groups.length} matchup groups`);
  const results = [];
  for (const group of groups) {
    results.push(...(await runGroup(page, group)));
    console.log(`crawler progress: ${results.length}/${allEdges.size} edges`);
  }
  const flips = await verifyTraitFlips(page);
  const report = {
    testedRevision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    algorithm:
      "union of reachable (state, move, outcome) edges; greedy matchup set cover; shortest BFS witnesses; UI clicks; breadcrumb rewind",
    edgeCount: allEdges.size,
    reachableStates: [...allStates].sort(),
    resetCount: results.filter((job) => job.reset).length,
    terminalCount: results.filter((job) => job.terminal !== null).length,
    sideCounts: {
      ball_handler: results.filter((job) => job.side === "ball_handler").length,
      on_ball_defender: results.filter((job) => job.side === "on_ball_defender").length,
    },
    traitFlips: flips,
    matchupGroups: groups.map(({ matchup, jobs }) => ({ matchup, edges: jobs.length })),
    jobs: results,
  };
  writeFileSync("evidence/explorer/crawler.json", JSON.stringify(report, null, 2) + "\n");
  expect(new Set(results.map((job) => `${job.state}/${job.move}/${job.outcome}`)).size).toBe(
    allEdges.size,
  );
});
