import type { Segment } from "../engine/timeline.ts";
import type { Foot } from "../poses/types.ts";
import { frame, type JointName, type PlayerFrame, type RenderFrame } from "./frame.ts";
import type { BodyProportions } from "./proportions.ts";
import type {
  ActorDescriptor,
  DisplayRole,
  FootContact,
  PlaybackProvider,
  ProviderFrame,
  ProviderPlayerFrame,
  ProviderStatus,
} from "./provider-types.ts";
export {
  type PlaybackProvider,
  type ProviderFrame,
  type ProviderStatus,
} from "./provider-types.ts";

const VNEXT_CONTRACT_VERSION = "0.1.0";

const DEFAULT_CAMERA = {
  courtside: [8.35, 1.7, 9.1] as const,
  courtsideTarget: [0, 1.2, 3.7] as const,
  topdown: [0, 24, 6.22] as const,
  topdownTarget: [0, 0, 6.22] as const,
};

const footContact = (planted: readonly Foot[], side: Foot): FootContact => ({
  state: planted.includes(side) ? "planted" : "unknown",
  source: "unknown",
});

const playerToProvider = (player: PlayerFrame): ProviderPlayerFrame => ({
  joints: player.joints as ProviderPlayerFrame["joints"],
  groundAnchor: [player.root[0], player.root[1], player.root[2]],
  heading: player.yaw + player.pelvisYaw,
  feet: {
    left: footContact(player.plantedFeet, "left"),
    right: footContact(player.plantedFeet, "right"),
  },
});

export const renderFrameToProviderFrame = (value: RenderFrame, sampleIndex = 0): ProviderFrame => ({
  t: value.t / 1000,
  players: Object.fromEntries(
    Object.entries(value.players).map(([id, player]) => [id, playerToProvider(player)]),
  ),
  ball: { position: value.ball.position, owner: { kind: "unknown" } },
  interpolated: false,
  sampleIndex,
});

export const providerFrameToRenderFrame = (
  value: ProviderFrame,
  segmentIndex = 0,
  useNeutralProportions = false,
): RenderFrame => {
  // pose, ball mode/at are display placeholders only — never feed rules or the world.
  const players: Record<string, PlayerFrame> = {};
  for (const [id, player] of Object.entries(value.players)) {
    const plantedFeet: Foot[] = [];
    if (player.feet.left.state === "planted") plantedFeet.push("left");
    if (player.feet.right.state === "planted") plantedFeet.push("right");
    players[id] = {
      root: [player.groundAnchor[0], player.groundAnchor[1], player.groundAnchor[2]],
      yaw: player.heading ?? 0,
      pelvisYaw: 0,
      pose: "any_idle",
      joints: player.joints as Record<JointName, [number, number, number]>,
      plantedFeet,
    };
    void useNeutralProportions;
  }
  const ballPosition = value.ball.position;
  return {
    t: value.t * 1000,
    segmentIndex,
    players,
    ball: {
      position: ballPosition ?? [0, 0, 0],
      mode: ballPosition === null ? "loose" : "hand",
      at: "held_both",
    },
    camera: DEFAULT_CAMERA,
  };
};

const roleForAnchor = (anchor: unknown): DisplayRole => {
  const role = (anchor as { readonly role?: string }).role;
  if (role === "ball_handler") return "ball_handler";
  if (role === "on_ball_defender") return "on_ball_defender";
  return "subject";
};

export class LegacySegmentsProvider implements PlaybackProvider {
  readonly id: string;
  readonly contractVersion = VNEXT_CONTRACT_VERSION;
  readonly status: ProviderStatus = "legacy";
  readonly durationSeconds: number;
  readonly actors: readonly ActorDescriptor[];
  private readonly segments: readonly Segment[];
  private readonly getProportions: () => Readonly<Record<string, BodyProportions>>;

  constructor(
    segments: readonly Segment[],
    getProportions: () => Readonly<Record<string, BodyProportions>> = () => ({}),
  ) {
    if (segments.length === 0) throw new Error("A render timeline cannot be empty");
    this.segments = segments;
    this.getProportions = getProportions;
    this.durationSeconds = segments.at(-1)!.t1 / 1000;
    this.id = `legacy:${segments[0]!.move}`;
    const start = segments[0]!.anchors.start;
    this.actors = Object.entries(start).map(([id, anchor]) => ({
      id,
      displayRole: roleForAnchor(anchor),
      label: id,
    }));
  }

  legacyRenderFrame(tSeconds: number): RenderFrame {
    const timeMs = Math.max(0, Math.min(this.durationSeconds, tSeconds)) * 1000;
    return frame(this.segments, timeMs, this.getProportions());
  }

  sample(tSeconds: number): ProviderFrame {
    const value = this.legacyRenderFrame(tSeconds);
    return renderFrameToProviderFrame(value);
  }
}
