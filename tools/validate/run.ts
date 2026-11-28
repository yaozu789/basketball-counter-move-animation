import { coverage } from "./coverage.ts";
import type { Finding } from "./findings.ts";
import { loadKb, type Kb } from "./load.ts";
import { STRUCTURAL } from "./structural.ts";

export const VALIDATOR_IDS = ["V01", ...STRUCTURAL.map((v) => v.id)] as const;

export interface RunResult {
  kb: Kb;
  findings: Finding[];
  coverageMarkdown: string;
}

/** Structural findings block a merge. Coverage findings are warnings until gate = true (step 3). */
export function runAll(root: string, opts: { coverageGate?: boolean } = {}): RunResult {
  const { kb, findings } = loadKb(root);
  // Schema errors stop the run: later checks on a half-loaded graph would only cascade.
  if (findings.length > 0) return { kb, findings, coverageMarkdown: "Skipped: schema errors." };
  for (const v of STRUCTURAL) findings.push(...v.run(kb));
  const cov = coverage(kb, opts.coverageGate === true);
  findings.push(...cov.findings);
  return { kb, findings, coverageMarkdown: cov.markdown };
}
