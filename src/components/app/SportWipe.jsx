import { useEffect, useState } from 'react'
import { onSportSwap } from '../../lib/sportSwitch'
import { BallFootball, BallBasketball, BallSoccer, BallBaseball } from './balls'

// The sport switch's wipe (owner 11-28): a slab in the new sport's colour, on the dock's slant, slams across as the
// tap lands, holds while the other game's Home goes in under it (lib/sportSwitch.js swaps the root at once: nothing
// waits on this), then sweeps off to the right. The sport's ball crosses it once: the football on a spiral, the
// basketball bouncing, the soccer ball rolling, the baseball spinning on its seams. Transforms only, one shot each
// (no loop), nothing at all under Reduce Motion. Styling: app-game.css "SPORT WIPE".
const BALL = { nfl: BallFootball, bucket: BallBasketball, soccer: BallSoccer, baseball: BallBaseball }
const HOLD_MIN = 150   // ms the slab covers at least, so the ball is seen on it
const HOLD_MAX = 700   // and at most, should the new Home be slow to draw

const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function SportWipe() {
  const [w, setW] = useState(null)   // { to, n, out }
  useEffect(() => onSportSwap((to, how) => {
    if (how !== 'push' || reduced()) return
    document.documentElement.style.setProperty('--sw-h', `${window.innerHeight}px`)
    setW(x => ({ to, n: (x?.n ?? 0) + 1, out: false, at: performance.now(), shown: false }))
  }), [])
  // the new Home is in (main.jsx's Game): off it goes, once the slab has held its minimum
  useEffect(() => {
    const on = () => setW(x => (x && !x.shown ? { ...x, shown: true } : x))
    window.addEventListener('bap:sport-shown', on)
    return () => window.removeEventListener('bap:sport-shown', on)
  }, [])
  const n = w?.n, shown = w?.shown, out = w?.out
  useEffect(() => {
    if (!n || out) return
    const wait = shown ? Math.max(0, HOLD_MIN - (performance.now() - w.at)) : HOLD_MAX
    const t = setTimeout(() => setW(x => (x && x.n === n ? { ...x, out: true } : x)), wait)
    return () => clearTimeout(t)
  }, [n, shown, out]) // eslint-disable-line react-hooks/exhaustive-deps
  // (gone when the sweep ends; the timer is the backstop for a tab in the background, where animations don't end)
  useEffect(() => {
    if (!n || !out) return
    const t = setTimeout(() => setW(x => (x && x.n === n ? null : x)), 600)
    return () => clearTimeout(t)
  }, [n, out])
  if (!w) return null
  const Ball = BALL[w.to] ?? BallFootball
  return (
    <div key={w.n} className={`sw sw--${w.to}${w.out ? ' is-out' : ''}`} aria-hidden="true"
      onAnimationEnd={e => { if (e.animationName === 'sw-out') setW(x => (x && x.n === w.n ? null : x)) }}>
      <div className="sw-slab"><i className="sw-edge" /></div>
      <div className="sw-ball"><span className="sw-ball-y"><span className="sw-ball-r"><Ball size={120} /></span></span></div>
    </div>
  )
}
