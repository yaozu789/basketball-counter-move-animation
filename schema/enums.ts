import { z } from "zod";

export const SCHEMA_VERSION = 2;

// Roles, not sides. off_ball exists only for the 3-player fixture in v0.
export const Role = z.enum(["ball_handler", "on_ball_defender", "off_ball"]);
export type Role = z.infer<typeof Role>;
export const DECIDER_ROLES = ["ball_handler", "on_ball_defender"] as const;

export const Edge = z.enum(["attacker_edge", "even", "defender_edge"]);
export const ComparedTrait = z.enum([
  "quickness",
  "size_length",
  "strength",
  "strong_hand_handle",
  "weak_hand_handle",
]);
export type ComparedTrait = z.infer<typeof ComparedTrait>;
export const PHYSICAL_TRAITS: readonly ComparedTrait[] = ["quickness", "size_length", "strength"];
export const ShootingThreat = z.enum(["none", "streaky", "reliable"]);
export const Hand = z.enum(["left", "right"]);
export const Known = z.enum(["known", "unknown"]);

// Ordinal: array index is the rank, rare = 0 ... likely = 3.
export const Tier = z.enum(["rare", "unlikely", "even", "likely"]);
export type Tier = z.infer<typeof Tier>;

export const Terminal = z.enum([
  "finish_open",
  "shot_open",
  "finish_contested",
  "shot_contested",
  "stop",
  "steal",
  "turnover",
  "offensive_foul",
  "not_modeled",
]);
export type Terminal = z.infer<typeof Terminal>;
export type Value = "good" | "neutral" | "bad";
// Value for the team in possession; the defense's is the inverse. not_modeled has none.
export const TERMINAL_VALUE: Record<Terminal, Value | null> = {
  finish_open: "good",
  shot_open: "good",
  finish_contested: "neutral",
  shot_contested: "neutral",
  stop: "bad",
  steal: "bad",
  turnover: "bad",
  offensive_foul: "bad",
  not_modeled: null,
};

// DECISIONS Y-6: a defensive foul re-checks the ball at the scenario start.
export const Reset = z.enum(["defensive_foul"]);
export type Reset = z.infer<typeof Reset>;

// DECISIONS Y-5: center-line spots only in v0; sides come later.
export const Spot = z.enum(["top_deep", "top", "nail", "paint", "rim"]);
export const Facing = z.enum(["basket", "ball_handler", "away"]);
export const Stance = z.enum(["high", "mid", "low", "running", "airborne"]);

export const BallStatus = z.enum(["triple_threat", "live_dribble", "gathering", "picked_up"]);
export const BallHand = z.enum(["strong", "weak", "both"]);
export const BallPosition = z.enum(["high", "low", "protected", "exposed"]);
export const WeightShift = z.enum(["back", "centered", "forward"]);
export const Turn = z.enum(["square", "turned_strong", "turned_weak"]);
export const Momentum = z.enum([
  "none",
  "toward_basket",
  "away_from_basket",
  "strong_side",
  "weak_side",
]);
export const YesNo = z.enum(["yes", "no"]);

export const Distance = z.enum(["crowd", "arm", "cushion", "sag"]);
export const Position = z.enum(["in_front", "on_hip", "trailing", "overrun"]);
export const Shade = z.enum(["strong_side", "square", "weak_side"]);
export const Weight = z.enum(["heels", "balanced", "toes"]);
export const Hands = z.enum(["down", "quiet", "active", "reaching"]);
export const Hips = z.enum(["square", "open_strong", "open_weak", "turned"]);

export const Mechanism = z.enum([
  "displacement",
  "commitment",
  "deception",
  "speed",
  "leverage",
  "timing",
  "length",
  "space",
]);
export const Level = z.enum(["fundamental", "rec", "advanced"]);
export const Branch = z.enum(["crowd", "balanced", "sag"]);
export type Branch = z.infer<typeof Branch>;
// setup: second opener choice (Y-3). recovery: a beaten side answers (Y-1).
export const WindowKind = z.enum(["decision", "setup", "recovery", "reset"]);
export const Legality = z.enum(["legal", "illegal"]);

export const Ease = z.enum(["linear", "in", "out", "inout", "hold"]);
export const RootPath = z.enum(["direct", "arc_strong", "arc_weak"]);
export const BallAt = z.enum([
  "held_both",
  "held_strong",
  "held_weak",
  "dribble_strong",
  "dribble_weak",
  "cross_to_strong",
  "cross_to_weak",
  "gather",
  "release",
  "flight_to_rim",
  "stripped",
  "loose",
]);
export const PoseId = z.enum([
  "bh_triple_threat",
  "bh_jab_strong",
  "bh_jab_weak",
  "bh_shot_fake",
  "bh_rocker_back",
  "bh_rip_through",
  "bh_first_step_strong",
  "bh_first_step_weak",
  "bh_dribble_drive",
  "bh_crossover",
  "bh_spin",
  "bh_retreat_dribble",
  "bh_chin_ball",
  "bh_gather",
  "bh_layup_takeoff",
  "bh_floater",
  "bh_jumper_rise",
  "bh_jumper_release",
  "bh_land",
  "bh_stumble",
  "df_stance_arm",
  "df_stance_crowd_shade",
  "df_stance_sag",
  "df_slide_strong",
  "df_slide_weak",
  "df_absorb_bump",
  "df_hip_check",
  "df_reach",
  "df_swipe_same_side",
  "df_hand_up_contest",
  "df_closeout_chop",
  "df_bite_rise",
  "df_open_and_run",
  "df_sprint",
  "df_chase_contest",
  "df_vertical",
  "df_land",
  "df_hold_ball",
  "any_idle",
]);
