import type { BodyPose, PoseBeat } from "./types.ts";

export const attackerTripleThreat: BodyPose = {
  id: "attacker-triple-threat",
  label: "Triple threat",
  pelvis: [0, 0.92, 0],
  chest: [0, 1.39, -0.09],
  head: [0, 1.83, -0.1],
  hands: [
    [-0.34, 1.16, -0.35],
    [0.25, 1.09, -0.43],
  ],
  feet: [
    [-0.34, 0.08, -0.28],
    [0.34, 0.08, 0.24],
  ],
  elbowHints: [
    [-0.48, 1.34, -0.12],
    [0.44, 1.28, -0.17],
  ],
  kneeHints: [
    [-0.45, 0.54, -0.23],
    [0.46, 0.55, 0.16],
  ],
  ball: [0.08, 1.1, -0.44],
  travel: [0, 0, 0],
  yaw: 0,
};

export const attackerJabStep: BodyPose = {
  id: "attacker-jab-step",
  label: "Jab step",
  pelvis: [0.12, 0.9, 0.02],
  chest: [0.1, 1.37, -0.07],
  head: [0.08, 1.81, -0.08],
  hands: [
    [-0.11, 1.17, -0.4],
    [0.39, 1.1, -0.35],
  ],
  feet: [
    [-0.48, 0.08, -0.72],
    [0.35, 0.08, 0.25],
  ],
  elbowHints: [
    [-0.42, 1.34, -0.19],
    [0.52, 1.29, -0.12],
  ],
  kneeHints: [
    [-0.46, 0.52, -0.45],
    [0.5, 0.53, 0.17],
  ],
  ball: [0.17, 1.12, -0.4],
  travel: [-0.08, 0, -0.03],
  yaw: -0.08,
};

export const attackerFirstStepDrive: BodyPose = {
  id: "attacker-first-step-drive",
  label: "First-step drive",
  pelvis: [0.05, 0.95, -0.06],
  chest: [0.13, 1.38, -0.35],
  head: [0.15, 1.79, -0.45],
  hands: [
    [-0.19, 1.01, -0.62],
    [0.27, 0.91, -0.53],
  ],
  feet: [
    [-0.27, 0.08, -0.66],
    [0.33, 0.18, 0.35],
  ],
  elbowHints: [
    [-0.42, 1.2, -0.42],
    [0.48, 1.12, -0.28],
  ],
  kneeHints: [
    [-0.36, 0.54, -0.48],
    [0.46, 0.59, 0.12],
  ],
  ball: [0.18, 0.7, -0.64],
  travel: [0.56, 0, -0.48],
  yaw: -0.12,
};

export const defenderCrowdStance: BodyPose = {
  id: "defender-crowd-stance",
  label: "Crowd stance · shade",
  pelvis: [-0.06, 0.84, 0],
  chest: [0.04, 1.3, -0.08],
  head: [0.02, 1.74, -0.07],
  hands: [
    [-0.51, 1.07, -0.35],
    [0.28, 1.81, -0.28],
  ],
  feet: [
    [-0.48, 0.08, -0.13],
    [0.43, 0.08, 0.25],
  ],
  elbowHints: [
    [-0.57, 1.37, -0.13],
    [0.51, 1.61, -0.1],
  ],
  kneeHints: [
    [-0.54, 0.51, -0.11],
    [0.52, 0.5, 0.17],
  ],
  ball: [0, 0, 0],
  travel: [-0.05, 0, 0],
  yaw: 0.04,
};

export const defenderLateralSlide: BodyPose = {
  id: "defender-lateral-slide",
  label: "Lateral slide",
  pelvis: [-0.12, 0.8, 0],
  chest: [-0.04, 1.26, -0.05],
  head: [-0.02, 1.7, -0.06],
  hands: [
    [-0.68, 1.18, -0.2],
    [0.62, 1.25, -0.22],
  ],
  feet: [
    [-0.66, 0.08, -0.21],
    [0.51, 0.08, 0.2],
  ],
  elbowHints: [
    [-0.54, 1.46, -0.1],
    [0.5, 1.5, -0.11],
  ],
  kneeHints: [
    [-0.63, 0.48, -0.14],
    [0.58, 0.48, 0.15],
  ],
  ball: [0, 0, 0],
  travel: [-0.44, 0, 0.06],
  yaw: -0.08,
};

export const defenderHandUpContest: BodyPose = {
  id: "defender-hand-up-contest",
  label: "Hand-up contest",
  pelvis: [0.02, 0.88, -0.02],
  chest: [0.07, 1.36, -0.18],
  head: [0.08, 1.8, -0.2],
  hands: [
    [-0.27, 1.36, -0.4],
    [0.19, 1.98, -0.42],
  ],
  feet: [
    [-0.41, 0.08, 0.1],
    [0.33, 0.08, -0.21],
  ],
  elbowHints: [
    [-0.47, 1.52, -0.2],
    [0.42, 1.68, -0.17],
  ],
  kneeHints: [
    [-0.48, 0.53, 0.05],
    [0.43, 0.53, -0.14],
  ],
  ball: [0, 0, 0],
  travel: [0.75, 0, -0.13],
  yaw: 0.06,
};

export const poseBeats: readonly PoseBeat[] = [
  {
    id: "read",
    label: "Read",
    poses: [attackerTripleThreat, defenderCrowdStance],
  },
  {
    id: "probe",
    label: "Probe",
    poses: [attackerJabStep, defenderLateralSlide],
  },
  {
    id: "commit",
    label: "Commit",
    poses: [attackerFirstStepDrive, defenderHandUpContest],
  },
];
