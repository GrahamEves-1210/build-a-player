// 2min Drill's field: top-down, the whole width, team 0 going up the screen. Before the snap all 22 stand where
// the call and the defense's look put them, names on; the snap plays the engine's result out (lib/finalDrive/sim22.js)
// with the camera following the ball; after it, the spot and what happened. Canvas, one frame per animation frame.
import { useEffect, useRef } from 'react'
import { FIELD_W, HASH, DT, routePts, inwardOf, hashStr } from '../../lib/finalDrive/sim22'
import { teamColor, teamColor2, teamName } from '../../lib/finalDrive/say'
import { teamArt } from '../../lib/appArt'
import { fbGreen } from '../../lib/fbGreen.js'

// the app's drawn team badges, as pictures for the canvas (loaded once a team)
const BADGES = new Map()
export const badgeSrc = ab => teamArt('nfl', ab === 'LA' ? 'LAR' : ab)
function badgeImg(ab) {
  let e = BADGES.get(ab)
  if (!e) { e = { img: new Image(), ok: false }; e.img.onload = () => { e.ok = true }; e.img.src = badgeSrc(ab); BADGES.set(ab, e) }
  return e.ok ? e.img : null
}

const DISPLAY = `'BAP Anton', Anton, Impact, sans-serif`
const LABEL = `'BAP Bebas', 'Bebas Neue', Impact, sans-serif`
const BODY = `Outfit, system-ui, sans-serif`
const lum = hex => { const h = String(hex).replace('#', ''); if (h.length < 6) return 0.5; const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 }
const inkOn = bg => (lum(bg) > 0.58 ? '#0b0f0c' : '#ffffff')
const shade = (hex, f) => { const h = String(hex).replace('#', ''); const c = [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * f)); return '#' + c.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('') }
// two kits that would read as one on the field: the second team wears white. Each: jersey, trim (stripes and the
// number's edge), helmet, pants
function kits(drive) {
  const mk = ab => { const fill = teamColor(ab); let rim = teamColor2(ab); if (Math.abs(lum(rim) - lum(fill)) < 0.12) rim = lum(fill) > 0.5 ? '#14181c' : '#f4f1ea'; return { fill, rim, helmet: fill, pants: lum(fill) > 0.7 ? rim : '#e4e0d4' } }
  const a = mk(drive.me), b = mk(drive.opp)
  const close = Math.abs(lum(a.fill) - lum(b.fill)) < 0.12 && Math.abs(parseInt(a.fill.slice(1, 3), 16) - parseInt(b.fill.slice(1, 3), 16)) < 60
  if (close) { const tc = teamColor(drive.opp); b.fill = '#f1f3f0'; b.rim = tc; b.helmet = tc; b.pants = '#f1f3f0' }
  return [a, b]
}

// ── the turf: lib/mg/art.js paintGrass (Third & Long), laid out on a real field's 120 yards ───────────────────────
const TURF = { base: '#17532d', a: '#1f6b3a', b: '#267a44', apron: '#123f23', line: 'rgba(245,247,243,.86)', side: '#f4f6f2' }
const INK = 'rgba(8,12,16,.82)'
const SIT = new Set(['hitch', 'stick', 'comeback', 'screen'])
const ROUTE_WORD = { cross: 'crosser' }
const FIELD_TOP = 112, FIELD_BOT = -12
let FC = null
function fieldCanvas(W, k, ky, margin, drive) {
  const imgs = [badgeImg(drive.me), badgeImg(drive.opp), badgeImg(drive.home)]
  const key = `${W}|${k.toFixed(3)}|${ky.toFixed(3)}|${drive.id}|${imgs.map(i => (i ? 1 : 0)).join('')}`
  if (FC?.key === key) return FC.c
  const H = (FIELD_TOP - FIELD_BOT) * ky
  // (sharp on a phone without a huge picture: about 6M pixels at most)
  const sc = Math.max(1, Math.min(Math.min(2, window.devicePixelRatio || 1), Math.sqrt(6e6 / Math.max(1, W * H))))
  const c = document.createElement('canvas')
  c.width = Math.round(W * sc); c.height = Math.round(H * sc)
  const x = c.getContext('2d')
  if (!x) return null
  x.scale(sc, sc)
  const X = v => (v + margin) * k, Y = v => (FIELD_TOP - v) * ky
  const x0 = X(0), fw = FIELD_W * k
  x.fillStyle = TURF.apron; x.fillRect(0, 0, W, H)
  x.fillStyle = TURF.base; x.fillRect(x0, Y(110), fw, 120 * ky)
  // mown bands, five yards each, from goal line to goal line
  for (let y = 0; y < 100; y += 5) { x.fillStyle = (y / 5) % 2 ? TURF.a : TURF.b; x.fillRect(x0, Y(y + 5), fw, 5 * ky) }
  // the end zones in the teams' colours, their places and badges painted in them
  const ez = (y0, y1, ab) => {
    const top = Y(y1), bot = Y(y0), cy = (top + bot) / 2
    x.fillStyle = teamColor(ab); x.fillRect(x0, top, fw, bot - top)
    const img = badgeImg(ab), bs = Math.min((bot - top) * 0.72, k * 7)
    if (img) for (const bx of [X(FIELD_W * 0.14), X(FIELD_W * 0.86)]) x.drawImage(img, bx - bs / 2, cy - bs / 2, bs, bs)
    x.save(); x.translate(W / 2, cy); if (y0 < 0) x.rotate(Math.PI)
    x.font = `${Math.round(Math.min(k * 4.4, (bot - top) * 0.55))}px ${DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillStyle = 'rgba(255,255,255,.86)'; x.fillText(teamName(ab).toUpperCase(), 0, 0); x.restore()
  }
  ez(-10, 0, drive.me); ez(100, 110, drive.opp)
  // grain: turf isn't a flat colour
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const n = Math.round((fw * 120 * ky) / 55)
  for (let i = 0; i < n; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; x.fillRect(x0 + rnd() * fw, Y(110) + rnd() * 120 * ky, 1 + rnd() * 2, 0.8) }
  // the home team's badge at midfield
  { const img = badgeImg(drive.home); if (img) { const bs = k * 8.5; x.globalAlpha = 0.55; x.drawImage(img, W / 2 - bs / 2, Y(50) - bs / 2, bs, bs); x.globalAlpha = 1 } }
  // the sideline border (six feet of white) and the end lines
  const sw = Math.max(2.5, k * 0.5)
  x.fillStyle = TURF.side; x.fillRect(x0 - sw, Y(110) - sw, sw, 120 * ky + sw * 2); x.fillRect(x0 + fw, Y(110) - sw, sw, 120 * ky + sw * 2)
  x.fillRect(x0 - sw, Y(110) - sw, fw + sw * 2, sw); x.fillRect(x0 - sw, Y(-10), fw + sw * 2, sw)
  // the lines: every five yards, the goal lines heavier
  x.fillStyle = TURF.line
  for (let y = 0; y <= 100; y += 5) { const lw = y === 0 || y === 100 ? Math.max(3, k * 0.42) : Math.max(1.6, k * 0.2); x.fillRect(x0, Y(y) - lw / 2, fw, lw) }
  // the hashes and the sideline ticks, every yard
  const tw = Math.max(1, k * 0.14)
  for (let y = 1; y < 100; y++) {
    if (y % 5 === 0) continue
    for (const hx of [0.35, HASH[0], HASH[1], FIELD_W - 1.35]) x.fillRect(X(hx), Y(y) - tw / 2, k * 1, tw)
  }
  // the numbers, turned the way a field's are, with their arrows toward the nearer goal
  x.font = `${Math.round(k * 2.4)}px ${DISPLAY}`; x.textAlign = 'center'; x.textBaseline = 'middle'
  for (let y = 10; y <= 90; y += 10) {
    const lab = String(y > 50 ? 100 - y : y)
    for (const [nx, rot] of [[9.5, -Math.PI / 2], [FIELD_W - 9.5, Math.PI / 2]]) {
      x.save(); x.translate(X(nx), Y(y)); x.rotate(rot); x.fillStyle = 'rgba(245,247,243,.8)'; x.fillText(lab, 0, 0)
      if (y !== 50) { const toward = (y < 50 ? 1 : -1) * (rot < 0 ? 1 : -1), ax = toward * k * 2.3; x.beginPath(); x.moveTo(ax + toward * k * 0.55, -k * 1.05); x.lineTo(ax, -k * 1.4); x.lineTo(ax, -k * 0.7); x.fill() }
      x.restore()
    }
  }
  FC = { key, c }
  return c
}

// each man's distance run up to every frame of a play, for his stride
const STRIDE = new WeakMap()
function strideOf(play) {
  let s = STRIDE.get(play)
  if (s) return s
  s = []; let acc = play.frames[0].map(() => 0)
  s.push(acc)
  for (let f = 1; f < play.frames.length; f++) { const a = play.frames[f - 1], b = play.frames[f]; acc = acc.map((d, i) => d + Math.hypot(b[i].x - a[i].x, b[i].y - a[i].y)); s.push(acc) }
  STRIDE.set(play, s)
  return s
}
// how big each man draws, by his spot (owner 12-15: "OL looks smaller"): the linemen the biggest bodies on the field,
// then the tight ends and backers, the backs and the quarterback, the receivers and the secondary the leanest
const BUILD = { ol: 1.14, dl: 1.11, blk: 1.06, te: 1.05, lb: 1.04, cov: 1, qb: 0.98, rb: 0.97, k: 0.92, s: 0.95, wr: 0.93, cb: 0.92, nb: 0.92, ret: 0.93 }
const SKIN = ['#8d5a3b', '#5e3c22', '#7a5030', '#9a6840', '#5e3c22', '#a87548', '#c09060', '#f0c4a0']

// one man from above, at (cx, cy), facing ang (screen radians, 0 = right). R: his size. The parts in the order the
// camera sees them: shadow, legs, arms, the pads and jersey, the number on his back, the helmet over it.
function drawMan(ctx, cx, cy, R, ang, kit, { num = '', phase = 0, run = false, down = false, mine = false, ball = false, ballR = R, stance = false, skin = '#8d5a3b', pose = 0, wave = 0 }) {
  const lw = Math.max(1.1, R * 0.12)
  ctx.save(); ctx.translate(cx, cy)
  // the player's own QB: the accent ring on the turf under him
  if (mine) { ctx.strokeStyle = fbGreen(); ctx.lineWidth = Math.max(2, R * 0.2); ctx.beginPath(); ctx.ellipse(0, R * 0.15, R * 1.55, R * 1.35, 0, 0, Math.PI * 2); ctx.stroke() }
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(R * 0.18, R * 0.3, R * 1.2, R * 0.94, 0, 0, Math.PI * 2); ctx.fill()
  ctx.rotate(ang + Math.PI / 2)
  // (in here -y is the way he faces, +x his right)
  ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  if (down) ctx.globalAlpha = 0.45   // (tackled: he stays on his feet, dimmed, with a marker over him, not sprawled on the turf: owner 12-15)
  const sw = run ? Math.sin(phase) : 0
  // legs: a stride when he runs (a lineman in his stance: set wide, one foot back)
  const leg = (sx, fwd) => {
    const fx = sx * R * (stance ? 0.62 : 0.36), fy = R * 0.35 - fwd * R * 0.75
    ctx.fillStyle = kit.pants; ctx.beginPath(); ctx.ellipse(fx, (fy + R * 0.2) / 2, R * 0.27, Math.max(R * 0.3, Math.abs(fy - R * 0.2) / 2 + R * 0.18), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#1d2226'; ctx.beginPath(); ctx.ellipse(fx, fy, R * 0.2, R * 0.27, 0, 0, Math.PI * 2); ctx.fill()
  }
  if (run || stance) { leg(-1, stance ? 0.15 : sw * 0.9); leg(1, stance ? -0.35 : -sw * 0.9) }
  // arms: swinging against the legs; the ball tucked on the carrier's right
  // (slim and tucked in under the pads: only the forearm and the hand show past the front of them, no elbows)
  const arm = (sx, fwd, tuck) => {
    const hx = sx * R * (tuck ? 0.52 : 0.74), hy = tuck ? -R * 0.5 : -R * 0.42 - Math.max(0, fwd) * R * 0.32
    ctx.strokeStyle = INK; ctx.lineWidth = R * 0.34; ctx.beginPath(); ctx.moveTo(sx * R * 0.74, -R * 0.1); ctx.lineTo(hx, hy); ctx.stroke()
    ctx.strokeStyle = kit.fill; ctx.lineWidth = R * 0.34 - lw * 2; ctx.beginPath(); ctx.moveTo(sx * R * 0.74, -R * 0.1); ctx.lineTo(hx, hy); ctx.stroke()
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, R * 0.15, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = lw; ctx.strokeStyle = INK
  }
  // what his hands are doing (the live snap says): straight, slim arms from the pads, never a bent elbow
  //   1 hands on his man (a block, a wrap) · 2 the throw · 3 going up for the ball · 4 the scorer · 5 "incomplete"
  const reach = (sx, hx, hy) => {
    ctx.strokeStyle = INK; ctx.lineWidth = R * 0.34; ctx.beginPath(); ctx.moveTo(sx * R * 0.74, -R * 0.1); ctx.lineTo(hx, hy); ctx.stroke()
    ctx.strokeStyle = kit.fill; ctx.lineWidth = R * 0.34 - lw * 2; ctx.beginPath(); ctx.moveTo(sx * R * 0.74, -R * 0.1); ctx.lineTo(hx, hy); ctx.stroke()
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, R * 0.15, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = lw; ctx.strokeStyle = INK
  }
  if (down) { arm(-1, -sw, false); arm(1, sw, ball) }
  else if (pose === 1 || pose === 6) { reach(-1, -R * 0.5, -R * 0.98); reach(1, R * 0.5, -R * 0.98) }
  else if (pose === 3) { reach(-1, -R * 0.34, -R * 1.08); reach(1, R * 0.34, -R * 1.08) }
  else if (pose === 2) { arm(-1, 0, false); reach(1, R * 0.62, -R * 1.12) }
  else if (pose === 4) { reach(-1, -R * 0.92, -R * 0.86); reach(1, R * 0.92, -R * 0.86) }
  else if (pose === 5) { const w = Math.sin(wave * 9) * 0.5 + 0.5; reach(-1, -R * (0.95 + 0.5 * w), -R * (0.55 - 0.45 * w)); reach(1, R * (0.95 + 0.5 * w), -R * (0.55 - 0.45 * w)) }
  else { arm(-1, -sw, false); arm(1, sw, ball) }
  // the pads and the jersey over them, the trim on the shoulders (owner 12-15: shoulders a little narrower, the back
  // a little smaller)
  ctx.fillStyle = kit.fill; ctx.beginPath(); ctx.roundRect(-R * 1.07, -R * 0.43, R * 2.14, R * 1.1, R * 0.46); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = kit.rim; ctx.lineWidth = Math.max(1.2, R * 0.13)
  ctx.beginPath(); ctx.moveTo(-R * 0.88, -R * 0.34); ctx.lineTo(-R * 0.88, R * 0.48); ctx.moveTo(R * 0.88, -R * 0.34); ctx.lineTo(R * 0.88, R * 0.48); ctx.stroke()
  ctx.lineWidth = lw; ctx.strokeStyle = INK
  if (ball) { drawBall(ctx, R * 0.62, -R * 0.6, ballR * 0.42, -0.5); ctx.lineWidth = lw; ctx.strokeStyle = INK }   // (the same ball as in the air, lib below)
  // the helmet: the shell, the stripe front to back, the cage at the front
  const hr = R * 0.6
  ctx.fillStyle = kit.helmet; ctx.beginPath(); ctx.ellipse(0, -R * 0.25, hr, hr * 1.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.fillStyle = kit.rim; ctx.fillRect(-hr * 0.17, -R * 0.25 - hr * 1.02, hr * 0.34, hr * 2.02)
  ctx.strokeStyle = '#cfd4d6'; ctx.lineWidth = Math.max(1.2, R * 0.12)
  ctx.beginPath(); ctx.arc(0, -R * 0.25, hr * 1.16, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); ctx.stroke()
  ctx.restore()
  // down: a small dark tag with a white chevron over him, upright on screen
  if (down) {
    const ty = cy - R * 2.05, w = R * 1.05, h = R * 0.78
    ctx.save(); ctx.fillStyle = 'rgba(8,10,12,.82)'; ctx.beginPath(); ctx.roundRect(cx - w / 2, ty - h / 2, w, h, h * 0.3); ctx.fill()
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.6, R * 0.17); ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); ctx.moveTo(cx - w * 0.22, ty - h * 0.12); ctx.lineTo(cx, ty + h * 0.16); ctx.lineTo(cx + w * 0.22, ty - h * 0.12); ctx.stroke(); ctx.restore()
  }
  // the number on his back, kept upright to read at a glance (behind the helmet, on the pads)
  if (num) {
    const bx = cx - Math.cos(ang) * R * 0.52, by = cy - Math.sin(ang) * R * 0.52
    if (down) ctx.globalAlpha = 0.45
    ctx.font = `${Math.round(R * 0.84)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = Math.max(2, R * 0.26); ctx.lineJoin = 'round'
    ctx.strokeStyle = lum(kit.fill) > 0.58 ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.6)'; ctx.strokeText(num, bx, by + R * 0.05)
    ctx.fillStyle = inkOn(kit.fill) === '#ffffff' ? '#ffffff' : '#0b0f0c'; ctx.fillText(num, bx, by + R * 0.05)
    ctx.globalAlpha = 1
  }
}

export default function FieldView({ s, drive, form, play, playKey, speed = 1, onDone, skipRef, preview = null, target = null, onTapMan = null, tagLine = null, celebrate = false }) {
  const ref = useRef(null)
  const st = useRef({ cam: null, t0: 0, key: null, done: false })
  const props = useRef({})
  props.current = { s, drive, form, play, playKey, speed, onDone, preview, target, tagLine, celebrate }

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    let raf = 0, alive = true
    const ctx = cv.getContext('2d')
    const frame = now => {
      if (!alive) return
      raf = requestAnimationFrame(frame)
      const P = props.current
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const W = cv.clientWidth, H = cv.clientHeight
      if (!W || !H) return
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const S = st.current
      // the play's own clock
      if (P.play && S.key !== P.playKey) { S.key = P.playKey; S.t0 = now; S.done = false; S.skip = false }
      if (skipRef) skipRef.current = () => { S.skip = true }
      const rate = 1 / (P.speed === 2 ? 0.5 : 1)
      let t = P.play ? ((now - S.t0) / 1000) * rate : 0
      const end = P.play ? P.play.T + (P.play.live ? 1.35 : 0.9) : 0
      if (P.play && (S.skip || t >= end)) { t = end; if (!S.done) { S.done = true; P.onDone?.() } }
      drawField(ctx, W, H, P, t, S)
    }
    raf = requestAnimationFrame(frame)
    return () => { alive = false; cancelAnimationFrame(raf) }
  }, [skipRef])

  // tap a man on the field (the pass game: target him, then his next route)
  const tap = e => {
    const P = props.current
    if (P.play && !st.current.done) { st.current.skip = true; return }
    if (!onTapMan || !P.form) return
    const cv = ref.current, rc = cv.getBoundingClientRect()
    const x = e.clientX - rc.left, y = e.clientY - rc.top
    const V = st.current.view
    if (!V) return
    let best = null, bd = 26
    for (const m of P.form.list) {
      if (m.side !== 'o' || !m.id || !m.route) continue
      const q = V.at(m.x0, m.y0)
      const d = Math.hypot(q.x - x, q.y - y)
      if (d < bd) { bd = d; best = m }
    }
    if (best) onTapMan(best.id)
  }
  return <canvas ref={ref} className="fd-canvas" onClick={tap} aria-label="The field" />
}

export function drawField(ctx, W, H, P, t, S) {
  const { s, drive, form, play } = P
  const margin = 2.2
  // px a yard: across, the whole width; along, stretched so about 46 yards fill the height (the men get room)
  const k = W / (FIELD_W + margin * 2)
  const ky = Math.max(k, H / 46)
  const visible = H / ky
  const dir = form?.dir ?? 1
  const los = form?.losY ?? 50
  // the camera: ahead of the ball before the snap, on the ball during the play
  let want = los + dir * (form?.kick ? Math.min(visible * 0.36, 20) : visible * 0.12)
  // (the snap is simulated thirty times a second; the field draws between two of them, so it moves at the screen's rate)
  const ff = play ? Math.min(play.frames.length - 1, Math.max(0, t / DT)) : -1
  const fi = play ? Math.floor(ff) : -1, fj = play ? Math.min(play.frames.length - 1, fi + 1) : -1, fu = play ? ff - fi : 0
  const mix = (a, b) => a + (b - a) * fu
  const mixA = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * fu }
  let ballNow = null
  if (play) {
    const b0 = play.ball[fi], b1 = play.ball[fj]
    ballNow = b0 && b1 && b0.held === b1.held && !!b0.air === !!b1.air ? { ...b0, x: mix(b0.x, b1.x), y: mix(b0.y, b1.y), h: mix(b0.h ?? 0, b1.h ?? 0) } : b0
    want = (ballNow?.y ?? los) + dir * visible * 0.12
  }
  // (before the snap the far end zone shows only a few yards of itself: the play and the field behind it fill the view)
  const edge = play ? 12 : 5
  want = Math.max(-edge + visible / 2, Math.min(100 + edge - visible / 2, want))
  if (S.cam == null || Math.abs(S.cam - want) > 60) S.cam = want
  S.cam += (want - S.cam) * (play ? 0.08 : 0.12)
  const cam = S.cam
  const X = x => (x + margin) * k
  const Y = y => H / 2 - (y - cam) * ky
  S.view = { at: (x, y) => ({ x: X(x), y: Y(y) }) }
  // (dev: where the eligible men are on the canvas, for the play-through scripts that tap them)
  if (import.meta.env.DEV && form && !play) window.__fdTokens = form.list.filter(m => m.side === 'o' && m.route).map(m => ({ id: m.id, name: m.name, x: X(m.x0), y: Y(m.y0) }))

  // ── the field: Third & Long's turf (the mini games' approved paint), painted once a size and drawn through the camera ──
  ctx.fillStyle = TURF.apron; ctx.fillRect(0, 0, W, H)
  const fc = fieldCanvas(W, k, ky, margin, drive)
  if (fc) ctx.drawImage(fc, 0, Y(FIELD_TOP), W, (FIELD_TOP - FIELD_BOT) * ky)
  // the goalposts at the back lines: the crossbar and the upright's base from above
  for (const gy of [-10, 110]) {
    const yy = Y(gy); if (yy < -20 || yy > H + 20) continue
    const back = gy < 0 ? 1 : -1
    ctx.lineCap = 'round'
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(4.5, k * 0.6)
    ctx.beginPath(); ctx.moveTo(X(FIELD_W / 2 - 3.1), yy); ctx.lineTo(X(FIELD_W / 2 + 3.1), yy); ctx.stroke()
    ctx.strokeStyle = '#f3d34a'; ctx.lineWidth = Math.max(2.5, k * 0.36)
    ctx.beginPath(); ctx.moveTo(X(FIELD_W / 2 - 3.1), yy); ctx.lineTo(X(FIELD_W / 2 + 3.1), yy); ctx.moveTo(X(FIELD_W / 2), yy); ctx.lineTo(X(FIELD_W / 2), yy + back * k * 1.6); ctx.stroke()
    ctx.lineCap = 'butt'
  }
  // the line of scrimmage and the line to gain
  if (form && (s?.phase === 'play' || s?.phase === 'try2' || play)) {
    const y = Y(los)
    ctx.strokeStyle = '#4ea8ff'; ctx.lineWidth = Math.max(2, k * 0.32)
    ctx.beginPath(); ctx.moveTo(X(0), y); ctx.lineTo(X(FIELD_W), y); ctx.stroke()
    const toGo = form.toGo
    if (toGo != null && toGo < 99) {
      const yy = Y(los + dir * toGo)
      ctx.strokeStyle = '#f3d34a'; ctx.lineWidth = Math.max(2, k * 0.32)
      ctx.beginPath(); ctx.moveTo(X(0), yy); ctx.lineTo(X(FIELD_W), yy); ctx.stroke()
    }
  }
  if (!form) return

  // the routes of the pass call, before the snap (owner 12-01: "routes look bad", make it our own): each route one
  // clean line that follows its real shape, the corners rounded the way a man rounds them; a small diamond where he
  // makes his break; a route that sits down ends on a short bar, one that runs on fades out past its last step. The
  // man being thrown to wears the accent, a heavier line and his route's name at the end of it.
  if (!play && P.preview) {
    const order = form.list.filter(m => m.side === 'o' && m.route && P.preview[m.id]).sort((a, b) => (a.id === P.target) - (b.id === P.target))
    for (const m of order) {
      const name = P.preview[m.id]
      const raw = routePts(name, m.x0, m.y0, dir, inwardOf(m, form.ballX), null, m.jit)
      const pts = raw.map(p => ({ x: X(p.x), y: Y(p.y) }))
      const on = P.target === m.id
      const dim = P.target != null && !on
      const col = on ? '#FFD23F' : dim ? 'rgba(255,210,63,.42)' : 'rgba(255,210,63,.85)'   // (yellow routes, owner 12-01)
      const lw = on ? Math.max(3, k * 0.4) : Math.max(1.8, k * 0.22)
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      // (a dark keyline under it so it reads on the turf's light and dark bands)
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? col : 'rgba(4,14,8,.45)'; ctx.lineWidth = pass ? lw : lw + Math.max(2, k * 0.14)
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y)
        const rr = k * 1.1
        for (let i = 1; i < pts.length - 1; i++) ctx.arcTo(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, rr)
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)
        ctx.stroke()
      }
      const e = pts[pts.length - 1], q = pts[pts.length - 2]
      const L = Math.hypot(e.x - q.x, e.y - q.y) || 1, ux = (e.x - q.x) / L, uy = (e.y - q.y) / L
      if (SIT.has(name)) {
        // he sits down here: a short bar across the end
        const h = Math.max(5, k * 0.7)
        ctx.strokeStyle = col; ctx.lineWidth = lw
        ctx.beginPath(); ctx.moveTo(e.x - uy * h, e.y + ux * h); ctx.lineTo(e.x + uy * h, e.y - ux * h); ctx.stroke()
      } else {
        // he keeps running: the line goes on and fades out
        const run = k * 3.2, g = ctx.createLinearGradient(e.x, e.y, e.x + ux * run, e.y + uy * run)
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.strokeStyle = g; ctx.lineWidth = lw
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + ux * run, e.y + uy * run); ctx.stroke()
      }
      // the break: a small diamond where the stem turns
      if (pts.length >= 3) {
        const bp = pts[1], d = Math.max(3.2, k * (on ? 0.5 : 0.38))
        ctx.fillStyle = on ? '#FFD23F' : dim ? 'rgba(255,210,63,.45)' : '#FFD23F'
        ctx.strokeStyle = 'rgba(4,14,8,.6)'; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(bp.x, bp.y - d); ctx.lineTo(bp.x + d, bp.y); ctx.lineTo(bp.x, bp.y + d); ctx.lineTo(bp.x - d, bp.y); ctx.closePath(); ctx.fill(); ctx.stroke()
      }
      // the target's route by name, at the end of it
      if (on) {
        const word = (ROUTE_WORD[name] ?? name).toUpperCase()
        ctx.font = `${Math.round(Math.max(13, k * 1.2))}px ${LABEL}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        const w = ctx.measureText(word).width + 12, hh = Math.max(18, k * 1.6)
        const lx = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, e.x + ux * k * 1.6)), ly = Math.max(hh, e.y + uy * k * 1.6 - hh * 0.9)
        ctx.fillStyle = '#FFD23F'; ctx.beginPath(); ctx.roundRect(lx - w / 2, ly - hh / 2, w, hh, 4); ctx.fill()
        ctx.fillStyle = '#04130a'; ctx.fillText(word, lx, ly + 1)
      }
    }
  }

  // ── the men: small top-down players in the mini games' style (lib/mg/art.js: flat team colours, an ink outline):
  // helmet with its stripe and cage, shoulder pads in the jersey, the arms and legs working when he runs, the number
  // on his back. Each faces the way he moves (and keeps facing it when he stops).
  const [kitA, kitB] = kits(drive)
  const offKit = form.offTeam === 0 ? kitA : kitB, defKit = form.offTeam === 0 ? kitB : kitA
  const R = Math.max(9.2, Math.min(13.5, k * 1.4))
  const fr = play ? play.frames[fi] : null, fr2 = play ? play.frames[fj] : null
  // between plays nobody teleports: from where the last snap left them, the men hustle to where the next one lines up
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  const sig = `${form.offTeam}|${form.losY}|${form.ballX}|${form.kick ? 1 : 0}|${form.list.length}`
  const keyOf = (m, i) => `${m.side === 'o' ? form.offTeam : 1 - form.offTeam}|${m.role}|${m.num}|${m.name || i}`
  if (!play && S.sig !== sig) {
    if (S.spots && !form.kick && S.spotsAt && now - S.spotsAt < 4000) {
      let far = 0
      for (let i = 0; i < form.list.length; i++) { const m = form.list[i], p0 = S.spots.get(keyOf(m, i)); if (p0) far = Math.max(far, Math.hypot(p0.x - m.x0, p0.y - m.y0)) }
      S.walk = far > 1.5 ? { t0: now, dur: Math.max(900, Math.min(1900, 800 + far * 32)), from: S.spots } : null
    } else S.walk = null
    S.sig = sig
  }
  if (play) { S.sig = null; S.walk = null }
  const walkU = !play && S.walk ? Math.min(1, (now - S.walk.t0) / S.walk.dur) : 1
  if (walkU >= 1) S.walk = null
  const spots = play ? new Map() : null
  const after = play && t > play.T
  const fallen = after && play.tackler >= 0
  // (painted back to front: down the screen whichever way the offense goes)
  const order = form.list.map((m, i) => i).sort((a, b) => (fr ? fr[b].y - fr[a].y : form.list[b].y0 - form.list[a].y0))
  const cum = play ? strideOf(play) : null
  if (!play || S.faceKey !== P.playKey) { S.face = []; S.faceKey = P.playKey }
  const labels = [], tokBoxes = []
  // the ball not in a man's hands takes its place among the men each frame, by where it is over the turf and how
  // high: on the ground it sorts by its spot; in the air it rises over the men below its flight, and a ball under
  // shoulder height goes under a man standing on it (a carried ball draws with its carrier, inside drawMan)
  const looseBall = !play ? (walkU >= 1 ? { x: form.ballX, y: los, h: 0, ground: true } : null) : ballNow && ballNow.held == null ? ballNow : null
  const ballKey = looseBall ? Y(looseBall.y) + ((looseBall.h ?? 0) - 1.6) * ky * 1.2 : Infinity
  let ballDrawn = !looseBall
  const paintBall = () => {
    ballDrawn = true
    const b = looseBall
    if (b.ground) { drawBall(ctx, X(b.x), Y(b.y), k, 0); return }
    const lift = (b.h ?? 0) * k * 0.55
    if (b.air) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(X(b.x), Y(b.y), k * 0.42, k * 0.26, 0, 0, Math.PI * 2); ctx.fill() }
    drawBall(ctx, X(b.x), Y(b.y) - lift, k, play.dir > 0 ? 0 : Math.PI, 1 + (b.h ?? 0) * 0.05)
  }
  for (const i of order) {
    const m = form.list[i]
    let p = fr ? fr[i] : { x: m.x0, y: m.y0, vx: 0, vy: 0 }
    if (fr && fr2 !== fr) { const q = fr2[i]; p = { ...p, x: mix(p.x, q.x), y: mix(p.y, q.y), a: p.a != null && q.a != null ? mixA(p.a, q.a) : p.a } }
    let walking = false
    if (S.walk) {
      const p0 = S.walk.from.get(keyOf(m, i))
      if (p0) { const e = walkU * walkU * (3 - 2 * walkU), dx = m.x0 - p0.x, dy = m.y0 - p0.y; walking = walkU < 0.94 && Math.hypot(dx, dy) > 1; p = { x: p0.x + dx * e, y: p0.y + dy * e, vx: walking ? dx : 0, vy: walking ? dy : 0, a: walking ? Math.atan2(dy, dx) : undefined, dist: Math.hypot(dx, dy) * e } }
    }
    if (spots) spots.set(keyOf(m, i), { x: p.x, y: p.y })
    const kit = m.side === 'o' ? offKit : defKit
    const cx = X(p.x), cy = Y(p.y)
    if (!ballDrawn && ballKey < cy) paintBall()
    if (cy < -R * 3 || cy > H + R * 3) continue
    const Rm = R * (BUILD[m.role] ?? 1)
    tokBoxes.push({ x0: cx - Rm * 1.1, x1: cx + Rm * 1.1, y0: cy - Rm * 1.1, y1: cy + Rm * 1.1 })
    // facing: where he's going; before the snap (and standing still from the start), square to the other team
    // (screen space: y grows down the screen, the field's y up it)
    const v = Math.hypot(p.vx ?? 0, p.vy ?? 0)
    let ang = S.face[i] ?? Math.atan2(m.side === 'o' ? -dir : dir, 0)
    // a live snap carries where each man faces (turned smoothly, his eyes where football puts them); the scripted
    // kicks face the way they move
    if (p.a != null) { ang = Math.atan2(-Math.sin(p.a) * ky, Math.cos(p.a) * k); S.face[i] = ang }
    else if (v > 0.8) { ang = Math.atan2(-p.vy * ky, p.vx * k); S.face[i] = ang }
    const down = !!p.dn || (fallen && (i === play.tackler || i === play.carrier)) || (play && play.tag === 'SACKED' && after && (i === play.carrier || i === play.tackler))
    const phase = cum ? (mix(cum[fi]?.[i] ?? 0, cum[fj]?.[i] ?? 0)) / 1.8 * Math.PI * 2 : walking ? (p.dist ?? 0) / 1.8 * Math.PI * 2 : 0
    drawMan(ctx, cx, cy, Rm, ang, kit, { num: m.num, phase, run: (v > 0.8 || walking) && !down, down, mine: !!m.mine, ball: !!(ballNow && ballNow.held === i), ballR: R, stance: !play && !walking && (m.role === 'ol' || m.role === 'dl'), skin: SKIN[hashStr(`${m.num}${m.side}${m.name || ''}`) % SKIN.length], pose: play && !after ? (p.p | 0) : play ? ((p.p | 0) === 4 || (p.p | 0) === 5 ? p.p : 0) : 0, wave: t })
    // names: everyone's before the snap, the ball carrier's during and after it
    const showName = m.name && m.role !== 'ol' && m.role !== 'dl' && (!play ? true : (ballNow?.held === i || (after && (play.carrier === i || play.tackler === i))))
    if (showName) labels.push({ cx, cy, name: m.name, below: m.side === 'o' ? dir > 0 : dir < 0, prio: play && play.carrier === i ? 0 : m.mine ? 1 : m.side === 'o' ? 2 : 3 })
  }
  if (!ballDrawn) paintBall()
  if (spots) { S.spots = spots; S.spotsAt = now }
  // the names, where they fit: the ball carrier's first, then the offense's, then the defense's; one that would sit on
  // another (or on a man) tries the other side of him, and is left off if that's taken too
  ctx.font = `600 ${W < 500 ? 13 : 14}px ${BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const boxes = [...tokBoxes]
  const free = b => !boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)
  labels.sort((a, b) => a.prio - b.prio)
  for (const L of labels) {
    const w = ctx.measureText(L.name).width + 4
    for (const below of [L.below, !L.below]) {
      const ty = L.cy + (below ? R * 1.1 + 9 : -R * 1.1 - 9)
      const b = { x0: L.cx - w / 2, x1: L.cx + w / 2, y0: ty - 7, y1: ty + 7 }
      if (!free(b)) continue
      boxes.push(b)
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,12,8,.85)'; ctx.strokeText(L.name, L.cx, ty)
      ctx.fillStyle = '#fff'; ctx.fillText(L.name, L.cx, ty)
      break
    }
  }
  // what happened, by the spot, once it's over
  if (play && after && play.tag) {
    const b = ballNow ?? play.ball[fi]
    const big = play.tag === 'TOUCHDOWN' || play.tag === "IT'S GOOD"
    ctx.font = `${big ? 22 : 15}px ${LABEL}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const word = play.tag
    const w = ctx.measureText(word).width + 18
    const bx = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, X(b.x))), by = Math.max(20, Math.min(H - 20, Y(b.y) - (big ? 44 : 30)))
    ctx.fillStyle = big ? fbGreen() : 'rgba(8,12,10,.86)'; ctx.beginPath(); ctx.roundRect(bx - w / 2, by - (big ? 16 : 12), w, big ? 32 : 24, 8); ctx.fill()
    ctx.fillStyle = big ? '#04130a' : '#fff'; ctx.fillText(word, bx, by + 1)
  }
  // a touchdown: the stamp across the field
  if (P.celebrate && play && after) {
    const f = Math.min(1, (t - play.T) / 0.35)
    ctx.save(); ctx.translate(W / 2, H * 0.42); ctx.scale(1.6 - 0.6 * f, 1.6 - 0.6 * f); ctx.rotate(-0.04)
    ctx.globalAlpha = f
    ctx.font = `${Math.round(Math.min(64, W * 0.12))}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,10,6,.85)'; ctx.strokeText('TOUCHDOWN', 0, 0)
    ctx.fillStyle = '#fff'; ctx.fillText('TOUCHDOWN', 0, 0)
    ctx.restore()
  }
}
// the ball (owner 12-01: "make it our own"): deep brown leather, a lit side, the laces as short white stitches across a
// seam, and a thin white stripe near each tip (owner 12-15: a little smaller, no green on it)
function drawBall(ctx, x, y, k, ang = 0, sc = 1) {
  const L = Math.max(5.2, k * 0.8) * sc, Wd = Math.max(3.1, k * 0.49) * sc
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  ctx.fillStyle = '#5e2d13'; ctx.beginPath(); ctx.ellipse(0, 0, Wd, L, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,214,170,.22)'; ctx.beginPath(); ctx.ellipse(-Wd * 0.3, -L * 0.1, Wd * 0.45, L * 0.7, 0, 0, Math.PI * 2); ctx.fill()
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, Wd, L, 0, 0, Math.PI * 2); ctx.clip()
  ctx.strokeStyle = '#f6efe4'; ctx.lineWidth = Math.max(0.9, L * 0.07)
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-Wd, s * L * 0.68); ctx.lineTo(Wd, s * L * 0.68); ctx.stroke() }
  ctx.restore()
  ctx.strokeStyle = '#f6efe4'; ctx.lineWidth = Math.max(0.8, Wd * 0.14)
  ctx.beginPath(); ctx.moveTo(0, -L * 0.36); ctx.lineTo(0, L * 0.36); ctx.stroke()
  for (let i = -2; i <= 2; i++) { const yy = i * L * 0.15; ctx.beginPath(); ctx.moveTo(-Wd * 0.32, yy); ctx.lineTo(Wd * 0.32, yy); ctx.stroke() }
  ctx.restore()
}
