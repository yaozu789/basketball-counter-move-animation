import { describe, expect, it } from "vitest";
import { JOINT_NAMES, type Joints, type Vec3 } from "../../schema/vnext/contract.ts";
import type { Sample } from "./audit.ts";
import { labelSegments, SCREEN } from "./probe.ts";

// Synthetic body translated along x; the ball sits 0.2 m from the right wrist.
const sample = (t: number, x: number, label: number, leftAnkleX = x): Sample => {
  const joints = Object.fromEntries(
    JOINT_NAMES.map((name, k): [string, Vec3] => [name, [x + 0.01 * k, 1, 0]]),
  ) as Record<string, Vec3>;
  joints.leftAnkle = [leftAnkleX, 0.1, 0];
  const wrist = joints.rightWrist!;
  return {
    t,
    root: [x, 1, 0],
    joints: joints as unknown as Joints,
    ball: [wrist[0], wrist[1], wrist[2] - 0.2],
    label,
  };
};

// 25 fps: 0.1 m/s through frame 10, then 1 m/s; label 1 through frame 14.
const run = (): Sample[] =>
  Array.from({ length: 20 }, (_, i) => {
    const x = i <= 10 ? 0.004 * i : 0.04 + 0.04 * (i - 10);
    return sample(i * 0.04, x, i <= 14 ? 1 : 0);
  });

describe("probe screen", () => {
  it("uses the thresholds the findings quote", () => {
    expect(SCREEN).toEqual({ maxRootSpeed: 0.3, maxAnkleSpeed: 0.3, minSeconds: 0.3 });
  });

  it("finds the longest still window inside each label run", () => {
    const [held, free] = labelSegments(run(), 0);
    expect(held!.label).toBe(1);
    expect(held!.frames).toEqual([0, 14]);
    const window = held!.longestStillWindow!;
    expect(window.frames).toEqual([0, 10]);
    expect(window.seconds).toBeCloseTo(0.4, 12);
    expect(window.rootTravelXZ).toBeCloseTo(0.04, 12);
    expect(window.rootMaxSpeedXZ).toBeCloseTo(0.1, 12);
    expect(window.ballToNearestWrist[0]).toBeCloseTo(0.2, 12);
    expect(window.ballToNearestWrist[1]).toBeCloseTo(0.2, 12);
    expect(free!.frames).toEqual([15, 19]);
    expect(free!.longestStillWindow).toBeNull();
  });

  it("breaks the window when one ankle moves fast, and drops windows under minSeconds", () => {
    const kick = (frame: number) =>
      run().map((s, i) => (i === frame ? sample(s.t, s.root[0], 1, s.root[0] + 0.05) : s));
    expect(labelSegments(kick(9), 0)[0]!.longestStillWindow!.frames).toEqual([0, 8]);
    expect(labelSegments(kick(5), 0)[0]!.longestStillWindow).toBeNull();
  });
});
