import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evidenceForProvenance } from "../../../../engine/vnext/world/motion-events.ts";
import {
  assessPairedJab,
  type PairFixture,
} from "../../../../engine/vnext/world/pair-admission.ts";

const hold = (): PairFixture =>
  JSON.parse(
    readFileSync(
      join(import.meta.dirname, "../../../fixtures/vnext/paired-jab/paired-jab-hold.json"),
      "utf8",
    ),
  ) as PairFixture;
const relabel = (provenance: string, only?: (id: string) => boolean): PairFixture => {
  const f = hold();
  f.events = f.events.map((e) => (only && !only(e.id) ? e : { ...e, provenance }));
  return f;
};

describe("event provenance at the synthetic admission boundary", () => {
  it("maps only the approved synthetic label to synthetic-fixture evidence", () => {
    expect(evidenceForProvenance("authored-synthetic-marker").kind).toBe("synthetic-fixture");
    expect(evidenceForProvenance("inferred:tools/motion/foot-contact").kind).toBe("inferred");
    expect(evidenceForProvenance("annotated:frame review").kind).toBe("annotated");
    expect(evidenceForProvenance("source-label:clip").kind).toBe("source-label");
  });

  it("refuses unknown, unsupported and blank sources", () => {
    for (const bad of [
      "unknown",
      "authored-synthetic-marker-v2",
      "synthetic-fixture",
      "inferred:",
      "",
      "gpt",
    ])
      expect(() => evidenceForProvenance(bad)).toThrow();
  });

  it("admits the fixture when every event carries the approved synthetic source", () => {
    expect(assessPairedJab(hold()).status).toBe("eligible");
  });

  it("never admits inferred realized events as legal, even with diagnostic opt-in", () => {
    for (const diagnostic of [false, true]) {
      const result = assessPairedJab(relabel("inferred:tools/motion/foot-contact"), diagnostic);
      expect(result.status).toBe("invalid-fixture");
      expect(result.reason).toMatch(/untrusted realized marker/);
    }
  });

  it("rejects a single inferred rule-critical marker among approved ones", () => {
    const result = assessPairedJab(relabel("inferred:pose heuristic", (id) => id === "release"));
    expect(result.status).toBe("invalid-fixture");
  });

  it("rejects unknown and unsupported event sources", () => {
    for (const provenance of ["unknown", "worker-J-marker", "annotated:"]) {
      const result = assessPairedJab(relabel(provenance));
      expect(result.status).toBe("invalid-fixture");
      expect(result.reason).toMatch(/unsupported event provenance/);
    }
  });

  it("rejects annotated realized events in a synthetic-fixture exchange", () => {
    const result = assessPairedJab(relabel("annotated:frame review", (id) => id === "pivot-lift"));
    expect(result.status).toBe("invalid-fixture");
    expect(result.reason).toMatch(/untrusted realized marker/);
  });

  it("reports violations across all committed event groups", () => {
    const early = JSON.parse(
      readFileSync(
        join(import.meta.dirname, "../../../fixtures/vnext/paired-jab/paired-jab-hold-early.json"),
        "utf8",
      ),
    ) as PairFixture;
    const result = assessPairedJab(early, true);
    expect(result.status).toBe("rule-diagnostic");
    if (result.status !== "rule-diagnostic" || result.projection.result.status !== "applied")
      throw Error("expected an applied exchange");
    const applied = result.projection.result.applied;
    expect(applied.violations.length).toBeGreaterThan(0);
    expect(applied.violations).toEqual(applied.next.violations);
  });
});
