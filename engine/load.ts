import { readFileSync } from "node:fs";
import { Move, PoseSequence, Scenario, State } from "../schema/index.ts";

export interface Kb {
  scenarios: Map<string, Scenario>;
  states: Map<string, State>;
  moves: Map<string, Move>;
  poses: Map<string, PoseSequence>;
}

export function load(path = "generated/kb.json"): Kb {
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  const input = data as Record<string, unknown>;
  return {
    scenarios: new Map(
      Scenario.array()
        .parse(input.scenarios)
        .map((item) => [item.id, item]),
    ),
    states: new Map(
      State.array()
        .parse(input.states)
        .map((item) => [item.id, item]),
    ),
    moves: new Map(
      Move.array()
        .parse(input.moves)
        .map((item) => [item.id, item]),
    ),
    poses: new Map(
      PoseSequence.array()
        .parse(input.pose_sequences)
        .map((item) => [item.id, item]),
    ),
  };
}
