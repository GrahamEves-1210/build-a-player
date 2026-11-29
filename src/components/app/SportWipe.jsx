import { useEffect, useState } from 'react'
import { onSportSwap } from '../../lib/sportSwitch'

// The sport switch (owner 11-28/29): a 3px line in the new sport's colour draws along the top edge, ~1/3 s, then
// fades. No ball. Nothing under Reduce Motion. Styling: app-game.css "SPORT WIPE".
const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// (owner 11-28: the full-screen slab was too much; "subtle and lightweight": a thin line in the new sport's colour runs
// along the top edge in about a third of a second, then it's gone (no ball, 11-29). It covers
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
  return (
    <div key={w.n} className={`sw sw--${w.to}`} aria-hidden="true">
      <i className="sw-line" />
    </div>
  )
}
