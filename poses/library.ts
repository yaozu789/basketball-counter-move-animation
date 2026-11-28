import type { BodyPose, PoseBeat } from "./types.ts";

export const attackerTripleThreat: BodyPose = {
  id: "attacker-triple-threat",
  label: "Triple threat",
  pelvis: [0, 0.82, 0],
  chest: [0.02, 1.28, -0.12],
  head: [0.03, 1.72, -0.14],
  hands: [
    [0, 1.08, -0.35],
    [0.35, 0.98, -0.3],
  ],
  feet: [
    [-0.37, 0.08, -0.2],
    [0.37, 0.08, 0.22],
  ],
  toes: [
    [-0.37, 0.06, -0.5],
    [0.37, 0.06, -0.08],
  ],
  elbowHints: [
    [-0.42, 1.13, -0.16],
    [0.49, 1.15, -0.1],
  ],
  kneeHints: [
    [-0.3, 0.47, -0.48],
    [0.3, 0.47, -0.36],
  ],
  ball: [0.2, 0.99, -0.32],
  travel: [0, 0, 0],
  yaw: 0,
};

export const attackerJabStep: BodyPose = {
  id: "attacker-jab-step",
  label: "Jab step",
  pelvis: [0.11, 0.82, 0.06],
  chest: [0.08, 1.28, -0.05],
  head: [0.06, 1.72, -0.07],
  hands: [
    [0, 1.08, -0.31],
    [0.36, 0.99, -0.25],
  ],
  feet: [
    [-0.43, 0.08, -0.52],
    [0.37, 0.08, 0.22],
  ],
  toes: [
    [-0.43, 0.06, -0.82],
    [0.37, 0.06, -0.08],
  ],
  elbowHints: [
    [-0.42, 1.16, -0.12],
    [0.5, 1.17, -0.06],
  ],
  kneeHints: [
    [-0.36, 0.46, -0.5],
    [0.31, 0.47, -0.35],
  ],
  ball: [0.21, 1, -0.29],
  travel: [0, 0, 0],
  yaw: 0,
};

export const attackerFirstStepDrive: BodyPose = {
  id: "attacker-first-step-drive",
  label: "First-step drive",
  pelvis: [0.05, 0.82, -0.12],
  chest: [0.12, 1.21, -0.42],
  head: [0.14, 1.64, -0.51],
  hands: [
    [-0.15, 0.99, -0.62],
    [0.28, 0.83, -0.58],
  ],
  feet: [
    [-0.24, 0.08, -0.65],
    [0.34, 0.13, 0.36],
  ],
  toes: [
    [-0.24, 0.06, -0.96],
    [0.34, 0.06, 0.04],
  ],
  elbowHints: [
    [-0.4, 1.13, -0.42],
    [0.5, 1.03, -0.32],
  ],
  kneeHints: [
    [-0.28, 0.46, -0.53],
    [0.36, 0.46, -0.03],
  ],
  ball: [0.18, 0.59, -0.69],
  travel: [0.45, 0, -0.42],
  yaw: -0.06,
};

export const defenderCrowdStance: BodyPose = {
  id: "defender-crowd-stance",
  label: "Crowd stance · shade",
  pelvis: [0, 0.76, 0],
  chest: [0, 1.21, -0.07],
  head: [0, 1.65, -0.08],
  hands: [
    [-0.46, 1.02, -0.4],
    [0.34, 1.57, -0.34],
  ],
  feet: [
    [-0.58, 0.08, 0.16],
    [0.58, 0.08, -0.12],
  ],
  toes: [
    [-0.58, 0.06, -0.15],
    [0.58, 0.06, -0.43],
  ],
  elbowHints: [
    [-0.58, 1.27, -0.15],
    [0.5, 1.47, -0.1],
  ],
  kneeHints: [
    [-0.46, 0.42, -0.25],
    [0.46, 0.42, -0.42],
  ],
  ball: [0, 0, 0],
  travel: [0, 0, 0.3],
  yaw: 0,
};

export const defenderLateralSlide: BodyPose = {
  id: "defender-lateral-slide",
  label: "Lateral slide",
  pelvis: [-0.06, 0.75, 0.01],
  chest: [-0.03, 1.2, -0.06],
  head: [-0.02, 1.64, -0.07],
  hands: [
    [-0.61, 1.11, -0.3],
    [0.59, 1.18, -0.3],
  ],
  feet: [
    [-0.62, 0.08, 0.14],
    [0.48, 0.08, -0.1],
  ],
  toes: [
    [-0.62, 0.06, -0.17],
    [0.48, 0.06, -0.41],
  ],
  elbowHints: [
    [-0.54, 1.4, -0.12],
    [0.52, 1.44, -0.12],
  ],
  kneeHints: [
    [-0.48, 0.42, -0.26],
    [0.4, 0.42, -0.4],
  ],
  ball: [0, 0, 0],
  travel: [-0.42, 0, 0.18],
  yaw: 0,
};

export const defenderHandUpContest: BodyPose = {
  id: "defender-hand-up-contest",
  label: "Hand-up contest",
  pelvis: [0, 0.82, 0],
  chest: [0, 1.3, 0],
  head: [0, 1.74, 0],
  hands: [
    [-0.22, 1.94, -0.04],
    [0.22, 1.94, -0.04],
  ],
  feet: [
    [-0.46, 0.08, 0.08],
    [0.46, 0.08, 0.08],
  ],
  toes: [
    [-0.46, 0.06, -0.23],
    [0.46, 0.06, -0.23],
  ],
  elbowHints: [
    [-0.35, 1.62, 0],
    [0.35, 1.62, 0],
  ],
  kneeHints: [
    [-0.38, 0.48, -0.3],
    [0.38, 0.48, -0.3],
  ],
  ball: [0, 0, 0],
  travel: [0.58, 0, 0.18],
  yaw: 0,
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
