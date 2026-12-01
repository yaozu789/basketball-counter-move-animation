import {
  createWorld,
  type WorldActor,
  type WorldSnapshot,
} from "../../engine/vnext/world/index.js";
import { projectSyntheticPair } from "../../engine/vnext/world/motion-events.js";
import { PairPlaybackProvider } from "../../render/provider-pair.ts";
import type { ActorDescriptor, ProviderFrame } from "../../render/provider-types.ts";
import { WorldEvent, FootContact, BallOwner, Joints, Vec3 } from "../../schema/vnext/contract.ts";
import { verify } from "./verify.mjs";

export type Fixture = {
  id: string;
  contractVersion: "0.1.0";
  status: string;
  rights: { status: "synthetic"; license: string; notes: string };
  actors: ActorDescriptor[];
  frames: ProviderFrame[];
  events: WorldEvent[];
  durationSeconds: number;
  diagnosticEndSeconds: number;
  scopeExitSeconds: number;
  initial: { pivot: string; ballPhase: string; releaseHand: string; dribbleStatus: "unused" };
  worldInitial: { actors: WorldActor[]; ball: WorldSnapshot["ball"] };
};

function validate(f: Fixture) {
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
      actor.pivot.side !== (actor.id === "p1" ? f.initial.pivot : "none") ||
      (actor.id === "p1" && actor.pivot.side !== "left")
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

export function admitPairedJab(input: unknown, diagnostic = false) {
  try {
    const f = structuredClone(input) as Fixture;
    validate(f);
    const report = verify(f);
    if (report.failures.length)
      return {
        status: "invalid-fixture" as const,
        reason: report.failures.join(", "),
        provider: null,
      };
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
    const result = projection.result;
    const legality = result.status === "applied" ? result.applied.assessment.legality : "uncertain";
    const eligible =
      result.status === "applied" && legality === "legal" && report.legality === "legal";
    const knownDiagnostic =
      (result.status === "applied" &&
        legality === "violation" &&
        report.legality === "violation") ||
      (result.status === "rejected" &&
        report.legality === "uncertain" &&
        (result.reason.startsWith("ambiguous rule-critical timestamp:") ||
          result.reason.startsWith("unknown realized event side:")));
    if (!eligible && !knownDiagnostic)
      return {
        status: "invalid-fixture" as const,
        reason: result.status === "rejected" ? result.reason : "inconsistent rule assessment",
        provider: null,
      };
    const provider =
      eligible || (diagnostic && knownDiagnostic)
        ? new PairPlaybackProvider(f.actors, f.frames, projection.original, f.id)
        : null;
    return {
      status: eligible ? ("eligible" as const) : ("rule-diagnostic" as const),
      legality,
      projection,
      report,
      provider,
      reason:
        result.status === "rejected"
          ? result.reason
          : `event order: ${legality}; fixture oracle: ${report.legality}`,
      cutoff: f.scopeExitSeconds,
      fixture: f,
    };
  } catch (error) {
    return {
      status: "invalid-fixture" as const,
      reason: error instanceof Error ? error.message : String(error),
      provider: null,
    };
  }
}
