import { describe, expect, it } from "vitest";
import { load } from "../../engine/load.ts";
import { offered } from "../../engine/rules.ts";
import { step } from "../../engine/step.ts";
import type { Matchup } from "../../schema/index.ts";
import syntheticClip from "../fixtures/vnext/clip-synthetic-held-stance.json" with { type: "json" };
import { frame } from "../../render/frame.ts";
import {
  ClipPlaybackProvider,
  defaultClipPlacement,
  headingFromHips,
} from "../../render/provider-clip.ts";
import { TOP_SPOT } from "../../render/spot-map.ts";
import { proportionsForSizeLevel } from "../../render/proportions.ts";
import { LegacySegmentsProvider, providerFrameToRenderFrame } from "../../render/provider.ts";
import type { Joints, MotionClipData, Vec3 } from "../../render/provider-types.ts";

const hashText = (text: string): string => {
  let hash = 5381;
  for (const character of text) hash = (hash * 33) ^ character.codePointAt(0)!;
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const hashFrame = (value: ReturnType<typeof frame>): string =>
  hashText(JSON.stringify({ players: value.players, ball: value.ball }));

const jointDistance = (a: Vec3, b: Vec3): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const kb = load();
const matchup: Matchup = {
  quickness: "even",
  size_length: "even",
  strength: "even",
  strong_hand_handle: "even",
  weak_hand_handle: "even",
  shooting_threat: "streaky",
  scouted_strong_hand: "known",
  strong_hand: { p1: "right" },
};
const startState = [...kb.scenarios.values()][0]!.start_state;
const move = offered(kb, startState, matchup)[0]!;
const legacy = step(kb, startState, move.id, matchup, { forcedOutcome: move.outcomes[0]!.key });
const legacyProvider = new LegacySegmentsProvider(legacy.segments);

const clip = syntheticClip as unknown as MotionClipData;
const clipProvider = new ClipPlaybackProvider(clip);
const identityProvider = new ClipPlaybackProvider(clip, { offsetX: 0, offsetZ: 0, yaw: 0 });
const placedProvider = new ClipPlaybackProvider(clip, { offsetX: 0.4, offsetZ: -0.25, yaw: 0.18 });

describe("PlaybackProvider", () => {
  it("matches legacy frame() output from the adapter", () => {
    for (const ms of [0, 250, 777, legacy.segments.at(-1)!.t1]) {
      const direct = frame(legacy.segments, ms);
      const adapted = legacyProvider.legacyRenderFrame(ms / 1000);
      expect(adapted).toEqual(direct);
    }
  });

  it("picks up proportion changes after the timeline is set", () => {
    let proportions: Readonly<Record<string, ReturnType<typeof proportionsForSizeLevel>>> = {};
    const provider = new LegacySegmentsProvider(legacy.segments, () => proportions);
    const ms = 500;
    expect(provider.legacyRenderFrame(ms / 1000)).toEqual(frame(legacy.segments, ms, proportions));
    proportions = { ball_handler: proportionsForSizeLevel(5) };
    const sized = frame(legacy.segments, ms, proportions);
    expect(provider.legacyRenderFrame(ms / 1000)).toEqual(sized);
    expect(provider.legacyRenderFrame(ms / 1000)).not.toEqual(frame(legacy.segments, ms, {}));
  });

  it("derives heading from the hip line like frame.ts rotate", () => {
    const hipJoints = (left: Vec3, right: Vec3): Joints =>
      ({ leftHip: left, rightHip: right }) as Joints;
    expect(headingFromHips(hipJoints([0, 0, 0], [1, 0, 0]))).toBeCloseTo(0);
    expect(headingFromHips(hipJoints([0, 0, 0], [0, 0, -1]))).toBeCloseTo(Math.PI / 2);
  });

  it("keeps legacy seek hashes identical before and after wrapping", () => {
    const seeks = [0, 120, 480, legacy.segments.at(-1)!.t1];
    const before = seeks.map((ms) => hashFrame(frame(legacy.segments, ms)));
    const after = seeks.map((ms) => hashFrame(legacyProvider.legacyRenderFrame(ms / 1000)));
    expect(after).toEqual(before);
  });

  it("is deterministic for the same clip time", () => {
    const a = clipProvider.sample(0.1612);
    const b = clipProvider.sample(0.1612);
    expect(a).toEqual(b);
  });

  it("clamps both clip ends", () => {
    const start = clipProvider.sample(-1);
    const end = clipProvider.sample(9);
    expect(start.t).toBe(0);
    expect(end.t).toBe(clipProvider.durationSeconds);
    expect(start.sampleIndex).toBe(0);
    expect(end.sampleIndex).toBe(clip.frames.length - 1);
  });

  it("interpolates between clip samples at the midpoint", () => {
    const a = clip.frames[4]!.t;
    const b = clip.frames[5]!.t;
    const mid = clipProvider.sample((a + b) / 2);
    expect(mid.interpolated).toBe(true);
    expect(mid.sampleIndex).toBe(4);
    const pelvis = mid.players.subject!.joints.pelvis;
    expect(pelvis[0]).toBeGreaterThan(clip.frames[4]!.joints.pelvis[0]);
    expect(pelvis[0]).toBeLessThan(clip.frames[5]!.joints.pelvis[0]);
  });

  it("anchors default placement at the top spot on frame zero", () => {
    const pelvis = clipProvider.sample(0).players.subject!.joints.pelvis;
    expect(pelvis[0]).toBeCloseTo(TOP_SPOT[0]);
    expect(pelvis[2]).toBeCloseTo(TOP_SPOT[1]);
    const expected = defaultClipPlacement(clip);
    expect(expected.yaw).toBe(0);
  });

  it("preserves pairwise joint distances under placement", () => {
    const source = identityProvider.sample(0.5).players.subject!.joints;
    const placed = placedProvider.sample(0.5).players.subject!.joints;
    const pairs: Array<[keyof typeof source, keyof typeof source]> = [
      ["pelvis", "leftKnee"],
      ["chest", "leftShoulder"],
      ["leftHip", "leftAnkle"],
    ];
    for (const [a, b] of pairs) {
      expect(jointDistance(source[a], source[b])).toBeCloseTo(
        jointDistance(placed[a], placed[b]),
        5,
      );
    }
  });

  it("applies placement to the ball and joints from the same source frame", () => {
    const t = clip.frames[10]!.t;
    const raw = clip.frames[10]!;
    const neutral = identityProvider.sample(t);
    const placed = placedProvider.sample(t);
    expect(neutral.ball.position).toEqual(raw.ball);
    expect(neutral.players.subject!.joints.pelvis).toEqual(raw.joints.pelvis);
    expect(placed.ball.position).not.toEqual(raw.ball);
    expect(placed.players.subject!.joints.pelvis).not.toEqual(raw.joints.pelvis);
  });

  it("passes unknown contact labels through", () => {
    const sample = clipProvider.sample(clipProvider.durationSeconds);
    expect(sample.players.subject!.feet.right.state).toBe("unknown");
    const render = providerFrameToRenderFrame(sample, 0, true);
    expect(render.players.subject!.plantedFeet).toEqual(["left"]);
  });
});
