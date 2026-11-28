import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fromData } from "../../engine/from-data.ts";
import { offered } from "../../engine/rules.ts";
import { loadKb } from "../../tools/validate/load.ts";
import { createExplorerSession } from "../../ui/explorer-session.ts";
import type { Matchup, Move, Outcome } from "../../schema/index.ts";

const source = loadKb(resolve(".")).kb;
const kb = fromData({
  scenarios: [...source.scenarios.values()],
  states: [...source.states.values()],
  moves: [...source.moves.values()],
  pose_sequences: [...source.poses.values()],
});
const neutral: Matchup = {
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: "even",
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: { p1: "right" },
};
const edges = ["attacker_edge", "even", "defender_edge"] as const;
const matchupVariants: Matchup[] = [
  neutral,
  ...(
    ["quickness", "size_length", "strength", "strong_hand_handle", "weak_hand_handle"] as const
  ).flatMap((trait) => [
    { ...neutral, [trait]: "attacker_edge" } as Matchup,
    { ...neutral, [trait]: "defender_edge" } as Matchup,
  ]),
];

interface TwoMovePath {
  readonly startState: string;
  readonly intermediateState: string;
  readonly initialMatchup: Matchup;
  readonly changedMatchup: Matchup;
  readonly firstMove: Move;
  readonly firstOutcome: Outcome;
  readonly secondMove: Move;
  readonly secondOutcome: Outcome;
}

function findTwoMovePath(invalidateSecond: boolean): TwoMovePath {
  const startState = [...kb.scenarios.values()][0]!.start_state;
  for (const start of kb.states.values())
    for (const initialMatchup of matchupVariants)
      for (const changedMatchup of matchupVariants) {
        if (initialMatchup === changedMatchup) continue;
        for (const firstMove of offered(kb, start.id, initialMatchup)) {
          if (!offered(kb, start.id, changedMatchup).some((move) => move.id === firstMove.id))
            continue;
          for (const firstOutcome of firstMove.outcomes) {
            const intermediateState =
              firstOutcome.next_state ?? (firstOutcome.reset === undefined ? null : startState);
            if (intermediateState === null) continue;
            const secondMoves = offered(kb, intermediateState, initialMatchup);
            const changedSecondMoves = offered(kb, intermediateState, changedMatchup);
            const hasLegalSecondMove = secondMoves.some((move) =>
              changedSecondMoves.some((candidate) => candidate.id === move.id),
            );
            if (invalidateSecond ? hasLegalSecondMove : !hasLegalSecondMove) continue;
            const secondMove = invalidateSecond
              ? secondMoves.find(
                  (move) => !changedSecondMoves.some((candidate) => candidate.id === move.id),
                )
              : secondMoves.find((move) =>
                  changedSecondMoves.some((candidate) => candidate.id === move.id),
                );
            if (secondMove === undefined) continue;
            return {
              startState: start.id,
              intermediateState,
              initialMatchup,
              changedMatchup,
              firstMove,
              firstOutcome,
              secondMove,
              secondOutcome: secondMove.outcomes[0]!,
            };
          }
        }
      }
  throw new Error(`No ${invalidateSecond ? "invalidated" : "stable"} two-move path found`);
}

function matchingSession(predicate: (move: Move, outcome: Outcome) => boolean) {
  for (const state of kb.states.values()) {
    for (const quickness of edges)
      for (const size_length of edges)
        for (const strength of edges)
          for (const strong_hand_handle of edges)
            for (const weak_hand_handle of edges)
              for (const shooting_threat of ["none", "streaky", "reliable"] as const)
                for (const scouted_strong_hand of ["known", "unknown"] as const) {
                  const matchup: Matchup = {
                    ...neutral,
                    quickness,
                    size_length,
                    strength,
                    strong_hand_handle,
                    weak_hand_handle,
                    shooting_threat,
                    scouted_strong_hand,
                  };
                  for (const move of offered(kb, state.id, matchup)) {
                    const outcome = move.outcomes.find((item) => predicate(move, item));
                    if (outcome !== undefined)
                      return {
                        session: createExplorerSession(kb, { stateId: state.id, matchup, seed: 1 }),
                        move,
                        outcome,
                      };
                  }
                }
  }
  throw new Error("No matching offered outcome found");
}

describe("explorer session", () => {
  it("replays seeded selections and exposes authored move and tier provenance", () => {
    const start = [...kb.scenarios.values()][0]!.start_state;
    const moveId = offered(kb, start, neutral)[0]!.id;
    const first = createExplorerSession(kb, { matchup: neutral, seed: "same" });
    const replay = createExplorerSession(kb, { matchup: neutral, seed: "same" });

    expect(first.getSnapshot().offered.map((move) => move.id)).toContain(moveId);
    const a = first.select(moveId);
    const b = replay.select(moveId);
    expect([a.outcome.key, a.tier]).toEqual([b.outcome.key, b.tier]);
    expect(first.getSnapshot().offered[0]!.outcomes[0]).toHaveProperty("claims");
    first.completePlayback();
    replay.completePlayback();
    expect(first.getSnapshot().stateId).toBe(replay.getSnapshot().stateId);
  });

  it("keeps a tier estimated when an active shift has claims but the base has none", () => {
    const move = kb.moves.get("d-go-vertical")!;
    const changedKb = { ...kb, moves: new Map(kb.moves) };
    changedKb.moves.set(move.id, {
      ...move,
      outcomes: move.outcomes.map((outcome) =>
        outcome.key !== "blocked"
          ? outcome
          : {
              ...outcome,
              likelihood: {
                ...outcome.likelihood!,
                base_claims: [],
                shifts: outcome.likelihood!.shifts.map((shift) => ({
                  ...shift,
                  claims: ["claim-active-shift"],
                })),
              },
            },
      ),
    });
    const matchup: Matchup = { ...neutral, size_length: "defender_edge" };
    const session = createExplorerSession(changedKb, {
      stateId: "w-rim-contest",
      matchup,
      seed: 0,
    });
    const blocked = session
      .getSnapshot()
      .offered.find((choice) => choice.id === move.id)!
      .outcomes.find((outcome) => outcome.key === "blocked")!;

    expect(blocked.claims).toEqual(["claim-active-shift"]);
    expect(blocked.estimated).toBe(true);
  });

  it("uses the same selection path for a forced outcome, and applies a foul reset", () => {
    const { session, move, outcome } = matchingSession(
      (_move, item) => item.reset === "defensive_foul",
    );
    const result = session.select(move.id, { forcedOutcome: outcome.key });
    expect(result.outcome.key).toBe(outcome.key);
    const next = session.completePlayback();
    expect(next.stateId).toBe([...kb.scenarios.values()][0]!.start_state);
    expect(next.terminal).toBeNull();
    expect(next.breadcrumbs).toHaveLength(2);
  });

  it("offers no moves after a terminal outcome", () => {
    const { session, move, outcome } = matchingSession(
      (_move, item) => item.terminal !== undefined,
    );
    session.select(move.id, { forcedOutcome: outcome.key });
    const terminal = session.completePlayback();
    expect(terminal.terminal).toBe(outcome.terminal);
    expect(terminal.stateId).toBeNull();
    expect(terminal.offered).toEqual([]);
  });

  it("rewinds to the saved end frame and replaces the abandoned branch", () => {
    const session = createExplorerSession(kb, { matchup: neutral, seed: 4 });
    const firstMove = session.getSnapshot().offered[0]!;
    session.select(firstMove.id, { forcedOutcome: firstMove.outcomes[0]!.key });
    const firstNode = session.completePlayback();
    const frameTime = firstNode.frameTimeMs;
    const secondMove = firstNode.offered[0]!;
    session.select(secondMove.id, { forcedOutcome: secondMove.outcomes[0]!.key });
    session.completePlayback();

    const rewound = session.rewind(1);
    expect(rewound.stateId).toBe(firstNode.stateId);
    expect(rewound.frameTimeMs).toBe(frameTime);
    expect(rewound.segments?.at(-1)?.t1).toBe(frameTime);
    const replacement =
      rewound.offered.find((move) => move.id !== secondMove.id) ?? rewound.offered[0]!;
    session.select(replacement.id, { forcedOutcome: replacement.outcomes[0]!.key });
    const branch = session.completePlayback();
    expect(branch.breadcrumbs).toHaveLength(3);
    expect(branch.breadcrumbs[1]!.stateId).toBe(firstNode.stateId);
    expect(branch.breadcrumbs[2]!.moveId).toBe(replacement.id);
    expect(branch.breadcrumbs.at(-1)!.stateId).toBeDefined();
  });

  it("trims at an invalidated move and returns the legal prefix frame and offers", () => {
    const path = findTwoMovePath(true);
    const session = createExplorerSession(kb, {
      stateId: path.startState,
      matchup: path.initialMatchup,
      seed: 5,
    });
    session.select(path.firstMove.id, { forcedOutcome: path.firstOutcome.key });
    const firstResult = session.getSnapshot().playback!.result;
    session.completePlayback();
    session.select(path.secondMove.id, { forcedOutcome: path.secondOutcome.key });
    session.completePlayback();

    const changed = session.setMatchup(path.changedMatchup);
    expect(changed.stateId).toBe(path.intermediateState);
    expect(changed.breadcrumbs).toHaveLength(2);
    expect(changed.breadcrumbs[1]!.moveId).toBe(path.firstMove.id);
    expect(changed.breadcrumbs[1]!.outcomeKey).toBe(path.firstOutcome.key);
    expect(changed.segments).toEqual(firstResult.segments);
    expect(changed.frameTimeMs).toBe(firstResult.segments.at(-1)!.t1);
    expect(changed.offered.map((move) => move.id)).toEqual(
      offered(kb, path.intermediateState, path.changedMatchup).map((move) => move.id),
    );
  });

  it("keeps legal recorded outcomes and does not restore an abandoned tail after rewind", () => {
    const path = findTwoMovePath(false);
    const session = createExplorerSession(kb, {
      stateId: path.startState,
      matchup: path.initialMatchup,
      seed: 6,
    });
    session.select(path.firstMove.id, { forcedOutcome: path.firstOutcome.key });
    session.completePlayback();
    session.select(path.secondMove.id, { forcedOutcome: path.secondOutcome.key });
    session.completePlayback();

    const changed = session.setMatchup(path.changedMatchup);
    expect(changed.breadcrumbs.map((crumb) => crumb.outcomeKey)).toEqual([
      null,
      path.firstOutcome.key,
      path.secondOutcome.key,
    ]);
    expect(changed.stateId).toBe(changed.breadcrumbs[2]!.stateId);

    const rewound = session.rewind(1);
    expect(rewound.breadcrumbs).toHaveLength(2);
    const afterMatchupChange = session.setMatchup(path.initialMatchup);
    expect(afterMatchupChange.breadcrumbs).toHaveLength(2);
    expect(afterMatchupChange.stateId).toBe(path.intermediateState);
    expect(afterMatchupChange.breadcrumbs.at(-1)!.outcomeKey).toBe(path.firstOutcome.key);
  });

  it("recomputes available moves after a trait change using engine rules", () => {
    const state = [...kb.states.values()].find((item) => {
      const ids = offered(kb, item.id, neutral)
        .map((move) => move.id)
        .join("|");
      const changed = offered(kb, item.id, { ...neutral, quickness: "attacker_edge" })
        .map((move) => move.id)
        .join("|");
      return ids !== changed;
    })!;
    const session = createExplorerSession(kb, { stateId: state.id, matchup: neutral, seed: 0 });
    const nextMatchup: Matchup = { ...neutral, quickness: "attacker_edge" };
    const updated = session.setMatchup(nextMatchup);
    expect(updated.offered.map((move) => move.id)).toEqual(
      offered(kb, state.id, nextMatchup).map((move) => move.id),
    );
  });
});
