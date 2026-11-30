import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { JointName as RenderJointName } from "../../render/frame.ts";
import {
  CharacterProfile,
  JOINT_NAMES,
  MotionClip,
  type JointName,
  VNEXT_CONTRACT_VERSION,
  WorldEvent,
} from "../../schema/vnext/contract.ts";

const FIXTURES = join(import.meta.dirname, "../../tests/fixtures/vnext");
const load = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURES, name), "utf8"));
const files = readdirSync(FIXTURES).filter((name) => name.endsWith(".json"));

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const jointNamesMatchRenderer: Same<JointName, RenderJointName> = true;

describe("vNext contract fixtures", () => {
  it("uses the renderer's 17 joint names", () => {
    expect(jointNamesMatchRenderer).toBe(true);
    expect(JOINT_NAMES).toHaveLength(17);
  });

  it("parses every clip fixture and admits no private-eval clip into the repo", () => {
    const clips = files.filter((name) => name.startsWith("clip-"));
    expect(clips.length).toBeGreaterThan(0);
    for (const name of clips) {
      const clip = MotionClip.parse(load(name));
      expect(clip.contractVersion).toBe(VNEXT_CONTRACT_VERSION);
      expect(clip.id).toBe(name.replace(/\.json$/, ""));
      expect(["synthetic", "cleared-public"], name).toContain(clip.rights.status);
      if (clip.kind === "synthetic") expect(clip.rights.status, name).toBe("synthetic");
    }
  });

  it("rejects a ball owner that is not one of the clip's actors", () => {
    const clip = load("clip-synthetic-held-stance.json") as {
      frames: { ballOwner: { kind: string; actorId?: string } }[];
    };
    const stray = structuredClone(clip);
    stray.frames[3]!.ballOwner = {
      kind: "actor",
      actorId: "someone-else",
      source: "annotated",
    } as never;
    expect(MotionClip.safeParse(stray).success).toBe(false);
  });

  it("requires a foot on foot events and only on them", () => {
    const base = {
      id: "e1",
      t: 0.5,
      actorId: "attacker",
      status: "realized",
      provenance: "fixture",
    };
    expect(WorldEvent.safeParse({ ...base, kind: "pivot-lift" }).success).toBe(false);
    expect(WorldEvent.safeParse({ ...base, kind: "pivot-lift", foot: "unknown" }).success).toBe(
      true,
    );
    expect(WorldEvent.safeParse({ ...base, kind: "foot-contact-off", foot: "left" }).success).toBe(
      true,
    );
    expect(WorldEvent.safeParse({ ...base, kind: "ball-release", foot: "left" }).success).toBe(
      false,
    );
    expect(WorldEvent.safeParse({ ...base, kind: "ball-release" }).success).toBe(true);
  });

  it("parses every profile fixture and keeps them fictional", () => {
    const profiles = files.filter((name) => name.startsWith("profile-"));
    expect(profiles.length).toBeGreaterThanOrEqual(4);
    for (const name of profiles) {
      const profile = CharacterProfile.parse(load(name));
      expect(profile.fictional).toBe(true);
      expect(profile.id).toBe(name.replace(/\.json$/, ""));
    }
  });

  it("rejects clips with non-increasing times or a missing joint", () => {
    const clip = load("clip-synthetic-held-stance.json") as {
      frames: { t: number; joints: Record<string, unknown> }[];
    };
    const reordered = structuredClone(clip);
    reordered.frames[1]!.t = reordered.frames[0]!.t;
    expect(MotionClip.safeParse(reordered).success).toBe(false);
    const missing = structuredClone(clip);
    delete missing.frames[0]!.joints.leftToe;
    expect(MotionClip.safeParse(missing).success).toBe(false);
  });

  it("keeps unknown foot contact distinct from airborne", () => {
    const clip = MotionClip.parse(load("clip-synthetic-held-stance.json"));
    const last = clip.frames.at(-1)!;
    expect(last.feet.right.state).toBe("unknown");
    expect(last.feet.left.state).toBe("planted");
  });

  it("rejects a profile number with no provenance", () => {
    const profile = load("profile-fixture-balanced.json") as {
      geometry: { stature: Record<string, unknown> };
    };
    const bare = structuredClone(profile);
    bare.geometry.stature = { value: 1.85, units: "m" };
    expect(CharacterProfile.safeParse(bare).success).toBe(false);
  });

  it("rejects a profile number in the wrong dimension", () => {
    const profile = load("profile-fixture-balanced.json") as {
      geometry: { stature: { units: string } };
    };
    const kg = structuredClone(profile);
    kg.geometry.stature.units = "kg";
    expect(CharacterProfile.safeParse(kg).success).toBe(false);
  });
});
