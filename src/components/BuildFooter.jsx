// The build screen's OVR panel in its two trial looks (lib/ovrLook.js: ?ovr=a / ?ovr=b on the dev server).
// ReportCard works out the numbers and hands them in; this only lays them out. Every sport and position
// uses it: the sport's colours come through --btn-start / --btn-end / --btn-txt / --accent.
import './buildFooter.css'

// a rating card's tier, the way the card games colour them
function tier(ovr) {
  if (!ovr) return 'none'
  if (ovr >= 90) return 'gold'
  if (ovr >= 80) return 'silver'
  return 'bronze'
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" /><polyline points="7 8 12 3 17 8" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  )
}

// one bar a trait slot, lit as they're placed
function Meter({ filled, total }) {
  return (
    <div className="rcf-meter" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}
    </div>
  )
}

export default function BuildFooter({ look, ovr, filled, total, arch, heightStr, weightLbs, hands, posShort, posLong, who, ctaLabel, onSimulate, onShare, solo = false, children }) {
  const complete = filled === total
  const shown = filled > 0 && ovr ? ovr : null
  const left = total - filled
  const title = arch || (filled === 0 ? 'Spin to start' : 'Build in progress')
  const stats = [
    ['HT', 'Height', heightStr],
    ['WT', 'Weight', weightLbs],
    ...(hands !== undefined && hands !== null ? [['B/T', 'Bats/Throws', hands]] : []),
  ]
  const cta = !solo && (
    <button type="button" className={`rcf-cta${complete ? '' : ' is-locked'}`} onClick={complete ? onSimulate : undefined} disabled={!complete}>
      {complete ? ctaLabel : <>{left} {left === 1 ? 'slot' : 'slots'} remaining</>}
    </button>
  )

  if (look === 'b') {
    return (
      <div className={`rcf rcf--b${solo ? ' is-solo' : ''}${complete ? ' is-complete' : ''}`}>
        <div className="rcf-head">
          <div className={`rcf-badge rcf-badge--${tier(shown)}`}>
            <span key={shown ?? 'none'} className="rcf-badge-num">{shown ?? '--'}</span>
            <span className="rcf-badge-lbl">OVR</span>
          </div>
          <div className="rcf-id">
            <div className="rcf-eyebrow">
              <span>{posShort}</span><span className="rcf-dot" aria-hidden="true" /><span className="rcf-who">{who}</span>
            </div>
            <div className={`rcf-title${arch ? '' : ' is-idle'}`}>{title}</div>
          </div>
          {complete && !solo && (
            <button type="button" className="rcf-share-b" onClick={onShare} aria-label="Share Build"><ShareIcon /><span>Share</span></button>
          )}
        </div>
        <div className="rcf-strip">
          {stats.map(([k, long, v]) => (
            <div key={k} className="rcf-cell rcf-cell--size">
              <span className="rcf-cell-lbl">{long}</span>
              <span className="rcf-cell-val">{v ?? '--'}</span>
            </div>
          ))}
          <div className="rcf-cell rcf-cell--traits">
            <span className="rcf-cell-lbl">Traits</span>
            <span className="rcf-cell-val">{filled}<small>/{total}</small></span>
            <Meter filled={filled} total={total} />
          </div>
        </div>
        {cta}
        {children}
      </div>
    )
  }

  // A: the nameplate
  return (
    <div className={`rcf rcf--a${solo ? ' is-solo' : ''}${complete ? ' is-complete' : ''}`}>
      <div className="rcf-plate">
        <div className={`rcf-ovr${shown ? '' : ' is-empty'}`}>
          <span className="rcf-ovr-lbl">OVR</span>
          <span key={shown ?? 'none'} className="rcf-ovr-num">{shown ?? '--'}</span>
        </div>
        <div className="rcf-id">
          <div className="rcf-eyebrow">{posLong}</div>
          <div className={`rcf-title${arch ? '' : ' is-idle'}`}>{title}</div>
          <div className="rcf-stats">
            {stats.map(([k, , v]) => (
              <span key={k} className="rcf-stat rcf-stat--size"><b>{v ?? '--'}</b><small>{k}</small></span>
            ))}
            {!complete && <span className="rcf-stat rcf-stat--traits"><b>{filled}/{total}</b><small>Traits</small></span>}
          </div>
        </div>
      </div>
      {!complete && <Meter filled={filled} total={total} />}
      {!solo && (
        <div className="rcf-actions">
          {cta}
          {complete && (
            <button type="button" className="rcf-share-a" onClick={onShare} aria-label="Share Build"><ShareIcon /><span>Share</span></button>
          )}
        </div>
      )}
      {children}
    </div>
  )
}
