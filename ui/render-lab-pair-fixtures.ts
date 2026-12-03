// Synthetic paired-jab fixtures, loaded on demand so the clip lab does not ship them up front.
const loaders: Readonly<Record<string, () => Promise<{ default: unknown }>>> = {
  "paired-jab-hold": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-hold.json", { with: { type: "json" } }),
  "paired-jab-drop": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-drop.json", { with: { type: "json" } }),
  "paired-jab-hold-early": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-hold-early.json", {
      with: { type: "json" },
    }),
  "paired-jab-hold-tie": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-hold-tie.json", {
      with: { type: "json" },
    }),
  "paired-jab-hold-unknown": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-hold-unknown.json", {
      with: { type: "json" },
    }),
  "paired-jab-hold-clock-mismatch": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-hold-clock-mismatch.json", {
      with: { type: "json" },
    }),
  "paired-jab-drop-geometry-mismatch": () =>
    import("../tests/fixtures/vnext/paired-jab/paired-jab-drop-geometry-mismatch.json", {
      with: { type: "json" },
    }),
};

export const pairFixtureIds: readonly string[] = Object.keys(loaders);

export async function loadPairFixture(id: string): Promise<unknown> {
  const load = loaders[id];
  if (!load) throw Error(`unknown pair fixture: ${id}`);
  return (await load()).default;
}
