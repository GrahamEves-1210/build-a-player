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
import { sixtySeed, practiceCards } from '../../lib/sixty/core.js'
import { newMatch, boxScore } from '../../lib/sixty/engine.js'
import { T } from '../../lib/sixty/tune.js'
import { PROTO_V } from '../../lib/sixty/proto.js'
import { sixtyDelta } from '../../lib/rating'
import { keepGame, useSixtyCareer, useSixtyRecent, useHasPlayed, seriesWith } from '../../lib/sixtyH2H'
import { supabase } from '../../lib/supabase'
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

// ── Finding a game: the lobby's quick match (live/src/sixty.js) ──────────────
// One tap: `quick {}` seats him with whoever is waiting; the lobby says how many are looking (`looking {n}`), who was
// found (`found {opp, in}`, both sides, before the count), then `match` as before. `lost` (the other one left during
// the count): back to looking. `quick {cancel}` leaves. `bumped` (cooldown, one seat, full) and `err {off}` end it.
//   → { state: 'idle'|'looking'|'found'|'cooldown'|'seat'|'offline', n, t0, opp, ends, until, match }
function useQuickMatch(me) {
  const [q, setQ] = useState({ state: 'idle' })
  const sock = useRef(null)
  const meRef = useRef(me); meRef.current = me
  const stop = useCallback((next = { state: 'idle' }) => {
    const s = sock.current; sock.current = null
    if (s) { try { s.send({ t: 'quick', cancel: true }) } catch { /* */ } setTimeout(() => s.close(), 150) }
    setQ(next)
  }, [])
  const start = useCallback(() => {
    if (sock.current) return
    setQ({ state: 'looking', n: 1, t0: Date.now() })
    let live = false
    const s = liveSocket('/sixty/lobby', () => ({ t: 'hello', v: PROTO_V, vid: meRef.current.vid, dev: myDevice() }), m => {
      if (sock.current !== s) return
      if (m?.t === 'looking') setQ(v => (v.state === 'looking' || v.state === 'found' ? { ...v, n: Math.max(1, m.n | 0) } : v))
      else if (m?.t === 'found' && m.opp) { setQ(v => ({ ...v, state: 'found', opp: m.opp, ends: Date.now() + Math.max(0, Number(m.in) || 3000) })); sfx('lock'); haptic('medium') }
      else if (m?.t === 'lost') setQ(v => ({ state: 'looking', n: v.n ?? 1, t0: v.t0 ?? Date.now() }))
      else if (m?.t === 'match' && m.code) { setQ(v => ({ ...v, state: 'matched', match: m })); sock.current = null; setTimeout(() => s.close(), 500) }
      else if (m?.t === 'bumped') {
        sock.current = null; setTimeout(() => s.close(), 100); sfx('deny')
        if (m.why === 'cooldown') setQ({ state: 'cooldown', until: Number(m.until) || Date.now() + (m.mins ?? 5) * 60000 })
        else if (m.why === 'full') setQ({ state: 'offline', why: 'full' })
        else setQ({ state: 'seat' })
      } else if (m?.t === 'err' && m.code === 'off') { sock.current = null; s.close(); setQ({ state: 'offline', why: 'off' }) }
    }, st => { if (st === 'live') live = true })
    sock.current = s
    s.send({ t: 'quick' })
    // (a server that never answers: COULDN'T CONNECT after 10 s, with RETRY, not LOOKING for ever)
    setTimeout(() => { if (!live && sock.current === s) { sock.current = null; s.close(); setQ({ state: 'offline' }) } }, 10000)
  }, [])
  useEffect(() => () => { const s = sock.current; sock.current = null; if (s) { try { s.send({ t: 'quick', cancel: true }) } catch { /* */ } s.close() } }, [])
  return { q, start, stop }
}

// the other player's online rating (online_ratings: anyone can read it, as Ranks does)
function useRatingOf(uid) {
  const [r, setR] = useState(null)
  useEffect(() => {
    setR(null)
    if (!uid || !supabase) return
    let on = true
    supabase.from('online_ratings').select('rating').eq('user_id', uid).maybeSingle().then(({ data }) => { if (on && data?.rating != null) setR(Number(data.rating)) }, () => {})
    return () => { on = false }
  }, [uid])
  return r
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

// the matchmaking as the hero shows it
const clock = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }
function heroOf(q, { oppRating, series, now }) {
  const stakes = { win: sixtyDelta({ won: true }), loss: sixtyDelta({ won: false }) }
  switch (q.state) {
    case 'looking': return { state: 'looking', looking: q.n ?? 1, waited: Math.floor((now - (q.t0 ?? now)) / 1000) }
    case 'found': case 'matched': return { state: 'found', opp: { ...q.opp, rating: oppRating, record: q.opp?.streak > 0 ? `W${q.opp.streak}` : null }, series, stakes, count: Math.max(0, Math.ceil(((q.ends ?? now) - now) / 1000)) }
    case 'cooldown': return { state: 'cooldown', cooldown: clock((q.until ?? now) - now) }
    case 'seat': return { state: 'seat' }
    case 'offline': return { state: 'offline', why: q.why }
    default: return { state: 'open' }
  }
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
  const [tick, setTick] = useState(0)
  // a game this device left before it was decided (a reload, the app killed): the server booked it as a forfeit
  useEffect(() => { takeEntered('sixty') }, [])

  const quick = useQuickMatch(me)
  const room = useRoomLink(match)
  const { line } = useSixtyCareer(me.uid)
  const games = useSixtyRecent(me.uid)
  const played = useHasPlayed()
  const week = useSixtyWeek()
  const live = useSixtyLiveNow(step === 'menu' && !LOOK_FX)

  // ── practice: a game against the CPU at once, both sides' cards dealt by the engine ──
  const startPractice = useCallback(() => {
    const code = `P${genCode()}`
    const deal = practiceCards({ code, vid: me.vid, name: me.name })
    const state = newMatch({ seed: code, cards: deal.cards })
    setResult(null); quick.stop()
    setMatch({ practice: true, code, seat: 0, vid: me.vid, secret: newSecret(), players: [{ ...me }, CPU], clean: deal.clean, cards: deal.cards, home: state.home, state })
    setStep('intro')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [me]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── online: the quick match found a game → the room, the build ──
  useEffect(() => {
    const f = quick.q.state === 'matched' ? quick.q.match : null
    if (!f) return
    const seat = Number.isInteger(f.seat) && f.seat >= 0 ? f.seat : Math.max(0, (f.players ?? []).findIndex(p => p.vid === me.vid))
    const players = [0, 1].map(i => ({ ...(f.players?.[i] ?? { name: 'Guest' }), ...(i === seat ? { self: true, cos: me.cos } : {}) }))
    setResult(null)
    setMatch({
      practice: false, code: f.code, seat, vid: me.vid, key: f.key ?? null,
      seeds: { bat: sixtySeed(f.code, me.vid, 'bat'), pit: sixtySeed(f.code, me.vid, 'pit') },
      players, buildEnds: Date.now() + T.BUILD,
    })
    quick.stop({ state: 'idle' })
    setStep('build')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [quick.q.state]) // eslint-disable-line react-hooks/exhaustive-deps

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
    const seeking = ['looking', 'found', 'matched'].includes(quick.q.state)
    if ((step === 'menu' && !seeking) || match?.practice) { releaseLive(); return }
    claimLive('sixty')
  }, [step, quick.q.state, match?.practice])
  useEffect(() => () => releaseLive(), [])

  // the hero's live numbers: the wait, the count to the build, the cooldown's time left (a second's tick only while
  // one of them is on screen)
  const ticking = ['looking', 'found', 'cooldown'].includes(quick.q.state)
  useEffect(() => { if (!ticking) return; const id = setInterval(() => setTick(t => t + 1), 1000); return () => clearInterval(id) }, [ticking])
  useEffect(() => { if (quick.q.state === 'cooldown' && Date.now() >= quick.q.until) quick.stop() }, [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const oppRating = useRatingOf(quick.q.state === 'found' ? quick.q.opp?.uid : null)
  const [series, setSeries] = useState(null)
  useEffect(() => {
    setSeries(null)
    if (quick.q.state !== 'found' || !quick.q.opp) return
    let on = true
    seriesWith({ uid: me.uid, name: me.name }, quick.q.opp).then(s0 => { if (on) setSeries(s0 ?? null) }, () => {})
    return () => { on = false }
  }, [quick.q.state, quick.q.opp?.uid, quick.q.opp?.name]) // eslint-disable-line react-hooks/exhaustive-deps
  const find = () => quick.start()
  const cancel = () => quick.stop()

  const toMenu = () => { setStep('menu'); setMatch(null); setResult(null); setLeaving(false); window.scrollTo({ top: 0, behavior: 'instant' }) }
  const leave = () => {
    if (match && !match.practice && (step === 'build' || step === 'intro' || step === 'game')) { setLeaving(true); return }
    toMenu()
  }
  const quit = () => { room.net?.send({ t: 'quit' }); clearEntered(match?.code); toMenu() }
  const rematch = () => { if (match?.practice) startPractice(); else { toMenu(); quick.start() } }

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
  } : heroOf(quick.q, { oppRating, series, now: Date.now() + tick * 0 })
  return (
    <>
      <SixtyMenu
        me={me} rating={rating} line={fresh ? null : line} hero={hero} primary={!fresh && played ? 'find' : 'practice'} played={!fresh && played}
        games={fresh ? [] : games} week={LOOK_FX ? FX_WEEK : week && !week.error ? week : null} weekLeft={weekLeft()} live={LOOK_FX ? FX_LIVE : live}
        onFind={find} onCancel={cancel} onPractice={startPractice} onRetry={() => { quick.stop(); setTimeout(find, 0) }}
        onRanks={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'leaderboard' }))} onBack={onExit}
      />
    </>
  )
}
