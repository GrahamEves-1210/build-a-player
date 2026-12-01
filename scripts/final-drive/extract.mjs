// nflverse play-by-play → Final Drive's situations and calibration tables (src/lib/finalDrive/calib.js, src/data/final-drives.js)
//   1. download nflverse's play_by_play_<year>.csv.gz (2021-2026) and players.csv into one folder
//   2. node scripts/final-drive/extract.mjs <that folder>          → <folder>/calib.json, <folder>/sits.json
//   3. node scripts/final-drive/build-data.mjs <that folder>       → the two data files
// Data: nflverse (play-by-play CC BY 4.0; FTN charting CC BY-SA 4.0)
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
const D = process.argv[2] || 'nflverse'
const SEASONS = [2021, 2022, 2023, 2024, 2025, 2026]

function parseLine(s) {
  const out = []; let i = 0, cur = '', q = false
  for (; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur); return out
}
// players → position
const PLAYERS = new Map()
{
  const lines = readFileSync(`${D}/players.csv`, 'utf8').split('\n'); const h = parseLine(lines[0]); const ix = Object.fromEntries(h.map((k, i) => [k, i]))
  for (const l of lines.slice(1)) { if (!l) continue; const r = parseLine(l); PLAYERS.set(r[ix.gsis_id], { pos: r[ix.position], name: r[ix.display_name], num: r[ix.jersey_number] || '' }) }
}
const num = v => (v === '' || v === 'NA' ? null : +v)
const quant = (arr, k = 24) => { if (!arr.length) return []; const a = arr.slice().sort((x, y) => x - y); return Array.from({ length: k + 1 }, (_, i) => a[Math.min(a.length - 1, Math.round(i / k * (a.length - 1)))]) }

// ── accumulators
const A = { pass: {}, drop: { n: 0, sack: 0, scr: 0, sackY: [], scrY: [], sackFum: 0, scrOob: 0 }, run: {}, fg: {}, xp: [0, 0], two: [0, 0], punt: [], clock: { hurry: [], huddle: [], milk: [], spike: [], kneel: [] }, tend: {}, fourth: {}, twoRate: {}, coach: {}, toUse: {} }
const bump = (o, k, f) => (o[k] ??= f())
const SIT = []

function passClass(air) { return air == null ? null : air <= 0 ? 'screen' : air <= 9 ? 'quick' : air <= 19 ? 'mid' : 'deep' }
function runClass(loc, gap, qb, ytg) {
  if (qb) return ytg <= 2 && loc === 'middle' ? 'sneak' : 'qb'
  if (loc === 'middle') return 'middle'
  return gap === 'end' ? 'outside' : gap === 'tackle' ? 'tackle' : gap === 'guard' ? 'inside' : 'inside'
}
const ytgBin = y => (y <= 2 ? 0 : y <= 6 ? 1 : y <= 10 ? 2 : 3)
const sgn = d => (d < 0 ? 'T' : d === 0 ? 'E' : 'L')
const tBin = t => (t <= 120 ? 0 : 1)

async function season(y) {
  const rl = createInterface({ input: createReadStream(`${D}/pbp_${y}.csv.gz`).pipe(createGunzip()), crlfDelay: Infinity })
  let H = null, ix = null, game = null, rows = []
  const flush = () => { if (rows.length) doGame(rows, ix, y); rows = [] }
  for await (const line of rl) {
    if (!H) { H = parseLine(line); ix = Object.fromEntries(H.map((k, i) => [k, i])); continue }
    const r = parseLine(line)
    if (r[ix.game_id] !== game) { flush(); game = r[ix.game_id] }
    rows.push(r)
  }
  flush()
}

function doGame(rows, ix, y) {
  const g = k => r => r[ix[k]]
  const get = (r, k) => r[ix[k]]
  const N = (r, k) => num(r[ix[k]])
  const plays = rows.filter(r => get(r, 'play_type') && get(r, 'play_type') !== 'NA')
  // receivers per team in this game
  const tgt = {}
  for (const r of plays) {
    const t = get(r, 'posteam'); const id = get(r, 'receiver_player_id'); const rid = get(r, 'rusher_player_id')
    if (id && id !== 'NA') { const o = bump(bump(tgt, t, () => ({})), id, () => ({ n: 0, ru: 0, name: get(r, 'receiver_player_name') })); o.n++ }
    if (rid && rid !== 'NA') { const o = bump(bump(tgt, t, () => ({})), rid, () => ({ n: 0, ru: 0, name: get(r, 'rusher_player_name') })); o.ru++ }
  }
  // the defense that played: everyone the stat crew credited, by team
  const dfn = {}, pas = {}
  const DCOLS = ['solo_tackle_1_player_id', 'solo_tackle_2_player_id', 'assist_tackle_1_player_id', 'assist_tackle_2_player_id', 'pass_defense_1_player_id', 'sack_player_id', 'half_sack_1_player_id', 'qb_hit_1_player_id', 'interception_player_id', 'tackle_for_loss_1_player_id']
  for (const r of plays) {
    const dt = get(r, 'defteam'), pt = get(r, 'posteam')
    for (const c of DCOLS) { const id = ix[c] != null ? r[ix[c]] : null; if (id && id !== 'NA') { const o = bump(bump(dfn, dt, () => ({})), id, () => ({ n: 0 })); o.n++ } }
    const qid = get(r, 'passer_player_id'); if (qid && qid !== 'NA') { const o = bump(bump(pas, pt, () => ({})), qid, () => ({ n: 0 })); o.n++ }
  }
  const kitOf = team => {
    const P = id => PLAYERS.get(id) || { pos: '', name: '', num: '' }
    const nm = id => short(P(id).name.replace(/^(\S)\S*\s+/, '$1.'))
    const qbId = Object.entries(pas[team] || {}).sort((a, b) => b[1].n - a[1].n)[0]?.[0]
    const off = Object.entries(tgt[team] || {}).map(([id, o]) => ({ id, ...o, pos: P(id).pos }))
    const rbId = off.filter(p => p.pos === 'RB' || p.pos === 'FB').sort((a, b) => (b.ru + b.n) - (a.ru + a.n))[0]?.id
    const recs = off.filter(p => ['WR', 'TE'].includes(p.pos)).sort((a, b) => b.n - a.n).slice(0, 4).map(p => [nm(p.id), p.pos, P(p.id).num])
    const ds = Object.entries(dfn[team] || {}).map(([id, o]) => ({ id, n: o.n, pos: P(id).pos })).sort((a, b) => b.n - a.n)
    const grp = { dl: ['DE', 'DT', 'NT', 'DL'], lb: ['OLB', 'ILB', 'MLB', 'LB'], cb: ['CB', 'DB'], s: ['SS', 'FS', 'S', 'SAF'] }
    const want = { dl: 4, lb: 3, cb: 3, s: 2 }, def = []
    for (const g of ['dl', 'lb', 'cb', 's']) {
      const got = ds.filter(d => grp[g].includes(d.pos)).slice(0, want[g])
      for (let i = 0; i < want[g]; i++) def.push(got[i] ? [nm(got[i].id), g, P(got[i].id).num] : null)
    }
    return { qb: qbId ? [nm(qbId), P(qbId).num] : null, rb: rbId ? [nm(rbId), P(rbId).num] : null, rec: recs, def }
  }
  const qbs = new Set(plays.map(r => get(r, 'passer_player_id')).filter(x => x && x !== 'NA' && PLAYERS.get(x)?.pos === 'QB'))
  for (let i = 0; i < plays.length; i++) {
    const r = plays[i], pt = get(r, 'play_type')
    const qtr = N(r, 'qtr'), gsr = N(r, 'game_seconds_remaining'), hsr = N(r, 'half_seconds_remaining')
    const down = N(r, 'down'), ytg = N(r, 'ydstogo'), yl = N(r, 'yardline_100'), diff = N(r, 'score_differential')
    const yds = N(r, 'yards_gained')
    const late = qtr === 4 && gsr <= 300 && diff != null && Math.abs(diff) <= 16
    const pen = get(r, 'penalty') === '1'
    // ── calibration
    if (!pen && pt === 'pass' && get(r, 'qb_spike') !== '1') {
      A.drop.n++
      if (get(r, 'sack') === '1') { A.drop.sack++; A.drop.sackY.push(yds); if (get(r, 'fumble_lost') === '1') A.drop.sackFum++ }
      else if (get(r, 'qb_scramble') === '1') { A.drop.scr++; A.drop.scrY.push(yds); if (get(r, 'out_of_bounds') === '1') A.drop.scrOob++ }
      else {
        const cls = passClass(N(r, 'air_yards')), loc = get(r, 'pass_location')
        if (cls && loc && loc !== 'NA') {
          const o = bump(A.pass, cls + ':' + loc, () => ({ n: 0, c: 0, int: 0, y: [], oob: 0, fum: 0, yl60: 0 }))
          o.n++
          if (get(r, 'interception') === '1') o.int++
          if (get(r, 'complete_pass') === '1') { o.c++; if (yl >= 60) o.y.push(yds); if (get(r, 'out_of_bounds') === '1') o.oob++; if (get(r, 'fumble_lost') === '1') o.fum++ }
        }
      }
    }
    if (!pen && pt === 'run' && get(r, 'qb_scramble') === '1') { A.drop.n++; A.drop.scr++; A.drop.scrY.push(yds); if (get(r, 'out_of_bounds') === '1') A.drop.scrOob++ }
    if (!pen && pt === 'run' && get(r, 'qb_kneel') !== '1' && get(r, 'qb_scramble') !== '1') {
      const rid = get(r, 'rusher_player_id'); const isQb = qbs.has(rid) || PLAYERS.get(rid)?.pos === 'QB'
      const cls = runClass(get(r, 'run_location'), get(r, 'run_gap'), isQb, ytg)
      const o = bump(A.run, cls, () => ({ n: 0, y: [], oob: 0, fum: 0, conv: 0, short: 0 }))
      o.n++; if (yl >= 40) o.y.push(yds); if (get(r, 'out_of_bounds') === '1') o.oob++; if (get(r, 'fumble_lost') === '1') o.fum++
      if (ytg <= 2) { o.short++; if (yds >= ytg) o.conv++ }
    }
    if (pt === 'field_goal') { const d = N(r, 'kick_distance'); const o = bump(A.fg, Math.min(65, Math.floor(d / 3) * 3), () => [0, 0]); o[0]++; if (get(r, 'field_goal_result') === 'made') o[1]++ }
    if (pt === 'extra_point') { A.xp[0]++; if (get(r, 'extra_point_result') === 'good') A.xp[1]++ }
    if (get(r, 'two_point_conv_result') && get(r, 'two_point_conv_result') !== 'NA') { A.two[0]++; if (get(r, 'two_point_conv_result') === 'success') A.two[1]++ }
    if (pt === 'punt' && yl >= 45 && !pen) A.punt.push([yl, N(r, 'kick_distance'), yds])
    // clock: snap to snap with the clock running
    const nx = plays[i + 1]
    if (nx && qtr === 4 && N(nx, 'qtr') === 4 && gsr <= 360 && gsr > 130 + 0 && get(r, 'timeout') !== '1' && get(nx, 'timeout') !== '1' && !pen && get(nx, 'penalty') !== '1' && get(r, 'out_of_bounds') !== '1'
      && ((pt === 'run' && get(r, 'qb_kneel') !== '1') || (pt === 'pass' && get(r, 'complete_pass') === '1')) && get(r, 'touchdown') !== '1' && get(r, 'fumble_lost') !== '1' && get(r, 'interception') !== '1'
      && get(nx, 'posteam') === get(r, 'posteam') && ['run', 'pass'].includes(get(nx, 'play_type'))) {
      const dt = gsr - N(nx, 'game_seconds_remaining')
      if (dt > 0 && dt < 60 && N(nx, 'game_seconds_remaining') > 120) {
        if (diff < 0 && get(nx, 'no_huddle') === '1') A.clock.hurry.push(dt)
        else if (diff < 0) A.clock.huddle.push(dt)
        else if (diff > 0) A.clock.milk.push(dt)
      }
    }
    if (nx && qtr === 4 && get(nx, 'qb_spike') === '1' && get(r, 'timeout') !== '1' && !pen && pt !== 'no_play' && get(r, 'out_of_bounds') !== '1' && get(r, 'incomplete_pass') !== '1') {
      const dt = gsr - N(nx, 'game_seconds_remaining'); if (dt >= 0 && dt < 40) A.clock.spike.push(dt)
    }
    // ── NFL play-callers' tendencies, late in close games
    if (late && down && ['pass', 'run', 'field_goal', 'punt', 'qb_kneel', 'qb_spike'].includes(pt) && !pen) {
      const key = `${down}|${ytgBin(ytg)}|${sgn(diff)}|${tBin(gsr)}`
      const o = bump(A.tend, key, () => ({ n: 0, pass: 0, run: 0, spike: 0, kneel: 0, fg: 0, punt: 0, deep: 0, passes: 0, pcls: {}, rcls: {}, ploc: {}, rloc: {} }))
      o.n++
      const kneel = get(r, 'qb_kneel') === '1', spike = get(r, 'qb_spike') === '1'
      if (kneel) o.kneel++
      else if (spike) o.spike++
      else if (pt === 'field_goal') o.fg++
      else if (pt === 'punt') o.punt++
      else if (pt === 'pass') {
        o.pass++
        const cls = passClass(N(r, 'air_yards')); if (cls) { o.passes++; o.pcls[cls] = (o.pcls[cls] || 0) + 1; if (cls === 'deep') o.deep++; const loc = get(r, 'pass_location'); if (loc !== 'NA') o.ploc[loc] = (o.ploc[loc] || 0) + 1 }
      } else if (pt === 'run') {
        o.run++
        const rid = get(r, 'rusher_player_id'); const isQb = qbs.has(rid) || PLAYERS.get(rid)?.pos === 'QB'
        const cls = runClass(get(r, 'run_location'), get(r, 'run_gap'), isQb, ytg); o.rcls[cls] = (o.rcls[cls] || 0) + 1
      }
      if (down === 4) {
        const k4 = `${Math.min(9, Math.floor(yl / 10))}|${ytgBin(ytg)}|${sgn(diff)}|${tBin(gsr)}`
        const f = bump(A.fourth, k4, () => ({ n: 0, go: 0, fg: 0, punt: 0 }))
        f.n++; if (pt === 'field_goal') f.fg++; else if (pt === 'punt') f.punt++; else f.go++
      }
      // coaches
      const home = get(r, 'posteam') === get(r, 'home_team')
      const coach = get(r, home ? 'home_coach' : 'away_coach')
      const c = bump(A.coach, coach, () => ({ plays: [], teams: new Set(), from: y, to: y }))
      c.teams.add(get(r, 'posteam')); c.from = Math.min(c.from, y); c.to = Math.max(c.to, y)
      const call = kneel || spike ? null : pt === 'pass' ? 'pass' : pt === 'run' ? 'run' : pt
      c.plays.push({ key, k4: down === 4 ? `${Math.min(9, Math.floor(yl / 10))}|${ytgBin(ytg)}|${sgn(diff)}|${tBin(gsr)}` : null, call, deep: pt === 'pass' ? passClass(N(r, 'air_yards')) === 'deep' : null })
    }
    // two-point tries: by the margin after the touchdown, late
    if (get(r, 'two_point_conv_result') !== 'NA' && get(r, 'two_point_conv_result') || pt === 'extra_point') {
      if (qtr === 4 && gsr <= 600) {
        const d = diff  // posteam diff at the try (after the 6)
        const o = bump(A.twoRate, String(Math.max(-16, Math.min(16, d))), () => [0, 0]); o[0]++; if (pt !== 'extra_point') o[1]++
        const home = get(r, 'posteam') === get(r, 'home_team')
        const coach = get(r, home ? 'home_coach' : 'away_coach')
        const c = bump(A.coach, coach, () => ({ plays: [], teams: new Set(), from: y, to: y }))
        c.plays.push({ two: pt !== 'extra_point', d })
      }
    }
  }
  // ── situations: drives that start in the fourth quarter with the game in reach
  const seen = new Set()
  for (let i = 0; i < plays.length; i++) {
    const r = plays[i]
    const pt = get(r, 'play_type'); if (!['pass', 'run'].includes(pt)) continue
    const fd = get(r, 'fixed_drive'); const pos = get(r, 'posteam')
    if (seen.has(fd)) continue
    seen.add(fd)
    const qtr = N(r, 'qtr'), gsr = N(r, 'game_seconds_remaining'), diff = N(r, 'score_differential'), down = N(r, 'down')
    if (qtr !== 4 || down !== 1 || gsr > 300 || gsr < 25 || diff < -8 || diff > 8) continue
    // the drive's first snap; it must open the drive (no penalty-replayed first snaps)
    const prev = plays[i - 1]
    if (prev && get(prev, 'fixed_drive') === fd) continue
    const home = pos === get(r, 'home_team')
    const t = tgt[pos] || {}
    const people = Object.entries(t).map(([id, o]) => ({ id, ...o, pos: PLAYERS.get(id)?.pos || '' }))
    const rb = people.filter(p => p.pos === 'RB' || p.pos === 'FB').sort((a, b) => (b.ru + b.n) - (a.ru + a.n))[0]
    const rec = people.filter(p => ['WR', 'TE'].includes(p.pos)).sort((a, b) => b.n - a.n).slice(0, 4)
    const passer = PLAYERS.get(get(r, 'passer_player_id'))?.name
    const drivePlays = plays.filter(x => get(x, 'fixed_drive') === fd && ['pass', 'run'].includes(get(x, 'play_type')))
    const first = drivePlays[0]
    const firstCall = get(first, 'qb_kneel') === '1' ? 'kneel' : get(first, 'qb_spike') === '1' ? 'spike' : get(first, 'play_type') === 'pass' ? (passClass(N(first, 'air_yards')) || 'pass') : 'run'
    SIT.push({
      id: get(r, 'game_id') + '#' + get(r, 'play_id'), season: y, week: N(r, 'week'), type: get(r, 'season_type'), date: get(r, 'game_date'),
      home: get(r, 'home_team'), away: get(r, 'away_team'), pos, score: [N(r, 'posteam_score'), N(r, 'defteam_score')], clock: gsr,
      yl: N(r, 'yardline_100'), to: [N(r, 'posteam_timeouts_remaining'), N(r, 'defteam_timeouts_remaining')],
      coach: get(r, home ? 'home_coach' : 'away_coach'), oppCoach: get(r, home ? 'away_coach' : 'home_coach'),
      result: get(r, 'fixed_drive_result'), final: [N(r, 'home_score'), N(r, 'away_score')], spread: N(r, 'spread_line'), roof: get(r, 'roof'),
      firstCall, qb: passer || null, rb: rb ? short(rb.name) : null, rec: rec.map(p => [short(p.name), p.pos]),
      div: get(r, 'div_game') === '1',
      kit: [kitOf(pos), kitOf(get(r, 'defteam'))],
    })
  }
}
const short = n => (n || '').replace(/^([A-Z][a-z]*)\.(?=\S)/, '$1. ')

for (const y of SEASONS) { await season(y); console.error('season', y, SIT.length) }

// ── summaries
const pass = Object.fromEntries(Object.entries(A.pass).map(([k, o]) => [k, { n: o.n, comp: +(o.c / o.n).toFixed(4), int: +(o.int / o.n).toFixed(4), oob: +(o.oob / Math.max(1, o.c)).toFixed(4), fum: +(o.fum / Math.max(1, o.c)).toFixed(4), y: quant(o.y) }]))
const run = Object.fromEntries(Object.entries(A.run).map(([k, o]) => [k, { n: o.n, oob: +(o.oob / o.n).toFixed(4), fum: +(o.fum / o.n).toFixed(4), conv: +(o.conv / Math.max(1, o.short)).toFixed(3), y: quant(o.y) }]))
const drop = { n: A.drop.n, sack: +(A.drop.sack / A.drop.n).toFixed(4), scr: +(A.drop.scr / A.drop.n).toFixed(4), sackFum: +(A.drop.sackFum / A.drop.sack).toFixed(4), scrOob: +(A.drop.scrOob / A.drop.scr).toFixed(4), sackY: quant(A.drop.sackY), scrY: quant(A.drop.scrY) }
const fg = Object.fromEntries(Object.entries(A.fg).map(([k, [n, m]]) => [k, [n, +(m / n).toFixed(3)]]))
const med = a => quant(a, 10)
const clock = Object.fromEntries(Object.entries(A.clock).map(([k, a]) => [k, { n: a.length, q: med(a) }]))
const punt = { n: A.punt.length, net: quant(A.punt.map(p => p[1] - p[2]), 10), gross: quant(A.punt.map(p => p[1]), 10) }
const tend = Object.fromEntries(Object.entries(A.tend).filter(([, o]) => o.n >= 8))
// coaches: tendencies against the league's in the same spots
const rate = (o, k) => o ? o[k] / Math.max(1, o.n) : 0
const coachRows = []
const twoExp = d => { const o = A.twoRate[String(Math.max(-16, Math.min(16, d)))]; return o ? o[1] / o[0] : 0.1 }
for (const [name, c] of Object.entries(A.coach)) {
  if (!name || name === 'NA') continue
  const acc = { pass: [0, 0], deep: [0, 0], go: [0, 0], two: [0, 0] }
  for (const p of c.plays) {
    if (p.two != null) { acc.two[0] += (p.two ? 1 : 0) - twoExp(p.d); acc.two[1]++; continue }
    const o = A.tend[p.key]
    if (p.call === 'pass' || p.call === 'run') { const e = o ? o.pass / Math.max(1, o.pass + o.run) : 0.5; acc.pass[0] += (p.call === 'pass' ? 1 : 0) - e; acc.pass[1]++ }
    if (p.call === 'pass' && p.deep != null) { const e = o ? o.deep / Math.max(1, o.passes) : 0.15; acc.deep[0] += (p.deep ? 1 : 0) - e; acc.deep[1]++ }
    if (p.k4) { const f = A.fourth[p.k4]; const e = f ? f.go / f.n : 0.3; acc.go[0] += (p.call === 'pass' || p.call === 'run' ? 1 : 0) - e; acc.go[1]++ }
  }
  const n = c.plays.length
  coachRows.push({ name, n, teams: [...c.teams], from: c.from, to: c.to, d: Object.fromEntries(Object.entries(acc).map(([k, [s, m]]) => [k, [s / (m + 1), m]])) })
}
const keep = coachRows.filter(c => c.n >= 120)
const spread = {}
for (const k of ['pass', 'deep', 'go', 'two']) { const v = keep.map(c => c.d[k][0]); const mu = v.reduce((a, b) => a + b, 0) / v.length; spread[k] = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1 }
const coaches = keep.map(c => ({ name: c.name, teams: c.teams, from: c.from, to: c.to, n: c.n, z: Object.fromEntries(Object.entries(c.d).map(([k, [v]]) => [k, +(v / spread[k]).toFixed(3)])) }))

writeFileSync(D + '/calib.json', JSON.stringify({ pass, run, drop, fg, xp: +(A.xp[1] / A.xp[0]).toFixed(4), two: +(A.two[1] / A.two[0]).toFixed(4), punt, clock, tend, fourth: A.fourth, twoRate: A.twoRate, spread, coaches }, null, 0))
writeFileSync(D + '/sits.json', JSON.stringify(SIT))
console.error('done', SIT.length, 'coaches', coaches.length)
