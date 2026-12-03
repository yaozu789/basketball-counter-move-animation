import type { CharacterProfile, JointName } from "../../../schema/vnext/contract.js";

type Length = CharacterProfile["geometry"]["stature"];
type NumericField =
  | Length
  | CharacterProfile["geometry"]["mass"]
  | CharacterProfile["stance"]["forward"]["launchAccel"]
  | CharacterProfile["stance"]["forward"]["speedCap"];
type Bone = { readonly parent: JointName; readonly child: JointName; readonly length: number };
export type ProfileFinding = {
  readonly check: "schema" | "dimension" | "capacity" | "wingspan" | "stature" | "bilateral";
  readonly status: "pass" | "issue" | "unknown";
  readonly detail: string;
  readonly path?: string;
  readonly deltaMeters?: number;
};
export type RigResult =
  | { readonly status: "known"; readonly bones: readonly Bone[] }
  | {
      readonly status: "unknown";
      readonly missing: readonly string[];
      readonly missingFields: readonly string[];
      readonly invalidFields: readonly string[];
    };

const sides = ["left", "right"] as const;
const bilateral = ["upperArm", "forearm", "thigh", "shank", "foot"] as const;
const scalar = [
  "stature",
  "pelvisHeight",
  "torso",
  "neckHead",
  "shoulderWidth",
  "hipWidth",
  "wingspan",
  "standingReach",
  "mass",
] as const;
const directions = ["forward", "backward", "left", "right"] as const;
const value = (field: NumericField): number | null => ("value" in field ? field.value : null);
const positive = (field: NumericField): boolean => {
  const n = value(field);
  return n !== null && Number.isFinite(n) && n > 0;
};

function dimension(
  path: string,
  field: NumericField,
  check: "dimension" | "capacity",
  allowZero = false,
): ProfileFinding {
  if ("unknown" in field) return { check, status: "unknown", path, detail: field.unknown };
  const valid = Number.isFinite(field.value) && (allowZero ? field.value >= 0 : field.value > 0);
  return {
    check,
    status: valid ? "pass" : "issue",
    path,
    detail: valid
      ? `${field.value} ${field.units}${field.value === 0 ? " (known zero)" : ""}`
      : `Requires a finite ${allowZero ? "nonnegative" : "positive"} value`,
  };
}

// Allow floating-point summation noise, not an anatomical tolerance.
const below = (a: number, b: number): boolean =>
  a < b && b - a > Number.EPSILON * 8 * Math.max(Math.abs(a), Math.abs(b));

export function profileDimensions(profile: CharacterProfile): ProfileFinding[] {
  const g = profile.geometry;
  const findings: ProfileFinding[] = scalar.map((key) =>
    dimension(`geometry.${key}`, g[key], "dimension"),
  );
  for (const segment of bilateral) {
    const path = `geometry.${segment}`;
    for (const side of sides) {
      findings.push(dimension(`${path}.${side}`, g[segment][side], "dimension"));
    }
    const { left, right } = g[segment];
    if (!positive(left) || !positive(right)) {
      findings.push({
        check: "bilateral",
        status: "unknown",
        path,
        detail: "Both positive lengths required for comparison",
      });
    } else {
      const deltaMeters = value(right)! - value(left)!;
      findings.push({
        check: "bilateral",
        status: "pass",
        path,
        deltaMeters,
        detail:
          deltaMeters === 0
            ? "Equal recorded lengths"
            : "Different recorded lengths (right minus left); not an error",
      });
    }
  }
  const spanParts = [
    g.shoulderWidth,
    g.upperArm.left,
    g.forearm.left,
    g.upperArm.right,
    g.forearm.right,
  ];
  const spanFields = [g.wingspan, ...spanParts];
  if (
    !spanFields.every(positive) ||
    !profile.fictional ||
    !spanFields.every((f) => "value" in f && f.provenance.kind === "illustrative")
  ) {
    findings.push({
      check: "wingspan",
      status: "unknown",
      detail:
        "Requires positive illustrative dimensions and the straight-arm fixture convention; no measurement protocol inferred",
    });
  } else {
    const minimum = spanParts.reduce((sum, f) => sum + value(f)!, 0);
    findings.push({
      check: "wingspan",
      status: !Number.isFinite(minimum) || below(value(g.wingspan)!, minimum) ? "issue" : "pass",
      detail: Number.isFinite(minimum)
        ? `Illustrative straight-arm model: span must cover ${minimum} m of shoulder-to-wrist chain; hands not modeled`
        : "Illustrative segment sum exceeds finite numeric range",
    });
  }
  if (!positive(g.stature) || !positive(g.pelvisHeight)) {
    findings.push({
      check: "stature",
      status: "unknown",
      detail: "Stature and pelvis height must both be positive and known",
    });
  } else {
    findings.push({
      check: "stature",
      status: below(value(g.stature)!, value(g.pelvisHeight)!) ? "issue" : "pass",
      detail:
        "Same-floor height convention: pelvis cannot be above stature; torso and neck lengths are not vertical projections",
    });
  }
  for (const direction of directions) {
    const capacity = profile.stance[direction];
    for (const key of ["launchAccel", "brakeDecel", "speedCap"] as const) {
      const path = `stance.${direction}.${key}`;
      if (value(capacity[key]) === 0) {
        findings.push({
          check: "capacity",
          status: "issue",
          path,
          detail: "Known zero is schema-valid, but plan1D requires positive capacity",
        });
      } else {
        findings.push(dimension(path, capacity[key], "capacity", true));
      }
    }
  }
  for (const key of ["quickTakeoffSpeed", "preparedTakeoffSpeed"] as const) {
    findings.push(dimension(`jump.${key}`, profile.jump[key], "capacity", true));
  }
  return findings;
}

export function rigFromProfile(profile: CharacterProfile): RigResult {
  const g = profile.geometry;
  const specs: readonly [JointName, JointName, Length, string][] = [
    ["pelvis", "chest", g.torso, "geometry.torso"],
    ["chest", "head", g.neckHead, "geometry.neckHead"],
    ["leftShoulder", "rightShoulder", g.shoulderWidth, "geometry.shoulderWidth"],
    ["leftHip", "rightHip", g.hipWidth, "geometry.hipWidth"],
    ...sides.flatMap((side): [JointName, JointName, Length, string][] => [
      [`${side}Shoulder`, `${side}Elbow`, g.upperArm[side], `geometry.upperArm.${side}`],
      [`${side}Elbow`, `${side}Wrist`, g.forearm[side], `geometry.forearm.${side}`],
      [`${side}Hip`, `${side}Knee`, g.thigh[side], `geometry.thigh.${side}`],
      [`${side}Knee`, `${side}Ankle`, g.shank[side], `geometry.shank.${side}`],
      [`${side}Ankle`, `${side}Toe`, g.foot[side], `geometry.foot.${side}`],
    ]),
  ];
  const unavailable = specs.filter(([, , length]) => !positive(length));
  if (unavailable.length)
    return {
      status: "unknown",
      missing: unavailable.map(([, child]) => child),
      missingFields: unavailable
        .filter(([, , field]) => "unknown" in field)
        .map(([, , , path]) => path),
      invalidFields: unavailable
        .filter(([, , field]) => "value" in field)
        .map(([, , , path]) => path),
    };
  return {
    status: "known",
    bones: specs.map(([parent, child, length]) => ({ parent, child, length: value(length)! })),
  };
}
