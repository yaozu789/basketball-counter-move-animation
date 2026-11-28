import type { Kb } from "../engine/load.ts";
import { offered, resolveTier } from "../engine/rules.ts";
import { step } from "../engine/step.ts";
import { matchupHolds, type Matchup, type Tier } from "../schema/index.ts";
import type { Segment } from "../engine/timeline.ts";

export interface ExplorerSessionOptions {
  readonly stateId?: string;
  readonly matchup: Matchup;
  readonly seed: string | number;
}

export interface ExplorerOutcomeChoice {
  readonly key: string;
  readonly label: string;
  readonly tier: Tier | null;
  readonly claims: readonly string[];
  readonly estimated: boolean;
}

export interface ExplorerMoveChoice {
  readonly id: string;
  readonly name: string;
  readonly why: string;
  readonly outcomes: readonly ExplorerOutcomeChoice[];
}

export interface ExplorerBreadcrumb {
  readonly index: number;
  readonly stateId: string | null;
  readonly moveId: string | null;
  readonly outcomeKey: string | null;
  readonly label: string;
  readonly frameTimeMs: number;
}

export interface ExplorerPlayback {
  readonly moveId: string;
  readonly outcomeKey: string;
  readonly stateId: string;
  readonly result: ReturnType<typeof step>;
}

export interface ExplorerSnapshot {
  readonly stateId: string | null;
  readonly terminal: string | null;
  readonly matchup: Matchup;
  readonly offered: readonly ExplorerMoveChoice[];
  readonly breadcrumbs: readonly ExplorerBreadcrumb[];
  readonly playback: ExplorerPlayback | null;
  readonly segments: readonly Segment[] | null;
  readonly frameTimeMs: number;
}

export interface ExplorerSession {
  getSnapshot(): ExplorerSnapshot;
  select(moveId: string, options?: { readonly forcedOutcome?: string }): ReturnType<typeof step>;
  completePlayback(): ExplorerSnapshot;
  rewind(breadcrumbIndex: number): ExplorerSnapshot;
  setMatchup(matchup: Matchup): ExplorerSnapshot;
}

interface Node {
  readonly stateId: string | null;
  readonly terminal: string | null;
  readonly moveId: string | null;
  readonly outcomeKey: string | null;
  readonly result: ReturnType<typeof step> | null;
}

export function createExplorerSession(kb: Kb, options: ExplorerSessionOptions): ExplorerSession {
  const scenario = [...kb.scenarios.values()][0]!;
  const nodes: Node[] = [
    {
      stateId: options.stateId ?? scenario.start_state,
      terminal: null,
      moveId: null,
      outcomeKey: null,
      result: null,
    },
  ];
  let cursor = 0;
  let matchup = options.matchup;
  let pending: ExplorerPlayback | null = null;

  const snapshot = (): ExplorerSnapshot => {
    const node = nodes[cursor]!;
    const moveChoices =
      node.stateId === null || node.terminal !== null
        ? []
        : offered(kb, node.stateId, matchup).map((move) => ({
            id: move.id,
            name: move.name,
            why: move.why,
            outcomes: move.outcomes.map((outcome) => {
              const tier = resolveTier(kb, move.id, outcome.key, matchup, node.stateId!);
              const likelihood = outcome.likelihood;
              const claims =
                likelihood === undefined
                  ? []
                  : [
                      ...likelihood.base_claims,
                      ...likelihood.shifts
                        .filter((shift) =>
                          matchupHolds(shift.when, matchup, kb.states.get(node.stateId!)!),
                        )
                        .flatMap((shift) => shift.claims),
                    ];
              return {
                key: outcome.key,
                label: outcome.label,
                tier,
                claims: [...new Set(claims)],
                estimated:
                  tier !== null && likelihood !== undefined && likelihood.base_claims.length === 0,
              };
            }),
          }));
    const breadcrumbs = nodes.slice(0, cursor + 1).map((item, index) => ({
      index,
      stateId: item.stateId,
      moveId: item.moveId,
      outcomeKey: item.outcomeKey,
      label:
        item.moveId === null
          ? (kb.states.get(item.stateId!)?.label ?? "Start")
          : `${kb.moves.get(item.moveId)!.name} · ${kb.moves.get(item.moveId)!.outcomes.find((outcome) => outcome.key === item.outcomeKey)!.label}`,
      frameTimeMs: item.result?.segments.at(-1)?.t1 ?? 0,
    }));
    const result = pending?.result ?? node.result;
    return {
      stateId: node.stateId,
      terminal: node.terminal,
      matchup,
      offered: moveChoices,
      breadcrumbs,
      playback: pending,
      segments: result?.segments ?? null,
      frameTimeMs: pending === null ? (node.result?.segments.at(-1)?.t1 ?? 0) : 0,
    };
  };

  const replaySelectedPath = (nextMatchup: Matchup): void => {
    const selectedPath = nodes.slice(0, cursor + 1);
    const replayed = [selectedPath[0]!];
    for (const saved of selectedPath.slice(1)) {
      const previous = replayed.at(-1)!;
      if (
        previous.stateId === null ||
        previous.terminal !== null ||
        saved.moveId === null ||
        saved.outcomeKey === null ||
        !offered(kb, previous.stateId, nextMatchup).some((move) => move.id === saved.moveId)
      )
        break;

      const result = step(kb, previous.stateId, saved.moveId, nextMatchup, {
        forcedOutcome: saved.outcomeKey,
      });
      const target = result.next.state ?? ("reset" in result.next ? scenario.start_state : null);
      replayed.push({
        stateId: target,
        terminal: "terminal" in result.next ? result.next.terminal : null,
        moveId: saved.moveId,
        outcomeKey: saved.outcomeKey,
        result,
      });
    }
    nodes.splice(0, nodes.length, ...replayed);
    cursor = replayed.length - 1;
  };

  return {
    getSnapshot: snapshot,
    select(moveId, selection = {}) {
      if (pending !== null) throw new Error("playback must complete before selecting another move");
      if (cursor < nodes.length - 1) nodes.splice(cursor + 1);
      const result = step(
        kb,
        nodes[cursor]!.stateId!,
        moveId,
        matchup,
        selection.forcedOutcome === undefined
          ? { seed: options.seed, stepIndex: cursor }
          : { forcedOutcome: selection.forcedOutcome },
      );
      pending = {
        moveId,
        outcomeKey: result.outcome.key,
        stateId: nodes[cursor]!.stateId!,
        result,
      };
      return result;
    },
    completePlayback() {
      if (pending === null) throw new Error("there is no playback to complete");
      const { result, moveId, outcomeKey } = pending;
      const target = result.next.state ?? ("reset" in result.next ? scenario.start_state : null);
      nodes.splice(cursor + 1);
      nodes.push({
        stateId: target,
        terminal: "terminal" in result.next ? result.next.terminal : null,
        moveId,
        outcomeKey,
        result,
      });
      cursor += 1;
      pending = null;
      return snapshot();
    },
    rewind(breadcrumbIndex) {
      if (pending !== null) pending = null;
      if (
        !Number.isInteger(breadcrumbIndex) ||
        breadcrumbIndex < 0 ||
        breadcrumbIndex >= nodes.length
      )
        throw new Error(`unknown breadcrumb ${breadcrumbIndex}`);
      cursor = breadcrumbIndex;
      return snapshot();
    },
    setMatchup(nextMatchup) {
      matchup = nextMatchup;
      pending = null;
      replaySelectedPath(nextMatchup);
      return snapshot();
    },
  };
}
