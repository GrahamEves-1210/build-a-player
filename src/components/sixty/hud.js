// SIXTY FEET: the broadcast graphics, on the sharp layer over the ballpark (stage.js). Everything here reads the
// stage's state and the clock; nothing is kept. The score bug (both usernames, the inning, the bases, the count, the
// outs, the pitch count, the connection tags), the pitch clock as a thin ring round the bug, the pitch tracker, the
// radar, the spin picked up at the read point, the umpire's call and the broadcaster's line, THE CALL reveal, the
// walk-up bug, the stamps, the half-inning card and the final.
import { clamp, lerp, easeOut, text, rr, DISPLAY, LABEL, GOOD, BAD, GOLD } from '../../lib/mg/kit.js'
import { P, PLATE_Z, ZONE, pitchPath } from '../../lib/mg/baseball.js'
import { T, CELLS, INNINGS } from '../../lib/sixty/tune.js'
import { batSeat, pitSeat, handOf } from '../../lib/sixty/rules.js'
import { PITCH_LOOK, readOf } from './stage.js'

const INK = 'rgba(6,9,13,.88)'
const DIM = 'rgba(242,242,238,.72)'
export const ordinal = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] ?? 'TH'}`
const up = s => String(s ?? '').toUpperCase()
const short = (s, n = 10) => { const u = up(s); return u.length > n ? `${u.slice(0, n - 1)}.` : u }

// the cell a call named, in the hitter's own words (in: toward him): UP-IN, DOWN-AWAY, MIDDLE...
export function cellWords(cell, hand = 1) {
  const i = CELLS.indexOf(cell)
  if (i < 0) return { up: 'UP', down: 'DOWN', in: 'IN', away: 'AWAY', ANY: 'ANYWHERE' }[cell] ?? 'MIDDLE'
  const row = ['UP', 'MIDDLE', 'DOWN'][Math.floor(i / 3)], cx = [-1, 0, 1][i % 3]
  const col = cx === 0 ? null : cx * hand < 0 ? 'IN' : 'AWAY'
  if (!col) return row === 'MIDDLE' ? 'MIDDLE' : row
  return row === 'MIDDLE' ? col : `${row}-${col}`
}
// where it went against where he aimed it: "MISSED UP", "MISSED AWAY", or on the mark
export function missWords(aim, to, hand = 1) {
  if (!aim || !to) return ''
  const dx = to.x - aim.x, dy = to.y - aim.y
  if (Math.hypot(dx, dy) < 0.07) return 'ON THE MARK'
  const big = Math.max(Math.abs(dx), Math.abs(dy)), cut = Math.min(0.07, big * 0.6)
  const v = Math.abs(dy) >= cut ? (dy > 0 ? 'UP' : 'DOWN') : '', h = Math.abs(dx) >= cut ? (dx * hand < 0 ? 'IN' : 'AWAY') : ''
  return `MISSED ${[v, h].filter(Boolean).join('-AND-')}`
}
export const pitchName = t => PITCH_LOOK[t]?.name ?? 'FASTBALL'

// today's line for the walk-up bug: "1-FOR-2, A DOUBLE", "FIRST TIME UP"
export function todayLine(b) {
  if (!b || !b.pa) return 'FIRST TIME UP TODAY'
  const bits = [`${b.h}-FOR-${b.ab}`]
  const n = (k, one, many) => (k === 1 ? one : k > 1 ? `${k} ${many}` : null)
  for (const x of [n(b.hr, 'A HOME RUN', 'HOME RUNS'), n(b.b3, 'A TRIPLE', 'TRIPLES'), n(b.b2, 'A DOUBLE', 'DOUBLES'), n(b.bb, 'A WALK', 'WALKS'), n(b.rbi, 'AN RBI', 'RBI')]) if (x) bits.push(x)
  return bits.join(', ')
}

export function drawHud(ctx, st, view, now, o = {}) {
  const s = st.s
  if (!s) return
  const { w } = view
  const r = st.r, p = st.p, ui = st.ui ?? {}
  const role = st.roleOf()
  const C = st.camKind === 'bat' ? st.C : null
  // the strike zone over the plate, the hitter's reticle or the pitcher's target, the pitch's break, the meter
  if (C && !(r && r.res.kind === 'play' && now >= r.at) && !st.halfCard && !st.fin) {
    zoneHud(ctx, st, C, now)
    if (role === 'bat' && ui.aim) reticle(ctx, st, C, now, ui)
    if (role === 'pit' && ui.aim) pitcherAim(ctx, st, C, now, ui)
  }
  // (the turn screen's TV: the score bug and the call are the page's own, ScoreBug and the lower third)
  if (!o.tv) scoreBug(ctx, st, view, now, o)
  // the spin, picked up at the read point (the hitter's own screen)
  if (role === 'bat' && C && p && !r && now >= p.rel) {
    const f = (now - p.rel) / p.path.T
    if (f >= readOf(s, ui.sit, p.type) && f < 1.1) {
      const a = P(C, 0, ZONE.y1 + 0.2, PLATE_Z), info = PITCH_LOOK[p.type]
      if (a?.ok) { ctx.font = `16px ${LABEL}`; const tw = ctx.measureText(info.name).width + 26; ctx.fillStyle = INK; rr(ctx, a.x - tw / 2, a.y - 12, tw, 24, 3); ctx.fill(); ctx.fillStyle = info.col; ctx.fillRect(a.x - tw / 2, a.y - 12, 3, 24); text(ctx, info.name, a.x + 1, a.y, { font: LABEL, size: 16, track: 1 }) }
    }
  }
  // the walk-up bug: who's up, and his day so far
  if (st.win && !r && !p && s.count.b === 0 && s.count.s === 0 && st.walkUpAt != null && now - st.walkUpAt < T.WALK_UP + 900) walkUp(ctx, st, view, now - st.walkUpAt)
  if (r && now >= r.at && !o.tv) resultHud(ctx, st, view, now, r, o.tv)
  stamp(ctx, st, view, now)
  if (st.halfCard) halfCard(ctx, st, view, now)
  if (st.fin) finalCard(ctx, st, view, now)
}

// ── The zone, the reticle, the target ────────────────────────────────────────
const at = (C, x, y) => P(C, x, y, PLATE_Z)
function zoneHud(ctx, st, C, now) {
  const a = at(C, ZONE.x0, ZONE.y1), b = at(C, ZONE.x1, ZONE.y0)
  if (!a.ok || !b.ok) return
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = a.y, y1 = b.y
  // the book on this hitter (the pitcher's screen): where he's whiffed (blue) and where he's hit it hard (red)
  if (st.roleOf() === 'pit' && st.bookCells) for (let c = 0; c < 9; c++) {
    const v = st.bookCells[c]
    if (!v) continue
    const X = c % 3, cy = Math.floor(c / 3)
    ctx.fillStyle = v > 0 ? `rgba(200,16,46,${Math.min(0.32, 0.12 + v * 0.08)})` : `rgba(60,120,210,${Math.min(0.3, 0.1 - v * 0.07)})`
    ctx.fillRect(lerp(x0, x1, X / 3), lerp(y0, y1, cy / 3), (x1 - x0) / 3, (y1 - y0) / 3)
  }
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 4; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
  ctx.strokeStyle = 'rgba(244,244,236,.92)'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
  ctx.strokeStyle = 'rgba(244,244,236,.2)'; ctx.lineWidth = 1; ctx.beginPath()
  for (let k = 1; k < 3; k++) { const x = lerp(x0, x1, k / 3), y = lerp(y0, y1, k / 3); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.moveTo(x0, y); ctx.lineTo(x1, y) }
  ctx.stroke()
  // this plate appearance's pitches where they crossed, numbered, in their colours (once the next one's coming)
  for (const q of st.pitches) {
    const pt = at(C, q.to.x, q.to.y)
    if (!pt.ok) continue
    ctx.globalAlpha = 0.85
    ctx.fillStyle = '#0b0c0e'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 7, 0, 6.2832); ctx.fill()
    ctx.fillStyle = PITCH_LOOK[q.type]?.col ?? '#f2f2ee'; ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.8, 0, 6.2832); ctx.fill()
    text(ctx, String(q.n), pt.x, pt.y + 0.5, { font: LABEL, size: 10, color: '#0b0c0e' })
    ctx.globalAlpha = 1
  }
}
// The hitter's reticle (the barrel he's putting on it): an oval about the size of his reach, following his thumb 1:1;
// it settles on one of the nine spots, his LOOK. Locked (gold) once the pitch is on its way.
function reticle(ctx, st, C, now, ui) {
  const c = at(C, ui.aim.x, ui.aim.y), e = at(C, ui.aim.x + 0.1, ui.aim.y)
  if (!c.ok) return
  const rx = Math.abs(e.x - c.x), ry = rx * 0.92, locked = !!ui.locked
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, 6.2832); ctx.stroke()
  ctx.lineWidth = 2.4; ctx.strokeStyle = locked ? GOLD : '#f4f4ec'; ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, 6.2832); ctx.stroke()
  ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(c.x - rx * 0.5, c.y); ctx.lineTo(c.x - rx * 0.18, c.y); ctx.moveTo(c.x + rx * 0.18, c.y); ctx.lineTo(c.x + rx * 0.5, c.y); ctx.stroke()
  ctx.fillStyle = locked ? GOLD : '#f4f4ec'; ctx.beginPath(); ctx.arc(c.x, c.y, 2.4, 0, 6.2832); ctx.fill()
  // what he's sitting on, small under the oval
  if (ui.sit && ui.sit !== 'ANY' && !st.r) text(ctx, `SITTING ${pitchName(ui.sit)}`, c.x, c.y + ry + 13, { font: LABEL, size: 14, track: 1, color: PITCH_LOOK[ui.sit]?.col ?? '#fff' })
}
// The pitcher's target (a ball marker, inside the zone or off the plate) and the chosen pitch's path to it with its late
// break, from his hand; the meter beside the zone while he delivers, and the ring closing on the target for the release
function pitcherAim(ctx, st, C, now, ui) {
  const t = at(C, ui.aim.x, ui.aim.y)
  if (!t.ok) return
  const look = PITCH_LOOK[ui.type] ?? PITCH_LOOK.FB
  if (ui.shape && !ui.locked) {
    // the break: dots along the flight, the last third bending
    const path = { ...ui.shape, to: { x: ui.aim.x, y: ui.aim.y } }
    for (let i = 1; i <= 16; i++) {
      const f = i / 16, q = pitchPath(path, f), pt = P(C, q.x, q.y, q.z)
      if (!pt.ok) continue
      const rr0 = 1.2 + f * 2.6
      ctx.globalAlpha = 0.35 + 0.6 * f
      ctx.fillStyle = '#0b0c0e'; ctx.fillRect(Math.round(pt.x - rr0 - 1), Math.round(pt.y - rr0 - 1), Math.round(rr0 * 2 + 2), Math.round(rr0 * 2 + 2))
      ctx.fillStyle = look.col; ctx.fillRect(Math.round(pt.x - rr0), Math.round(pt.y - rr0), Math.round(rr0 * 2), Math.round(rr0 * 2))
    }
    ctx.globalAlpha = 1
  }
  if (!ui.locked) {
    // the marker: a ball, ringed in the pitch's colour
    const R = Math.max(8, Math.abs(at(C, ui.aim.x + 0.037, ui.aim.y).x - t.x) * 1.15)
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.arc(t.x, t.y, R + 5, 0, 6.2832); ctx.stroke()
    ctx.lineWidth = 2.4; ctx.strokeStyle = look.col; ctx.beginPath(); ctx.arc(t.x, t.y, R + 5, 0, 6.2832); ctx.stroke()
    ctx.fillStyle = '#f6f4ec'; ctx.beginPath(); ctx.arc(t.x, t.y, R * 0.55, 0, 6.2832); ctx.fill()
    ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(t.x - R * 0.2, t.y, R * 0.42, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(t.x + R * 0.2, t.y, R * 0.42, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke()
    // the ring for the release, closing on the target
    const m = ui.meter
    if (m?.phase === 'ring') {
      const k = clamp((m.closeAt - now) / m.ringMs, 0, 1)
      ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(t.x, t.y, R + 6 + k * 46, 0, 6.2832); ctx.stroke()
    }
  }
  // the meter: a bar beside the zone, filling as he holds; the green band is a clean release, past the line is MAX
  const m = ui.meter
  if (m && m.phase !== 'idle' && !(m.phase === 'done' && now - m.doneAt > 900)) {
    // (on the side away from the hitter, so it never covers him)
    const away = handOf(st.s) > 0 ? ZONE.x1 : ZONE.x0
    const zr = at(C, away, ZONE.y1), zb = at(C, away, ZONE.y0), W = 12
    const X = handOf(st.s) > 0 ? zr.x + 18 : zr.x - 18 - W, Y0 = zr.y - 26, H = zb.y - zr.y + 26
    const top = m.max, fill = m.phase === 'hold' ? (now - m.at) / m.fillMs : m.fill
    const yOf = v => Y0 + H * (1 - v / top)
    ctx.fillStyle = 'rgba(6,9,13,.86)'; rr(ctx, X - 4, Y0 - 4, W + 8, H + 8, 4); ctx.fill()
    ctx.fillStyle = 'rgba(200,16,46,.5)'; ctx.fillRect(X, Y0, W, yOf(1) - Y0)
    ctx.fillStyle = 'rgba(98,226,159,.55)'; ctx.fillRect(X, yOf(m.band[1]), W, yOf(m.band[0]) - yOf(m.band[1]))
    ctx.fillStyle = fill >= 1 ? '#ff5a48' : '#f2f2ee'; ctx.fillRect(X + 3, yOf(Math.min(top, fill)), W - 6, Y0 + H - yOf(Math.min(top, fill)))
    ctx.fillStyle = '#ff5a48'; ctx.fillRect(X - 3, yOf(1) - 1, W + 6, 2)
    text(ctx, 'MAX', X + W / 2, Y0 - 12, { font: LABEL, size: 13, color: '#ff8a7a', track: 1 })
    if (m.word) text(ctx, m.word, X + W / 2, Y0 + H + 16, { font: LABEL, size: 13, color: m.word === 'PERFECT' ? GOLD : '#f2f2ee', track: 1 })
  }
}

// ── The score bug ────────────────────────────────────────────────────────────
function scoreBug(ctx, st, view, now, o) {
  const s = st.s, x0 = 8, y = 8, w = 214, hh = 40
  ctx.fillStyle = INK; rr(ctx, x0, y, w, hh, 4); ctx.fill()
  const away = 1 - s.home
  const rows = [away, s.home]
  const B = batSeat(s)
  rows.forEach((seat, i) => {
    const ry = y + 4 + i * 16.5
    ctx.fillStyle = st.colorOf?.(seat) ?? '#39424c'; ctx.fillRect(x0 + 4, ry, 4, 15)
    text(ctx, short(st.names?.[seat], 10), x0 + 13, ry + 8, { font: LABEL, size: 15, align: 'left', track: 0.6, color: seat === B && s.phase === 'play' ? '#ffffff' : DIM })
    text(ctx, String(s.score[seat]), x0 + 100, ry + 8.5, { font: DISPLAY, size: 15, align: 'right' })
    // (a small light: that side has made his call for this pitch)
    if (st.ui?.ready?.[seat]) { ctx.fillStyle = GOOD; ctx.beginPath(); ctx.arc(x0 + 83, ry + 7.5, 3, 0, 6.2832); ctx.fill() }
  })
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x0 + 106, y + 5, 1, hh - 10)
  // the inning: an arrow up for the top
  const ix = x0 + 117, iy = y + hh / 2
  ctx.fillStyle = GOLD; ctx.beginPath()
  if (s.half === 1) { ctx.moveTo(ix - 4, iy + 1); ctx.lineTo(ix + 4, iy + 1); ctx.lineTo(ix, iy + 6) } else { ctx.moveTo(ix - 4, iy - 1); ctx.lineTo(ix + 4, iy - 1); ctx.lineTo(ix, iy - 6) }
  ctx.fill()
  text(ctx, String(s.inning), ix + 11, iy + 0.5, { font: DISPLAY, size: 15 })
  // the bases
  const bx = x0 + 152, by = y + hh / 2 + 1
  for (const [i, dx, dy] of [[1, 0, -7.5], [0, 7.5, 0], [2, -7.5, 0]]) {
    ctx.save(); ctx.translate(bx + dx, by + dy); ctx.rotate(Math.PI / 4)
    ctx.fillStyle = s.bases[i] ? GOLD : 'rgba(255,255,255,.16)'; ctx.fillRect(-4.2, -4.2, 8.4, 8.4)
    ctx.restore()
  }
  // the count, the outs, the pitch count
  text(ctx, `${Math.min(3, s.count.b)}-${Math.min(2, s.count.s)}`, x0 + 188, y + 12, { font: DISPLAY, size: 15 })
  for (let i = 0; i < 2; i++) { ctx.fillStyle = i < s.outs ? '#f2f2ee' : 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x0 + 183 + i * 10, y + 29, 3.2, 0, 6.2832); ctx.fill() }
  // under it: the pitcher's pitch count, the connection tags (only WEAK and RECONNECTING take a colour)
  const Pt = pitSeat(s)
  const sub = [`${s.pitches[Pt]} ${s.pitches[Pt] === 1 ? 'PITCH' : 'PITCHES'}`]
  ctx.font = `13px ${LABEL}`
  ctx.fillStyle = 'rgba(6,9,13,.72)'; rr(ctx, x0, y + hh + 2, ctx.measureText(sub.join('  ')).width + 18, 15, 3); ctx.fill()
  text(ctx, sub.join('  '), x0 + 6, y + hh + 10, { font: LABEL, size: 13, align: 'left', color: DIM, track: 0.8 })
  // (only a line in trouble gets a tag: WEAK, AWAY while the CPU covers his calls, RECONNECTING)
  if (o.net) {
    let nx = x0 + 92
    for (const seat of [away, s.home]) {
      const q = o.net[seat]
      if (!q || q === 'good' || q === 'excellent') continue
      const word = q === 'reconnecting' ? 'RECONNECTING' : q === 'away' ? 'AWAY' : up(q), bad = true
      ctx.font = `13px ${LABEL}`
      const tw = ctx.measureText(`${short(st.names?.[seat], 8)} ${word}`).width + 12
      ctx.fillStyle = bad ? 'rgba(200,16,46,.85)' : 'rgba(6,9,13,.7)'; rr(ctx, nx, y + hh + 2, tw, 15, 3); ctx.fill()
      text(ctx, `${short(st.names?.[seat], 8)} ${word}`, nx + 6, y + hh + 10, { font: LABEL, size: 13, align: 'left', track: 0.5, color: bad ? '#fff' : DIM })
      nx += tw + 4
    }
  }
  // the pitch clock: a thin ring round the bug, running down
  if (st.win && st.until && !st.p) {
    const left = clamp((st.until - now) / T.CALL_MS, 0, 1)
    if (left > 0) {
      const per = 2 * (w + hh)
      ctx.save()
      ctx.strokeStyle = left > 0.43 ? 'rgba(242,242,238,.85)' : left > 0.2 ? GOLD : BAD; ctx.lineWidth = 2
      ctx.setLineDash([per * left, per]); ctx.lineDashOffset = 0
      ctx.beginPath(); ctx.moveTo(x0 + w / 2, y - 1); ctx.lineTo(x0 + w + 1, y - 1); ctx.lineTo(x0 + w + 1, y + hh + 1); ctx.lineTo(x0 - 1, y + hh + 1); ctx.lineTo(x0 - 1, y - 1); ctx.closePath(); ctx.stroke()
      ctx.restore()
    }
  }
}

function walkUp(ctx, st, view, a) {
  const s = st.s, B = batSeat(s), y = 70
  const k = easeOut(clamp(a / 220, 0, 1)) * (1 - clamp((a - T.WALK_UP - 500) / 300, 0, 1))
  if (k <= 0) return
  ctx.globalAlpha = k
  const w = 250, x = 8 - (1 - k) * 30
  ctx.fillStyle = INK; rr(ctx, x, y, w, 42, 4); ctx.fill()
  ctx.fillStyle = st.colorOf?.(B) ?? GOLD; ctx.fillRect(x, y, 4, 42)
  text(ctx, `${short(st.names?.[B], 12)} AT THE PLATE`, x + 12, y + 13, { font: DISPLAY, size: 15, align: 'left' })
  text(ctx, todayLine(s.box.bat[B]), x + 12, y + 31, { font: LABEL, size: 14, align: 'left', color: DIM, track: 0.8 })
  ctx.globalAlpha = 1
}

// ── The result: the umpire's call or the play, the broadcaster's line, THE CALL ────────
export function resultWord(r) {
  const { res, before, after } = r
  const ended = after && before && after.pa > before.pa
  const k = res.kind
  if (k === 'ibb') return { word: 'INTENTIONAL WALK', good: null }
  if (k === 'ball') return ended ? { word: 'BALL FOUR', good: true } : { word: 'BALL', good: true }
  if (k === 'strike') return ended ? { word: 'STRIKE THREE', good: false, looking: true } : { word: res.edge ? 'CALLED STRIKE, ON THE BLACK' : 'CALLED STRIKE', good: false }
  if (k === 'whiff') return ended ? { word: 'STRUCK OUT SWINGING', good: false } : { word: 'SWINGING STRIKE', good: false }
  if (k === 'foul') return { word: res.contact?.tip ? 'FOUL TIP' : 'FOUL BALL', good: null }
  const pl = res.play
  return { word: pl?.word ?? 'IN PLAY', good: !pl?.out || (pl?.runs ?? 0) > 0 }
}
// One broadcast card per pitch, up top under the score bug: the call (or nothing, when a stamp says it bigger), the
// broadcaster's line or the pitch and its speed (with the exit velocity on a ball in play), and THE CALL underneath
function resultHud(ctx, st, view, now, r, tv = false) {
  const { w } = view, a = now - r.at, res = r.res
  if (a > r.beat + 200) return
  const hand = handOf(r.before), rw = resultWord(r), pl = res.play
  const wordAt = res.kind === 'play' ? (pl?.kind === 'HR' ? 700 : 1000) : res.kind === 'foul' ? 150 : 200
  if (a < Math.min(wordAt, 500)) return
  const stamped = stampOf(r)
  const k = easeOut(clamp((a - Math.min(wordAt, 500)) / 180, 0, 1))
  const line = pl?.call || (res.steal && !res.steal.hitAndRun ? res.steal.call : '') || ''
  const ev = res.contact && res.kind === 'play' && res.contact.ev ? `${Math.round(res.contact.ev)} MPH OFF THE BAT${pl?.dist && !['GO', 'DP', 'FC'].includes(pl.kind) ? `, ${Math.round(pl.dist / 0.3048)} FT` : ''}` : ''
  const sub = line ? up(line) : r.pitchType && r.mph ? `${pitchName(r.pitchType)}, ${Math.round(r.mph)} MPH` : ''
  const showWord = !stamped && a >= wordAt
  // (the turn screen's TV: the call and the line as a lower third; the cards themselves show on the board)
  const call = !tv && r.call?.pit && r.call?.bat && res.kind !== 'ibb'
  const x = 8, ww = w - 16
  const rows = (showWord ? 30 : 0) + (sub ? 20 : 0) + (ev && showWord ? 18 : 0) + (call ? 40 : 0)
  if (!rows) return
  const y = tv ? view.h - rows - 18 : 70
  ctx.globalAlpha = k
  ctx.fillStyle = INK; rr(ctx, x, y, ww, rows + 10, 5); ctx.fill()
  let yy = y + 6
  if (showWord) {
    ctx.fillStyle = rw.good === true ? GOOD : rw.good === false ? '#f2f2ee' : GOLD; ctx.fillRect(x, yy, 4, 26)
    text(ctx, rw.word, x + 14, yy + 14, { font: DISPLAY, size: 22, align: 'left' })
    yy += 30
  }
  if (sub) { text(ctx, clip(ctx, sub, ww - 28, 14), x + 14, yy + 9, { font: LABEL, size: 14, align: 'left', track: 0.8, color: '#f2f2ee' }); yy += 20 }
  if (ev && showWord) { text(ctx, ev, x + 14, yy + 8, { font: LABEL, size: 14, align: 'left', track: 0.8, color: 'rgba(242,242,238,.7)' }); yy += 18 }
  if (call) theCall(ctx, st, view, r, hand, x, yy)
  ctx.globalAlpha = 1
}
function clip(ctx, str, max, size) {
  ctx.font = `${size}px ${LABEL}`
  let t = str
  while (ctx.measureText(t).width > max && t.length > 8) t = t.slice(0, -2)
  return t === str ? t : `${t.trim()}`
}
function subLine(ctx, w, y, str) {
  ctx.font = `14px ${LABEL}`
  let t = str
  while (ctx.measureText(t).width > w - 40 && t.length > 8) t = `${t.slice(0, -2)}`
  const tw = Math.min(w - 16, ctx.measureText(t).width + 22)
  ctx.fillStyle = 'rgba(6,9,13,.8)'; rr(ctx, w / 2 - tw / 2, y - 11, tw, 22, 3); ctx.fill()
  text(ctx, t, w / 2, y + 0.5, { font: LABEL, size: 14, track: 0.8, color: '#f2f2ee' })
}
function theCall(ctx, st, view, r, hand, x, y) {
  const c = r.call, res = r.res
  const Bs = batSeat(r.before), Ps = pitSeat(r.before)
  const sat = c.bat.sit === 'ANY' ? 'SAT ON NOTHING' : `SAT ${pitchName(c.bat.sit)}`
  const look = c.bat.look === 'ANY' ? 'LOOKED ANYWHERE' : `LOOKED ${cellWords(c.bat.look, hand)}`
  const thrown = r.pitchType ?? c.pit.type
  const aimW = c.pit.pitchout ? 'PITCHOUT' : cellWords(c.pit.target, hand)
  const miss = missWords(res.aim, res.to, hand)
  const guessType = c.bat.sit !== 'ANY' && c.bat.sit === thrown
  const guessSpot = c.bat.look !== 'ANY' && c.bat.look === c.pit.target
  const row = (yy, who, a1, hit1, a2, hit2, col) => {
    ctx.fillStyle = col; ctx.fillRect(x + 14, yy - 6, 3, 12)
    let cx = x + 22
    const seg = (t, hit) => { text(ctx, t, cx, yy, { font: LABEL, size: 13, align: 'left', track: 0.6, color: hit ? GOOD : '#f2f2ee' }); ctx.font = `13px ${LABEL}`; cx += ctx.measureText(t).width + t.length * 0.6 + 7 }
    seg(short(who, 9), false); seg(a1, hit1); seg('·', false); seg(a2, hit2)
  }
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x + 10, y - 1, view.w - 36, 1)
  row(y + 11, st.names?.[Bs], sat, guessType, look, guessSpot, st.colorOf?.(Bs) ?? '#fff')
  row(y + 29, st.names?.[Ps], `THREW ${pitchName(thrown)}`, false, `${aimW}${miss && miss !== 'ON THE MARK' ? `, ${miss}` : miss ? ', ON THE MARK' : ''}`, false, st.colorOf?.(Ps) ?? '#fff')
}

// ── Stamps ───────────────────────────────────────────────────────────────────
// a big K (backwards when he was caught looking), WALK, HOME RUN, DOUBLE PLAY, STOLEN BASE, CAUGHT STEALING
function stampOf(r) {
  const { res, before, after } = r, ended = after && before && after.pa > before.pa
  if (ended && (res.kind === 'strike' || res.kind === 'whiff' || res.kind === 'ball')) return true
  if (res.kind === 'play' && (res.play?.kind === 'HR' || res.play?.kind === 'DP')) return true
  return !!(res.steal && !res.steal.hitAndRun)
}
function stamp(ctx, st, view, now) {
  const r = st.r
  if (!r) return
  const { res, before, after } = r, ended = after && before && after.pa > before.pa
  let word = null, good = null, at = 380, sub = null
  if (ended && (res.kind === 'strike' || res.kind === 'whiff')) { word = 'K'; good = false; sub = after.phase === 'over' ? (after.box.pit[pitSeat(before)].h === 0 ? 'TO FINISH IT, AND NO HITS ALLOWED' : 'STRIKES HIM OUT TO END IT') : before.outs === 2 ? 'TO END THE INNING' : null }
  else if (ended && res.kind === 'ball') { word = 'WALK'; good = true }
  else if (res.kind === 'play' && res.play?.kind === 'HR') { word = res.play.runs === 4 ? 'GRAND SLAM' : 'HOME RUN'; good = true; at = 2200 }
  else if (res.kind === 'play' && res.play?.kind === 'DP') { word = 'DOUBLE PLAY'; good = false; at = 1900 }
  else if (res.steal && !res.steal.hitAndRun) { word = res.steal.safe ? 'STOLEN BASE' : 'CAUGHT STEALING'; good = res.steal.safe; at = 1100 }
  if (!word) return
  const a = now - r.at - at
  const hold = (res.kind === 'play' || (res.steal && !res.steal.hitAndRun)) ? 1700 : r.beat - at + 100
  if (a < 0 || a > hold) return
  const { w, h } = view, k = 1 + 0.5 * (1 - easeOut(clamp(a / 110, 0, 1)))
  const cy = Math.max(230, h * 0.3)
  ctx.save(); ctx.translate(w / 2, cy); ctx.scale(k, k); ctx.rotate(-0.03)
  if (word === 'K') {
    const looking = res.kind === 'strike'
    ctx.fillStyle = '#f2f2ee'; ctx.fillRect(-44, -48, 88, 96)
    ctx.save(); if (looking) ctx.scale(-1, 1)
    text(ctx, 'K', 0, 4, { font: DISPLAY, size: 84, color: '#c8102e' })
    ctx.restore()
  } else {
    const size = word.length > 11 ? 34 : 44
    ctx.font = `${size}px ${DISPLAY}`
    const tw = ctx.measureText(word).width + 26, th = size + 16
    ctx.fillStyle = good ? GOOD : good === false ? '#f2f2ee' : '#fff'; ctx.fillRect(-tw / 2, -th / 2, tw, th)
    text(ctx, word, 0, 2, { font: DISPLAY, size, color: '#07100b' })
  }
  ctx.restore()
  if (sub && a > 160) subLine(ctx, w, cy + 64, sub)
}

// ── The half-inning break: the score bug's wipe, "TOP 2ND" ────────────────────
function halfCard(ctx, st, view, now) {
  const hc = st.halfCard, a = now - hc.at
  if (a < 0 || a > T.HALF_BREAK + 200) { if (a > T.HALF_BREAK + 200) st.halfCard = null; return }
  const { w, h } = view
  const kin = easeOut(clamp(a / 260, 0, 1)), kout = clamp((a - T.HALF_BREAK + 260) / 260, 0, 1)
  const x = -w * (1 - kin) + w * kout
  ctx.save(); ctx.translate(x, 0)
  ctx.fillStyle = 'rgba(6,9,13,.9)'; ctx.fillRect(0, h * 0.3, w, 150)
  ctx.fillStyle = GOLD; ctx.fillRect(0, h * 0.3, w, 3)
  const s = st.s, inn = hc.inning, top = hc.half === 0
  const title = inn > INNINGS && top ? `EXTRAS: TOP ${ordinal(inn)}` : `${top ? 'TOP' : 'BOTTOM'} ${ordinal(inn)}`
  text(ctx, title, w / 2, h * 0.3 + 36, { font: DISPLAY, size: 34 })
  const away = 1 - s.home
  text(ctx, `${short(st.names?.[away], 10)} ${hc.score[away]}   ${short(st.names?.[s.home], 10)} ${hc.score[s.home]}`, w / 2, h * 0.3 + 72, { font: LABEL, size: 20, track: 1, color: '#f2f2ee' })
  const B = batSeat(s), Pt = pitSeat(s)
  text(ctx, `${short(st.names?.[B], 10)} BATS  ·  ${short(st.names?.[Pt], 10)} PITCHES`, w / 2, h * 0.3 + 102, { font: LABEL, size: 15, track: 1, color: DIM })
  if (inn > INNINGS && top) text(ctx, 'A RUNNER STARTS ON SECOND', w / 2, h * 0.3 + 126, { font: LABEL, size: 14, track: 1, color: GOLD })
  ctx.restore()
}
function finalCard(ctx, st, view, now) {
  const f = st.fin, a = now - f.at - (f.m.ended === 'walkoff' ? 2400 : 900)
  if (a < 0) return
  const { w, h } = view, s = st.s, k = easeOut(clamp(a / 300, 0, 1))
  ctx.globalAlpha = k
  ctx.fillStyle = 'rgba(6,9,13,.92)'; ctx.fillRect(0, h * 0.28, w, 170)
  ctx.fillStyle = GOLD; ctx.fillRect(0, h * 0.28, w, 3)
  const ended = f.m.ended, win = f.m.winner
  const head = ended === 'walkoff' ? 'WALK-OFF' : ended === 'forfeit' ? 'FINAL: FORFEIT' : ended === 'walkout' ? 'NO RESULT' : ended === 'cap' ? 'FINAL: TIME' : s.inning > INNINGS ? `FINAL / ${s.inning}` : 'FINAL'
  text(ctx, head, w / 2, h * 0.28 + 34, { font: DISPLAY, size: 32, color: ended === 'walkoff' ? GOLD : '#f2f2ee' })
  const away = 1 - s.home
  ;[away, s.home].forEach((seat, i) => {
    const yy = h * 0.28 + 74 + i * 30
    ctx.fillStyle = st.colorOf?.(seat) ?? '#fff'; ctx.fillRect(w / 2 - 120, yy - 11, 4, 22)
    text(ctx, short(st.names?.[seat], 12), w / 2 - 108, yy, { font: LABEL, size: 22, align: 'left', track: 1, color: seat === win ? '#fff' : DIM })
    text(ctx, `${s.score[seat]}`, w / 2 + 70, yy, { font: DISPLAY, size: 24, align: 'right', color: seat === win ? '#fff' : DIM })
    text(ctx, `${s.hits[seat]} H`, w / 2 + 118, yy, { font: LABEL, size: 16, align: 'right', color: DIM })
  })
  if (win != null) text(ctx, `${short(st.names?.[win], 12)} WINS`, w / 2, h * 0.28 + 150, { font: LABEL, size: 17, track: 1.4, color: GOOD })
  else text(ctx, ended === 'walkout' ? 'BOTH SIDES LEFT' : 'A TIE', w / 2, h * 0.28 + 150, { font: LABEL, size: 17, track: 1.4, color: DIM })
  ctx.globalAlpha = 1
}
