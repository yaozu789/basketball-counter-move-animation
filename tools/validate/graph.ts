import { TERMINAL_VALUE, type Move, type Outcome, type Value } from "../../schema/index.ts";
import type { Finding, Severity } from "./findings.ts";
import { scenarioOf, type Kb } from "./load.ts";

export type Decider = Move["side"];

export function other(side: Decider): Decider {
  return side === "ball_handler" ? "on_ball_defender" : "ball_handler";
}

export function startStateId(kb: Kb): string | undefined {
  return scenarioOf(kb)?.start_state;
}

/** Where an outcome leads: a state id, or null when the possession ends. Resets go to the start. */
export function targetOf(kb: Kb, o: Outcome): string | null {
  if (o.next_state !== undefined) return o.next_state;
  if (o.reset !== undefined) return startStateId(kb) ?? null;
  return null;
}

export function movesFrom(kb: Kb, stateId: string): Move[] {
  return [...kb.moves.values()].filter((m) => m.from_states.includes(stateId));
}

/** Value of an outcome for the side that made the move; null for non-terminal outcomes. */
export function valueForMover(move: Move, o: Outcome): Value | null {
  let offense: Value | null = null;
  if (o.terminal !== undefined) offense = TERMINAL_VALUE[o.terminal];
  else if (o.reset === "defensive_foul") offense = "good";
  if (offense === null || move.side === "ball_handler") return offense;
  return offense === "good" ? "bad" : offense === "bad" ? "good" : "neutral";
}

export function finding(
  kb: Kb,
  validator: string,
  severity: Severity,
  record: string | null,
  message: string,
): Finding {
  const at = record === null ? undefined : kb.where.get(record);
  return { validator, severity, record, file: at?.file ?? null, line: at?.line ?? null, message };
}

/** States reachable from the start over every outcome, ignoring matchup. */
export function reachable(kb: Kb): Set<string> {
  const start = startStateId(kb);
  const seen = new Set<string>();
  if (start === undefined) return seen;
  const queue = [start];
  while (queue.length > 0) {
    const s = queue.pop()!;
    if (seen.has(s)) continue;
    seen.add(s);
    for (const m of movesFrom(kb, s)) {
      for (const o of m.outcomes) {
        const t = targetOf(kb, o);
        if (t !== null && !seen.has(t)) queue.push(t);
      }
    }
  }
  return seen;
}
