import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type {
  Matchup,
  MatchupCondition,
  Move,
  Outcome,
  Reads,
  State,
  Tier,
} from "../../schema/index.ts";
import { loadKb } from "../../tools/validate/load.ts";
import { load } from "../../engine/load.ts";
import { fromData } from "../../engine/from-data.ts";
import { offered, resolveTier } from "../../engine/rules.ts";
import { step } from "../../engine/step.ts";
import type { Kb } from "../../engine/load.ts";

const roots = [".", "tests/fixtures/good/minimal", "tests/fixtures/good/three-player"];
const edges = ["attacker_edge", "even", "defender_edge"] as const;
const threats = ["none", "streaky", "reliable"] as const;
const matchups: Matchup[] = [];
for (const quickness of edges)
  for (const size_length of edges)
    for (const strength of edges)
      for (const strong_hand_handle of edges)
        for (const weak_hand_handle of edges)
          for (const shooting_threat of threats)
            for (const scouted_strong_hand of ["known", "unknown"] as const)
              matchups.push({
                quickness,
                size_length,
                strength,
                strong_hand_handle,
                weak_hand_handle,
                shooting_threat,
                scouted_strong_hand,
                strong_hand: {},
              });

function conditionHolds(condition: object | undefined, actual: object): boolean {
  if (condition === undefined) return true;
  return Object.entries(condition).every(([field, choices]) =>
    (choices as string[]).includes((actual as Record<string, string>)[field]!),
  );
}

function referenceReads(reads: Reads, state: State): boolean {
  for (const role of ["ball_handler", "on_ball_defender", "off_ball"] as const) {
    const condition = reads[role];
    if (condition === undefined) continue;
    const player = Object.values(state.players).find((candidate) => candidate.role === role);
    if (player === undefined || !conditionHolds(condition, player)) return false;
  }
  return conditionHolds(reads.ball, state.ball);
}

function referenceMatchup(condition: MatchupCondition, matchup: Matchup, state: State): boolean {
  const ball_hand_handle =
    state.ball.hand === "strong" ? matchup.strong_hand_handle : matchup.weak_hand_handle;
  return conditionHolds(condition, { ...matchup, ball_hand_handle });
}

function referenceOffered(kb: Kb, state: State, matchup: Matchup): Move[] {
  return [...kb.moves.values()].filter(
    (move) =>
      move.from_states.includes(state.id) &&
      move.side === state.decider &&
      referenceReads(move.reads, state) &&
      referenceMatchup(move.matchup, matchup, state),
  );
}

function referenceTier(move: Move, outcome: Outcome, matchup: Matchup, state: State): Tier | null {
  if (move.outcomes.length === 1 || outcome.likelihood === undefined) return null;
  const tiers: Tier[] = ["rare", "unlikely", "even", "likely"];
  let tierIndex = tiers.indexOf(outcome.likelihood.base);
  for (const shift of outcome.likelihood.shifts)
    if (referenceMatchup(shift.when, matchup, state)) tierIndex += shift.step;
  return tiers[Math.max(0, Math.min(3, tierIndex))]!;
}
const kbs = [
  ...roots.map((root) => ({ name: root, kb: loadKb(resolve(root)).kb })),
  { name: "generated/kb.json", kb: load("generated/kb.json") },
];

it("loads parsed JSON through the browser-safe entry point", () => {
  const data: unknown = JSON.parse(readFileSync("generated/kb.json", "utf8"));
  expect(fromData(data)).toEqual(load("generated/kb.json"));
});

function reachable(kb: Kb, matchup: (typeof matchups)[number]) {
  const seen = new Set<string>();
  const queue = [[...kb.scenarios.values()][0]!.start_state];
  while (queue.length) {
    const id = queue.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const move of offered(kb, id, matchup))
      for (const outcome of move.outcomes) {
        const next =
          outcome.next_state ?? (outcome.reset ? [...kb.scenarios.values()][0]!.start_state : null);
        if (next !== null) queue.push(next);
      }
  }
  return seen;
}

function witnessPath(
  kb: Kb,
  openerId: string,
  matchup: (typeof matchups)[number],
): string[] | null {
  const start = [...kb.scenarios.values()][0]!.start_state;
  function walk(
    id: string,
    visited: Set<string>,
    sides: string[],
    path: string[],
  ): string[] | null {
    for (const move of offered(kb, id, matchup)) {
      if (id === start && path.length === 0 && move.id !== openerId) continue;
      for (const outcome of move.outcomes) {
        const nextSides = [...sides, move.side];
        const turns = nextSides.filter(
          (side, index) => index === 0 || side !== nextSides[index - 1],
        ).length;
        const nextPath = [...path, `${move.id}.${outcome.key}`];
        const next = outcome.next_state ?? (outcome.reset ? start : null);
        if (next === null || next === start) {
          if (turns >= 4) return nextPath;
          continue;
        }
        if (visited.has(next)) continue;
        const found = walk(next, new Set([...visited, next]), nextSides, nextPath);
        if (found) return found;
      }
    }
    return null;
  }
  return walk(start, new Set([start]), [], []);
}

describe("generated knowledge", () => {
  it("loads the validator output with the same typed states, moves and poses", () => {
    const validator = kbs[0]!.kb;
    const generated = kbs.at(-1)!.kb;
    expect([...generated.states]).toEqual([...validator.states]);
    expect([...generated.moves]).toEqual([...validator.moves]);
    expect([...generated.poses]).toEqual([...validator.poses]);
  });
});

describe("engine rules", () => {
  it("matches the independent reference rules for every reachable state and matchup", () => {
    let states = 0;
    let triples = 0;
    for (const { kb } of kbs)
      for (const matchup of matchups)
        for (const id of reachable(kb, matchup)) {
          const state = kb.states.get(id)!;
          const actual = offered(kb, id, matchup);
          expect(actual.map((m) => m.id)).toEqual(
            referenceOffered(kb, state, matchup).map((m) => m.id),
          );
          states++;
          for (const move of actual)
            for (const outcome of move.outcomes) {
              expect(resolveTier(kb, move.id, outcome.key, matchup, id)).toBe(
                referenceTier(move, outcome, matchup, state),
              );
              triples++;
            }
        }
    console.log(
      `rules parity: ${matchups.length} matchups, ${states} reachable state-matchups, ${triples} outcome triples`,
    );
  });

  it("pins named outcomes and ball_hand_handle for strong, weak and both", () => {
    const original = kbs[0]!.kb;
    const stateId = "w-drive-weak";
    const matchup: Matchup = {
      ...matchups[0]!,
      quickness: "even",
      strong_hand_handle: "attacker_edge",
      weak_hand_handle: "defender_edge",
    };
    for (const [hand, offeredMove, stealTier] of [
      ["strong", false, "unlikely"],
      ["weak", true, "even"],
      ["both", true, "even"],
    ] as const) {
      const state = structuredClone(original.states.get(stateId)!);
      state.ball.hand = hand;
      const kb = { ...original, states: new Map(original.states).set(stateId, state) };
      expect(offered(kb, stateId, matchup).some((move) => move.id === "d-swipe-same-side")).toBe(
        offeredMove,
      );
      expect(
        referenceOffered(kb, state, matchup).some((move) => move.id === "d-swipe-same-side"),
      ).toBe(offeredMove);
      expect(resolveTier(kb, "d-swipe-same-side", "steal", matchup, stateId)).toBe(stealTier);
      expect(
        referenceTier(
          kb.moves.get("d-swipe-same-side")!,
          kb.moves.get("d-swipe-same-side")!.outcomes[0]!,
          matchup,
          state,
        ),
      ).toBe(stealTier);
    }
    const weak = {
      ...matchup,
      quickness: "attacker_edge" as const,
      weak_hand_handle: "even" as const,
    };
    expect(resolveTier(original, "d-swipe-same-side", "steal", weak, stateId)).toBe("rare");
    const quick = { ...matchup, quickness: "defender_edge" as const };
    expect(resolveTier(original, "d-swipe-same-side", "steal", quick, stateId)).toBe("likely");
    expect(
      resolveTier(
        original,
        "d-swipe-same-side",
        "foul",
        { ...matchup, quickness: "attacker_edge" },
        stateId,
      ),
    ).toBe("even");
  });

  it("stacks matching shifts and clamps at both ends", () => {
    const original = kbs[0]!.kb;
    const move = [...original.moves.values()].find((m) => m.outcomes.some((o) => o.likelihood))!;
    const outcome = move.outcomes.find((o) => o.likelihood)!;
    const kb = { ...original, moves: new Map(original.moves) };
    const copied = structuredClone(move);
    copied.outcomes = copied.outcomes.map((o) =>
      o.key === outcome.key
        ? {
            ...o,
            likelihood: {
              base: "even" as const,
              base_claims: [],
              shifts: [
                { when: { quickness: ["even" as const] }, step: 1 as const, claims: [] },
                { when: { quickness: ["even" as const] }, step: 1 as const, claims: [] },
                { when: { strength: ["even" as const] }, step: -1 as const, claims: [] },
              ],
            },
          }
        : o,
    );
    kb.moves.set(move.id, copied);
    const matchup = { ...matchups[0]!, quickness: "even" as const, strength: "even" as const };
    expect(resolveTier(kb, move.id, outcome.key, matchup, move.from_states[0]!)).toBe("likely");
    copied.outcomes[0]!.likelihood = {
      base: "rare",
      base_claims: [],
      shifts: Array(4).fill({ when: { quickness: ["even"] }, step: -1, claims: [] }),
    };
    expect(resolveTier(kb, move.id, copied.outcomes[0]!.key, matchup, move.from_states[0]!)).toBe(
      "rare",
    );
  });
});

describe("steps, crawler and timeline invariants", () => {
  it("forces outcomes, rejects ineligible moves, replays seeds and covers every edge", () => {
    let triples = 0;
    for (const { kb } of kbs)
      for (const matchup of matchups)
        for (const id of reachable(kb, matchup)) {
          const moves = offered(kb, id, matchup);
          const forbidden = [...kb.moves.values()].find((move) => !moves.includes(move));
          if (forbidden)
            expect(() => step(kb, id, forbidden.id, matchup, { seed: 1, stepIndex: 0 })).toThrow();
          for (const move of moves) {
            const seeded = step(kb, id, move.id, matchup, { seed: "possession", stepIndex: 2 });
            expect(JSON.stringify(seeded)).toBe(
              JSON.stringify(step(kb, id, move.id, matchup, { seed: "possession", stepIndex: 2 })),
            );
            for (const outcome of move.outcomes) {
              const result = step(kb, id, move.id, matchup, { forcedOutcome: outcome.key });
              expect(result.outcome.key).toBe(outcome.key);
              const target =
                outcome.next_state ??
                (outcome.reset ? [...kb.scenarios.values()][0]!.start_state : id);
              expect(result.next).toEqual(
                outcome.next_state
                  ? { state: target }
                  : outcome.reset
                    ? { reset: target }
                    : { terminal: outcome.terminal },
              );
              const [attempt, resolution] = result.segments;
              expect(attempt.part).toBe("attempt");
              expect(resolution.part).toBe("resolution");
              expect(attempt.t0).toBe(0);
              expect(attempt.t1).toBe(resolution.t0);
              expect(resolution.t1).toBeGreaterThan(resolution.t0);
              expect(attempt.anchors.end).toEqual(attempt.anchors.start);
              expect(attempt.anchors.start).toEqual(kb.states.get(id)!.players);
              expect(attempt.ball.start).toEqual(kb.states.get(id)!.ball);
              expect(attempt.ball.end).toEqual(kb.states.get(id)!.ball);
              expect(resolution.anchors.start).toEqual(kb.states.get(id)!.players);
              expect(resolution.ball.start).toEqual(kb.states.get(id)!.ball);
              expect(resolution.anchors.end).toEqual(kb.states.get(target)!.players);
              expect(resolution.ball.end).toEqual(kb.states.get(target)!.ball);
              for (const segment of result.segments) {
                expect(kb.moves.get(segment.move)?.side).toBe(segment.side);
                expect(Object.keys(segment.tracks).sort()).toEqual(
                  [...kb.scenarios.values()][0]!.players.map((p) => p.id).sort(),
                );
                for (const keys of [...Object.values(segment.tracks), segment.ballTrack]) {
                  expect(keys[0]!.t).toBe(segment.t0);
                  expect(keys.at(-1)!.t).toBe(segment.t1);
                  for (let i = 1; i < keys.length; i++)
                    expect(keys[i]!.t).toBeGreaterThan(keys[i - 1]!.t);
                }
              }
              triples++;
            }
          }
        }
    console.log(
      `crawler: ${matchups.length} matchups, ${triples} reachable outcome triples across ${kbs.length} knowledge sets`,
    );
    expect(triples).toBeGreaterThan(0);
  }, 60_000);

  it("snapshots every authored branch witness path", () => {
    const { kb } = kbs[0]!;
    const start = [...kb.scenarios.values()][0]!.start_state;
    const openers = [...kb.moves.values()].filter(
      (move) => move.branch !== undefined && move.from_states.includes(start),
    );
    expect(openers.length).toBeGreaterThan(0);
    for (const opener of openers) {
      const witness = matchups
        .map((matchup) => ({ matchup, path: witnessPath(kb, opener.id, matchup) }))
        .find((item) => item.path !== null);
      expect(
        witness,
        `no single matchup permits a four-turn witness path for ${opener.branch}`,
      ).toBeDefined();
      const { matchup, path } = witness!;
      let id = [...kb.scenarios.values()][0]!.start_state;
      const timeline = [];
      for (const edge of path!) {
        const dot = edge.indexOf(".");
        const result = step(kb, id, edge.slice(0, dot), matchup, {
          forcedOutcome: edge.slice(dot + 1),
        });
        timeline.push(result.segments);
        if ("state" in result.next) id = result.next.state;
        else if ("reset" in result.next) id = result.next.reset;
      }
      console.log(`witness ${opener.branch}: ${JSON.stringify(matchup)} via ${path!.join(" -> ")}`);
      expect(timeline).toMatchSnapshot(opener.branch);
    }
  });
});
