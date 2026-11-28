import type { Matchup, MatchupCondition, PlayerState, Reads, State } from "./records.ts";

type Cond = Readonly<Record<string, readonly string[] | undefined>>;

// Every listed field's actual value must be in its list. An empty condition holds.
export function holds(cond: Cond | undefined, actual: Readonly<Record<string, unknown>>): boolean {
  if (cond === undefined) return true;
  return Object.entries(cond).every(
    ([k, allowed]) => allowed === undefined || allowed.includes(actual[k] as string),
  );
}

export function playerByRole(state: State, role: PlayerState["role"]): PlayerState | undefined {
  return Object.values(state.players).find((p) => p.role === role);
}

export function readsHold(reads: Reads, state: State): boolean {
  for (const role of ["ball_handler", "on_ball_defender", "off_ball"] as const) {
    const cond = reads[role];
    if (cond === undefined) continue;
    const player = playerByRole(state, role);
    if (player === undefined || !holds(cond, player)) return false;
  }
  return holds(reads.ball, state.ball);
}

export function matchupHolds(cond: MatchupCondition, m: Matchup): boolean {
  return holds(cond, m);
}
