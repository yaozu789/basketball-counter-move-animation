import type { Matchup, Outcome } from "../schema/index.ts";
import type { Kb } from "./load.ts";
import { weight } from "./likelihood.ts";
import { hashSeed, mulberry32 } from "./rng.ts";
import { offered, resolveTier } from "./rules.ts";
import { segmentsFor } from "./timeline.ts";

type Options = { seed: string | number; stepIndex?: number } | { forcedOutcome: string };

export function step(kb: Kb, stateId: string, moveId: string, matchup: Matchup, options: Options) {
  const move = offered(kb, stateId, matchup).find((item) => item.id === moveId);
  if (move === undefined) throw new Error(`move ${moveId} is not offered at ${stateId}`);
  let outcome: Outcome;
  if ("forcedOutcome" in options) {
    const found = move.outcomes.find((item) => item.key === options.forcedOutcome);
    if (found === undefined) throw new Error(`unknown outcome ${options.forcedOutcome}`);
    outcome = found;
  } else {
    const random = mulberry32(hashSeed(options.seed, options.stepIndex ?? 0, stateId, moveId))();
    const weights = move.outcomes.map((item) =>
      weight(resolveTier(kb, moveId, item.key, matchup, stateId)),
    );
    let pick = random * weights.reduce((sum, value) => sum + value, 0);
    let index = 0;
    while (index < weights.length - 1 && pick >= weights[index]!) pick -= weights[index++]!;
    outcome = move.outcomes[index]!;
  }
  const scenario = [...kb.scenarios.values()][0]!;
  const next =
    outcome.next_state !== undefined
      ? { state: outcome.next_state }
      : outcome.terminal !== undefined
        ? { terminal: outcome.terminal }
        : { reset: scenario.start_state };
  return {
    outcome,
    tier: resolveTier(kb, moveId, outcome.key, matchup, stateId),
    next,
    segments: segmentsFor(kb, kb.states.get(stateId)!, move, outcome),
  };
}
