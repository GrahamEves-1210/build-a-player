import { useEffect, useState } from 'react'
import { onSportSwap } from '../../lib/sportSwitch'
import { BallFootball, BallBasketball, BallSoccer, BallBaseball } from './balls'

// The sport switch's wipe (owner 11-28): a slab in the new sport's colour, on the dock's slant, slams across as the
// tap lands, holds while the other game's Home goes in under it (lib/sportSwitch.js swaps the root at once: nothing
// waits on this), then sweeps off to the right. The sport's ball crosses it once: the football on a spiral, the
// basketball bouncing, the soccer ball rolling, the baseball spinning on its seams. Transforms only, one shot each
// (no loop), nothing at all under Reduce Motion. Styling: app-game.css "SPORT WIPE".
const BALL = { nfl: BallFootball, bucket: BallBasketball, soccer: BallSoccer, baseball: BallBaseball }
const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// (owner 11-28: the full-screen slab was too much; "subtle and lightweight": a thin line in the new sport's colour runs
// along the top edge in about a third of a second with the sport's ball riding its tip, then it's gone. It covers
// nothing and waits on nothing)
export default function SportWipe() {
  const [w, setW] = useState(null)   // { to, n }
  useEffect(() => onSportSwap((to, how) => {
    if (how !== 'push' || reduced()) return
    setW(x => ({ to, n: (x?.n ?? 0) + 1 }))
  }), [])
  const n = w?.n
  useEffect(() => {
    if (!n) return
    const t = setTimeout(() => setW(x => (x && x.n === n ? null : x)), 700)
    return () => clearTimeout(t)
  }, [n])
  if (!w) return null
  const Ball = BALL[w.to] ?? BallFootball
  return (
    <div key={w.n} className={`sw sw--${w.to}`} aria-hidden="true">
      <i className="sw-line" />
      <span className="sw-ball"><span className="sw-ball-r"><Ball size={18} /></span></span>
    </div>
  )
}
