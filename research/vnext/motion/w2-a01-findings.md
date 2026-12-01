# W2-A01 motion findings

Task card: `tasks/vnext-w2-a01-motion.md` (Builder 1). Two worker sessions ran
on 2026-11-30: the first built the tools and ran the screens, the second
re-ran every command below, corrected the records and added F-D0-FPS. Numbers
are from the second session's re-run unless a line says otherwise.

Private assets, clips, audits and probe outputs live under
`~/dev/bcm-private/motion/`. No private asset or derivative is in
this repository. Measurements taken on the private clips and files (timings,
geometry, label times, probe windows) are in
`~/dev/bcm-private/motion/w2-a01-private-findings.md`, not here (DECISIONS
V-3). This file keeps sources, commits, hashes, rights, commands, what was
checked and non-numeric verdicts; its numbers come from upstream pages,
configuration and repository metadata. The synthetic fixture
`tests/fixtures/vnext/d0-synthetic-inspection.json` is hand-authored test
geometry, not motion data.

## F-D0-IMPORT — Import and audit the two authorized private inputs

- **Question:** Do both D0 inspection files become valid contract v0.1.0
  `MotionClip`s with source times, raw labels and unknown contact and owner
  kept, and what does the audit show on them?
- **Source + commit + path:** `wyhuai/PhysHOI@6095c605e22bd01f78ed356e8b08250edf3c5da6`,
  `physhoi/data/motions/BallPlay/pass.pt` (git blob
  `4986a377958d1a4e2a8fdf51f21c34f45c3ae840`) with rig
  `physhoi/data/assets/smplx/smplx_capsule.xml` (git blob
  `0b9a804e4d788f2d2afa44a5c5b4bffa9281a165`);
  `wyhuai/SkillMimic@75e9646d8618308d6d4783734c39a31b16e7650e`,
  `skillmimic/data/motions/BallPlay-M/shot_style1/005_014pickle_shot_001.pt`
  (git blob `c0f18f91c54d2bf096f52de9a28d3c646a241be7`) with rig
  `skillmimic/data/assets/mjcf/mocap_humanoid.xml` (git blob
  `3375ca52afd39cf910c9e3b271861c8ddfbbbc1b`).
- **Accessed:** 2026-11-30.
- **Access type:** Private local files from Builder 1 in
  `~/dev/bcm-private/d0-assets/` (`pass` and `shot` `.json`,
  `.pt`, `.xml`), made by the unchanged D0 extractor. Nothing fetched for this
  record.
- **Claim:** Both files import and pass `MotionClip.parse`. Times,
  `sourceRoot`, joints, ball and the raw hand-ball label equal the inspection
  JSON. Every frame has per-foot `{unknown, unknown}` contact and an `unknown`
  ball owner. Checked against the raw `.pt` rows, each clip is the declared
  z-up to y-up map `(x, y, z) -> (x, z, -y)` (determinant +1) applied once,
  and every coordinate matches. All 171 pairwise distances among the 19
  points per frame (root, 17 joints, ball) are kept to floating-point
  rounding, and the raw labels match. Running import and audit again gives
  byte-identical files.
- **Evidence class:** Reproduced local computation on the real private files.
  Engineering measurement, not a basketball claim.
- **Rights:** PhysHOI `NVIDIA License` (`LICENSE.txt`): non-commercial,
  research or evaluation only. SkillMimic `Apache-2.0` at repository level;
  performer and body-model rights unconfirmed. Both clips are `private-eval`
  (DECISIONS V-3). The importer refuses to write a `private-eval` clip inside
  the repository.
- **Commands:**
  `node tools/motion/import-d0.ts ~/dev/bcm-private/d0-assets/pass.json ~/dev/bcm-private/motion/clip-d0-pass.json`
  (same for `shot`), then
  `node tools/motion/audit.ts ~/dev/bcm-private/motion/clip-d0-pass.json ~/dev/bcm-private/d0-assets/pass.pt ~/dev/bcm-private/d0-assets/pass.xml > ~/dev/bcm-private/motion/audit-d0-pass.json`
  (same for `shot`). Determinism: both commands re-run to a scratch folder,
  `cmp` against the saved files. Facing check:
  `node ~/dev/bcm-private/motion/facing-check.ts <clip.json>...`
  (one-off script, kept privately).
- **Hashes (SHA-256):** extractor `extract_motion.py`
  `bbe2d792b88eab1213987ee5bb19bdc9e793072fc15d33da9ab11de910b495fc`; inputs
  `pass.json` `8626638aefe8226f7f62570f36e0442e588d1155a17b106af190296ebf16b159`,
  `shot.json` `c1c725e7929ef5d93de5d4ce09d45b16fcd7819daa1492992416504a45c34b09`;
  outputs `clip-d0-pass.json`
  `588763337617ea55691ed3c33730d669dc0668d71bdc4d83ed09126d745103c0`,
  `clip-d0-shot.json`
  `0c0ff24310bd6fca3ae437353221a2d548f994dd38cf0f7324675709086aea7b`,
  `audit-d0-pass.json`
  `9a3200441d81c85f6b2b10375772f313d65e72007d96f9b7391ac51e9ed4f4e0`,
  `audit-d0-shot.json`
  `a9b42d6f1041ef1d6ac7bbd0a81550ccd77149d2b71905d7e2e1d41e929571a6`,
  `facing-check.ts`
  `0b047fe7d7114816ecc3387451b2cd5c82e273221f74640ffb996ba47e685767`. The
  audit recomputes both `.pt` and rig git blob SHA-1s and refuses files that
  do not match the clip's pinned source.
- **Output:** Each private audit file (hashes above) holds frame count and
  duration, dt spread against the declared fps, the storage member,
  `sourceRoot` to pelvis offset, floor estimate, lowest ankle heights, hip
  heading and span, ball bounds, hand-ball label transitions, and min, max,
  mean and std of the 14 bones `render/figure.ts` draws (the audit test pins
  the list to the renderer source). The values and the facing check are in
  the private findings file. Verdicts:
  - Frame times match the declared fps to floating-point rounding in both
    clips.
  - In pass (PhysHOI) the source root is the pelvis; in shot (SkillMimic) it
    is a separate point close to the pelvis.
  - Both clips stand close to the y = 0 plane.
  - Each clip's raw hand-ball label changes once, from 1 to 0.
  - After that change, the hips face roughly the way the ball travels in both
    clips: no sign of a left/right flip.
- **Limitations:**
  - The tensors store no times. `t` is row index / declared fps, and the fps
    is a per-repository value (F-D0-FPS).
  - The floor estimate is the lowest observed ankle or toe height, not a
    measured contact plane.
  - In pass, the ball's z (source y) never changes, so the ball moves only in
    one vertical plane. The source data has this; the cause is unknown.
  - `pelvis-chest` and `leftShoulder-rightShoulder` are not single rigid links
    in either source rig: their length changes within a clip. The renderer
    draws them as single bones, so they will visibly stretch.
  - PhysHOI limb lengths vary slightly within the clip; SkillMimic limbs are
    constant to float32 precision. The two rigs have different proportions
    (for example thigh and chest-to-head length), so W1/W3 need explicit rig
    geometry (D0-I10).
  - The facing check uses one frame and only asks whether the hips face
    toward the ball's later travel (no sign of a left/right flip). It says
    nothing about technique.
  - Hand-ball labels are source labels, not legal release events.
  - The card asks for "all 16 bones the renderer draws"; `render/figure.ts`
    creates and places 14. The audit follows the renderer.
  - `rootAxisAngle` and `sourceRootVelocity` are dropped because the contract
    has no field for them; `transforms` records the drop.
- **Negative result:** No foot contact, ball owner or event time is inferred.
  No playback is claimed.
- **Disposition:** Both clips stay private (`private-eval`). They are usable
  as private diagnostic inputs for W3 and W6. Proposed contract addition
  (PR body, "Contract request"): an optional per-frame source root rotation.

## F-D0-FPS — Frame-rate provenance

- **Question:** Do upstream files support the frame rates the D0 extractor
  pins (25 fps PhysHOI, 60 fps SkillMimic) and the probe uses (60 fps
  SkillMimic-V2)?
- **Source + commit + path:** PhysHOI@`6095c605e22bd01f78ed356e8b08250edf3c5da6`
  `README.md` (blob `b9ba6600ade39811d77d49d24d99e17dd804ea00`),
  `physhoi/data/cfg/physhoi.yaml` (blob
  `65d51027b5da5e5d3596be0ad24aee684ab0a951`),
  `physhoi/data/cfg/physhoi_60hz.yaml` (blob
  `5ed1c0206feea7de117e6b1e4e59f527f57d9d94`);
  SkillMimic@`75e9646d8618308d6d4783734c39a31b16e7650e`
  `skillmimic/data/cfg/skillmimic.yaml` (blob
  `7106e2415daac571b34e8e6a5298c27f609e9d74`); SkillMimic-V2@
  `8e05ad7d1912d2740c6955fd8b2ce502507ea135` `skillmimic/data/cfg/skillmimic.yaml`
  (blob `42a688c50011291004600f722413e7a6c908ccc4`) and
  `skillmimic/data/cfg/deepmimic.yaml` (blob
  `84e4f8d96d83f380c348e08a6f800d024229fd78`).
- **Accessed:** 2026-11-30.
- **Access type:** GitHub contents API, text files only.
- **Claim:** PhysHOI's README says the BallPlay dataset "frame rate is 25
  FPS", and both PhysHOI configs set `dataFPS: 25` (the 60 Hz config resamples
  with `dataFramesScale: 2.4`). SkillMimic and SkillMimic-V2 configs set
  `dataFPS: 60`; a disabled option is commented "120 -> 60 fps". These match
  the extractor and the probe's fps arguments.
- **Evidence class:** Upstream documentation and configuration (declared, not
  measured).
- **Rights:** Public repository text read for provenance; nothing copied.
- **Commands:**
  `gh api "repos/<repo>/contents/<path>?ref=<commit>" --jq .content | base64 -d`
  and `--jq .sha` for the blob SHA.
- **Hashes:** Git blob SHA-1s above.
- **Output:** The values quoted in the claim.
- **Limitations:** The rate is set per repository config, not per file. The
  PhysHOI README also mentions "60fps data frame rate" for `changeleg`, which
  the config reaches by resampling 25 fps data. D0 warned that PhysHOI clips
  may differ in rate; nothing per file confirms or refutes that.
- **Negative result:** No upstream per-file timestamps or per-file rate exist.
- **Disposition:** Keep `declaredFps` with this provenance; treat it as
  declared, not measured.

## F-D0-I03-CATALOG — Pinned motion inventory

- **Question:** What motion files exist at the three pinned commits?
- **Source + commit + path:** PhysHOI@`6095c605e22bd01f78ed356e8b08250edf3c5da6`
  `physhoi/data/motions` (tree `3dda31cfa933a7a46cb90b46c4aaa24db440b577`);
  SkillMimic@`75e9646d8618308d6d4783734c39a31b16e7650e`
  `skillmimic/data/motions` (tree `bb2ec62a9c2b8ea46f143047345dd1afa760f41d`);
  SkillMimic-V2@`8e05ad7d1912d2740c6955fd8b2ce502507ea135`
  `skillmimic/data/motions` (tree `50fae6e47961eb52411792f04c149d11b5dcd847`).
- **Accessed:** 2026-11-30 (listed by the first session, re-listed by the
  second).
- **Access type:** GitHub Git Trees API metadata. No file downloads for the
  catalog.
- **Claim:** [`d0-i03-catalog.json`](./d0-i03-catalog.json) records every file
  under each motions tree with path, git blob SHA-1 and size: PhysHOI 8 `.pt`
  (8 distinct blobs); SkillMimic 101 `.pt` (99 distinct); SkillMimic-V2 41
  `.pt` (36 distinct) plus 4 ParaHome `.py` helper scripts. That is 150 `.pt`
  paths and 128 distinct blobs, matching D0-I03 (101, 41, 8). 17 blobs sit
  under more than one path: 15 shared between SkillMimic and V2 (some also
  repeated inside V2), and 2 inside SkillMimic under different names
  (`rturn2lhand/040_018pickle_rturnover_30.pt` = `turn/042_018pickle_rturnover_30.pt`;
  `turnhook/023pickle_layup_7.pt` = `turnlayup/034_023pickle_layup_007_019.pt`).
  Every `.pt` is under 1 MB (largest 595,179 bytes). The re-listing reproduced
  every path, blob SHA and size.
- **Evidence class:** Upstream repository metadata.
- **Rights:** Metadata only, no asset copied. At the pinned commits, PhysHOI
  `LICENSE.txt` (blob `bf98be6e99c6645e9e97194106f430132ee656ef`) is the NVIDIA
  License ("non-commercially" means research or evaluation); SkillMimic and
  SkillMimic-V2 `LICENSE` (same blob `ff982d3eca86adb307f06bc21175477d5e7411c6`)
  is `Apache-2.0` per the GitHub license API. Performer and body-model rights
  are unconfirmed. Any asset use stays `private-eval`.
- **Commands:** `gh api repos/<repo>/git/commits/<commit> --jq .tree.sha`, then
  `gh api repos/<repo>/git/trees/<sha>` once per path segment to reach the
  motions tree, then `gh api "repos/<repo>/git/trees/<motions-tree>?recursive=1"`
  (`truncated: false` for all three). Each repository's final command is in
  the catalog JSON.
- **Hashes:** Tree SHAs above; blob SHA-1 per file in the catalog JSON.
- **Output:** `research/vnext/motion/d0-i03-catalog.json`.
- **Limitations:** Directory and file names are upstream names, not verified
  technique labels: identical bytes appear under `turn/` and `rturn2lhand/`.
  SkillMimic's README lists "Release the complete raw BallPlay-M dataset" as
  not done, so this is the released subset only.
- **Negative result:** No name is treated as proof of a held ball, jab,
  rocker or pivot.
- **Disposition:** Catalog committed as metadata. Used to choose the screening
  candidates below.

## F-D0-HELD-SCREEN — Held-ball stationary screen (six candidates)

- **Question:** Does any candidate contain a stationary phase with the ball
  plausibly held (stance, jab, fake, pivot, hold before a shot or dribble)?
- **Source + commit + path:** PhysHOI `pass.pt` (above, already private) and
  five fetched files. SkillMimic@`75e9646d8618308d6d4783734c39a31b16e7650e`:
  `skillmimic/data/motions/BallPlay-M/catch/003_008pickle_catch_017.pt` (blob
  `6ebf3244d2cdd41ac118724286c55aa908ffa455`, 237,995 bytes),
  `.../turn/042_018pickle_rturnover_30.pt` (blob
  `be5d5cad614d9e00dbd4bc7e80d840cd49be176d`, 184,043 bytes),
  `.../shot_style2/006_014pickle_shot_003.pt` (blob
  `4aeb7bf7e2de28fd4721e60eedb4f3ded262f90d`, 131,499 bytes),
  `.../shot_style3/007_014pickle_shot_005.pt` (blob
  `d86a3d5095a3478e1bac36830a09bae4affe8838`, 135,531 bytes).
  SkillMimic-V2@`8e05ad7d1912d2740c6955fd8b2ce502507ea135`:
  `skillmimic/data/motions/BallPlay/shot/009_006pickle_dribble2shot.pt` (blob
  `b008051270b04825beff309376a19b7fe8564f17`, 271,768 bytes). The SkillMimic
  rig (blob `3375ca52afd39cf910c9e3b271861c8ddfbbbc1b`) decodes all
  SkillMimic and V2 files. The shot clip from F-D0-IMPORT was probed too, for
  comparison.
- **Accessed:** 2026-11-30.
- **Access type:** Each file fetched from
  `raw.githubusercontent.com/<repo>/<commit>/<path>` after the catalog showed
  it under 1 MB; 960,836 bytes in total. The git blob SHA-1 of the fetched
  bytes equals the catalog entry for every file. Only the ZIP central
  directory and the stored `*/data/0` tensor member are read; `data.pkl` is
  never read and nothing is unpickled. Files and probe outputs are in
  `~/dev/bcm-private/motion/candidates/` and `.../probe/`.
- **Claim:** Candidates were picked by upstream directory name only, as a hint
  where a hold might occur: the end of a catch (`catch_017` is the largest
  catch file in the catalog), the set before a shot (`shot_style2`,
  `shot_style3`), a turn, and the gather before a shot after a dribble. In
  every file the `data/0` member holds a whole number of rows of the layout
  width in `tools/motion/raw.ts`, with no all-zero rows. A window is
  screen-positive when the root and both ankles move at most 0.3 m/s in XZ
  between every pair of frames for at least 0.3 s. Only two files have such a
  window while the raw hand-ball label is 1:
  - `catch_017`, in a window that runs to the last frame: the root, both
    ankles and the hip heading stay nearly still, and the ball keeps a steady
    height and distance from the nearest wrist. A generic held stance.
  - PhysHOI `pass`, in a shorter window: the ball moves relative to the
    hands. Weaker.

  `shot_style2` and `shot_style3` (and the D0 shot) are screen-positive only
  after the label turns 0, with the ball far from both wrists. `turn` and
  `dribble2shot` have no screen-positive window in any label run. Window
  times and measurements are in the private findings file.
- **Evidence class:** Direct measurement of decoded source rows, with
  engineering thresholds (not basketball rules).
- **Rights:** SkillMimic and SkillMimic-V2 `Apache-2.0` at repository level,
  performer and body-model rights unconfirmed; PhysHOI NVIDIA License. All
  fetched files and outputs stay `private-eval`.
- **Commands:** `gh api` tree lookups as in F-D0-I03-CATALOG;
  `curl -o <private path> https://raw.githubusercontent.com/<repo>/<commit>/<path>`
  after the size check;
  `node tools/motion/probe.ts <file.pt> <rig.xml> <wyhuai/PhysHOI|wyhuai/SkillMimic> <fps> > <probe.json>`
  with fps 25 for PhysHOI and 60 for SkillMimic and V2 (F-D0-FPS); V2 files
  use the SkillMimic layout and rig.
- **Hashes:** Git blob SHA-1s above, recomputed from the fetched bytes by
  `probe.ts`.
- **Output:** `probe/ph-pass.json`, `probe/sm-catch_017.json`,
  `probe/sm-turn.json`, `probe/sm-shot_style1.json`,
  `probe/sm-shot_style2.json`, `probe/sm-shot_style3.json`,
  `probe/v2-dribble2shot.json` under `~/dev/bcm-private/motion/`.
- **Limitations:** Thresholds, wrist distance and the source label are
  proxies; none proves possession. The `catch_017` window is cut off by the
  end of the clip. A small left-ankle movement in it is not classified
  (weight shift or foot adjustment). No visual review was done. Using the
  SkillMimic layout for V2 is checked only by the exact row fit and plausible
  geometry.
- **Negative result:** No jab, rocker, pivot, fake or defender motion found.
  `turn` and `dribble2shot` show continuous travel.
- **Disposition:** The final `catch_017` window is the one usable held-ball
  stationary phase: a private, generic held-stance input for pipeline and W3
  diagnostics, not a technique reference. Keep it `private-eval`; a human
  should look at it before any further claim.

## F-MISSING-REFS — Jab, rocker and paired-defender references

- **Question:** Does an open dataset, or a paper with released data, contain
  real jab, rocker or paired-defender motion we could use?
- **Source + commit + path:** Per row below.
- **Accessed:** 2026-11-30.
- **Access type:** Official pages, abstracts, READMEs and GitHub metadata.
  Dataset files were not downloaded, except one 711 KB FineSports annotation
  file, read to search it for move labels. Paper PDFs over 1 MB were not
  fetched in the second session.
- **Claim:**

  | Source | URL | License and access | Data that exists | Jab, rocker or paired defender |
  | ------ | --- | ------------------ | ---------------- | ------------------------------ |
  | CMU Graphics Lab Motion Capture Database | `http://mocap.cs.cmu.edu/search.php?maincat=4&subcat=1` | Home page: "free for all uses"; "free for use in research projects. You may include this data in commercially-sold products, but you may not resell this data directly, even in converted form." FAQ: "may be copied, modified, or redistributed without permission." Public download, no sign-in. HTTPS fails certificate verification here (curl error 60); plain HTTP works. | Optical mocap. Basketball: subject 6, trials 2–15: forward, backward and sideways dribble, 90-degree turns, crossover, low free-style dribble, crossover then shoot, dribble then shoot. | None listed; solo subject only. |
  | AMASS | `https://amass.is.tue.mpg.de/license.html` | "License for non-commercial scientific research purposes"; sign-in to download. | SMPL bodies fitted (MoSh++) to several optical mocap datasets. | Not checked: the dataset list is behind sign-in. |
  | Ego-Exo4D | `https://ego-exo4d-data.org/`, `https://docs.ego-exo4d-data.org/annotations/ego_pose/` | Ego-Exo4D licenses must be signed ("this will take 2 days to be approved"); access has moved to Lab22. | Real multi-view video of skilled activity, with a Basketball scenario (78.01 h listed). EgoPose gives global 3D body keypoints at annotated timestamps. Sample task in the docs: "Basketball Drills - Reverse Layup". | Not established. The docs show drills; no jab, rocker or defender text found. |
  | BASKET-Multiview | `https://humansensinglab.github.io/basket-multiview/data.html` | Request form with an institutional email; license PDF (77,830 bytes) not read here; D0-I05 recorded it as noncommercial. | Synthetic Unreal Engine 5 renders: 7 full plays, 2 scenarios, 89 cameras, 9K+ frames at 30 fps; "Animations: Full motion capture data"; SMPL meshes "Upcoming". Per-player masks, so several players. | Not stated. Synthetic, so not human biomechanics evidence. |
  | FineSports (CVPR 2024) | `https://github.com/PKU-ICST-MIPL/FineSports_CVPR2024` at `f2844c2a00b7d4bf07ef654d58530998b2f48a8d` | No repository license (GitHub license API: null). Data only after a signed Release Agreement emailed to the authors. Source footage is NBA game video. | Abstract: 10,000 NBA game videos, 52 fine-grained action types, 16,000 action instances, 123,000 spatial-temporal boxes. 2D video annotation, no 3D motion. | Taxonomy is in the paper PDF (3,068,770 bytes, not fetched in the second session). The first session's notes name generic `Dribble Move` and `Defense Commits` classes and no jab or rocker class; unverified here. `prompts_with_color.json` holds 10,000 jersey-description prompts and contains none of "jab", "rocker", "fake", "pivot", "defen". |
  | Egocentric one-on-one basketball (Bertasius et al., CVPR 2018) | `https://openaccess.thecvf.com/content_cvpr_2018/html/Bertasius_Egocentric_Basketball_Motion_CVPR_2018_paper.html` | No dataset terms found. | Abstract: first-person one-on-one game sequences as 12D camera configurations (3D location and 3D head orientation). No body joints. The first session read "988 sequences from nine college players" in the PDF (1,181,658 bytes); unverified here. | One-on-one context but no body pose; no move labels stated. |
  | UCI Basketball dataset (id 587) | `https://archive.ics.uci.edu/dataset/587/basketball+dataset` | CC BY 4.0, public. | 4 users, 5 activities (pass, hold the ball, shoot, pick up, dribble); accelerometer and gyroscope; 7 integer features, 10,000 instances. | "Hold the ball" exists, but as inertial sensor values only: no joints, no defender. |
  | SportVU tracking mirrors | `https://github.com/linouk23/NBA-Player-Movements`, `https://github.com/sealneaward/nba-movement-data` | Repo licenses: none, and MIT. A mirror's license does not clear NBA tracking-data rights, and the common card excludes NBA.com and stats sources. Metadata only, about 3.7 GB each. | Described as SportVU movement tracking logs. | Not fetched. Paired players are present in such logs, but as positions; body joints are not expected (background knowledge, unverified here). Rejected on rights. |

- **Evidence class:** Source descriptions, license text and metadata. No
  motion content of these sources was measured.
- **Rights:** As in the table. None is cleared for use in this repository.
- **Commands:** `curl -sS -m 30 -o <scratch file> <URL>` for each page (`-I`
  first for PDFs and data files to read the size); `gh api repos/<repo>` and
  `gh api repos/<repo>/readme` for GitHub metadata; FineSports
  `curl -o <scratch file> https://raw.githubusercontent.com/PKU-ICST-MIPL/FineSports_CVPR2024/f2844c2a00b7d4bf07ef654d58530998b2f48a8d/prompts_with_color.json`,
  then a case-insensitive count of each search word.
- **Hashes (SHA-256 of the fetched pages):** CMU home
  `4ac0024566573a10c87b668c826c2c44014b032ae57cbc5fbef2794b80c21cbc`, search
  `9e5fb36cf963842d9ffa90f39b71c12d5c93ad4c9c5a9f73a0ff8376af024246`, FAQ
  `518f04f07d7b0e0e8b605089f1033320d3ad5aa092f9d164f2c76c484a3f4f4e`; AMASS
  license `c34c503052154a71e1b196540c5551e92523100ebd9ef172403f61d3a391be26`;
  Ego-Exo4D home
  `ad5fd8215a9edcbace5f9b38269a24d273b724a0ab67a416e1f6ca0d64179ff2`, EgoPose
  docs `584916149fcf0d6ff89c25367b081d24b454ef81ae4a7f17820d611e8d79b7bc`,
  proficiency docs
  `ffca746eb3e9b2967418fde2611ac8f8169b1c1e3bf78654f7cc8375bd5d5aa0`;
  BASKET-Multiview
  `326cfd3323c91617220bdf2da0a0a84dd174108dfd9f83e1b240436b4886118c`;
  FineSports README
  `792197f6b536a294e4e1e7c55aea6737468e1fde44c46f7824ab4cf6c062d645`,
  abstract `94c56b4083cc1eed16aebca2be6119800640760e9ab2d31d12ce2b258876f497`,
  `prompts_with_color.json`
  `c0948eb07cc8cd21a160db3d76df3a3b00308fff950da03656042033e342ce59`;
  Egocentric abstract
  `4f75d16156ab2d249429e1b0011df6f420a6990582a1358503770cabc94797ec`; UCI
  `334878c6230daa2754c82e3197d18a7fd8d08464e2a6d1f59b92694a07824395`.
- **Output:** The table above.
- **Limitations:** Pages and taxonomies cannot show whether unlabeled footage
  happens to contain a jab or rocker. Gated sources (Ego-Exo4D, AMASS,
  BASKET-Multiview, FineSports) were not applied for. The first session did
  not record how it read the two paper PDFs; its numbers from them are marked
  unverified.
- **Negative result:** No cleared, directly usable jab, rocker or
  paired-defender 3D human motion source found.
- **Disposition:** CMU is the only open, no-sign-in 3D source, and it covers
  solo dribble and shoot only. Ego-Exo4D is the strongest gated real
  basketball 3D source to request if Yao approves a license sign-off; its
  jab and rocker content is unknown. Consented recording with manual
  annotation stays the practical route for jab, rocker and paired defender
  (D0-I05).
