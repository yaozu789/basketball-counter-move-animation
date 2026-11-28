import { describe, expect, it } from "vitest";
import { load } from "../../engine/load.ts";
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

type Triple = {
  readonly stateId: string;
  readonly moveId: string;
  readonly outcomeKey: string;
  readonly matchup: Matchup;
};

const authoredTriples = (kb: ReturnType<typeof load>): Triple[] => {
  const neutral: Matchup = {
    quickness: "even",
    size_length: "even",
    strength: "even",
    strong_hand_handle: "even",
    weak_hand_handle: "even",
    shooting_threat: "streaky",
    scouted_strong_hand: "known",
    strong_hand: { p1: "right" },
  };
  const triples: Triple[] = [];
  for (const move of kb.moves.values())
    for (const stateId of move.from_states) {
      const matchup = [neutral, ...matchups].find((candidate) =>
        offered(kb, stateId, candidate).some((candidateMove) => candidateMove.id === move.id),
      );
      if (matchup === undefined)
        throw new Error(`no eligible matchup for ${move.id} at ${stateId}`);
      for (const outcome of move.outcomes)
        triples.push({ stateId, moveId: move.id, outcomeKey: outcome.key, matchup });
    }
  return triples;
};

const ballTrack = (segment: Segment): readonly { readonly t: number; readonly at: string }[] => {
  const value = segment as unknown as {
    readonly ballTrack?: readonly { readonly t: number; readonly at: string }[];
    readonly ball?: unknown;
  };
  return value.ballTrack ?? (Array.isArray(value.ball) ? value.ball : []);
};

type DribbleStartSample = {
  readonly ballMode: string;
  readonly ankle: Vec3Tuple;
  readonly toe: Vec3Tuple;
};

const isDribbleStart = (segment: Segment, holderId: string): boolean => {
  const authored = ballTrack(segment).some(
    (key) =>
      key.t === segment.t0 && (key.at.startsWith("dribble_") || key.at.startsWith("cross_to_")),
  );
  return (
    segment.part === "attempt" &&
    segment.ball.start.status === "triple_threat" &&
    (authored || segment.tracks[holderId]?.at(-1)?.pose === "bh_rip_through")
  );
};

const pivotFoot = (segment: Segment, holderId: string): "left" | "right" => {
  const targetPose = segment.tracks[holderId]!.at(-1)!.pose;
  const planted = VOCABULARY[targetPose]?.planted ?? [];
  if (planted.length === 1) return planted[0]!;
  return targetPose.includes("strong") ? "left" : "right";
};

const checkDribbleStart = (
  samples: readonly DribbleStartSample[],
  label: string,
): { readonly released: boolean; readonly movedAfterRelease: boolean } => {
  if (samples.length === 0) throw new Error(`${label}: no F-18 samples`);
  const origin = samples[0]!;
  let released = origin.ballMode !== "hand";
  let movedAfterRelease = false;
  for (const sample of samples) {
    const moved =
      distance(sample.ankle, origin.ankle) > 0.002 || distance(sample.toe, origin.toe) > 0.002;
    if (moved && !released) throw new Error(`${label}: pivot moved before ball release`);
    if (sample.ballMode === "hand" && moved)
      throw new Error(`${label}: pivot drifted while ball was in hand`);
    if (sample.ballMode !== "hand") released = true;
    else continue;
    if (moved) movedAfterRelease = true;
  }
  if (!released) throw new Error(`${label}: ball never left the hand`);
  return { released, movedAfterRelease };
};

describe("renderer production gate", () => {
  const kb = load();
  const triples = authoredTriples(kb);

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

  it("proves the F-18 guard rejects a lifted pivot before release", () => {
    expect(() =>
      checkDribbleStart(
        [
          { ballMode: "hand", ankle: [0, 0, 0], toe: [0, 0, -0.3] },
          { ballMode: "hand", ankle: [0, 0.003, 0], toe: [0, 0.003, -0.3] },
          { ballMode: "dribble", ankle: [0, 0.003, 0], toe: [0, 0.003, -0.3] },
        ],
        "lifted-pivot fixture",
      ),
    ).toThrow("pivot moved before ball release");
  });

  it("samples every reachable state, move and outcome at 120 Hz", () => {
    let samples = 0;
    let plantWarnings = 0;
    let dribbleStarts = 0;
    let dribbleStartSamples = 0;
    let jabs = 0;

    for (const triple of triples) {
      const result = step(kb, triple.stateId, triple.moveId, triple.matchup, {
        forcedOutcome: triple.outcomeKey,
      });
      const attempt = result.segments[0];
      const holderId = Object.entries(attempt.anchors.start).find(
        ([, anchor]) => anchor.role === "ball_handler",
      )?.[0];
      if (holderId !== undefined && isDribbleStart(attempt, holderId)) {
        const pivot = pivotFoot(attempt, holderId);
        const start = result.segments[0]!.t0;
        const end = result.segments.at(-1)!.t1;
        const transitionSamples: DribbleStartSample[] = [];
        for (let time = start; time <= end + 0.001; time += 1000 / 120) {
          const value = frame(result.segments, Math.min(time, end));
          const player = value.players[holderId]!;
          transitionSamples.push({
            ballMode: value.ball.mode,
            ankle: pivot === "left" ? player.joints.leftAnkle : player.joints.rightAnkle,
            toe: pivot === "left" ? player.joints.leftToe : player.joints.rightToe,
          });
          if (time >= end) break;
        }
        const checked = checkDribbleStart(
          transitionSamples,
          `${triple.stateId}/${triple.moveId}/${triple.outcomeKey}`,
        );
        const destination = result.segments.at(-1)!.anchors.end;
        const roots = mapPlayers(destination);
        const starts = mapPlayers(attempt.anchors.start);
        const rootMoved = Math.hypot(
          roots[holderId]!.x - starts[holderId]!.x,
          roots[holderId]!.z - starts[holderId]!.z,
        );
        if (rootMoved > 0.02) expect(checked.movedAfterRelease).toBe(true);
        dribbleStarts += 1;
        dribbleStartSamples += transitionSamples.length;
      }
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

        const segmentHolderId = Object.entries(segment.anchors.start).find(
          ([, anchor]) => anchor.role === "ball_handler",
        )?.[0];
        if (segmentHolderId !== undefined) {
          const targetPose = segment.tracks[segmentHolderId]!.at(-1)!.pose;
          if (targetPose === "bh_jab_strong" || targetPose === "bh_jab_weak") {
            const endpointPlayer = endpoint.players[segmentHolderId]!;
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
      `render gate: ${triples.length} triples, ${samples} frame samples, ${dribbleStarts} dribble starts / ${dribbleStartSamples} F-18 samples, ${jabs} jabs, ${plantWarnings} planted-foot warnings`,
    );
    expect(triples.length).toBeGreaterThan(0);
    expect(dribbleStarts).toBeGreaterThan(0);
    expect(jabs).toBeGreaterThan(0);
    expect(plantWarnings).toBe(0);
  }, 60_000);
});
