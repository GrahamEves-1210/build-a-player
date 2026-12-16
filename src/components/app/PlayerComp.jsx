import { useMemo } from 'react'
import { noPhoto, noPhotoName } from '../../lib/noPhoto'
import { APP_ART } from '../../lib/platform'
import { compsFor, POS_ATTR, sportOf } from '../../lib/career'
import { clubWord } from '../../lib/clubWord'
import { valToGrade, nflHeadshot } from '../../utils/simulation'
import { spectrumColor } from '../../lib/gradeColors'

// The player comp: who a build plays like, the closest real players at the position
// (today's and the all-time greats), trait by trait. Career shows it for your player;
// the build screen's report card shows it once a build is complete.
//   c    { sport: 'nfl' | 'bucket', pos, types, build }
//   who  whose build it is (the heading)   col  the left column's label (default: who's last name)

const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)   // rounded like the letter (valToGrade)
const photoSrc = p => (p ? (String(p).includes('/') ? p : nflHeadshot(p)) : null)
const initials = n => (n || '?').split(' ').map(w => w[0]).slice(0, 2).join('')
// a last name (Jr., III and the like skipped)
const lastName = n => { const w = String(n || '').trim().split(/\s+/).filter(x => !/^(jr|sr|ii|iii|iv|v)\.?$/i.test(x)); return w[w.length - 1] || n || '' }

export default function PlayerComp({ c, who, col = null, list = false, className = '' }) {
  const attr = POS_ATTR[c.pos] ?? {}
  const comps = useMemo(() => compsFor(c, 5), [c.build, c.pos, c.sport, c.types]) // eslint-disable-line react-hooks/exhaustive-deps
  const top = comps[0]
  if (!top) return null
  // (in the app a man with no photo wears his jersey, by name: lib/noPhoto.js)
  // (the app draws the jersey of the version he's compared to: 2010-14 LeBron is Miami's 6, not the photo's team today)
  const lg = c.sport === 'bucket' ? 'nba' : 'nfl'
  const topPic = (APP_ART && top.number != null && (c.sport === 'bucket' || c.sport === 'nfl') ? noPhoto({ name: top.name, team: top.team, number: top.number }, lg) : null) ?? photoSrc(top.photo) ?? (c.sport === 'bucket' || c.sport === 'nfl' ? noPhotoName(top.name, c.sport === 'bucket' ? 'nba' : 'nfl', top.team) : null)
  // (soccer: the club's town, not its bare code: owner 12-02)
  const teamWord = t => (c.sport === 'soccer' ? clubWord(sportOf(c).teamOf?.(t)?.name, true) ?? t : t)
  // (a career in another era: the league he's compared to is that season's, not today's: "1966 · SF")
  const old = c.era === '60s' || c.era === '90s', now = !old ? 'TODAY' : c.sport === 'bucket' ? `${c.season}-${String((c.season + 1) % 100).padStart(2, '0')}` : String(c.season)
  const era = x => (x.era === 'current' ? `${now}, ${teamWord(x.team)}` : `ALL-TIME${x.years ? `, ${String(x.years).replace(/^(\d{4})\s*[–-]\s*$/, 'SINCE $1')}` : ''}`)   // (a span still open, "2017–", reads SINCE 2017)
  const mine = col ?? lastName(who).toUpperCase()
  const his = lastName(top.name).toUpperCase()
  // a last name wider than the grade under it (seven letters and up: Freeman, Petrovic, Darnold, Gilgeous-Alexander)
  // needs the one-column table with wide columns: over a 30px column it hung off to one side, into the next column or
  // the card's edge, and the two-column table cut its trait names to fit (audit 12-15)
  const wide = mine.length > 6 || his.length > 6
  const oneCol = list || c.types.length % 2 || wide
  return (
    <div className={`ag-card cr-comp ag-pop${className ? ` ${className}` : ''}`}>
      <div className="ag-card-head"><span className="ag-eyebrow">PLAYER COMP{who ? <>, <span className="un-keep">{who}</span></> : null}</span><span className="cr-comp-pct">{top.match}% MATCH</span></div>
      <div className="cr-comp-top">
        <span className="crl-face">{topPic ? <img src={topPic} alt="" loading="lazy" /> : <span className="crl-init">{initials(top.name)}</span>}</span>
        <span className="cr-comp-name"><b>{top.name}</b><small>{era(top)}</small></span>
      </div>
      <div className={`cr-comp-grid${oneCol ? ' is-list' : ''}${wide ? ' is-wide' : ''}`}>
        {(oneCol ? [0] : [0, 1]).map(i => <span key={`h${i}`} className="cr-comp-row cr-comp-row--head"><small /><em className={`is-you un-keep${mine.length > 6 ? ' is-long' : ''}`}>{mine}</em><em className={his.length > 6 ? 'is-long' : ''}>{his}</em></span>)}
        {c.types.map(t => {
          const v = c.build[t]?.val ?? 0, p = top.attrs[t]
          return (
            <span key={t} className="cr-comp-row">
              <small>{attr[t]?.label ?? t}</small>
              <b style={{ background: gradeColor(v) }}>{valToGrade(v)}</b>
              <b style={{ background: p == null ? 'rgba(255,255,255,.1)' : gradeColor(p) }}>{p == null ? '—' : valToGrade(p)}</b>
            </span>
          )
        })}
      </div>
      {comps.length > 1 && <div className="cr-comp-more"><span className="ag-eyebrow">ALSO PLAYS LIKE</span>{comps.slice(1).map(x => <span key={x.name} className="cr-comp-chip"><b>{x.name}</b><small>{x.era === 'current' ? x.team : 'ALL-TIME'}, {x.match}%</small></span>)}</div>}
    </div>
  )
}
