// SIXTY FEET, baseball's online pitcher-vs-batter duel: the hub, the lobby and the run from it to the final. Built on
// Blacktop's model and drawn like it (app/AppBlacktop.jsx BlacktopHubView / BlacktopQueue, blacktop-lobby.css):
//   hub      the stage, N playing, the online rating, JOIN THE LOBBY, PRACTICE vs CPU, his record, THIS WEEK, RECENT
//            GAMES, LIVE NOW (games to watch) and the house rules
//   lobby    tables of two spots (live/src/sixty.js SixtyLobby); a full table counts down 3 s (MATCH FOUND) and the
//            worker makes the room
//   build    SixtyBuild: a BATTER card and a PITCHER card from seeded spins, 4:00
//   intro    SixtyIntro: the matchup card, once a game
//   game     <SixtyGame> (components/sixty/SixtyGame.jsx, the at-bat screen), mounted here with
//              match  { practice, code, seat, players: [p0, p1], cards: [Card, Card] (rules.js), clean: [clean0, clean1]
//                       (core.js cleanSixty), home, state (newMatch), secret (practice only: the rolls) }
//              net    null in practice (the game runs rules + resolve + cpu on the device); online, the room's line:
//                       { online, code, seat, vid, key, send(msg), on(fn) → off, snap(), link } (one socket for the
//                       build, the game and the final: on(fn) hears every room message, proto.js shapes)
//              onEnd  ({ state, box: rules boxScore(state), rated?, streaks? }) → the results
//            Until SixtyGame.jsx is in the tree, a stand-in plays the game out CPU against CPU (dev only: the mode is
//            behind SIXTY_LIVE).
//   results  SixtyResults: the line score, the lines, the rating, REMATCH / SHARE / DONE
// Practice is the whole run against the CPU on the device: the same seeded build, nothing booked.
//
// THE LOBBY'S WIRE (live/src/sixty.js; the room's is lib/sixty/proto.js):
//   device → lobby  hello { v, vid, dev, key, token }  ·  seat { table, spot: 'a'|'b'|null }  ·  chat { text }
//   lobby → device  lobby { tables: [{ id, spots: { a, b }, go? (ms left) }], here }  ·  bumped { why?, mins? }
//                   match { code, seat, key, players: [p0, p1], table }  ·  err { code: 'off'|'old' }
//   a spot's player p: { vid, name, uid, cos, streak }
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { liveSocket, LIVE_URL } from '../../lib/blacktopServer'
import { myVid, myDevice, genCode, claimLive, releaseLive, markEntered, clearEntered, takeEntered } from '../../lib/live'
import { getUsername } from '../../lib/discord'
import { useProgress, myCosmetics } from '../../lib/progress'
import { usePresence, fmtCount } from '../../lib/presence'
import { useLiveCounts, searching } from '../../lib/liveCounts'
import { sfx, haptic } from '../../lib/juice'
import { SPRING_LAYOUT } from '../../lib/motion'
import { sixtySeed, cleanSixty, cardOf, botCards } from '../../lib/sixty/core.js'
import { newMatch, simGame, boxScore } from '../../lib/sixty/engine.js'
import { T, INNINGS } from '../../lib/sixty/tune.js'
import { PROTO_V } from '../../lib/sixty/proto.js'
import { keepGame, useSixtyRecord } from '../../lib/sixtyH2H'
import { NameTag, AvatarBadge, Entrance } from '../app/NameTag'
import { TierChip, LinkPill } from '../app/OnlineRecord'
import BlacktopSheet from '../app/BlacktopSheet'
import { IconClose, IconArrow, IconEye } from '../app/icons'
import { Foot, FootSlot, useFootSlot } from '../app/ovh-modes/Foot'
import SubSeg from '../app/ovh-modes/SubSeg'
import SixtyBuild from './SixtyBuild'
import SixtyIntro, { introSeen } from './SixtyIntro'
import SixtyResults from './SixtyResults'
import SixtyWeek from './SixtyWeek'
import SixtyRecent from './SixtyRecent'
import '../app/blacktop-theme.css'
import '../app/blacktop-lobby.css'
import '../app/ovh-modes.css'
import './sixty-hub.css'

// WS2's at-bat screen, once it's in the tree (a glob, so a missing file is no build error)
const GAME_FILE = import.meta.glob('./SixtyGame.jsx')
const SixtyGame = GAME_FILE['./SixtyGame.jsx'] ? lazy(GAME_FILE['./SixtyGame.jsx']) : null

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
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
  const [step, setStep] = useState('hub')         // hub | lobby | build | intro | game | results
  const [match, setMatch] = useState(null)
  const [result, setResult] = useState(null)
  const [notice, setNotice] = useState(null)
  const [leaving, setLeaving] = useState(false)
  // a game this device left before it was decided (a reload, the app killed): the server booked it as a forfeit
  useEffect(() => { if (takeEntered('sixty')) setNotice('The last Sixty Feet game was left before the end. It went down as a forfeit.') }, [])

  const lobby = useSixtyLobby(step === 'lobby', me)
  const room = useRoomLink(match)

  // ── practice: the whole run against the CPU, on the device ──
  const startPractice = useCallback(() => {
    const code = `P${genCode()}`
    setResult(null)
    setMatch({
      practice: true, code, seat: 0, vid: me.vid, secret: newSecret(),
      seeds: { bat: sixtySeed(code, me.vid, 'bat'), pit: sixtySeed(code, me.vid, 'pit') },
      players: [{ ...me }, CPU], buildEnds: Date.now() + T.BUILD,
    })
    setStep('build')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [me])

  // ── online: the lobby found a match → the room ──
  useEffect(() => {
    const f = lobby.found
    if (!f || step !== 'lobby') return
    const seat = Number.isInteger(f.seat) ? f.seat : Math.max(0, (f.players ?? []).findIndex(p => p.vid === me.vid))
    const players = [0, 1].map(i => ({ ...(f.players?.[i] ?? { name: 'Guest' }), ...(i === seat ? { self: true, cos: me.cos } : {}) }))
    setResult(null)
    setMatch({
      practice: false, code: f.code, seat, vid: me.vid, key: f.key ?? null,
      seeds: { bat: sixtySeed(f.code, me.vid, 'bat'), pit: sixtySeed(f.code, me.vid, 'pit') },
      players, buildEnds: Date.now() + T.BUILD,
    })
    // (the 3 s MATCH FOUND count is on the lobby's own table, then the build)
    const wait = Math.max(0, (lobby.tables.find(x => x.id === f.table)?.go ?? 0))
    const id = setTimeout(() => setStep('build'), Math.min(3500, wait))
    return () => clearTimeout(id)
  }, [lobby.found]) // eslint-disable-line react-hooks/exhaustive-deps

  // the room's clock and phase: the build's end, then the game (both cards in, or time)
  useEffect(() => {
    const s = room.snap
    if (!s || !match || match.practice) return
    const ends = Number(s.buildEnds) || (s.clock?.buildEnds ? Number(s.clock.buildEnds) : null)
    if (ends && s.clock?.now) {
      const local = Date.now() + (ends - Number(s.clock.now))
      if (Math.abs(local - (match.buildEnds ?? 0)) > 1500) setMatch(m => ({ ...m, buildEnds: local }))
    }
    if ((s.phase === 'intro' || s.phase === 'game') && s.state && (step === 'build' || step === 'lobby')) {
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

  // the build's done (PLAY BALL, or out of time)
  const built = useRef(null)
  const onBuilt = useCallback(cards => {
    built.current = cards
    if (!match) return
    if (!match.practice) {
      for (const side of ['bat', 'pit']) room.net?.send({ t: 'card', side, build: cards[side], done: true })
      setMatch(m => ({ ...m, locked: true }))
      return
    }
    const clean = [cleanSixty(cards, match.code, match.vid), cleanSixty(botCards(match.code, 'cpu', CPU_SKILL), match.code, 'cpu')]
    // (dev: every chip placed has to be one the room would replay; a mismatch between the wheel and core.js is a bug)
    if (import.meta.env.DEV) {
      const lost = ['bat', 'pit'].flatMap(side => Object.entries(cards[side] ?? {}).filter(([t, c]) => c && clean[0][side][t]?.qbFull !== c.qbFull).map(([t, c]) => `${side}.${t} ${c.qbFull}`))
      window.__sixtyCheck = { placed: ['bat', 'pit'].reduce((n, side) => n + Object.values(cards[side] ?? {}).filter(Boolean).length, 0), lost }
      if (lost.length) console.error('[sixty] chips the room would not accept:', lost.join(', '))
      else console.info('[sixty] every chip checks out against core.js legalSlotsOrdered')
    }
    const engineCards = [cardOf(clean[0], me.name), cardOf(clean[1], 'CPU')]
    const state = newMatch({ seed: match.code, cards: engineCards })
    setMatch(m => ({ ...m, clean, cards: engineCards, home: state.home, state }))
    setStep('intro')
  }, [match, me.name, room.net])
  const onProgress = useCallback(cards => {
    if (!match || match.practice || match.locked) return
    for (const side of ['bat', 'pit']) room.net?.send({ t: 'card', side, build: cards[side], done: false })
  }, [match, room.net])

  const endGame = useCallback(res => {
    if (!res?.box) return
    clearEntered(match?.code)
    keepGame({ code: match.code, practice: !!match.practice, opp: match.players[1 - match.seat], mySeat: match.seat, box: res.box, names: match.players.map(p => (p?.bot ? 'CPU' : p?.name || 'Guest')), ended: res.box.ended })
    setResult({ ...res, rated: res.rated ?? room.rated ?? null, streaks: res.streaks ?? room.streaks ?? null })
    setStep('results')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [match, room.rated, room.streaks])

  // one live game per device, the presence area 'sixty' while he's in the lobby or a match
  useEffect(() => {
    if (step === 'hub' || (match?.practice && step !== 'lobby')) { releaseLive(); return }
    claimLive('sixty')
  }, [step, match?.practice])
  useEffect(() => () => releaseLive(), [])

  const toHub = () => { setStep('hub'); setMatch(null); setResult(null); setLeaving(false); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const leave = () => {
    if (match && !match.practice && (step === 'build' || step === 'intro' || step === 'game')) { setLeaving(true); return }
    toHub()
  }
  const quit = () => { room.net?.send({ t: 'quit' }); clearEntered(match?.code); toHub() }
  const rematch = () => { if (match?.practice) startPractice(); else { setMatch(null); setResult(null); setStep('lobby') } }

  const opp = match ? match.players[1 - match.seat] : null
  const leaveSheet = leaving && (
    <BlacktopSheet label="Leave the game?" title="LEAVE THE GAME?" onClose={() => setLeaving(false)} closeLabel="Stay in the game">
      <p className="btl-sheet-note">Leaving now counts as a forfeit, and <NameTag name={opp?.name || 'Guest'} uid={opp?.uid ?? null} cos={opp?.cos ?? null} plate={false} link={false} /> takes the win.</p>
      <div className="btl-sheet-acts">
        <button className="ag-btn btl-btn" onClick={() => { sfx('tap'); setLeaving(false) }}>STAY IN THE GAME</button>
        <button className="ag-btn btl-btn btl-btn--line btl-btn--warn" onClick={() => { sfx('tap'); quit() }}>LEAVE &amp; TAKE THE L</button>
      </div>
    </BlacktopSheet>
  )

  if (step === 'build' && match) {
    const oppProg = room.prog[1 - match.seat] ?? {}
    const oppN = match.practice ? 18 : (oppProg.bat ?? 0) + (oppProg.pit ?? 0)
    return (
      <>
        <SixtyBuild kit={kit} seeds={match.seeds} me={me} opp={opp} oppN={oppN} oppDone={match.practice || oppN >= 18}
          endsAt={match.buildEnds} practice={match.practice} locked={!!match.locked}
          onProgress={onProgress} onDone={onBuilt} onLeave={leave} />
        {leaveSheet}
      </>
    )
  }
  if (step === 'intro' && match?.cards) return <SixtyIntro match={match} onDone={() => setStep('game')} />
  if (step === 'game' && match?.cards) {
    return (
      <>
        {SixtyGame
          ? <Suspense fallback={<div className="ag-screen ag-screen--wait" />}><SixtyGame match={match} net={room.net} onEnd={endGame} onLeave={leave} /></Suspense>
          : <GameStandIn match={match} onEnd={endGame} onLeave={leave} />}
        {leaveSheet}
      </>
    )
  }
  if (step === 'results' && match && result) return <SixtyResults match={match} result={result} onRematch={rematch} onDone={toHub} />
  if (step === 'lobby') return <SixtyLobbyScreen me={me} lobby={lobby} onBack={toHub} />
  return <SixtyHub me={me} notice={notice} onNotice={() => setNotice(null)} onJoin={() => { sfx('tap'); setStep('lobby') }} onPractice={startPractice} onBack={onExit} />
}

// ── The hub ──────────────────────────────────────────────────────────────────
function SixtyHub({ me, notice, onNotice, onJoin, onPractice, onBack }) {
  const prog = useProgress()
  const rating = prog.stats?.online?.rating ?? 800
  const playing = usePresence()?.areas?.sixty ?? 0
  const waiting = useLiveCounts(true)
  const n = searching(waiting, 'sx:1')
  const live = useSixtyLiveNow(!!SixtyGame)
  const rec = useSixtyRecord(me.uid)
  const FS = useFootSlot('btl-foot')
  const [sec, setSec] = useState('record')
  const rules = (
    <details className="btl-rules" open={FS.fit || undefined}>
      <summary>HOUSE RULES</summary>
      <ul>
        <li><span>Each player builds a <b>batter</b> and a <b>pitcher</b> from his own spins: 4:00 for both cards. A pitch slot only takes a pitcher who throws it.</span></li>
        <li><span>The batter card is the whole lineup, every runner, and the defence behind the pitcher. The roles swap every half-inning.</span></li>
        <li><span><b>{INNINGS} innings</b>, 3 outs a half. Tied after {INNINGS}: extra innings with a runner on second. Home is a coin flip.</span></li>
        <li><span>Every pitch, both players pick in secret on a {Math.round(T.CALL_MS / 1000)}-second clock: the pitcher plays a pitch card on a spot, the hitter plays the pitch he expects on the spot he's looking at, or takes, or swings away. Then both cards turn over and the pitch plays out. Each at-bat opens at the count it has already worked to.</span></li>
        <li><span>Leave or go quiet for 20 seconds and it's a forfeit. Quitting games early sits you out for a while.</span></li>
        <li><span>PRACTICE is the same game against the CPU. Nothing goes on the record.</span></li>
      </ul>
    </details>
  )
  const record = (
    <section className="sxh-record" aria-label="Sixty Feet record">
      <div className="btl-sec"><span className="btl-sec-title">RECORD</span></div>
      <div className="sxh-cells">
        <span><b>{rec.wins}–{rec.losses}</b><small>RECORD</small></span>
        <span><b>{rec.games ? `${Math.round((rec.wins / rec.games) * 100)}%` : '–'}</b><small>WIN %</small></span>
        <span><b>{rec.hr}</b><small>HR</small></span>
        <span><b>{rec.k}</b><small>K THROWN</small></span>
      </div>
    </section>
  )
  return (
    <FootSlot.Provider value={FS.el}>
      <div className={`ag-screen ag-screen--baseball bt-hub btl btl-hub sxh${FS.cls}`}>
        <header className="btl-stage sxh-stage">
          <div className="btl-stage-floor sxh-floor" aria-hidden="true"><img src="/baseballbackground.webp" alt="" draggable={false} /></div>
          <div className="btl-stage-in">
            <div className="btl-stage-top">
              <button className="ag-round-btn btl-x" onClick={() => { sfx('back'); onBack() }} aria-label="Baseball home"><IconClose size={16} /></button>
            </div>
            <h1 className="btl-title">Sixty Feet</h1>
            <div className="btl-stage-foot">
              {playing > 0 && <span className="btl-onair"><i className="btl-dot ip-fx" aria-hidden="true" /><b>{fmtCount(playing)}</b>PLAYING</span>}
              <button className="btl-rating" onClick={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'online' }))}>
                <small>ONLINE RATING</small><TierChip rating={rating} /><b>{rating}</b><IconArrow size={13} />
              </button>
            </div>
          </div>
        </header>
        <div className="btl-body btl-hub-body">
          {notice && <button className="btl-notice" onClick={onNotice}><span>{notice}</span><small>TAP TO DISMISS</small><IconClose size={14} /></button>}
          <div className="btl-hub-main">
            <div className="btl-modes sxh-modes">
              <div className="btl-mode is-on sxh-mode">
                <span className="btl-mode-lit" aria-hidden="true" />
                <b className="btl-mode-tag">1V1</b>
                <span className="btl-mode-txt">
                  <span className="btl-mode-line">BAT AND PITCH, {INNINGS} INNINGS</span>
                  {n ? <span className="btl-mode-n"><i className="btl-dot" aria-hidden="true" />{n} SEARCHING</span> : <span className="btl-mode-n">ROLES SWAP EVERY HALF</span>}
                </span>
              </div>
            </div>
            <div className="btl-acts">
              <Foot><button className="ag-btn btl-btn btl-go" onClick={onJoin}>JOIN THE LOBBY <IconArrow size={18} /></button></Foot>
              <button className="ag-btn btl-btn btl-btn--line" onClick={() => { sfx('tap'); onPractice() }}>PRACTICE VS CPU</button>
            </div>
            {FS.fit && <SubSeg className="btl-subseg" on={sec} onPick={setSec} items={[['record', 'RECORD'], ['live', 'LIVE', live.length || null], ['rules', 'RULES']]} />}
            {!FS.fit && <>{record}<SixtyRecent /></>}
            {FS.fit && <div className="btl-fit-sec">
              {sec === 'record' && <>{record}<SixtyWeek /><SixtyRecent /></>}
              {sec === 'live' && <LiveNow list={live} />}
              {sec === 'live' && !live.length && <p className="btl-empty-note">No games on right now. Join the lobby and be the first.</p>}
              {sec === 'rules' && rules}
            </div>}
          </div>
          {!FS.fit && <div className="btl-hub-side">
            <SixtyWeek />
            <LiveNow list={live} />
            {rules}
          </div>}
        </div>
        {FS.slot}
      </div>
    </FootSlot.Provider>
  )
}

// LIVE NOW: every duel on, most watched first (watching opens the game screen's stands once it's in)
function LiveNow({ list }) {
  if (!list.length) return null
  return (
    <section className="btl-liveboard" role="list" aria-label="Live games">
      <div className="btl-sec"><span className="btl-sec-title"><i className="btl-dot btl-dot--live ip-fx" aria-hidden="true" />LIVE NOW</span><b>{list.length}</b></div>
      {list.slice(0, 3).map(g => {
        const score = g.score ?? [0, 0]
        return (
          <div key={g.code} className="btl-game" role="listitem">
            <span className="btl-game-sides">
              {[0, 1].map(t => (
                <span key={t} className={`btl-game-side bt-t${t}${score[t] > score[1 - t] ? ' is-lead' : ''}`}>
                  <span className="btl-game-names"><span className="btl-game-name"><NameTag name={g.players?.[t]?.name || 'Guest'} uid={g.players?.[t]?.uid ?? null} plate={false} /></span></span>
                  <b>{score[t]}</b>
                </span>
              ))}
            </span>
            <span className="btl-game-meta">
              <span className="btl-game-info"><b>{g.inning ? `${g.half ? 'BOT' : 'TOP'} ${g.inning}` : 'LIVE'}</b>{g.watchers > 0 && <span className="btl-game-eyes"><IconEye size={11} />{g.watchers}</span>}</span>
              <span className="btl-watch is-off" aria-hidden="true">LIVE</span>
            </span>
          </div>
        )
      })}
    </section>
  )
}

// ── The lobby: tables of two, tap an open spot ───────────────────────────────
function SixtyLobbyScreen({ me, lobby, onBack }) {
  const tables = lobby.tables.length ? lobby.tables : [{ id: 1, spots: { a: null, b: null } }]
  const multi = tables.length > 1
  const goTable = lobby.found ? tables.find(x => x.id === lobby.found.table) ?? null : tables.find(x => x.go != null) ?? null
  return (
    <div className="ag-screen ag-screen--baseball bt-lobby btl btl-lobby sxl">
      <header className="btl-top">
        <div className="btl-top-txt"><h1 className="btl-h1">Sixty Feet lobby</h1></div>
        <button className="ag-round-btn btl-x" onClick={() => { sfx('back'); onBack() }} aria-label="Leave the lobby"><IconClose size={16} /></button>
      </header>
      <div className="btl-body">
        {tables.map((L, li) => {
          const first = li === 0
          const held = L.spots ?? {}
          const taken = ['a', 'b'].filter(k => held[k]).length
          const full = taken === 2
          const mine = lobby.mySpot?.table === L.id ? lobby.mySpot.spot : null
          const tap = spot => {
            const h = held[spot]
            if (h && h.vid !== me.vid) { sfx('deny'); haptic('light'); return }
            if (mine === spot) { lobby.seat(L.id, null); sfx('tap'); return }
            lobby.seat(L.id, spot); sfx('slot'); haptic('medium')
          }
          const fresh = multi && !taken
          return (
            <section key={L.id} className={`btl-board btl-board--v1${full ? ' is-full' : ''}${multi ? ' is-multi' : ''}${fresh ? ' is-fresh' : ''}`}>
              <div className="btl-board-lines" aria-hidden="true" />
              {multi && <p className="btl-board-label"><b>{fresh ? 'NEW LOBBY' : `LOBBY ${L.id}`}</b>{fresh && <small>TAKE A SPOT</small>}</p>}
              <div className="btl-board-head">
                <span className="btl-count"><b>{taken}</b><i>/2</i><small>SPOTS<br />TAKEN</small></span>
                <span className="btl-pips" aria-hidden="true"><i className={`bt-t0${held.a ? ' is-on' : ''}`} /><i className="is-gap" /><i className={`bt-t1${held.b ? ' is-on' : ''}`} /></span>
                {first && <span className="btl-board-meta"><span className="btl-timer">{fmt(lobby.waited)}</span>{lobby.link === 'live' && <LinkPill link={lobby.link} onRetry={lobby.retry} />}</span>}
              </div>
              {first && lobby.link !== 'live' && <div className="btl-linkrow"><LinkPill link={lobby.link} onRetry={lobby.retry} /></div>}
              <div className="btl-teams">
                {['a', 'b'].map((spot, t) => {
                  const h = held[spot]
                  const isMe = h?.vid === me.vid
                  return (
                    <div key={spot} className={`btl-team bt-t${t}${mine === spot ? ' is-mine' : ''}`}>
                      <span className="btl-team-name">{h ? (h.name || 'Guest') : t === 0 ? 'SPOT A' : 'SPOT B'}</span>
                      <button key={`${spot}:${h?.vid ?? ''}`} className={`btl-seat ent-host${h ? ' is-taken' : ' is-open'}${isMe ? ' is-me' : ''}`} onClick={() => tap(spot)}>
                        {h && <Entrance key={h.vid} cos={h.cos} />}
                        {h ? <AvatarBadge name={h.name} cos={isMe ? null : h.cos} uid={isMe ? null : h.uid ?? null} self={isMe} size={40} className={`bt-avb bt-av--t${t}`} /> : <span className="btl-seat-plus">+</span>}
                        {h && <i className="btl-seat-in" aria-hidden="true" />}
                        <span className="btl-seat-txt">
                          <span className="btl-seat-name">{h ? <NameTag name={h.name || 'Guest'} cos={isMe ? null : h.cos} uid={isMe ? null : h.uid ?? null} self={isMe} streak={h.streak} /> : 'OPEN'}</span>
                          <span className="btl-seat-role">{h ? 'BATTER + PITCHER' : 'TAP TO TAKE IT'}{isMe && <em>TAP TO LEAVE</em>}</span>
                        </span>
                      </button>
                    </div>
                  )
                })}
                <span className="btl-vs" aria-hidden="true">VS</span>
              </div>
              {first && lobby.bumped && <div className="btl-bumped">{lobby.bumped === 'account' ? `${me.name} already has a spot in this lobby.` : lobby.bumped === 'device' ? 'A spot in this lobby is already taken from here.' : String(lobby.bumped).startsWith('cooldown:') ? `${me.name} left too many games early today. Back in ${String(lobby.bumped).slice(9)} min.` : 'Someone grabbed that spot first. Pick another.'}</div>}
              <div className="btl-board-foot" role="status">
                {!mine
                  ? <span className="btl-hint"><b>{full ? 'FULL' : 'TAKE AN OPEN SPOT'}</b></span>
                  : full
                    ? <span className="btl-tip"><b>PLAY BALL</b><small>STARTING</small></span>
                    : <span className="btl-hint"><b>1 TO GO</b><small>STARTS AT 2/2</small></span>}
              </div>
            </section>
          )
        })}
      </div>
      {(lobby.found || goTable?.go != null) && <MatchFound lobby={lobby} me={me} table={goTable} onLeave={() => { const s = lobby.mySpot; if (s) lobby.seat(s.table, null) }} />}
    </div>
  )
}

// MATCH FOUND: the table is full and the server holds the start for three seconds, so both see who they're playing
function MatchFound({ lobby, me, table, onLeave }) {
  const [ends] = useState(() => Date.now() + Math.max(0, Math.min(3000, table?.go ?? 3000)))
  const left = () => Math.max(0, Math.ceil((ends - Date.now()) / 1000))
  const [n, setN] = useState(left)
  useEffect(() => { const id = setInterval(() => setN(left()), 100); return () => clearInterval(id) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const seen = useRef(null)
  useEffect(() => {
    if (seen.current === n) return
    const first = seen.current == null
    seen.current = n
    if (n > 0) { sfx(first ? 'lock' : 'tick'); haptic(first ? 'medium' : 'light') }
  }, [n])
  const held = lobby.found?.players ?? [table?.spots?.a, table?.spots?.b]
  return (
    <BlacktopSheet label="Match found" title="MATCH FOUND" className="btl-sheet--found">
      <div className="btl-found" role="timer" aria-live="assertive">
        <div className="btl-found-count"><small>{n > 0 ? 'FIRST PITCH IN' : 'PLAY BALL'}</small><b key={n}>{n > 0 ? n : 'GO'}</b></div>
        <div className="btl-teams">
          {[0, 1].map(t => {
            const h = held[t]
            if (!h) return <div key={t} className={`btl-team bt-t${t}`} />
            const isMe = h.vid === me.vid
            return (
              <div key={t} className={`btl-team bt-t${t}`}>
                <div className={`btl-seat is-taken${isMe ? ' is-me' : ''}`}>
                  <AvatarBadge name={h.name} cos={isMe ? null : h.cos} uid={isMe ? null : h.uid ?? null} self={isMe} size={40} className={`bt-avb bt-av--t${t}`} />
                  <span className="btl-seat-txt">
                    <span className="btl-seat-name"><NameTag name={h.name || 'Guest'} cos={isMe ? null : h.cos} uid={isMe ? null : h.uid ?? null} self={isMe} streak={h.streak} /></span>
                    <span className="btl-seat-role">BATTER + PITCHER</span>
                  </span>
                </div>
              </div>
            )
          })}
          <span className="btl-vs" aria-hidden="true">VS</span>
        </div>
        {!lobby.found && <button className="ag-btn btl-btn btl-btn--line btl-btn--warn" onClick={() => { sfx('back'); haptic('light'); onLeave() }}>LEAVE</button>}
      </div>
    </BlacktopSheet>
  )
}

// ── The game's stand-in (dev only, until SixtyGame.jsx is in the tree) ───────
// Plays the game out CPU against CPU on the same engine (simGame) with both real cards, inning by inning on the
// scoreboard, so the run from the build to the results can be played end to end. Online: it waits on the room's final.
function GameStandIn({ match, onEnd, onLeave }) {
  const [shown, setShown] = useState(null)       // the state on the board
  const [run, setRun] = useState(false)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const names = match.players.map(p => (p?.bot ? 'CPU' : p?.name || 'Guest'))
  const go = () => {
    if (run || !match.practice) return
    setRun(true); sfx('tap')
    const states = []
    const { state } = simGame({ cards: match.cards, seed: match.code, secret: match.secret, home: match.home, onPitch: (b, r, s) => { if (s.half !== b.half || s.phase === 'over') states.push(s) } })
    states.forEach((s, i) => timers.current.push(setTimeout(() => setShown(s), 450 * (i + 1))))
    timers.current.push(setTimeout(() => onEnd({ state, box: boxScore(state) }), 450 * (states.length + 1) + 600))
  }
  const s = shown ?? match.state
  const order = [1 - match.home, match.home]
  const inn = Math.max(2, s.line[0].length, s.line[1].length)
  return (
    <div className="ag-screen ag-screen--baseball btl sxg">
      <header className="btl-top">
        <div className="btl-top-txt"><h1 className="btl-h1">{names[order[0]]} at {names[order[1]]}</h1></div>
        <button className="ag-round-btn btl-x" onClick={() => { sfx('back'); onLeave() }} aria-label="Leave the game"><IconClose size={16} /></button>
      </header>
      <div className="btl-body">
        <div className="sxr-line-t" role="table" style={{ '--inn': inn }}>
          <div className="sxr-line-row is-head" role="row"><span />{Array.from({ length: inn }, (_, i) => <span key={i}>{i + 1}</span>)}<span className="is-tot">R</span><span className="is-tot">H</span></div>
          {order.map(seat => (
            <div key={seat} className={`sxr-line-row${seat === match.seat ? ' is-me' : ''}`} role="row">
              <span className="sxr-line-name">{names[seat]}</span>
              {Array.from({ length: inn }, (_, i) => <span key={i}>{s.line[seat][i] ?? ''}</span>)}
              <b className="is-tot">{s.score[seat]}</b><span className="is-tot">{s.hits[seat]}</span>
            </div>
          ))}
        </div>
        <motion.p className="sxg-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={SPRING_LAYOUT}>
          {match.practice ? 'The at-bat screen isn\'t in this build yet. Sim the game on both cards to see the final.' : 'Game on. The at-bat screen isn\'t in this build yet: waiting on the final.'}
        </motion.p>
        {match.practice && <button className="ag-btn btl-btn btl-go" onClick={go} disabled={run}>{run ? 'PLAYING IT OUT' : 'SIM THE GAME'}</button>}
      </div>
    </div>
  )
}

