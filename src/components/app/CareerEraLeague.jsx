// A Career in another era: the league around him as the years pass (lib/eraTimeline.js). Three pieces, each only for
// a career that started in 1966 / 1965-66 or 1995 / 1995-96 (today's careers and imported rosters get nothing):
//   EraBriefing    the preseason: the league going into the season (its size, its cap, its commissioner, what changed)
//   EraYear        the offseason recap: the season just played around the league (champion, MVP, marks, farewells)
//   EraHistory     the Career tab: every season he lived through, his line beside the league's
import { useMemo } from 'react'
import { eraBriefing, eraLeagueYear, eraHistory } from '../../lib/eraTimeline'
import './career-era.css'

const ordinal = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const mvpText = (list, two) => list.filter(m => m.names.length).map(m => ({ k: two && m.lg ? `MVP · ${m.lg}` : 'MVP', v: m.names.join(' and '), me: m.me }))
// his season in one line: the club and its record, how far it went, his biggest honor
function hisLine(c, s, finalName) {
  const lost = (s.rounds ?? []).find(r => !r.won)
  const went = s.champion ? 'Champions' : lost ? `Out in the ${lost.round}` : s.playoffs ? 'Playoffs' : 'No playoffs'
  const club = s.teamName ?? s.team
  return { club, rec: `${s.wins}–${s.losses}`, went, award: s.award ? String(s.awardName ?? s.award) : null, ring: !!s.champion, final: finalName }
}

// the rows of a season around the league: [label, value, his?]
function rowsOf(y, two, sport) {
  const out = []
  if (y.champ) out.push({ k: 'CHAMPIONS', v: y.champ.name, me: !!y.champ.me, logo: y.champ.logo })
  out.push(...mvpText(y.mvp, two))
  if (y.fmvp) out.push({ k: sport === 'bucket' ? 'FINALS MVP' : 'TITLE GAME MVP', v: y.fmvp.name, me: !!y.fmvp.me })
  if (y.scoring) out.push({ k: 'SCORING TITLE', v: y.scoring.name, me: !!y.scoring.me })
  return out
}

export function EraBriefing({ c }) {
  const b = useMemo(() => { try { return eraBriefing(c) } catch { return null } }, [c.sport, c.era, c.season]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!b) return null
  return (
    <section className="ag-card cr-lg ag-pop" style={{ '--d': '60ms' }}>
      <div className="cr-lg-head"><span className="ag-eyebrow">THE LEAGUE · {b.label}</span></div>
      <div className="cr-lg-mast">{b.mast.map(m => <span key={m}>{m}</span>)}</div>
      {b.items.length > 0 ? <ul className="cr-lg-list">{b.items.map((t, i) => <li key={i}>{t}</li>)}</ul> : <p className="cr-lg-quiet">No new rules and no new clubs this year.</p>}
    </section>
  )
}

export function EraYear({ c, s }) {
  const y = useMemo(() => { try { return eraLeagueYear(c, s) } catch { return null } }, [c.sport, c.era, s?.season]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!y) return null
  const two = y.mvp.length > 1, rows = rowsOf(y, two, c.sport)
  return (
    <section className="ag-card cr-lg ag-pop" style={{ '--d': '80ms' }}>
      <div className="cr-lg-head"><span className="ag-eyebrow">THE YEAR IN THE LEAGUE · {y.label}</span></div>
      <dl className="cr-lg-rows">{rows.map(r => <div key={r.k} className={r.me ? 'is-me' : ''}><dt>{r.k}</dt><dd>{r.logo && <img src={r.logo} alt="" />}{r.v}</dd></div>)}</dl>
      {y.leaders?.rows.length > 0 && <Leaders L={y.leaders} />}
      {y.events.length > 0 && <Block title="DURING THE SEASON" list={y.events} />}
      {y.marks.length > 0 && <Block title="THE RECORD BOOK" list={y.marks} />}
      {y.farewells.length > 0 && <Block title="LAST SEASONS" list={y.farewells} />}
    </section>
  )
}
// the league's leaders in his number that season, his line where it ranks (a gap before his row when he's outside the top)
const Leaders = ({ L }) => (
  <div className="cr-lg-block">
    <span className="cr-lg-sub">LEAGUE LEADERS · {L.title}</span>
    <ol className="cr-lg-lead">
      {L.rows.map((r, i) => <li key={`${r.rank}-${r.name}`} className={`${r.me ? 'is-me' : ''}${i > 0 && r.rank > L.rows[i - 1].rank + 1 ? ' is-gap' : ''}`}><i>{r.rank}</i><b>{r.name}</b>{r.team && <small>{r.team}</small>}<em>{r.val} <small>{L.unit}</small></em></li>)}
    </ol>
  </div>
)
const Block = ({ title, list }) => <div className="cr-lg-block"><span className="cr-lg-sub">{title}</span><ul className="cr-lg-list">{list.map((t, i) => <li key={i}>{t}</li>)}</ul></div>

export function EraHistory({ c, finalName = null }) {
  const H = useMemo(() => { try { return eraHistory(c) } catch { return null } }, [c.sport, c.era, c.seasons.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!H) return null
  return (
    <section className="ag-card cr-lg cr-lg--hist ag-pop" style={{ '--d': '60ms' }}>
      <div className="cr-lg-head"><span className="ag-eyebrow">LEAGUE HISTORY</span><small>{H.length ? `${H[0].label} TO ${H[H.length - 1].label}` : ''}</small></div>
      {!H.length && <p className="cr-lg-quiet">Each season goes in here once it's played: the league's champions, its MVPs and what changed, beside {c.name}'s own year.</p>}
      <ol className="cr-lg-years">
        {[...H].reverse().map(h => {
          const me = hisLine(c, h.s, finalName), y = h.year, two = (y?.mvp.length ?? 0) > 1
          const rows = y ? rowsOf(y, two, c.sport) : []
          // (the league's leader in his number, and where he finished in it)
          const L = y?.leaders, top = L?.rows[0], mine = L?.rows.find(r => r.me)
          // (basketball's leader is the scoring title's man: one row, his average and where he finished)
          const st = rows.find(r => r.k === 'SCORING TITLE'), v = `${top?.name} ${top?.val}${mine && !top?.me ? ` · ${c.name} ${ordinal(mine.rank)}` : ''}`
          if (top && st && st.v === top.name) st.v = v
          else if (top) rows.push({ k: L.title, v, me: !!top.me })
          const notes = [...h.brief, ...(y?.events ?? []), ...(y?.marks ?? []), ...(y?.farewells ?? []).slice(0, 2)]
          return (
            <li key={h.s.season} className="cr-lg-year">
              <span className="cr-lg-y">{h.label}</span>
              <div className="cr-lg-body">
                <p className="cr-lg-me"><b>{c.name}</b> · {me.club} {me.rec} · <span className={me.ring ? 'is-ring' : ''}>{me.went}</span>{me.award ? <> · <span className="is-ring">{me.award}</span></> : null}</p>
                {rows.length > 0 && <dl className="cr-lg-rows cr-lg-rows--sm">{rows.map(r => <div key={r.k} className={r.me ? 'is-me' : ''}><dt>{r.k}</dt><dd>{r.v}</dd></div>)}</dl>}
                {notes.length > 0 && <ul className="cr-lg-list cr-lg-list--sm">{notes.map((t, i) => <li key={i}>{t}</li>)}</ul>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
