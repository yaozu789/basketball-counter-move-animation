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
  label: "Right jab",
  pelvis: [0.12, 0.8, -0.03],
  chest: [0.09, 1.26, -0.1],
  head: [0.08, 1.7, -0.11],
  hands: [
    [0.02, 1.05, -0.34],
    [0.39, 0.95, -0.27],
  ],
  feet: [
    [-0.37, 0.08, -0.2],
    [0.37, 0.08, -0.08],
  ],
  toes: [
    [-0.37, 0.06, -0.5],
    [0.37, 0.06, -0.38],
  ],
  elbowHints: [
    [-0.42, 1.13, -0.15],
    [0.52, 1.13, -0.08],
  ],
  kneeHints: [
    [-0.3, 0.44, -0.46],
    [0.34, 0.42, -0.42],
  ],
  ball: [0.24, 0.96, -0.3],
  travel: [0, 0, 0],
  yaw: 0,
};

export const attackerDribbleRelease: BodyPose = {
  id: "attacker-dribble-release",
  label: "Right jab",
  pelvis: [0.12, 0.79, -0.16],
  chest: [0.14, 1.2, -0.34],
  head: [0.15, 1.63, -0.41],
  hands: [
    [-0.12, 1, -0.55],
    [0.31, 0.74, -0.54],
  ],
  feet: [
    [-0.37, 0.08, -0.2],
    [0.32, 0.08, -0.52],
  ],
  toes: [
    [-0.37, 0.06, -0.5],
    [0.32, 0.06, -0.83],
  ],
  elbowHints: [
    [-0.4, 1.12, -0.38],
    [0.49, 1.02, -0.32],
  ],
  kneeHints: [
    [-0.32, 0.42, -0.46],
    [0.33, 0.4, -0.56],
  ],
  ball: [0.25, 0.19, -0.62],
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
  pelvis: [0, 0.68, 0.08],
  chest: [0, 1.1, -0.18],
  head: [0, 1.54, -0.19],
  hands: [
    [-0.42, 0.92, -0.55],
    [0.3, 1.55, -0.6],
  ],
  feet: [
    [-0.58, 0.11, 0.16],
    [0.58, 0.11, -0.12],
  ],
  toes: [
    [-0.58, 0.05, -0.15],
    [0.58, 0.05, -0.43],
  ],
  elbowHints: [
    [-0.55, 1.15, -0.3],
    [0.48, 1.37, -0.32],
  ],
  kneeHints: [
    [-0.46, 0.34, -0.42],
    [0.46, 0.34, -0.44],
  ],
  ball: [0, 0, 0],
  travel: [0, 0, 0.3],
  yaw: 0,
};

export const defenderLateralSlide: BodyPose = {
  id: "defender-lateral-slide",
  label: "Lateral slide",
  pelvis: [0, 0.68, 0.08],
  chest: [0, 1.1, -0.18],
  head: [0, 1.54, -0.19],
  hands: [
    [-0.6, 1, -0.42],
    [0.6, 1.08, -0.42],
  ],
  feet: [
    [-0.58, 0.13, 0.14],
    [0.64, 0.08, -0.1],
  ],
  toes: [
    [-0.58, 0.05, -0.17],
    [0.64, 0.05, -0.41],
  ],
  elbowHints: [
    [-0.56, 1.28, -0.22],
    [0.56, 1.32, -0.22],
  ],
  kneeHints: [
    [-0.46, 0.34, -0.4],
    [0.5, 0.34, -0.44],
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
