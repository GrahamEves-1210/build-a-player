import { sfx, haptic } from '../../lib/juice'
import { Chyron, KLogo, Go, fkVars } from './kit'
import './jobcall.css'

// THE HEAD COACH'S JOB (2026-12-02: football carousel.js / basketball nba/coach.js coachFate, takeJob): the offseason's
// first word when his owner fired him (the teams that called, his pick of them) or another team asked for him (go, or
// stay). The summer waits on it. Both leagues: TEAM is the league's table, rec(s) a team's record, ovr(s) its rating.
export default function JobCall({ F, TEAM, take, rec, ovr, league = 'NFL' }) {
  const J = F.job
  const name = F.coach?.name || F.owner || 'Guest'
  const from = TEAM[J.from]
  const fired = J.k === 'fired'
  const pick = s => { take(s); sfx(s ? 'whistle' : 'tap'); haptic('medium'); try { document.querySelector('.fh-scroll')?.scrollTo(0, 0) } catch { /* */ } }
  return (
    <section className="jc" aria-label={fired ? 'Fired' : 'A job offer'}>
      <Chyron team={J.from} tone={fired ? 'l' : undefined} size="l" title={fired ? 'FIRED' : 'PERMISSION TO INTERVIEW'} sub={`${from.name.toUpperCase()} · ${J.rec}`} />
      <p className="jc-lede">
        {fired
          ? `The ${from.nick} have fired head coach ${name} after a ${J.rec} season${J.yrs > 1 ? `, his ${ord(J.yrs)} with the team` : ''}. ${J.offers.length > 1 ? `${J.offers.length} teams with an opening have called about the job` : 'One team with an opening has called about the job'}.`
          : `The ${TEAM[J.offers[0]].nick} have asked the ${from.nick} for permission to talk to ${name} about their head coaching job. The ${from.nick} have granted it.`}
      </p>
      <div className="jc-list">
        {J.offers.map(s => (
          <div key={s} className="jc-team" style={fkVars(s)}>
            <span className="jc-logo"><KLogo s={s} size={44} /></span>
            <span className="jc-txt"><b>{TEAM[s].name}</b><small>{`${rec(s)} LAST SEASON · TEAM OVR ${ovr(s)}`}</small></span>
            <Go onClick={() => pick(s)}>Take the job</Go>
          </div>
        ))}
      </div>
      {!fired && <button type="button" className="fh-textbtn jc-stay" onClick={() => pick(null)}>{`Stay with the ${from.nick}`}</button>}
      <p className="jc-note">{`The players stay with the team they're signed to: a new job means a new ${league} roster, its staff and its cap.`}</p>
    </section>
  )
}
const ord = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
