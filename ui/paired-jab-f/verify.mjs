import {
  JOINTS,
  SIDES,
  BONES,
  TOL,
  ANKLE,
  TOE,
  RADIUS,
  dist,
  sub,
  add,
  mul,
  dot,
  norm,
  rotate,
  providerFrom,
  ballPhaseAt,
  orderOracle,
} from "./fixture.mjs";
const edges = [
  ["pelvis", "chest"],
  ["chest", "head"],
  ...SIDES.flatMap((s) => [
    ["pelvis", s + "Hip"],
    ["chest", s + "Shoulder"],
    [s + "Shoulder", s + "Elbow"],
    [s + "Elbow", s + "Wrist"],
    [s + "Hip", s + "Knee"],
    [s + "Knee", s + "Ankle"],
    [s + "Ankle", s + "Toe"],
  ]),
];
const clamp = (x) => Math.max(0, Math.min(1, x));
function pointSegment(p, a, b) {
  const d = sub(b, a);
  return dist(p, add(a, mul(d, clamp(dot(sub(p, a), d) / dot(d, d)))));
}
function segmentDistance(a, b, c, d) {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c),
    uu = dot(u, u),
    uv = dot(u, v),
    vv = dot(v, v),
    uw = dot(u, w),
    vw = dot(v, w),
    den = uu * vv - uv * uv;
  let result = Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
  if (den > 1e-12) {
    const s = (uv * vw - vv * uw) / den,
      t = (uu * vw - uv * uw) / den;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1)
      result = Math.min(result, dist(add(a, mul(u, s)), add(c, mul(v, t))));
  }
  return result;
}
const vec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const sortedKeys = (o) => Object.keys(o).sort().join(",");
export function verify(f) {
  const failures = new Set(),
    metrics = {
      maxBoneError: 0,
      maxPlantedDrift: 0,
      minY: Infinity,
      maxJointSpeed: 0,
      minPairSegmentDistance: Infinity,
      minBallResponderDistance: Infinity,
      maxHeldRadiusError: 0,
      maxHeadingError: 0,
      minSameBodyLegDistance: Infinity,
      unknownSamples: 0,
    };
  const require = (test, code) => {
    if (!test) failures.add(code);
  };
  require(f.contractVersion === "0.1.0" &&
    f.status === "synthetic" &&
    f.rights.status === "synthetic", "metadata");
  require(f.actors.length === 2 && f.actors.map((a) => a.id).join(",") === "p1,p2", "actors");
  require(f.frames.length === 66 &&
    f.frames.every((x, i) => x.t === i / 50 && x.sampleIndex === i && x.interpolated === false) &&
    f.durationSeconds === f.frames.at(-1)?.t, "clock");
  require(f.events.every(
    (e, i) =>
      Number.isFinite(e.t) &&
      e.t >= 0 &&
      e.t <= f.durationSeconds &&
      (i === 0 || e.t >= f.events[i - 1].t) &&
      ["p1", "p2"].includes(e.actorId),
  ) && new Set(f.events.map((e) => e.id)).size === f.events.length, "event-clock");
  const release = f.events.filter((e) => e.kind === "ball-release" && e.actorId === "p1");
  require(release.length === 1 &&
    release[0].t === f.scopeExitSeconds &&
    release[0].t === f.timing.release, "release-marker");
  require(f.events.every((e) =>
    ["foot-contact-off", "foot-contact-on", "pivot-established", "pivot-lift"].includes(e.kind)
      ? SIDES.includes(e.foot) || e.foot === "unknown"
      : !("foot" in e),
  ), "event-side");
  require(f.frames.every(
    (x) =>
      sortedKeys(x.players) === "p1,p2" &&
      sortedKeys(x.ball) === "owner,position" &&
      vec(x.ball.position) &&
      x.ball.owner.kind === "actor" &&
      x.ball.owner.actorId === "p1" &&
      Object.values(x.players).every(
        (p) =>
          sortedKeys(p.joints) === JOINTS.slice().sort().join(",") &&
          Object.values(p.joints).every(vec) &&
          SIDES.every((s) => ["planted", "airborne", "unknown"].includes(p.feet[s].state)),
      ),
  ), "frame-shape");
  if (failures.has("clock") || failures.has("frame-shape"))
    return { failures: [...failures], metrics: null, legality: orderOracle(f) };
  const provider = providerFrom(f),
    anchors = {},
    expected = {
      p1: { left: "planted", right: "planted" },
      p2: { left: "planted", right: "planted" },
    };
  let eventIndex = 0,
    previous;
  for (let i = 0; i <= 1300; i++) {
    const t = i / 1000,
      frame = provider.sample(t);
    while (eventIndex < f.events.length && f.events[eventIndex].t <= t) {
      const e = f.events[eventIndex++];
      if (e.status !== "realized") continue;
      if (e.kind === "foot-contact-on" || e.kind === "foot-contact-off") {
        if (e.foot !== "unknown")
          expected[e.actorId][e.foot] = e.kind === "foot-contact-on" ? "planted" : "airborne";
      }
    }
    for (const id of ["p1", "p2"]) {
      const p = frame.players[id],
        j = p.joints;
      for (const [a, b, len] of BONES)
        metrics.maxBoneError = Math.max(metrics.maxBoneError, Math.abs(dist(j[a], j[b]) - len));
      metrics.minY = Math.min(metrics.minY, ...Object.values(j).map((v) => v[1]));
      const right = rotate([1, 0, 0], p.heading);
      metrics.maxHeadingError = Math.max(
        metrics.maxHeadingError,
        norm(sub(mul(sub(j.rightHip, j.leftHip), 1 / 0.22), right)),
      );
      for (const s of SIDES) {
        const label = p.feet[s],
          key = id + s;
        const observation = f.contactObservations.find(
          (o) => o.actorId === id && o.foot === s && t >= o.from && t < o.to,
        );
        require(label.state === (observation?.state ?? expected[id][s]), "contact-marker-mismatch");
        require(label.source ===
          (label.state === "unknown" ? "unknown" : "annotated"), "contact-provenance");
        if (label.state === "planted") {
          anchors[key] ??= [j[s + "Ankle"], j[s + "Toe"]];
          metrics.maxPlantedDrift = Math.max(
            metrics.maxPlantedDrift,
            dist(anchors[key][0], j[s + "Ankle"]),
            dist(anchors[key][1], j[s + "Toe"]),
          );
          require(Math.abs(j[s + "Ankle"][1] - ANKLE) < TOL.floor &&
            Math.abs(j[s + "Toe"][1] - TOE) < TOL.floor, "planted-floor");
        } else {
          delete anchors[key];
          if (label.state === "unknown") metrics.unknownSamples++;
        }
      }
      for (const [a, b] of [
        ["leftHip", "leftKnee"],
        ["leftKnee", "leftAnkle"],
        ["leftAnkle", "leftToe"],
      ])
        for (const [c, d] of [
          ["rightHip", "rightKnee"],
          ["rightKnee", "rightAnkle"],
          ["rightAnkle", "rightToe"],
        ])
          metrics.minSameBodyLegDistance = Math.min(
            metrics.minSameBodyLegDistance,
            segmentDistance(j[a], j[b], j[c], j[d]),
          );
      if (previous)
        for (const n of JOINTS)
          metrics.maxJointSpeed = Math.max(
            metrics.maxJointSpeed,
            dist(j[n], previous.players[id].joints[n]) / 0.001,
          );
    }
    const a = frame.players.p1.joints,
      b = frame.players.p2.joints,
      ball = frame.ball.position;
    for (const [u, v] of edges)
      for (const [w, x] of edges)
        metrics.minPairSegmentDistance = Math.min(
          metrics.minPairSegmentDistance,
          segmentDistance(a[u], a[v], b[w], b[x]),
        );
    for (const [u, v] of edges)
      metrics.minBallResponderDistance = Math.min(
        metrics.minBallResponderDistance,
        pointSegment(ball, b[u], b[v]),
      );
    if (ballPhaseAt(f, t).phase === "held")
      metrics.maxHeldRadiusError = Math.max(
        metrics.maxHeldRadiusError,
        Math.abs(dist(ball, a.rightWrist) - RADIUS),
      );
    require(ball[1] >= RADIUS, "ball-floor");
    previous = frame;
  }
  require(metrics.maxBoneError <= TOL.bone, "bone-length");
  require(metrics.maxPlantedDrift <= TOL.plant, "planted-drift");
  require(metrics.minY >= -TOL.floor, "ground-penetration");
  require(metrics.maxJointSpeed <= TOL.speed, "continuity");
  require(metrics.minPairSegmentDistance >= TOL.pairClearance, "pair-penetration-proxy");
  require(metrics.minBallResponderDistance >= TOL.ballClearance, "ball-penetration-proxy");
  require(metrics.maxHeldRadiusError <= 1e-6, "held-attachment");
  require(metrics.maxHeadingError < 0.002, "heading");
  require(metrics.minSameBodyLegDistance >= 0.08, "leg-crossing-proxy");
  const legality = orderOracle(f);
  return { failures: [...failures], metrics, legality };
}
export function verifiedProvider(f, { allowRuleDiagnostic = false } = {}) {
  const r = verify(f);
  if (r.failures.length) throw Error(`fixture rejected: ${r.failures.join(", ")}`);
  if (r.legality !== "legal" && !allowRuleDiagnostic)
    throw Error(`explicit diagnostic opt-in required: ${r.legality}`);
  return providerFrom(f);
}
