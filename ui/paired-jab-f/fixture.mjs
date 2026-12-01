export const SIDES = ["left", "right"];
export const JOINTS = [
  "pelvis",
  "chest",
  "head",
  ...SIDES.flatMap((s) =>
    ["Shoulder", "Elbow", "Wrist", "Hip", "Knee", "Ankle", "Toe"].map((j) => s + j),
  ),
];
export const TOL = {
  bone: 0.002,
  plant: 0.000001,
  floor: 0.000001,
  speed: 4,
  pairClearance: 0.12,
  ballClearance: 0.16,
  heldRadius: 0.13,
};
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const mul = (a, k) => a.map((v) => v * k);
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const norm = (a) => Math.hypot(...a);
export const dist = (a, b) => norm(sub(a, b));
export const mix = (a, b, u) => add(a, mul(sub(b, a), u));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (u) => u * u * (3 - 2 * u);
const progress = (t, a, b) => clamp((t - a) / (b - a));
export const rotate = (p, yaw) => [
  p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw),
  p[1],
  -p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw),
];
export const ANKLE = 0.09,
  TOE = 0.025,
  RADIUS = Math.hypot(0.07, 0.1);
export const BONES = [
  ["pelvis", "chest", 0.34],
  ["chest", "head", 0.27],
  ["leftShoulder", "rightShoulder", 0.4],
  ["leftHip", "rightHip", 0.22],
  ...SIDES.flatMap((s) =>
    [
      ["Shoulder", "Elbow", 0.3],
      ["Elbow", "Wrist", 0.28],
      ["Hip", "Knee", 0.45],
      ["Knee", "Ankle", 0.45],
      ["Ankle", "Toe", Math.hypot(0.16, ANKLE - TOE)],
    ].map(([a, b, d]) => [s + a, s + b, d]),
  ),
];
export const ACTORS = [
  { id: "p1", displayRole: "ball_handler", label: "Holder" },
  { id: "p2", displayRole: "on_ball_defender", label: "Responder" },
];
export const ROOT_PLANS = [
  ["holder-preload-x", -0.13, 0, 0.26],
  ["holder-launch-x", 0.38, 0.6, 1.2],
  ["holder-launch-z", -0.15, 0.6, 1.2],
  ["responder-preload-x", -0.15, 0.3, 0.6],
  ["responder-drop-x", 0.21, 0.8, 1.2],
  ["responder-drop-z", -0.1, 0.8, 1.2],
];
// Symmetric triangular rest-to-rest path, one axis at a time; no coupled capacity assertion.
export function triangle(t, a, b) {
  const u = progress(t, a, b);
  return u <= 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
}
const scalar = (t, i, planner) => {
  const [, d, a, b] = ROOT_PLANS[i];
  return d * planner(t, a, b, Math.abs(d));
};
function limb(a, b, l1, l2, pole) {
  const delta = sub(b, a),
    d = norm(delta);
  if (d >= l1 + l2 || d <= Math.abs(l1 - l2)) throw Error(`unreachable ${d}`);
  const axis = mul(delta, 1 / d);
  const bend = sub(pole, mul(axis, dot(pole, axis)));
  if (norm(bend) < 1e-9) throw Error("degenerate pole");
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  return add(add(a, mul(axis, x)), mul(bend, Math.sqrt(l1 * l1 - x * x) / norm(bend)));
}
function foot(ankle, yaw) {
  return { ankle, toe: add(ankle, rotate([0, TOE - ANKLE, -0.16], yaw)) };
}
function swing(t, a, b, start, end, yaw0, yaw1, lift) {
  let u = progress(t, a, b),
    v = smooth(u);
  return foot(
    add(mix(start, end, v), [0, lift * 16 * u * u * (1 - u) * (1 - u), 0]),
    yaw0 + (yaw1 - yaw0) * v,
  );
}
const marker = (id, t, actorId, kind, side) => ({
  id,
  t,
  actorId,
  kind,
  ...(side ? { foot: side } : {}),
  status: "realized",
  provenance: "authored-synthetic-marker",
});
const planted = () => ({ state: "planted", source: "annotated" });
const unknown = () => ({ state: "unknown", source: "unknown" });
const owner = () => ({ kind: "actor", actorId: "p1", source: "annotated" });
const eventTime = {
  jabOff: 0.26,
  jabOn: 0.6,
  dropStart: 0.3,
  dropOff: 0.6,
  dropOn: 0.96,
  release: 1.2,
  lift: 1.26,
  end: 1.3,
};
export function makeFixture(mode, variant = "positive", planner = triangle) {
  if (
    !["hold", "drop"].includes(mode) ||
    !["positive", "early", "tie", "unknown"].includes(variant)
  )
    throw Error("unknown fixture variant");
  const c = { ...eventTime, lift: variant === "early" ? 1.1 : variant === "tie" ? 1.2 : 1.26 };
  const events = [
    marker("pivot", 0, "p1", "pivot-established", "left"),
    marker("jab-start", 0.1, "p1", "action-start"),
    marker("jab-off", c.jabOff, "p1", "foot-contact-off", "right"),
    marker("jab-on", c.jabOn, "p1", "foot-contact-on", "right"),
    marker("jab-end", c.jabOn, "p1", "action-end"),
    marker("reply-start", c.dropStart, "p2", "action-start"),
    marker("launch-start", 0.6, "p1", "action-start"),
    marker("release", c.release, "p1", "ball-release"),
    marker("pivot-off", c.lift, "p1", "foot-contact-off", "left"),
    marker("pivot-lift", c.lift, "p1", "pivot-lift", "left"),
    marker("launch-end", c.release, "p1", "action-end"),
    marker("reply-end", c.release, "p2", "action-end"),
  ];
  if (mode === "drop")
    events.push(
      marker("drop-off", c.dropOff, "p2", "foot-contact-off", "left"),
      marker("drop-on", c.dropOn, "p2", "foot-contact-on", "left"),
    );
  if (variant === "unknown")
    events.push(marker("unknown-off", 1.08, "p1", "foot-contact-off", "unknown"));
  events.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  function pose(t, id) {
    const h = id === "p1",
      drop = !h && mode === "drop";
    const root = h
      ? [scalar(t, 0, planner) + scalar(t, 1, planner), 0.81, 6.75 + scalar(t, 2, planner)]
      : drop
        ? [scalar(t, 3, planner) + scalar(t, 4, planner), 0.81, 5.3 + scalar(t, 5, planner)]
        : [0, 0.81, 5.3];
    const yaw = h ? 0 : Math.PI + (drop ? 0.36 * smooth(progress(t, c.dropOff, c.dropOn)) : 0);
    const local = (p) => add(root, rotate(p, yaw));
    const joints = { pelvis: root, chest: local([0, 0.34, 0]), head: local([0, 0.61, 0]) };
    const feet = { left: planted(), right: planted() };
    for (const [i, s] of SIDES.entries()) {
      const sign = i ? 1 : -1;
      joints[s + "Hip"] = local([sign * 0.11, -0.02, 0]);
      joints[s + "Shoulder"] = local([sign * 0.2, 0.38, -0.02]);
      const wrist = h
        ? s === "right"
          ? [0.2, 0.23, -0.29]
          : [-0.25, 0.22, -0.22]
        : [sign * 0.31, 0.25, -0.2];
      joints[s + "Wrist"] = local(wrist);
      joints[s + "Elbow"] = limb(
        joints[s + "Shoulder"],
        joints[s + "Wrist"],
        0.3,
        0.28,
        rotate([sign, -0.7, 0.15], yaw),
      );
      let f;
      if (h && s === "right")
        f = swing(t, c.jabOff, c.jabOn, [0.2, ANKLE, 6.75], [0.43, ANKLE, 6.52], 0, 0, 0.08);
      else if (h) f = swing(t, c.lift, 1.36, [-0.2, ANKLE, 6.75], [-0.14, ANKLE, 6.67], 0, 0, 0.06);
      else if (drop && s === "left")
        f = swing(
          t,
          c.dropOff,
          c.dropOn,
          [0.24, ANKLE, 5.38],
          [0.34, ANKLE, 5.13],
          Math.PI,
          Math.PI + 0.36,
          0.075,
        );
      else f = foot([s === "left" ? 0.24 : -0.24, ANKLE, s === "left" ? 5.38 : 5.3], Math.PI);
      const off = h
        ? s === "left"
          ? t >= c.lift
          : t >= c.jabOff && t < c.jabOn
        : drop && s === "left" && t >= c.dropOff && t < c.dropOn;
      if (off) feet[s] = { state: "airborne", source: "annotated" };
      if (variant === "unknown" && h && s === "left" && t >= 1.08 && t < c.lift)
        feet[s] = unknown();
      joints[s + "Ankle"] = f.ankle;
      joints[s + "Toe"] = f.toe;
      joints[s + "Knee"] = limb(
        joints[s + "Hip"],
        f.ankle,
        0.45,
        0.45,
        rotate([sign * 0.12, 0, -1], yaw),
      );
    }
    return { joints, feet, heading: yaw, groundAnchor: [root[0], 0, root[2]] };
  }
  const heldBall = (t) => add(pose(t, "p1").joints.rightWrist, [0, -0.07, -0.1]);
  const releasedAt = heldBall(c.release);
  function frame(t, index) {
    let dt = Math.max(0, t - c.release);
    const ball =
      t < c.release
        ? heldBall(t)
        : add(releasedAt, [0.2 * dt, -1.5 * dt - 4.905 * dt * dt, -0.2 * dt]);
    return {
      t,
      players: { p1: pose(t, "p1"), p2: pose(t, "p2") },
      ball: { position: ball, owner: owner() },
      interpolated: false,
      sampleIndex: index,
    };
  }
  const frames = Array.from({ length: 66 }, (_, i) => frame(i / 50, i));
  return {
    id: `paired-jab-${mode}${variant === "positive" ? "" : "-" + variant}`,
    contractVersion: "0.1.0",
    status: "synthetic",
    rights: {
      status: "synthetic",
      license: "project-original",
      notes: "All quantities illustrative test parameters; no human data.",
    },
    durationSeconds: c.end,
    scopeExitSeconds: c.release,
    diagnosticEndSeconds: c.end,
    actors: ACTORS,
    initial: {
      pivot: "left",
      freeFoot: "right",
      preferredHand: "left",
      releaseHand: "right",
      catch: "authored stationary two-foot catch; left pivot chosen",
      ballPhase: "held",
      dribbleStatus: "unused",
    },
    worldInitial: {
      actors: ACTORS.map((a) => ({
        id: a.id,
        role: a.displayRole,
        feet: { left: planted(), right: planted() },
        pivot: { side: a.id === "p1" ? "left" : "none", liftedAt: null, returnedAt: null },
      })),
      ball: { phase: "held", owner: owner(), hand: "right" },
    },
    techniques: {
      probe: "t-jab",
      reply: mode === "drop" ? "t-def-drop" : "t-def-hold",
      launch: "t-launch-direct",
    },
    assessment: {
      feasibility: "uncertain",
      legality: variant === "early" ? "violation" : variant === "positive" ? "legal" : "uncertain",
      suitability: "unknown",
      execution: "unknown",
      outcome: {
        label: "Authored first-release attempt; containment and scoring unassessed",
        basis: "authored",
      },
      reasons: ["Synthetic geometry only; rule order is a separate check"],
    },
    timing: c,
    contactObservations:
      variant === "unknown"
        ? [
            {
              actorId: "p1",
              foot: "left",
              from: 1.08,
              to: c.lift,
              state: "unknown",
              source: "unknown",
            },
          ]
        : [],
    events,
    frames,
  };
}
export function providerFrom(fixture) {
  const f = structuredClone(fixture);
  const { frames } = f;
  return {
    id: f.id,
    contractVersion: f.contractVersion,
    status: "synthetic",
    durationSeconds: f.durationSeconds,
    actors: structuredClone(f.actors),
    sample(t) {
      if (!Number.isFinite(t)) throw Error("nonfinite time");
      t = clamp(t, 0, f.durationSeconds);
      const next = frames.findIndex((x) => x.t >= t);
      if (next < 0) throw Error("missing endpoint");
      if (frames[next].t === t) return structuredClone(frames[next]);
      if (next === 0) throw Error("missing zero");
      const a = frames[next - 1],
        b = frames[next],
        u = (t - a.t) / (b.t - a.t);
      const players = Object.fromEntries(
        f.actors.map(({ id }) => {
          const p = a.players[id],
            q = b.players[id];
          return [
            id,
            {
              joints: Object.fromEntries(JOINTS.map((j) => [j, mix(p.joints[j], q.joints[j], u)])),
              groundAnchor: mix(p.groundAnchor, q.groundAnchor, u),
              heading: p.heading + (q.heading - p.heading) * u,
              feet: structuredClone(p.feet),
            },
          ];
        }),
      );
      return {
        t,
        players,
        ball: {
          position: mix(a.ball.position, b.ball.position, u),
          owner: structuredClone(a.ball.owner),
        },
        sampleIndex: next - 1,
        interpolated: true,
      };
    },
  };
}
export function ballPhaseAt(f, t) {
  return t < f.timing.release
    ? { phase: "held", hand: "right", dribbleStatus: "unused" }
    : { phase: "dribble-control", hand: null, dribbleStatus: "used" };
}
// Scope-limited oracle: stationary known held ball, explicit first-release and pivot markers only.
export function orderOracle(f) {
  const releases = f.events.filter(
    (e) => e.actorId === "p1" && e.kind === "ball-release" && e.status === "realized",
  );
  if (releases.length !== 1) return "uncertain";
  const r = releases[0];
  const events = f.events.filter((e) => e.actorId === "p1" && e.status === "realized");
  const lift = events.filter(
    (e) => ["pivot-lift", "foot-contact-off"].includes(e.kind) && e.foot === f.initial.pivot,
  );
  if (lift.some((e) => e.t < r.t)) return "violation";
  if (
    lift.some((e) => e.t === r.t) ||
    events.some((e) => e.foot === "unknown" && e.t <= r.t) ||
    f.initial.pivot !== "left"
  )
    return "uncertain";
  return "legal";
}
