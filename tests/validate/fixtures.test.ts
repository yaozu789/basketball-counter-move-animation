import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runAll, VALIDATOR_IDS } from "../../tools/validate/run.ts";

const FIX = join(import.meta.dirname, "../fixtures");
const dirs = (p: string) => readdirSync(join(FIX, p)).sort();
// V18 only warns until step 4, so it has no blocking fixture yet.
const WARNING_ONLY = new Set(["V18"]);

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

describe("V17: every blocking validator has a bad fixture", () => {
  it("covers each registered validator", () => {
    const covered = new Set(dirs("bad").map((d) => d.split("-")[0]));
    const missing = VALIDATOR_IDS.filter((id) => !WARNING_ONLY.has(id) && !covered.has(id));
    expect(missing).toEqual([]);
  });
});
