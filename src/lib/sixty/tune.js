// SIXTY FEET: every number the duel runs on, in one place (the spec: scratchpad duel-spec.md §2, §3).
// The worker (live/src/sixtyRoom.js), the device (components/sixty) and the checks (scripts/sixty) all read these.
// Pure: no imports, no DOM. Change a number here and every side moves with it; from Phase 0 on, add, don't rename.
//
// Grades are the shared 0-11 scale (F 0 ... S 11). `g01(v) = v / 11` is how a grade becomes a 0-1 factor here.

// ── Version of the rules ─────────────────────────────────────────────────────
// Bumped whenever a number below changes what a pitch does: a booked game stores it, so an old replay is checked
// against the rules it was played under.
export const RULES_V = 2                 // 2: the turn-based duel (owner 12-16): one pick a side a pitch, no swing timing

// ── Match format ─────────────────────────────────────────────────────────────
export const INNINGS = 3                 // regulation: 3 innings, 3 outs a half (2 before the turn-based redo)
export const OUTS = 3
export const BALLS = 4
export const STRIKES = 3
export const XTRA_TWO_FROM = 5           // from the 5th inning the automatic runners are on first and second
// (extra innings before that: the automatic runner on second, the real MLB rule)

// ── Wall clock (ms) ──────────────────────────────────────────────────────────
export const T = {
  INTRO_MIN: 2600, INTRO_MAX: 3100,      // the intro card (client, before the first `open`), skippable
  HALF_BREAK: 2400,                      // the half-inning break: the role swap card, "TOP 2ND"
  WALK_UP: 500,                          // a new plate appearance: who's up, the quick count (WORKS IT TO 2-1)
  CALL_MS: 12000,                        // the pick clock, the same for both sides (7000 before the turn-based redo)
  LOCK_BEAT: 300,                        // both locked -> the pitch
  GO_LEAD: 350,                          // `go` = server now + this
  WINDUP: 700,                           // from `go` to the release
  RESOLVE_PAD: 270,                      // the resolve deadline: plate + min(rtt, SWING_LAG_CAP_MS) + this
  FROZEN_AFTER: 300,                     // a press this long after the plate is a take
  RES_BALL: 1000,                        // a ball or a called strike
  RES_WHIFF: 1400,                       // a whiff or a foul
  RES_OUT: 3000,                         // in play, out
  RES_HIT: 3600,                         // in play, a hit
  RES_HR: 5000,                          // a home run (the trot cut down)
  RES_STAMP: 200,                        // + a strikeout or walk stamp
  OVERLAP: 1400,                         // the next `open` goes out this much before the result beat ends (never
                                         // before the `result` itself): the call panel comes up while the canvas
                                         // finishes the umpire's call, a foul or the throw back in. The pitch clock
                                         // (CALL_MS) runs from the `open`
  AWAY_QUIET: 4000,                      // no message and no pong this long: AWAY, the CPU takes his calls
  AWAY_FORFEIT: 20000,                   // AWAY in one stretch this long: a leaver (forfeit)
  SHOW_MS: 20000,                        // no-show at the start -> the CPU, and a forfeit
  WALK_MS: 20000,                        // everyone gone -> a walkout
  BUILD: 240000,                         // the build clock (early start when both are done)
  CAP: 480000,                           // the wall clock: from 12 minutes of game, the game ends at the next fresh
                                         // inning (a full inning played, still level) on hits, then fewer strikeouts
  CAP_HARD: 570000,                      // ...and at 15 minutes it ends at once, whatever the inning (rules capIfDue)
  PING_EVERY: 2000,                      // the sp/spr RTT probes
}
export const SWING_LAG_CAP_MS = 200      // the most of a line's RTT the swing check makes up for
export const SWING_EARLY_SLACK = 40      // el - this <= A: it can't have reached the server before it was pressed
export const SWING_LATE_SLACK = 120      // A <= el + min(rtt, cap) + this
export const TIMEOUTS_AWAY = 3           // 3 pitch-clock timeouts in a row put him AWAY
export const CPU_SWING_SD = 60           // the AWAY bot's swing: ±60 ms timing spread

// ── The zone: the 3x3 cells and the chase spots ─────────────────────────────
// Metres at the plate (baseballModel ZONE: x -0.25..0.25, y 0.48..1.08). x < 0 is the third-base side (a right-handed
// hitter's inside). Cells are numbered 0-8, row by row from the top, x increasing: c0 up and on the third-base side,
// c4 the middle, c8 down and on the first-base side. Chase spots are relative to the hitter's hand (in: toward him).
export const CELL_X = [-0.167, 0, 0.167]
export const CELL_Y = [0.98, 0.78, 0.58]
export const CELLS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']
export const CHASE = ['up', 'down', 'in', 'away']
export const CHASE_AT = { up: { x: 0, y: 1.25 }, down: { x: 0, y: 0.31 }, side: 0.4, sideY: 0.74 }
export const PITCHOUT_AT = { x: 0.62, y: 1.05 }   // (away from the hitter: x × his hand)
export const EDGE_BAND = 0.03            // a take within ±this of the zone's edge is the umpire's call
export const FRAME_SWING = 0.24          // the pitching side's Fielding: +/-12% on an edge call (S/F)
export const DIS_SWING = 0.2             // the hitter's Discipline: +/-10% against it

// ── The pitcher ──────────────────────────────────────────────────────────────
export const PITCHES = ['FB', 'SL', 'CB', 'CH', 'CT']
export const PITCH_TRAIT = { SL: 'slider', CB: 'curveball', CH: 'changeup', CT: 'cutter' }
export const SHOW_ME = 2                 // no secondary pitch at all: a show-me changeup at C- (2)
export const SD_LO = 0.11, SD_HI = 0.035 // command: sd = lerp(SD_LO, SD_HI, CTL) (metres)
export const MAX_EFFORT = { fb: 1.5, other: 1.0, sd: 1.12, fatigue: 2 }   // MAX: +mph, sd ×, pitches of fatigue it costs
export const RELEASE = { perfect: { sd: 0.88, brk: 1.06 }, good: { sd: 1, brk: 1 }, poor: { sd: 1.12, brk: 0.94 } }
export const SLIDE_STEP_MPH = 1          // the slide step: -1 mph
export const FATIGUE = { from: [18, 45], mph: 0.25, sd: 0.02, mphCap: 3, sdCap: 0.3, stuffCap: 0.1 }   // per pitch past `from`
export const COMPOSURE = { press: 0.3, hr: 0.2, hrPitches: 3 }   // sd × (1 + press·(0.5 − CMP)) under pressure; after a HR
export const BREAK_FOOL = [0.1, 0.6]     // how much of the late break the barrel misses, by the pitch's stuff (see resolve)
export const STUFF_EV = 16               // and takes the life off the contact: ev − STUFF_EV·(q − 0.5) mph
export const STUFF_WIN = 0.8             // a pitch's stuff shrinks the timing window: × (1 − STUFF_WIN·(q − 0.5))

// ── The hitter ───────────────────────────────────────────────────────────────
export const REACH = [0.08, 0.18]        // the barrel's reach from the LOOK cell: lerp(REACH, REACH_W·CON + (1 − REACH_W)·VIS)
export const REACH_W = 0.5               // (Contact pulled toward B as in CONTACT_SPREAD; the spec had 0.7: Vision now carries half)
export const BARREL_SD = [0.075, 0.04]   // where the barrel really meets it: a miss around his read (m), F to S Contact; ×0.8 sat right
export const BARREL_R = 1.53             // × hitterOf's barrel radius (the duel's calibration: bands in scripts/sixty)
export const REACH_SAT = { right: 1.1, wrong: 0.85, any: 1 }
export const REACH_LOOK_ANY = 0.8
export const WIN_SAT = { right: 1.1, wrong: 0.8, any: 1 }
export const FOOL_SAT = 0.75             // sat on the right pitch: he misses only this much of its late break
export const FOOL_VIS = 0.4              // Vision reads the spin: the break he misses × (1 + FOOL_VIS·(0.5 − VIS))
export const CONTACT_SPREAD = 0.38       // Contact's grade into hitterOf, pulled toward B: 6 + CONTACT_SPREAD·(v − 6)
                                         // (the full spread made a D hitter strike out half the time; 0.5 made the
                                         // batter card outweigh the pitcher card: scripts/sixty/balance.mjs)
export const POWER_SPREAD = 0.7          // Power's grade into hitterOf's max exit velocity, the same way (balance)
export const WIN_MPH = 95                // the window × (WIN_MPH / his fastball's mph)^VEL_POW
export const VEL_POW = 4                 // (the spec had a straight 95/mph: velocity barely showed)
export const CLUTCH_SWING = 0.12         // ±12% on the window in leverage
export const SEQ = { speed: 6.5, speedWin: 0.88, level: 0.3, levelWin: 0.94, same: 0.15, sameWin: 1.12 }
export const FOUL_K = 0.55               // contact fouled off: FOUL_K × (1 − q)^1.2 of it (real swings: about half the contact is foul)
export const VISION_SAVE = 0.45          // with two strikes, a near miss (d 1.0-1.18) becomes a foul: +20% at S

// ── In play ──────────────────────────────────────────────────────────────────
export const EV_ADD = 13.6               // mph on every ball off the bat (with LOC_EV and STUFF_EV taking it back off)
export const LOC_EV = 14                 // a pitch on the black is hard to drive: ev − LOC_EV·(1 − centre) (centre 1 middle-middle, 0 at the edge)
export const HIT_BASE = 0.62             // × every in-play hit chance (the mini games' model runs a high BABIP; this sets MLB's)
export const DEF_HIT = 0.12              // hit chances × (1 − DEF_HIT·(FLD − 0.5))
export const DP_BASE = 0.5, DP_FLD = 0.25, DP_SPD = 0.15   // dp = 0.5 + 0.25·FLD − 0.15·(SPD − 0.5)
export const ARM_XB = 0.2                // Arm cuts the runners' extra-base rates by up to 20%
export const ARM_SF_M = 4                // and makes a sac fly need up to 4 m more
export const SPD_IFH = 0.1               // Speed: + up to 0.10 on a grounder's infield-hit chance
export const BSR_SEND = 0.15             // Baserunning: + up to 0.15 on the send rates

// ── Steals ───────────────────────────────────────────────────────────────────
// pSafe = base + spd·SPD + bsr·BSR − arm·ARM(def) − slide step − pitchout, clamped (base 0.55 in the spec: a B runner
// against a B arm was a coin flip, so stealing never paid; 0.62 makes him about 70%, about 52% into a slide step)
export const STEAL = { base: 0.62, spd: 0.25, bsr: 0.15, arm: 0.25, slide: 0.18, pitchout: 0.45, lo: 0.05, hi: 0.95 }

// ── Leverage ─────────────────────────────────────────────────────────────────
// a runner in scoring position, or the 2nd inning or later within 1 run
export const LEVERAGE = { inning: 2, within: 1 }

// ── Rating, booking, the weekly board ───────────────────────────────────────
export const RATING = { win: 20, loss: -12, shutout: 5, forfeit: -20, tie: 0 }
export const FARM_CAP = 3                // the 4th+ ranked game a day between the same two accounts moves the rating by 0
export const SXW_COINS = [3000, 1500, 1000]   // the weekly board's prizes (owner: the same pot as Blacktop's)
export const QUICK_DUEL_RANKED = false   // the optional real-player Quick Duel is unranked (owner, 12-15)

// ── Anti-cheat flags ─────────────────────────────────────────────────────────
export const FLAGS = { swings: 40, eSdMs: 6, perfectShare: 0.95 }

// ── Pace estimate (scripts/sixty/resolve-check.mjs uses these to estimate a match's length) ──
export const PACE = { callAvg: 4000 }    // a turn's picks: both lock in about 4 s (the slower of two 2-3 s picks)

// ── THE TURN-BASED DUEL (owner 12-16, RULES_V 2) ─────────────────────────────────
// One pitch is one turn: both sides pick in secret, the room reveals both and resolves the pitch at once. Nobody's
// timing counts: what the swing's timing used to decide is a seeded roll here, its spread set by the read.
// The reveal beats (ms, the result on screen before the next turn opens)
// (12-16, the screen agent: an ordinary pitch back to the next pick in about 2 s, a hit under 3; runs scoring hold it
// longer, run: each run that scores (up to two), on top of the play's own)
export const REVEAL = { take: 1600, swing: 1800, out: 2000, hit: 2600, hr: 3400, ibb: 1400, stamp: 200, run: 700 }
export const LOCK_BEAT = 250              // both locked -> the result
// The border around the zone, the off-the-plate spots a pitcher can aim at: the four sides and the four corners
// (in / away by the hitter's hand, as CHASE)
export const CORNERS = ['upin', 'upaway', 'downin', 'downaway']
export const BORDER = ['up', 'down', 'in', 'away', 'upin', 'upaway', 'downin', 'downaway']
export const CORNER_AT = { side: 0.36, up: 1.2, down: 0.36 }
// The stocks, per player per game: MAX EFFORT pitches and POWER swings
export const STOCK = { max: 5, power: 5 }
// MAX EFFORT on top of MAX_EFFORT's mph, sd and fatigue: its stuff (q) up this much
export const MAX_STUFF = 0.12
// A POWER swing in the duel: contactOf's 'power' swing (a smaller barrel zone and window, harder and higher) with
// these back on its zone and window, so on a right read it's a real weapon and on a wrong one a big miss
export const POWER_SWING = { R: 1.12, win: 1.12 }
// A POWER swing: the barrel's zone and the timing window smaller, the ball hit harder and higher (contactOf's 'power')
// The read sets the swing's timing: a seeded miss, ms, around square: sd by his Contact (F to S), by what he sat on
//   right: he sat on this pitch; any: SWING AWAY (no guess, set for a fastball a touch slower); wrong: another pitch
export const TIME_SD = { right: [26, 12], any: [40, 26], wrong: [42, 28] }
export const TIME_ADJUST = 0.55          // how much of the speed he expected he's still set for (sat FB, got CH: early)
export const HITTER_COUNT_SD = 0.9       // ahead in the count (2-0, 3-1, 2-1, 3-0): his timing spread × this
// The look: within this (m) of where the ball goes he's on the spot (SAT ON IT, with the right pitch)
export const NEAR = 0.13
// The swing decision once his pick is in: a guess swings at strikes, and at a strike far from his look on a pitch he
// wasn't sitting on he may freeze (FREEZE × (1 − VIS/2)); a ball draws a chase by his Discipline, how far off it is,
// the pitch's stuff and what he sat on
export const FREEZE = 0.2
export const AWAY_ZONE_SWING = 0.96
export const CHASE_P = { base: 0.7, dis: 0.6, off: 0.09, two: 1.35, satRight: 1.45, satWrong: 1.2, away: 1.6, stuff: 0.6 }
// A pitch thrown again and again gets easier to hit: past `free` this game, its stuff × (1 − per × extra), at most cap
export const FAMILIAR = { free: 5, per: 0.03, cap: 0.3 }
// QUICK COUNTS: each plate appearance opens at a count the at-bat has already reached (seeded from the room's secret,
// rules.js openPA). n pitches are skipped (QC.n: the chance of 0 to 5), each a ball with
//   ball + dis·(DIS − .5) + vis·(VIS − .5) − ctl·(CTL − .5) − stuff·(stuff − .5)
// and a strike otherwise; it never ends the at-bat (ball four is a strike, strike three a foul)
export const QC = { n: [0.03, 0.07, 0.15, 0.25, 0.28, 0.22], ball: 0.41, dis: 0.16, vis: 0.04, ctl: 0.16, stuff: 0.06 }

// ── Helpers ──────────────────────────────────────────────────────────────────
export const g01 = v => Math.max(0, Math.min(1, (Number(v) || 0) / 11))
