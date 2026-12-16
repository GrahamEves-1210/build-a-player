// SIXTY FEET's diamond: the field from above as a flat diagram, the whole of the game's "animation". The bases, the
// runners as markers in the batting side's colour. A ball in play draws as a line out to where it came down
// (an arc for a fly, straight along the ground for a grounder), then the runners move base to base; a home run's line
// leaves the park. The distances are eased (the infield drawn bigger than it is) so a phone can read it.
//   <Diamond bases={[1st, 2nd, 3rd]} color anim={{ key, before: [..], after: [..], play, runs, walk }} />
import { useEffect, useRef, useState } from 'react'

const HOME = { x: 60, y: 100 }
// metres from home (x toward first, z toward centre) → the diagram
const R = d => 78 * Math.pow(Math.max(0, d) / 112, 0.72)
const toSvg = (x, z) => { const a = Math.atan2(x, z), r = R(Math.hypot(x, z)); return { x: HOME.x + r * Math.sin(a), y: HOME.y - r * Math.cos(a) } }
const BASE = [toSvg(0, 0), toSvg(19.4, 19.4), toSvg(0, 38.8), toSvg(-19.4, 19.4)]   // home, 1st, 2nd, 3rd
const FENCE = Array.from({ length: 19 }, (_, i) => { const a = (-45 + i * 5) * Math.PI / 180, d = 100 + 12 * Math.cos(a * 2); return toSvg(Math.sin(a) * d, Math.cos(a) * d) })
const fencePath = `M${HOME.x} ${HOME.y} L${FENCE.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')} Z`
const infield = `M${BASE[0].x} ${BASE[0].y} L${BASE[1].x} ${BASE[1].y} L${BASE[2].x} ${BASE[2].y} L${BASE[3].x} ${BASE[3].y} Z`

// where the hitter ends up: 0-2 a base, 3 home, -1 out (or nobody new on)
const BATTER = { '1B': 0, '2B': 1, '3B': 2, HR: 3, FC: 0 }
// who goes where: the lead runners score, the rest take the bases that are taken after, lead first; the batter his
function moves({ before, after, play, runs = 0, walk = false }) {
  const bt = walk ? 0 : play ? (BATTER[play.kind] ?? -1) : -1
  const on = [2, 1, 0].filter(i => before[i])
  const taken = [2, 1, 0].filter(i => after[i] && i !== bt)
  let scoring = Math.max(0, runs - (bt === 3 ? 1 : 0))
  const out = []
  for (const i of on) {
    if (scoring > 0) { out.push({ from: i + 1, to: 4 }); scoring--; continue }
    const t = taken.shift()
    out.push(t == null ? { from: i + 1, to: i + 1, gone: true } : { from: i + 1, to: t + 1 })
  }
  if (bt >= 0) out.push({ from: 0, to: bt + 1, batter: true })
  return out
}
// a runner's place along the base path, from base a to base b (1-4; 4 is home), k 0-1
function along(a, b, k) {
  const n = Math.max(0, b - a)
  if (!n) return BASE[a % 4]
  const u = k * n, i = Math.min(n - 1, Math.floor(u)), f = u - i
  const p = BASE[(a + i) % 4], q = BASE[(a + i + 1) % 4]
  return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f }
}

export function Diamond({ bases = [false, false, false], color = '#f4f1e8', anim = null, tight = false, className = '' }) {
  const [t, setT] = useState(1)
  const raf = useRef(0)
  useEffect(() => {
    if (!anim) { setT(1); return }
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setT(1); return }
    const t0 = performance.now(), dur = anim.play?.kind === 'HR' ? 1700 : 1200
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); setT(k); if (k < 1) raf.current = requestAnimationFrame(step) }
    setT(0); raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [anim?.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const ballK = Math.min(1, t / 0.45), runK = Math.max(0, Math.min(1, (t - 0.3) / 0.7))
  const play = anim?.play
  // the ball: a fly arcs (the control point pulled up by its hang), a grounder runs along the ground
  let ball = null
  if (play?.at) {
    const hr = play.kind === 'HR'
    const end = hr ? (() => { const a = Math.atan2(play.at.x, play.at.z); return toSvg(Math.sin(a) * 140, Math.cos(a) * 140) })() : toSvg(play.at.x, play.at.z)
    const fly = !['GO', 'DP', 'FC'].includes(play.kind) && (play.hang ?? 1) > 0.7
    const mid = { x: (HOME.x + end.x) / 2, y: (HOME.y + end.y) / 2 - (fly ? Math.min(26, 8 + (play.hang ?? 1) * 6) : 0) }
    const d = `M${HOME.x} ${HOME.y} Q${mid.x.toFixed(1)} ${mid.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
    ball = { d, end, mid, fly, hr, out: play.out }
  }
  const runners = anim && t < 1 ? moves(anim) : null
  return (
    <svg className={`sxd ${className}`} style={{ '--rc': color }} viewBox={tight ? '8 26 104 82' : '0 0 120 108'} aria-label={`Runners: ${['first', 'second', 'third'].filter((_, i) => bases[i]).join(', ') || 'bases empty'}`}>
      <defs><clipPath id="sxd-park"><rect x="0" y="0" width="120" height="108" /></clipPath></defs>
      <path d={fencePath} className="sxd-field" />
      <path d={infield} className="sxd-infield" />
      {[1, 2, 3].map(i => <rect key={i} x={BASE[i].x - 4.6} y={BASE[i].y - 4.6} width="9.2" height="9.2" transform={`rotate(45 ${BASE[i].x} ${BASE[i].y})`} className={`sxd-base${!runners && bases[i - 1] ? ' is-on' : ''}`} />)}
      <path d={`M${HOME.x - 3} ${HOME.y - 3} h6 v3 l-3 3 l-3 -3 Z`} className="sxd-home" />
      {ball && (
        <g clipPath="url(#sxd-park)">
          <path d={ball.d} pathLength="1" className={`sxd-ball-line${ball.fly ? ' is-fly' : ''}${ball.hr ? ' is-hr' : ''}`} style={{ strokeDasharray: `${ballK} 1` }} />
          {ballK < 1 && (() => { const u = ballK, a = 1 - u, q = { x: a * a * HOME.x + 2 * a * u * ball.mid.x + u * u * ball.end.x, y: a * a * HOME.y + 2 * a * u * ball.mid.y + u * u * ball.end.y }; return <circle cx={q.x} cy={q.y} r="2.8" className="sxd-ballhead" /> })()}
          {ballK >= 1 && !ball.hr && <circle cx={ball.end.x} cy={ball.end.y} r="2.6" className={`sxd-land${ball.out ? ' is-out' : ''}`} />}
        </g>
      )}
      {/* a run in: home flashes and the count of them */}
      {anim?.runs > 0 && runK > 0.8 && t < 1 && (
        <g className="sxd-score"><circle cx={HOME.x} cy={HOME.y} r={6 + (runK - 0.8) * 40} style={{ opacity: Math.max(0, 1 - (runK - 0.8) * 5) }} /><text x={HOME.x + 10} y={HOME.y - 8}>+{anim.runs}</text></g>
      )}
      {(runners ?? [1, 2, 3].filter(i => bases[i - 1]).map(i => ({ from: i, to: i }))).map((m, i) => {
        if (m.gone && runK > 0.5) return null
        const p = along(m.from, m.to, runK)
        return <circle key={i} cx={p.x} cy={p.y} r="5.4" className="sxd-runner" style={{ '--rc': color, opacity: m.gone ? 1 - runK : 1 }} />
      })}
    </svg>
  )
}
