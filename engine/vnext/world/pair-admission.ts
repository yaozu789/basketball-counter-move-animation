import {
  BallOwner,
  FootContact,
  Joints,
  Vec3,
  WorldEvent,
  type ActorDescriptor,
  type ProviderFrame,
} from "../../../schema/vnext/contract.js";
import { verifyPairGeometry, type PairGeometryInput } from "../motion/paired-jab-geometry.js";
import { createWorld, type WorldActor, type WorldSnapshot } from "./index.js";
import { projectSyntheticPair } from "./motion-events.js";

// Admission of a synthetic paired-jab fixture. Legality comes only from W4 event history.
export type PairFixture = {
  id: string;
  contractVersion: "0.1.0";
  status: string;
  rights: { status: "synthetic"; license: string; notes: string };
  actors: ActorDescriptor[];
  frames: (ProviderFrame & { sampleIndex: number })[];
  events: WorldEvent[];
  durationSeconds: number;
  diagnosticEndSeconds: number;
  scopeExitSeconds: number;
  timing: { release: number };
  contactObservations: PairGeometryInput["contactObservations"];
  initial: { pivot: string; ballPhase: string; releaseHand: string; dribbleStatus: "unused" };
  worldInitial: { actors: WorldActor[]; ball: WorldSnapshot["ball"] };
};

function validate(f: PairFixture): void {
  if (
    f.rights.license !== "project-original" ||
    f.rights.status !== "synthetic" ||
    f.initial.releaseHand !== "right" ||
    f.diagnosticEndSeconds !== f.durationSeconds ||
    f.initial.dribbleStatus !== "unused" ||
    f.initial.ballPhase !== "held" ||
    f.worldInitial.ball.phase !== "held" ||
    f.worldInitial.ball.owner.kind !== "actor" ||
    f.worldInitial.ball.owner.actorId !== "p1" ||
    f.worldInitial.ball.hand !== f.initial.releaseHand ||
    f.worldInitial.actors.length !== 2 ||
    f.actors[0]?.displayRole !== "ball_handler" ||
    f.actors[1]?.displayRole !== "on_ball_defender"
  )
    throw Error("invalid synthetic initial state");
  BallOwner.parse(f.worldInitial.ball.owner);
  for (const actor of f.worldInitial.actors) {
    const descriptor = f.actors.find((a) => a.id === actor.id);
    if (
      !descriptor ||
      descriptor.displayRole !== actor.role ||
      actor.pivot.liftedAt !== null ||
      actor.pivot.returnedAt !== null ||
      actor.pivot.heldSupport !== undefined ||
      actor.pivot.side !== (actor.id === "p1" ? f.initial.pivot : "none")
    )
      throw Error("invalid initial actor");
    for (const side of ["left", "right"] as const) {
      FootContact.parse(actor.feet[side]);
      if (
        actor.feet[side].state !== "planted" ||
        actor.feet[side].source !== "annotated" ||
        JSON.stringify(actor.feet[side]) !==
          JSON.stringify(f.frames[0]?.players[actor.id]?.feet[side])
      )
        throw Error("initial support mismatch");
    }
  }
  for (const frame of f.frames) {
    BallOwner.parse(frame.ball.owner);
    if (frame.ball.position === null) throw Error("missing ball");
    Vec3.parse(frame.ball.position);
    for (const player of Object.values(frame.players)) {
      Joints.parse(player.joints);
      Vec3.parse(player.groundAnchor);
      if (player.heading === null || !Number.isFinite(player.heading))
        throw Error("invalid heading");
      FootContact.parse(player.feet.left);
      FootContact.parse(player.feet.right);
    }
  }
  for (const event of f.events) WorldEvent.parse(event);
}

const DIAGNOSTIC_REJECTIONS = [
  "ambiguous rule-critical timestamp:",
  "unknown realized event side:",
];

export function assessPairedJab(input: unknown, diagnostic = false) {
  try {
    const f = structuredClone(input) as PairFixture;
    validate(f);
    const projection = projectSyntheticPair(
      createWorld(f.worldInitial.actors, f.worldInitial.ball),
      {
        id: f.id,
        scopeExitSeconds: f.scopeExitSeconds,
        events: f.events,
        dribbleStatus: f.initial.dribbleStatus,
        spans: f.actors.map(({ id }) => ({
          id: `span-${id}`,
          actorId: id,
          worldStart: 0,
          samples: f.frames.map((frame) => ({
            t: frame.t,
            root: frame.players[id]!.joints.pelvis,
            feet: frame.players[id]!.feet,
          })),
        })),
      },
    );
    // Geometry runs after the cheap event projection; it samples the pair 1301 times.
    const geometry = verifyPairGeometry(f as unknown as PairGeometryInput);
    if (geometry.failures.length)
      return { status: "invalid-fixture" as const, reason: geometry.failures.join(", ") };
    const result = projection.result;
    const legality = result.status === "applied" ? result.applied.assessment.legality : "uncertain";
    const eligible = result.status === "applied" && legality === "legal";
    const knownDiagnostic =
      (result.status === "applied" && legality === "violation") ||
      (result.status === "rejected" &&
        DIAGNOSTIC_REJECTIONS.some((prefix) => result.reason.startsWith(prefix)));
    if (!eligible && !knownDiagnostic)
      return {
        status: "invalid-fixture" as const,
        reason: result.status === "rejected" ? result.reason : `unsupported legality: ${legality}`,
      };
    return {
      status: eligible ? ("eligible" as const) : ("rule-diagnostic" as const),
      legality,
      projection,
      geometry,
      playable: eligible || diagnostic,
      reason: result.status === "rejected" ? result.reason : `event order: ${legality}`,
      cutoff: f.scopeExitSeconds,
      fixture: f,
    };
  } catch (error) {
    return {
      status: "invalid-fixture" as const,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}
