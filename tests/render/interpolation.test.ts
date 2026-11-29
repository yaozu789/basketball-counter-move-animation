import { describe, expect, it } from "vitest";
import { load } from "../../engine/load.ts";
import { step } from "../../engine/step.ts";
import { frame } from "../../render/frame.ts";
import { mapPlayers } from "../../render/spot-map.ts";
import { defaultMatchup } from "../../ui/matchup-levels.ts";

describe("interpolation", () => {
  it("preserves segment endpoints while easing interior root travel", () => {
    const kb = load();
    let segment: ReturnType<typeof step>["segments"][number] | undefined;
    let holderId: string | undefined;
    let travel = 0;

    outer: for (const move of kb.moves.values()) {
      for (const stateId of move.from_states) {
        for (const outcome of move.outcomes) {
          try {
            const result = step(kb, stateId, move.id, defaultMatchup(), {
              forcedOutcome: outcome.key,
            });
            for (const candidate of result.segments) {
              const startMap = mapPlayers(candidate.anchors.start);
              const endMap = mapPlayers(candidate.anchors.end);
              const id =
                Object.entries(candidate.anchors.start).find(
                  ([, anchor]) => anchor.role === "ball_handler",
                )?.[0] ?? Object.keys(startMap)[0]!;
              const distance = Math.hypot(
                endMap[id]!.x - startMap[id]!.x,
                endMap[id]!.z - startMap[id]!.z,
              );
              if (distance > 0.05) {
                segment = candidate;
                holderId = id;
                travel = distance;
                break outer;
              }
            }
          } catch {
            continue;
          }
        }
      }
    }

    expect(segment, "expected a sampled move with visible root travel").toBeDefined();
    const start = frame([segment!], segment!.t0);
    const end = frame([segment!], segment!.t1);
    const earlyTime = segment!.t0 + (segment!.t1 - segment!.t0) * 0.2;
    const early = frame([segment!], earlyTime);
    const startRoot = start.players[holderId!]!.root;
    const endRoot = end.players[holderId!]!.root;
    const earlyRoot = early.players[holderId!]!.root;
    const linearEarly: [number, number, number] = [
      startRoot[0] + (endRoot[0] - startRoot[0]) * 0.2,
      startRoot[1] + (endRoot[1] - startRoot[1]) * 0.2,
      startRoot[2] + (endRoot[2] - startRoot[2]) * 0.2,
    ];
    const easedDistance = Math.hypot(earlyRoot[0] - startRoot[0], earlyRoot[2] - startRoot[2]);
    const linearDistance = Math.hypot(linearEarly[0] - startRoot[0], linearEarly[2] - startRoot[2]);
    expect(travel).toBeGreaterThan(0.05);
    expect(easedDistance).toBeLessThan(linearDistance - 0.002);
    expect(frame([segment!], segment!.t0).t).toBe(segment!.t0);
    expect(frame([segment!], segment!.t1).t).toBe(segment!.t1);
  });
});
