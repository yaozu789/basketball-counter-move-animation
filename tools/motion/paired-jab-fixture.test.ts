import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allPairedJabFixtures, makeFixture } from "./paired-jab-fixture.ts";

const DIR = join(import.meta.dirname, "../../tests/fixtures/vnext/paired-jab");
const committed = readdirSync(DIR).filter((name) => name.endsWith(".json"));
const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("paired-jab fixture regeneration", () => {
  const generated = allPairedJabFixtures();

  it("covers exactly the committed fixture files", () => {
    expect(committed.map((name) => name.replace(/\.json$/, "")).sort()).toEqual(
      Object.keys(generated).sort(),
    );
  });

  for (const [id, fixture] of Object.entries(generated))
    it(`regenerates ${id} exactly`, () => {
      const onDisk: unknown = JSON.parse(readFileSync(join(DIR, `${id}.json`), "utf8"));
      expect(onDisk).toEqual(roundTrip(fixture));
    });

  it("is deterministic across calls", () => {
    expect(roundTrip(makeFixture("drop", "tie"))).toEqual(roundTrip(makeFixture("drop", "tie")));
  });

  it("marks every event with the approved synthetic source only", () => {
    for (const fixture of Object.values(generated) as { events: { provenance: string }[] }[])
      for (const event of fixture.events)
        expect(event.provenance).toBe("authored-synthetic-marker");
  });
});
