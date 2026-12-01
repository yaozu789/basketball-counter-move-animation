# Evidence index (W5-K01)

Draft, 2026-11-30. This is the claim index behind `techniques.md`, `interactions.md` and `crosswalk.md`: every claim id they cite, what we use it for, its evidence status and its public sources. It also lists the `research/claims.yaml` changes this task proposes (they go in the PR body; K01 does not edit `claims.yaml`).

## Limits

- **K01 re-opened no web source.** Statuses are the ones recorded in `research/claims.yaml` (live `rc-*` ids) or in the M01/M02 packet ledgers after the two cross-reviews and the addenda (handoff source 09). Source 20 calls its own rows a section-level intake, not a claim-by-claim audit; the targeted source repair it asks for (its G01) is still open.
- **Packet ids** come from three frozen packets in the private v0.8 handoff (not in this repo): `Opus-A:` (Claude researcher), `GPT-B:` (OpenAI researcher) and `Sol:` (the discovery catalog). Source 19 §11.2 names the last namespace `Sol-discovery:`; these notes shorten it to `Sol:`. The summaries below are ours, not packet text.
- **Model agreement is not evidence.** Two packets citing the same page are one source. A claim is `multi-source` only when two independent groups support it (below).
- `inference` rows are reasoning, kept because the records lean on them. In the GPT-B `inference` rows, the listed sources are the constraints the reasoning rests on (rules, coaching, timing studies); none of them tests the pairing itself.

## Independence groups (each counts once)

| Group | Members |
| --- | --- |
| NBA | the 2026-27 rulebook PDF, the online Rules 4, 10 and 12, the Comments on the Rules, the NBA Video Rulebook. Several rulebooks are not several authorities for an NBA call (src 09 G10). FIBA and NFHS count as separate codes, never for NBA legality |
| FIBA WABC | the WABC manuals (web, PDF, Level 1, Chinese mini-basketball). FIBA Europe's glossary is a separate document from the same federation family |
| USA Basketball | the Youth Development Guidebook, the two caption tracks (one lesson) and the triple-threat clinic video |
| Coach's Clipboard | both pages |
| Basketball For Coaches | both pages |
| Krause | both book editions |
| Lockdown Defense (Coach Mike) | Opus-A S29 and GPT-B S35 are the same upload |
| Human Kinetics excerpts | count once per author (Wootten, Krause, Paye, Hopla, Newell), not per publisher site (src 09 §4) |
| Research groups | Fujii; Esteves; Meyer |

## Sources

Keys in capitals match the shared keys in `research/claims.yaml` where one exists. "Packet ids" are the local source ids in each packet ledger. Access dates are 2026-11-28 unless noted.

| Key | Source | URL | Kind | Packet ids |
| --- | --- | --- | --- | --- |
| NBARULES | NBA, Official Playing Rules 2026-27 (PDF) | https://ak-static.cms.nba.com/wp-content/uploads/sites/4/2026/10/2026-27-Official-NBA-Playing-Rules.pdf | rulebook | Opus-A S01 |
| NBA10 | NBA, Rule 10 (online) | https://official.nba.com/rule-no-10-violations-and-penalties/ | rulebook | GPT-B S01 |
| NBACOMM | NBA, Comments on the Rules | https://official.nba.com/comments-on-the-rules/ | rulebook | GPT-B S03 |
| NBAVR | NBA Video Rulebook, two perimeter travel entries (pivot lifted before the dribble; pivot slides) | https://videorulebook.nba.com/archive/travel-on-the-perimeter-lifts-pivot-foot-prior-to-dribble-4/ and https://videorulebook.nba.com/archive/travel-on-the-perimeter-axis-travel-slides-and-re-positions-pivot-foot-3/ | rulebook (official explanation) | Opus-A S02 |
| FIBARULES | FIBA, Official Basketball Rules 2026 | https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-v1-0.pdf | rulebook | Opus-A S04 |
| NFHSGUARD | Evans and Malsam (NFHS), "How it's coached and how it's called: guarding", 2015 | https://nfhs.org/articles/how-its-coached-and-how-its-called-basketball-guarding/ | coaching article with rule text | Opus-A S05 |
| CCFOOT | Coach's Clipboard, Footwork | https://www.coachesclipboard.net/Footwork.html | coaching article | Opus-A S06 |
| CCGUARD | Coach's Clipboard, Basketball Guard Moves and Skills | https://www.coachesclipboard.net/OutsideMoves.html | coaching article | Opus-A S25, GPT-B S11 |
| USSC | US Sports Camps, 3 Tips for On-The-Ball Defense | https://www.ussportscamps.com/tips/basketball/3-tips-ball-defense | coaching article | Opus-A S07, GPT-B S09 |
| BFC47 | Basketball For Coaches, 47 Basketball Defense Tips | https://www.basketballforcoaches.com/basketball-defense-tips/ | coaching article | Opus-A S08, GPT-B S10 |
| BFCJAB | Basketball For Coaches, Mastering the Jab Step | https://www.basketballforcoaches.com/jab-step/ | coaching article | Opus-A S09 |
| HOOPT | HoopTactics, On Ball Defense (defending moves and fakes) | https://www.hooptactics.net/premium/player/defskilldevelopment/defdribbler.php | coaching article | Opus-A S10, GPT-B S08 |
| WOOTTEN | Morgan and Joe Wootten, "Stationary moves are a key offensive skill" (Human Kinetics excerpt) | https://us.humankinetics.com/blogs/excerpt/stationary-moves-are-a-key-offensive-skill | book excerpt | Opus-A S11, GPT-B S06 |
| HYMAN | Mike Hyman, "'Jab' series builds footwork for perimeter scoring opportunities", 2020 | https://coachad.com/?p=36076 | coaching article | Opus-A S12 |
| NBPA | NBPA Training Ground, Jab Step Series with Aaron Gordon, 2020 | https://nbpa.com/grassroots/blog/jab-step-series-with-aaron-gordon | coaching article | Opus-A S13, GPT-B S12 |
| WABCMAN | FIBA WABC Coaches Manual (PDF) | https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaches-manual-eng.pdf | coaching manual | Opus-A S14 |
| WABCL1 | FIBA WABC Level 1 manual (online pages via the Wayback Machine; Level 1 PDF) | https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-level-manuals-level-1-eng.pdf | coaching manual | Opus-A S15, GPT-B S07 |
| FIBAEU | FIBA Europe Coaching Certificate, Basketball Terminology | https://assets.fiba.basketball/image/upload/documents-corporate-regional-offices-europe-programs-fiba-europe-coaching-certificate-fiba-europe-basketball-terminology.pdf | glossary | Opus-A S16, GPT-B S25 |
| KRAUSE | Krause and Nelson, "Moves with either pivot foot (advanced)" (Human Kinetics excerpt) | https://us.humankinetics.com/blogs/excerpt/moves-with-either-pivot-foot-advanced | book excerpt | Opus-A S17 |
| PAYE | Paye and Paye, "Front-foot-to-free-foot drill" (Human Kinetics excerpt, Wayback copy) | https://web.archive.org/web/20211205012055/https://us.humankinetics.com/blogs/excerpt/front-foot-to-free-foot-drill | book excerpt | Opus-A S19 |
| HOPLA | Dave Hopla, "Fakes create a scoring opportunity" (Human Kinetics excerpt, Wayback copy) | https://web.archive.org/web/2022/https://us.humankinetics.com/blogs/excerpt/fakes-create-a-scoring-opportunity | book excerpt | Opus-A S20 |
| NEWELL | Newell and Nater, "Six perimeter moves for reading the defense" (Human Kinetics excerpt) | https://us.humankinetics.com/blogs/excerpt/six-perimeter-moves-for-reading-the-defense | book excerpt | Opus-A S21 |
| USAB | USA Basketball Youth Development Guidebook, 2nd ed. (PDF) | https://cloud.rampinteractive.com/visionbasketballacademy/files/LTAD%20USA%20Basketball.pdf | coaching manual | Opus-A S24 |
| USABCAP | USA Basketball caption tracks, "Stationary on-ball defensive mechanics" (2017) and "Defending the jab step" (2020): one lesson | https://storage.googleapis.com/wmt-video/stream/2023/04/24/745467d7-0354-4d00-8dea-b8d6420d7f7e/captions.vtt and https://storage.googleapis.com/wmt-video/stream/2023/04/23/79412891-562c-4c96-9bb1-b37e3cbc0e0b/captions.vtt | captions | Sol D07/D08 (read 2026-11-29, src 09) |
| USABTT | USA Basketball, Tips, Skills and Drills: Triple Threat (video) | https://www.youtube.com/watch?v=KYct_U274JA | captions | Opus-A S30 |
| DEVENZIO | Dick DeVenzio, Hand Position on Defense (PGC Basketball) | https://pgcbasketball.com/hand-position-defense/ | book excerpt | Opus-A S26 |
| BETTERBB | Better Basketball, Skills without Drills part 11 | https://betterbasketball.com/skills-without-drills-part-11/ | coaching article | Opus-A S27 |
| BREAKDROP | Breakthrough Basketball, "The defensive drop step is dead" (Wayback copy) | http://web.archive.org/web/20260613161148/https://www.breakthroughbasketball.com/defense/defensive-drop-step | coaching article | Opus-A S28 |
| LOCKDOWN | Lockdown Defense (Coach Mike), How Great Defenders Guard the Jab Step, 2026 | https://www.youtube.com/watch?v=QbH3fqa3UlA | captions | Opus-A S29, GPT-B S35 |
| HALL | Breakthrough Basketball (Marcus Hall), Top 5 Jab Step Moves | https://www.youtube.com/watch?v=4d7NlEdi2gA | captions | Opus-A S31 |
| M14 | M14 Hoops, Jab Step Series: Jab Rocker Step, 2015 | https://www.youtube.com/watch?v=SuIsU302ah8 | captions | Opus-A S32 |
| HOOPSTUDY | HoopStudy (DJ Sackmann), How to Cross Jab | https://www.youtube.com/watch?v=NimSU8deIn4 | captions | Opus-A S33 |
| TEYS | Brendan Teys Basketball, Cross Jab in 3 Simple Steps | https://www.youtube.com/watch?v=nV7oJ9-lNF0 | captions | Opus-A S34 |
| SINA | 李晓波, 再谈篮球比赛中的突破技术 (Sina blog), 2011 | https://blog.sina.com.cn/s/blog_531855a50102dsaj.html | coaching article | Opus-A S35 |
| LIHC | 李桦春, 影响篮球攻击防守质量的因素, 体育学刊 2002 | https://tyxk.scnu.edu.cn/editer/doc/20068717245381513.pdf | journal article | Opus-A S36 |
| XING | 邢双涛 and 岳贤锋, 基于APAS的篮球技术链攻防时空特征研究, 2015 | https://www.htu.edu.cn/_upload/article/files/94/0f/840cd49d4bcbb058dc3430e4b318/4d876e43-a493-483a-b199-365d7e2591df.pdf | journal article | Opus-A S37 |
| ZHANG | 張耀庭 et al., 不同站姿對籃球滑步防守的影響, 2011 (abstract) | https://www.airitilibrary.com/Publication/Index/20733267-201104-201407070021-201407070021-1-9 | journal abstract | Opus-A S38 |
| WABCZH | FIBA WABC, 教练手册: 小篮球 | https://assets.fiba.basketball/image/upload/documents-corporate-wabc-coaching-manual-mini-basketball-chn.pdf | coaching manual | Opus-A S39 |
| SATO | Sato et al., forward- or false-step lateral sprint starts, Heliyon 2024 (abstract) | https://pubmed.ncbi.nlm.nih.gov/38390153/ | research abstract | Opus-A S56 |
| ESTEVES11 | Esteves, de Oliveira and Araújo, posture-related affordances guide attacks, 2011 (abstract) | https://researchportal.ulisboa.pt/en/publications/posture-related-affordances-guide-attacks-in-basketball/ | research abstract | GPT-B S13 |
| STIRN | Štirn, Dolinar and Erčulj, stance height and width and response time, 2016 (abstract) | https://ideas.repec.org/a/taf/rpanxx/v16y2016i1p53-63.html | research abstract | GPT-B S15 |
| FUJII14 | Fujii et al., strategies for defending a dribbler, 2014 (abstract) | https://europepmc.org/article/MED/25203390 | research abstract | GPT-B S18 |
| KAMEDA | Kameda et al., side step under unpredictable conditions, 2019 (abstract) | https://www.jstage.jst.go.jp/article/jjpehss/64/2/64_19003/_article/-char/en | research abstract | GPT-B S19 |
| MEYER22V | Meyer et al., The Defender's Vision, 2022 (abstract) | https://europepmc.org/article/MED/35245894 | research abstract | GPT-B S20 |
| MEYER22S | Meyer et al., Shot deception in basketball, 2022 (abstract) | https://europepmc.org/article/MED/35820258 | research abstract | GPT-B S21 |
| NRBA | North Ridge Basketball Academy, Triple Threat Cross Jab | https://www.nrbasketballacademy.com/triple-threat-cross-jab/ | coaching article | GPT-B S22 |
| HUFFMAN | Huffman Basketball Training, the cross jab in transition, 2023 | https://huffmanbasketballtraining.substack.com/p/how-to-master-the-cross-jab-basketball | coaching article | GPT-B S23 |
| JRNBA | Jr. NBA, MVP practice plans, early-cross jab series | https://jr.nba.com/basketball-practice-plans/mvp/page/12/ | drill | GPT-B S24 |
| JSUT | 持球突破, Jiangsu University of Technology course material | https://zpc.jsut.edu.cn/_upload/article/files/16/32/7127e16442819035ca9af8c55609/5d4b7a81-42ca-498f-b091-850a553b276c.pdf | course | GPT-B S26 |
| BIJI | 籃球筆記, 學好刺探步, 2014 | https://basketball.biji.co/index.php?q=news&act=info&id=1380 | coaching article | GPT-B S27 |
| SLONGE | SlongeHoops, 三威胁试探步组合 (language usage only) | https://slongehoops.com/zh-Hans/drills/triple-threat-jab/ | drill | GPT-B S28 |
| DUDLEY | Jared Dudley (ProTips4U), Jab Steps and Spin Moves, 2014 | https://www.youtube.com/watch?v=AJ2_gn8V2fo | captions | GPT-B S33 |
| VUONG | Vuong et al., initial step patterns for multidirectional acceleration, 2022 | https://pmc.ncbi.nlm.nih.gov/articles/PMC9808808/ | research article | GPT-B S34 |
| CANADAICC | Coaching Association of Canada, ICC Learning Facilitator Guide (basketball teaching example), 2014 | https://nordiqcanada.ca/wp-content/uploads/ICC-LF-Guide-May-232c-2014-ENG.pdf | instructor guide | GPT-B S36 |
| NAVARRO | Xuancar Navarro, Rocker Step (Spanish) | https://xuancarnavarro.es/rocker-step/ | coaching article | Sol D35 (read 2026-11-29, src 09) |
| LAOXU | 老徐, pressure-relief and repeated-probe variants, 2018 | https://shuwst.pixnet.net/blog/posts/9463714490 | coaching article | Sol D20 (read 2026-11-29, src 09) |
| PUMPFAKE | Whole-body pump-fake inhibition experiment, PLOS ONE | https://doi.org/10.1371/journal.pone.0332823 | research article | src 20 F audit |
| CMJ | Reactive versus self-initiated countermovement jumps in basketball players, MDPI | https://www.mdpi.com/2411-5142/11/4/406 | research article | src 20 F audit |

## Packet claims cited

Status words: `multi-source`, `single-source`, `conflicting`, `inference`, `unresolved`, as the packet records them after cross-review. "Used in" names technique ids, interaction rows (A1–A16, B1–B15), and the other files.

### Opus-A

| Id | What we use it for (our words) | Status | Sources | Used in |
| --- | --- | --- | --- | --- |
| `m0102-epf-krause` | Krause: the direction-foot direct drive wins the first step but reaches the hip only on step two; the opposite-foot drive and the jab-crossover win front foot and inside hip in one step | single-source (coaching opinion) | KRAUSE | `t-launch-direct`, `t-launch-cross-step`, status |
| `m0102-hand-down-man-down` | the phrase "hand down, man down" is in coaching use; only the phrase, Y23 is the owner's principle | single-source | BETTERBB | `t-def-contest-high-hand`, B9 |
| `m0102-hands-by-range` | out of range both hands can be low and active; in range one hand up | single-source | DEVENZIO | `t-def-contest-high-hand`, status |
| `m0102-hands-high-low` | one hand high or near the ball, one low; which hand and how high differ by source | multi-source (pattern); conflicting (assignment) | USAB, BFC47, HOOPT, NFHSGUARD | `t-def-hold` |
| `m0102-jab-ball` | a ball dropped low on the jab is exposed; sources differ on moving it outside the leg or keeping it still | multi-source (risk); conflicting (position) | LOCKDOWN, BFCJAB, WABCL1 | `t-jab` |
| `m0102-jab-cross-mech` | jab and cross: the same free foot steps across past D's foot, the ball swings low across, the first dribble is with the far hand | multi-source | WOOTTEN, HYMAN, KRAUSE | `t-launch-cross-step` |
| `m0102-jab-go-straight` | on the go, attack straight at D's shoulder or hip, not wide | multi-source | HYMAN, WABCL1, M14 | `t-launch-direct`, B2 |
| `m0102-jab-length` | stated jab lengths differ by source; all call the jab short; no length adopted | conflicting | WOOTTEN, FIBAEU, HYMAN | `t-jab` |
| `m0102-jab-pullback-tight` | against Paye's tight overplay the jab pull-back gives no jump shot and D need not react | single-source | PAYE | `t-def-hold` |
| `m0102-jab-reread` | after a jab that draws nothing, jab again or escalate; pulling back when the read says go wastes the jab | multi-source | BFCJAB, WOOTTEN, HYMAN | `t-jab-hold`, `t-jab-retract`, A11 |
| `m0102-jab-sell` | sell the jab like a drive (eyes, shoulders, hips, ball), toward the basket | multi-source | WABCL1, BFCJAB | `t-jab` |
| `m0102-jab-shoot-mech` | jab and shoot: against a retreat, bring the jab foot back to a balanced base and shoot | multi-source | WOOTTEN, HYMAN | `t-jab-retract`, `t-shot-held` |
| `m0102-jab-short` | a short jab keeps balance for shot, drive or reset; an overlong one costs balance and time | multi-source | WOOTTEN, HYMAN, WABCL1, HOPLA, CCGUARD | `t-jab`, A5 |
| `m0102-jab-tempo` | don't rush the jab (a "count of one"); fake at real shot speed | multi-source | CCGUARD, WABCL1, HOPLA | `t-jab-hold`, `t-shot-fake` |
| `m0102-jab-variants-hall` | trainer variants: partial, slow-to-go, step-over, shimmy, trigger step | single-source | HALL | not canonicalized, status |
| `m0102-jab-weight` | where the weight goes on the jab is contested: back over the pivot, or onto the lead foot in NBPA's rocker | conflicting | CCGUARD, WABCL1, NBPA | `t-jab`, `t-rocker` |
| `m0102-lateral-first-step` | in lateral sprint starts, a travel-side first step beat a false step; the transfer to defensive slides is inference | single-source | SATO | `t-def-lateral` |
| `m0102-margin-xing` | one video study timed first-foot landings of attacker and defender in a prescribed direct drive; no number adopted, and it is not a release time | single-source | XING | `t-launch-direct` |
| `m0102-no-negative-steps` | USA Basketball's slide drill lists "no negative steps" and an angled drop step | single-source | USAB | `t-def-drop` |
| `m0102-overplay-half-body` | Paye: overplay by about half a body, the front foot outside O's free foot | single-source | PAYE | `t-def-hold` |
| `m0102-resp-arm-bar` | an arm-bar jam on the catch appears in film study but is illegal defender-started contact by rule | conflicting (practice against rule) | LOCKDOWN against NBARULES, NFHSGUARD, FIBARULES | B15, not canonicalized, status |
| `m0102-resp-balance-drive` | when D's weight shifts back or sideways, drive: he must rebalance first | multi-source | WABCL1, SINA | `t-launch-direct` |
| `m0102-resp-dont-chase` | don't answer every probe; stay balanced and adjust a little at most | multi-source | HOOPT, LOCKDOWN, BFC47, PAYE | `t-def-hold`, A1 |
| `m0102-resp-drop-step` | USA Basketball: answer the jab with a low drop step, eyes at the waist, arm's length, active hand high on the jab or ball side | single-source | USAB | `t-def-hold`, `t-def-drop`, A4 |
| `m0102-resp-follow-retreat` | USA Basketball: "if the offensive player retreats, so does the defensive player"; the meaning is ambiguous | unresolved | USAB | `t-def-reclose` |
| `m0102-resp-footwork-conflict` | sources disagree on the footwork of the disciplined answer: drop step, two-foot hop, small pop back, or nothing until the jab foot gets outside | conflicting | USAB, HOOPT, LOCKDOWN, PAYE | `t-def-hold`, `t-def-drop`, `t-def-hop-back` |
| `m0102-resp-hop` | HoopTactics: a quick, low two-foot drop on a jab toward the basket, and a short hop back in when O resets | single-source | HOOPT | `t-def-hop-back` |
| `m0102-resp-lateral-cross` | a D who slides or overcommits toward the jab is beaten by the jab-and-cross | multi-source | WOOTTEN, HYMAN, WABCL1, NBPA | `t-jab`, `t-launch-cross-step`, `t-def-lateral`, A7 |
| `m0102-resp-no-rise` | don't raise the body to block the shot of a player who hasn't dribbled; stay low | single-source | DEVENZIO | `t-shot-fake`, `t-def-contest-high-hand` |
| `m0102-resp-none-go` | a D who reacts late, steps in or opens up gives the jab-and-go | multi-source | WOOTTEN, HYMAN, WABCL1 | `t-jab`, `t-launch-direct` |
| `m0102-resp-pop-back` | Coach Mike: skilled defenders often barely move; when they do, a small square "pop back" without opening the hips | single-source | LOCKDOWN | `t-def-hold`, `t-def-retreat`, A3 |
| `m0102-resp-quick-turn` | one program teaches a two-foot "quick turn" instead of the pivoting drop step (dribbler context) | conflicting | BREAKDROP against WABCL1, HOOPT, USAB | `t-def-drop`, status |
| `m0102-resp-retreat-shot` | a retreat on the jab gives an in-range attacker room to shoot | multi-source | WOOTTEN, HYMAN, WABCL1, NBPA, USABTT | `t-jab`, `t-shot-held`, `t-def-hold`, `t-def-retreat`, A8 |
| `m0102-rip-too-close` | one clinic player's read: jab if D is close, rip through if he is too close | single-source | USABTT | crosswalk, status |
| `m0102-rule-closely-guarded` | FIBA and NFHS count a closely guarded holder; the NBA does not | multi-source (codes differ) | FIBARULES, NFHSGUARD, LIHC | legal frame, status |
| `m0102-rule-dribble-start` | from a standing catch, the ball leaves the hand before the pivot foot lifts | multi-source by code; one NBA authority | NBARULES, NBAVR, FIBARULES, CCFOOT | `t-launch-direct` |
| `m0102-rule-free-foot` | with a pivot established, the free foot may move any number of times in any direction | multi-source by code | NBARULES, NBAVR, FIBARULES | legal frame, `t-jab`, `t-jab-retract` |
| `m0102-rule-h3-forearm` | a forearm or hand on the player is a foul; touching the ball, or the hand on it, is legal | inference | NBARULES | status |
| `m0102-rule-hand-on-ball` | NBA: contact on the hand while it is on the ball is legal | single-source (NBA) | NBARULES | legal frame, A16, not canonicalized |
| `m0102-rule-held-ball` | NBA: both opponents with hands firmly on the ball make a held ball | single-source (NBA) | NBARULES | legal frame |
| `m0102-rule-negative-step` | one shooting coach warns that officials may call a shot-fake "negative step" a travel although the rule allows it | single-source | HOPLA | `t-jab-retract`, status |
| `m0102-rule-no-count-nba` | the NBA has no closely guarded count for a frontcourt holder (a negative finding) | single-source (NBA) | NBARULES | legal frame |
| `m0102-rule-pivot-establish` | after a standing two-foot catch either foot may pivot; it is fixed once one foot lifts | multi-source by code | NBARULES, FIBARULES, CCFOOT, WABCL1 | legal frame, `t-jab` |
| `m0102-rule-pivot-lift-shot` | the pivot may lift for a shot or pass if the ball leaves before it returns | multi-source by code | NBARULES, FIBARULES, CCFOOT | legal frame, `t-shot-held`, B7 |
| `m0102-rule-pivot-slide` | sliding or re-planting the pivot is a travel | single-source (NBA) | NBAVR | legal frame, B14 |
| `m0102-rule-shot-motion` | NBA: the shooting motion starts when the ball starts upward; D may not move into the path after that | single-source (NBA) | NBARULES | legal frame, `t-shot-held`, `t-def-reclose` |
| `m0102-stance-slide-turn` | one small study: diagonal back slides needing no turn were quicker than slides needing a large turn (slides, not jab responses) | single-source | ZHANG | `t-def-lateral` |
| `m0102-stance-types` | staggered and parallel on-ball stances are both taught; no source compares them against the jab | multi-source | WABCMAN, HOOPT, USSC, PAYE, XING | `t-def-drop`, status |
| `m0102-term-cross-jab-live` | in trainer usage "cross jab" names a live crossover dribble followed by a jab | multi-source | HOOPSTUDY, TEYS | `t-launch-cross-step`, status |
| `m0102-term-cross-jab-meanings` | "cross jab" has at least two meanings, and "jab and cross" is a third name | conflicting | USAB, HOOPSTUDY, TEYS, WOOTTEN, HYMAN, KRAUSE | `t-jab` |
| `m0102-term-crossover-jab` | USA Basketball names a "crossover jab step" across the body in a passing drill | single-source | USAB | status |
| `m0102-term-crossover-step` | crossover-step drive: the free foot crosses toward the pivot side past D's foot, the ball swings low, the far hand dribbles | multi-source | WOOTTEN, HYMAN, KRAUSE, NEWELL | `t-launch-cross-step` |
| `m0102-term-direct-drive` | direct drive: the first step is the free foot on the drive side (顺步突破) | multi-source | KRAUSE, XING, USAB | `t-launch-direct` |
| `m0102-term-drop-step` | "drop step" has a defensive meaning and an unrelated offensive post meaning | multi-source | WABCL1, HOOPT, USAB, FIBAEU | `t-def-drop` |
| `m0102-term-jab` | a jab is a short free-foot step with the ball held before any dribble; WABC calls it a drive fake | multi-source | WOOTTEN, HYMAN, NBPA, WABCL1, FIBAEU, CCGUARD | `t-jab` |
| `m0102-term-jab-and-cross` | "jab and cross" usually means stepping across to the other lane; the FIBA Europe glossary puts it in the jab direction | conflicting | WOOTTEN, HYMAN, KRAUSE against FIBAEU | `t-launch-cross-step` |
| `m0102-term-jab-and-go` | "jab and go" is a same-direction drive for Hyman and Wootten and an opposite-direction attack for NBPA | conflicting | WOOTTEN, HYMAN against NBPA | `t-launch-direct` |
| `m0102-term-jab-foot` | the jab steps with the foot on the side jabbed toward; right-handers commonly pivot on the left foot | multi-source | WOOTTEN, USAB, CCFOOT and CCGUARD (one group), KRAUSE | conventions, `t-jab` |
| `m0102-term-rocker` | rocker: jab, rock back without moving the pivot, then drive or shoot when D relaxes or closes in | multi-source | NBPA, M14 | `t-rocker`, A12 |
| `m0102-term-zh` | Chinese terms from countable sources: pivot foot (中枢脚, 轴心脚), direct and cross-step drives (顺步突破, 交叉步持球突破), retreat step (后撤步) | multi-source | SINA, XING, ZHANG, WABCZH | `t-jab`, `t-def-retreat` |
| `m0102-tight-straddle` | one high-school coach straddles the pivot on a poor catch and plays arm's length on a good one | single-source | NFHSGUARD | not canonicalized, status |
| `m0102-tight-tradeoff` | Paye: too tight lets the free foot get outside D's front foot; too loose gives an easy jumper | single-source | PAYE | `t-def-hold`, A2 |

### GPT-B

| Id | What we use it for (our words) | Status | Sources | Used in |
| --- | --- | --- | --- | --- |
| `m0102-back` | a deep retreat can buy drive time on purpose but may concede an in-range, balanced shot beyond D's contest | inference | constraints: NBA10, NBACOMM, WOOTTEN, WABCL1, HOOPT, FUJII14, KAMEDA | `t-shot-held`, `t-def-retreat`, A8, crosswalk |
| `m0102-ball` | WABC: beginners show the ball outside the stepping leg; skilled players may keep it still | single-source | WABCL1 | `t-jab` |
| `m0102-brake` | unplanned shuffle reversals left more outward speed at foot strike and longer contact than planned ones | single-source | KAMEDA | `t-def-lateral`, status |
| `m0102-cross-gloss` | the FIBA Europe glossary puts jab-and-cross in the jab direction; Wootten's cross attacks the other lane | conflicting | FIBAEU, WOOTTEN, CCGUARD | `t-launch-cross-step` |
| `m0102-cross-name` | "cross jab" names both a held-ball cross-body step (NRBA) and a live crossover-dribble move | conflicting | NRBA, HUFFMAN, JRNBA | not canonicalized, status |
| `m0102-double` | a player can jab twice before shooting | single-source | DUDLEY | `t-jab`, not canonicalized, status |
| `m0102-drop` | an angled drop toward J can buy depth without necessarily losing X; how far the hips open matters | inference | constraints as `m0102-back` | `t-def-drop`, A4 |
| `m0102-go-name` | "jab and go" names a same-lane extension (Canadian coach education) and an opposite-direction attack (NBPA) | conflicting | CANADAICC, NBPA | `t-launch-direct` |
| `m0102-guess` | an early guess can close the real lane; a wrong-way plant exposes the other lane until D brakes | inference | constraints as `m0102-back` | `t-def-lateral`, A7 |
| `m0102-hold` | still feet keep both lanes only if D already crosses the path; not stepping does not mean an open drive | inference | constraints as `m0102-back` | `t-def-hold`, A1 |
| `m0102-hold-probe` | allow time after the threat to read D before committing; D may recover during the pause | multi-source | WABCL1, CCGUARD | `t-jab-hold`, A10 |
| `m0102-hop` | a small straight retreat recovers reaction space but can lose a close contest during flight or before re-entry | inference | constraints as `m0102-back` | `t-def-hop-back`, A6, B3 |
| `m0102-hopcutoff` | the retreat depth that opens a clean shot for a given matchup, and the point where a shuffle must become a run, are unknown | unresolved | WOOTTEN, WABCL1, HOOPT, STIRN, KAMEDA, VUONG, LOCKDOWN | `t-def-hold`, `t-def-retreat` |
| `m0102-in` | closing forward can crowd the shot but raises braking demands if O releases beside D | inference | constraints as `m0102-back` | `t-def-reclose`, B4 |
| `m0102-length` | an overlong jab can need a separate recovery before a shot or a redirect | multi-source | WOOTTEN, WABCL1, CCGUARD, BIJI | `t-jab` |
| `m0102-pop` | a small, square backward adjustment is taught to keep both directions covered | multi-source | HOOPT, LOCKDOWN | `t-def-retreat`, `t-def-hop-back`, A3 |
| `m0102-reclose` | re-closing on a retract restores pressure only if D can stop before O's next release | inference | constraints as `m0102-back` | `t-def-reclose`, A10, A14 |
| `m0102-rise` | straightening while grounded and leaving the floor change the contest and the lateral start differently | inference | constraints as `m0102-back` | `t-shot-fake`, `t-def-contest-high-hand`, B11 |
| `m0102-run` | opening up to run covers distance after a lost angle but costs square containment during the turn | inference | constraints as `m0102-back` | `t-def-lateral` |
| `m0102-shotrule` | after lifting an established pivot the holder may shoot or pass before it returns (either foot after a two-foot jump), and can no longer dribble or jab | single-source (NBA) | NBA10 | legal frame, `t-shot-held`, `t-shot-fake`, B14 |
| `m0102-slide` | sliding toward J seals it; the opposite drive helps only while D's return is slower than O's legal cross | inference | constraints as `m0102-back` | `t-launch-cross-step`, `t-def-lateral`, A7, B5, B6 |
| `m0102-stagger-test` | after left/right labels are normalized, which stagger steers the drive most while keeping containment is unknown | unresolved | WABCL1, USSC, BFC47, ESTEVES11 | status |
| `m0102-swipe` | a hand-only tap and a whole-body lunge have different follow-ups; ball exposure and actual hip movement decide | inference | constraints as `m0102-back` | A16, crosswalk |
| `m0102-tell` | no pre-release cue is known that reliably separates a held-ball jab from a shot or a reset across matchups | unresolved | ESTEVES11, MEYER22V, MEYER22S | `t-jab`, `t-shot-held`, `t-shot-fake` |
| `m0102-zh` | Chinese sources separate held-ball 顺步 and 交叉步 drives and use both 试探步 and 刺探步 for the probe | multi-source | JSUT, BIJI, SLONGE | `t-jab`, `t-launch-direct` |

### Addenda and discovery entries

| Id | What we use it for | Status | Sources | Used in |
| --- | --- | --- | --- | --- |
| GPT-B addendum on `rc-nba-gather-two-steps` | after a one-foot first step and a simultaneous two-foot landing on the second, neither foot can pivot; a heel rising on a planted forefoot is not by itself a lift | rule: single-source (NBA); heel test: inference | NBARULES (Rule 10 XIII(b)–(d)) | legal frame, crosswalk C-8 |
| GPT-B addendum on `rc-rocker-step` | a second instructor (M14 Hoops) teaches the same forward, back, go sequence; each version's cues stay its own | multi-source (shared sequence); single-source (each version) | NBPA, M14 | `t-rocker`, A12 |
| GPT-B addendum on D07/D08 | one USA Basketball lesson: move the foot toward the jab, hands above the waist, gap by opponent, "step and come back"; angle and flight not stated | single-source | USABCAP | `t-def-reclose` |
| GPT-B re-scope of `rc-jab-stay-balanced` | the specific two-foot hop back and hop in is one program's prescription | single-source | HOOPT | `t-def-hop-back` |
| GPT-B re-scope of `rc-first-step` | a jab is optional before a direct attack; check the support foot first | multi-source | WOOTTEN, CCGUARD, JSUT | `t-launch-direct` |
| `Sol:D20` | under pressure the free foot moves back or sideways, keeping the pivot and the dribble; the source's arm-clearing action is not legal clearance | single-source | LAOXU | `t-launch-cross-step` (limit) |
| `Sol:D35` | in Navarro's rocker the held ball goes low toward the other side with the shoulders during the back phase | single-source | NAVARRO | `t-rocker` |

## Live claims (`research/claims.yaml`) cited

Agreement is the live value. "Packet scope" notes where a packet narrowed or widened the claim; K01 follows the narrower reading.

| Id | Live agreement | Packet scope K01 follows | Used in |
| --- | --- | --- | --- |
| `rc-jab-series` | consistent | coaching pairings (go, cross, shoot), no measured result; "go" has two meanings | `t-jab`, `t-jab-retract`, launches, `t-shot-held`, `t-def-hold`, `t-def-retreat`, A1, A5, A8 |
| `rc-probe-escalate` | consistent | | `t-jab`, `t-launch-direct` |
| `rc-read-before-attack` | consistent | no prescribed fixation | `t-jab`, `t-launch-direct` |
| `rc-cross-vs-overplay` | consistent | observable displacement matters more than intent | `t-jab`, `t-launch-cross-step`, `t-def-lateral`, A7, B5 |
| `rc-pullup-vs-space` | consistent | within range | `t-jab`, `t-shot-held` |
| `rc-first-step` | consistent | a jab is optional (GPT-B) | launches |
| `rc-rocker-step` | single_source | multi-source for the shared sequence (proposal P1) | `t-rocker`, `t-def-reclose`, A12, A13, A15, B4 |
| `rc-rip-through` | consistent | link only; P6 | crosswalk |
| `rc-shot-fake-vs-riser` | consistent | | `t-shot-fake`, B10, B12 |
| `rc-swipe-exposed-ball` | consistent | a miss can leave O in possession | `t-jab`, A16 |
| `rc-no-reach` | consistent | ball-only contact and balanced taps remain possible | `t-def-hold`, A16 |
| `rc-jab-stay-balanced` | consistent | the hop is single-source; the footwork conflicts (proposal P2) | defense records, A3, A6, A10, A11 |
| `rc-balanced-stance` | consistent | | `t-def-hold`, `t-def-lateral` |
| `rc-slide-no-cross` | consistent | the basic slide; running is an exception | `t-def-lateral` |
| `rc-triple-threat-hands` | consistent | GPT-B: a hand above a ball held below the waist (single-source); Opus-A: in range only | `t-shot-held`, `t-def-hold`, `t-def-contest-high-hand`, B7, B9 |
| `rc-low-hand-on-ball` | single_source | packets disagree on upgrading it; unchanged | `t-def-hold` |
| `rc-sag-by-threat` | consistent | | `t-def-retreat`, A8, A9 |
| `rc-cushion-vs-quicker` | consistent | GPT-B: dribbling context, held-ball use is inference | `t-def-retreat`, A9 |
| `rc-sag-protect-paint` | consistent | | `t-def-retreat`, A9 |
| `rc-drive-vs-sag` | consistent | | `t-def-retreat`, A9 |
| `rc-closeout-controlled` | consistent | | `t-def-reclose`, B8 |
| `rc-closeout-fly-by` | consistent | | `t-shot-fake`, `t-def-reclose`, `t-def-contest-high-hand`, B8, B12, B13 |
| `rc-closeout-depth` | consistent | | `t-def-reclose` |
| `rc-no-bite-on-fakes` | consistent | | `t-shot-fake`, `t-def-contest-high-hand`, B10, B12 |
| `rc-contest-vertical` | consistent | | `t-shot-held`, `t-shot-fake`, `t-def-contest-high-hand`, B7, B13 |
| `rc-turn-and-run` | consistent | link to M09 | `t-def-hold` |
| `rc-oliver-mirror` | unread | captions now read (proposal P5) | `t-def-lateral` |
| `rc-legal-guarding-position` | single_source | adds the moving-receiver clauses | `t-launch-direct`, B1, B4 |
| `rc-take-contact-legally` | consistent | | B1 |
| `rc-nba-gather-two-steps` | single_source | the 2026-27 book's second-step clause (addendum above) | launches, `t-shot-held`, B14 |
| `rc-nba-dribbler-contact` | single_source | | launches, A2, B1 |
| `rc-nba-defender-contact-illegal` | single_source | one NBA authority; FIBA and NFHS do not add votes for an NBA call | legal frame, B15 |
| `rc-force-weak-foot-cue` | conflicting | resolved as a coordinate ambiguity; efficacy unresolved (proposal P4) | crosswalk |
| `rc-force-weak-hand` | consistent | | crosswalk |

Live claims cited only in `crosswalk.md` or the M03–M12 index in `status.md` (no first-slice use): `rc-attack-closeout-pullup`, `rc-contest-floater-late`, `rc-finish-through-contact`, `rc-first-two-dribbles`, `rc-floater-stop-short`, `rc-floater-vs-length`, `rc-hesitation`, `rc-jrue-chase-down`, `rc-jrue-same-side-steal`, `rc-nba-restricted-area-secondary-only`, `rc-retreat-reset`, `rc-shizi-jingong`, `rc-spin-when-cut-off`, `rc-stay-low`, `rc-wall-up`, `rc-win-first-dribble`.

## Numbers seen and not adopted

No duration, distance, rate or probability below enters any record.

- Jab lengths stated by coaches (`m0102-jab-length`): they conflict, and all say "short".
- HoopTactics' hop depth (`rc-jab-stay-balanced` note): one program.
- First-foot landing times in one direct-drive video study (`m0102-margin-xing`): a prescribed task with 8 pairs, not a release time.
- Unweighted-preparation percentages in dribble studies (Opus-A `m0102-unweighted`): dribble subphase, not a held ball.
- The pump-fake study's inhibition threshold and the prior pump-fake success rate it cites (PUMPFAKE): task evidence about stopping a jump (src 20 F audit; src 21 §3).
- Reactive countermovement-jump timings and heights (CMJ): they support keeping preparation and jump height separate, nothing more (src 20 F audit).

## Proposed `research/claims.yaml` changes

Proposals only. K01 did not re-open any source, so each one needs the claims owner to re-read the source before it goes in (src 20 G01). The packet that read the source, and when, is named.

| # | Change | Proposed content | Basis |
| --- | --- | --- | --- |
| P1 | `rc-rocker-step`: add a source, `single_source` to `consistent` | add M14 (captions, 0:22–1:19): jab, draw back, renewed attack on the same pivot | Opus-A S32 (read 2026-11-28); GPT-B addendum. The shared sequence becomes 2 sources; each version's cues stay single-source (Gordon's loaded lead leg, M14's rip) |
| P2 | `rc-jab-stay-balanced`: split | (a) keep the principle (stay balanced, adjust minimally, don't chase each probe): HOOPT, BFC47 (tip 4), LOCKDOWN; (b) new `rc-jab-hop-back`: a low two-foot hop back on a jab toward the basket and a short hop in on the reset, HOOPT only, `single_source` | the live `gap` already says the hop is HoopTactics alone; GPT-B re-scoped the claim to the hop; Opus-A `m0102-resp-footwork-conflict` |
| P3 | new NBA rule claims, all `single_source` (one authority), source NBARULES | `rc-nba-pivot-establish` (standing catch: either foot; fixed on the first lift; second-step two-foot landing: no pivot; Rule 10 XIII(a)–(b)); `rc-nba-pivot-lift-shot` (pivot may lift for a shot or pass if the ball is released before the pivot returns to the floor; Rule 10 XIII(d)); `rc-nba-free-foot` (free foot any number of times; pivot may not slide; Rule 4 VIII and the video rulebook); `rc-nba-hand-on-ball` (Rule 12B I(e)); `rc-nba-shot-motion` (Rule 4 XI, Comments II); `rc-nba-no-holding-count` (negative finding) | Opus-A S01 and S02 (read 2026-11-28); GPT-B S01 and addendum. Agents may not fetch NBA.com (common card), so the owner re-reads the PDF |
| P4 | `rc-force-weak-foot-cue`: rewrite the `conflict` note | the two cues describe the same stagger once coordinates are explicit (facing a right-hander, D's right foot back and his left foot forward on O's right); efficacy as a forcing tactic is unresolved. Agreement stays `conflicting` until Yao reviews Q-4 (questions.md) | src 09 C4 and the Opus-A addendum; GPT-B scoped claim |
| P5 | `rc-oliver-mirror`: add the read captions | Xu's own video (gPVKHsBTBY0, English auto-captions 19:59–21:57, read 2026-11-29): both partners hold a ball and mirror with slides only, then a cross-only constraint; supports the mirror drill and Xu's whole-action attention, not a fixed high hand | src 09 §7 D03 |
| P6 | new coaching claims for the first slice | `rc-jab-short-recovery` (an overlong jab needs an extra recovery before a shot or a change of direction: WOOTTEN, HYMAN, WABCL1, CCGUARD, `consistent`); `rc-jab-shoot-retract` (against a retreat, bring the jab foot back to a balanced base and shoot: WOOTTEN, HYMAN, `consistent`); `rc-jab-go-straight` (go straight at D's shoulder or hip, not wide: HYMAN, WABCL1, M14, `consistent`); `rc-small-square-retreat` (a small, square give of ground keeps both directions: HOOPT, LOCKDOWN, `consistent`); `rc-drop-step-vs-jab` (USA Basketball's low drop step against the jab: USAB, `single_source`); `rc-jab-and-go-names` (the label names opposite exits in different sources: WOOTTEN, HYMAN against NBPA, `conflicting`) | Opus-A and GPT-B ledgers as cited above |
