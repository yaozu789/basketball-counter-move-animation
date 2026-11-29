import { describe, expect, it } from "vitest";
import { offered } from "../../engine/rules.ts";
import { load } from "../../engine/load.ts";
import { resolveTier } from "../../engine/rules.ts";
import {
  defaultMatchup,
  defaultMatchupLevels,
  edgeToLevels,
  levelsToEdge,
  levelsToMatchup,
  matchupToLevels,
} from "../../ui/matchup-levels.ts";

describe("matchup-levels", () => {
  it("defaults every compared trait to an even edge", () => {
    expect(defaultMatchup()).toEqual({
      quickness: "even",
      size_length: "even",
      strength: "even",
      strong_hand_handle: "even",
      weak_hand_handle: "even",
      shooting_threat: "streaky",
      scouted_strong_hand: "known",
      strong_hand: { p1: "right" },
    });
  });

  it("maps level deltas to engine edges", () => {
    expect(levelsToEdge(3, 3)).toBe("even");
    expect(levelsToEdge(4, 3)).toBe("attacker_edge");
    expect(levelsToEdge(3, 4)).toBe("defender_edge");
    expect(levelsToEdge(5, 1)).toBe("attacker_edge");
    expect(levelsToEdge(1, 5)).toBe("defender_edge");
  });

  it("round-trips edge controls through minimal one-step gaps", () => {
    for (const edge of ["even", "attacker_edge", "defender_edge"] as const) {
      const levels = edgeToLevels(edge);
      expect(levelsToEdge(levels.attacker, levels.defender)).toBe(edge);
    }
  });

  it("reconstructs levels from an engine matchup", () => {
    const matchup = {
      ...defaultMatchup(),
      quickness: "attacker_edge" as const,
      size_length: "defender_edge" as const,
    };
    expect(matchupToLevels(matchup).quickness).toEqual({ attacker: 4, defender: 3 });
    expect(matchupToLevels(matchup).size_length).toEqual({ attacker: 3, defender: 4 });
  });

  it("lets level edits change offered moves and tiers where rules specify it", () => {
    const kb = load();
    const extras = {
      shooting_threat: "streaky" as const,
      scouted_strong_hand: "known" as const,
      strong_hand: { p1: "right" as const },
    };
    const base = defaultMatchup();
    const attackerFast = levelsToMatchup(
      { ...defaultMatchupLevels(), quickness: { attacker: 5, defender: 1 } },
      extras,
    );
    const defenderLong = levelsToMatchup(
      { ...defaultMatchupLevels(), size_length: { attacker: 1, defender: 5 } },
      extras,
    );
    const states = [...kb.states.values()].filter(
      (candidate) => offered(kb, candidate.id, base).length > 0,
    );
    let offeredFlip = false;
    let tierFlip = false;
    for (const state of states) {
      const baseline = offered(kb, state.id, base)
        .map((move) => move.id)
        .join(",");
      if (
        offered(kb, state.id, attackerFast)
          .map((move) => move.id)
          .join(",") !== baseline ||
        offered(kb, state.id, defenderLong)
          .map((move) => move.id)
          .join(",") !== baseline
      )
        offeredFlip = true;
      for (const move of offered(kb, state.id, base)) {
        const outcome = move.outcomes[0];
        if (outcome === undefined || move.outcomes.length < 2) continue;
        const baseTier = resolveTier(kb, move.id, outcome.key, base, state.id);
        const changedTier = resolveTier(kb, move.id, outcome.key, attackerFast, state.id);
        if (changedTier !== baseTier) tierFlip = true;
      }
    }
    expect(offeredFlip || tierFlip).toBe(true);
  });
});
