import { cfbLogo, cfbLogoDark } from './cfbShared'
import { useState } from 'react'
import { LEAVES } from './cfbRecruit'

// The recruiting screens' pieces, shared by Career's Start in College (CareerCollege.jsx) and the one-off
// mode's offers and transfer portal (CFBMode.jsx): the stars, the offer board, the commit button.

export const Stars = ({ n }) => <span className="cfbr-stars" aria-label={`${n} stars`}>{'★'.repeat(n)}<i>{'★'.repeat(5 - n)}</i></span>

// The offers as a recruiting board: one row a school, its numbers in columns, and his role there.
// The job he'd be fighting for shows on the school he taps, in a line (a receiver's is the No. 3 spot:
// the third starting receiver).
// compete (the one-off mode): he plays wherever he signs, so a school where the man there grades out better
// is a job he has to win in camp (COMPETES), not a backup's role
const JOB = { qb: 'the starting job', rb: 'the starting job', wr: 'the No. 3 receiver spot', te: 'the starting job', ol: 'a starting spot on the line', dl: 'a starting spot on the line', lb: 'a starting linebacker spot', db: 'a starting spot in the secondary' }
function jobLine(o, pos, compete) {
  const b = o.bar
  if (!b) return `${JOB[pos].charAt(0).toUpperCase() + JOB[pos].slice(1)} is open.`
  if (compete) return o.starts ? `Takes ${JOB[pos]} from ${b.name} (${b.ovr}).` : `Competes with ${b.name} (${b.ovr}) for ${JOB[pos]}.`
  const leaves = LEAVES.has(String(b.year ?? '').toUpperCase())
  if (o.starts) return `Beats out ${b.name} (${b.ovr}) for ${JOB[pos]}.${leaves && o.stay ? ` ${b.name.split(' ').pop()} is a senior.` : ''}`
  return `Backs up ${b.name} (${b.ovr}) for ${JOB[pos]}${leaves ? `, a senior: the job opens after this year` : ''}.`
}
// The offers are listed and numbered by program prestige, the way a recruit's list reads: the blue bloods in the
// order the sport ranks them (titles, history, NFL players), then everyone else by this year's AP poll and FPI.
// The order is all that shows: no prestige number on the board
const PRESTIGE = ['ALA', 'OSU', 'UGA', 'TEX', 'MICH', 'NDAM', 'USC', 'OKLA', 'LSU', 'PSU', 'FLA', 'CLEM', 'ORE', 'MIA', 'TENN', 'NEB', 'FSU', 'AUB', 'TAMU', 'WASH', 'WIS']
const standing = (o, t) => { const k = PRESTIGE.indexOf(o.short); return k >= 0 ? k : 100 + Math.min(t?.ap ?? 99, (t?.fpiRank ?? 999) / 2 + 20) * 10 + (t?.fpiRank ?? 999) / 100 }
// more: every other school that offered (cfbRecruit moreOffers), under the board in MoreOffers
export function OfferBoard({ offers, more = null, teamsBy, confOf, pos, picked, onPick, compete = false }) {
  const list = offers.filter(o => teamsBy[o.short]).sort((a, b) => standing(a, teamsBy[a.short]) - standing(b, teamsBy[b.short]))
  // lite: the rest of the list (MoreOffers): the school, its conference and his role, without the numbers
  const row = (o, i, lite = false) => {
    const t = teamsBy[o.short]
    const on = picked === o.short
    return (
      <button key={o.short} type="button" role="radio" aria-checked={on} className={`cfbr-board-row${on ? ' is-on' : ''}${o.stay ? ' is-stay' : ''}${lite ? ' is-lite' : ''}`} onClick={() => onPick(o.short)}>
        <span className="cfbr-board-school">
          {i != null && <i className="cfbr-board-n">{i + 1}</i>}
          <img src={cfbLogoDark(t.short)} alt="" onError={e => { e.currentTarget.src = cfbLogo(t.short) }} />
          <b>{t.school}</b>
          {o.stay && <em>NOW</em>}
        </span>
        <span className="is-conf">{confOf[t.conf]?.short ?? ''}</span>
        {!lite && <span className="is-num">{t.fpiRank ?? '–'}</span>}
        {!lite && <span className="is-num">{t.ap ?? '–'}</span>}
        <span className="is-role"><i className={o.starts ? 'is-start' : ''}>{o.starts ? 'STARTER' : compete ? 'COMPETES' : 'BACKUP'}</i></span>
        {on && <span className="cfbr-board-job">{jobLine(o, pos, compete)}</span>}
      </button>
    )
  }
  return (
    <>
    <div className="cfbr-board" role="radiogroup" aria-label="Offers">
      <div className="cfbr-board-row is-head" aria-hidden="true"><span>SCHOOL</span><span className="is-conf">CONF</span><span>FPI</span><span>AP</span><span className="is-role">ROLE</span></div>
      {list.map((o, i) => row(o, i))}
    </div>
    {more?.length > 0 && <MoreOffers more={more} teamsBy={teamsBy} picked={picked} row={row} order={(a, b) => standing(a, teamsBy[a.short]) - standing(b, teamsBy[b.short])} />}
    </>
  )
}
// The rest of his offers, under the board: shut, one button with the count; open, one list in the board's order
// (prestige), each school with its conference and his role there. A pick here is a pick like any other.
// row: the board's own row (OfferBoard), drawn lite (no FPI or AP), so a school reads the same in both lists
export function MoreOffers({ more, teamsBy, picked, row, order }) {
  const [open, setOpen] = useState(() => more.some(o => o.short === picked))
  const list = more.filter(o => teamsBy[o.short]).sort(order)
  if (!open) {
    return (
      <button type="button" className="cfbr-more-btn" onClick={() => setOpen(true)}>
        <b>MORE OFFERS</b><i>{list.length}</i>
      </button>
    )
  }
  return (
    <div className="cfbr-more">
      <div className="cfbr-more-head">
        <h3>MORE OFFERS<i>{list.length}</i></h3>
        <button type="button" onClick={() => setOpen(false)}>HIDE</button>
      </div>
      <div className="cfbr-board" role="radiogroup" aria-label="More offers">{list.map(o => row(o, null, true))}</div>
    </div>
  )
}

// the commit button, pinned above the dock and the website's ad rail
export function CommitBar({ label, on, onGo }) {
  return (
    <div className="cfbr-commit-bar">
      <button className="cfbs-next cfbr-commit" disabled={!on} onClick={onGo}><b>{label}</b></button>
    </div>
  )
}
