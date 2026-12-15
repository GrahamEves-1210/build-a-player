import { useMemo } from 'react'
import { scoutReport, SURE_TEXT, TEAM } from '../../../lib/franchise2/nba'

// THE SCOUTING REPORT on a draft prospect (owner-approved player report 12-02; nba/scouting.js scoutReport): who he
// plays like, his strengths, his floor and his ceiling. What it shows grows with the staff's reports: an early read
// is the board's range in roles, a report names his ceiling, a full report shows the truth and the floor's comp.
const era = c => (c.era === 'now' ? `TODAY, ${TEAM[c.t]?.short ?? c.t}` : `ALL-TIME${c.yrs ? `, ${c.yrs}` : ''}`)
const NEXT = [
  'An early read off the board. A report puts a name on his ceiling.',
  'One report in. A second shows his true ceiling.',
]
const TAG = {
  BUST: 'Our staff is lower on him than the board: the tools are there, the growth may not be.',
  GEM: 'Our staff is higher on him than the board. He has more in him than his range shows.',
}
export default function ScoutReport({ F, p }) {
  const r = useMemo(() => scoutReport(F, p), [F, p, p?.sc]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
  return (
    <section className="nb-sec nb-scout">
      <h3 className="nb-sec-h">Scouting report<span>{SURE_TEXT[r.sure]}</span></h3>
      {r.gen && <p className="nb-scout-gen"><b>GENERATIONAL TALENT</b><span>{`${r.gen}.`}</span></p>}
      {r.like && (
        <div className="nb-scout-like">
          <small>PLAYS LIKE</small>
          <b>{r.like.n}</b>
          <em>{era(r.like)}{r.also ? `, SHADES OF ${r.also.n.toUpperCase()}` : ''}</em>
        </div>
      )}
      <ul className="nb-scout-str" aria-label="Strengths">{r.str.map(s => <li key={s}>{s}</li>)}</ul>
      <div className="nb-scout-fc">
        {[['CEILING', r.ceil], ['FLOOR', r.floor]].map(([k, x]) => (
          <div key={k} className={`nb-scout-row is-${k.toLowerCase()}`}>
            <small>{k}</small>
            <span><b>{cap(x.role)}</b>{x.comp && <em>{`${x.comp.n}, ${era(x.comp)}`}</em>}</span>
          </div>
        ))}
      </div>
      <p className="nb-sec-note">{r.sure < 2 ? NEXT[r.sure] : TAG[r.tag] ?? 'Full report: the staff has seen all it needs to.'}</p>
    </section>
  )
}
// the board row's line: who he plays like (a generational talent says so first)
export function likeLine(F, p) {
  const r = scoutReport(F, p)
  return r ? `${p.gen ? 'Generational talent. ' : ''}Plays like ${r.like?.n ?? '—'}` : ''
}
