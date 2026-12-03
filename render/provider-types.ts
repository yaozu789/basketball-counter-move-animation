import type { JointName } from "./frame.ts";
import type {
  ActorDescriptor,
  DisplayRole,
  Joints,
  PlaybackProvider as ContractPlaybackProvider,
  ProviderFrame as ContractProviderFrame,
  ProviderPlayerFrame,
  Vec3,
  WorldEvent,
} from "../schema/vnext/contract.ts";

export type { ActorDescriptor, DisplayRole, Joints, ProviderPlayerFrame, Vec3, WorldEvent };

export type FootContact = ProviderPlayerFrame["feet"]["left"];
export type BallOwner = ContractProviderFrame["ball"]["owner"];
export type ContactLabel = FootContact["state"];
export type ContactSource = FootContact["source"];

export type ProviderStatus = "legacy" | "ingestion-fixture" | "synthetic" | "world-replay";

export interface ProviderFrame extends ContractProviderFrame {
  readonly sampleIndex: number;
}

export interface PlaybackProvider extends Omit<ContractPlaybackProvider, "sample"> {
  sample(tSeconds: number): ProviderFrame;
}

export interface ClipPlacement {
  readonly offsetX: number;
  readonly offsetZ: number;
  readonly yaw: number;
}

export interface ClipFrameData {
  readonly t: number;
  readonly sourceRoot: Vec3;
  readonly joints: Joints;
  readonly ball: Vec3 | null;
  readonly feet: { readonly left: FootContact; readonly right: FootContact };
  readonly ballOwner: BallOwner;
}

export interface MotionClipData {
  readonly contractVersion: string;
  readonly id: string;
  readonly label: string;
  readonly kind: "human-reference" | "synthetic";
  readonly actors: readonly string[];
  readonly frames: readonly ClipFrameData[];
}

export type { JointName };
