// SIXTY FEET's turn screen, static, on the dev server, for judging the design before the loop is wired: real cards from
// a real seeded build, the real TV (the stage), the real board.
//   ?sixty=turn&view=pit       pitching: a card staged on the board, the hitter's pick face down, LOCK IN
//   ?sixty=turn&view=bat       batting, mid-drag: a card under the finger over the board, the spot it'd land on lit
//   ?sixty=turn&view=reveal    the reveal: both cards turned over on the board, the call on the TV, the play running
// Never in a build (main.jsx loads the dev screens only under import.meta.env.DEV).
import { useEffect, useMemo, useState } from 'react'
import { TurnScreen, History, LowerThird, Bases } from './TurnScreen.jsx'
import { PitchCard, ActionCard, whoOf } from './cards.jsx'
import { makeStage } from './stage.js'
import { colorsFor } from '../app/MgStage.jsx'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { IconChat } from '../app/icons'
import { botCards, cleanSixty, cardOf } from '../../lib/sixty/core.js'
import { PITCH_TRAIT } from '../../lib/sixty/tune.js'
import { newMatch, arsenalFor, pitSeat, batSeat } from '../../lib/sixty/rules.js'

const isDesk = () => window.innerWidth >= 900 && window.innerWidth > window.innerHeight
const ord = n => `${n}${['TH', 'ST', 'ND', 'RD'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'TH'}`

export default function SixtyTurnDev() {
  const q = new URLSearchParams(location.search)
  const view = q.get('view') || 'pit'
  const [desk, setDesk] = useState(isDesk)
  useEffect(() => { const on = () => setDesk(isDesk()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  const g = useMemo(() => {
    const seed = 'TURN7'
    const clean = [cleanSixty(botCards(seed, 'dev0', 0.85), seed, 'dev0'), cleanSixty(botCards(seed, 'dev1', 0.7), seed, 'dev1')]
    const names = ['Guest', 'CPU']
    // seat 0 (this device) pitches in the top when it's home
    const home = view === 'pit' ? 0 : 1
    const s = newMatch({ seed, cards: clean.map((c, i) => cardOf(c, names[i])), home })
    Object.assign(s, { inning: 2, outs: 1, count: { b: 1, s: 1 }, bases: [true, false, false], score: [1, 2], line: [[0, 1], [2, 0]], pn: 14, pitches: [7, 7] })
    const st = makeStage({ me: 0, code: seed })
    st.s = s; st.tv = true; st.names = names; st.seats = clean.map(c => ({ cards: c }))
    const team = c => MLB_TEAMS.find(t => t.short === c?.bat?.contact?.team) ?? null
    const teams = clean.map(team)
    const colors = colorsFor('baseball', teams[0], teams[1])
    st.colorOf = seat => (seat === 0 ? colors.us : colors.them)
    st.pitches = [{ n: 1, type: 'FB', to: { x: 0.2, y: 1.18 } }, { n: 2, type: 'SL', to: { x: 0.33, y: 0.52 } }]
    return { seed, clean, names, s, st, colors, teams }
  }, [view])
  const { s, st, clean, names, colors, teams } = g
  const Pt = pitSeat(s), B = batSeat(s), A = arsenalFor(s)
  const thrown = { FB: 3, SL: 2, CB: 1, CH: 1, CT: 0 }
  const who = t => whoOf(clean[Pt].pit[t === 'FB' ? 'fastball' : PITCH_TRAIT[t]])
  const pitch = t => <PitchCard t={t} mph={A[t].mph} grade={A[t].grade} who={who(t)} thrown={thrown[t] ?? 0} />
  // the reveal on the TV: a slider down and away, sat on and lined into right-centre
  useEffect(() => {
    if (view !== 'reveal') return
    const now = performance.now(), path = { pn: 15, type: 'SL', mph: 86.2, rel: { x: 0.42, y: 1.8, z: 16.59 }, to: { x: 0.12, y: 0.62 }, M: { x: -0.25, y: -0.12 }, A: 0.14, T: 880 }
    // (timed so the screenshot, 4.5 s after the page opens, catches the ball in the air)
    const go = now + 300 + (Number(q.get('at')) || 0)
    st.pitch(path, go, s)
    const after = JSON.parse(JSON.stringify(s)); after.pa++; after.bases = [true, true, false]; after.hits[B]++
    const res = { pn: 15, kind: 'play', swung: true, e: 3, to: path.to, aim: { x: 0.167, y: 0.58 }, contact: { kind: 'play', ev: 101.4, la: 14, phi: 18 }, play: { kind: '1B', runs: 0, outs: 0, out: false, word: 'SINGLE', call: 'Lined into right-center, the runner holds at second', dist: 64, at: { x: 20, z: 60 }, hang: 1.2 }, steal: null }
    st.result({ t: 'result', pn: 15, call: { pit: { type: 'SL', target: 'c8' }, bat: { sit: 'SL', look: 'c8', swing: 'contact' } }, res, state: after }, go + 700 + path.T)
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps

  const meRole = Pt === 0 ? 'pit' : 'bat'
  const side = seat => ({ short: teams[seat]?.short, logo: teams[seat] ? `/logos/mlb/${teams[seat].short}.png` : null, place: names[seat], score: s.score[seat], color: seat === 0 ? colors.us : colors.them, me: seat === 0 })
  const bug = {
    label: `${s.half ? 'BOT' : 'TOP'} ${ord(s.inning)}`, phase: 'live', away: side(1 - s.home), home: side(s.home),
    sym: <Bases on={s.bases} />, clock: `${s.count.b}-${s.count.s}, ${s.outs} OUT`, progress: 0.58,
  }
  const stockOf = (seat, left) => ({ kind: seat === Pt ? 'max' : 'power', left })
  const seats = [
    { name: names[0], self: true, stock: stockOf(0, meRole === 'pit' ? 5 : 4) },
    { name: names[1], stock: stockOf(1, meRole === 'pit' ? 4 : 3), picked: view !== 'reveal' },
  ]
  const chat = <button type="button" className="ag-icon-btn" aria-label="Reactions and quick chat"><IconChat size={20} /></button>
  const stockKey = (on, left) => (
    <button type="button" className="sxk-stock" aria-pressed={on} disabled={!left && !on}>
      {meRole === 'pit' ? 'MAX EFFORT' : 'POWER SWING'}
    </button>
  )
  let hand, board, keys, ghost = null, lower = null
  if (view === 'pit') {
    hand = { items: A.keys.map(t => ({ id: t, label: t, node: pitch(t) })), staged: 'SL' }
    board = { dots: st.pitches, staged: { cell: 'c8', node: pitch('SL') } }
    keys = <>{chat}{stockKey(false, 5)}<button type="button" className="ag-btn sxk-lock">LOCK IN</button></>
  } else {
    const items = [...A.keys.map(t => ({ id: t, label: t, node: pitch(t) })), { id: 'take', label: 'Take', node: <ActionCard kind="take" /> }, { id: 'away', label: 'Swing away', node: <ActionCard kind="away" /> }]
    if (view === 'bat') {
      hand = { items, dragging: 'CH' }
      board = { dots: st.pitches, over: 'c5' }
      ghost = <div className="sxg-ghost" style={{ left: desk ? 1010 : window.innerWidth * 0.64, top: desk ? 330 : window.innerHeight * 0.5, '--cw': '70px' }}>{pitch('CH')}</div>
      keys = <>{chat}{stockKey(true, 4)}<button type="button" className="ag-btn sxk-lock" disabled>LOCK IN</button></>
    } else {
      hand = { items }
      board = { dots: [...st.pitches, { n: 3, type: 'SL', to: { x: 0.12, y: 0.62 } }], disabled: true, reveal: { pit: { cell: 'c8', node: pitch('SL'), who: names[Pt] }, bat: { cell: 'c8', node: pitch('SL'), who: names[B] } } }
      lower = <LowerThird tab="SAT ON IT" line="Single to right-center" team={teams[B]?.short} color={B === 0 ? colors.us : colors.them} />
      keys = <>{chat}{stockKey(false, 4)}<button type="button" className="ag-btn sxk-lock" disabled>LOCK IN</button></>
    }
  }
  const history = desk ? <History items={[{ n: 1, type: 'FB', mph: A.FB.mph, word: 'BALL' }, { n: 2, type: 'SL', mph: A.SL?.mph, word: 'FOUL' }, ...(view === 'reveal' ? [{ n: 3, type: 'SL', mph: 86.2, word: 'SINGLE' }] : [])]} /> : null
  return <TurnScreen desk={desk} st={st} colors={colors} bug={bug} seats={seats} board={board} hand={hand} keys={keys} lower={lower} history={history} ghost={ghost} onLeave={() => {}} />
}
