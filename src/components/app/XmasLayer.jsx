// The Christmas skin's moving and drawn pieces (rules and the switch: lib/xmas.js; styles: xmas.css). AppTabBar
// mounts it with `on` true only on the menu pages, so nothing of it is ever behind a game.
// - Snow: a few small, slow flakes on the compositor (transform only). Each fall runs twice and stops, so it never
//   loops for good; arriving on another menu page lets it fall again. It's held while the tab is hidden or a skill
//   game is up, and never shown with Reduce Motion.
// - Garland: pine swags along the top edge, drawn once into an SVG (the same strip, straight, lines Home's
//   MORE WAYS TO PLAY rule: --xm-rule), with a soft frost behind it.
import { useEffect, useMemo } from 'react'
import { xmasOn } from '../../lib/xmas'
import './xmas.css'

const PINE = ['#163f2a', '#1d5236', '#24653f', '#2e7a4c']
const BERRY = '#c4243a', BERRY_LIT = '#e04a58'

// a pine bough along y(x) across one tile (w x h), seamless when repeated; berries (in threes) at the given x's
function bough(w, h, y, berries, seed) {
  let s = seed
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
  const out = []
  const needles = (len, step, widen) => {
    for (let x = -8; x <= w + 8; x += step) {
      const y0 = y(x), slope = (y(x + 0.5) - y(x - 0.5)), ang = Math.atan(slope)
      for (const side of [-1, 1]) {
        const a = ang + side * (0.75 + rnd() * 0.5) + (rnd() - 0.5) * 0.2, l = len * (0.7 + rnd() * 0.5) * widen
        const c = PINE[Math.floor(rnd() * PINE.length)]
        out.push(`<path d="M${x.toFixed(1)} ${y0.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}" stroke="${c}"/>`)
      }
    }
  }
  needles(h * 0.32, 1.6, 1)
  needles(h * 0.22, 2.3, 1)
  const ball = (cx, cy, r) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${BERRY}"/><circle cx="${(cx - r * 0.35).toFixed(1)}" cy="${(cy - r * 0.35).toFixed(1)}" r="${(r * 0.35).toFixed(2)}" fill="${BERRY_LIT}"/>`
  for (const bx of berries) for (const ox of [bx, bx - w, bx + w]) {
    const by = y(ox), r = h * 0.13
    out.push(ball(ox - r * 1.1, by + r * 0.2, r), ball(ox + r * 1.1, by + r * 0.3, r), ball(ox, by - r * 0.7, r))
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g stroke-width="${(h / 14).toFixed(2)}" stroke-linecap="round" fill="none">${out.join('')}</g></svg>`
}
const url = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

// deterministic flakes: x (vw), size, fall time, delay, opacity, sideways drift
function flakes(n, seed) {
  let s = seed
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
  return Array.from({ length: n }, (_, i) => {
    const t = 13 + rnd() * 8
    return {
      x: ((i + rnd()) / n) * 100, size: 2 + Math.round(rnd() * 2 * 10) / 10, t,
      d: i < n / 3 ? -rnd() * t * 0.7 : rnd() * 9, o: 0.35 + rnd() * 0.4, drift: i % 4,
    }
  })
}

export default function XmasLayer({ on, replay }) {
  const live = on && xmasOn()
  const art = useMemo(() => {
    if (!live) return null
    const swag = bough(180, 15, x => 3.5 + 6 * Math.abs(Math.sin((Math.PI * x) / 180)), [0], 7)
    const rule = bough(96, 12, () => 6, [48], 11)
    return { swag: url(swag), rule: url(rule) }
  }, [live])
  const wide = typeof window !== 'undefined' && window.innerWidth >= 900
  const list = useMemo(() => (live ? flakes(wide ? 28 : 16, 3) : []), [live, wide])

  useEffect(() => {
    if (!live) return undefined
    const root = document.documentElement
    root.classList.add('xm-on')
    root.style.setProperty('--xm-rule', art.rule)
    const vis = () => root.classList.toggle('xm-hidden', document.hidden)
    vis()
    document.addEventListener('visibilitychange', vis)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      root.classList.remove('xm-on', 'xm-hidden')
      root.style.removeProperty('--xm-rule')
    }
  }, [live, art])

  if (!live) return null
  return (
    <>
      <div className="xm-top" aria-hidden="true"><i className="xm-garland" style={{ backgroundImage: art.swag }} /></div>
      <div className="xm-snow" key={replay} aria-hidden="true">
        {list.map((f, i) => (
          <i key={i} style={{ left: `${f.x}vw`, width: f.size, height: f.size, opacity: f.o, animationName: `xmFall${f.drift}`, animationDuration: `${f.t}s`, animationDelay: `${f.d}s` }} />
        ))}
      </div>
    </>
  )
}
