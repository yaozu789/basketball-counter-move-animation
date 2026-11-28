// Coverage checks V04, V05, V12, V15 (pass/fail with --coverage-gate, DECISIONS R4).
// Offered moves and tiers come from engine/rules.ts, shared with the engine and UI.
import { offered as engineOffered, resolveTier as engineTier } from "../../engine/rules.ts";
import {
  ComparedTrait,
  Edge,
  Known,
  PHYSICAL_TRAITS,
  ShootingThreat,
  type Matchup,
  type Move,
  type Outcome,
  type State,
} from "../../schema/index.ts";
import type { Finding, Severity } from "./findings.ts";
import { finding, movesFrom, startStateId, targetOf, type Decider } from "./graph.ts";
import type { Kb } from "./load.ts";

type TraitName = ComparedTrait | "shooting_threat";
const TRAITS: Record<TraitName, readonly string[]> = {
  quickness: Edge.options,
  size_length: Edge.options,
  strength: Edge.options,
  strong_hand_handle: Edge.options,
  weak_hand_handle: Edge.options,
  shooting_threat: ShootingThreat.options,
};

export function allMatchups(): Matchup[] {
  const out: Matchup[] = [];
  const names = Object.keys(TRAITS) as TraitName[];
  const rec = (i: number, acc: Record<string, string>) => {
    if (i === names.length) {
      for (const scouted of Known.options) {
        out.push({
          ...(acc as Omit<Matchup, "scouted_strong_hand" | "strong_hand">),
          scouted_strong_hand: scouted,
          strong_hand: {},
        });
      }
      return;
    }
    for (const v of TRAITS[names[i]!]) rec(i + 1, { ...acc, [names[i]!]: v });
  };
  rec(0, {});
  return out;
}

/** Thin adapters over engine/rules.ts for state and outcome objects. */
export function offered(kb: Kb, s: State, m: Matchup): Move[] {
  return engineOffered(kb, s.id, m);
}

export function resolveTier(kb: Kb, mv: Move, o: Outcome, m: Matchup, s: State): string | null {
  return engineTier(kb, mv.id, o.key, m, s.id);
}

function signature(kb: Kb, s: State, m: Matchup): string {
  return offered(kb, s, m)
    .map(
      (mv) =>
        `${mv.id}(${mv.outcomes.map((o) => `${o.key}:${resolveTier(kb, mv, o, m, s) ?? "-"}`).join(",")})`,
    )
    .join(" ");
}

function reachableUnder(kb: Kb, m: Matchup): Set<string> {
  const seen = new Set<string>();
  const start = startStateId(kb);
  const queue = start === undefined ? [] : [start];
  while (queue.length > 0) {
    const sid = queue.pop()!;
    const s = kb.states.get(sid);
    if (s === undefined || seen.has(sid)) continue;
    seen.add(sid);
    for (const mv of offered(kb, s, m)) {
      for (const o of mv.outcomes) {
        const t = targetOf(kb, o);
        if (t !== null) queue.push(t);
      }
    }
  }
  return seen;
}

const key = (m: Matchup) =>
  JSON.stringify([...Object.keys(TRAITS).map((t) => m[t as TraitName]), m.scouted_strong_hand]);

interface Flip {
  trait: TraitName;
  window: string;
  decider: Decider;
  from: string;
  to: string;
  before: string;
  after: string;
}

function traitFlips(kb: Kb, matchups: Matchup[]): Flip[] {
  const reach = new Map<string, Set<string>>();
  for (const m of matchups) reach.set(key(m), reachableUnder(kb, m));
  const flips = new Map<string, Flip>();
  for (const m of matchups) {
    const rm = reach.get(key(m))!;
    for (const trait of Object.keys(TRAITS) as TraitName[]) {
      for (const v of TRAITS[trait]) {
        if (v === m[trait]) continue;
        const m2 = { ...m, [trait]: v } as Matchup;
        const rm2 = reach.get(key(m2))!;
        for (const sid of rm) {
          const id = `${trait}|${sid}`;
          if (flips.has(id) || !rm2.has(sid)) continue;
          const s = kb.states.get(sid)!;
          const before = signature(kb, s, m);
          const after = signature(kb, s, m2);
          if (before !== after)
            flips.set(id, {
              trait,
              window: sid,
              decider: s.decider,
              from: m[trait],
              to: v,
              before,
              after,
            });
        }
      }
    }
  }
  return [...flips.values()];
}

/** V15: defender windows where quickness defender_edge vs attacker_edge (rest held) changes moves or tiers. */
function styleWindows(kb: Kb, matchups: Matchup[]): string[] {
  const out = new Set<string>();
  for (const m of matchups) {
    if (m.quickness !== "defender_edge") continue;
    const m2: Matchup = { ...m, quickness: "attacker_edge" };
    const r1 = reachableUnder(kb, m);
    const r2 = reachableUnder(kb, m2);
    for (const sid of r1) {
      const s = kb.states.get(sid)!;
      if (s.decider !== "on_ball_defender" || !r2.has(sid) || out.has(sid)) continue;
      if (signature(kb, s, m) !== signature(kb, s, m2)) out.add(sid);
    }
  }
  return [...out];
}

interface Branch {
  name: string;
  states: Set<string>;
  opener: string;
}

function branches(kb: Kb): Branch[] {
  const start = startStateId(kb);
  if (start === undefined) return [];
  const out: Branch[] = [];
  for (const op of movesFrom(kb, start)) {
    if (op.branch === undefined) continue;
    const seen = new Set<string>();
    const queue = op.outcomes
      .map((o) => targetOf(kb, o))
      .filter((t): t is string => t !== null && t !== start);
    while (queue.length > 0) {
      const sid = queue.pop()!;
      if (seen.has(sid) || sid === start) continue;
      seen.add(sid);
      for (const mv of movesFrom(kb, sid))
        for (const o of mv.outcomes) {
          const t = targetOf(kb, o);
          if (t !== null) queue.push(t);
        }
    }
    out.push({ name: op.branch, states: seen, opener: op.id });
  }
  return out;
}

interface Witness {
  turns: number;
  path: string[];
  early: string[][];
  matchup: Matchup | null;
}

/** Longest simple path through this opener that one matchup allows, in alternating turns. */
function longestPath(kb: Kb, b: Branch, matchups: Matchup[]): Witness {
  const groups = new Map<string, Matchup>();
  for (const m of matchups) {
    const sig = [...kb.states.values()]
      .map((s) =>
        offered(kb, s, m)
          .map((mv) => mv.id)
          .join(","),
      )
      .join("|");
    if (!groups.has(sig)) groups.set(sig, m);
  }
  let best: Witness = { turns: 0, path: [], early: [], matchup: null };
  for (const m of groups.values()) {
    const w = longestPathUnder(kb, b, m);
    if (w.turns > best.turns) best = w;
  }
  return best;
}

function longestPathUnder(kb: Kb, b: Branch, m: Matchup): Witness {
  let best: { turns: number; path: string[] } = { turns: 0, path: [] };
  const early: string[][] = [];
  let budget = 200_000;
  const start = startStateId(kb)!;
  const dfs = (sid: string, path: string[], sides: Decider[], visited: Set<string>) => {
    if (--budget < 0) return;
    const turns = sides.filter((s, i) => i === 0 || s !== sides[i - 1]).length;
    if (turns > best.turns) best = { turns, path: [...path] };
    const here = kb.states.get(sid);
    for (const mv of here === undefined ? [] : offered(kb, here, m)) {
      if (sid === start && mv.id !== b.opener) continue;
      for (const o of mv.outcomes) {
        const t = targetOf(kb, o);
        const step = `${mv.id}.${o.key}`;
        if (t === null || t === start) {
          const n = [...sides, mv.side].filter((s, i, a) => i === 0 || s !== a[i - 1]).length;
          if (n < 4) early.push([...path, step]);
          if (n > best.turns) best = { turns: n, path: [...path, step] };
          continue;
        }
        if (visited.has(t)) continue;
        visited.add(t);
        dfs(t, [...path, step], [...sides, mv.side], visited);
        visited.delete(t);
      }
    }
  };
  dfs(start, [], [], new Set([start]));
  return { ...best, early, matchup: m };
}

export interface CoverageResult {
  findings: Finding[];
  markdown: string;
}

export function coverage(kb: Kb, gate: boolean): CoverageResult {
  const sev: Severity = gate ? "error" : "warning";
  const findings: Finding[] = [];
  const md: string[] = [
    `# Coverage report (${gate ? "pass/fail" : "report only, pass/fail from step 3"})`,
    "",
  ];
  if (startStateId(kb) === undefined) {
    md.push("No scenario yet.");
    return { findings, markdown: md.join("\n") };
  }
  const bs = branches(kb);
  const matchups = allMatchups();
  md.push("## V04 chain depth (>= 4 alternating turns per branch, under one matchup)", "");
  for (const b of bs) {
    const lp = longestPath(kb, b, matchups);
    md.push(`- **${b.name}**: ${lp.turns} turns via \`${lp.path.join(" -> ")}\``);
    if (lp.matchup !== null) {
      const traits = Object.entries(lp.matchup).filter(([k]) => k !== "strong_hand");
      md.push(`  - matchup: ${traits.map(([k, v]) => `${k}=${String(v)}`).join(", ")}`);
    }
    for (const e of lp.early.slice(0, 10)) md.push(`  - ends early: \`${e.join(" -> ")}\``);
    if (lp.turns < 4)
      findings.push(
        finding(
          kb,
          "V04",
          sev,
          b.opener,
          `branch ${b.name} has no path of 4 alternating turns (best ${lp.turns})`,
        ),
      );
  }
  md.push("", "## V05 side parity (each side >= 40% of windows per branch)", "");
  for (const b of bs) {
    const ws = [...b.states].map((id) => kb.states.get(id)!).filter((s) => s !== undefined);
    const d = ws.filter((s) => s.decider === "on_ball_defender").length;
    const o = ws.length - d;
    md.push(`- **${b.name}**: defender ${d}, attacker ${o}`);
    if (ws.length > 0 && (d / ws.length < 0.4 || o / ws.length < 0.4)) {
      findings.push(
        finding(kb, "V05", sev, b.opener, `branch ${b.name} parity defender ${d} / attacker ${o}`),
      );
    }
  }
  const flips = traitFlips(kb, matchups);
  md.push("", "## V12 matchup matters (>= 3 traits per side, >= 2 physical)", "");
  for (const side of ["ball_handler", "on_ball_defender"] as const) {
    const traits = [...new Set(flips.filter((f) => f.decider === side).map((f) => f.trait))];
    const physical = traits.filter((t) => (PHYSICAL_TRAITS as readonly string[]).includes(t));
    md.push(
      `- **${side}** windows: ${traits.length} traits matter (${traits.join(", ") || "none"}); physical ${physical.length}`,
    );
    for (const f of flips.filter((x) => x.decider === side).slice(0, 12)) {
      md.push(
        `  - ${f.trait} ${f.from} -> ${f.to} at \`${f.window}\`: \`${f.before}\` vs \`${f.after}\``,
      );
    }
    if (traits.length < 3 || physical.length < 2) {
      findings.push(
        finding(
          kb,
          "V12",
          sev,
          null,
          `${side} windows: ${traits.length} traits matter, ${physical.length} physical (need 3 and 2)`,
        ),
      );
    }
  }
  const style = styleWindows(kb, matchups);
  md.push(
    "",
    "## V15 defensive style (>= 3 defender windows differ, contain vs anticipate)",
    "",
    `- windows: ${style.join(", ") || "none"}`,
  );
  if (style.length < 3)
    findings.push(
      finding(
        kb,
        "V15",
        sev,
        null,
        `${style.length} defender windows change with quickness (need 3)`,
      ),
    );
  return { findings, markdown: md.join("\n") };
}
