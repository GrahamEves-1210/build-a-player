import { useProgress } from '../../lib/progress'
import { RatingHero, ModeStats, NextGoals, OnlineTierLadder } from './OnlineRecord'
import { IconClose, IconArrow } from './icons'
import EmptyState from './EmptyState'

// Online screen (Trait Auction / Blacktop cards → YOUR RECORD): the rating
// and ladder, each live mode's full numbers, and the next goals to chase.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

export default function AppOnline({ sport = 'nfl', onClose }) {
  const p = useProgress()
  const o = p.stats?.online ?? { played: 0 }
  return (
    <div className={`ag-screen ol ol--${sport} ovh-sticky`}>
      <div className="ag-screen-head">
        <div><h1 className="ag-h1">Online</h1></div>
        <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
      </div>
      <div className="ol-body">
        <RatingHero />
        <OnlineTierLadder />
        {!p.signedIn && <p className="ol-note">Playing as Guest. <button onClick={() => window.dispatchEvent(new CustomEvent('bap:auth'))}>Sign in</button> to keep this record on an account.</p>}
        {o.played === 0 && (
          <div className="ag-pop"><EmptyState kind="duo" mid="vs" title="No online games yet" /></div>
        )}
        <NextGoals limit={3} />
        <ModeStats mode="compete" full />
        <ModeStats mode="bt1" full />
        <ModeStats mode="bt2" full />
        <ModeStats mode="btk" full />
        {/* 3v3 is gone (11-26): its record shows only for someone who has games on it */}
        {(p.stats?.btGames ?? 0) > 0 && <ModeStats mode="bt" full />}
        <ModeStats mode="h2hB" full />
        {/* football 1v1 has no way in from the new Home: its record shows only for someone who has games on it */}
        {(p.stats?.h2hN?.played ?? 0) > 0 && <ModeStats mode="h2hN" full />}
        <div className="ol-how">
          <span className="ag-eyebrow">RATING POINTS</span>
          <ul>
            <li><b>Trait Auction</b><span>1st +18, 2nd +9, 3rd +3 with 3 bidders; 1st +15, 2nd +8 with 2</span></li>
            <li><b>Blacktop 2v2</b><span>Win +20, loss −12, MVP +5</span></li>
            <li><b>King of the Hill</b><span>Win +20, loss −12</span></li>
            <li><b>Blacktop 1v1</b><span>Win +25, loss −15, forfeit −20</span></li>
          </ul>
        </div>
        <div className="ol-play">
          <button className="ag-btn" onClick={() => { onClose?.(); nav('auction') }}>FIND AN AUCTION <IconArrow size={14} /></button>
          {sport === 'bucket' && <button className="ag-btn ag-btn--ghost" onClick={() => { onClose?.(); nav('blacktop') }}>BLACKTOP</button>}
        </div>
      </div>
    </div>
  )
}
