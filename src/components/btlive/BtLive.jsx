// DEV ONLY (BucketApp mounts it behind import.meta.env.DEV and lib/btLive.js, so it never ships): BLACKTOP LIVE,
// the real-time prototype of Blacktop. Practice against the CPU, on this device: nothing here touches the live
// server, an account, a record or today's Blacktop.
//   /bucket?btlive=1                      the practice menu
//   &mode=1v1|2v2|koth (King of the Hill)  &level=rookie|pro|allstar|legend  &pick=<player name>  &seed=abc
//   &go=1 (straight into a game). An old &size=1|2 still works; &size=3 (3v3, gone) opens 1v1
// Controls: the left stick (WASD) moves. With the ball any quick flick of it is a dribble move that way (NBA 2K's pro
// stick moves, read from the basket and the ball hand: lib/btlive/gesture.js; a WASD key tapped, or a hard change of
// direction on the keys, SHIFT the spin), SHOOT (SPACE: hold,
// let go on the meter), PASS (E). CONTROLS can put the moves back on a second stick (the right pad, the arrow keys):
// &stick=one|two. On defense: the right pad is STEAL (E), SHOOT is BLOCK (SPACE: a hand up, the only jump). Off the
// ball: SHOOT is REBOUND with the ball up, PASS is CALL FOR IT
// The game itself is lib/btlive (pure code); engine.js runs and draws it. On the dev server the running game is
// on window.__btlive (state, pause, run, auto, press, stick, flick, wait) for screenshots and tests.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { adsOffHere } from '../../lib/ads'
import { holdLiveGame } from '../../lib/routes'
import { useCourt } from '../app/BlacktopCourt'
import { dropDetachedArt } from '../../lib/appArt'
import { buildFromPlayer } from '../../lib/hoops'
import { getUsername } from '../../lib/discord'
import { sfx } from '../../lib/juice'
import { seeded } from '../../lib/rng'
import { calcBucketOVR } from '../../utils/bucketSimulation'
import { BUCKET_ATTR } from '../../data/nba-attrs'
import { GUARD_KEYS, BIG_KEYS, LEVELS, RULES, MODES, MODE_KEYS, modeKey } from '../../lib/btlive/index.js'
import { createEngine } from './engine'
import { openNet, netFromUrl, NET_Q } from './net'
import { BtBox } from './BtBox'
import { saveBtGame } from '../../lib/btHistory'
import './btlive.css'

export { BtBox }

// the practice builds: real players' ratings, a spread of games to try (a shooter, a slasher, a stopper, bigs)
// (more players, owner 11-26: a name the pool doesn't have is just left out)
export const PRESETS = [
  ...['Stephen Curry', 'Shai Gilgeous-Alexander', 'Luka Doncic', 'Anthony Edwards', 'Jayson Tatum', 'LeBron James', 'Kevin Durant',
    'Jalen Brunson', 'Tyrese Haliburton', 'Ja Morant', 'Donovan Mitchell', 'Devin Booker', 'Kyrie Irving', 'Cade Cunningham',
    'Tyrese Maxey', 'Jaylen Brown', 'Kawhi Leonard', 'Jalen Williams', 'LaMelo Ball', 'Trae Young', "De'Aaron Fox", 'Dyson Daniels'].map(n => ['guard', n]),
  ...['Nikola Jokic', 'Victor Wembanyama', 'Giannis Antetokounmpo', 'Joel Embiid', 'Anthony Davis', 'Karl-Anthony Towns', 'Bam Adebayo',
    'Domantas Sabonis', 'Evan Mobley', 'Chet Holmgren', 'Alperen Sengun', 'Jaren Jackson Jr.', 'Zion Williamson', 'Paolo Banchero', 'Rudy Gobert'].map(n => ['big', n]),
]
const LEVEL_KEYS = Object.keys(LEVELS)
const KEEP = 'bap_btlive_practice'
// where the dribble moves are: 'one' on the move stick (the default), 'two' on a second stick (CONTROLS)
const STICK = 'bap_btlive_stick'
const readStick = () => { try { return localStorage.getItem(STICK) === 'two' ? 'two' : 'one' } catch { return 'one' } }
const keysFor = pos => (pos === 'big' ? BIG_KEYS : GUARD_KEYS)
export const ovrOf = (p, pos) => calcBucketOVR(buildFromPlayer(p, keysFor(pos)), keysFor(pos), pos)
// his three best ratings, as the build screens name them
export const best3 = (p, pos) => keysFor(pos).map(k => [k, p.attrs?.[k] ?? 0]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${BUCKET_ATTR[k]?.shortLabel ?? k} ${v}`)

// the arrow keys (up, left, right, down)
const ARROWS = ['\u2191', '\u2190', '\u2192', '\u2193']
// ...and on the move stick the same four ways are W A D S, tapped twice
const WASD1 = ['W', 'A', 'D', 'S']
// a key as it looks on a keyboard; WASD as the keys sit (W over A S D)
const Key = ({ children, wide = false }) => <kbd className={`btlv-key${wide ? ' is-wide' : ''}`}>{children}</kbd>
const Wasd = () => <span className="btlv-wasd"><Key>W</Key><span><Key>A</Key><Key>S</Key><Key>D</Key></span></span>

export function Face({ p, size = 38 }) {
  const fc = p.faceCenter
  return <span className="btlv-face" style={{ width: size, height: size }}>{p.photo && <img src={p.photo} alt="" draggable={false} style={fc ? { objectPosition: `${fc[0]}% ${fc[1]}%` } : undefined} />}</span>
}

// a phone (a touch screen, or a narrow window): no ads anywhere on Blacktop Live, the menu or a game. On a computer the
// bottom rail stays, and every layout here keeps clear of it (--rail)
const phone = () => !!window.matchMedia?.('(pointer: coarse), (max-width: 899px)').matches

export default function BtLive({ pools, user }) {
  const q = useMemo(() => new URLSearchParams(window.location.search), [])
  // (a layout effect: it runs before the page's own ad call, so on a phone no unit is even asked for)
  useLayoutEffect(() => (phone() ? adsOffHere() : undefined), [])
  const name = getUsername(user) || 'Guest'
  const presets = useMemo(() => PRESETS.map(([pos, n]) => { const p = pools[pos]?.find(x => x.name === n); return p ? { pos, p, ovr: ovrOf(p, pos) } : null }).filter(Boolean), [pools])
  // every player the CPUs can be is a build he can pick too (a player saw a CPU he couldn't pick, 12-11): the
  // featured builds first, the rest of each pool under them, best overall first
  const everyone = useMemo(() => {
    const seen = new Set(presets.map(x => x.p.name))
    const rest = ['guard', 'big'].flatMap(pos => (pools[pos] ?? []).filter(p => { if (seen.has(p.name)) return false; seen.add(p.name); return true }).map(p => ({ pos, p, ovr: ovrOf(p, pos), more: true })))
    return [...presets, ...rest.sort((a, b) => b.ovr - a.ovr || a.p.name.localeCompare(b.p.name))]
  }, [presets, pools])
  const [open, setOpen] = useState({})            // which pools are shown whole (ALL GUARDS / ALL BIGS)
  const kept = useMemo(() => { try { return JSON.parse(localStorage.getItem(KEEP) || '{}') } catch { return {} } }, [])
  const [mode, setMode] = useState(() => modeKey(q.get('mode') || q.get('size') || kept.mode || kept.size))
  const size = MODES[mode].perTeam
  const [level, setLevel] = useState(() => { const v = q.get('level') || kept.level; return LEVEL_KEYS.includes(v) ? v : 'pro' })
  const [pick, setPick] = useState(() => { const v = q.get('pick') || kept.pick; return everyone.some(x => x.p.name === v) ? v : presets[0]?.p.name })
  const [game, setGame] = useState(null)          // { key, setup }: a game in progress
  const [view, setView] = useState(() => (q.get('view') === 'controls' ? 'controls' : 'menu'))   // the menu, or CONTROLS
  const [stick] = useState(() => (['one', 'two'].includes(q.get('stick')) ? q.get('stick') : readStick()))
  useEffect(() => { try { localStorage.setItem(KEEP, JSON.stringify({ mode, level, pick })) } catch {} }, [mode, level, pick])

  const start = (seed = null) => {
    const mine = everyone.find(x => x.p.name === pick) ?? presets[0]
    if (!mine) return
    const sd = seed || q.get('seed') || `p${Date.now().toString(36)}`
    const r = seeded(`btlive-${sd}`)
    // the other players: real builds near his overall, a guard and a big where there's room
    const used = new Set([mine.p.name])
    const near = pos => {
      const list = pools[pos].filter(p => !used.has(p.name) && p.photo && Math.abs(ovrOf(p, pos) - mine.ovr) <= 4)
      const from = list.length ? list : pools[pos].filter(p => !used.has(p.name))
      const p = from[Math.floor(r() * from.length)]
      used.add(p.name)
      return { pos, p }
    }
    const other = mine.pos === 'big' ? 'guard' : 'big'
    // King of the Hill: him and two CPUs at his position; 2v2: a CPU teammate at the other one, a guard and a big
    const sides = mode === 'koth' ? [[mine], [near(mine.pos)], [near(mine.pos)]]
      : mode === '2v2' ? [[mine, near(other)], [near('guard'), near('big')]] : [[mine], [near(mine.pos)]]
    const mk = (x, t, i) => ({ id: `t${t}p${i}`, name: x.p.short || x.p.name, pos: x.pos, build: buildFromPlayer(x.p, keysFor(x.pos)) })
    const all = sides.flat()
    setGame({
      key: sd + Math.random(),
      setup: {
        teams: sides.map((list, t) => list.map((x, i) => mk(x, t, i))),
        levels: all.map((_, i) => (i === 0 ? null : level)),
        me: 0, seed: sd, size: MODES[mode].perTeam, mode, level, stick,
        // (who, skin, num: the real player the build is from, his skin tone and number: how his man is drawn on the court)
        looks: all.map((x, i) => ({ label: i === 0 ? name : (x.p.short || x.p.name), photo: x.p.photo, faceCenter: x.p.faceCenter, who: x.p.name, skin: x.p.skin ?? null, num: x.p.number ?? null })),
        names: mode === 'koth' ? all.map((x, i) => (i === 0 ? name : (x.p.short || x.p.name))) : [name, `CPU ${LEVELS[level].label}`],
      },
    })
  }
  // a rematch: the same game with the same men (the same CPUs, the same builds), only the seed is new
  const rematch = () => setGame(g => { const sd = `r${Date.now().toString(36)}`; return { key: sd + Math.random(), setup: { ...g.setup, seed: sd } } })
  useEffect(() => { if (q.get('go') && presets.length) start() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // DEV: online against a local referee (wrangler dev): ?btserver=ws://localhost:8787&btroom=TEST01 (net.js)
  const netCfg = useMemo(() => netFromUrl(q), [q])
  if (netCfg && presets.length) {
    const mine = everyone.find(x => x.p.name === pick) ?? presets[0]
    return <Online cfg={netCfg} q={q} mine={mine} pools={pools} mode={mode} name={name} stick={stick} />
  }

  if (game) return <Game key={game.key} setup={game.setup} name={name} onMenu={() => setGame(null)} onRematch={rematch} />

  if (view === 'controls') return <Controls onBack={() => { sfx('back'); setView('menu') }} />

  const groups = [['GUARDS', 'guard'], ['BIGS', 'big']].map(([label, pos]) => {
    const all = everyone.filter(x => x.pos === pos), more = all.filter(x => x.more).length
    // a pool shown whole, or the featured builds plus the one he picked from the rest
    const list = open[pos] ? all : all.filter(x => !x.more || x.p.name === pick)
    return [label, list, pos, more]
  })
  return (
    <div className="btlv btlv-menu">
      <header className="btlv-menu-head">
        <a className="btlv-exit" href="/bucket?bthub=1">BACK</a>
        <h1>PRACTICE</h1>
        <span className="btlv-tag">BLACKTOP</span>
      </header>
      <div className="btlv-menu-body">
        <section>
          <h2>GAME</h2>
          <div className="btlv-seg">{MODE_KEYS.map(k => <button key={k} className={k === mode ? 'is-on' : ''} onClick={() => { setMode(k); sfx('tap') }}>{MODES[k].label}</button>)}</div>
        </section>
        <section>
          <h2>BUILD</h2>
          {groups.map(([label, list, pos, more]) => (
            <div key={label} className="btlv-builds">
              <h3>{label}</h3>
              {list.map(x => (
                <button key={x.p.name} className={`btlv-build${x.p.name === pick ? ' is-on' : ''}`} onClick={() => { setPick(x.p.name); sfx('tap') }}>
                  <Face p={x.p} />
                  <span className="btlv-build-name">{x.p.name}</span>
                  <span className="btlv-build-best">{best3(x.p, x.pos).join('  ')}</span>
                  <b className="btlv-build-ovr">{x.ovr}</b>
                </button>
              ))}
              {more > 0 && <button className="btlv-more" aria-expanded={!!open[pos]} onClick={() => { sfx('tap'); setOpen(o => ({ ...o, [pos]: !o[pos] })) }}>{open[pos] ? `FEATURED ${label} ONLY` : `ALL ${label} (${more} MORE)`}</button>}
            </div>
          ))}
        </section>
        <section>
          <h2>{mode === 'koth' ? 'CPUS' : 'CPU'}</h2>
          <div className="btlv-seg">{LEVEL_KEYS.map(l => <button key={l} className={l === level ? 'is-on' : ''} onClick={() => { setLevel(l); sfx('tap') }}>{LEVELS[l].label}</button>)}</div>
        </section>
        <section className="btlv-menu-ctl">
          <button className="btlv-row" onClick={() => { sfx('tap'); setView('controls') }}><span>CONTROLS</span><i aria-hidden="true" /></button>
        </section>
      </div>
      <footer className="btlv-menu-foot">
        <p className="btlv-rules">{mode === 'koth' ? `TWO PLAY, ONE SITS. SCORE AND STAY. FIRST TO ${RULES.goal}, WIN BY ${RULES.winBy}` : `FIRST TO ${RULES.goal}, WIN BY ${RULES.winBy}, ONES AND TWOS`}</p>
        <button className="btlv-play" onClick={() => { sfx('lock'); start() }}>PLAY</button>
      </footer>
    </div>
  )
}

// ── CONTROLS: one short panel, only what a player needs to start (the owner, 11-25: "WAYY simplify"). A phone sees
// the touch controls, a computer the keys; the game itself teaches the rest
function Controls({ onBack }) {
  const K = !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  const Row = ({ c, t }) => <div className="btlv-ctl-row"><span className="btlv-ctl-c">{c}</span><b className="btlv-ctl-t">{t}</b></div>
  const pill = t => <span className="btlv-ctl-pill">{t}</span>
  return (
    <div className="btlv btlv-menu btlv-ctl">
      <header className="btlv-menu-head">
        <button className="btlv-exit" onClick={onBack}>BACK</button>
        <h1>CONTROLS</h1>
        <span />
      </header>
      <div className="btlv-menu-body">
        <section>
          <h2>WITH THE BALL</h2>
          <Row c={K ? <Wasd /> : pill('LEFT STICK')} t="MOVE" />
          <Row c={K ? <span className="btlv-ctl-pill">TAP</span> : pill('FLICK IT')} t={K ? 'TAP A KEY: DRIBBLE MOVE THAT WAY' : 'DRIBBLE MOVE THAT WAY'} />
          <Row c={K ? <span className="btlv-ctl-pill">SHIFT</span> : pill('ROLL IT ROUND')} t="SPIN MOVE" />
          <Row c={K ? <Key wide>SPACE</Key> : pill('SHOOT')} t="SHOOT: HOLD, LET GO IN THE GREEN AT THE TOP (GOING UP OR COMING DOWN)" />
          <Row c={K ? <Key wide>TAP SPACE</Key> : pill('TAP SHOOT')} t="PUMP FAKE (AFTER DRIBBLING: PIVOT, THEN SHOOT OR PASS)" />
          <Row c={K ? <Key>E</Key> : pill('PASS')} t="PASS (2V2)" />
        </section>
        <section>
          <h2>IN THE POST (BIGS)</h2>
          <Row c={pill(K ? 'W AT THE RIM' : 'STICK AT THE RIM')} t="BACK HIM DOWN" />
          <Row c={pill(K ? 'TAP A SIDE' : 'FLICK A SIDE')} t="DROP STEP OR SPIN" />
          <Row c={K ? <Key wide>SPACE</Key> : pill('SHOOT')} t="HOOK (STICK AWAY: FADEAWAY)" />
        </section>
        <section>
          <h2>ON DEFENSE</h2>
          <Row c={K ? <Key>E</Key> : pill('STEAL')} t={K ? 'STEAL' : 'STEAL (THE PASS BUTTON)'} />
          <Row c={K ? <Key wide>SPACE</Key> : pill('BLOCK')} t={K ? 'BLOCK, OR JUMP FOR THE BOARD' : 'BLOCK, OR JUMP FOR THE BOARD (THE SHOOT BUTTON)'} />
        </section>
      </div>
    </div>
  )
}

// what the referee needs of a build: the grades
const gradesOf = b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.val]))

// DEV: a seat in a game on a local referee. The referee runs the game; this device moves its own player and times
// its own meter (engine.js, net.js). Two pages on the same room code play each other.
// Before the tip: how good each man's line is (his own measured here, net.js quality; the others' as their devices
// said, the room passes them on: nq). WEAK / GOOD / EXCELLENT, plain
export function NetBadges({ net, nq, names, me }) {
  const [own, setOwn] = useState(() => net?.quality?.() ?? 'GOOD')
  useEffect(() => { if (!net?.quality) return; const t = setInterval(() => setOwn(net.quality()), 1000); return () => clearInterval(t) }, [net])
  const rows = (names ?? []).map((n, i) => ({ n, q: i === me ? own : NET_Q[nq?.[i]] ?? null })).filter(r => r.n && r.q)
  if (!rows.length) rows.push({ n: 'CONNECTION', q: own })
  return <ul className="btlv-netlist">{rows.map((r, i) => <li key={i}><span>{r.n}</span><b data-q={r.q}>{r.q}</b></li>)}</ul>
}

function Online({ cfg, q, mine, pools, mode, name, stick }) {
  const [seat, setSeat] = useState(null)
  const [wait, setWait] = useState(null)
  const [again, setAgain] = useState(null)        // rematch asks so far: { have, need }
  const [line, setLine] = useState('connecting')
  const link = useRef(null)
  useEffect(() => {
    let vid = q.get('btvid')
    if (!vid) { try { vid = sessionStorage.getItem('bap_btlive_vid') || `v${Math.random().toString(36).slice(2, 10)}`; sessionStorage.setItem('bap_btlive_vid', vid) } catch { vid = `v${Math.random().toString(36).slice(2, 10)}` } }
    // the CPUs for the empty seats, if this device is the first one in: real builds near this one
    const r = seeded(`btlv-cpu-${cfg.room}`), used = new Set([mine.p.name])
    const near = pos => { const list = pools[pos].filter(p => !used.has(p.name) && p.photo && Math.abs(ovrOf(p, pos) - mine.ovr) <= 4); const p = (list.length ? list : pools[pos])[Math.floor(r() * (list.length || pools[pos].length))]; used.add(p.name); return { name: p.short || p.name, pos, build: gradesOf(buildFromPlayer(p, keysFor(pos))), look: { photo: p.photo, faceCenter: p.faceCenter, skin: p.skin ?? null, num: p.number ?? null } } }
    const cpus = ['guard', 'big', 'guard', 'guard', 'big', 'big'].map(near)
    // (humans, dev only: start before every seat has a person)
    const hello = { vid, name, pos: mine.pos, mode, size: MODES[mode].perTeam, humans: Number(q.get('humans')) || null, build: gradesOf(buildFromPlayer(mine.p, keysFor(mine.pos))), look: { photo: mine.p.photo, faceCenter: mine.p.faceCenter, skin: mine.p.skin ?? null, num: mine.p.number ?? null }, cpus }
    const L = { eng: null, queue: [], net: null, attach(eng) { L.eng = eng; for (const m of L.queue.splice(0)) eng.onNet(m) } }
    L.net = openNet({
      server: cfg.server, room: cfg.room, hello, lag: cfg.lag,
      onState: st => { setLine(st); if (st === 'open') L.eng?.resync() },
      onMsg: m => {
        if (m.t === 'pong') return L.net.pong(m)
        if (m.t === 'seat') { L.seated = true; setSeat(old => (old && old.seed === m.seed && old.i === m.i ? old : m)); setAgain(null); return }
        if (m.t === 'wait') return setWait(m)
        if (m.t === 'nq') { if (!L.seated) setWait(w => (w ? { ...w, nq: m.q, names: m.names ?? w.names, i: m.i } : w)); return }
        if (m.t === 'again') return setAgain(m)
        if (m.t === 'gone') return setLine(`gone: ${m.why || ''}`)
        if (L.eng) L.eng.onNet(m); else { L.queue.push(m); if (L.queue.length > 30) L.queue.shift() }
      },
    })
    link.current = L
    if (import.meta.env.DEV) window.__btnet = L.net
    return () => { L.net.close(); if (window.__btnet === L.net) delete window.__btnet }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const setup = useMemo(() => {
    if (!seat) return null
    const sm = modeKey(seat.mode ?? seat.size)
    const byTeam = [...Array(MODES[sm].teams).keys()].map(t => seat.seats.map((x, i) => ({ ...x, i })).filter(x => x.team === t))
    const teams = byTeam.map((list, t) => list.map((x, slot) => ({ id: `t${t}p${slot}`, name: x.name, pos: x.pos, build: x.build })))
    const mineTeam = seat.seats[seat.i].team
    const lead = t => byTeam[t].find(x => !x.cpu)?.name ?? byTeam[t][0]?.name ?? 'CPU'
    return {
      online: true, teams, levels: seat.seats.map(() => null), me: seat.i, seed: seat.seed, size: MODES[sm].perTeam, mode: sm, stick,
      looks: seat.seats.map(x => ({ label: x.name, photo: x.look?.photo ?? null, faceCenter: x.look?.faceCenter ?? null, who: x.look?.photo || x.name, skin: x.look?.skin ?? null, num: x.look?.num ?? null })),
      names: byTeam.map((_, t) => (t === mineTeam ? name : lead(t))),
    }
  }, [seat, name, stick])

  if (!setup) {
    return (
      <div className="btlv btlv-menu btlv-wait">
        <header className="btlv-menu-head"><a className="btlv-exit" href="/bucket?btlive=1">EXIT</a><h1>BLACKTOP LIVE</h1><span className="btlv-tag">{cfg.room}</span></header>
        <div className="btlv-wait-body">
          <p className="btlv-wait-big">{line === 'open' ? 'WAITING FOR PLAYERS' : line.toUpperCase()}</p>
          <p className="btlv-wait-n">{MODES[modeKey(wait?.mode ?? mode)].label}</p>
          {wait && <p className="btlv-wait-n">{wait.have} OF {wait.need} IN</p>}
          {line === 'open' && <NetBadges net={link.current?.net} nq={wait?.nq} names={wait?.names} me={wait?.i ?? -1} />}
          {line === 'open' && <button className="btlv-ghost" onClick={() => link.current?.net.send({ t: 'start' })}>START WITH CPUS</button>}
        </div>
      </div>
    )
  }
  return <Game key={setup.seed} setup={setup} name={name} link={link.current} again={again} onMenu={() => { window.location.href = '/bucket?btlive=1' }} onRematch={() => { link.current?.net.send({ t: 'again' }); setAgain(a => a ?? { have: 1, need: 0 }) }} />
}

// (exported: King of the Hill online plays in it too, KothOnline.jsx; onFinal hears the final as it comes)
export function Game({ setup, name, onMenu, onRematch, link = null, again = null, onFinal = null, runs = null }) {
  const court = useCourt()
  const refs = useRef({})
  const set = k => el => { refs.current[k] = el }
  const [final, setFinal] = useState(null)
  // while it's played: its own address and the corner video only, the rails would sit on the controls (lib/routes.js)
  useLayoutEffect(() => (final ? undefined : holdLiveGame()), [!!final])
  // ...and while the ball is live, no ads at all on any screen, the corner video too (a video playing beside the court
  // costs it frames and input latency: the owner, 12-15, "the least lag possible"). They come back with the final
  useLayoutEffect(() => (final ? undefined : adsOffHere()), [!!final])
  const [ask, setAsk] = useState(false)          // QUIT asks first
  // the box score during the game (BOX in the scorebug): practice stops while it's up; online the game goes on and
  // it keeps up with the referee's count
  const [box, setBox] = useState(null)           // null: shut; else { stats } (stats null: not sent yet, online)
  const engRef = useRef(null)
  const saved = useRef(false)      // the final goes on his RECENT GAMES once (lib/btHistory.js)
  const read = eng => ({ stats: eng?.box() ?? null, score: eng ? [...eng.state.score] : null })
  const caps = useMemo(() => !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches, [])
  useEffect(() => {
    const r = refs.current
    const eng = createEngine({
      setup, net: link?.net ?? null,
      els: { root: r.root, canvas: r.canvas, court: r.court, world: r.world, sides: r.sides, clock: r.clock, note: r.note, pad: r.pad, base: r.base, knob: r.knob, home: r.home, ds: r.ds, dk: r.dk,
        steal: r.stl, net: r.net, btn: { a: r.a, b: r.b }, lab: { a: r.la, b: r.lb, sa: r.sa },
        keys: { pass: r.kpass, passRow: r.kpassRow, shoot: r.kshoot, shootRow: r.kshootRow, shootSub: r.ksub, title: r.ktitle, box: r.kbox, stealRow: r.kstealRow, spinRow: r.kspinRow,
          arrows: ARROWS.map((_, i) => r[`ka${i}`]), subs: ARROWS.map((_, i) => r[`ks${i}`]), rows: ARROWS.map((_, i) => r[`kr${i}`]) } },
      on: { final: res => { if (!saved.current) { saved.current = true; saveBtGame(setup, res) } onFinal?.(res); setTimeout(() => { setAsk(false); setFinal(res) }, 900) } },
    })
    link?.attach(eng)
    engRef.current = eng
    if (import.meta.env.DEV) window.__btlive = eng
    // the page doesn't scroll or select under a thumb while a game is up
    document.documentElement.classList.add('btlv-playing')
    // (the menu's pictures that were waiting to scroll near: not watched any more, every frame of the game)
    dropDetachedArt()
    return () => { eng.destroy(); engRef.current = null; document.documentElement.classList.remove('btlv-playing'); if (import.meta.env.DEV && window.__btlive === eng) delete window.__btlive }
  }, [setup])
  const boxOpen = !!box && !final
  useEffect(() => {
    const eng = engRef.current
    if (!boxOpen || !eng) return undefined
    if (!setup.online) { eng.pause(true); return () => eng.pause(false) }
    const t = setInterval(() => setBox(read(eng)), 500)
    return () => clearInterval(t)
  }, [boxOpen, setup.online])
  const openBox = () => { sfx('tap'); setBox(read(engRef.current)) }
  // Esc: QUIT's question, and away again
  useEffect(() => {
    const k = e => { if (e.key === 'Escape' && !final) { if (box) setBox(null); else setAsk(v => !v) } }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [final, box])
  const koth = setup.mode === 'koth' || final?.mode === 'koth' || (final?.score?.length ?? 0) > 2
  // King of the Hill's final: each man and his points, the winner first
  const men = final && koth ? setup.looks.map((l, i) => ({ i, label: l.label, pts: final.score?.[i] ?? final.stats?.[i]?.pts ?? 0 })).sort((x, y) => (x.i === final.winner ? -1 : y.i === final.winner ? 1 : y.pts - x.pts)) : null
  const winner = final ? (koth ? setup.looks[final.winner]?.label : setup.names[final.winner]) : ''
  // the final's box: the winners first (King of the Hill: as the men are listed); during the game his own side first
  const finOrder = final ? (men ? men.map(x => x.i) : [final.winner, 1 - final.winner]) : null
  const myTeam = setup.teams.flatMap((list, t) => list.map(() => t))[setup.me] ?? 0
  const liveOrder = koth ? null : [myTeam, 1 - myTeam]
  return (
    <div className={`btlv btlv-game${caps ? ' has-keys' : ''}${setup.size > 1 && !koth ? ' is-team' : ''}`} ref={set('root')}>
      <div className="btlv-bug">
        <button className="btlv-quit" onClick={() => { sfx('tap'); setAsk(true) }} aria-label="Leave the game">QUIT</button>
        <div className="btlv-bug-sides" ref={set('sides')} />
        <div className="btlv-bug-clock"><small>SHOT CLOCK</small><b ref={set('clock')} /></div>
        <button className="btlv-quit btlv-boxbtn" onClick={openBox} aria-label="Box score">BOX</button>
        <p className="btlv-bug-note"><span ref={set('note')} /><span className="btlv-bug-goal">FIRST TO {RULES.goal}, WIN BY {RULES.winBy}</span></p>
      </div>
      <div className="btlv-stage">
        <div className="btlv-court" ref={set('court')}>
          <div className="btlv-world" ref={set('world')}><img src={court.src} alt="" draggable={false} /></div>
          {link && <p className="btlv-net" ref={set('net')} role="status" />}
          <canvas ref={set('canvas')} />
        </div>
      </div>
      <div className="btlv-pad" ref={set('pad')}>
        <i className="btlv-stick-home" ref={set('home')} />
        <i className="btlv-stick-base" ref={set('base')} data-l="MOVE" /><i className="btlv-stick-knob" ref={set('knob')} />
        {/* a keyboard: the keys in one column on the left of the court (the bottom ad rail is under it, never on it);
            only what does something right now shows, for the side of the ball he's on (engine.js hud) */}
        {caps && (
          <div className="btlv-keys-col">
            <div className="btlv-keys is-l" aria-label="Keys">
              <div className="btlv-keys-row"><Wasd /><span className="btlv-kt"><b>MOVE</b></span></div>
              <div className="btlv-keys-row is-shoot" ref={set('kshootRow')}><span className="btlv-kk"><Key wide>SPACE</Key></span><span className="btlv-kt"><b ref={set('kshoot')}>SHOOT</b><small ref={set('ksub')} /></span></div>
              {setup.size > 1 && !koth && <div className="btlv-keys-row is-pass" ref={set('kpassRow')}><span className="btlv-kk"><Key>E</Key></span><span className="btlv-kt"><b ref={set('kpass')}>PASS</b></span></div>}
            </div>
            <div className="btlv-keys is-r" aria-label="Dribble moves and steal" ref={set('kbox')}>
              <p className="btlv-keys-title" ref={set('ktitle')} />
              {(setup.stick === 'two' ? ARROWS : WASD1).map((a, i) => <div key={a} className="btlv-keys-row" ref={set(`kr${i}`)}><span className="btlv-kk"><Key>{a}</Key></span><span className="btlv-kt"><b ref={set(`ka${i}`)} /><small ref={set(`ks${i}`)} /></span></div>)}
              <div className="btlv-keys-row is-off" ref={set('kspinRow')}><span className="btlv-kk"><Key wide>SHIFT</Key></span><span className="btlv-kt"><b>SPIN</b></span></div>
              <div className="btlv-keys-row is-steal is-off" ref={set('kstealRow')}><span className="btlv-kk"><Key>E</Key></span><span className="btlv-kt"><b>STEAL</b><small>A SWIPE AT THE BALL</small></span></div>
            </div>
          </div>
        )}
        <div className="btlv-btns">
          {/* the right pad: on defense the STEAL button; with the ball nothing (the moves are on the move stick, SHOOT and
              PASS take the side), or on a second stick a plain stick flicked for a dribble move (engine.js) */}
          <div className="btlv-ds" ref={set('ds')}>
            <span className="btlv-ds-steal" ref={set('stl')} />
            <i className="btlv-ds-knob" ref={set('dk')} />
          </div>
          <button className="btlv-btn btlv-btn-a" ref={set('a')}><b ref={set('la')} /><small ref={set('sa')} /></button>
          <button className="btlv-btn btlv-btn-b is-blank" ref={set('b')}><span ref={set('lb')} /></button>
        </div>
      </div>
      {boxOpen && (
        <div className="btlv-confirm btlv-boxsheet" role="dialog" aria-label="Box score" onClick={e => { if (e.target === e.currentTarget) { sfx('back'); setBox(null) } }}>
          <div className="btlv-final-card btlv-box-card">
            <span className="btlv-tag">{setup.online ? 'IN PROGRESS' : 'PAUSED'}</span>
            {/* (King of the Hill: each man's points are the box's PTS) */}
            {box.score && !koth && <div className="btlv-final-score is-live"><b className="btlv-t0">{box.score[0]}</b><i>-</i><b className="btlv-t1">{box.score[1]}</b></div>}
            {box.stats ? <BtBox setup={setup} stats={box.stats} order={liveOrder} /> : <p className="btlv-box-none">BOX SCORE AT THE FINAL</p>}
            <div className="btlv-final-btns"><button className="btlv-play" onClick={() => { sfx('tap'); setBox(null) }}>{setup.online ? 'BACK TO THE GAME' : 'RESUME'}</button></div>
          </div>
        </div>
      )}
      {ask && !final && (
        <div className="btlv-confirm" role="dialog" aria-label="Leave the game" onClick={e => { if (e.target === e.currentTarget) setAsk(false) }}>
          <div className="btlv-confirm-card">
            <p className="btlv-confirm-q">LEAVE THE GAME?</p>
            {setup.online && <p className="btlv-confirm-sub">IT COUNTS AS A LOSS</p>}
            <div className="btlv-final-btns">
              <button className="btlv-play" onClick={() => { sfx('tap'); setAsk(false) }}>KEEP PLAYING</button>
              <button className="btlv-ghost btlv-leave" onClick={() => { sfx('back'); onMenu() }}>LEAVE</button>
            </div>
          </div>
        </div>
      )}
      {final && (
        <div className="btlv-final" role="dialog" aria-label="Final">
          <div className="btlv-final-card">
            <span className="btlv-tag">FINAL</span>
            {men ? (
              <div className="btlv-final-men">{men.map(x => <div key={x.i} className={x.i === final.winner ? 'is-win' : ''}><span>{x.label}</span><b>{x.pts}</b></div>)}</div>
            ) : (
              <div className="btlv-final-score"><b className="btlv-t0">{final.score[0]}</b><i>-</i><b className="btlv-t1">{final.score[1]}</b></div>
            )}
            <p className="btlv-final-who">{winner} WINS</p>
            {/* (online: the winner's win streak now, three or more in a row, live/src/streak.js) */}
            {runs?.[final.winner] >= 3 && <p className="btlv-final-run"><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.6 1.8c.4 3.1 2.4 4.6 4.1 6.6a8.2 8.2 0 0 1 2.1 5.5A6.9 6.9 0 0 1 12 21.2a6.9 6.9 0 0 1-6.8-7c0-2.4 1-4.3 2.6-6 .3 1.6 1 2.7 2.2 3.3-.2-3.6 1-6.9 2.6-9.7z"/></svg>{runs[final.winner]} STRAIGHT WINS</p>}
            <BtBox setup={setup} stats={final.stats} order={finOrder} />
            <div className="btlv-final-btns">
              <button className="btlv-play" disabled={!!again} onClick={() => { sfx('lock'); onRematch() }}>{again ? (again.need ? `WAITING, ${again.have} OF ${again.need}` : 'WAITING') : 'REMATCH'}</button>
              <button className="btlv-ghost" onClick={() => { sfx('back'); onMenu() }}>MENU</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
