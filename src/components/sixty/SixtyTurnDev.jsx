// SIXTY FEET's turn screen, static, on the dev server, for judging the design before the loop is wired: real cards from
// a real seeded build, the real TV (the stage), the real board.
//   ?sixty=turn&view=pit       pitching: a card staged on the board, the hitter's pick face down, LOCK IN
//   ?sixty=turn&view=bat       batting, mid-drag: a card under the finger over the board, the spot it'd land on lit
//   ?sixty=turn&view=reveal    the reveal: both cards turned over on the board, the verdict, the play on the TV
// Never in a build (main.jsx loads the dev screens only under import.meta.env.DEV).
import { useEffect, useMemo, useState } from 'react'
import { TurnScreen, Token, History } from './TurnScreen.jsx'
import { PitchCard, ActionCard } from './cards.jsx'
import { makeStage } from './stage.js'
import { colorsFor } from '../app/MgStage.jsx'
import { MLB_TEAMS } from '../../data/mlb-teams.js'
import { IconCards, IconChat, IconClose } from '../app/icons'
import { botCards, cleanSixty, cardOf, ovrOf } from '../../lib/sixty/core.js'
import { newMatch, arsenalFor, pitSeat, batSeat } from '../../lib/sixty/rules.js'

const isDesk = () => window.innerWidth >= 900 && window.innerWidth > window.innerHeight

export default function SixtyTurnDev() {
  const q = new URLSearchParams(location.search)
  const view = q.get('view') || 'pit'
  const [desk, setDesk] = useState(isDesk)
  useEffect(() => { const on = () => setDesk(isDesk()); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on) }, [])
  const g = useMemo(() => {
    const seed = 'TURN7'
    const clean = [cleanSixty(botCards(seed, 'dev0', 0.85), seed, 'dev0'), cleanSixty(botCards(seed, 'dev1', 0.7), seed, 'dev1')]
    const names = ['Guest', 'CPU']
    // seat 0 (this device) bats in the top when the other side is home
    const home = view === 'pit' ? 0 : 1
    const s = newMatch({ seed, cards: clean.map((c, i) => cardOf(c, names[i])), home })
    Object.assign(s, { inning: 2, outs: 1, count: { b: 1, s: 1 }, bases: [true, false, false], score: [1, 2], line: [[0, 1], [2, 0]], pn: 14, pitches: [7, 7] })
    const st = makeStage({ me: 0, code: seed })
    st.s = s; st.tv = true; st.names = names; st.seats = clean.map(c => ({ cards: c }))
    const team = c => MLB_TEAMS.find(t => t.short === c?.bat?.contact?.team) ?? null
    const colors = colorsFor('baseball', team(clean[0]), team(clean[1]))
    st.colorOf = seat => (seat === 0 ? colors.us : colors.them)
    st.pitches = [{ n: 1, type: 'FB', to: { x: 0.14, y: 0.98 } }, { n: 2, type: 'SL', to: { x: 0.33, y: 0.52 } }]
    return { seed, clean, names, s, st, colors }
  }, [view])
  const { s, st, clean, names, colors } = g
  const Pt = pitSeat(s), B = batSeat(s), A = arsenalFor(s)
  const thrown = { FB: 3, SL: 2, CB: 1, CH: 1, CT: 0 }
  const of = Object.values(thrown).reduce((a, b) => a + b, 0)
  const pitch = (t, small = false, extra = {}) => <PitchCard t={t} mph={A[t].mph} grade={A[t].grade} M={A[t].M} thrown={thrown[t] ?? 0} of={of} small={small} {...extra} />
  // the reveal on the TV: a slider down and away, sat on and lined into right-centre
  useEffect(() => {
    if (view !== 'reveal') return
    const now = performance.now(), path = { pn: 15, type: 'SL', mph: 86.2, rel: { x: 0.42, y: 1.8, z: 16.59 }, to: { x: 0.12, y: 0.62 }, M: { x: -0.25, y: -0.12 }, A: 0.14, T: 880 }
    st.pitch(path, now - 2000, s)
    const after = JSON.parse(JSON.stringify(s)); after.pa++; after.bases = [true, true, false]; after.hits[B]++
    const res = { pn: 15, kind: 'play', swung: true, e: 3, to: path.to, aim: { x: 0.167, y: 0.58 }, contact: { kind: 'play', ev: 101.4, la: 14, phi: 18 }, play: { kind: '1B', runs: 0, outs: 0, out: false, word: 'SINGLE', call: 'Lined into right-center, the runner holds at second', dist: 64, at: { x: 20, z: 60 }, hang: 1.2 }, steal: null }
    st.result({ t: 'result', pn: 15, call: { pit: { type: 'SL', target: 'c8' }, bat: { sit: 'SL', look: 'c8', swing: 'contact' } }, res, state: after }, now - 1200)
    st.r.applied = true
  }, [view]) // eslint-disable-line react-hooks/exhaustive-deps

  const meRole = Pt === 0 ? 'pit' : 'bat'
  const oppRole = meRole === 'pit' ? 'bat' : 'pit'
  const corner = (
    <>
      <button type="button" className="sxg-ico" aria-label="Both players' cards"><IconCards size={17} /></button>
      <button type="button" className="sxg-ico" aria-label="Reactions and quick chat"><IconChat size={17} /></button>
      <button type="button" className="sxg-ico" aria-label="Leave the game"><IconClose size={15} /></button>
    </>
  )
  const opp = { name: names[1], role: oppRole, ovr: ovrOf(clean[1], oppRole), clock: 0.58, locked: view !== 'bat', children: corner,
    stocks: oppRole === 'pit' ? <Token kind="max" left={4} disabled /> : <Token kind="power" left={5} disabled /> }
  const me = { name: names[0], self: true, role: meRole, ovr: ovrOf(clean[0], meRole), clock: 0.58 }
  let hand, board, tokens, lock, ghost = null
  if (view === 'pit') {
    const items = A.keys.map(t => ({ id: t, label: t, node: pitch(t, false, { sign: t === 'FB' }) }))
    hand = { items, staged: 'SL', width: desk ? 410 : Math.min(window.innerWidth - 24, 380), cardW: desk ? 88 : 80 }
    board = { hand: 1, dots: st.pitches, staged: { cell: 'c8', node: pitch('SL', true) }, oppLocked: true, oppName: names[1] }
    tokens = <Token kind="max" left={5} />
    lock = <button type="button" className="sxg-lock">LOCK IN</button>
  } else {
    const items = [...A.keys.map(t => ({ id: t, label: t, node: pitch(t) })), { id: 'take', label: 'Take', node: <ActionCard kind="take" /> }, { id: 'away', label: 'Swing away', node: <ActionCard kind="away" /> }]
    if (view === 'bat') {
      hand = { items, dragging: 'CH', width: desk ? 410 : Math.min(window.innerWidth - 24, 380), cardW: desk ? 86 : 70 }
      board = { hand: 1, dots: st.pitches, over: 'c5', oppLocked: true, oppName: names[1] }
      ghost = <div className="sxg-ghost" style={{ left: desk ? 1010 : window.innerWidth * 0.62, top: desk ? 360 : window.innerHeight * 0.56 }}>{pitch('CH')}</div>
      tokens = <Token kind="power" left={4} on />
      lock = null
    } else {
      hand = { items, width: desk ? 410 : Math.min(window.innerWidth - 24, 380), cardW: desk ? 86 : 70 }
      board = { hand: 1, dots: [...st.pitches, { n: 3, type: 'SL', to: { x: 0.12, y: 0.62 } }], disabled: true, reveal: { pit: { cell: 'c8', node: pitch('SL', true) }, bat: { cell: 'c8', node: pitch('SL', true) }, verdict: 'SAT ON IT', line: 'CONTACT A, ON THE BARREL', tone: 'good' } }
      tokens = <Token kind="power" left={4} />
      lock = null
    }
  }
  // (the hitter's side of this at-bat: two pitches in)
  const history = desk ? <History items={[{ n: 1, node: pitch('FB', true), word: 'BALL', where: 'UP-AWAY', tone: 'good' }, { n: 2, node: pitch('SL', true), word: 'FOUL', where: 'AWAY, OFF THE PLATE', tone: 'plain' }]} /> : null
  return <TurnScreen history={history} desk={desk} st={st} colors={colors} opp={opp} me={me} board={board} hand={hand} tokens={tokens} lock={lock} ghost={ghost} />
}
