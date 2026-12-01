// 2 Minute Drill's field: top-down, the whole width, team 0 going up the screen. Before the snap all 22 stand where
// the call and the defense's look put them, names on; the snap plays the engine's result out (lib/finalDrive/sim22.js)
// with the camera following the ball; after it, the spot and what happened. Canvas, one frame per animation frame.
import { useEffect, useRef } from 'react'
import { FIELD_W, HASH, DT, routePts } from '../../lib/finalDrive/sim22'
import { teamColor, teamColor2, teamName } from '../../lib/finalDrive/say'
import { teamArt } from '../../lib/appArt'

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
// two kits that would read as one on the field: the second team wears white
function kits(drive) {
  const a = { fill: teamColor(drive.me), rim: teamColor2(drive.me) }, b = { fill: teamColor(drive.opp), rim: teamColor2(drive.opp) }
  a.pad = shade(a.fill, 0.72); b.pad = shade(b.fill, 0.72)
  const close = Math.abs(lum(a.fill) - lum(b.fill)) < 0.12 && Math.abs(parseInt(a.fill.slice(1, 3), 16) - parseInt(b.fill.slice(1, 3), 16)) < 60
  if (close) { b.fill = '#f1f3f0'; b.rim = teamColor(drive.opp); b.pad = '#c9cdc8' }
  return [a, b]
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
      const end = P.play ? P.play.T + 0.9 : 0
      if (P.play && (S.skip || t >= end)) { t = end; if (!S.done) { S.done = true; P.onDone?.() } }
      draw(ctx, W, H, P, t, S)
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

function draw(ctx, W, H, P, t, S) {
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
  const fi = play ? Math.min(play.frames.length - 1, Math.max(0, Math.round(t / DT))) : -1
  if (play) {
    const b = play.ball[fi]
    want = (b?.y ?? los) + dir * visible * 0.12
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

  // ── the field ──
  ctx.fillStyle = '#0f3b22'; ctx.fillRect(0, 0, W, H)
  for (let y = -10; y < 110; y += 5) {
    const y0 = Y(y + 5), y1 = Y(y)
    if (y1 < 0 || y0 > H) continue
    ctx.fillStyle = Math.floor((y + 10) / 5) % 2 ? '#1c6b3b' : '#1a6437'
    ctx.fillRect(X(0), y0, FIELD_W * k, y1 - y0)
  }
  // end zones in the teams' colours, their places painted in them
  const ez = (y0, y1, ab) => {
    const top = Y(y1), bot = Y(y0)
    if (bot < 0 || top > H) return
    ctx.fillStyle = teamColor(ab); ctx.fillRect(X(0), top, FIELD_W * k, bot - top)
    // the team's badge (the app's own drawn crest) either side of its place, painted on the turf
    const cy = (top + bot) / 2, bs = Math.min((bot - top) * 0.78, k * 7.5)
    const img = badgeImg(ab)
    if (img) for (const bx of [X(FIELD_W * 0.16), X(FIELD_W * 0.84)]) { ctx.globalAlpha = 0.95; ctx.drawImage(img, bx - bs / 2, cy - bs / 2, bs, bs); ctx.globalAlpha = 1 }
    ctx.save(); ctx.translate(W / 2, cy)
    ctx.font = `${Math.round(k * 4.2)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(teamName(ab).toUpperCase(), 0, 0); ctx.restore()
  }
  ez(-10, 0, drive.me); ez(100, 110, drive.opp)
  // the home team's badge at midfield
  {
    const img = badgeImg(drive.home), my = Y(50)
    if (img && my > -k * 8 && my < H + k * 8) { const bs = k * 9; ctx.globalAlpha = 0.5; ctx.drawImage(img, W / 2 - bs / 2, my - bs / 2, bs, bs); ctx.globalAlpha = 1 }
  }
  // sidelines and lines
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1.5, k * 0.22)
  ctx.strokeRect(X(0), Y(110), FIELD_W * k, 120 * ky)
  for (let y = 0; y <= 100; y += 5) {
    const yy = Y(y); if (yy < -4 || yy > H + 4) continue
    ctx.strokeStyle = y % 10 === 0 ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.4)'; ctx.lineWidth = y === 0 || y === 100 ? k * 0.4 : Math.max(1, k * 0.13)
    ctx.beginPath(); ctx.moveTo(X(0), yy); ctx.lineTo(X(FIELD_W), yy); ctx.stroke()
  }
  // the hashes and the sideline ticks, every yard
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = Math.max(1, k * 0.1)
  for (let y = 1; y < 100; y++) {
    if (y % 5 === 0) continue
    const yy = Y(y); if (yy < 0 || yy > H) continue
    ctx.beginPath()
    for (const hx of [0.3, HASH[0], HASH[1], FIELD_W - 1.3]) { ctx.moveTo(X(hx), yy); ctx.lineTo(X(hx + 1), yy) }
    ctx.stroke()
  }
  // the numbers along both sides, turned the way a field's are
  ctx.fillStyle = 'rgba(255,255,255,.66)'; ctx.font = `${Math.round(k * 2.3)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  for (let y = 10; y <= 90; y += 10) {
    const yy = Y(y); if (yy < -20 || yy > H + 20) continue
    const lab = String(y > 50 ? 100 - y : y)
    for (const [x, rot] of [[8.5, -Math.PI / 2], [FIELD_W - 8.5, Math.PI / 2]]) { ctx.save(); ctx.translate(X(x), yy); ctx.rotate(rot); ctx.fillText(lab, 0, 0); ctx.restore() }
  }
  // the goalposts at the back lines
  for (const gy of [-10, 110]) {
    const yy = Y(gy); if (yy < -10 || yy > H + 10) continue
    ctx.strokeStyle = '#f3d34a'; ctx.lineWidth = Math.max(2, k * 0.35)
    ctx.beginPath(); ctx.moveTo(X(FIELD_W / 2 - 3.1), yy); ctx.lineTo(X(FIELD_W / 2 + 3.1), yy); ctx.stroke()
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

  // the routes of the pass call, before the snap: each eligible man's, the target's in the accent
  if (!play && P.preview) {
    for (const m of form.list) {
      if (m.side !== 'o' || !m.route || !P.preview[m.id]) continue
      const pts = routePts(P.preview[m.id], m.x0, m.y0, dir, m.x0 < FIELD_W / 2 ? 1 : -1, null, m.jit)
      const on = P.target === m.id
      ctx.strokeStyle = on ? '#62E29F' : 'rgba(255,255,255,.75)'; ctx.lineWidth = on ? Math.max(2.5, k * 0.36) : Math.max(1.5, k * 0.2)
      ctx.setLineDash(on ? [] : [k * 0.8, k * 0.6])
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y)))); ctx.stroke()
      ctx.setLineDash([])
      const a = pts[pts.length - 1], b = pts[pts.length - 2] ?? pts[0]
      const ang = Math.atan2(Y(a.y) - Y(b.y), X(a.x) - X(b.x))
      ctx.fillStyle = on ? '#62E29F' : 'rgba(255,255,255,.85)'
      ctx.beginPath(); ctx.moveTo(X(a.x) + Math.cos(ang) * k * 0.9, Y(a.y) + Math.sin(ang) * k * 0.9)
      ctx.lineTo(X(a.x) + Math.cos(ang + 2.5) * k * 0.9, Y(a.y) + Math.sin(ang + 2.5) * k * 0.9); ctx.lineTo(X(a.x) + Math.cos(ang - 2.5) * k * 0.9, Y(a.y) + Math.sin(ang - 2.5) * k * 0.9); ctx.fill()
    }
  }

  // ── the men ──
  const [kitA, kitB] = kits(drive)
  const offKit = form.offTeam === 0 ? kitA : kitB, defKit = form.offTeam === 0 ? kitB : kitA
  const R = Math.max(8.5, Math.min(16, k * 1.45))
  const fr = play ? play.frames[fi] : null
  const after = play && t > play.T
  const fallen = after && play.tackler >= 0
  const order = form.list.map((m, i) => i).sort((a, b) => (fr ? fr[b].y - fr[a].y : form.list[b].y0 - form.list[a].y0) * dir)
  const ballNow = play ? play.ball[fi] : null
  const labels = [], tokBoxes = []
  for (const i of order) {
    const m = form.list[i]
    const p = fr ? fr[i] : { x: m.x0, y: m.y0, vx: 0, vy: m.side === 'o' ? dir : -dir }
    const kit = m.side === 'o' ? offKit : defKit
    const cx = X(p.x), cy = Y(p.y)
    if (cy < -R * 2 || cy > H + R * 2) continue
    tokBoxes.push({ x0: cx - R, x1: cx + R, y0: cy - R, y1: cy + R })
    // facing: where he's going, or square to the ball before the snap
    const v = Math.hypot(p.vx ?? 0, p.vy ?? 0)
    const fx = v > 0.6 ? p.vx / v : 0, fy = v > 0.6 ? p.vy / v : (m.side === 'o' ? dir : -dir)
    const ang = Math.atan2(-fy, fx)
    // a man down: flat, and a little off his spot
    const down = (fallen && (i === play.tackler || i === play.carrier)) || (play && play.tag === 'SACKED' && after && (i === play.carrier || i === play.tackler))
    ctx.save(); ctx.translate(cx, cy)
    if (down) ctx.scale(1.12, 0.78)
    // a man from above: the shoulder pads across him in the jersey with the trim along their edge, the helmet in front
    // with its stripe running the way he faces and the cage at its front, the number on the crown (retro, flat)
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(1.5, 2.5, R * 1.3, R * 0.95, 0, 0, Math.PI * 2); ctx.fill()
    ctx.save(); ctx.rotate(-ang + Math.PI / 2)
    // (in here "up" is the way he faces)
    ctx.fillStyle = kit.pad; ctx.strokeStyle = kit.rim; ctx.lineWidth = Math.max(1.4, R * 0.16)
    ctx.beginPath(); ctx.roundRect(-R * 1.36, -R * 0.3, R * 2.72, R * 1.1, R * 0.5); ctx.fill(); ctx.stroke()
    ctx.fillStyle = kit.fill; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = kit.rim; ctx.globalAlpha = 0.8; ctx.fillRect(-R * 0.13, -R * 0.88, R * 0.26, R * 1.76); ctx.globalAlpha = 1
    ctx.strokeStyle = '#d7dcdf'; ctx.lineWidth = Math.max(1.2, R * 0.14); ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(0, 0, R * 1.04, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(-R * 0.55, -R * 0.84); ctx.lineTo(R * 0.55, -R * 0.84); ctx.stroke()
    ctx.restore()
    ctx.strokeStyle = m.mine ? '#62E29F' : 'rgba(0,0,0,.5)'; ctx.lineWidth = m.mine ? 2.4 : 1
    ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.stroke()
    ctx.font = `${Math.round(R * 1.02)}px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = Math.max(2, R * 0.28); ctx.strokeStyle = inkOn(kit.fill) === '#ffffff' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.6)'; ctx.lineJoin = 'round'
    ctx.strokeText(m.num || '', 0, R * 0.06)
    ctx.fillStyle = inkOn(kit.fill); ctx.fillText(m.num || '', 0, R * 0.06)
    ctx.restore()
    // the ball in his hands
    if (ballNow && ballNow.held === i) drawBall(ctx, cx + R * 1.3, cy + R * 0.15, k, 0.5, 0.72)
    // names: everyone's before the snap, the ball carrier's during and after it
    const showName = m.name && m.role !== 'ol' && m.role !== 'dl' && (!play ? true : (ballNow?.held === i || (after && (play.carrier === i || play.tackler === i))))
    if (showName) labels.push({ cx, cy, name: m.name, below: m.side === 'o' ? dir > 0 : dir < 0, prio: play && play.carrier === i ? 0 : m.mine ? 1 : m.side === 'o' ? 2 : 3 })
  }
  // the names, where they fit: the ball carrier's first, then the offense's, then the defense's; one that would sit on
  // another (or on a man) tries the other side of him, and is left off if that's taken too
  ctx.font = `600 ${W < 500 ? 12 : 13}px ${BODY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const boxes = [...tokBoxes]
  const free = b => !boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)
  labels.sort((a, b) => a.prio - b.prio)
  for (const L of labels) {
    const w = ctx.measureText(L.name).width + 4
    for (const below of [L.below, !L.below]) {
      const ty = L.cy + (below ? R + 8 : -R - 8)
      const b = { x0: L.cx - w / 2, x1: L.cx + w / 2, y0: ty - 7, y1: ty + 7 }
      if (!free(b)) continue
      boxes.push(b)
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,12,8,.85)'; ctx.strokeText(L.name, L.cx, ty)
      ctx.fillStyle = '#fff'; ctx.fillText(L.name, L.cx, ty)
      break
    }
  }
  // the ball: on the ground before the snap, in the air (with its shadow), loose on the turf
  if (!play) drawBall(ctx, X(form.ballX), Y(los) + dir * 0, k, 0)
  else if (ballNow && ballNow.held == null) {
    const lift = (ballNow.h ?? 0) * k * 0.55
    if (ballNow.air) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(X(ballNow.x), Y(ballNow.y), k * 0.5, k * 0.3, 0, 0, Math.PI * 2); ctx.fill() }
    drawBall(ctx, X(ballNow.x), Y(ballNow.y) - lift, k, play.dir > 0 ? 0 : Math.PI, 1 + (ballNow.h ?? 0) * 0.05)
  }
  // what happened, by the spot, once it's over
  if (play && after && play.tag) {
    const b = play.ball[fi]
    const big = play.tag === 'TOUCHDOWN' || play.tag === "IT'S GOOD"
    ctx.font = `${big ? 22 : 15}px ${LABEL}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const word = play.tag
    const w = ctx.measureText(word).width + 18
    const bx = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, X(b.x))), by = Math.max(20, Math.min(H - 20, Y(b.y) - (big ? 44 : 30)))
    ctx.fillStyle = big ? '#62E29F' : 'rgba(8,12,10,.86)'; ctx.beginPath(); ctx.roundRect(bx - w / 2, by - (big ? 16 : 12), w, big ? 32 : 24, 4); ctx.fill()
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
function drawBall(ctx, x, y, k, ang = 0, sc = 1) {
  const L = Math.max(6, k * 0.95) * sc, Wd = Math.max(3.6, k * 0.58) * sc
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang)
  ctx.fillStyle = '#7a3e1c'; ctx.beginPath(); ctx.ellipse(0, 0, Wd, L, 0, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#f6efe4'; ctx.lineWidth = Math.max(1, Wd * 0.22)
  ctx.beginPath(); ctx.moveTo(0, -L * 0.45); ctx.lineTo(0, L * 0.45); ctx.stroke()
  ctx.restore()
}
