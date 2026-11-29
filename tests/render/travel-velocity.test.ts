import { describe, expect, it } from "vitest";
import { load } from "../../engine/load.ts";
import { step } from "../../engine/step.ts";
import { frame, segmentTravel } from "../../render/frame.ts";
import { defaultMatchup } from "../../ui/matchup-levels.ts";

describe("travel velocity", () => {
  it("eases root travel with continuous velocity on the weak-hand drive", () => {
    const kb = load();
    const result = step(kb, "w-crowd-set", "o-drive-weak", defaultMatchup(), {
      forcedOutcome: "drive",
    });
    let moving = result.segments[0]!;
    for (const candidate of result.segments) {
      const id = Object.keys(candidate.anchors.start)[0]!;
      const start = frame([candidate], candidate.t0).players[id]!.root;
      const end = frame([candidate], candidate.t1).players[id]!.root;
      if (Math.hypot(end[0] - start[0], end[2] - start[2]) > 0.05) moving = candidate;
    }
    const holder =
      Object.entries(moving.anchors.start).find(
        ([, player]) => player.role === "ball_handler",
      )?.[0] ?? Object.keys(moving.anchors.start)[0]!;
    const sampleMs = 1;
    const velocities: number[] = [];
    for (let time = moving.t0 + sampleMs; time <= moving.t1 - sampleMs; time += sampleMs) {
      const earlier = frame([moving], time - sampleMs).players[holder]!.root;
      const later = frame([moving], time + sampleMs).players[holder]!.root;
      velocities.push(
        Math.hypot(later[0] - earlier[0], later[2] - earlier[2]) / ((2 * sampleMs) / 1000),
      );
    }
    expect(velocities.length).toBeGreaterThan(10);
    for (let index = 1; index < velocities.length; index += 1) {
      const jump = Math.abs(velocities[index]! - velocities[index - 1]!);
      expect(jump).toBeLessThan(0.35);
    }
  });

  it("keeps segmentTravel C1 across the former edge-window joins", () => {
    const edge = 0.12;
    const h = 0.0005;
    const left = (segmentTravel(edge + h) - segmentTravel(edge - h)) / (2 * h);
    const right = (segmentTravel(edge + h) - segmentTravel(edge)) / h;
    const rightEdge = 1 - edge;
    const leftEnd = (segmentTravel(rightEdge) - segmentTravel(rightEdge - h)) / h;
    const rightEnd = (segmentTravel(rightEdge + h) - segmentTravel(rightEdge - h)) / (2 * h);
    expect(Math.abs(left - right)).toBeLessThan(0.05);
    expect(Math.abs(leftEnd - rightEnd)).toBeLessThan(0.05);
  });
});
