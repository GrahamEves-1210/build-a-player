import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { sfx } from '../../lib/juice'
import { IconClose } from './icons'
import './asgbox.css'

// THE ALL-STAR GAME'S BOX SCORE (lib/allStarGame.js asgGame: basketball Career's game at the break): the score, then
// each conference's twelve, the five starters first, in the box score sheet's look (SquadSeason.jsx BoxSheet: .bx-t). His row is
// lit; the MVP is marked. box: { E, W, e, w, win, mvp }; owner: his name on the page (the build's name)
const CONF = { E: 'East', W: 'West' }
// (look: a Career in another era hands in its root's era classes, AppCareer.jsx eraLook: the sheet is portaled out of it)
export default function AsgBox({ box, year, onClose, look = '' }) {
  const [tab, setTab] = useState(() => ((box.E ?? []).some(x => x.me) ? 'E' : (box.W ?? []).some(x => x.me) ? 'W' : box.win ?? 'E'))
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  const rows = box[tab] ?? []
  const sides = box.win === 'W' ? ['W', 'E'] : ['E', 'W']
  return createPortal(
    <div className={`ss-overlay sq-box-overlay${look}`} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="ss-sheet sq-box" role="dialog" aria-modal="true" aria-labelledby="asg-box-title">
        <div className="ss-head">
          <span className="bx-where" id="asg-box-title">{`${year ? `${year} ` : ''}NBA All-Star Game`}</span>
          <button className="ss-close" onClick={onClose} aria-label="Close"><IconClose size={15} /></button>
        </div>
        <div className="asg-score">
          {sides.map(k => <span key={k} className={box.win === k ? 'is-win' : ''}><small>{CONF[k]}</small><b>{k === 'E' ? box.e : box.w}</b></span>)}
          <em>Final</em>
        </div>
        {box.mvp && <p className="asg-mvp">{`MVP: ${box.mvp}`}</p>}
        <section className="bx-sec">
          <h3 className="bx-h">Player stats</h3>
          <div className="bx-seg" role="tablist" aria-label="Conference">
            {['E', 'W'].map(k => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => { setTab(k); sfx('tap') }}>{CONF[k]}</button>)}
          </div>
          <div className="bx-scroll">
            <div className="bx-t asg-t" role="table" aria-label={`${CONF[tab]} players`}>
              <div className="bx-t-row bx-t-head" role="row"><span className="bx-t-k">Player</span><span>MIN</span><span>PTS</span><span>REB</span><span>AST</span></div>
              {rows.map(x => (
                <div key={x.name} className={`bx-t-row${x.me ? ' is-mine' : ''}`} role="row">
                  <span className="bx-t-name"><b>{x.name}</b><small>{`${x.team}${x.name === box.mvp ? ', MVP' : ''}`}</small></span>
                  <span>{x.min}</span><span>{x.pts}</span><span>{x.reb}</span><span>{x.ast}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>,
    document.body,
  )
}
