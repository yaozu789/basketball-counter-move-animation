import type { CharacterProfile } from "../../../schema/vnext/contract.js";

export type Direction = "forward" | "backward" | "left" | "right";
export interface Phase {
  readonly acceleration: number;
  readonly duration: number;
}
export interface Trajectory {
  readonly status: "feasible";
  readonly phases: readonly Phase[];
  readonly duration: number;
  readonly distance: number;
  readonly entrySpeed: number;
  readonly exitSpeed: number;
  sample(t: number): { position: number; velocity: number };
}
export type PlanResult =
  Trajectory | { readonly status: "infeasible" | "unknown"; readonly reason: string };

export function advance(position: number, velocity: number, acceleration: number, dt: number) {
  return {
    position: position + velocity * dt + 0.5 * acceleration * dt * dt,
    velocity: velocity + acceleration * dt,
  };
}

export function braking(speed: number, deceleration: number) {
  if (speed < 0 || deceleration <= 0)
    throw new RangeError("braking needs nonnegative speed and positive deceleration");
  return { time: speed / deceleration, distance: (speed * speed) / (2 * deceleration) };
}

function opposite(direction: Direction): Direction {
  return { forward: "backward", backward: "forward", left: "right", right: "left" }[
    direction
  ] as Direction;
}

export function plan1D(
  profile: CharacterProfile,
  direction: Direction,
  distance: number,
  entrySpeed = 0,
  exitSpeed = 0,
): PlanResult {
  if (![distance, entrySpeed, exitSpeed].every(Number.isFinite) || distance < 0 || exitSpeed < 0)
    return {
      status: "infeasible",
      reason: "distance and exit speed must be finite and nonnegative",
    };
  const capacity = profile.stance[direction];
  const fields = [capacity.launchAccel, capacity.brakeDecel, capacity.speedCap];
  if (fields.some((field) => "unknown" in field))
    return { status: "unknown", reason: `${direction} launch, brake or speed capacity is unknown` };
  const a = (capacity.launchAccel as { value: number }).value;
  const b = (capacity.brakeDecel as { value: number }).value;
  const cap = (capacity.speedCap as { value: number }).value;
  if (a <= 0 || b <= 0 || cap <= 0)
    return { status: "infeasible", reason: "capacity must be positive" };
  if (exitSpeed > cap) return { status: "infeasible", reason: "exit speed exceeds speed cap" };

  const phases: Phase[] = [];
  let remaining = distance;
  let v0 = entrySpeed;
  if (v0 < 0) {
    const reverseBrake = profile.stance[opposite(direction)].brakeDecel;
    if ("unknown" in reverseBrake)
      return { status: "unknown", reason: "reverse braking capacity is unknown" };
    if (reverseBrake.value <= 0)
      return { status: "infeasible", reason: "reverse braking capacity must be positive" };
    phases.push({ acceleration: reverseBrake.value, duration: -v0 / reverseBrake.value });
    remaining += (v0 * v0) / (2 * reverseBrake.value);
    v0 = 0;
  }
  if (v0 > cap) return { status: "infeasible", reason: "entry speed exceeds speed cap" };
  const minDistance =
    v0 > exitSpeed
      ? (v0 * v0 - exitSpeed * exitSpeed) / (2 * b)
      : (exitSpeed * exitSpeed - v0 * v0) / (2 * a);
  if (remaining < minDistance - 1e-10)
    return { status: "infeasible", reason: `boundary speeds require at least ${minDistance} m` };
  const peak = Math.sqrt(
    (2 * remaining + (v0 * v0) / a + (exitSpeed * exitSpeed) / b) / (1 / a + 1 / b),
  );
  const top = Math.min(peak, cap);
  if (top > v0 + 1e-12) phases.push({ acceleration: a, duration: (top - v0) / a });
  const covered = (top * top - v0 * v0) / (2 * a) + (top * top - exitSpeed * exitSpeed) / (2 * b);
  if (remaining > covered + 1e-10)
    phases.push({ acceleration: 0, duration: (remaining - covered) / top });
  if (top > exitSpeed + 1e-12) phases.push({ acceleration: -b, duration: (top - exitSpeed) / b });
  const duration = phases.reduce((sum, phase) => sum + phase.duration, 0);
  return {
    status: "feasible",
    phases,
    duration,
    distance,
    entrySpeed,
    exitSpeed,
    sample(t) {
      let state = { position: 0, velocity: entrySpeed };
      let elapsed = Math.max(0, Math.min(t, duration));
      for (const phase of phases) {
        const dt = Math.min(elapsed, phase.duration);
        state = advance(state.position, state.velocity, phase.acceleration, dt);
        elapsed -= dt;
      }
      return t >= duration ? { position: distance, velocity: exitSpeed } : state;
    },
  };
}
