import { describe, expect, it } from "vitest";
import {
  neutralProportions,
  proportionsForSizeLevel,
  roleProportions,
} from "../../render/proportions.ts";

describe("proportions", () => {
  it("keeps level 3 at the authored neutral rig", () => {
    expect(neutralProportions()).toEqual(proportionsForSizeLevel(3));
    expect(neutralProportions()).toEqual({ height: 1, arm: 1, shoulder: 1 });
  });

  it("scales monotonically toward both extremes", () => {
    expect(proportionsForSizeLevel(1).height).toBeLessThan(proportionsForSizeLevel(3).height);
    expect(proportionsForSizeLevel(5).height).toBeGreaterThan(proportionsForSizeLevel(3).height);
    expect(proportionsForSizeLevel(1).arm).toBeLessThan(proportionsForSizeLevel(5).arm);
  });

  it("routes size length by role", () => {
    expect(roleProportions(5, 1, "ball_handler")).toEqual(proportionsForSizeLevel(5));
    expect(roleProportions(5, 1, "on_ball_defender")).toEqual(proportionsForSizeLevel(1));
  });
});
