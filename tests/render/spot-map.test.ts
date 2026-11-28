import { describe, expect, it } from "vitest";
import { load } from "../../engine/load.ts";
import { mapPlayers, type CourtAnchor } from "../../render/spot-map.ts";

const kb = load();
const RIM = { x: 0, z: 0.35 } as const;
const LINE_TOLERANCE = 0.75;
const YAW_TOLERANCE = Math.PI / 6;

type PlayerAnchor = {
  readonly role?: string;
  readonly position?: string;
  readonly facing?: string;
};

const angleDistance = (a: number, b: number): number =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const distToRim = (point: CourtAnchor): number => Math.hypot(point.x - RIM.x, point.z - RIM.z);

const towardRim = (attacker: CourtAnchor) => {
  const dx = RIM.x - attacker.x;
  const dz = RIM.z - attacker.z;
  const length = Math.hypot(dx, dz) || 1;
  return { x: dx / length, z: dz / length, length };
};

const alongLine = (attacker: CourtAnchor, point: CourtAnchor): number => {
  const forward = towardRim(attacker);
  return (point.x - attacker.x) * forward.x + (point.z - attacker.z) * forward.z;
};

const lateralOffset = (attacker: CourtAnchor, point: CourtAnchor): number => {
  const forward = towardRim(attacker);
  return Math.abs(-(point.z - attacker.z) * forward.x + (point.x - attacker.x) * forward.z);
};

const crossTrack = (attacker: CourtAnchor, point: CourtAnchor): number =>
  lateralOffset(attacker, point);

const onBallPairs = [...kb.states.values()].flatMap((state) => {
  const entries = Object.entries(state.players);
  const attacker = entries.find(([, player]) => (player as PlayerAnchor).role === "ball_handler");
  const defender = entries.find(
    ([, player]) => (player as PlayerAnchor).role === "on_ball_defender",
  );
  if (attacker === undefined || defender === undefined) return [];
  return [
    {
      stateId: state.id,
      position: (defender[1] as PlayerAnchor).position ?? "in_front",
      anchors: state.players,
    },
  ];
});

describe("on-ball defender placement", () => {
  it("covers every authored on-ball state pair", () => {
    expect(onBallPairs.length).toBeGreaterThan(0);
    expect(onBallPairs.map((pair) => pair.stateId).sort()).toEqual([...kb.states.keys()].sort());
  });

  it("places every on-ball defender relative to the attacker and rim", () => {
    const counts = { in_front: 0, on_hip: 0, trailing: 0, overrun: 0 };
    for (const pair of onBallPairs) {
      const mapped = mapPlayers(pair.anchors);
      const attacker = Object.entries(pair.anchors).find(
        ([, player]) => (player as PlayerAnchor).role === "ball_handler",
      )!;
      const defender = Object.entries(pair.anchors).find(
        ([, player]) => (player as PlayerAnchor).role === "on_ball_defender",
      )!;
      const attack = mapped[attacker[0]]!;
      const defense = mapped[defender[0]]!;
      const attackRim = distToRim(attack);
      const defenseRim = distToRim(defense);
      const faceAttacker = Math.atan2(-(attack.x - defense.x), -(attack.z - defense.z));

      if (pair.position === "in_front") {
        counts.in_front += 1;
        expect(defenseRim, `${pair.stateId} in_front closer to rim`).toBeLessThan(attackRim);
        expect(crossTrack(attack, defense), `${pair.stateId} in_front on line`).toBeLessThanOrEqual(
          LINE_TOLERANCE,
        );
        expect(
          alongLine(attack, defense),
          `${pair.stateId} in_front between attacker and rim`,
        ).toBeGreaterThan(0);
        expect(
          angleDistance(defense.yaw, faceAttacker),
          `${pair.stateId} in_front faces attacker`,
        ).toBeLessThanOrEqual(YAW_TOLERANCE);
      } else if (pair.position === "trailing") {
        counts.trailing += 1;
        expect(defenseRim, `${pair.stateId} trailing farther from rim`).toBeGreaterThan(attackRim);
      } else if (pair.position === "overrun") {
        counts.overrun += 1;
        expect(defenseRim, `${pair.stateId} overrun closer to rim`).toBeLessThan(attackRim);
        expect(alongLine(attack, defense), `${pair.stateId} overrun past attacker`).toBeGreaterThan(
          0.2,
        );
      } else if (pair.position === "on_hip") {
        counts.on_hip += 1;
        expect(
          lateralOffset(attack, defense),
          `${pair.stateId} on_hip lateral dominant`,
        ).toBeGreaterThan(Math.abs(alongLine(attack, defense)));
      } else {
        throw new Error(`unknown defender position ${pair.position} at ${pair.stateId}`);
      }
    }
    expect(counts).toEqual({ in_front: 14, on_hip: 1, trailing: 3, overrun: 1 });
  });
});
