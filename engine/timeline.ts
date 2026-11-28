import type {
  Ball,
  Move,
  Outcome,
  PlayerState,
  PoseSequence,
  Scenario,
  State,
} from "../schema/index.ts";
import type { Kb } from "./load.ts";

type Anchor = PlayerState;
type PoseKey = {
  t: number;
  pose: PoseSequence["tracks"]["ball_handler"]["keys"][number]["pose"];
  ease: PoseSequence["tracks"]["ball_handler"]["keys"][number]["ease"];
};
type BallKey = { t: number; at: PoseSequence["ball"][number]["at"] };

export interface Segment {
  t0: number;
  t1: number;
  move: string;
  side: Move["side"];
  part: "attempt" | "resolution";
  tracks: Record<string, PoseKey[]>;
  ballTrack: BallKey[];
  anchors: { start: Record<string, Anchor>; end: Record<string, Anchor> };
  ball: { start: Ball; end: Ball };
}

function anchors(state: State): Record<string, Anchor> {
  return Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p }]));
}

function sequenceSegment(
  scenario: Scenario,
  sequence: PoseSequence,
  move: Move,
  part: Segment["part"],
  start: State,
  end: State,
  t0: number,
): Segment {
  if (sequence.part !== part) throw new Error(`${sequence.id} is not a ${part} sequence`);
  const t1 = t0 + sequence.beats * 100;
  const tracks: Segment["tracks"] = {};
  for (const player of scenario.players) {
    const authored = sequence.tracks[player.role];
    const keys: PoseKey[] = authored
      ? authored.keys.map((key) => ({ t: t0 + key.beat * 100, pose: key.pose, ease: key.ease }))
      : [{ t: t0, pose: "any_idle", ease: "hold" }];
    if (keys[0]!.t !== t0) keys.unshift({ t: t0, pose: keys[0]!.pose, ease: "hold" });
    if (keys.at(-1)!.t !== t1) keys.push({ t: t1, pose: keys.at(-1)!.pose, ease: "hold" });
    tracks[player.id] = keys;
  }
  const ball = sequence.ball.map((key) => ({ t: t0 + key.beat * 100, at: key.at }));
  if (ball[0]!.t !== t0) ball.unshift({ t: t0, at: ball[0]!.at });
  if (ball.at(-1)!.t !== t1) ball.push({ t: t1, at: ball.at(-1)!.at });
  return {
    t0,
    t1,
    move: move.id,
    side: move.side,
    part,
    tracks,
    ballTrack: ball,
    anchors: { start: anchors(start), end: anchors(end) },
    ball: { start: { ...start.ball }, end: { ...end.ball } },
  };
}

function settle(
  scenario: Scenario,
  attempt: Segment,
  move: Move,
  start: State,
  end: State,
): Segment {
  const t0 = attempt.t1;
  const t1 = t0 + 200;
  const tracks = Object.fromEntries(
    scenario.players.map((player) => {
      const pose = attempt.tracks[player.id]!.at(-1)!.pose;
      return [
        player.id,
        [
          { t: t0, pose, ease: "hold" },
          { t: t1, pose, ease: "hold" },
        ],
      ];
    }),
  ) as Segment["tracks"];
  const at = attempt.ballTrack.at(-1)!.at;
  return {
    t0,
    t1,
    move: move.id,
    side: move.side,
    part: "resolution",
    tracks,
    ballTrack: [
      { t: t0, at },
      { t: t1, at },
    ],
    anchors: { start: anchors(start), end: anchors(end) },
    ball: { start: { ...start.ball }, end: { ...end.ball } },
  };
}

export function segmentsFor(
  kb: Kb,
  from: State,
  move: Move,
  outcome: Outcome,
  t0 = 0,
): [Segment, Segment] {
  const scenario = [...kb.scenarios.values()][0]!;
  const destinationId =
    outcome.next_state ?? (outcome.reset !== undefined ? scenario.start_state : from.id);
  const destination = kb.states.get(destinationId);
  if (destination === undefined) throw new Error(`unknown destination ${destinationId}`);
  const sequence = kb.poses.get(move.poses);
  if (sequence === undefined) throw new Error(`unknown pose sequence ${move.poses}`);
  const attempt = sequenceSegment(scenario, sequence, move, "attempt", from, from, t0);
  const resolution =
    outcome.poses === undefined
      ? settle(scenario, attempt, move, from, destination)
      : sequenceSegment(
          scenario,
          kb.poses.get(outcome.poses)!,
          move,
          "resolution",
          from,
          destination,
          attempt.t1,
        );
  return [attempt, resolution];
}
