import { useMemo, useState } from 'react'
import { gamesMode, combinePos } from '../../lib/career'
import { CareerGame } from '../app/AppCareer'
import { IconArrow } from '../app/icons'
import { sfx } from '../../lib/juice'
import { collegeSlots, pendingSlot, collegePlan, collegeResolve, collegeGames } from '../../lib/collegeMoments'

// ── Career, START IN COLLEGE: his moment in a college game ───────────────────
// The pro Career's playoff moment (AppCareer.jsx Playoffs: the card, the mini game in the career's own mode, the
// final) in a college game: the rivalry game, the conference title game, the bowl or a Playoff round, a game in March
// (which games, and the game itself: lib/collegeMoments.js). The season's own screen (CFBSimPage / CBBSimPage) waits
// at that game; this plays it; the final it comes to goes on the season's save (a season's `mom`) and the season is
// simulated again around it. Football's and basketball's college careers share it (CareerCollege.jsx,
// components/cbb/CareerCollegeHoops.jsx).

// The season's moments for its screen and for this one. s: the season on the save (s.mo: a season begun with moments;
// s.mom: the ones played). result: the season as it stands. Returns { moments (the season screen's prop), n (the game
// whose moment is up, null: none), close }
export function useCollegeMoments(c, s, result) {
  const [open, setOpen] = useState(null)
  const mom = s?.mom ?? null
  const on = !!s?.mo && !!result
  const next = on ? pendingSlot(result, mom ?? {}, gamesMode(c)) : null
  // (up until it's closed: the final stays on screen after the play; gone at once if the mini games are turned off)
  const n = open != null && (mom?.[open] || next?.n === open) ? open : null
  const moments = on ? { hold: n ?? next?.n ?? null, done: mom ?? {}, onHold: k => { if (next?.n === k) setOpen(k) } } : null
  return { moments, n, close: () => setOpen(null) }
}

// the stakes and the matchup in a coach's words, not the engine's odds
const ifMade = x => (x >= 0.995 ? 'they win the game' : x >= 0.75 ? 'they should win it' : x >= 0.5 ? 'it swings their way' : 'they stay in it')
const ifMissed = x => (x <= 0.005 ? 'they lose it' : x <= 0.25 ? 'they are in deep trouble' : x <= 0.5 ? 'it is an uphill fight' : 'they can still win it')
const billing = x => (x >= 0.65 ? 'favored' : x >= 0.45 ? 'a toss-up' : 'the underdog')
const WON = { title: () => 'National champions.', 'conf-title': s => `${s.name.replace(/ (Championship|final)$/, '')} champions.`, bowl: s => `${s.name} champions.`, cfp: () => 'Advancing.', ncaa: () => 'Advancing.', nit: () => 'NIT champions.' }
const LOST = { title: () => 'Lost the title game.', 'conf-title': () => 'Lost the title game.', bowl: s => `Lost the ${s.name}.`, cfp: () => 'Eliminated.', ncaa: () => 'Eliminated.', nit: () => 'Lost the NIT final.' }

// c: the career. s: the season on the save. result: the season as it stands. n: the game's number. build: his college
// build (the boost on). team / oppOf(short): the schools ({ short, school, color, color2 }). logo(short). lineOf(game):
// his box score line. onResolve(n, entry): the moment is in (the save keeps it). onClose: back to the season.
export default function CollegeMoment({ c, setCareer, s, result, n, build, team, oppOf, logo, lineOf, onResolve, onClose }) {
  const mom = s.mom ?? {}
  const entry = mom[n] ?? null
  const slot = useMemo(() => collegeSlots(result, mom).find(x => x.n === n) ?? null, [result, n]) // eslint-disable-line react-hooks/exhaustive-deps
  const [step, setStep] = useState(entry ? 'result' : 'card')
  const mode = gamesMode(c)
  const g = slot?.g ?? collegeGames(result)[n]
  const opp = oppOf(g?.oppShort) ?? { short: g?.oppShort, school: g?.opponent }
  const o = { pos: c.pos, build, seed: s.seed, slot: slot ?? { n, g, kind: entry?.kind, name: entry?.name }, us: team.short, them: g?.oppShort, mode, used: Object.keys(mom).filter(k => Number(k) < n).map(k => mom[k].game) }
  // (the play is dealt once, when the card comes up: a switch to Simple before READY deals one that has a quick game)
  const pl = useMemo(() => (entry ? null : collegePlan(o)), [n, mode, !!entry]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null
  const name = slot?.name ?? entry?.name ?? 'Game'
  const where = g.neutral ? 'Neutral site' : g.home ? 'At home' : 'On the road'
  const oppName = opp.school ?? opp.name ?? g.opponent
  // (the opponent as the schedule lists him: his ranking, or his seed in a bracket)
  const vsName = `${g.meta?.oppRank ? `NO. ${g.meta.oppRank} ` : g.oppSeed ? `NO. ${g.oppSeed} SEED ` : ''}${String(oppName).toUpperCase()}`
  const frame = body => (
    <div className="ag-screen cfb-screen cfbm" role="dialog" aria-modal="true" aria-label={name}>
      <div className="ag-screen-head"><div><span className="ag-eyebrow">{String(team.school ?? team.short).toUpperCase()}</span><h1 className="ag-h1">{name}</h1></div></div>
      <div className="ag-screen-body"><div className="cr-po">{body}</div></div>
    </div>
  )
  if (entry && step !== 'game') {
    const kind = entry.kind ?? slot?.kind
    const head = g.won ? (WON[kind]?.({ name }) ?? `${team.school ?? team.short} wins.`) : (LOST[kind]?.({ name }) ?? `${oppName} wins.`)
    return frame(
      <>
        <div className={`ag-card cr-po-result ag-pop${g.won ? ' is-w' : ' is-l'}`}>
          <span className="ag-eyebrow">FINAL{g.ot ? `/${g.ot > 1 ? `${g.ot}OT` : 'OT'}` : ''}</span>
          <div className="cr-po-board">
            {[[team, g.mySc, g.won], [opp, g.oppSc, !g.won]].map(([t, sc, up]) => (
              <div key={t.short} className={`cr-po-side${up ? ' is-up' : ''}`} style={{ '--tc': t.color ?? '#26302c' }}>
                <img src={logo(t.short)} alt={t.short} />
                <b>{sc}</b>
              </div>
            ))}
          </div>
          <b>{head}</b>
          <small>{lineOf(g)}{entry.note ? <>. {entry.note}</> : null}</small>
        </div>
        <button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { sfx('tap'); onClose() }}>BACK TO THE SEASON <IconArrow size={16} /></button>
      </>,
    )
  }
  if (!pl) return null
  const stakes = `Make the play and ${ifMade(pl.hit)}. Miss it and ${ifMissed(pl.miss)}.`
  if (step === 'game') return frame(
    <>
      <div className="cr-po-head"><span className="ag-eyebrow">VS {vsName}</span><small className="cr-po-stakes">{pl.sit.line}{pl.sit.tail ? ` ${pl.sit.tail}` : ''} {stakes}</small></div>
      <CareerGame c={c} setCareer={setCareer} home={!g.home && !g.neutral ? 'opp' : 'team'} team={{ ...team, name: team.school ?? team.name }} opp={{ ...opp, name: oppName }} pos={combinePos(c)} situation={pl.sit}
        key={`${n}-${pl.game}`} game={pl.game} build={build} seed={`${s.seed}-cm-${n}`} lock={`${s.seed}-cm-${n}`}
        onDone={res => { onResolve(n, collegeResolve(o, pl.game, res.score, res.hit, res.raw ?? null)); setStep('result') }} />
    </>,
  )
  return frame(
    <div className="ag-card cr-po-card ag-pop">
      <span className="ag-eyebrow">VS {vsName}</span>
      <div className="cr-po-match"><img src={logo(team.short)} alt={team.short} /><i>vs</i><img src={logo(opp.short)} alt={opp.short} /></div>
      <small>{where}, {billing(pl.all)}</small>
      <button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { sfx('whistle'); setStep('game') }}>PLAY THE GAME <IconArrow size={16} /></button>
    </div>,
  )
}
