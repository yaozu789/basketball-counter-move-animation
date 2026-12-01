import type { Vec3 } from "../../../schema/vnext/contract.js";
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (a: Vec3) => Math.hypot(...a);
export const finite = (a: Vec3 | undefined): a is Vec3 =>
  Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const EPS = 1e-10;
const ZERO: Vec3 = [0, 0, 0];
export interface ReachBall {
  readonly center: Vec3;
  readonly radius: number;
}
export interface ProjectionBudget {
  remaining: number;
}
// Dykstra projection onto the intersection of outer-reach balls; bounded iterations.
export function projectShift(
  reference: Vec3,
  balls: readonly ReachBall[],
  iterations: number,
  budget?: ProjectionBudget,
): Vec3 | null {
  if (!finite(reference)) return null;
  let x = reference;
  const corrections = balls.map(() => ZERO);
  for (let n = 0; n < iterations; n++) {
    if (budget) {
      if (budget.remaining <= 0) return null;
      budget.remaining--;
    }
    const before = x;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i]!,
        y = add(x, corrections[i]!),
        delta = sub(y, b.center),
        d = norm(delta);
      x = d <= b.radius ? y : add(b.center, mul(delta, b.radius / d));
      corrections[i] = sub(y, x);
    }
    if (norm(sub(before, x)) <= EPS && balls.every((b) => norm(sub(x, b.center)) <= b.radius + EPS))
      return x;
  }
  return null;
}
export function solveLeg(
  hip: Vec3,
  ankle: Vec3,
  hint: Vec3,
  thigh: number,
  shank: number,
  previous?: Vec3,
): {
  knee: Vec3;
  bend: Vec3;
} | null {
  const span = sub(ankle, hip),
    d = norm(span);
  if (d <= EPS || d > thigh + shank + EPS || d < Math.abs(thigh - shank) - EPS) return null;
  const axis = mul(span, 1 / d),
    along = (thigh * thigh - shank * shank + d * d) / (2 * d);
  const height2 = thigh * thigh - along * along;
  if (height2 < -EPS) return null;
  const height = Math.sqrt(Math.max(0, height2));
  const perpendicular = (v: Vec3) => sub(v, mul(axis, dot(v, axis)));
  const p = previous ? perpendicular(previous) : ZERO;
  let bend = perpendicular(hint);
  if (norm(bend) < 1e-7) bend = p;
  if (norm(bend) < 1e-7) {
    if (height > EPS) return null;
    return { knee: add(hip, mul(axis, along)), bend: previous ?? ZERO };
  }
  bend = mul(bend, 1 / norm(bend));
  if (norm(p) > 1e-7 && dot(bend, p) < 0) bend = mul(bend, -1);
  return { knee: add(add(hip, mul(axis, along)), mul(bend, height)), bend };
}
// Blend orientations on the sphere, refusing the ambiguous antipodal path.
export function blendDirection(from: Vec3, to: Vec3, amount: number): Vec3 | null {
  const a = mul(from, 1 / norm(from)),
    b = mul(to, 1 / norm(to));
  if (!finite(a) || !finite(b)) return null;
  if (amount <= 0) return a;
  if (amount >= 1) return b;
  const cosine = Math.max(-1, Math.min(1, dot(a, b)));
  if (cosine < -1 + 1e-8) return null;
  if (cosine > 1 - 1e-8) {
    const blended = add(mul(a, 1 - amount), mul(b, amount));
    return mul(blended, 1 / norm(blended));
  }
  const angle = Math.acos(cosine),
    sine = Math.sin(angle);
  return add(
    mul(a, Math.sin((1 - amount) * angle) / sine),
    mul(b, Math.sin(amount * angle) / sine),
  );
}
type Term = {
  indices: readonly number[];
  coefficients: readonly number[];
  weight: number;
};
// Regularize correction derivatives on the actual clock; preserve pointwise endpoint corrections.
export function smoothShifts(
  initial: readonly Vec3[],
  sets: readonly (readonly ReachBall[])[],
  times: readonly number[],
  iterations: number,
  passes: number,
  vw: number,
  aw: number,
  budget?: ProjectionBudget,
): {
  shifts: Vec3[];
  converged: boolean;
} | null {
  const terms: Term[] = [];
  for (let i = 1; i < times.length; i++) {
    const dt = times[i]! - times[i - 1]!;
    terms.push({ indices: [i - 1, i], coefficients: [-1 / dt, 1 / dt], weight: vw });
    if (i > 1) {
      const dp = times[i - 1]! - times[i - 2]!,
        scale = 2 / (dt + dp);
      terms.push({
        indices: [i - 2, i - 1, i],
        coefficients: [scale / dp, -scale * (1 / dp + 1 / dt), scale / dt],
        weight: aw,
      });
    }
  }
  const bounds = times.map(() => 1);
  for (const term of terms) {
    const sum = term.coefficients.reduce((a, c) => a + Math.abs(c), 0);
    term.indices.forEach((i, k) => {
      bounds[i]! += term.weight * Math.abs(term.coefficients[k]!) * sum;
    });
  }
  const step = 1 / Math.max(...bounds);
  if (!Number.isFinite(step) || step <= 0) return null;
  let shifts = [...initial];
  for (let pass = 0; pass < passes; pass++) {
    const gradient = [...shifts];
    for (const term of terms) {
      const d = term.indices.reduce<Vec3>(
        (v, i, k) => add(v, mul(shifts[i]!, term.coefficients[k]!)),
        ZERO,
      );
      term.indices.forEach((i, k) => {
        gradient[i] = add(gradient[i]!, mul(d, term.weight * term.coefficients[k]!));
      });
    }
    const next = [...shifts];
    let change = 0;
    for (let i = 1; i < shifts.length - 1; i++) {
      const x = projectShift(
        sub(shifts[i]!, mul(gradient[i]!, step)),
        sets[i]!,
        iterations,
        budget,
      );
      if (!x) return null;
      change = Math.max(change, norm(sub(x, shifts[i]!)));
      next[i] = x;
    }
    shifts = next;
    if (change <= 1e-9) return { shifts, converged: true };
  }
  return { shifts, converged: false };
}
