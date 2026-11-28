import { VOCABULARY } from "../../poses/vocabulary.ts";
import {
  expectedAgreement,
  qualifies,
  readsHold,
  type Claim,
  type Move,
  type State,
} from "../../schema/index.ts";
import type { Finding } from "./findings.ts";
import { finding, movesFrom, other, reachable, startStateId, valueForMover } from "./graph.ts";
import { scenarioOf, type Kb } from "./load.ts";

export interface Validator {
  id: string;
  name: string;
  run(kb: Kb): Finding[];
}

const V02: Validator = {
  id: "V02",
  name: "References",
  run(kb) {
    const out: Finding[] = [];
    const miss = (rec: string, what: string, ref: string) =>
      out.push(finding(kb, "V02", "error", rec, `${what} '${ref}' does not exist`));
    const claim = (rec: string, ids: readonly string[]) =>
      ids.forEach((c) => {
        if (!kb.claims.has(c)) miss(rec, "claim", c);
      });
    for (const m of kb.moves.values()) {
      for (const s of m.from_states) if (!kb.states.has(s)) miss(m.id, "from_state", s);
      for (const c of m.counters) if (!kb.moves.has(c)) miss(m.id, "counter", c);
      if (!kb.poses.has(m.poses)) miss(m.id, "pose sequence", m.poses);
      claim(m.id, m.verification.claims);
      for (const o of m.outcomes) {
        if (o.next_state !== undefined && !kb.states.has(o.next_state)) {
          miss(m.id, `outcome ${o.key} next_state`, o.next_state);
        }
        if (o.poses !== undefined && !kb.poses.has(o.poses)) miss(m.id, "pose sequence", o.poses);
        if (o.likelihood !== undefined) {
          claim(m.id, o.likelihood.base_claims);
          o.likelihood.shifts.forEach((s) => claim(m.id, s.claims));
        }
      }
    }
    for (const p of kb.principles.values()) {
      for (const id of [...p.followed_by, ...p.broken_by, ...p.exploited_by]) {
        if (!kb.moves.has(id)) miss(p.id, "move", id);
      }
      claim(p.id, p.verification.claims);
    }
    for (const sc of kb.scenarios.values()) {
      if (!kb.states.has(sc.start_state)) miss(sc.id, "start_state", sc.start_state);
    }
    return out;
  },
};

function beatenDecider(s: State): boolean {
  const p = Object.values(s.players).find((pl) => pl.role === s.decider);
  if (p === undefined) return false;
  if (p.role === "on_ball_defender") return ["on_hip", "trailing", "overrun"].includes(p.position);
  return s.ball.status === "picked_up" || s.ball.position === "exposed";
}

const V03: Validator = {
  id: "V03",
  name: "Two-sided counters",
  run(kb) {
    const out: Finding[] = [];
    const start = startStateId(kb);
    for (const m of kb.moves.values()) {
      for (const sid of m.from_states) {
        const s = kb.states.get(sid);
        if (s !== undefined && s.decider !== m.side) {
          out.push(
            finding(kb, "V03", "error", m.id, `offered in ${sid}, which ${s.decider} decides`),
          );
        }
      }
      for (const o of m.outcomes) {
        if (o.next_state === undefined) continue;
        const s = kb.states.get(o.next_state);
        if (s === undefined) continue;
        if (!movesFrom(kb, s.id).some((n) => n.side === s.decider)) {
          out.push(finding(kb, "V03", "error", m.id, `${s.id} offers no move to its decider`));
        }
        if (s.decider !== m.side) continue;
        const opener = start !== undefined && m.from_states.includes(start);
        const okSetup = s.window === "setup" && opener;
        const okRecovery = s.window === "recovery" && beatenDecider(s);
        if (!okSetup && !okRecovery) {
          out.push(
            finding(
              kb,
              "V03",
              "error",
              m.id,
              `outcome ${o.key} hands ${s.id} back to the same side`,
            ),
          );
        }
      }
    }
    for (const s of kb.states.values()) {
      if (s.window !== "setup" && s.window !== "recovery") continue;
      for (const n of movesFrom(kb, s.id)) {
        for (const o of n.outcomes) {
          const t = o.next_state === undefined ? undefined : kb.states.get(o.next_state);
          if (t !== undefined && t.decider === s.decider) {
            out.push(
              finding(
                kb,
                "V03",
                "error",
                n.id,
                `${s.window} window ${s.id} leads to a third same-side window ${t.id}`,
              ),
            );
          }
        }
      }
    }
    for (const m of kb.moves.values()) {
      for (const c of m.counters) {
        const cm = kb.moves.get(c);
        if (cm === undefined) continue;
        const lands = cm.outcomes.some(
          (o) => o.next_state !== undefined && m.from_states.includes(o.next_state),
        );
        if (!lands || cm.side === m.side) {
          out.push(
            finding(
              kb,
              "V03",
              "error",
              m.id,
              `counters '${c}' but the graph doesn't lead from it to this move`,
            ),
          );
        }
      }
      for (const cm of kb.moves.values()) {
        if (cm.side === m.side || m.counters.includes(cm.id)) continue;
        if (
          cm.outcomes.some(
            (o) => o.next_state !== undefined && m.from_states.includes(o.next_state),
          )
        ) {
          out.push(
            finding(
              kb,
              "V03",
              "warning",
              m.id,
              `answers '${cm.id}' in the graph but doesn't list it in counters`,
            ),
          );
        }
      }
    }
    return out;
  },
};

const emptyCond = (o: object) =>
  Object.values(o).every(
    (v) => v === undefined || (typeof v === "object" && Object.keys(v).length === 0),
  );
/** V11 owns moves with no conditions at all, so V06 skips them. */
const hasNoConditions = (m: Move) => emptyCond(m.reads) && emptyCond(m.matchup);

const V06: Validator = {
  id: "V06",
  name: "Reads on the other role",
  run(kb) {
    const out: Finding[] = [];
    const nonEmpty = (o: object | undefined) => o !== undefined && Object.keys(o).length > 0;
    for (const m of kb.moves.values()) {
      if (hasNoConditions(m)) continue;
      const ok =
        m.side === "on_ball_defender"
          ? nonEmpty(m.reads.ball_handler) || nonEmpty(m.reads.ball)
          : nonEmpty(m.reads.on_ball_defender);
      if (!ok)
        out.push(
          finding(kb, "V06", "error", m.id, `${m.side} move has no reads on ${other(m.side)}`),
        );
    }
    return out;
  },
};

const V07: Validator = {
  id: "V07",
  name: "Likelihood tiers",
  run(kb) {
    const out: Finding[] = [];
    for (const m of kb.moves.values()) {
      const keys = new Set<string>();
      for (const o of m.outcomes) {
        if (keys.has(o.key))
          out.push(finding(kb, "V07", "error", m.id, `duplicate outcome key ${o.key}`));
        keys.add(o.key);
        if (m.outcomes.length >= 2 && o.likelihood === undefined) {
          out.push(finding(kb, "V07", "error", m.id, `outcome ${o.key} needs a likelihood tier`));
        }
        if (m.outcomes.length === 1 && o.likelihood !== undefined) {
          out.push(finding(kb, "V07", "error", m.id, `a single-outcome move has no tier`));
        }
      }
    }
    return out;
  },
};

const V08: Validator = {
  id: "V08",
  name: "No sure things",
  run(kb) {
    const out: Finding[] = [];
    for (const m of kb.moves.values()) {
      const ends = m.outcomes.some((o) => o.terminal !== undefined && o.terminal !== "not_modeled");
      if (ends && !m.outcomes.some((o) => valueForMover(m, o) === "bad")) {
        out.push(
          finding(
            kb,
            "V08",
            "error",
            m.id,
            `can end the possession but has no outcome bad for ${m.side}`,
          ),
        );
      }
    }
    return out;
  },
};

const V09: Validator = {
  id: "V09",
  name: "No dead ends",
  run(kb) {
    const out: Finding[] = [];
    if (startStateId(kb) === undefined) return out;
    const seen = reachable(kb);
    for (const s of kb.states.values()) {
      if (!seen.has(s.id))
        out.push(finding(kb, "V09", "error", s.id, `not reachable from the start`));
      if (movesFrom(kb, s.id).length === 0)
        out.push(finding(kb, "V09", "error", s.id, `offers no moves`));
    }
    const exits = new Set<string>();
    let grew = true;
    while (grew) {
      grew = false;
      for (const s of kb.states.values()) {
        if (exits.has(s.id)) continue;
        const ok = movesFrom(kb, s.id).some((m) =>
          m.outcomes.some(
            (o) =>
              o.terminal !== undefined ||
              o.reset !== undefined ||
              (o.next_state !== undefined && exits.has(o.next_state)),
          ),
        );
        if (ok) {
          exits.add(s.id);
          grew = true;
        }
      }
    }
    for (const s of kb.states.values()) {
      if (!exits.has(s.id))
        out.push(finding(kb, "V09", "error", s.id, `can't reach a terminal or a reset`));
    }
    return out;
  },
};

const V10: Validator = {
  id: "V10",
  name: "Reads satisfiable",
  run(kb) {
    const out: Finding[] = [];
    for (const m of kb.moves.values()) {
      for (const sid of m.from_states) {
        const s = kb.states.get(sid);
        if (s !== undefined && !readsHold(m.reads, s)) {
          out.push(finding(kb, "V10", "error", m.id, `reads don't hold in from_state ${sid}`));
        }
      }
    }
    return out;
  },
};

const V11: Validator = {
  id: "V11",
  name: "Conditional only",
  run(kb) {
    const out: Finding[] = [];
    for (const m of kb.moves.values()) {
      if (hasNoConditions(m)) {
        out.push(finding(kb, "V11", "error", m.id, `has no reads or matchup conditions`));
      }
    }
    return out;
  },
};

const V13: Validator = {
  id: "V13",
  name: "Research",
  run(kb) {
    const out: Finding[] = [];
    for (const c of kb.claims.values()) {
      const want = expectedAgreement(c);
      if (c.agreement === "conflicting") {
        if (c.conflict === undefined)
          out.push(finding(kb, "V13", "error", c.id, `conflicting claim needs a 'conflict' note`));
      } else if (c.agreement !== want) {
        out.push(
          finding(
            kb,
            "V13",
            "error",
            c.id,
            `agreement is '${c.agreement}' but its read, countable sources make it '${want}'`,
          ),
        );
      }
    }
    const check = (rec: Move | { id: string; verification: Move["verification"] }) => {
      const v = rec.verification;
      if (v.status !== "sourced") return;
      const qualified = v.claims
        .map((id) => kb.claims.get(id))
        .filter((c): c is Claim => c !== undefined && qualifies(c));
      if (qualified.length === 0) {
        out.push(
          finding(
            kb,
            "V13",
            "error",
            rec.id,
            `status sourced needs a claim with a read, countable source`,
          ),
        );
      } else if (qualified.every((c) => c.agreement === "single_source")) {
        out.push(finding(kb, "V13", "warning", rec.id, `sourced from single-source claims only`));
      }
    };
    kb.moves.forEach(check);
    kb.principles.forEach(check);
    return out;
  },
};

const V14: Validator = {
  id: "V14",
  name: "Principles",
  run(kb) {
    const out: Finding[] = [];
    for (const p of kb.principles.values()) {
      const side = (id: string) => kb.moves.get(id)?.side;
      const bad = (id: string, wantSame: boolean) => {
        const s = side(id);
        return s !== undefined && (s === p.side) !== wantSame;
      };
      for (const id of p.followed_by)
        if (bad(id, true))
          out.push(finding(kb, "V14", "error", p.id, `followed_by ${id} is not a ${p.side} move`));
      for (const id of p.broken_by)
        if (bad(id, true))
          out.push(finding(kb, "V14", "error", p.id, `broken_by ${id} is not a ${p.side} move`));
      for (const id of p.exploited_by)
        if (bad(id, false))
          out.push(
            finding(kb, "V14", "error", p.id, `exploited_by ${id} must be the other side's move`),
          );
    }
    return out;
  },
};

const V16: Validator = {
  id: "V16",
  name: "Anchors",
  run(kb) {
    const out: Finding[] = [];
    const sc = scenarioOf(kb);
    if (sc === undefined) return out;
    for (const s of kb.states.values()) {
      for (const p of sc.players) {
        const st = s.players[p.id];
        if (st === undefined)
          out.push(finding(kb, "V16", "error", s.id, `player ${p.id} has no anchor`));
        else if (st.role !== p.role)
          out.push(
            finding(
              kb,
              "V16",
              "error",
              s.id,
              `player ${p.id} is ${p.role} in the scenario, ${st.role} here`,
            ),
          );
      }
      for (const pid of Object.keys(s.players)) {
        if (!sc.players.some((p) => p.id === pid))
          out.push(finding(kb, "V16", "error", s.id, `unknown player ${pid}`));
      }
      if (s.players[s.ball.holder] === undefined)
        out.push(
          finding(kb, "V16", "error", s.id, `ball holder ${s.ball.holder} is not in this state`),
        );
      const bySpot = new Map<string, string[]>();
      for (const st of Object.values(s.players))
        bySpot.set(st.spot, [...(bySpot.get(st.spot) ?? []), st.role]);
      for (const [spot, roles] of bySpot) {
        const onBallPair =
          roles.length === 2 &&
          roles.includes("ball_handler") &&
          roles.includes("on_ball_defender");
        if (roles.length > 1 && !onBallPair)
          out.push(finding(kb, "V16", "error", s.id, `${roles.join(" and ")} share spot ${spot}`));
      }
    }
    return out;
  },
};

export function poseHandoffFindings(
  kb: Kb,
  vocabulary: Readonly<Record<string, unknown>> = VOCABULARY,
): Finding[] {
  const out: Finding[] = [];
  for (const sequence of kb.poses.values()) {
    const missing = new Set<string>();
    for (const track of Object.values(sequence.tracks)) {
      if (track === undefined) continue;
      for (const key of track.keys) {
        if (vocabulary[key.pose] === undefined) missing.add(key.pose);
      }
    }
    for (const pose of missing)
      out.push(
        finding(
          kb,
          "V18",
          "error",
          sequence.id,
          `pose sequence ${sequence.id} uses pose '${pose}' without a production definition`,
        ),
      );
  }
  return out;
}

const V18: Validator = {
  id: "V18",
  name: "Pose handoff",
  run(kb) {
    return poseHandoffFindings(kb);
  },
};

const V19: Validator = {
  id: "V19",
  name: "Segment shape",
  run(kb) {
    const out: Finding[] = [];
    const part = (id: string) => kb.poses.get(id)?.part;
    for (const m of kb.moves.values()) {
      if (part(m.poses) === "resolution")
        out.push(finding(kb, "V19", "error", m.id, `move poses must be an attempt segment`));
      for (const o of m.outcomes) {
        if (o.poses !== undefined && part(o.poses) === "attempt")
          out.push(
            finding(
              kb,
              "V19",
              "error",
              m.id,
              `outcome ${o.key} poses must be a resolution segment`,
            ),
          );
      }
    }
    for (const ps of kb.poses.values()) {
      for (const [role, t] of Object.entries(ps.tracks)) {
        if (t === undefined) continue;
        const beats = t.keys.map((k) => k.beat);
        if (beats.some((b, i) => (i > 0 && b <= beats[i - 1]!) || b > ps.beats)) {
          out.push(
            finding(
              kb,
              "V19",
              "error",
              ps.id,
              `${role} keys must ascend and stay within ${ps.beats} beats`,
            ),
          );
        }
        if (t.travel !== undefined && ps.part === "attempt")
          out.push(finding(kb, "V19", "error", ps.id, `travel belongs in resolution segments`));
      }
      const ballBeats = ps.ball.map((b) => b.beat);
      if (ballBeats.some((b, i) => (i > 0 && b <= ballBeats[i - 1]!) || b > ps.beats)) {
        out.push(
          finding(
            kb,
            "V19",
            "error",
            ps.id,
            `ball keys must ascend and stay within ${ps.beats} beats`,
          ),
        );
      }
    }
    return out;
  },
};

const V20: Validator = {
  id: "V20",
  name: "Openers",
  run(kb) {
    const out: Finding[] = [];
    const start = startStateId(kb);
    if (start === undefined) return out;
    for (const m of kb.moves.values()) {
      const opener = m.from_states.includes(start);
      if (opener && m.branch === undefined)
        out.push(finding(kb, "V20", "error", m.id, `an opener needs a branch`));
      if (!opener && m.branch !== undefined)
        out.push(finding(kb, "V20", "error", m.id, `only openers carry a branch`));
    }
    return out;
  },
};

export const STRUCTURAL: readonly Validator[] = [
  V02,
  V03,
  V06,
  V07,
  V08,
  V09,
  V10,
  V11,
  V13,
  V14,
  V16,
  V18,
  V19,
  V20,
];
