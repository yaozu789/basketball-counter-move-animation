import { describe, expect, it } from "vitest";
import { LEFT_CORNER_LAMP_HEAD_WORLD } from "../../render/court.ts";

describe("left-corner lamp head landmark", () => {
  it("tracks the visible lamp head in scene space", () => {
    expect(LEFT_CORNER_LAMP_HEAD_WORLD[0]).toBeCloseTo(-7.87);
    expect(LEFT_CORNER_LAMP_HEAD_WORLD[1]).toBeCloseTo(4.7002);
    expect(LEFT_CORNER_LAMP_HEAD_WORLD[2]).toBe(0.5);
  });
});
