import f0 from "./data/paired-jab-drop-geometry-mismatch.json" with { type: "json" };
import f1 from "./data/paired-jab-drop.json" with { type: "json" };
import f2 from "./data/paired-jab-hold-clock-mismatch.json" with { type: "json" };
import f3 from "./data/paired-jab-hold-early.json" with { type: "json" };
import f4 from "./data/paired-jab-hold-tie.json" with { type: "json" };
import f5 from "./data/paired-jab-hold-unknown.json" with { type: "json" };
import f6 from "./data/paired-jab-hold.json" with { type: "json" };

export const fixtures: Readonly<Record<string, unknown>> = {
  "paired-jab-drop-geometry-mismatch": f0,
  "paired-jab-drop": f1,
  "paired-jab-hold-clock-mismatch": f2,
  "paired-jab-hold-early": f3,
  "paired-jab-hold-tie": f4,
  "paired-jab-hold-unknown": f5,
  "paired-jab-hold": f6,
};
