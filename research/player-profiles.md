# Player profiles: where the data comes from (Y26, Y27)

Research pass, 2026-11-28. Research only: nothing here is built yet. The aim is to find public sources for each matchup trait and for the body measurements a custom figure needs. Then this note maps two NBA players and a rec player onto a level scale. The only basketball claim in this pass is `rc-wingspan-blocks` in `research/claims.yaml`. Data sources go in the tables below, not in claims.

## Rule: agents never fetch NBA.com, stats.nba.com or Sports-Reference sites

**Agents never fetch NBA.com, stats.nba.com, or any Sports-Reference site (Basketball-Reference included).** Yao enters values from those sites by hand, and each value records the page it came from. This is the conservative answer to the agent-access question, and Yao can relax it.

Why:

- NBA.com's robots.txt disallows `ClaudeBot`, `anthropic-ai` and `Claude-Web` site-wide.
- Sports-Reference's terms (clause 5) bar using its content for "prompting, or instructing artificial intelligence models".

This pass fetched two player pages from each site before those terms were read. **Every value from those fetches has been removed from this note**, and nothing else here is built on them. In the worked example, those cells now say "Yao enters by hand from <source>".

Agents may use sources whose terms allow it:

- Peer-reviewed open-access papers on PMC.
- Press articles.
- The CDC.
- ANSUR II.
- Hupu, whose terms are unchecked, so its values stay flagged.

**Official combine data doesn't qualify.** The NBA publishes it only on NBA.com and stats.nba.com. The combine pages aren't on the robots.txt allow list for AI agents, and Section 9 of the terms applies to them. So agents get combine figures only where press coverage reprints them, credited to the NBA. Each outlet's own terms are unchecked.

This pass also read the NBA.com and Sports-Reference terms pages, the robots.txt and the stats FAQ, quoted in the license notes below. Later terms checks on those sites are Yao's too.

What the schema compares today (`schema/enums.ts`):

- **Five compared traits**, each `attacker_edge` / `even` / `defender_edge`: `quickness`, `size_length`, `strength`, `strong_hand_handle`, `weak_hand_handle`.
- **`shooting_threat`**, one of `none` / `streaky` / `reliable`, which belongs to the attacker alone.
- **Strong hand**, `left` / `right`, which the defender sees only when it's scouted (Y-4).

## What was read, and what wasn't

Read (page body fetched and read on 2026-11-28, unless marked):

- **Player pages:**
  - Basketball-Reference (`wembavi01`, `antetgi01`) and NBA.com player pages were fetched for both players. **Their values are discarded under the rule above.**
  - Hupu's Spurs roster page (`nba.hupu.com/players/victorwembanyama-251049.html`). The Giannis URL served the same Spurs roster.
- **Terms:**
  - Sports-Reference "Data use", "Bot traffic" and the Site Terms of Use.
  - NBA.com Terms of Use (section 9 read in full from the page HTML), NBA.com robots.txt, and the NBA.com stats FAQ.
  - Take-Two Terms of Service and the Cleaning the Glass home page.
- **Measurement articles:**
  - Giannis: ESPN's "most exceptional body" (Kevin Arnovitz with P3 Applied Sports Science, 2016) and Bleacher Report's piece on his max vertical reach (2015, from the Bucks).
  - Wembanyama: NBC Sports Bay Area on his official height (Spurs, 2023) and SI on his wingspan (2023).
  - Chinese: a 新浪体育 rookie profile of Wembanyama (2023, from 直播吧) and a 网易号 piece (2026).
- **Endpoint docs:** the `nba_api` README and the docs for its endpoints `draftcombineplayeranthro`, `draftcombinedrillresults`, `leaguedashptstats`, `synergyplaytypes` and `playerdashptshots`, plus its endpoint guide.
- **Baseline data:**
  - CDC FastStats body measurements (2021–2023).
  - The ANSUR II male data file (US Army, 2012, 4,082 men). The CSV was downloaded, and the means below were computed from it.
  - The OPEN Design Lab NHANES page.
- **Studies:**
  - Lockie et al. 2020 (*Int J Exerc Sci*): an NCAA team, plus the 2018–19 combine means.
  - García-Rubio et al. 2020 (*IJERPH*): 1999–2018 combine data against rookie-season stats.
  - Cui et al. 2019 (*Front Psychol*): 2000–2018 combine data, drafted and undrafted players.
  - Berkeley Sports Analytics "Hands up" (2021): wingspan against team defense.

Not read, and why:

| Source | Why | Effect |
| --- | --- | --- |
| NBA.com stats tables (`/stats/draft/combine-anthro`, `/stats/draft/combine-strength-agility`, tracking, play types) | The tables are drawn by JavaScript, so a fetch gets only the page shell. Also, robots.txt disallows `ClaudeBot`, `anthropic-ai` and `Claude-Web` site-wide | No tracking or play-type values for the worked example. The combine's columns come from the `nba_api` docs instead |
| `stats.nba.com/stats/draftcombineplayeranthro` (the JSON API) | Timed out twice. `nba_api` says stats.nba.com "does not respond to many cloud-hosting IP ranges" | Same as above |
| 2kratings.com (player pages and terms) | HTTP 403 to agents | No 2K values. The 2K proxy is described below but unchecked |
| 懂球帝 (`www.dongqiudi.com`) | HTTP 403. The mobile site is football only | None |
| Synergy (`synergysports.com`) | Redirects to Sportradar's team-sales page | It's a team product, confirmed. No consumer data |
| Second Spectrum (`secondspectrum.com`) | Redirects to a Genius Sports login | Team product. NBA.com's tracking stats are its public face |
| BBall Index | The page body is drawn by JavaScript (81 characters came back) | Its handle and defense grades are unchecked |
| SI Vault "The case for wingspan" (2012) | HTTP 404 | `rc-wingspan-blocks` rests on the two read studies |
| Sportskeeda and KSAT pages on Wembanyama's reach and hands | Not fetched: secondary, and they cite no measurement | His standing reach stays an estimate |
| ANSUR II summary report and memorandum (PDFs) | Saved as binary, with no text extracted | Means were computed from the CSV instead. ANSUR II's license wasn't read |

## Sources per trait

"Agents" means whether an agent in this repo can read the source. "Private" and "public" mean whether the terms allow the use in Yao's private build and in a public build (Y29). The license notes come after the tables.

### Compared traits

| Trait | Best public source | Other sources | How to get it | Agents | Private | Public | Gap and honest proxy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Quickness** | NBA Draft Combine drills: `LANE_AGILITY_TIME`, `MODIFIED_LANE_AGILITY_TIME`, `THREE_QUARTER_SPRINT`, plus vertical leaps | NBA.com tracking `SpeedDistance` (`AVG_SPEED`, `AVG_SPEED_OFF` and `_DEF`, from Second Spectrum). 2K speed, acceleration and lateral quickness (last resort) | Combine: the NBA.com stats page, or the JSON API through `nba_api` (`DraftCombineDrillResults`). Tracking: `LeagueDashPtStats` | No (agent rule). Yao reads them in a browser | Yes, with "a prominent attribution to NBA.com" | No: private non-commercial use only | The combine covers only players who attended it, and **neither Wembanyama nor Giannis did**. Average speed is effort and role, not burst. No public source measures first-step or lateral quickness. Proxy: default every NBA player to `nba` (level 4), and raise one to `nba_elite` only on a scouted reason Yao accepts. A rec player times their own ¾-court sprint against the combine mean (3.20 ± 0.09 s, Lockie 2020) |
| **Size / length** | Combine anthropometrics: `HEIGHT_WO_SHOES`, `WINGSPAN`, `STANDING_REACH`, `WEIGHT`, `HAND_LENGTH` and `HAND_WIDTH` | Listed height and weight on NBA.com, Basketball-Reference and Hupu. Team announcements and press measurements | As above (`DraftCombinePlayerAnthro`). Listed values are on plain HTML pages | Hupu: yes. NBA.com and Basketball-Reference: no (agent rule) | Yes (facts, with attribution) | Facts can be stated with attribution. NBA.com's table can't be republished | Standing reach is the best single number for a 1v1 contest, and it's **missing for both players**: no combine, and no team published one. Proxy: reach ≈ 1.33 × barefoot height (2018–19 combine means: reach 2.61 m, height 1.96 m, from Lockie 2020), flagged `derived` |
| **Strength** | None measures it. The combine bench press (185 lb reps) is in `DraftCombineDrillResults`, but it's old and sparse | Weight and BMI. Free-throw rate and and-ones (Basketball-Reference shooting pages). Post-up points per possession (NBA.com play types, from Synergy). 2K strength (last resort) | Basketball-Reference HTML. NBA.com as above | No (agent rule) | Yes | Facts only | **No good public source.** Proxy: weight on its frame, plus free-throw rate for NBA players. Default NBA players to level 4 and raise only with both (heavy for his height and a top free-throw rate). Mass isn't strength, so this stays flagged |
| **Strong-hand handle** | None is per hand. The closest are NBA.com play types (isolation and pick-and-roll ball handler: frequency, points per possession, turnover rate), drives (from Second Spectrum) and dribble-count shooting splits | Basketball-Reference turnover rate and usage. 2K ball handle (last resort). BBall Index grades (paid, unread) | NBA.com: `SynergyPlayTypes`, `LeagueDashPtStats` (Drives) and `PlayerDashPtShots` (`DribbleShooting`) | No (agent rule) | Yes, NBA.com private use only | No | **No public data splits ball handling by hand.** Searching the `nba_api` docs found no hand, left/right or drive-direction field. Proxy: use the play-type numbers as an overall handle, and treat it as the strong-hand handle |
| **Weak-hand handle** | **None** | Film only: Yao tags a player's drives by hand, for example on 20 clips | Video (League Pass, YouTube highlights). Agents can't read video | No | Yao's own notes: yes | Yao's notes: yes | **No public source at all.** Proxy: default to one level below the strong-hand handle, flagged `default`, until Yao's film tags replace it. This is the trait Y16 rests on, so profiles should show when it's a default |

### Attacker-only values

| Value | Best public source | How to get it | Agents | Private | Public | Gap and honest proxy |
| --- | --- | --- | --- | --- | --- | --- |
| **Shooting threat** (`none` / `streaky` / `reliable`) | Basketball-Reference: 3P%, 3PA per game, FT% (season and career) | Player page HTML | No (agent rule): Yao enters by hand | Yes, with attribution | Facts with attribution. See the AI clause below | Good data. Pull-up shooting (NBA.com `PullUpShot`) fits a 1v1 at the top better, but it's NBA.com only. FT% is a stable read on touch |
| **Strong hand** (`left` / `right`) | Basketball-Reference's "Shoots:" field | Player page HTML | No (agent rule): Yao enters by hand | Yes | Facts | The shooting hand isn't always the dribbling hand. Nothing public gives a dominant dribble hand. Proxy: the shooting hand, flagged, until Yao checks film |

### Body measurements for the figure (Y27)

| Measurement | Best source | Wembanyama | Giannis | Rec baseline |
| --- | --- | --- | --- | --- |
| Height | Combine `HEIGHT_WO_SHOES`. Otherwise team or league listings | Spurs official 7'3½" / 222 cm barefoot (2023, via NBC). Hupu roster 2.18 m (older). Current listing: Yao enters by hand from NBA.com or Basketball-Reference | 6'11" / 211 cm, shoes not stated (ESPN 2016; Bleacher Report 2015). 6'8½" on draft day 2013 (Bucks GM, in ESPN 2016). Current listing: Yao enters by hand from NBA.com or Basketball-Reference | 175 cm (CDC, US men 20+, 2021–23: 68.9 in). ANSUR II men: 175.6 cm |
| Wingspan | Combine `WINGSPAN` | ~8'0" / 244 cm, **reported, unofficial** (ESPN via SI and NBC 2023; 新浪 "臂展 2米44") | 7'3" / 221 cm (ESPN with P3, 2016). 7'4" / 224 cm (the Bucks via Bleacher Report, 2015) | 181 cm (ANSUR II span mean; span/stature 1.033) |
| Standing reach | Combine `STANDING_REACH` | **None published.** 网易号 2026 says 3.11 m with no source (`counts: false`). Derived: 2.95 m (1.33 × 222 cm) | **None published.** Derived: 2.81 m (1.33 × 211 cm, the press height; shoes not stated). Max vertical reach 12'2" / 3.71 m (the Bucks, 2015) | Derived: 2.28 m (1.30 × 175.6 cm; NCAA team ratio 2.50 / 1.93 in Lockie 2020) |
| Weight | Combine `WEIGHT`, listings | Hupu 104 kg; 新浪 2023 103 kg / 229 lb (older). Current listing: Yao enters by hand from NBA.com or Basketball-Reference | 222 lb / 101 kg in 2015–16 (ESPN 2016, out of date). Current listing: Yao enters by hand from NBA.com or Basketball-Reference | 90.3 kg (CDC, general population, not rec players). ANSUR II men: 85.5 kg |
| Shoulder width | **No basketball source.** ANSUR II has `biacromialbreadth` and `bideltoidbreadth` for soldiers | Derived: ~53 cm (biacromial 0.237 × 222 cm) | Derived: ~50 cm (0.237 × 211 cm) | 41.6 cm biacromial, 51.0 cm bideltoid (ANSUR II means) |
| Hand span and length | Combine `HAND_WIDTH` and `HAND_LENGTH` (two separate measures) | Not read | **Span** 12 in, measured thumb tip to pinky tip (ESPN with P3, 2016). Length unknown | Not needed for ball-and-stick figures |

The ANSUR ratios come from soldiers, not elite long-limbed athletes, so the shoulder estimates for NBA players are the weakest numbers here. The figure can scale them, but they shouldn't be shown as measured.

## Terms and license notes

All terms text was read on 2026-11-28. This is a reading of the terms, not legal advice. Y29 says build first and check licensing later, so these notes only record what each source says.

| Source | What it says | Private build | Public build |
| --- | --- | --- | --- |
| **NBA.com** (Terms section 9, "NBA Statistics") | Use needs "a prominent attribution to NBA.com". Statistics "may only be used, displayed, or published for legitimate news reporting or private, non-commercial purposes". Not "in connection with any fantasy game or other commercial product". Not in any product that "features a database … of comprehensive, regularly updated statistics" without "express prior consent". Section 1 bars republishing "Basketball Content" without written permission. The stats FAQ: "not available for download for either academic or personal use" | Yes, with attribution, for viewing. A downloaded data file conflicts with the FAQ | **Red flag.** A public app isn't news reporting, and a product (Y5) is commercial |
| **NBA.com robots.txt** | `Disallow: /` for `ClaudeBot`, `anthropic-ai`, `Claude-Web`, `GPTBot` and others. It allows only a few paths (`/players`, `/player/*profile$`, game pages) | **Red flag for agents.** This pass fetched two `/player/<id>/<name>` pages before reading robots.txt. Those paths aren't on the allow list. Their values are discarded, and agents no longer fetch NBA.com (rule at the top) | Same |
| **Sports-Reference** (Terms clause 5, "Data use", "Bot traffic") | Clause 5 welcomes "sharing, using, modifying, repackaging, or publishing data found on individual SRL webpages … whether for commercial or non-commercial purposes", if SRL is credited. It bars a competing database and harmful automated access. It also bars using content "for purposes of training, fine-tuning, prompting, or instructing artificial intelligence models". The data-use page says not to "create websites or tools based on data you scrape". No more than 20 requests a minute, or a block "for up to a day". "Facts cannot be copyrighted" | Hand-entered facts with credit: yes. **Red flag: agents reading pages into a model is arguably "prompting" an AI model**, which this pass did for two pages. Their values are discarded, and agents no longer fetch Sports-Reference sites (rule at the top) | Facts with credit look allowed. Scraping into a tool does not |
| **`nba_api`** (Python wrapper) | The code is MIT. The data "is subject to the NBA.com Terms of Use" | Same as NBA.com | Same as NBA.com |
| **Synergy, Second Spectrum** | Sold to teams and leagues through sales. No consumer tier | No access | No access |
| **Cleaning the Glass** | $5 a month or $50 a year. "Feel free to use any stats from this site in articles, on podcasts, or on social media, as long as you say where you got them from" | Paid, with attribution | The terms page wasn't read. Articles and social media are allowed; an app isn't mentioned |
| **NBA 2K / Take-Two** | The license is for "personal, non-commercial enjoyment". It bars copying, distributing or commercializing the content without written terms, and using content to train or supply generative AI tools. 2kratings.com returns HTTP 403 | Proxy only, and flagged. Doubtful | **Red flag.** No |
| **Hupu** | Footer: "Copyright by 虎扑JRs & 虎扑". The 服务协议 wasn't read | Its facts are the same as the US listings | Unchecked |
| **CDC, NHANES** | US federal data | Yes | Very likely yes. The CDC reuse statement wasn't read |
| **ANSUR II** | "Made available publicly in 2017". No license is stated on the OPEN Design Lab page | Yes | Probably (US Army survey). Unverified |
| **Player names and likeness** | Not researched. A public build naming real players may need group licensing rights (for players, usually the NBPA). Logged for Y29's licensing check | n/a | **Open question** |

## What's missing, in short

- **No good public source:**
  - **Weak-hand handle:** nothing public at all.
  - **Strength:** no measure. Weight and free-throw rate are proxies.
  - **Quickness:** a measure only for combine attendees, and neither worked-example player attended.
  - **Strong-hand handle:** no per-hand data. Play types are an overall proxy.
- **Partly there:**
  - **Standing reach and wingspan** for players who skipped the combine: only press figures, or a value derived from height.
  - **Shoulder width:** no basketball source at all.
- **Good:** shooting threat and the shooting hand (Basketball-Reference, entered by Yao by hand), and height and weight (every listing; NBA.com and Basketball-Reference by hand).

## Proposed level scale

Each profile stores a level per trait. A matchup's edge is computed by comparing two profiles. Raw measurements live in a separate data file with sources; knowledge never holds a number for a trait (no `speed: 87`).

**Five levels per compared trait:**

| Level | Name | Who |
| --- | --- | --- |
| 1 | `rec_low` | Below-average pickup player |
| 2 | `rec` | An average rec or pickup regular: the baseline |
| 3 | `amateur_high` | Strong college or semi-pro player, the best player at the park |
| 4 | `nba` | NBA rotation player: **the default for any NBA player** |
| 5 | `nba_elite` | Roughly the top tenth of the NBA at that trait |

**Edges.** For each compared trait, `d = attacker level − defender level`:

| `d` | Edge |
| --- | --- |
| 0 | `even` |
| +1 or −1 | `attacker_edge` or `defender_edge` |
| +2 or more, −2 or less | **big edge**: the same edge, applied as **two tier steps** |

R11 already lets shifts stack and clamp. So the simplest big edge is the engine applying that trait's shift twice, with no new knowledge. The other option is an `Edge` enum with `big_attacker_edge` and `big_defender_edge`, which is a schema change. That's a decision for Yao.

**Why two steps is where it kicks in.** A rec player against any NBA player is at least two levels apart on every physical trait. So with the default NBA level alone, every rec-vs-NBA matchup is a big edge, and the odds drop hard (Y26) without anyone hand-tuning a player. NBA-vs-NBA matchups mostly land on `even` or one-step edges, which keeps an NBA matchup from looking like a rec mismatch.

**The handle edge needs a defender side.** A handle edge compares the attacker's handle with the defender's hands, so each profile also needs a defender level for ball pressure. The proxy is steal rate (Basketball-Reference STL%) or NBA.com deflections. The default is level 4 for NBA players.

**Shooting threat stays absolute** (`none` / `streaky` / `reliable`). A proposed mapping, kept in a data-side tool and never in knowledge:

| Value | 3P% | FT% |
| --- | --- | --- |
| `reliable` | .350 or better, on volume | .800 or better |
| `streaky` | .300 to .349 | .700 to .799 |
| `none` | below .300 | below .700 |

Rec players set their own. A rec `reliable` and an NBA `reliable` look the same here, which is open question 3.

**Mapping raw data to levels** (thresholds live in the data file, never in knowledge):

| Trait | Raw data | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- | --- | --- | --- |
| `size_length` | Standing reach | under 2.20 m | 2.20 to 2.34 m | 2.35 to 2.54 m | 2.55 to 2.79 m | 2.80 m or more |

Checks against the reach thresholds:

- The rec baseline (2.28 m) is level 2.
- The NCAA team's backcourt (2.41 m) is level 3 and its frontcourt (2.62 m) is level 4.
- The combine mean (2.61 m) is level 4.
- Level 5 starts about 1.5 SD above the combine mean.

Quickness, strength and handles have no public scale. They take the defaults (NBA 4, rec 2) and move only on evidence Yao accepts.

## Worked example

Values found, where each came from, and the level each maps to. `D` means derived, `def` means a default with no data, and `R` means reported but unofficial.

| Trait or value | Wembanyama | Level | Giannis | Level | Rec baseline | Level |
| --- | --- | --- | --- | --- | --- | --- |
| Quickness | No combine. Tracking not read | 4 `nba` (def) | No combine. Tracking not read. Yao may argue for 5 | 4 `nba` (def) | — | 2 `rec` |
| Size / length | Reach ~2.95 m (D). Wingspan 244 cm (R). Height 222 cm barefoot (Spurs 2023) | 5 `nba_elite` | Reach ~2.81 m (D). Wingspan 221–224 cm. Height 211 cm (press, 2015–16) | 5 `nba_elite` (just over the line) | Reach 2.28 m (D). Span 181 cm | 2 `rec` |
| Strength | Weight: Yao enters by hand from NBA.com or Basketball-Reference (Hupu: 104 kg on 222 cm, older) | 4 `nba` (def) | Weight and free-throw rate: Yao enters by hand from NBA.com or Basketball-Reference | 4 `nba` (def). The rule raises him to 5 only if both inputs back it | 85–90 kg | 2 `rec` |
| Strong-hand handle | Play types not read | 4 `nba` (def) | Play types not read | 4 `nba` (def) | — | 2 `rec` |
| Weak-hand handle | No source | 3 (def: strong − 1) | No source | 3 (def: strong − 1) | — | 1 (def: strong − 1) |
| Ball pressure (defender side) | STL% not read | 4 (def) | STL% not read | 4 (def) | — | 2 |
| Shooting threat | Yao enters by hand from Basketball-Reference (3P%, 3PA, FT%) | Yao maps it with the thresholds above | Yao enters by hand from Basketball-Reference (3P%, 3PA, FT%) | Yao maps it with the thresholds above | Yao sets | `streaky` (def) |
| Strong hand | Yao enters by hand from Basketball-Reference ("Shoots:") | proxy | Yao enters by hand from Basketball-Reference ("Shoots:") | proxy | Yao sets | — |

**Edges this produces:**

| Trait | Rec attacks, Wembanyama defends | Rec attacks, Giannis defends | Giannis attacks, Wembanyama defends |
| --- | --- | --- | --- |
| Quickness | 2 v 4: **big defender edge** | **big defender edge** | 4 v 4: even |
| Size / length | 2 v 5: **big defender edge** | **big defender edge** | 5 v 5: even |
| Strength | 2 v 4: **big defender edge** | 2 v 4: **big defender edge** | 4 v 4: even (until Yao's inputs) |
| Strong-hand handle | 2 v 4: **big defender edge** | **big defender edge** | 4 v 4: even |
| Weak-hand handle | 1 v 4: **big defender edge** | **big defender edge** | 3 v 4: defender edge |

The rec-vs-NBA columns are big defender edges on all five traits, which is the gap Y26 asks for. Giannis against Wembanyama is even on every trait except the weak hand, on defaults alone. It becomes strength against length only if Yao's weight and free-throw inputs put Giannis at level 5. Shooting threat stays blank until Yao enters it.

## Questions for Yao (logged here; this task can't edit `DECISIONS.md`)

1. **Big edge:** should it be the engine applying the shift twice (no schema change), or new `Edge` values (schema v3 or later)?
2. **Handle edges:** profiles need a defender-side ball-pressure level. Add it as a profile field?
3. **Shooting threat:** keep it absolute with 3 values, or move it to 5 levels so a rec `reliable` and an NBA `reliable` differ?
4. **NBA defaults:** quickness and handles default to level 4 for every NBA player. Who raises a player to 5, and on what evidence?
5. **Agent access:** answered for now with the conservative default, the rule at the top. Agents never fetch NBA.com, stats.nba.com or Sports-Reference sites, and Yao enters their values by hand. Yao can relax it.
