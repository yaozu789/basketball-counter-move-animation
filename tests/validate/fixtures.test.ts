import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runAll, VALIDATOR_IDS } from "../../tools/validate/run.ts";
import { loadKb } from "../../tools/validate/load.ts";
import { poseHandoffFindings } from "../../tools/validate/structural.ts";
import { VOCABULARY } from "../../poses/vocabulary.ts";

const FIX = join(import.meta.dirname, "../fixtures");
const dirs = (p: string) => readdirSync(join(FIX, p)).sort();
// Schema currently maps every PoseId, so V18 uses an injected-vocabulary regression instead.
const FIXTURELESS_REGRESSIONS = new Set(["V18"]);

describe("good fixtures", () => {
  for (const name of dirs("good")) {
    it(`${name} has no errors`, () => {
      const errors = runAll(join(FIX, "good", name)).findings.filter((f) => f.severity === "error");
      expect(errors).toEqual([]);
    });
  }
});

describe("bad fixtures", () => {
  for (const name of dirs("bad")) {
    it(`${name} is rejected by its own validator only`, () => {
      const expected = JSON.parse(readFileSync(join(FIX, "bad", name, "expect.json"), "utf8")) as {
        validator: string;
        record: string;
      };
      const errors = runAll(join(FIX, "bad", name)).findings.filter((f) => f.severity === "error");
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.map((e) => e.validator)).toEqual(errors.map(() => expected.validator));
      expect(errors.some((e) => e.record === expected.record)).toBe(true);
    });
  }
});

describe("V18: production pose vocabulary handoff", () => {
  it("reports the sequence and missing pose ID", () => {
    const { kb } = loadKb(join(FIX, "good", "minimal"));
    const sequence = kb.poses.get("ps-drive");
    expect(sequence).toBeDefined();
    if (sequence === undefined) throw new Error("ps-drive fixture missing");
    const vocabulary = { ...VOCABULARY };
    delete vocabulary.bh_triple_threat;
    const findings = poseHandoffFindings(
      { ...kb, poses: new Map([[sequence.id, sequence]]) },
      vocabulary,
    );
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      record: "ps-drive",
      severity: "error",
      message: expect.stringContaining("bh_triple_threat"),
    });
  });

  it("accepts definitions from the production vocabulary", () => {
    const findings = runAll(join(FIX, "good", "minimal")).findings.filter(
      (f) => f.validator === "V18",
    );
    expect(findings).toEqual([]);
  });
});

describe("V17: every blocking validator has a bad fixture", () => {
  it("covers each registered validator", () => {
    const covered = new Set(dirs("bad").map((d) => d.split("-")[0]));
    const missing = VALIDATOR_IDS.filter(
      (id) => !FIXTURELESS_REGRESSIONS.has(id) && !covered.has(id),
    );
    expect(missing).toEqual([]);
  });
});
