import { describe, expect, it } from "vitest";
import { load, type Kb } from "../../engine/load.ts";
import { offered } from "../../engine/rules.ts";
import { step } from "../../engine/step.ts";
import type { Segment } from "../../engine/timeline.ts";
import { VOCABULARY } from "../../poses/vocabulary.ts";
import type { Vec3Tuple } from "../../poses/types.ts";
import { frame } from "../../render/frame.ts";
import { COURT_BOUNDS, mapPlayers } from "../../render/spot-map.ts";
import type { Matchup } from "../../schema/index.ts";

const edges = ["attacker_edge", "even", "defender_edge"] as const;
const matchups: Matchup[] = [];
for (const quickness of edges)
  for (const size_length of edges)
    for (const strength of edges)
      for (const strong_hand_handle of edges)
        for (const weak_hand_handle of edges)
          for (const shooting_threat of ["none", "streaky", "reliable"] as const)
            for (const scouted_strong_hand of ["known", "unknown"] as const)
              matchups.push({
                quickness,
                size_length,
                strength,
                strong_hand_handle,
                weak_hand_handle,
                shooting_threat,
                scouted_strong_hand,
                strong_hand: { p1: "right" },
              });

const distance = (a: Vec3Tuple, b: Vec3Tuple): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const angleDistance = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const reachable = (kb: Kb, matchup: Matchup): Set<string> => {
  const seen = new Set<string>();
  const queue = [[...kb.scenarios.values()][0]!.start_state];
  while (queue.length > 0) {
    const stateId = queue.pop()!;
    if (seen.has(stateId)) continue;
    seen.add(stateId);
    for (const move of offered(kb, stateId, matchup))
      for (const outcome of move.outcomes) {
        const next =
          outcome.next_state ??
          (outcome.reset === undefined ? null : [...kb.scenarios.values()][0]!.start_state);
        if (next !== null) queue.push(next);
      }
  }
  return seen;
};

type Triple = {
  readonly stateId: string;
  readonly moveId: string;
  readonly outcomeKey: string;
  readonly matchup: Matchup;
};

const reachableTriples = (kb: Kb): Triple[] => {
  const triples = new Map<string, Triple>();
  for (const matchup of matchups)
    for (const stateId of reachable(kb, matchup))
      for (const move of offered(kb, stateId, matchup))
        for (const outcome of move.outcomes) {
          const key = `${stateId}/${move.id}/${outcome.key}`;
          if (!triples.has(key))
            triples.set(key, { stateId, moveId: move.id, outcomeKey: outcome.key, matchup });
        }
  return [...triples.values()];
};

const ballTrack = (segment: Segment): readonly { readonly t: number; readonly at: string }[] => {
  const value = segment as unknown as {
    readonly ballTrack?: readonly { readonly t: number; readonly at: string }[];
    readonly ball?: unknown;
  };
  return value.ballTrack ?? (Array.isArray(value.ball) ? value.ball : []);
};

describe("renderer production gate", () => {
  const kb = load();
  const triples = reachableTriples(kb);

  it("defines every pose id used by authored knowledge", () => {
    const used = new Set(
      [...kb.poses.values()].flatMap((sequence) =>
        Object.values(sequence.tracks).flatMap((track) =>
          track === undefined ? [] : track.keys.map((key) => key.pose),
        ),
      ),
    );
    expect([...used].filter((pose) => VOCABULARY[pose] === undefined)).toEqual([]);
  });

  it("samples every reachable state, move and outcome at 120 Hz", () => {
    let samples = 0;
    let plantWarnings = 0;
    let dribbleStarts = 0;
    let jabs = 0;

    for (const triple of triples) {
      const result = step(kb, triple.stateId, triple.moveId, triple.matchup, {
        forcedOutcome: triple.outcomeKey,
      });
      for (const segment of result.segments) {
        const expected = mapPlayers(segment.anchors.end);
        const plantedOrigins = new Map<string, Partial<Record<"left" | "right", Vec3Tuple>>>();
        const stepMs = 1000 / 120;
        for (let sampleTime = segment.t0; sampleTime <= segment.t1 + 0.001; sampleTime += stepMs) {
          const time = Math.min(segment.t1, sampleTime);
          const value = frame([segment], time);
          const players = Object.entries(value.players);
          expect(players.length).toBeGreaterThanOrEqual(2);
          for (let a = 0; a < players.length; a += 1) {
            const [id, player] = players[a]!;
            const pelvis = player.joints.pelvis;
            expect(pelvis[0]).toBeGreaterThanOrEqual(COURT_BOUNDS.minX - 0.3);
            expect(pelvis[0]).toBeLessThanOrEqual(COURT_BOUNDS.maxX + 0.3);
            expect(pelvis[2]).toBeGreaterThanOrEqual(COURT_BOUNDS.minZ - 0.3);
            expect(pelvis[2]).toBeLessThanOrEqual(COURT_BOUNDS.maxZ + 0.3);
            for (let b = a + 1; b < players.length; b += 1)
              expect(distance(pelvis, players[b]![1].joints.pelvis)).toBeGreaterThanOrEqual(0.35);

            const origins = plantedOrigins.get(id) ?? {};
            for (const foot of player.plantedFeet) {
              const ankle = foot === "left" ? player.joints.leftAnkle : player.joints.rightAnkle;
              const origin = origins[foot];
              if (origin === undefined) origins[foot] = ankle;
              else if (distance(origin, ankle) >= 0.02) plantWarnings += 1;
            }
            plantedOrigins.set(id, origins);
          }
          expect(["hand", "dribble", "flight", "loose"]).toContain(value.ball.mode);
          expect(value.ball.position.every(Number.isFinite)).toBe(true);
          samples += 1;
          if (time === segment.t1) break;
        }

        const endpoint = frame([segment], segment.t1);
        for (const [id, anchor] of Object.entries(expected)) {
          const player = endpoint.players[id]!;
          expect(
            Math.hypot(player.root[0] - anchor.x, player.root[2] - anchor.z),
          ).toBeLessThanOrEqual(0.01);
          expect(angleDistance(player.yaw, anchor.yaw)).toBeLessThanOrEqual((0.5 * Math.PI) / 180);
        }

        const track = ballTrack(segment);
        const startsDribble =
          segment.part === "attempt" &&
          track.some(
            (key) =>
              key.t === segment.t0 &&
              (key.at.startsWith("dribble_") || key.at.startsWith("cross_to_")),
          ) &&
          segment.ball.start.status === "triple_threat";
        if (startsDribble) {
          const start = frame([segment], segment.t0);
          expect(start.ball.mode).not.toBe("hand");
          const holderId = Object.entries(segment.anchors.start).find(
            ([, anchor]) =>
              (anchor as unknown as { readonly role?: string }).role === "ball_handler",
          )?.[0];
          expect(holderId).toBeDefined();
          const player = start.players[holderId!]!;
          const targetPose = segment.tracks[holderId!]!.at(-1)!.pose;
          const pivot = /strong/.test(targetPose) ? "left" : "right";
          expect(
            player.plantedFeet,
            `${triple.stateId}/${triple.moveId}/${triple.outcomeKey} ${segment.part} ${targetPose}`,
          ).toContain(pivot);
          dribbleStarts += 1;
        }

        const holderId = Object.entries(segment.anchors.start).find(
          ([, anchor]) => (anchor as unknown as { readonly role?: string }).role === "ball_handler",
        )?.[0];
        if (holderId !== undefined) {
          const targetPose = segment.tracks[holderId]!.at(-1)!.pose;
          if (targetPose === "bh_jab_strong" || targetPose === "bh_jab_weak") {
            const endpointPlayer = endpoint.players[holderId]!;
            const jabFoot =
              targetPose === "bh_jab_strong"
                ? endpointPlayer.joints.rightAnkle
                : endpointPlayer.joints.leftAnkle;
            const pivotFoot =
              targetPose === "bh_jab_strong"
                ? endpointPlayer.joints.leftAnkle
                : endpointPlayer.joints.rightAnkle;
            expect(jabFoot[2]).toBeLessThan(pivotFoot[2]);
            expect(targetPose === "bh_jab_strong" ? jabFoot[0] : -jabFoot[0]).toBeGreaterThan(0);
            jabs += 1;
          }
        }
      }
    }

    console.log(
      `render gate: ${triples.length} triples, ${samples} frame samples, ${dribbleStarts} dribble starts, ${jabs} jabs, ${plantWarnings} planted-foot warnings`,
    );
    expect(triples.length).toBeGreaterThan(0);
    expect(dribbleStarts).toBeGreaterThan(0);
    expect(jabs).toBeGreaterThan(0);
    expect(plantWarnings).toBe(0);
  }, 60_000);
});
