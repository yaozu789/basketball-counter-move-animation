# Sag defense: research notes for branch B (both sides)

Research pass for branches B and C, 2026-11-28. Claim ids live in `research/claims.yaml`. Summaries are in our own words. Branch C's notes are in `research/balanced-defense.md`; both notes share one source list, below.

## What was read, and what wasn't (B and C)

Read (page body fetched and read):

- **Closeouts:** Coach's Clipboard closeout drills, its newsletter #162 (the same closeout text) and Lee Taft's "Are we teaching closeouts the best way". Also Sportplan "Closeout defence" (2026), Better Basketball "Closing out with urgency" and Coaching Toolbox closeout drills (Mike Neighbors).
- **Walling up:** Dick Bennett's walling-up notes (X's and O's blog, 2010), PGC "4D post defense" (TJ Rosene, 2025), Coaching Toolbox walling-up and Michigan walled-layup drills, and the Coaches Insider Holtmann tunnel-drive description (the video wasn't read).
- **Stance and sagging:** Hooptactics on-ball defense, Basketball For Coaches "47 defense tips" (re-read for tips 4, 26, 38 and 44), Lee Rose on-ball defense (Coaches Insider, both pages), a University of Victoria stance page, and two ACTIVE.com defense articles (near-duplicates).
- **Offense:** Pete Newell's "Six perimeter moves" (Human Kinetics), Brian McCormick's decision-making shooting drills, Dr. Dish "3 keys to blowing past your defender" (2018), Better Basketball "Attacking a sagging defense" and "Conquering contact" (Randy Brown), and Coaching Toolbox "Moves on the move" and "Finishing through contact". Also Coach's Clipboard dribbling and newsletter #158 (floater), the Basketball For Coaches floater guide, the theScore floater feature (players and coaches quoted), ACTIVE.com "Driving past an opponent", Coach Princeton "15 moves" and Wootten "Stationary moves" (both re-read).
- **Chinese:** 李桦春, 《影响篮球攻击防守质量的因素》, 体育学刊 9(3), 2002 (PDF, read in full); the Sina blog 再谈篮球比赛中的突破技术 (李晓波, 2011, re-read); a 新浪体育 jump-step piece (2018). Two ctyeh.com articles (sliding, finishing) were read but marked `counts: false`: they're anonymous, on a cycling-gear site, with unsourced numbers.
- **Rules:** the 2026-27 Official NBA Playing Rules, re-read for the dribbler's contact rules.

Not read, and why:

| Source | Why | Effect |
| --- | --- | --- |
| Breakthrough Basketball (keys to closeouts, closeout technique, stance, on-ball, trapping vs walling, downhill drivers, force weak hand) | HTTP 403 to agents | Logged on the claims they'd support; none needed |
| Dick's Sporting Goods (defensive strategies, stance), MasterClass, NFHS guarding, UGA open textbook, Rockstar Academy, Daily Orange, The News Lens | HTTP 403 | `rc-learn-strong-hand` stays single source |
| Human Kinetics "Executing the close-out technique", "Front foot to free foot", "Fakes create a scoring opportunity" | Redirect without the article body, or the Canada site has closed | Lee Rose's closeout advice was read on Coaches Insider instead |
| HoopStudent closeout, 163.com article | HTTP 404 | None |
| Hooper University closeout breakdown | Body not served | None |
| Lockdown Defense "Walling up" | Paywalled after the intro (as in step R) | None; 5 other wall-up sources were read |
| Changhua school PDFs on 壓迫式 / 沉退式 man defense | Login wall | Logged on `rc-sag-by-threat` |
| FIBA WABC Chinese manual pages (`wabc.fiba.com/zh`, `wabc-chn.fiba.com`) | DNS failure to agents | The Chinese mini-basketball manual (PDF) was read, but it has no 1v1 defense content, so it isn't cited |
| Bilibili 伍大侠篮球 (probing / unpredictable moves) | Agents can't read Bilibili video | Logged not read on `rc-hesitation` |
| Douyin | Searches returned no relevant, titled videos to log | None |

**Chinese coverage is thin on both sides.** The one strong Chinese defense source is 李桦春 (2002). It backs choosing between defending the shot first and defending the drive first, by the attacker's traits; the balanced stance; 放边堵中; and short hand actions with recovery. No Chinese closeout or walling-up text was readable.

## Findings by topic, defense first

**The sag.** Set the gap by his shooting: an extra step off a poor shooter to take the drive away, and a closer gap on a good one (`rc-sag-by-threat`, 4 read sources including 李桦春). Once you're off him, the drive is your job: wall off the middle and give up the outside shot rather than the drive or a foul (`rc-sag-protect-paint`). The brief also gates the sag on the attacker's **quickness edge**. That half rests on cushioning a quicker player (`rc-cushion-vs-quicker`), which is now 2 read sources (Lee Rose, plus Hooptactics added in this pass). "Still shade his strong hand" while sagging combines this with `rc-force-weak-hand`; no source says both at once.

**Closeouts.**
- **Controlled is the default** across seven read sources (`rc-closeout-controlled`): sprint most of the way, then short choppy steps, hips low, a hand high, so you can contest and still stop the first dribble. Which hand goes high varies by source.
- **Flying out, or jumping on the shot fake, gets you driven past** (`rc-closeout-fly-by`, 4 sources). That backs the blow-by outcome on a hard closeout.
- **Fit the closeout to the shooter** (`rc-closeout-depth`): long with a high hand against a shooter who can't drive; short (stop a step or two shy and sit on the drive) against a shaky shooter who drives; under control against one who does both. The brief's "stay home vs a weak shooter" is the short closeout.
- Two gaps for the author:
  - The sources' long closeout gives up the drive because **help is behind**. A 1v1 has no help, so its beaten tier should be higher than the coaching sources imply.
  - **No source ties a hard closeout to the defender's quickness edge.** That trigger (brief B row 3) is our model.

**Walling up** (`rc-wall-up`, 5 read sources). Chest in front, both hands straight up, stay vertical, take the contact; no swipe, reach or jump. The sources teach it mainly for paint and help defense. In a 1v1 it's the on-ball defender meeting the driver there. The rules make it legal: `rc-legal-guarding-position`, `rc-contest-vertical`, and the dribbler-contact rule below.

**Recovery (row 5).** Beaten on the closeout: the same turn-and-run as branch A (`rc-turn-and-run`). Against the floater, stay back and contest late; stepping up early gives up the layup behind you (`rc-contest-floater-late`: bigs Jarrett Allen and Ivica Zubac in theScore, plus "don't leave the floor until the shooter does").

## Findings, offense

**Shoot vs the sag.** Pull up when he gives space (`rc-pullup-vs-space`, 3 sources from step R), and the jab-and-shoot when he backs off (`rc-jab-series`).

**Go downhill to make him commit** (`rc-drive-vs-sag`, 3 read sources). Drive straight at a defender who gives room, at speed, so he has to commit; then change direction late or attack the foot he leaves (Newell, Dr. Dish, ACTIVE.com).

**Attacking the closeout:**
- Drive past one that comes in too fast to stop, attacking his high foot (`rc-attack-closeout-drive`).
- One-dribble pull-up when the closeout is quick enough to bother the shot (`rc-attack-closeout-pullup`, McCormick and Dr. Dish). **Gap:** the sources pair the pull-up with a *fast* closeout, while the brief pairs it with a *controlled* one. Our reading is that a controlled closeout stops short and leaves room for one dribble. It stays proposed.

**Vs the wall:**
- Floater: stop short under control and go straight up, rather than driving into a set defender (`rc-floater-stop-short`, 3 read sources). Against a longer defender, `rc-floater-vs-length` is now 2 read sources (Coach's Clipboard #158 added).
- Bump: coaching says expect contact and play through it (`rc-finish-through-contact`). **But under NBA Rule 12B II and Comments II.C, a driver who causes contact with a defender in legal guarding position commits an offensive foul, and a driver whose path is blocked is expected to change direction, stop, pass or shoot.** No read source shows a legal way to bump a set defender, so the brief's "bump if you're stronger" stays proposed. That's a question for Yao (below).

## NBA rules that change branch B

1. **Dribbler contact** (`rc-nba-dribbler-contact`, Rule 12B Section II and Comments II.A.4 and II.C). The dribbler must avoid a defender with legal position by changing direction or ending his dribble; if he causes the contact, it's an offensive foul. Rule 12B II(d) (head and shoulders ahead puts the responsibility on the defender) only says who is responsible for illegal contact. It doesn't make contact the driver starts legal.
2. **Verticality** (`rc-contest-vertical`, from step R). The wall's arms-up, straight-up contest is legal, and leaning in is a foul. This applies to the wall and to the floater contest.

## Branch B map

| Row | Side | Move | Claims | Status |
| --- | --- | --- | --- | --- |
| 1 | D | Sag: a step or more off, wall the paint, still shade his strong hand | rc-sag-by-threat, rc-sag-protect-paint, rc-cushion-vs-quicker, rc-force-weak-hand | sourced. Shooting trigger sourced; quickness trigger sourced via cushion (2 sources); "sag and shade at once" is our combination |
| 2 | O | Shoot (shooting reliable) | rc-pullup-vs-space, rc-jab-series | sourced |
| 2 | O | Go downhill to make him commit | rc-drive-vs-sag | sourced |
| 3 | D | Closeout, controlled (default) | rc-closeout-controlled, rc-closeout-fly-by | sourced |
| 3 | D | Closeout, hard (quickness edge only) | rc-closeout-depth, rc-closeout-fly-by | technique and its risk sourced; the quickness-edge trigger proposed |
| 3 | D | Stay home vs a weak shooter | rc-closeout-depth, rc-sag-by-threat | sourced as the short closeout; a full no-closeout stay-home is proposed |
| 3 | D | Wall up: chest in front, vertical, no reaching | rc-wall-up, rc-contest-vertical, rc-legal-guarding-position, rc-nba-dribbler-contact | sourced (rule claim single source) |
| 4 | O | Drive by a hard closeout | rc-attack-closeout-drive, rc-closeout-fly-by, rc-nba-dribbler-contact | sourced |
| 4 | O | One-dribble pull-up vs a controlled closeout | rc-attack-closeout-pullup | move sourced; "vs controlled" trigger proposed |
| 4 | O | Floater vs the wall (if he's longer) | rc-floater-stop-short, rc-floater-vs-length | sourced |
| 4 | O | Bump vs the wall (if you're stronger) | rc-finish-through-contact, rc-nba-dribbler-contact | finishing through contact sourced; a bump into a set defender is an offensive foul under Rule 12B II, so the move is proposed (question 1) |
| 5 | D | Beaten on the closeout: turn and run rim-side | rc-turn-and-run | sourced (branch A claim) |
| 5 | D | Vs the floater: contest without leaving early | rc-contest-floater-late, rc-contest-vertical | sourced |

## Flip-table rows that touch branch B

| Default → instead | Claims | Status |
| --- | --- | --- |
| D: hard closeout → controlled when he's quicker; give up the contested shot, not the drive | rc-closeout-controlled, rc-closeout-fly-by, rc-cushion-vs-quicker | sourced; the quickness link is our model |
| O: shoot vs the sag → go downhill when shooting is none or streaky | rc-drive-vs-sag, rc-sag-by-threat | sourced |
| O: drive through his body → change of pace, avoid the bump, floater when he's stronger | rc-hesitation, rc-floater-stop-short, rc-nba-dribbler-contact | sourced |

## Questions for Yao

1. **Bump vs the wall (B row 4).** Under Rule 12B II and Comments II.C, a driver who causes contact with a set defender commits an offensive foul, and no read source shows a legal bump. Keep "bump if you're stronger" as a foul-risk move with `offensive_foul` as a likely outcome? Or drop it and leave the stronger attacker the floater and the change of pace?
2. **Hard closeout trigger (B row 3).** Coaches pick the closeout by the shooter, not by the defender's quickness. Keep "hard only with the quickness edge" as our model? Or gate it on "he can shoot but can't drive", with quickness raising or lowering the blow-by tier?
3. **Pull-up vs a controlled closeout (B row 4).** The sources pair the one-dribble pull-up with a fast closeout. Keep the brief's pairing, or offer the pull-up against both, tiered by how much room the closeout leaves?
