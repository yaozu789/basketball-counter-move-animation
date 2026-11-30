import type { JointName } from "./frame.ts";

export type Vec3 = readonly [number, number, number];
export type Joints = Readonly<Record<JointName, Vec3>>;

export type DisplayRole = "primary" | "counterparty" | "subject";
export type ContactLabel = "planted" | "airborne" | "unknown";
export type ContactSource = "source-label" | "annotated" | "inferred" | "unknown";

export interface ActorDescriptor {
  readonly id: string;
  readonly displayRole: DisplayRole;
  readonly label: string;
}

export interface FootContact {
  readonly state: ContactLabel;
  readonly source: ContactSource;
}

export type BallOwner =
  | { readonly kind: "unknown" }
  | { readonly kind: "none"; readonly source: ContactSource }
  | { readonly kind: "actor"; readonly actorId: string; readonly source: ContactSource };

export interface ProviderPlayerFrame {
  readonly joints: Joints;
  readonly groundAnchor: Vec3;
  readonly heading: number | null;
  readonly feet: { readonly left: FootContact; readonly right: FootContact };
}

export interface ProviderFrame {
  readonly t: number;
  readonly players: Readonly<Record<string, ProviderPlayerFrame>>;
  readonly ball: { readonly position: Vec3 | null; readonly owner: BallOwner };
  readonly interpolated: boolean;
  readonly sampleIndex: number;
}

export type ProviderStatus = "legacy" | "ingestion-fixture" | "synthetic" | "world-replay";

export interface PlaybackProvider {
  readonly id: string;
  readonly contractVersion: string;
  readonly status: ProviderStatus;
  readonly durationSeconds: number;
  readonly actors: readonly ActorDescriptor[];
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
