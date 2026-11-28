import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { LineCounter, parseDocument, isNode } from "yaml";
import {
  ClaimsFile,
  KnowledgeRecord,
  Manifest,
  RECORD_FOLDERS,
  type Claim,
  type Move,
  type PoseSequence,
  type Principle,
  type Scenario,
  type State,
} from "../../schema/index.ts";
import type { Finding, Located } from "./findings.ts";

export interface Kb {
  root: string;
  scenarios: Map<string, Scenario>;
  states: Map<string, State>;
  moves: Map<string, Move>;
  principles: Map<string, Principle>;
  poses: Map<string, PoseSequence>;
  claims: Map<string, Claim>;
  where: Map<string, Located>;
  hasClaimsFile: boolean;
}

// A fixture can overlay a base tree: fixture.json { "base": "<dir>", "delete": [paths] }.
interface FixtureMeta {
  base?: string;
  delete?: string[];
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".yaml")) out.push(p);
  }
  return out;
}

/** Relative path (posix) -> absolute path, with fixture overlays applied. */
export function collectFiles(root: string): Map<string, string> {
  const files = new Map<string, string>();
  const metaPath = join(root, "fixture.json");
  const meta: FixtureMeta = existsSync(metaPath)
    ? (JSON.parse(readFileSync(metaPath, "utf8")) as FixtureMeta)
    : {};
  if (meta.base !== undefined) {
    for (const [rel, abs] of collectFiles(join(root, meta.base))) files.set(rel, abs);
  }
  for (const sub of ["knowledge", "research"]) {
    for (const abs of walk(join(root, sub))) {
      files.set(relative(root, abs).split(sep).join("/"), abs);
    }
  }
  for (const rel of meta.delete ?? []) files.delete(rel);
  return files;
}

function lineOf(
  doc: ReturnType<typeof parseDocument>,
  lc: LineCounter,
  path: PropertyKey[],
): number {
  for (let n = path.length; n >= 0; n--) {
    const node = doc.getIn(path.slice(0, n), true);
    if (isNode(node) && node.range) return lc.linePos(node.range[0]).line;
  }
  return 1;
}

export function loadKb(root: string): { kb: Kb; findings: Finding[] } {
  const findings: Finding[] = [];
  const kb: Kb = {
    root,
    scenarios: new Map(),
    states: new Map(),
    moves: new Map(),
    principles: new Map(),
    poses: new Map(),
    claims: new Map(),
    where: new Map(),
    hasClaimsFile: false,
  };
  const err = (file: string, line: number, message: string, record: string | null = null) =>
    findings.push({ validator: "V01", severity: "error", record, file, line, message });
  const files = collectFiles(root);
  let sawManifest = false;

  for (const [rel, abs] of files) {
    const lc = new LineCounter();
    const doc = parseDocument(readFileSync(abs, "utf8"), { lineCounter: lc, uniqueKeys: true });
    if (doc.errors.length > 0) {
      const e = doc.errors[0]!;
      err(rel, lc.linePos(e.pos[0]).line, `YAML: ${e.message.split("\n")[0]}`);
      continue;
    }
    const data: unknown = doc.toJS();

    if (rel === "research/claims.yaml") {
      kb.hasClaimsFile = true;
      const parsed = ClaimsFile.safeParse(data);
      if (!parsed.success) {
        for (const i of parsed.error.issues)
          err(rel, lineOf(doc, lc, i.path), `claims: ${i.message}`);
        continue;
      }
      parsed.data.forEach((c, idx) => {
        if (kb.claims.has(c.id))
          err(rel, lineOf(doc, lc, [idx]), `duplicate claim id ${c.id}`, c.id);
        kb.claims.set(c.id, c);
        kb.where.set(c.id, { file: rel, line: lineOf(doc, lc, [idx]) });
      });
      continue;
    }
    if (!rel.startsWith("knowledge/")) continue;
    if (rel === "knowledge/manifest.yaml") {
      sawManifest = true;
      const m = Manifest.safeParse(data);
      if (!m.success) err(rel, 1, `manifest: ${m.error.issues[0]?.message ?? "invalid"}`);
      continue;
    }

    const parsed = KnowledgeRecord.safeParse(data);
    if (!parsed.success) {
      const recId =
        typeof data === "object" && data !== null && "id" in data ? String(data.id) : null;
      for (const i of parsed.error.issues) {
        err(rel, lineOf(doc, lc, i.path), `${i.path.join(".") || "(root)"}: ${i.message}`, recId);
      }
      continue;
    }
    const r = parsed.data;
    const folder = RECORD_FOLDERS[r.type];
    const expected = `knowledge/${folder}/${r.id}.yaml`;
    if (rel !== expected)
      err(rel, 1, `file should be ${expected} (folder = type, filename = id)`, r.id);
    if (kb.where.has(r.id)) err(rel, 1, `duplicate id ${r.id}`, r.id);
    kb.where.set(r.id, { file: rel, line: 1 });
    if (r.type === "state") kb.states.set(r.id, r);
    else if (r.type === "move") kb.moves.set(r.id, r);
    else if (r.type === "principle") kb.principles.set(r.id, r);
    else if (r.type === "pose_sequence") kb.poses.set(r.id, r);
    else kb.scenarios.set(r.id, r);
  }

  const anyRecord = kb.states.size + kb.moves.size + kb.scenarios.size > 0;
  if (anyRecord && !sawManifest) err("knowledge/manifest.yaml", 1, "missing manifest");
  if (kb.states.size > 0 && kb.scenarios.size !== 1) {
    err("knowledge/scenarios", 1, `v0 needs exactly one scenario, found ${kb.scenarios.size}`);
  }
  return { kb, findings };
}

export function scenarioOf(kb: Kb): Scenario | undefined {
  return [...kb.scenarios.values()][0];
}
