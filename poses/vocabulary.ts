import type { PoseId as PoseIdSchema } from "../schema/enums.ts";
import type { PoseDef } from "./types.ts";

type PoseId = (typeof PoseIdSchema)["options"][number];

const BH: PoseDef = {
  pelvis: [0, 0.82, 0],
  chest: [0, 1.25, -0.1],
  head: [0, 1.68, -0.12],
  hands: [
    [-0.24, 1.02, -0.34],
    [0.27, 0.98, -0.36],
  ],
  feet: [
    [-0.31, 0.08, 0.12],
    [0.31, 0.08, -0.08],
  ],
  toes: [
    [-0.31, 0.05, -0.18],
    [0.31, 0.05, -0.38],
  ],
  elbowHints: [
    [-0.48, 1.14, -0.12],
    [0.5, 1.12, -0.12],
  ],
  kneeHints: [
    [-0.28, 0.43, -0.25],
    [0.29, 0.43, -0.35],
  ],
  planted: ["left", "right"],
};

const DF: PoseDef = {
  pelvis: [0, 0.68, 0.06],
  chest: [0, 1.1, -0.14],
  head: [0, 1.53, -0.16],
  hands: [
    [-0.48, 1.02, -0.42],
    [0.43, 1.3, -0.42],
  ],
  feet: [
    [-0.52, 0.08, 0.1],
    [0.52, 0.08, -0.08],
  ],
  toes: [
    [-0.52, 0.05, -0.2],
    [0.52, 0.05, -0.38],
  ],
  elbowHints: [
    [-0.58, 1.24, -0.16],
    [0.55, 1.35, -0.2],
  ],
  kneeHints: [
    [-0.43, 0.34, -0.34],
    [0.43, 0.34, -0.38],
  ],
  planted: ["left", "right"],
};

const variant = (base: PoseDef, patch: Partial<PoseDef>): PoseDef => ({ ...base, ...patch });

const jabStrong = variant(BH, {
  pelvis: [0.1, 0.78, -0.04],
  chest: [0.07, 1.2, -0.18],
  feet: [
    [-0.31, 0.08, 0.12],
    [0.42, 0.08, -0.64],
  ],
  toes: [
    [-0.31, 0.05, -0.18],
    [0.42, 0.05, -0.94],
  ],
  kneeHints: [
    [-0.28, 0.42, -0.25],
    [0.38, 0.38, -0.58],
  ],
  planted: ["left"],
});

const jabWeak = variant(BH, {
  pelvis: [-0.1, 0.78, -0.04],
  chest: [-0.07, 1.2, -0.18],
  feet: [
    [-0.42, 0.08, -0.64],
    [0.31, 0.08, -0.08],
  ],
  toes: [
    [-0.42, 0.05, -0.94],
    [0.31, 0.05, -0.38],
  ],
  kneeHints: [
    [-0.38, 0.38, -0.58],
    [0.29, 0.42, -0.35],
  ],
  planted: ["right"],
});

const driveStrong = variant(BH, {
  pelvis: [0.08, 0.78, -0.14],
  chest: [0.12, 1.16, -0.39],
  head: [0.14, 1.58, -0.48],
  hands: [
    [-0.16, 0.98, -0.55],
    [0.32, 0.71, -0.59],
  ],
  feet: [
    [-0.28, 0.08, 0.24],
    [0.3, 0.08, -0.72],
  ],
  toes: [
    [-0.28, 0.05, -0.06],
    [0.3, 0.05, -1.02],
  ],
  kneeHints: [
    [-0.3, 0.43, -0.05],
    [0.32, 0.42, -0.64],
  ],
  planted: ["left"],
});

const driveWeak = variant(BH, {
  ...driveStrong,
  pelvis: [-0.08, 0.78, -0.14],
  chest: [-0.12, 1.16, -0.39],
  head: [-0.14, 1.58, -0.48],
  hands: [
    [-0.32, 0.71, -0.59],
    [0.16, 0.98, -0.55],
  ],
  feet: [
    [-0.3, 0.08, -0.72],
    [0.28, 0.08, 0.24],
  ],
  toes: [
    [-0.3, 0.05, -1.02],
    [0.28, 0.05, -0.06],
  ],
  kneeHints: [
    [-0.32, 0.42, -0.64],
    [0.3, 0.43, -0.05],
  ],
  planted: ["right"],
});

const airborne = variant(BH, {
  pelvis: [0, 1.03, -0.08],
  chest: [0, 1.49, -0.14],
  head: [0, 1.91, -0.16],
  feet: [
    [-0.25, 0.36, 0.05],
    [0.25, 0.5, -0.22],
  ],
  toes: [
    [-0.25, 0.31, -0.22],
    [0.25, 0.44, -0.49],
  ],
  kneeHints: [
    [-0.28, 0.72, -0.18],
    [0.28, 0.8, -0.34],
  ],
  planted: [],
});

const slideStrong = variant(DF, {
  pelvis: [0.12, 0.67, 0],
  hands: [
    [-0.42, 1.03, -0.45],
    [0.61, 1.08, -0.43],
  ],
  feet: [
    [-0.35, 0.1, 0.1],
    [0.72, 0.08, -0.13],
  ],
  toes: [
    [-0.35, 0.05, -0.2],
    [0.72, 0.05, -0.43],
  ],
  planted: ["right"],
});

const slideWeak = variant(DF, {
  pelvis: [-0.12, 0.67, 0],
  hands: [
    [-0.61, 1.08, -0.43],
    [0.42, 1.03, -0.45],
  ],
  feet: [
    [-0.72, 0.08, -0.13],
    [0.35, 0.1, 0.1],
  ],
  toes: [
    [-0.72, 0.05, -0.43],
    [0.35, 0.05, -0.2],
  ],
  planted: ["left"],
});

export const VOCABULARY: Partial<Record<PoseId, PoseDef>> = {
  bh_triple_threat: BH,
  bh_jab_strong: jabStrong,
  bh_jab_weak: jabWeak,
  bh_shot_fake: variant(BH, {
    pelvis: [0, 0.76, -0.02],
    hands: [
      [-0.2, 1.45, -0.29],
      [0.2, 1.48, -0.31],
    ],
    elbowHints: [
      [-0.42, 1.3, -0.12],
      [0.42, 1.3, -0.12],
    ],
  }),
  bh_rocker_back: variant(BH, {
    pelvis: [0, 0.8, 0.18],
    chest: [0, 1.24, 0.08],
    head: [0, 1.67, 0.05],
    hands: [
      [-0.23, 1.05, -0.18],
      [0.25, 1.02, -0.2],
    ],
  }),
  bh_rip_through: variant(BH, {
    pelvisYaw: -0.22,
    chest: [0.18, 1.18, -0.24],
    hands: [
      [-0.05, 0.8, -0.53],
      [0.36, 0.76, -0.48],
    ],
  }),
  bh_first_step_strong: driveStrong,
  bh_first_step_weak: driveWeak,
  bh_dribble_drive: variant(driveWeak, {
    feet: [
      [-0.3, 0.08, -0.68],
      [0.28, 0.13, 0.3],
    ],
    planted: ["left"],
  }),
  bh_crossover: variant(BH, {
    pelvis: [0, 0.72, -0.1],
    chest: [-0.08, 1.12, -0.3],
    hands: [
      [-0.34, 0.68, -0.58],
      [0.31, 0.74, -0.54],
    ],
    planted: ["right"],
  }),
  bh_spin: variant(BH, {
    pelvis: [0.08, 0.79, -0.1],
    chest: [0.3, 1.19, 0.02],
    head: [0.3, 1.61, 0.03],
    hands: [
      [0.08, 0.98, 0.25],
      [0.44, 1.02, 0.08],
    ],
    pelvisYaw: 2.35,
    planted: ["right"],
  }),
  bh_retreat_dribble: variant(BH, {
    pelvis: [0, 0.75, 0.2],
    chest: [0, 1.16, 0.34],
    head: [0, 1.58, 0.36],
    hands: [
      [-0.28, 0.72, 0],
      [0.24, 1.01, 0.04],
    ],
    feet: [
      [-0.32, 0.08, 0.4],
      [0.3, 0.08, -0.18],
    ],
    toes: [
      [-0.32, 0.05, 0.1],
      [0.3, 0.05, -0.48],
    ],
    planted: ["right"],
  }),
  bh_chin_ball: variant(BH, {
    hands: [
      [-0.2, 1.34, -0.24],
      [0.2, 1.34, -0.24],
    ],
  }),
  bh_gather: variant(driveWeak, {
    hands: [
      [-0.2, 1.1, -0.48],
      [0.2, 1.1, -0.48],
    ],
    planted: ["left", "right"],
  }),
  bh_layup_takeoff: variant(airborne, {
    hands: [
      [-0.14, 1.46, -0.36],
      [0.25, 1.88, -0.34],
    ],
    kneeHints: [
      [-0.3, 0.8, -0.15],
      [0.28, 1.0, -0.48],
    ],
  }),
  bh_floater: variant(airborne, {
    hands: [
      [-0.18, 1.44, -0.32],
      [0.22, 1.74, -0.5],
    ],
  }),
  bh_jumper_rise: variant(airborne, {
    hands: [
      [-0.19, 1.67, -0.25],
      [0.19, 1.7, -0.27],
    ],
  }),
  bh_jumper_release: variant(airborne, {
    hands: [
      [-0.2, 1.88, -0.3],
      [0.14, 2.05, -0.37],
    ],
    elbowHints: [
      [-0.4, 1.65, -0.12],
      [0.35, 1.75, -0.18],
    ],
  }),
  bh_land: variant(BH, {
    pelvis: [0, 0.65, 0],
    chest: [0, 1.08, -0.16],
    feet: [
      [-0.4, 0.08, 0.08],
      [0.4, 0.08, 0.08],
    ],
    toes: [
      [-0.4, 0.05, -0.22],
      [0.4, 0.05, -0.22],
    ],
  }),
  bh_stumble: variant(BH, {
    pelvis: [-0.25, 0.7, -0.08],
    chest: [-0.48, 1.0, -0.35],
    head: [-0.54, 1.4, -0.42],
    hands: [
      [-0.72, 0.74, -0.46],
      [0.12, 0.88, -0.62],
    ],
    planted: ["right"],
  }),
  df_stance_arm: DF,
  df_stance_crowd_shade: variant(DF, {
    hands: [
      [-0.46, 0.94, -0.54],
      [0.32, 1.53, -0.55],
    ],
    pelvisYaw: 0.14,
  }),
  df_stance_sag: variant(DF, {
    pelvis: [0, 0.74, 0.08],
    hands: [
      [-0.42, 1.14, -0.3],
      [0.42, 1.14, -0.3],
    ],
  }),
  df_slide_strong: slideStrong,
  df_slide_weak: slideWeak,
  df_absorb_bump: variant(DF, {
    pelvis: [0, 0.62, 0.17],
    chest: [0, 1.03, 0.08],
    head: [0, 1.46, 0.1],
    hands: [
      [-0.34, 0.96, -0.3],
      [0.34, 0.96, -0.3],
    ],
  }),
  df_hip_check: variant(slideWeak, {
    pelvis: [-0.3, 0.7, -0.1],
    chest: [-0.18, 1.12, -0.25],
    pelvisYaw: -0.45,
  }),
  df_reach: variant(DF, {
    chest: [-0.12, 1.04, -0.34],
    hands: [
      [-0.18, 0.86, -0.86],
      [0.38, 1.18, -0.46],
    ],
    planted: ["right"],
  }),
  df_swipe_same_side: variant(DF, {
    chest: [-0.18, 1.0, -0.38],
    hands: [
      [-0.38, 0.62, -0.84],
      [0.34, 1.14, -0.45],
    ],
    planted: ["right"],
  }),
  df_hand_up_contest: variant(DF, {
    pelvis: [0, 0.79, 0],
    chest: [0, 1.26, -0.08],
    head: [0, 1.69, -0.1],
    hands: [
      [-0.22, 1.86, -0.24],
      [0.22, 1.96, -0.28],
    ],
    elbowHints: [
      [-0.36, 1.56, -0.1],
      [0.36, 1.62, -0.12],
    ],
  }),
  df_closeout_chop: variant(DF, {
    pelvis: [0, 0.78, -0.08],
    chest: [0, 1.2, -0.25],
    hands: [
      [-0.4, 1.28, -0.48],
      [0.4, 1.34, -0.5],
    ],
    feet: [
      [-0.32, 0.08, 0.18],
      [0.32, 0.08, -0.32],
    ],
    planted: ["right"],
  }),
  df_bite_rise: variant(airborne, {
    hands: [
      [-0.28, 1.88, -0.26],
      [0.28, 1.92, -0.3],
    ],
  }),
  df_open_and_run: variant(slideWeak, {
    pelvis: [-0.08, 0.79, -0.1],
    chest: [-0.2, 1.19, -0.34],
    head: [-0.22, 1.61, -0.41],
    pelvisYaw: -1.1,
    planted: ["left"],
  }),
  df_sprint: variant(driveWeak, {
    hands: [
      [-0.24, 1.24, -0.24],
      [0.33, 0.82, -0.52],
    ],
    planted: ["left"],
  }),
  df_chase_contest: variant(driveWeak, {
    hands: [
      [-0.24, 1.34, -0.34],
      [0.26, 1.82, -0.46],
    ],
    planted: ["left"],
  }),
  df_vertical: variant(airborne, {
    hands: [
      [-0.28, 1.98, -0.22],
      [0.28, 1.98, -0.22],
    ],
  }),
  df_land: variant(DF, { pelvis: [0, 0.62, 0.04] }),
  df_hold_ball: variant(DF, {
    pelvis: [0, 0.78, 0],
    hands: [
      [-0.2, 1.12, -0.32],
      [0.2, 1.12, -0.32],
    ],
  }),
  any_idle: variant(BH, {
    pelvis: [0, 0.88, 0],
    chest: [0, 1.32, -0.04],
    head: [0, 1.75, -0.04],
    hands: [
      [-0.34, 1.05, -0.12],
      [0.34, 1.05, -0.12],
    ],
  }),
};
