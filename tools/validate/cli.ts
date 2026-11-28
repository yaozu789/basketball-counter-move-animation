import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Finding } from "./findings.ts";
import { runAll } from "./run.ts";

// Validates the repo knowledge plus every good fixture. Writes evidence/ and generated/kb.json.
const repo = process.cwd();
const gate = process.argv.includes("--coverage-gate");
const roots = [
  repo,
  ...readdirSync(join(repo, "tests/fixtures/good")).map((d) =>
    join(repo, "tests/fixtures/good", d),
  ),
];
mkdirSync(join(repo, "evidence"), { recursive: true });

const fmt = (f: Finding) =>
  `  ${f.severity === "error" ? "ERROR" : "warn "} ${f.validator} ${f.file ?? ""}${f.line === null ? "" : `:${f.line}`} ${f.record ?? ""} ${f.message}`;

let errors = 0;
for (const root of roots) {
  const name = root === repo ? "repo" : `fixture-${basename(root)}`;
  // The coverage gate applies to the real knowledge; fixtures are too small to cover branches.
  const { kb, findings, coverageMarkdown } = runAll(root, { coverageGate: gate && root === repo });
  const e = findings.filter((f) => f.severity === "error");
  const w = findings.filter((f) => f.severity === "warning");
  errors += e.length;
  console.log(
    `${name}: ${kb.states.size} states, ${kb.moves.size} moves, ${kb.claims.size} claims -> ${e.length} errors, ${w.length} warnings`,
  );
  for (const f of [...e, ...w]) console.log(fmt(f));
  writeFileSync(join(repo, "evidence", `validate-${name}.json`), JSON.stringify(findings, null, 2));
  writeFileSync(join(repo, "evidence", `coverage-${name}.md`), coverageMarkdown + "\n");
  if (root === repo && e.length === 0) {
    mkdirSync(join(repo, "generated"), { recursive: true });
    const kbJson = {
      scenarios: [...kb.scenarios.values()],
      states: [...kb.states.values()],
      moves: [...kb.moves.values()],
      principles: [...kb.principles.values()],
      pose_sequences: [...kb.poses.values()],
    };
    writeFileSync(join(repo, "generated", "kb.json"), JSON.stringify(kbJson, null, 2));
  }
}
process.exit(errors > 0 ? 1 : 0);
