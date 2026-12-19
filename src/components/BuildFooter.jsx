// The build screen's OVR panel, the nameplate: the OVR inside its ring on the left, a rule, then the
// position, the archetype as the title and the height / weight; SIMULATE with a square SHARE beside it.
// ReportCard works out the numbers and hands them in; this only lays them out. Every sport and position
// uses it: the sport's colours come through --btn-start / --btn-end / --btn-txt / --accent.
import { APP_CLEAN } from '../lib/appClean'
import './buildFooter.css'
import './app/ovh-build.css'
import { useEffect, useRef, useState, useSyncExternalStore, lazy, Suspense } from 'react'
import { easeOut } from '../lib/useCountUp'
import OvhSheet from './app/ovh/Sheet'
import { IconSliders } from './app/icons'
import { IS_APP } from '../lib/platform'
import { useClassicHome } from '../lib/homeLook'   // Classic Home: the classic spin screen keeps the website's footer (lib/classicSpin.js)
// the app: SPIN under the nameplate, the build screen's one primary key in the thumb zone (UI2 phase 3A, ui2/BuildU2.jsx)
const SpinKey = IS_APP ? lazy(() => import('./app/ui2/BuildU2').then(m => ({ default: m.SpinKey }))) : null

// the app on a phone: the sandbox card and the fan line go in the OPTIONS sheet (app overhaul, owner 12-02)
const PHONE_Q = '(max-width: 768px)'
const subPhone = fn => { const m = window.matchMedia(PHONE_Q); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn) }
const usePhoneApp = () => useSyncExternalStore(subPhone, () => IS_APP && window.matchMedia(PHONE_Q).matches, () => false)

// the ring's colour: the game's OVR tiers (the old ring's colours), flat (lib/gradeColors.js, shared with the design system)
import { ovrTierColor } from '../lib/gradeColors'
export { ovrTierColor }

const R = 44, SW = 6, BOX = 2 * R + SW, C = 2 * Math.PI * R

// While the build fills, the ring is one segment a trait slot, lit as they land; once it's complete the
// ring fills to the OVR (out of 99) in the tier's colour, the way 2K rings an overall.
function OvrRing({ ovr, filled, total }) {
  const complete = filled === total
  const segs = []
  if (!complete) {
    const step = C / total, gap = total > 1 ? Math.min(5, step * 0.22) : 0
    for (let i = 0; i < total; i++) {
      segs.push(
        <circle key={i} cx={BOX / 2} cy={BOX / 2} r={R} className={`rcf-ring-seg${i < filled ? ' on' : ''}`}
          strokeDasharray={`${step - gap} ${C}`} strokeDashoffset={-(i * step + gap / 2)} />
      )
    }
  }
  const pct = Math.min(99, ovr || 0) / 99
  return (
    <svg className="rcf-ring" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true">
      <g transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}>
        {complete ? (
          <>
            <circle cx={BOX / 2} cy={BOX / 2} r={R} className="rcf-ring-track" />
            <circle cx={BOX / 2} cy={BOX / 2} r={R} className="rcf-ring-fill" stroke={ovrTierColor(ovr)}
              strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
          </>
        ) : segs}
      </g>
    </svg>
  )
}

// The OVR as a pick lands (owner 12-15): it counts from the old number to the new one, and the change rises off it
// ("+3", or "−2" when a weak trait pulls it down). Waits for the chip to land first (lib/chipFly LAND_MS)
function OvrTick({ value }) {
  const [v, setV] = useState(value)
  const [delta, setDelta] = useState(null)   // { n, k }
  const prev = useRef(value)
  useEffect(() => {
    const from = prev.current
    prev.current = value
    if (value == null || from == null || value === from) { setV(value); return }
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('bap-reduce-motion')) { setV(value); return }
    let raf, t0
    const wait = setTimeout(() => {
      setDelta({ n: value - from, k: performance.now() })
      const step = now => {
        t0 ??= now
        const t = Math.min(1, (now - t0) / 520)
        setV(Math.round(from + (value - from) * easeOut(t)))
        if (t < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, 300)
    return () => { clearTimeout(wait); cancelAnimationFrame(raf); setV(value) }
  }, [value])
  return (
    <>
      <span className="rcf-ovr-num">{v ?? '--'}</span>
      {delta && delta.n !== 0 && <span key={delta.k} className={`rcf-ovr-delta${delta.n < 0 ? ' is-down' : ''}`} aria-hidden="true">{delta.n > 0 ? `+${delta.n}` : `−${-delta.n}`}</span>}
    </>
  )
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" /><polyline points="7 8 12 3 17 8" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  )
}

export default function BuildFooter({ ovr, filled, total, arch, heightStr, weightLbs, hands, posLong, ctaLabel, onSimulate, onShare, solo = false, optsOn = false, sheetNote = null, children }) {
  const complete = filled === total
  const classic = useClassicHome()
  const app = IS_APP && !classic   // (the app's own footer pieces; the classic spin screen has the website's)
  const phoneApp = usePhoneApp() && !classic
  const [opts, setOpts] = useState(false)
  const inSheet = phoneApp && !!children
  const shown = filled > 0 && ovr ? ovr : null
  const left = total - filled
  const title = arch || (filled === 0 ? 'Spin to start' : 'Build in progress')
  const stats = [
    ['HT', heightStr],
    ['WT', weightLbs],
    ...(hands !== undefined && hands !== null ? [['B/T', hands]] : []),
  ]
  return (
    <div className={`rcf${solo ? ' is-solo' : ''}${complete ? ' is-complete' : ''}`}>
      <div className="rcf-plate">
        <div className={`rcf-ovr${shown ? '' : ' is-empty'}`}>
          <OvrRing ovr={ovr} filled={filled} total={total} />
          <div className="rcf-ovr-in">
            <OvrTick value={shown} />
            <span className="rcf-ovr-lbl">OVR</span>
          </div>
        </div>
        <div className="rcf-id">
          <div className="rcf-eyebrow">{posLong}</div>
          <div className={`rcf-title${arch ? '' : ' is-idle'}${String(title ?? '').length > 26 ? ' is-xlong' : String(title ?? '').length > 20 ? ' is-long' : ''}`}>{title}</div>
          <div className="rcf-stats">
            {/* (the clean look, app only: a size not known yet isn't shown as -- HT -- WT) */}
            {stats.filter(([, v]) => !APP_CLEAN || classic || v != null).map(([k, v]) => (
              <span key={k} className="rcf-stat rcf-stat--size"><b>{v ?? '--'}</b><small>{k}</small></span>
            ))}
          </div>
        </div>
        {inSheet && (
          <button type="button" className={`ovh-bf-opts${optsOn ? ' is-on' : ''}`} onClick={() => setOpts(true)} aria-label={optsOn ? 'Options: Sandbox is on' : 'Options: Sandbox and Starters Only'}>
            <IconSliders size={22} /><span>{optsOn ? 'SANDBOX' : 'OPTIONS'}</span>
          </button>
        )}
      </div>
      {!solo && (
        <div className="rcf-actions">
          {(cta => (SpinKey && app && !complete ? <Suspense fallback={cta}><SpinKey fallback={cta} /></Suspense> : cta))(
            <button type="button" className={`rcf-cta${complete ? '' : ' is-locked'}${app && complete ? ' u2-btn u2-btn--primary u2-fx' : ''}`} onClick={complete ? onSimulate : undefined} disabled={!complete}>
              {app && complete && <span className="u2-btn-face" aria-hidden="true" />}
              {app && complete ? <span className="u2-btn-label">{ctaLabel}</span> : complete ? ctaLabel : <>{left} {left === 1 ? 'slot' : 'slots'} remaining</>}
            </button>
          )}
          {complete && (
            <button type="button" className="rcf-share" onClick={onShare} aria-label="Share Build"><ShareIcon /><span>Share</span></button>
          )}
        </div>
      )}
      {inSheet ? (
        <OvhSheet open={opts} onClose={() => setOpts(false)} eyebrow={posLong} title="Build options" className="ovh-bf-sheet">
          {/* (Edit Ratings opens its own screen: the sheet steps aside for it) */}
          <div onClickCapture={e => { if (e.target.closest?.('.ag-sandbox-edit')) setOpts(false) }}>{children}</div>
          {sheetNote && <div className="ovh-bf-note">{sheetNote}</div>}
        </OvhSheet>
      ) : children}
    </div>
  )
}
