import {
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { JOINT_NAMES } from "../../schema/vnext/contract.ts";
import { importD0, writeClip } from "./import-d0.ts";

const FIXTURE = join(
  import.meta.dirname,
  "../../tests/fixtures/vnext/d0-synthetic-inspection.json",
);
const text = readFileSync(FIXTURE, "utf8");
interface D0Like {
  source: { repo: string; commit: string; frames: number };
  frames: {
    t: number;
    sourceRoot: number[];
    joints: Record<string, number[]>;
    ballCenter: number[];
    sourceHandBallContact: number;
    footContacts: unknown;
  }[];
}
const fixture = (): D0Like => JSON.parse(text) as D0Like;

describe("import-d0", () => {
  it("maps the synthetic d0 fixture to a synthetic MotionClip for one actor", () => {
    const clip = importD0(fixture(), "clip-d0-synthetic");
    expect(clip.id).toBe("clip-d0-synthetic");
    expect(clip.kind).toBe("synthetic");
    expect(clip.rights.status).toBe("synthetic");
    expect(clip.actors).toEqual(["subject"]);
    expect(clip.source.declaredFps).toBe(25);
  });

  it("keeps source times, joints, root and ball exactly, with the root apart from the pelvis", () => {
    const d0 = fixture();
    const clip = importD0(d0, "clip-d0-synthetic");
    expect(clip.frames).toHaveLength(d0.frames.length);
    for (const [i, frame] of clip.frames.entries()) {
      const source = d0.frames[i]!;
      expect(frame.t).toBe(source.t);
      expect(frame.sourceRoot).toEqual(source.sourceRoot);
      expect(frame.ball).toEqual(source.ballCenter);
      expect(frame.sourceHandBallContact).toBe(source.sourceHandBallContact);
      for (const name of JOINT_NAMES) expect(frame.joints[name]).toEqual(source.joints[name]);
      expect(frame.sourceRoot).not.toEqual(frame.joints.pelvis);
    }
    expect(clip.frames.map((f) => f.t)).toEqual([0, 0.04, 0.08, 0.12, 0.16]);
  });

  it("leaves every foot contact and ball owner unknown", () => {
    const clip = importD0(fixture(), "clip-d0-synthetic");
    for (const frame of clip.frames) {
      expect(frame.feet.left).toEqual({ state: "unknown", source: "unknown" });
      expect(frame.feet.right).toEqual({ state: "unknown", source: "unknown" });
      expect(frame.ballOwner).toEqual({ kind: "unknown" });
    }
  });

  it("records the upstream transform and its own steps", () => {
    const clip = importD0(fixture(), "clip-d0-synthetic");
    expect(clip.transforms[0]).toContain("authored directly in y-up meters");
    expect(clip.transforms.some((t) => t.startsWith("import-d0: footContacts null"))).toBe(true);
    expect(clip.transforms.some((t) => t.includes("extract_motion.py"))).toBe(false);
  });

  it("marks a pinned PhysHOI source private-eval with its license and extractor steps", () => {
    const d0 = fixture();
    d0.source.repo = "wyhuai/PhysHOI";
    d0.source.commit = "6095c605e22bd01f78ed356e8b08250edf3c5da6";
    const clip = importD0(d0, "clip-d0-header-test");
    expect(clip.kind).toBe("human-reference");
    expect(clip.rights.status).toBe("private-eval");
    expect(clip.rights.license).toContain("NVIDIA License");
    expect(clip.transforms.some((t) => t.includes("z-up (x, y, z) to y-up (x, z, -y)"))).toBe(true);
  });

  it("refuses a source with no rights record", () => {
    const d0 = fixture();
    d0.source.commit = "0123456";
    expect(() => importD0(d0, "clip-d0-synthetic")).toThrow(/no rights record/);
  });

  it("rejects a missing joint", () => {
    const d0 = fixture();
    delete d0.frames[2]!.joints.leftToe;
    expect(() => importD0(d0, "clip-d0-synthetic")).toThrow();
  });

  it("rejects non-finite values", () => {
    const overflow = JSON.parse(text.replace('"t": 0.04', '"t": 1e999')) as D0Like;
    expect(overflow.frames[1]!.t).toBe(Infinity);
    expect(() => importD0(overflow, "clip-d0-synthetic")).toThrow();
    const nan = fixture();
    nan.frames[3]!.joints.head![1] = Number.NaN;
    expect(() => importD0(nan, "clip-d0-synthetic")).toThrow();
  });

  it("rejects inferred contacts and a frame count that disagrees with the source", () => {
    const contacts = fixture();
    contacts.frames[0]!.footContacts = ["left"];
    expect(() => importD0(contacts, "clip-d0-synthetic")).toThrow();
    const count = fixture();
    count.source.frames = 6;
    expect(() => importD0(count, "clip-d0-synthetic")).toThrow(/frame count/);
  });
});

describe("writeClip", () => {
  // A temp "repo" with a dummy file beside an outside folder; the checkout is never written.
  let base = "";
  let repo = "";
  let outside = "";
  let dummy = "";
  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "import-d0-"));
    repo = join(base, "repo");
    outside = join(base, "outside");
    mkdirSync(join(repo, "evidence"), { recursive: true });
    mkdirSync(outside);
    dummy = join(repo, "evidence", "dummy.json");
    writeFileSync(dummy, "dummy\n");
  });
  afterEach(() => rmSync(base, { recursive: true, force: true }));

  const privateClip = () => {
    const d0 = fixture();
    d0.source.repo = "wyhuai/SkillMimic";
    d0.source.commit = "75e9646d8618308d6d4783734c39a31b16e7650e";
    return importD0(d0, "clip-d0-header-test");
  };
  const syntheticClip = () => importD0(fixture(), "clip-d0-synthetic");
  const repoFiles = () => readdirSync(join(repo, "evidence")).sort();

  it("writes a private-eval clip only outside the repo, a synthetic clip anywhere", () => {
    writeClip(join(outside, "clip.json"), privateClip(), repo);
    const written = JSON.parse(readFileSync(join(outside, "clip.json"), "utf8")) as { id: string };
    expect(written.id).toBe("clip-d0-header-test");
    expect(() => writeClip(join(repo, "evidence", "clip.json"), privateClip(), repo)).toThrow(
      /inside the repo/,
    );
    writeClip(join(repo, "evidence", "synthetic.json"), syntheticClip(), repo);
    expect(repoFiles()).toEqual(["dummy.json", "synthetic.json"]);
  });

  it("refuses an output symlink or hard link outside the repo that points into it", () => {
    symlinkSync(dummy, join(outside, "sym.json"));
    linkSync(dummy, join(outside, "hard.json"));
    for (const name of ["sym.json", "hard.json"])
      for (const clip of [privateClip(), syntheticClip()])
        expect(() => writeClip(join(outside, name), clip, repo)).toThrow(/through a link/);
    expect(readFileSync(dummy, "utf8")).toBe("dummy\n");
  });

  it("refuses a private-eval clip whose real folder, behind a symlink, is in the repo", () => {
    symlinkSync(join(repo, "evidence"), join(outside, "linked"));
    expect(() => writeClip(join(outside, "linked", "clip.json"), privateClip(), repo)).toThrow(
      /inside the repo/,
    );
    expect(repoFiles()).toEqual(["dummy.json"]);
  });

  it.skipIf(!existsSync(tmpdir().toUpperCase()))("refuses a case alias of the repo path", () => {
    expect(() => writeClip(join(base, "REPO", "evidence", "a.json"), privateClip(), repo)).toThrow(
      /inside the repo/,
    );
    expect(repoFiles()).toEqual(["dummy.json"]);
  });
});
