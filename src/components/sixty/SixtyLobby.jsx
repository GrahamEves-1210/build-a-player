// SIXTY FEET, baseball's online pitcher-vs-batter card duel: the menu and the run from it to the final.
//   menu     SixtyMenu.jsx: one screen, the matchup across sixty feet six inches. The hero is the matchmaking too
//            (open, looking, found, can't play yet), PRACTICE starts a game against the CPU at once, FIND A GAME in
//            one tap, his career line, LAST GAMES, THIS WEEK, ON NOW, HOW IT PLAYS
//   build    SixtyBuild: a BATTER card and a PITCHER card from seeded spins, 4:00 (online only: practice deals both)
//   intro    SixtyIntro: the matchup card, once a game
//   game     SixtyGame.jsx (the turn screen) with match, net and onEnd
//   results  SixtyResults: the line score, the lines, the rating, REMATCH / SHARE / DONE
// Practice is the whole game against the CPU on the device, both sides' cards dealt by the engine (core.js botCards).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { liveSocket, LIVE_URL } from '../../lib/blacktopServer'
import { myVid, myDevice, genCode, claimLive, releaseLive, markEntered, clearEntered, takeEntered } from '../../lib/live'
import { getUsername } from '../../lib/discord'
import { useProgress, myCosmetics } from '../../lib/progress'
import { sfx, haptic } from '../../lib/juice'
import { sixtySeed, cleanSixty, cardOf, botCards } from '../../lib/sixty/core.js'
import { newMatch, boxScore } from '../../lib/sixty/engine.js'
import { T } from '../../lib/sixty/tune.js'
import { PROTO_V } from '../../lib/sixty/proto.js'
import { sixtyDelta } from '../../lib/rating'
import { keepGame, useSixtyCareer, useSixtyRecent, useHasPlayed } from '../../lib/sixtyH2H'
import { useSixtyWeek, weekLeft } from '../../lib/sixtyWeek'
import { NameTag } from '../app/NameTag'
import SixtyMenu, { Sheet } from './SixtyMenu'
import SixtyBuild from './SixtyBuild'
import SixtyIntro, { introSeen } from './SixtyIntro'
import SixtyResults from './SixtyResults'
import SixtyGame from './SixtyGame'
import '../app/blacktop-theme.css'
import '../app/blacktop-lobby.css'
import './sixty-hub.css'

const CPU_SKILL = 0.7
const CPU = { name: 'CPU', bot: true, vid: 'cpu', uid: null }
const newSecret = () => `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`

// ── The lobby's line ─────────────────────────────────────────────────────────
function useSixtyLobby(on, me) {
  const [link, setLink] = useState('connecting')
  const [tables, setTables] = useState([])
  const [bumped, setBumped] = useState(null)
  const [found, setFound] = useState(null)        // the `match` message
  const [mySpot, setMySpot] = useState(null)      // { table, spot }
  const [waited, setWaited] = useState(0)
  const [tryKey, setTryKey] = useState(0)
  const sock = useRef(null)
  const meRef = useRef(me); meRef.current = me
  useEffect(() => {
    if (!on) return
    setFound(null); setBumped(null); setMySpot(null); setTables([]); setWaited(0); setLink('connecting')
    const s = liveSocket('/sixty/lobby', () => ({ t: 'hello', v: PROTO_V, vid: meRef.current.vid, dev: myDevice() }), m => {
      if (m?.t === 'lobby' && Array.isArray(m.tables)) {
        setTables(m.tables)
        const vid = meRef.current.vid
        const at = m.tables.flatMap(T0 => Object.entries(T0.spots ?? {}).filter(([, p]) => p?.vid === vid).map(([spot]) => ({ table: T0.id, spot })))[0] ?? null
        setMySpot(at)
      } else if (m?.t === 'bumped') { setBumped(m.why === 'cooldown' ? `cooldown:${m.mins ?? 5}` : m.why ?? 'taken'); sfx('deny') }
      else if (m?.t === 'match' && m.code) { setFound(m); sfx('lock'); haptic('medium') }
      else if (m?.t === 'err' && m.code === 'off') setLink('local')
    }, st => setLink(l => (l === 'local' && st !== 'live' ? l : st)))
    sock.current = s
    const t0 = Date.now()
    const id = setInterval(() => setWaited(Math.floor((Date.now() - t0) / 1000)), 1000)
    // (a server that never answers: said after 10 s, with RETRY, instead of CONNECTING for ever)
    const give = setTimeout(() => setLink(l => (l === 'live' ? l : 'local')), 10000)
    return () => { clearInterval(id); clearTimeout(give); s.close(); sock.current = null }
  }, [on, tryKey])
  const seat = useCallback((table, spot) => { setBumped(null); sock.current?.send({ t: 'seat', table, spot }) }, [])
  const retry = useCallback(() => { sfx('tap'); setTryKey(k => k + 1) }, [])
  return { link, tables, bumped, found, mySpot, waited, seat, retry }
}

// ── The room's line (build, game, final): one socket for the whole match ─────
function useRoomLink(match) {
  const [snap, setSnap] = useState(null)
  const [prog, setProg] = useState({})            // seat → { bat, pit } (the `build` counts)
  const [link, setLink] = useState('connecting')
  const [final, setFinal] = useState(null)
  const [rated, setRated] = useState(null)
  const [streaks, setStreaks] = useState(null)
  const subs = useRef(new Set())
  const sock = useRef(null)
  const snapRef = useRef(null)
  const code = match && !match.practice ? match.code : null
  useEffect(() => {
    if (!code) return
    const s = liveSocket(`/sixty/room/${code}`, () => ({ t: 'hello', v: PROTO_V, vid: match.vid, key: match.key, dev: myDevice() }), m => {
      if (!m?.t) return
      if (m.t === 'room') { snapRef.current = m; setSnap(m) }
      else if (m.t === 'build' && Number.isInteger(m.seat)) setProg(p => ({ ...p, [m.seat]: { ...(p[m.seat] ?? {}), [m.side]: m.n } }))
      else if (m.t === 'result' && m.state && snapRef.current) { snapRef.current = { ...snapRef.current, state: m.state }; setSnap(snapRef.current) }
      else if (m.t === 'final') setFinal(m)
      else if (m.t === 'rated') setRated(m)
      else if (m.t === 'streaks') setStreaks(m)
      for (const fn of subs.current) { try { fn(m) } catch { /* a listener's own problem */ } }
    }, setLink)
    sock.current = s
    return () => { s.close(); sock.current = null }
  }, [code]) // eslint-disable-line react-hooks/exhaustive-deps
  const net = useMemo(() => (code ? {
    online: true, code, seat: match.seat, vid: match.vid, key: match.key,
    send: m => sock.current?.send(m),
    on: fn => { subs.current.add(fn); return () => subs.current.delete(fn) },
    snap: () => snapRef.current,
    get link() { return link },
  } : null), [code, link]) // eslint-disable-line react-hooks/exhaustive-deps
  return { net, snap, prog, link, final, rated, streaks }
}

// ── DEV: the menu's states on made-up data, for review (?sixtylook=first|looking|found|cooldown|seat|offline, and
//   &fx=1 for a week's standings and games on now). Nothing of it reaches the server, and none of it ships ──
const LOOK = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('sixtylook') : null
// (the sample names only with the look flag, and only on the dev server: production never has them)
const LOOK_FX = !!LOOK && /[?&]fx=1\b/.test(location.search)
const FX_OPP = import.meta.env.DEV && { name: 'Rally_Monkey', uid: null, cos: null, rating: 1046, record: 'W3', streak: 3 }
const FX_WEEK = import.meta.env.DEV && { rows: [
  { uid: 'a', name: 'Rally_Monkey', w: 9, l: 2, gain: 142, games: 11, coins: 3000 },
  { uid: 'b', name: 'BackdoorSlider', w: 7, l: 3, gain: 98, games: 10, coins: 1500 },
  { uid: 'c', name: 'Two_Seam_Tess', w: 6, l: 4, gain: 61, games: 10, coins: 1000 },
  { uid: 'd', name: 'LowAndAway', w: 5, l: 4, gain: 33, games: 9 },
  { uid: 'e', name: 'Paint_The_Black', w: 3, l: 3, gain: 12, games: 6 },
] }
const FX_LIVE = import.meta.env.DEV && [
  { code: 'FX1', inning: 2, half: 0, score: [1, 0], players: [{ name: 'Paint_The_Black' }, { name: 'Two_Seam_Tess' }] },
  { code: 'FX2', inning: 3, half: 1, score: [2, 4], players: [{ name: 'Guest' }, { name: 'BackdoorSlider' }] },
]

// the games on right now (live/src/games.js lists every live room; ours are kind 'sixty'): a listen-only socket
function useSixtyLiveNow(on) {
  const [list, setList] = useState([])
  useEffect(() => {
    if (!on || !LIVE_URL) return
    let ws = null, closed = false, tries = 0, timer = null
    const open = () => {
      if (closed) return
      try { ws = new WebSocket(`${LIVE_URL}/games`) } catch { return }
      ws.onopen = () => { tries = 0 }
      ws.onmessage = e => { try { const m = JSON.parse(e.data); if (m?.t === 'games' && Array.isArray(m.games)) setList(m.games.filter(g => g?.kind === 'sixty' && typeof g.code === 'string')) } catch { /* */ } }
      ws.onclose = () => { if (closed || tries >= 4) return; timer = setTimeout(open, Math.min(30000, 1000 * 2 ** tries++)) }
      ws.onerror = () => { try { ws.close() } catch { /* */ } }
    }
    open()
    return () => { closed = true; clearTimeout(timer); try { ws?.close(1000, 'bye') } catch { /* */ } }
  }, [on])
  return list
}

// ── The mode ─────────────────────────────────────────────────────────────────
// kit: BaseballApp's build pieces (SixtyBuild). user: the account (null: a guest).
export default function SixtyMode({ kit, user, onExit }) {
  const [cosV, setCosV] = useState(0)
  useEffect(() => { const on = () => setCosV(v => v + 1); window.addEventListener('bap:cosmetics', on); return () => window.removeEventListener('bap:cosmetics', on) }, [])
  const me = useMemo(() => ({ vid: myVid(), name: user ? (getUsername(user) || 'Player') : 'Guest', uid: user?.id ?? null, cos: myCosmetics(), self: true }), [user?.id, cosV]) // eslint-disable-line react-hooks/exhaustive-deps
  const prog = useProgress()
  const rating = prog.stats?.online?.rating ?? 800
  const [step, setStep] = useState('menu')        // menu | build | intro | game | results
  const [match, setMatch] = useState(null)
  const [result, setResult] = useState(null)
  const [leaving, setLeaving] = useState(false)
  const [seek, setSeek] = useState(null)          // the matchmaking: null | { t0 } while looking
  const [tick, setTick] = useState(0)
  // a game this device left before it was decided (a reload, the app killed): the server booked it as a forfeit
  useEffect(() => { takeEntered('sixty') }, [])

  const room = useRoomLink(match)
  const { line } = useSixtyCareer(me.uid)
  const games = useSixtyRecent(me.uid)
  const played = useHasPlayed()
  const week = useSixtyWeek()
  const live = useSixtyLiveNow(step === 'menu' && !LOOK_FX)

  // ── practice: a game against the CPU at once, both sides' cards dealt by the engine ──
  const startPractice = useCallback(() => {
    const code = `P${genCode()}`
    const clean = [cleanSixty(botCards(code, me.vid, CPU_SKILL), code, me.vid), cleanSixty(botCards(code, 'cpu', CPU_SKILL), code, 'cpu')]
    const cards = [cardOf(clean[0], me.name), cardOf(clean[1], 'CPU')]
    const state = newMatch({ seed: code, cards })
    setResult(null); setSeek(null)
    setMatch({ practice: true, code, seat: 0, vid: me.vid, secret: newSecret(), players: [{ ...me }, CPU], clean, cards, home: state.home, state })
    setStep('intro')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [me])

  // the room's clock and phase: the build's end, then the game (both cards in, or time)
  useEffect(() => {
    const s = room.snap
    if (!s || !match || match.practice) return
    const ends = Number(s.buildEnds) || (s.clock?.buildEnds ? Number(s.clock.buildEnds) : null)
    if (ends && s.clock?.now) {
      const local = Date.now() + (ends - Number(s.clock.now))
      if (Math.abs(local - (match.buildEnds ?? 0)) > 1500) setMatch(m => ({ ...m, buildEnds: local }))
    }
    if ((s.phase === 'intro' || s.phase === 'game') && s.state && step === 'build') {
      setMatch(m => ({ ...m, cards: s.state.cards, home: s.state.home, state: s.state, clean: (s.seats ?? []).map(x => x?.cards ?? null),
        players: m.players.map((p, i) => ({ ...p, ...(s.seats?.[i] ? { name: s.seats[i].name ?? p.name, uid: s.seats[i].uid ?? p.uid, streak: s.seats[i].streak ?? p.streak } : {}) })) }))
      markEntered({ kind: 'sixty', code: match.code })
      setStep(introSeen(match.code) ? 'game' : 'intro')
    }
  }, [room.snap]) // eslint-disable-line react-hooks/exhaustive-deps

  // online final (the room's): the results, with the rating and the streak as they come in
  useEffect(() => {
    const f = room.final
    if (!f || !match || match.practice || step === 'results') return
    const state = room.snap?.state ?? match.state
    endGame({ state, box: f.box ?? (state ? boxScore(state) : null) })
  }, [room.final]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!room.rated && !room.streaks) return
    setResult(r => (r ? { ...r, rated: room.rated ?? r.rated, streaks: room.streaks ?? r.streaks } : r))
  }, [room.rated, room.streaks])

  // the build's done (PLAY BALL, or out of time): the cards go to the room, which starts the game
  const onBuilt = useCallback(cards => {
    if (!match || match.practice) return
    for (const side of ['bat', 'pit']) room.net?.send({ t: 'card', side, build: cards[side], done: true })
    setMatch(m => ({ ...m, locked: true }))
  }, [match, room.net])
  const onProgress = useCallback(cards => {
    if (!match || match.practice || match.locked) return
    for (const side of ['bat', 'pit']) room.net?.send({ t: 'card', side, build: cards[side], done: false })
  }, [match, room.net])

  const endGame = useCallback(res => {
    if (!res?.box) return
    clearEntered(match?.code)
    const delta = res.rated?.[match.seat]?.delta ?? room.rated?.[match.seat]?.delta
    keepGame({ code: match.code, practice: !!match.practice, opp: match.players[1 - match.seat], mySeat: match.seat, box: res.box, names: match.players.map(p => (p?.bot ? 'CPU' : p?.name || 'Guest')), ended: res.box.ended, delta })
    setResult({ ...res, rated: res.rated ?? room.rated ?? null, streaks: res.streaks ?? room.streaks ?? null })
    setStep('results')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [match, room.rated, room.streaks])

  // one live game per device, the presence area 'sixty' while he's looking or in an online match
  useEffect(() => {
    if ((step === 'menu' && !seek) || match?.practice) { releaseLive(); return }
    claimLive('sixty')
  }, [step, seek, match?.practice])
  useEffect(() => () => releaseLive(), [])

  // ── finding a game (the matchmaking is wired after the menu's review: until then the hero only shows LOOKING) ──
  const find = () => setSeek({ t0: Date.now() })
  const cancel = () => setSeek(null)
  useEffect(() => { if (!seek) return; const id = setInterval(() => setTick(t => t + 1), 1000); return () => clearInterval(id) }, [seek])

  const toMenu = () => { setStep('menu'); setMatch(null); setResult(null); setLeaving(false); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const leave = () => {
    if (match && !match.practice && (step === 'build' || step === 'intro' || step === 'game')) { setLeaving(true); return }
    toMenu()
  }
  const quit = () => { room.net?.send({ t: 'quit' }); clearEntered(match?.code); toMenu() }
  const rematch = () => { if (match?.practice) startPractice(); else { toMenu(); find() } }

  const opp = match ? match.players[1 - match.seat] : null
  const leaveSheet = leaving && (
    <Sheet title="Leave the game?" onClose={() => setLeaving(false)} className="sxm-leave">
      <p className="sxm-leave-say">It goes down as a forfeit, and <NameTag name={opp?.name || 'Guest'} uid={opp?.uid ?? null} cos={opp?.cos ?? null} plate={false} link={false} /> takes the win.</p>
      <div className="sxm-keys">
        <button type="button" className="ag-btn sxm-key is-go" onClick={() => { sfx('tap'); setLeaving(false) }}>STAY IN</button>
        <button type="button" className="ag-btn ag-btn--ghost sxm-key" onClick={() => { sfx('tap'); quit() }}>LEAVE</button>
      </div>
    </Sheet>
  )

  if (step === 'build' && match) {
    const oppProg = room.prog[1 - match.seat] ?? {}
    const oppN = (oppProg.bat ?? 0) + (oppProg.pit ?? 0)
    return (
      <>
        <SixtyBuild kit={kit} seeds={match.seeds} me={me} opp={opp} oppN={oppN} oppDone={oppN >= 18}
          endsAt={match.buildEnds} practice={false} locked={!!match.locked}
          onProgress={onProgress} onDone={onBuilt} onLeave={leave} />
        {leaveSheet}
      </>
    )
  }
  if (step === 'intro' && match?.cards) return <SixtyIntro match={match} onDone={() => setStep('game')} />
  // (the game screen is a portal on the body: a mark stays in #root, or index.html's boot guard, 15 s after the page
  // loads, takes an empty root for a page that never drew and reloads it, mid-game)
  if (step === 'game' && match?.cards) return <><div className="sx-game-mark" hidden /><SixtyGame match={match} net={room.net} onEnd={endGame} onLeave={leave} />{leaveSheet}</>
  if (step === 'results' && match && result) return <SixtyResults match={match} result={result} onRematch={rematch} onDone={toMenu} />

  // the menu: the hero's state (the matchmaking's, or a dev look's)
  const fresh = LOOK === 'first'
  const hero = LOOK && LOOK !== 'first' && LOOK !== 'games' ? {
    state: LOOK, looking: 3, waited: 14, opp: FX_OPP, series: null, count: 3, cooldown: '4:12',
    stakes: { win: sixtyDelta({ won: true }), loss: sixtyDelta({ won: false }) },
  } : seek ? { state: 'looking', looking: 1, waited: Math.floor((Date.now() - seek.t0) / 1000) + tick * 0 } : { state: 'open' }
  return (
    <>
      <SixtyMenu
        me={me} rating={rating} line={fresh ? null : line} hero={hero} primary={!fresh && played ? 'find' : 'practice'} played={!fresh && played}
        games={fresh ? [] : games} week={LOOK_FX ? FX_WEEK : week && !week.error ? week : null} weekLeft={weekLeft()} live={LOOK_FX ? FX_LIVE : live}
        onFind={find} onCancel={cancel} onPractice={startPractice} onRetry={find}
        onRanks={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'leaderboard' }))} onBack={onExit}
      />
    </>
  )
}
