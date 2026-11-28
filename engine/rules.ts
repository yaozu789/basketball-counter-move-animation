import { Tier, matchupHolds, readsHold, type Matchup, type Move } from "../schema/index.ts";
import type { Kb } from "./load.ts";

export function offered(kb: Kb, stateId: string, matchup: Matchup): Move[] {
  const state = kb.states.get(stateId);
  if (state === undefined) throw new Error(`unknown state ${stateId}`);
  return [...kb.moves.values()].filter(
    (move) =>
      move.from_states.includes(stateId) &&
      move.side === state.decider &&
      readsHold(move.reads, state) &&
      matchupHolds(move.matchup, matchup, state),
  );
}

export function resolveTier(
  kb: Kb,
  moveId: string,
  outcomeKey: string,
  matchup: Matchup,
  stateId: string,
): (typeof Tier.options)[number] | null {
  const move = kb.moves.get(moveId);
  const outcome = move?.outcomes.find((item) => item.key === outcomeKey);
  const state = kb.states.get(stateId);
  if (move === undefined || outcome === undefined || state === undefined)
    throw new Error(`unknown move, outcome or state: ${moveId}.${outcomeKey} @ ${stateId}`);
  if (move.outcomes.length === 1 || outcome.likelihood === undefined) return null;
  let tierIndex = Tier.options.indexOf(outcome.likelihood.base);
  for (const shift of outcome.likelihood.shifts)
    if (matchupHolds(shift.when, matchup, state)) tierIndex += shift.step;
  return Tier.options[Math.max(0, Math.min(Tier.options.length - 1, tierIndex))]!;
}
