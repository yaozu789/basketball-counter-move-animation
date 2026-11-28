# On-ball defense: research notes for branch A

Step R, first pass, 2026-11-27. Every claim id here lives in `research/claims.yaml` with its sources, source kinds and what was actually read. Summaries are in our own words.

## What was read, and what wasn't

Read (article text fetched and read): US Sports Camps on-ball tips, Basketball For Coaches "47 defense tips", Point Guard College on-ball defense (TJ Rosene, 2025), Coach's Clipboard "Defending without fouling", MOJO "Common defensive fouls" (2023), NABC / T.J. Otzelberger "Seven rules on defending the dribble drive" (2018), the 2026-27 Official NBA Playing Rules (PDF), NBA "Comments on the Rules", NBA Rule Authority on restricted area and verticality (2014). Jrue profiles: The Ringer (2020), ESPN / Baxter Holmes (2025, same story as the abc7ny link), SI (2018), a Medium Lights film breakdown (2021).

Not read, and why:

| Source | Why | Effect |
| --- | --- | --- |
| NFHS "how it's coached and how it's called: guarding" | HTTP 403 to agents | `rc-force-weak-hand` still has 3 read sources |
| Breakthrough Basketball (on-ball, force weak hand, hands guide, tip-from-behind, 11 drills PDF) | HTTP 403 to agents | `rc-turn-and-run` relies on one Coach's Clipboard drill |
| summyt.app Jrue summary | HTTP 410 Gone. It was an AI summary anyway | Jrue same-side steal and hip check have no countable source |
| Original Jrue breakdown `youtube.com/watch?v=HgQMs_hbgOk` | Agents can't read YouTube | Logged not read. Captions optional (Yao, 2026-11-27) |
| Coconote notes/transcript of a Jrue defense video | Sign-up wall | Not used |
| Oliver Xu: LinkedIn (HTTP 999), SCMP (403), nocapphysio (connection reset), Instagram, TikTok | Blocked | All Oliver Xu claims stay proposed |
| Oliver Xu YouTube: `xfQu5Yj5VjI`, `gPVKHsBTBY0`, `80i1KSHfBTE` | Agents can't read YouTube | Logged not read. Captions optional |
| FiveThirtyEight Jrue piece | URL now redirects to an unrelated page | Dropped |
| Lockdown Defense "Walling up", BBall Playbook legal positioning and elite on-ball | Paywalled after the intro | Not used |

## Findings by topic

**Forcing the weak hand.** Three coaching sources agree: overguard his strong side, and he is left with the weak hand or a retreat dribble (`rc-force-weak-hand`). This matches the brief's opener. **Which foot to drop is contested** (`rc-force-weak-foot-cue`). US Sports Camps says drop the strong-side foot back; Basketball For Coaches says put the lead foot forward on that side. The brief's "drop the foot on that side" follows the first.

**Guarding the triple threat.** A hand high above the ball to take away the shot, feet on the floor (`rc-triple-threat-hands`). The other hand low below the ball has one source (`rc-low-hand-on-ball`). Keep a reaction gap that lets you read his first move (`rc-reaction-gap`); "about an arm's length" comes from one source (`rc-arms-length`). Stay low and wide the whole possession (`rc-stay-low`).

**First dribble.** Coaching sources agree on stopping the ball early: pressure it with your hips in front of his (`rc-win-first-dribble`). "Win his first two dribbles" is PGC's rule alone (`rc-first-two-dribbles`). The Jrue-specific version (attached to the hip, steering the drive with his body, strength to play bigger) appears only in profile pieces so far (`rc-jrue-first-dribble`, proposed until the breakdown video's captions are read).

**Swipes and reaching.** Coaches agree: don't reach, defend with feet and body (`rc-no-reach`). Go for the ball only when it's exposed, and swipe up with the palm up, not down (`rc-swipe-exposed-ball`). For Jrue's steal (`rc-jrue-same-side-steal`), the one countable source is an NBC Sports Boston story (2024). Coach Joe Mazzulla calls it a trademark steal "with his inside hand", and Holiday says he read where the driver was going and reacted. The brief's exact sequence (chest to chest first, then the swipe at the gather on the dribble side) came only from the dead summary, so that part stays proposed. ESPN quotes coach Charles Lee describing a different Holiday move, an off-hand swipe while holding the driver's arm. The arm hold is illegal, so it is not a model for the swipe.

**Fakes and contests.** Stay down on shot fakes (`rc-no-bite-on-fakes`). Contest straight up with a high hand (`rc-contest-vertical`).

**Beaten.** Two coaching sources agree (`rc-turn-and-run`). Coach's Clipboard's "run with" drill: sprint to the hoop even when beaten, and run with the ball instead of reaching. John Kimble's Pride Drill: admit you're beaten, pivot and open up, take a pursuit angle, and sprint to a spot ahead of him. The angle detail is Kimble's alone.

**Taking contact legally.** Beat him to the spot and set your feet and body before contact; if he runs into your chest, it's his foul (`rc-take-contact-legally`: NBA Video Rulebook, PGC, Kimble). This is the legal version of "chest to chest" and of the hip check (rules item 3). **Dead dribble:** when he picks it up, step into his space and trace the ball (`rc-dead-dribble-pressure`). Jrue's chase-down recovery comes from a fan film breakdown only (`rc-jrue-chase-down`).

**Speed and cushion (Y17).** Lee Rose (*Winning Basketball Fundamentals*) says to give ground and stay in front of a quicker ball handler rather than gamble and reach (`rc-cushion-vs-quicker`). That backs the cushion half of the brief's "anticipate" mode. It argues against the studied swipes in that same mode, which is a content tension, not a Y17 change.

**Oliver Xu.** Nothing about Oliver Xu could be read. His LinkedIn, SCMP, trainer page and social posts block agents, and searches only return stat pages (Hong Kong national-team guard, briefly at Rice). `rc-oliver-studied-risk` and `rc-oliver-mirror` stay proposed, with the videos logged as not read. The brief's Y17 "slower defender plays the odds" idea still has the coaching sources above behind it; it just isn't attributed to Oliver yet.

## NBA rules that change branch A

All from the 2026-27 Official NBA Playing Rules, read directly.

1. **Legal guarding position** (`rc-legal-guarding-position`). A defender may set position in the dribbler's path at any speed and distance. If the dribbler runs into him it's an offensive foul. He may keep moving after he sets it, but not toward the dribbler, and never into the path after the upward shooting motion starts. This is the legal core of "win the first dribble chest to chest".
2. **The restricted area is for secondary defenders only** (`rc-nba-restricted-area-secondary-only`). The 4 ft no-charge arc applies to a help defender. In a 1v1 the primary on-ball defender can draw a charge inside it too. **The brief's row 3 ("a charge if he's set outside the restricted area") is wrong for a 1v1 under NBA rules.** The condition should be "he got there first, set, not moving toward the driver".
3. **Defender-started contact on the ball handler is illegal** (`rc-nba-defender-contact-illegal`, Rule 12B I(b)). On a perimeter face-up, any hand, forearm or body check started by the defender is a foul. Forearm contact is allowed only in post and lower-defensive-box situations. That puts **the hip check (`rc-jrue-hip-check`) in conflict with the rules** when the defender starts it. Taking the driver's contact on your chest or hip after you've beaten him to the spot is legal.
4. **Verticality** (`rc-contest-vertical`). Jumping straight up with arms up is legal. Jumping forward or sideways, leaning in, or turning sideways is a blocking foul.

## Branch A map: defender rows

| Row | Move | Claims | Status |
| --- | --- | --- | --- |
| 1 | Crowd, overguard strong side, lead hand up | rc-force-weak-hand, rc-triple-threat-hands, rc-reaction-gap; rc-force-weak-foot-cue, rc-low-hand-on-ball, rc-arms-length | overguard, high hand and gap sourced; foot cue conflicting; low hand and arm's length single source. Note: "crowd" is closer than arm's length |
| 3 | Win the first dribble chest to chest, beat him to the spot | rc-win-first-dribble, rc-legal-guarding-position, rc-take-contact-legally; rc-first-two-dribbles, rc-jrue-first-dribble | stop-the-ball sourced; two-dribble rule single source; Jrue version proposed |
| 3 | Charge outcome | rc-legal-guarding-position, rc-nba-restricted-area-secondary-only | sourced (rulebook, single source). Condition needs fixing, see rules item 2 |
| 3 | Same-side swipe at the gather | rc-swipe-exposed-ball, rc-jrue-same-side-steal; rc-oliver-studied-risk | swipe-when-exposed sourced; Jrue inside-hand steal single source; gather sequence and Oliver part proposed |
| 3 | Hip check | rc-jrue-hip-check, rc-nba-defender-contact-illegal | proposed, conflicting with the rules. Question for Yao |
| 3 | Reach (failure move) | rc-no-reach | sourced (3 read) |
| 5a | Stay square on the spin, contest the pull-up high, no reaching | rc-contest-vertical, rc-no-reach, rc-stay-low | sourced |
| 4b | Turn and sprint rim-side, stop sliding | rc-turn-and-run | sourced (2 read); pursuit angle from one source |
| 6b | Chase-down contest or go vertical at the rim | rc-contest-vertical; rc-jrue-chase-down | verticality sourced; chase-down proposed |

## Principles (Y23) seeded so far

| Principle | Claims | Status |
| --- | --- | --- |
| Hands down, man down | rc-triple-threat-hands, rc-contest-vertical | sourced |
| Don't reach | rc-no-reach, rc-swipe-exposed-ball | sourced |
| Stay low | rc-stay-low | sourced |
| Don't bite on fakes (stay down) | rc-no-bite-on-fakes | sourced |
| Stay between your man and the basket | rc-stay-between-man-basket | single source, flagged |
| See the ball / chin the ball / no false steps | none read | proposed; "no false steps" wasn't found as a phrase in any source |

## Codex spot-check (2026-11-27)

Codex opened the sources for 12 claims: 6 confirmed, 6 overstated or wrong. All 6 are fixed above by narrowing the claim or splitting off the single-source detail: force-weak foot cue, low hand, arm's length, two-dribble rule, spin trigger, turn-and-run angle. No copied passages were found.

**Codex's verdict: the defender side is thinner than the attacker side**, around row 3 (Jrue gather swipe and hip check), row 4b (one source) and row 6b (chase-down proposed). That's against Y14 (defense-first). **Top-up (2026-11-27):** row 4b is now sourced by 2 read sources, and row 3 gains `rc-take-contact-legally` (3 read sources). Still open: Jrue's gather swipe (no readable source covers stripping at the gather) and row 6b's chase-down (fan film breakdown only); both stay draft.

## Questions for Yao

1. **Hip check vs NBA Rule 12B I(b).** Model it as "beat him to the spot and take his contact" (legal), or keep a defender-started hip check as a foul-risk move with `defensive_foul` as a likely outcome?
2. **Charge condition.** Change row 3 from "set outside the restricted area" to "set before he arrives, not moving toward him"? In a 1v1 the restricted area doesn't apply to the on-ball defender.
3. **Anticipate mode content (Y17 unchanged).** Lee Rose says to cushion a quicker player and not gamble, but the brief's anticipate mode also has studied swipes. Keep both, with the swipe's foul and beaten outcomes tiered higher when he's quicker? Or drop the swipe from anticipate mode?
4. **Force-weak foot cue.** Drop the strong-side foot back (US Sports Camps, and the brief), or lead foot forward on that side (Basketball For Coaches)? Your call as the defender.
5. **Oliver Xu.** Nothing attributed to him could be read, so his claims ship as draft. If you know a readable post or interview, send it. Otherwise they stay draft.
