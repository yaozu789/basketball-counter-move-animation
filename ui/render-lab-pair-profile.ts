import { contactRetarget, type AcceptedContact } from "../engine/vnext/motion/contact-retarget.js";
import { add, sub, mul, norm } from "../engine/vnext/motion/contact-geometry.js";
import { rigFromProfile } from "../engine/vnext/character/geometry.js";
import { projectSyntheticPair } from "../engine/vnext/world/motion-events.js";
import { createWorld } from "../engine/vnext/world/index.js";
import { PairPlaybackProvider } from "../render/provider-pair.ts";
import {
  MotionClip,
  CharacterProfile,
  JOINT_NAMES,
  type JointName,
  type Vec3,
} from "../schema/vnext/contract.ts";
import type { ProviderFrame } from "../render/provider-types.ts";
import {
  assessPairedJab,
  type PairFixture as Fixture,
} from "../engine/vnext/world/pair-admission.js";

const sides = ["left", "right"] as const;
const distance = (a: Vec3, b: Vec3) => norm(sub(a, b));
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
// Centerline proxy adapted from the project-original F verifier; not mesh collision.
const pointSegment = (p: Vec3, a: Vec3, b: Vec3) => {
  const d = sub(b, a),
    q = dot(d, d);
  return distance(p, add(a, mul(d, q ? clamp(dot(sub(p, a), d) / q) : 0)));
};
function segmentDistance(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const uu = dot(u, u),
    uv = dot(u, v),
    vv = dot(v, v),
    uw = dot(u, w),
    vw = dot(v, w);
  let result = Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
  const den = uu * vv - uv * uv;
  if (den > 1e-12) {
    const s = (uv * vw - vv * uw) / den,
      t = (uu * vw - uv * uw) / den;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1)
      result = Math.min(result, distance(add(a, mul(u, s)), add(c, mul(v, t))));
  }
  return result;
}
const edges: readonly (readonly [JointName, JointName])[] = [
  ["pelvis", "chest"],
  ["chest", "head"],
  ...sides.flatMap((s): [JointName, JointName][] => [
    ["pelvis", `${s}Hip`],
    ["chest", `${s}Shoulder`],
    [`${s}Shoulder`, `${s}Elbow`],
    [`${s}Elbow`, `${s}Wrist`],
    [`${s}Hip`, `${s}Knee`],
    [`${s}Knee`, `${s}Ankle`],
    [`${s}Ankle`, `${s}Toe`],
  ]),
];
function singleClip(f: Fixture, id: string): MotionClip {
  return MotionClip.parse({
    contractVersion: f.contractVersion,
    id: `clip-${f.id}-${id}`,
    label: "Synthetic F projection",
    kind: "synthetic",
    source: { declaredFps: 50 },
    rights: f.rights,
    actors: [id],
    transforms: ["F groundAnchor used as sourceRoot proxy; not COM"],
    frames: f.frames.map((frame) => ({
      t: frame.t,
      sourceRoot: frame.players[id]!.groundAnchor,
      joints: frame.players[id]!.joints,
      feet: frame.players[id]!.feet,
      sourceHandBallContact: null,
      ball: id === "p1" ? frame.ball.position : null,
      ballOwner: id === "p1" ? frame.ball.owner : { kind: "unknown" },
    })),
  });
}
function anchors(clip: MotionClip, profile: CharacterProfile): AcceptedContact[] {
  const rig = rigFromProfile(profile);
  if (rig.status !== "known") throw Error("profile geometry unknown");
  const records: AcceptedContact[] = [];
  for (const side of sides) {
    let first = -1;
    for (let i = 0; i <= clip.frames.length; i++) {
      const frame = clip.frames[i];
      if (frame?.feet[side].state === "planted" && frame.feet[side].source === "annotated") {
        if (first < 0) first = i;
      } else if (first >= 0) {
        const start = clip.frames[first]!,
          ankle = start.joints[`${side}Ankle`];
        const delta = sub(start.joints[`${side}Toe`], ankle);
        const length = rig.bones.find((bone) => bone.child === `${side}Toe`)!.length;
        if (norm(delta) === 0) throw Error("degenerate foot anchor");
        records.push({
          side,
          start: start.t,
          end: clip.frames[i - 1]!.t,
          region: "full-foot",
          ankle,
          toe: add(ankle, mul(delta, length / norm(delta))),
          provenance: "synthetic-authored",
          evidence:
            "F authored support; target-length toe along original direction; marker anchors only",
        });
        first = -1;
      }
    }
  }
  return records;
}

// Display wrapper over W4 admission: a provider only for an eligible or opted-in diagnostic fixture.
export function admitPairedJab(input: unknown, diagnostic = false) {
  const assessed = assessPairedJab(input, diagnostic);
  if (assessed.status === "invalid-fixture") return { ...assessed, provider: null };
  const { fixture: f } = assessed;
  const provider = assessed.playable
    ? new PairPlaybackProvider(f.actors, f.frames, assessed.projection.original, f.id)
    : null;
  return { ...assessed, provider };
}

// Only geometric diagnostic admission, never a world or capacity prediction.
export function profilePairPreview(
  input: unknown,
  holder: CharacterProfile,
  responder: CharacterProfile,
  admitted?: ReturnType<typeof admitPairedJab>,
) {
  const reject = (reason: string) => ({ status: "blocked" as const, reason, provider: null });
  try {
    const base = admitted ?? admitPairedJab(input);
    if (base.status !== "eligible" || !base.provider)
      return reject("original fixture not eligible");
    const f = base.fixture;
    const profiles = [holder, responder].map((profile) => CharacterProfile.parse(profile));
    if (profiles.some((profile) => !profile.fictional)) return reject("fictional profiles only");
    const clips = f.actors.map(({ id }) => singleClip(f, id));
    const rigs = profiles.map((profile) => rigFromProfile(profile));
    const solved = clips.map((clip, i) =>
      contactRetarget(clip, profiles[i]!, anchors(clip, profiles[i]!), {
        mode: "fixed",
        maxRootShift: 0,
        maxGapSeconds: 0.05,
      }),
    );
    if (solved[0]?.status !== "feasible" || solved[1]?.status !== "feasible")
      return reject(JSON.stringify(solved.map((r) => (r.status === "feasible" ? r.status : r))));
    const results = [solved[0], solved[1]] as const;
    const releaseIndex = f.frames.findIndex((frame) => frame.t === f.scopeExitSeconds);
    const shift = (i: number) =>
      sub(results[0].frames[i]!.joints.rightWrist, clips[0]!.frames[i]!.joints.rightWrist);
    const frames: ProviderFrame[] = f.frames.map((frame, i) => ({
      ...frame,
      players: Object.fromEntries(
        f.actors.map(({ id }, a) => [
          id,
          {
            ...frame.players[id]!,
            joints: results[a]!.frames[i]!.joints,
            groundAnchor: results[a]!.frames[i]!.root,
          },
        ]),
      ),
      ball: {
        ...frame.ball,
        position: add(frame.ball.position!, shift(Math.min(i, releaseIndex))),
      },
    }));
    const provider = new PairPlaybackProvider(
      f.actors,
      frames,
      base.projection.original,
      `${f.id}-profile-${holder.id}-${responder.id}`,
    );
    const m = {
      bone: 0,
      anchor: 0,
      minY: Infinity,
      minPair: Infinity,
      minBall: Infinity,
      minLeg: Infinity,
      minNonadjacent: Infinity,
      maxSpeed: 0,
      heldOffset: 0,
      heading: 0,
      tailIncrement: 0,
      rootXZ: 0,
      releaseVelocityJump: 0,
    };
    let prior: ProviderFrame | undefined, priorSource: ProviderFrame | undefined;
    for (let k = 0; k <= 1300; k++) {
      const t = k / 1000,
        x = provider.sample(t),
        source = base.provider.sample(t);
      for (const [a, { id }] of f.actors.entries()) {
        const p = x.players[id]!,
          j = p.joints,
          rig = rigs[a]!;
        if (rig.status !== "known") return reject("missing target rig");
        m.minY = Math.min(m.minY, ...JOINT_NAMES.map((n) => j[n][1]));
        for (const bone of rig.bones)
          m.bone = Math.max(
            m.bone,
            Math.abs(distance(j[bone.parent], j[bone.child]) - bone.length),
          );
        for (const c of results[a]!.accepted)
          if (t >= c.start && t <= c.end && c.region === "full-foot")
            m.anchor = Math.max(
              m.anchor,
              distance(j[`${c.side}Ankle`], c.ankle),
              distance(j[`${c.side}Toe`], c.toe),
            );
        const legs = (side: (typeof sides)[number]) =>
          [
            [`${side}Hip`, `${side}Knee`],
            [`${side}Knee`, `${side}Ankle`],
            [`${side}Ankle`, `${side}Toe`],
          ] as const;
        for (const [u, v] of legs("left"))
          for (const [w, z] of legs("right"))
            m.minLeg = Math.min(m.minLeg, segmentDistance(j[u], j[v], j[w], j[z]));
        for (const [e, [u, v]] of edges.entries())
          for (const [w, z] of edges.slice(e + 1))
            if (u !== w && u !== z && v !== w && v !== z)
              m.minNonadjacent = Math.min(
                m.minNonadjacent,
                segmentDistance(j[u], j[v], j[w], j[z]),
              );
        if (prior)
          for (const name of JOINT_NAMES)
            m.maxSpeed = Math.max(
              m.maxSpeed,
              distance(j[name], prior.players[id]!.joints[name]) / 0.001,
            );
        const hip = sub(j.rightHip, j.leftHip);
        if (p.heading === null || norm(hip) === 0) return reject("unresolved heading");
        m.heading = Math.max(
          m.heading,
          distance(mul(hip, 1 / norm(hip)), [Math.cos(p.heading), 0, -Math.sin(p.heading)]),
        );
        const root = sub(p.groundAnchor, source.players[id]!.groundAnchor);
        m.rootXZ = Math.max(m.rootXZ, Math.hypot(root[0], root[2]));
      }
      const a = x.players.p1!.joints,
        b = x.players.p2!.joints,
        ball = x.ball.position!;
      m.minY = Math.min(m.minY, ball[1] - Math.hypot(0.07, 0.1));
      for (const [u, v] of edges) {
        m.minBall = Math.min(m.minBall, pointSegment(ball, b[u], b[v]));
        for (const [w, z] of edges)
          m.minPair = Math.min(m.minPair, segmentDistance(a[u], a[v], b[w], b[z]));
      }
      if (t <= f.scopeExitSeconds)
        m.heldOffset = Math.max(
          m.heldOffset,
          distance(
            sub(ball, a.rightWrist),
            sub(source.ball.position!, source.players.p1!.joints.rightWrist),
          ),
        );
      if (t > f.scopeExitSeconds && prior && priorSource)
        m.tailIncrement = Math.max(
          m.tailIncrement,
          distance(
            sub(ball, prior.ball.position!),
            sub(source.ball.position!, priorSource.ball.position!),
          ),
        );
      prior = x;
      priorSource = source;
    }
    const r = releaseIndex,
      pre = frames[r - 1]!,
      at = frames[r]!,
      post = frames[r + 1]!;
    m.releaseVelocityJump = distance(
      mul(sub(at.ball.position!, pre.ball.position!), 1 / (at.t - pre.t)),
      mul(sub(post.ball.position!, at.ball.position!), 1 / (post.t - at.t)),
    );
    // F's numerical regression thresholds; marker heights and bone lengths use the new rig.
    const passed =
      Object.values(m).every(Number.isFinite) &&
      m.bone <= 0.002 &&
      m.anchor <= 1e-6 &&
      m.minY >= -1e-6 &&
      m.minPair >= 0.12 &&
      m.minBall >= 0.16 &&
      m.minLeg >= 0.08 &&
      m.minNonadjacent > 0 &&
      m.maxSpeed <= 4 &&
      m.heldOffset <= 1e-6 &&
      m.heading < 0.002 &&
      m.tailIncrement <= 1e-12 &&
      m.rootXZ <= 1e-12;
    if (!passed) return { ...reject("profile geometry/continuity proxy failed"), metrics: m };
    const projection = projectSyntheticPair(
      createWorld(f.worldInitial.actors, f.worldInitial.ball),
      {
        id: f.id,
        scopeExitSeconds: f.scopeExitSeconds,
        events: f.events,
        dribbleStatus: "unused",
        spans: f.actors.map(({ id }) => ({
          id: `span-${id}`,
          actorId: id,
          worldStart: 0,
          samples: frames.map((frame) => ({
            t: frame.t,
            root: frame.players[id]!.joints.pelvis,
            feet: frame.players[id]!.feet,
          })),
        })),
      },
    );
    if (
      projection.result.status !== "applied" ||
      projection.result.applied.assessment.legality !== "legal"
    )
      return reject("profile event stream not eligible");
    return {
      status: "profile-diagnostic" as const,
      provider,
      metrics: m,
      projection,
      cutoff: f.scopeExitSeconds,
      reason:
        "Fictional rig and marker proxies only; ball wrist-offset coupling, release velocity continuity and dynamic capacity unvalidated",
    };
  } catch (error) {
    return reject(error instanceof Error ? error.message : String(error));
  }
}
