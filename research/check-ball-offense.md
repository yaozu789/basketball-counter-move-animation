# Check-ball offense: research notes for branch A (offense track)

Step R, first pass, 2026-11-27. Claim ids live in `research/claims.yaml`. Summaries are in our own words.

## What was read, and what wasn't

Read: Sina blog on 突破 technique (李晓波, 2011), Wootten "Stationary moves" excerpt (*Coaching Basketball Successfully*, Human Kinetics), Mike Hyman "Jab series" (Coach & AD, 2020), NBPA "Jab step series with Aaron Gordon" (2020), Coach Princeton "15 moves" (2026), Basketball For Coaches "1-on-1 moves" and "6 moves", US Sports Camps rip-through drill, Coach's Clipboard Read & React notes (free preview only), and the 2026-27 NBA rules for gather, travel and carry.

Not read: Breakthrough Basketball (rip-through basics, shooting tips, finishing moves; HTTP 403), stack.com (DNS failure), MasterClass triple threat (403), Human Kinetics "beat pressure defense" (empty body).

## 十字进攻

**Found, not yet read.** The only solid hit is a Bilibili video titled 李坤十字进攻框架 ("Li Kun's 十字进攻 framework"), `https://www.bilibili.com/video/BV1V73szMEoQ/`. Related titles in the same listing include 李坤拖曳步推球变向 (drag step, push crossover). So it looks like **a named offense framework from a trainer called 李坤**, not a common coaching term. Searches for the term itself only turned up the triangle offense and generic 交叉步突破 (crossover-step drive) lesson plans, which are unrelated.

We don't know yet what the framework says, and these notes don't guess. It's logged as `rc-shizi-jingong` (unread). Agents can't read Bilibili video. Captions are optional (Yao, 2026-11-27), so it stays a lead unless someone watches it.

## Findings by topic

**Read first, then attack.** Before choosing, look at the defender's position, distance, feet, hands and weight, and drive when he lunges, overcommits or loses balance (`rc-read-before-attack`). The Sina piece scales the feint to the defender: a slow one gets no fake, an average one gets one fake, and a quick one gets combinations.

**Jab series** (`rc-jab-series`, 3 sources agree). Short, hard jab on a fixed pivot:
- Jab and go if he steps in or opens up.
- Jab and shoot if he backs off.
- Jab and cross if he overcommits to the jab side.

An overlong jab or a lost pivot lets him recover. **Footwork (Yao, 2026-11-28):** you jab with the foot on the side you're jabbing toward (jab right, right foot), and the other foot stays down as the pivot. The jab foot never crosses over; that would be a cross step, a different move. **Rocker step** counters a defender sitting on the jab-and-go (`rc-rocker-step`, single source).

**Shot fake.** It gets an eager defender off the floor; drive when his weight goes up (`rc-shot-fake-vs-riser`).

**First step.** Get your head and shoulders past his, protect the ball with the off arm, and keep accelerating through his first recovery step (`rc-first-step`). The Sina piece's counter when he recovers is to chain the next move: switch through the legs, behind the back, or reverse pivot. That matches the brief's lead.

**Cross back vs the overplay.** If he slides or leans hard to one side, cross low the other way and put him on your hip (`rc-cross-vs-overplay`). The defense side agrees: the overplay leaves the other hand open (`rc-force-weak-hand`).

**Rip through.** A low, hard swing across the body into a one-dribble drive (`rc-rip-through`). **Gap:** no read source ties it to *reaching hands* specifically, so the brief's trigger stays proposed.

**When cut off** (row 4a):
- Spin away when he's on your hip and a crossover won't work (`rc-spin-when-cut-off`; only one source gives the trigger).
- Pull up when he gives space (`rc-pullup-vs-space`).
- Retreat dribble to reset (`rc-retreat-reset`).

**Finishing** (row 5b). Floater vs a longer, shot-blocking defender (`rc-floater-vs-length`, single source). No read source covers "pull up if he overruns", "finish if he trails" or the far-side finish.

**Rules the moves must respect** (NBA, read directly). Two steps after the gather. A standing catch may pivot. To start a dribble, the ball must leave the hand before the pivot foot lifts (`rc-nba-gather-two-steps`). No hand under the ball while dribbling (`rc-nba-carry`). These are what the engine should treat as `ball.status` legality (live dribble / gathering / picked up).

## Branch A map: attacker rows

| Row | Move | Claims | Status |
| --- | --- | --- | --- |
| 0 | Shoot off the check (hands down / sag) | rc-pullup-vs-space, rc-triple-threat-hands (defense side) | sourced |
| 0 | Jab series | rc-jab-series | sourced |
| 0 | Shot fake | rc-shot-fake-vs-riser | sourced |
| 0 | Rocker step | rc-rocker-step | single source, flagged |
| 0 | Direct drive (flat-footed or leaning) | rc-read-before-attack, rc-first-step | sourced |
| 0 | Rip through (reaching hands) | rc-rip-through | move sourced, trigger proposed |
| 2 | Drive weak hand, fast | rc-first-step, rc-read-before-attack | technique sourced. The trait conditions (weak-hand handle, quickness) are our model, not a source claim |
| 2 | Cross back to the strong hand vs the overplay | rc-cross-vs-overplay, rc-force-weak-hand | sourced |
| 2 | Jab, then rip through vs reaching hands | rc-jab-series, rc-rip-through | jab sourced, rip-vs-reach proposed |
| 4a | Spin, pull up, or retreat | rc-spin-when-cut-off, rc-pullup-vs-space, rc-retreat-reset | pull-up and retreat sourced; spin trigger single source |
| 5b | Pull up if he overruns, finish if he trails, far-side if he's longer | rc-floater-vs-length | mostly proposed. Floater single source |

## Creator leads still to search (English and Chinese)

The brief asks for Bilibili / Douyin / YouTube 1v1 offense creators and Oliver Xu as the attacker. This pass found no specific videos beyond the 李坤 one. Searches on Bilibili topics ("三威胁 试探步 单打") came back thin. Next pass: Yao names creators he trusts, or we search by creator name.
