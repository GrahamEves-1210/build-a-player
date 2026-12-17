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
  const row = (o, i) => {
    const t = teamsBy[o.short]
    const on = picked === o.short
    return (
      <button key={o.short} type="button" role="radio" aria-checked={on} className={`cfbr-board-row${on ? ' is-on' : ''}${o.stay ? ' is-stay' : ''}`} onClick={() => onPick(o.short)}>
        <span className="cfbr-board-school">
          {i != null && <i className="cfbr-board-n">{i + 1}</i>}
          <img src={cfbLogoDark(t.short)} alt="" onError={e => { e.currentTarget.src = cfbLogo(t.short) }} />
          <b>{t.school}</b>
          {o.stay && <em>NOW</em>}
        </span>
        <span className="is-conf">{confOf[t.conf]?.short ?? ''}</span>
        <span className="is-num">{t.fpiRank ?? '–'}</span>
        <span className="is-num">{t.ap ?? '–'}</span>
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
    {more?.length > 0 && <MoreOffers more={more} teamsBy={teamsBy} confOf={confOf} picked={picked} row={row} order={(a, b) => standing(a, teamsBy[a.short]) - standing(b, teamsBy[b.short])} />}
    </>
  )
}
// Every other school that offered, under the board: shut, one button with the count; open, a search and the schools
// by conference (the conference's level first, its best programs first). A pick here is a pick like any other.
// row: the board's own row (OfferBoard), so a school reads the same in both lists
export function MoreOffers({ more, teamsBy, confOf, picked, row, order }) {
  const [open, setOpen] = useState(() => more.some(o => o.short === picked))
  const [q, setQ] = useState('')
  const find = q.trim().toLowerCase()
  const shown = more.filter(o => teamsBy[o.short] && (!find || [teamsBy[o.short].school, teamsBy[o.short].conf, confOf[teamsBy[o.short].conf]?.short, confOf[teamsBy[o.short].conf]?.name].some(v => String(v ?? '').toLowerCase().includes(find))))
  const confs = [...new Set(shown.map(o => teamsBy[o.short].conf))]
    .map(id => ({ id, c: confOf[id], list: shown.filter(o => teamsBy[o.short].conf === id).sort(order) }))
    .sort((a, b) => Math.max(...b.list.map(o => o.tier)) - Math.max(...a.list.map(o => o.tier)) || order(a.list[0], b.list[0]))
  if (!open) {
    return (
      <button type="button" className="cfbr-more-btn" onClick={() => setOpen(true)}>
        <b>EVERY SCHOOL THAT OFFERED</b><i>{more.length} MORE</i>
      </button>
    )
  }
  return (
    <div className="cfbr-more">
      <div className="cfbr-more-head">
        <h3>EVERY SCHOOL THAT OFFERED<i>{more.length}</i></h3>
        <button type="button" onClick={() => { setOpen(false); setQ('') }}>HIDE</button>
      </div>
      <input className="cfbr-more-find" value={q} onChange={e => setQ(e.target.value)} placeholder="FIND A SCHOOL OR CONFERENCE" aria-label="Find a school" autoComplete="off" spellCheck={false} enterKeyHint="search" />
      {confs.map(g => (
        <div key={g.id} className="cfbr-more-conf">
          <h4>{(g.c?.name ?? g.c?.short ?? g.id).toUpperCase()}</h4>
          <div className="cfbr-board" role="radiogroup" aria-label={g.c?.name ?? 'Offers'}>{g.list.map(o => row(o, null))}</div>
        </div>
      ))}
      {!confs.length && <p className="cfbr-more-none">No school by that name offered.</p>}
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
