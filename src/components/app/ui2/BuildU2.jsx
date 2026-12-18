import { useEffect, useRef, useState } from 'react'
import { sfx, haptic, confetti } from '../../../lib/juice'
import { valToGrade } from '../../../utils/simulation'
import { spectrumColor } from '../../../lib/gradeColors'
import { useCountUp } from '../../../lib/useCountUp'
import { Scramble } from '../MotionText'
import './ui2.css'
import './build.css'

// UI2 phase 3A: the app's build screen (owner 12-17). App only: AppBuildTray, BuildFooter and the build bars load
// this behind IS_APP, so the website never runs it. build.css has the screen's look (every rule under html.is-app).
//   SpinKey          the screen's one primary key, in the thumb zone under the nameplate: SPIN drops the reels and
//                    spins them; while a drafted player waits it reads PICK A TRAIT (or RESPIN when he has nothing
//                    left to give). It presses the spin panel's own SPIN, so every mode's rules (seeded spins, the
//                    Daily, Sandbox's one wheel) stay the panel's.
//   BuildCompleteU2  the moment the last slot fills: the OVR slams down on a chamfered plate and counts up, the
//                    grades land one by one, then the tier stamps on with the hit (and paper for the top tiers).

// ── SpinKey ────────────────────────────────────────────────────────────────────────────────────────────────────
// what the spin panel is doing, read off the page (the panel is SpinScreen's, in the drop sheet over the player)
function readSpin(layout) {
  const sheet = layout?.querySelector('.drop-sheet')
  if (!sheet) return null
  const btn = sheet.querySelector('.spin-btn')
  const spinning = !!sheet.querySelector('.spin-blocker')
  const card = !!sheet.querySelector('.qb-reveal-card')
  const chips = !!sheet.querySelector('.attr-chip:not(.attr-chip--cant)')
  const respin = !!sheet.querySelector('.spin-respin-split')
  return { open: sheet.classList.contains('is-open'), can: !!btn && !btn.disabled && !spinning, spinning, waiting: !spinning && (respin || (card && chips)), chips }
}

export function SpinKey({ fallback = null }) {
  const ref = useRef(null)
  const [st, setSt] = useState(null)
  useEffect(() => {
    const layout = ref.current?.closest('.game-layout')
    if (!layout) return undefined
    let raf = 0, last = ''
    const read = () => { raf = 0; const s = readSpin(layout); const k = JSON.stringify(s); if (k !== last) { last = k; setSt(s) } }
    read()
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(read) })
    mo.observe(layout, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled'] })
    return () => { mo.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  const bar = () => document.querySelector('.drop-bar')
  const press = () => {
    const layout = ref.current?.closest('.game-layout')
    const s = readSpin(layout)
    if (!s) return
    if (s.can) {
      // the reels drop in as they start: the sheet opens (its bar's own tap) and the panel's SPIN is pressed, which
      // plays the spin's sound, ticks and haptics (lib/juice.js)
      if (!s.open) bar()?.click()
      layout.querySelector('.drop-sheet .spin-btn')?.click()
      return
    }
    if (s.waiting) {
      sfx('tap'); haptic('light')
      if (!s.open) { bar()?.click(); return }
      // already open: the traits on offer flash once, where the eye should go
      const at = layout.querySelector('.drop-sheet .spin-panel-scroll')
      if (at) { at.classList.remove('u2b-nudge'); void at.offsetWidth; at.classList.add('u2b-nudge') }
      layout.querySelector('.drop-sheet .attr-chip')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }

  if (!st) return <div ref={ref} className="u2b-act">{fallback}</div>
  const label = st.spinning ? 'SPINNING' : st.waiting ? (st.chips ? 'PICK A TRAIT' : 'RESPIN') : 'SPIN'
  const primary = !st.waiting
  return (
    <div ref={ref} className="u2b-act">
      <button type="button" className={`u2-btn u2-btn--${primary ? 'primary' : 'secondary'} u2b-spin${st.spinning ? ' is-spinning' : ''}${primary && st.can ? ' u2-fx' : ''}`}
        disabled={st.spinning || (!st.can && !st.waiting)} onClick={press} aria-label={label === 'SPIN' ? 'Spin' : label.toLowerCase()}>
        <span className="u2-btn-face" aria-hidden="true" />
        <span className="u2-btn-label" key={label}>{label}</span>
      </button>
    </div>
  )
}

// ── BuildCompleteU2 ────────────────────────────────────────────────────────────────────────────────────────────
const TIERS = [
  { min: 92, name: 'LEGENDARY', tier: 4, color: '#f2c94c' },
  { min: 87, name: 'ELITE', tier: 3, color: '#b678ff' },
  { min: 82, name: 'PRO BOWL', tier: 2, color: '#4ea8ff' },
  { min: 76, name: 'STARTER', tier: 1, color: '#34d399' },
  { min: 0, name: 'DEVELOPING', tier: 0, color: '#9fb3a8' },
]
const tierOf = ovr => TIERS.find(t => ovr >= t.min)
const reduced = () => document.documentElement.classList.contains('bap-reduce-motion')

export function BuildCompleteU2({ complete, ovr, name = null, label = 'OVR', build = null, types = [], attrMap = null }) {
  const was = useRef(complete)
  const [show, setShow] = useState(false)
  const [stage, setStage] = useState(0)     // 0 slammed down → 1 the tier stamped on
  const timers = useRef([])
  const shownAt = useRef(0)
  const tier = tierOf(ovr || 0)
  const chips = types.filter(t => build?.[t])
  useEffect(() => {
    if (complete && !was.current) {
      was.current = complete
      setShow(true); setStage(0); shownAt.current = Date.now()
      window.dispatchEvent(new CustomEvent('bap:build-complete', { detail: { ovr } }))
      sfx('complete', tier.tier); haptic('medium')
      chips.forEach((t, i) => timers.current.push(setTimeout(() => sfx('gradepop', build[t].val), 260 + i * 80)))
      timers.current.push(setTimeout(() => {
        setStage(1); haptic('heavy')
        // paper for the top tiers only (an Elite or a Legendary build), never for a Starter
        if (tier.tier >= 3 && !reduced()) confetti(tier.tier >= 4 ? 170 : 110)
      }, 1080))
      timers.current.push(setTimeout(() => setShow(false), 4200))
      return
    }
    was.current = complete
  }, [complete]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const n = useCountUp(ovr, { run: show, ms: 1000, reset: true })
  if (!show) return null
  const nm = String(name ?? tier.name)
  const close = () => { if (Date.now() - shownAt.current > 500) setShow(false) }
  return (
    <div className={`u2b-bc${stage ? ' is-landed' : ''}`} style={{ '--tier': tier.color }} onClick={close} role="status" aria-label={`Build complete. ${ovr} overall, ${nm}, ${tier.name}`}>
      <i className="u2b-bc-light" aria-hidden="true" />
      <i className="u2b-bc-sweep" aria-hidden="true" />
      <div className="u2b-bc-core">
        <div className="u2b-bc-plate">
          <span className="u2b-bc-rim" aria-hidden="true" />
          <span className="u2b-bc-face" aria-hidden="true" />
          <b className="u2b-bc-num">{n}</b>
          <small className="u2b-bc-lbl">{label}</small>
          <i className="u2b-bc-tier">{tier.name}</i>
        </div>
        <div className={`u2b-bc-name${nm.length > 20 ? ' is-xlong' : nm.length > 14 ? ' is-long' : ''}`}><Scramble text={nm} delay={300} /></div>
        {chips.length > 0 && (
          <ul className={`u2b-bc-grades${chips.length % 2 ? ' is-odd' : ''}`}>
            {chips.map((t, i) => (
              <li key={t} style={{ '--g': spectrumColor(build[t].val), '--i': i }}>
                <span>{attrMap?.[t]?.label ?? t}</span>
                <b>{valToGrade(build[t].val)}</b>
              </li>
            ))}
          </ul>
        )}
        <span className="u2b-bc-tap">TAP TO CONTINUE</span>
      </div>
    </div>
  )
}
