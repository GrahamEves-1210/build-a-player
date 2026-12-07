// Dev harness for watching 2M Drill snaps (not shipped: scripts/ only). Plays any call headless through the real
// field renderer and hands back contact sheets, or plays one live on the page.
//   /scripts/final-drive/watch.html      window.__fd.play({...}) · __fd.sheet({...}) · __fd.live() · __fd.bench()
import * as E from '/src/lib/finalDrive/engine.js'
import * as D from '/src/lib/finalDrive/drives.js'
import * as PL from '/src/lib/finalDrive/plays.js'
import * as SIM from '/src/lib/finalDrive/sim22.js'
import * as LV from '/src/lib/finalDrive/live22.js'
import * as KICK from '/src/lib/finalDrive/kick22.js'
import { drawField } from '/src/components/finalDrive/FieldView.jsx'

const cur = { play: null, F: null, drive: null, s: null, res: null }
// a kick on the live bodies: call 'punt' (net = yl's spot: e.g. punt with ytg as the net) or 'ko' / 'ko-tb' / 'ko-td' /
// 'onside' (yl: the receiving team's spot after the return)
function kick({ call, seed = 1, yl = 60, ytg = 40, drive = 0 }) {
  const d = D.ALL[drive % D.ALL.length], s = E.startState(d)
  let F, anim
  if (call === 'punt') {
    s.yl = yl; s.pos = 0
    const men = PL.lineup(d)
    F = SIM.formation({ offTeam: 0, losY: 100 - yl, ballX: 26.67, drive: d, men, qbName: 'Guest', look: 'light', kind: 'punt', seed })
    anim = KICK.puntPlay(F, { ev: 'punt', team: 0, net: ytg, tb: ytg >= yl }, { seed })
  } else {
    const e = call === 'onside' ? { ev: 'onside', team: 0, got: seed % 2 === 0, yl: seed % 2 === 0 ? 52 : 48 } : call === 'ko-tb' ? { ev: 'kickoff', team: 0, yl: 65, tb: true } : call === 'ko-td' ? { ev: 'kickoff', team: 0, ret: 'td' } : { ev: 'kickoff', team: 0, yl, tb: false }
    F = KICK.kickFormation({ k: 0, drive: d, onside: call === 'onside' })
    anim = KICK.kickChoreograph(F, e, { seed })
    s.phase = 'kick'
  }
  Object.assign(cur, { play: { ...anim, F, key: seed }, F, drive: d, s, res: { kind: call, why: anim.why, misses: anim.misses } })
  return { res: cur.res, tag: anim.tag, T: anim.T, n: anim.frames.length, routes: '', cov: 'kick', me: d.me, opp: d.opp }
}
function play(args = {}) { if (/^(punt|ko|onside)/.test(args.call ?? '')) return kick(args); return play0(args) }
function play0({ call = 'quick_strong', seed = 1, def = 'soft', look = null, tid = null, yl = 60, ytg = 10, down = 1, drive = 0, ballX = 26.67, oob = false, offTeam = 0, t = 100, mine: mine0 = null } = {}) {
  const d = D.ALL[drive % D.ALL.length], s = E.startState(d)
  s.yl = yl; s.ytg = Math.min(ytg, yl); s.down = down; s.t = t; s.pos = offTeam
  s.look = look ?? (def === 'blitz' ? 'blitz' : def === 'load' ? 'load' : seed % 2 ? 'shell' : 'light')
  const men = PL.withConcept(PL.lineup(d), s, { ballX, seed })
  const F = SIM.formation({ offTeam, losY: offTeam === 0 ? 100 - yl : yl, ballX, drive: d, men, qbName: 'Guest', look: offTeam === 0 ? s.look : 'light', kind: call === 'fg' ? 'fg' : 'normal', under: call === 'qb_sneak' || call === 'spike' || call === 'kneel', seed })
  F.toGo = s.ytg < s.yl ? s.ytg : null
  const mine = mine0 ?? offTeam === 0
  const { res, anim } = LV.livePlay(F, { call, def, q: E.qbMods(null), yl, ytg: s.ytg, down, oob, mine, routeOf: mine ? Object.fromEntries(men.map(m => [m.id, m.route])) : null, tid, seed, t, clock: oob ? 'stop' : null, fg: call === 'fg' ? { good: seed % 3 !== 0, miss: seed % 2 ? 'wide right' : 'short' } : null })
  Object.assign(cur, { play: { ...anim, F, key: seed }, F, drive: d, s, res })
  return { res, tag: anim.tag, T: anim.T, n: anim.frames.length, routes: men.map(m => `${m.id}:${m.route}`).join(' '), cov: res.cov, me: d.me, opp: d.opp }
}
// a contact sheet of the current play: n frames from t0 to t1 (seconds; default the whole play), each w x h
function sheet({ n = 8, w = 390, h = 460, t0 = 0, t1 = null, cols = n, label = '', scale = 1 } = {}) {
  const P = { s: cur.s, drive: cur.drive, form: cur.F, play: cur.play, playKey: cur.play.key }
  const T1 = t1 ?? cur.play.T + 0.6
  const one = document.createElement('canvas'); one.width = w; one.height = h
  const x1 = one.getContext('2d')
  const rows = Math.ceil(n / cols)
  const out = document.createElement('canvas'); out.width = cols * (w + 4); out.height = rows * (h + 22) + (label ? 26 : 0)
  const xo = out.getContext('2d'); xo.fillStyle = '#0b0f0c'; xo.fillRect(0, 0, out.width, out.height)
  const top = label ? 26 : 0
  if (label) { xo.fillStyle = '#fff'; xo.font = '600 16px system-ui'; xo.textBaseline = 'middle'; xo.fillText(label, 6, 13) }
  const S = { cam: null }
  // (the camera eases: walk it through the play so each frame's view is the one a player would see)
  let tc = 0
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? t0 : t0 + (T1 - t0) * i / (n - 1)
    for (; tc < t; tc += 1 / 60) drawField(x1, w, h, P, tc, S)
    drawField(x1, w, h, P, t, S)
    const cx = (i % cols) * (w + 4), cy = top + Math.floor(i / cols) * (h + 22)
    xo.drawImage(one, cx, cy)
    xo.fillStyle = '#9fb'; xo.font = '13px system-ui'; xo.textBaseline = 'middle'; xo.fillText(`t=${t.toFixed(2)}s`, cx + 4, cy + h + 11)
  }
  if (scale !== 1) { const sm = document.createElement('canvas'); sm.width = Math.round(out.width * scale); sm.height = Math.round(out.height * scale); const xs = sm.getContext('2d'); xs.imageSmoothingQuality = 'high'; xs.drawImage(out, 0, 0, sm.width, sm.height); return sm.toDataURL('image/png') }
  return out.toDataURL('image/png')
}
// the play on the page in real time, as the game shows it (rAF), with the frame times measured
function live({ w = innerWidth, h = Math.min(540, Math.max(360, innerHeight * 0.54)), speed = 1 } = {}) {
  return new Promise(resolve => {
    const cv = document.getElementById('cv'), dpr = Math.min(2, devicePixelRatio || 1)
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr)
    const ctx = cv.getContext('2d'), S = { cam: null }
    const P = { s: cur.s, drive: cur.drive, form: cur.F, play: cur.play, playKey: cur.play.key }
    const t0 = performance.now(), dts = [], draws = []
    let last = t0
    const f = now => {
      const t = (now - t0) / 1000 * speed
      dts.push(now - last); last = now
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const a = performance.now(); drawField(ctx, w, h, P, t, S); draws.push(performance.now() - a)
      if (t < cur.play.T + 0.9) requestAnimationFrame(f)
      else { dts.shift(); const srt = a => a.slice().sort((x, y) => x - y), q = (a, p) => srt(a)[Math.floor(a.length * p)]; resolve({ frames: dts.length, dtMean: dts.reduce((a, b) => a + b, 0) / dts.length, dtP95: q(dts, 0.95), dtMax: Math.max(...dts), drawMean: draws.reduce((a, b) => a + b, 0) / draws.length, drawP95: q(draws, 0.95), drawMax: Math.max(...draws) }) }
    }
    requestAnimationFrame(f)
  })
}
// the cost of simulating a snap, and of drawing a frame, without the display in the way
function bench({ n = 60, w = 390, h = 460 } = {}) {
  const calls = ['quick_strong', 'deep_weak', 'rb_inside_strong', 'pa_short', 'screen', 'rb_out_weak']
  let sim = 0, simMax = 0
  for (let i = 0; i < n; i++) { const a = performance.now(); play({ call: calls[i % calls.length], seed: 100 + i }); const d = performance.now() - a; sim += d; simMax = Math.max(simMax, d) }
  const one = document.createElement('canvas'); one.width = w * 2; one.height = h * 2
  const x1 = one.getContext('2d'); x1.setTransform(2, 0, 0, 2, 0, 0)
  const P = { s: cur.s, drive: cur.drive, form: cur.F, play: cur.play, playKey: cur.play.key }, S = { cam: null }
  const ds = []
  for (let t = 0; t < cur.play.T; t += 1 / 60) { const a = performance.now(); drawField(x1, w, h, P, t, S); ds.push(performance.now() - a) }
  ds.sort((a, b) => a - b)
  return { simMean: sim / n, simMax, drawMean: ds.reduce((a, b) => a + b, 0) / ds.length, drawP95: ds[Math.floor(ds.length * 0.95)], drawMax: ds[ds.length - 1] }
}
window.__fd = { play, sheet, live, bench, cur, E, D, PL, SIM, LV }
document.fonts?.load("20px 'BAP Anton'").finally(() => { window.__fdReady = true })
