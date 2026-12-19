import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useProgress, claimFreeCoins, msToReset, walletOpen, COINS } from '../../../lib/progress'
import { TIERS } from '../../../lib/pass'
import { sfx, haptic, claimFx } from '../../../lib/juice'
import { EASE_OUT, SPRING_LAYOUT } from '../../../lib/motion'
import { useTourneyShown } from '../TourneyEvent'
import { IconGift, IconCaret } from '../icons'
import { SkewButton, MetalTitle, EdgeBadge, ChamferCard, DrawerSheet, GlyphLock } from './kit'
import './home-stage.css'
import './formation.css'
import { APP_CLEAN } from '../../../lib/appClean'
import { SceneArt, PosterCard, artName, standInBg, useArt, BACKDROP as ART_BACKDROP } from './AppArt'

// The app's Home (UI2, owner 12-17; one way to do each thing, owner 12-18): a stage, not a page. The sport's arena
// behind, lit warm on one side and cool on the other; the mode's name as the hero title in metal; under it, for the
// modes built at a position, the position and the players as one key (it opens their picker); the player's figure
// standing in the middle; two event tabs docked to the edges (the Builder Pass, the daily drop); PLAY (the mode,
// exactly as its card opens it) beside MODE (the drawer: a plain list of every mode, the daily tournament with them);
// the sports under them. The mode changes only in the drawer, the position and players only in their picker.
// (Players of the Day is on Ranks' TODAY tab.) AppHome works out the modes (its `catalog`) and the figure; this lays
// them out.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const fmtLeft = ms => { const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000); return h ? `${h}H ${m}M` : `${Math.max(1, m)}M` }
const BACKDROP = { nfl: '/footballbackground-soft.webp', bucket: '/bucketbackground.webp', soccer: '/soccerbackground-nolights.webp', baseball: '/baseballbackground.webp' }

// ── the edge tabs ──────────────────────────────────────────────────────────────────────────────────────────────
function PassTab() {
  const bp = useProgress().bp
  if (!bp) return null
  return (
    <EdgeBadge side="left" title="BUILDER PASS" value={bp.tier >= TIERS ? 'MAX' : `TIER ${bp.tier}`} pip={bp.ready > 0 ? bp.ready : null} hot={bp.ready > 0}
      icon={<img src="/brand/goat/hex-bolt-blue.svg" alt="" width="26" height="26" draggable={false} />}
      label={`Builder Pass, tier ${bp.tier} of ${TIERS}${bp.ready ? `, ${bp.ready} to claim` : ''}`}
      onClick={() => { sfx('tap'); nav('pass') }} />
  )
}
function DropTab() {
  const p = useProgress()
  const [, tick] = useState(0)
  useEffect(() => {
    if (p.freeReady && p.signedIn) return undefined
    const id = setInterval(() => tick(t => t + 1), 60000)
    return () => clearInterval(id)
  }, [p.freeReady, p.signedIn])
  const ready = p.freeReady
  const n = p.pro ? COINS.freePro : COINS.free
  const tap = e => {
    if (!walletOpen()) { sfx('tap'); signIn(); return }
    if (!ready) { sfx('tap'); nav('shop'); return }
    const el = e.currentTarget.querySelector('.u2-edge-ico')
    const got = claimFreeCoins()
    if (got) { sfx('coins'); haptic('success'); claimFx(el, `+${got}`) }
  }
  return (
    <EdgeBadge side="right" title={ready ? `FREE ${n}` : 'DAILY DROP'} value={ready ? 'CLAIM' : fmtLeft(msToReset())} hot={ready && p.signedIn}
      icon={<IconGift size={24} />} pip={ready && p.signedIn ? '!' : null}
      label={ready ? `Daily drop: claim ${n} free coins` : `Daily drop claimed. Next one in ${fmtLeft(msToReset())}`} onClick={tap} />
  )
}

// ── the position and players picker (the key under the title opens it): the position, then the players ───────────
// (era: false for a mode that is built at a position but not from a pool of players, Salary Cap)
// football (owner 12-18): the positions where they line up, on a top-down field: the defense across the line of
// scrimmage at the top, the offense under it; the rest of the eleven drawn faint (O and X, as on a playbook page)
const SPOT = {
  db: { x: 50, y: 9 }, lb: { x: 50, y: 26 }, dl: { x: 50, y: 42, w: 34 },
  wr: { x: 11, y: 58 }, ol: { x: 50, y: 58, w: 34 }, te: { x: 77, y: 58 }, qb: { x: 50, y: 73 }, rb: { x: 50, y: 89 }, k: { x: 84, y: 89 },
}
const FAINT = [
  ['x', 11, 44], ['x', 92, 44], ['x', 74, 11], ['x', 28, 26], ['x', 72, 26],   // the corners, a safety, the outside backers
  ['o', 92, 58], ['o', 25, 64],                                                   // the other wideouts
]
function Formation({ positions, position, onPick }) {
  return (
    <div className="u2-fm" role="radiogroup" aria-label="Position">
      <div className="u2-fm-turf" aria-hidden="true">
        {[8, 24, 40, 66, 82].map(y => <i key={y} className="u2-fm-yd" style={{ top: `${y}%` }} />)}
        <i className="u2-fm-hash u2-fm-hash--l" /><i className="u2-fm-hash u2-fm-hash--r" />
        <i className="u2-fm-los" />
        {FAINT.map(([k, x, y]) => <i key={`${x}-${y}`} className={`u2-fm-mark u2-fm-mark--${k}`} style={{ left: `${x}%`, top: `${y}%` }} />)}
      </div>
      {positions.filter(o => SPOT[o.pos]).map(o => {
        const s = SPOT[o.pos], on = o.pos === position
        return (
          <button type="button" key={o.pos} role="radio" aria-checked={on} disabled={o.locked}
            aria-label={o.locked ? `${o.label}, coming soon` : o.label}
            className={`u2-fm-spot u2-press${on ? ' is-on' : ''}${o.locked ? ' is-locked' : ''}`}
            style={{ left: `${s.x}%`, top: `${s.y}%`, ...(s.w ? { width: `${s.w}%` } : null) }}
            onClick={() => { sfx('tap'); haptic('light'); onPick(o.pos) }}>
            <b>{o.label}</b>{o.locked && <small>SOON</small>}
          </button>
        )
      })}
    </div>
  )
}

function Setup({ setup, era = true }) {
  const { positions, position, onPick, pool, onPool, poolNames, long } = setup
  const field = positions.length > 2 && positions.every(o => SPOT[o.pos])   // football
  return (
    <div className={`u2-setup${field ? ' u2-setup--field' : ''}`}>
      {field ? <Formation positions={positions} position={position} onPick={onPick} /> : <div className={`u2-qchips${positions.length <= 2 ? ' u2-qchips--2' : ''}`} style={{ '--cols': positions.length > 6 ? Math.ceil(positions.length / 2) : positions.length }} role="radiogroup" aria-label="Position">
        {positions.map(o => (
          <button type="button" key={o.pos} role="radio" aria-checked={o.pos === position} disabled={o.locked}
            className={`u2-qchip u2-press${o.pos === position ? ' is-on' : ''}${o.locked ? ' is-locked' : ''}`}
            onClick={() => { sfx('tap'); haptic('light'); onPick(o.pos) }}>
            <b>{o.label}</b>{o.locked && <small>SOON</small>}
          </button>
        ))}
      </div>}
      {era && <div className="u2-qchips u2-qchips--2" role="radiogroup" aria-label="Players">
        {[['classic', poolNames.classic], ['all-time', poolNames.alltime]].map(([id, name]) => (
          <button type="button" key={id} role="radio" aria-checked={pool === id}
            className={`u2-qchip u2-press${pool === id ? ' is-on' : ''}${id === 'all-time' ? ' is-gold' : ''}${long ? ' is-long' : ''}`}
            onClick={() => { sfx('tap'); onPool(id) }}>
            <b>{name}</b>
          </button>
        ))}
      </div>}
    </div>
  )
}

// the modes built at a position: the key under the title shows for these (Quick Build with its players too)
// 'QUARTERBACK · CURRENT' -> 'Quarterback · Current' (the clean Home's position line)
const tcase = t => String(t ?? '').toLowerCase().replace(/(^|[\s·(/-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
const AT_POSITION = { quick: true, salary: false }

// ── the clean Home's motion (clean-motion.css) ──
// How this Home came on screen, for its entrance: 'boot' (the app's first: the launch screen covers it, nothing moves),
// 'sport' (a sport switch: the old game's Home went with html.ag-sport-leaving still on; the scene slides in from the
// new sport's side, --u3-dir), 'tab' (back from Ranks or Profile: the page slides in from the side its tab is on, as
// every other tab's screen does, --ag-in-x). Read once per mount; the module keeps the last sport between game roots.
let u3Shown = false, u3Sport = null
// the mode's name rolling to the next (one up and out, the next up from under it); hold: the drawer is going away
// over it, so the change waits until the stack is uncovered and is seen landing
const U3_TITLE = {
  from: { opacity: 0, y: 10 },
  in: hold => ({ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_OUT, delay: hold + 0.04 } }),
  out: hold => ({ opacity: 0, y: -6, transition: { duration: 0.12, ease: [0.4, 0, 1, 1], delay: hold } }),
}
// the position line under it: a new line fades up as the name lands (its hold read once, when it mounts)
function U3Line({ hold, children }) {
  const [d] = useState(hold)
  return <span className="u3-line" style={d ? { animationDelay: `${d + 0.04}s` } : undefined}>{children}</span>
}

export default function HomeStage({ sport, sports, onSport, catalog: modes, modeId, onChoose, figure, setup, resume = null, onTourney, legal = null, sportName, rootRef = null }) {
  // the daily tournament is a mode: its row sits under Trait Auction's while it's on (it opens the auction, where it's held)
  // (the clean look: owner 12-18, 'tournament is not a game mode': it's in the Trait Auction's lobby, not the list)
  const tourneyOn = useTourneyShown() && !!onTourney && !APP_CLEAN
  const catalog = !tourneyOn ? modes : modes.flatMap(m => (m.id !== 'auction' ? [m]
    : [m, { id: 'tourney', title: 'TOURNAMENT', sub: `${sportName} · DAILY`, run: onTourney, art: <img className="u2-goat" src="/brand/goat/goat-trophy-210.webp?v=3" alt="" loading="lazy" decoding="async" draggable={false} /> }]))
  const at = Math.max(0, catalog.findIndex(m => m.id === modeId))
  const mode = catalog[at] ?? catalog[0]
  const [drawer, setDrawer] = useState(false)
  const [picker, setPicker] = useState(false)   // the position and players picker
  const open = () => { sfx('tap'); haptic('light'); setDrawer(true) }
  const close = () => setDrawer(false)
  const atPos = setup && mode.id in AT_POSITION
  const openPicker = () => { sfx('tap'); haptic('light'); setPicker(true) }
  // the title: set to fit its length (COLLEGE BASKETBALL is long), never past the screen's width
  const len = Math.max(8, String(mode.title).length)
  const titleSize = `min(var(--u2-t-hero), ${(620 / len / 3.9).toFixed(2)}vw)`
  const drawerBody = useRef(null)
  // (the clean look's motion: see U3_TITLE above)
  const [u3In] = useState(() => {
    if (!APP_CLEAN) return null
    const via = !u3Shown ? 'boot' : document.documentElement.classList.contains('ag-sport-leaving') ? 'sport' : 'tab'
    const i = sports.findIndex(s => s.id === sport), j = sports.findIndex(s => s.id === u3Sport)
    return { via, dir: via === 'sport' && j >= 0 ? Math.sign(i - j) || 1 : 0 }
  })
  useEffect(() => { if (APP_CLEAN) { u3Shown = true; u3Sport = sport } }, [sport])
  const drawerWas = useRef(false)
  useEffect(() => { drawerWas.current = drawer || picker })
  const u3Hold = APP_CLEAN && drawerWas.current && !drawer && !picker ? 0.08 : 0
  // the clean look's art (AppArt.jsx, owner 12-19): the mode's own picture fills Home when it's there; Quick Build (and
  // any mode whose picture hasn't come yet) is the player's figure standing in the sport's stadium
  const modeArtName = APP_CLEAN && mode.id !== 'quick' ? artName(mode.id, sport) : null
  const modeArt = useArt(modeArtName) === 'ok'
  const OWN_SURFACE = { salary: true, blacktop: true }

  const drawers = (
    <>
      <DrawerSheet open={drawer} onClose={close} title="GAME MODES" accent={sportName} className={`u2-modes u2-sport--${sport}${APP_CLEAN ? ' u3-modes' : ''}`} bodyRef={drawerBody}>
        {catalog.map((m, i) => (
          <div key={m.id} className="u2-mode-slot">
            {APP_CLEAN
              ? <PosterCard title={m.title} line={m.line} tag={m.tag} on={m.id === mode.id} big={i < 2}
                  scene={<SceneArt name={artName(m.id, sport)} bg={standInBg(m.id, sport)} own={!!OWN_SURFACE[m.id]} subject={OWN_SURFACE[m.id] ? null : m.art} className={`u3-scene--${m.id}`} />}
                  onClick={() => { sfx('tap'); onChoose(m.id); close() }} />
              : <ChamferCard title={m.title} line={m.line} art={m.art} tag={m.tag} on={m.id === mode.id}
                  onClick={() => { sfx('tap'); onChoose(m.id); close() }} />}
          </div>
        ))}
        {legal && <div className="u2-legal">{legal}</div>}
      </DrawerSheet>
      {atPos && (
        <DrawerSheet open={picker} onClose={() => setPicker(false)} title={AT_POSITION[mode.id] ? 'POSITION & PLAYERS' : 'POSITION'} className={`u2-modes u2-pick u2-sport--${sport}`}>
          <Setup setup={{ ...setup, onPick: p => { setup.onPick(p); if (!AT_POSITION[mode.id]) setPicker(false) }, onPool: id => { setup.onPool(id); setPicker(false) } }} era={AT_POSITION[mode.id]} />
        </DrawerSheet>
      )}
    </>
  )

  // ── the clean Home (lib/appClean.js, owner 12-18: "crowded, no emphasis"): the sports as tabs along the top, the
  // figure, then one stack at the thumb: the mode (a tap opens every mode), the position and players (a tap opens their
  // picker), PLAY. The Builder Pass and the daily drop are off the stage (the SHOP tab carries their badge)
  if (APP_CLEAN) {
    const open3 = sports.filter(s => !(s.soon && !s.open) || s.id === sport)
    // the title: as big as its length lets it be (COLLEGE BASKETBALL is long), never past the screen's width
    const fit = `min(var(--u3h-title, 64px), calc((100vw - 32px) / ${(Math.max(6, String(mode.title).length) * 0.43).toFixed(2)}))`
    const line = atPos ? tcase(mode.sub) : (mode.line || mode.sub)
    return (
      <div className={`u2-home u3-home u3h u3-in--${u3In.via} u2-home--${sport} ag-home ag-home--${sport}${resume ? ' has-resume' : ''}${modeArt ? ' has-art' : ''}`} ref={rootRef} style={{ '--u3-dir': u3In.dir }}>
        <div className="u2-bg u3h-bg" aria-hidden="true">
          <SceneArt key={modeArt ? modeArtName : `home-${sport}`} name={modeArt ? modeArtName : artName('quick', sport)} bg={ART_BACKDROP[sport] ?? ART_BACKDROP.nfl} pos="50% 40%" className="u3h-scene" />
        </div>
        <nav className="u3-sports" aria-label="Sport">
          {open3.map(s => (
            <button type="button" key={s.id} className={`u3-sp u2-sport--${s.id}${s.id === sport ? ' is-on' : ''}`} aria-current={s.id === sport ? 'true' : undefined}
              onClick={() => { if (s.id === sport) return; sfx('swap'); haptic('light'); onSport(s.id) }}>
              {s.Icon ? <s.Icon size={16} /> : null}<b>{s.label}</b>
              {s.id === sport && <motion.i layoutId="u3-sp-bar" className="u3-sp-bar" transition={SPRING_LAYOUT} aria-hidden="true" />}
            </button>
          ))}
        </nav>
        <div className="u2-stage">
          {!modeArt && <><i className="u2-floor" aria-hidden="true" /><div className="u2-hero">{figure}</div></>}
        </div>
        {resume && (
          <button type="button" className="u3-resume u2-press" onClick={resume.onClick}>
            <small>CONTINUE</small><b>{resume.label}</b>{resume.sub && <span>{resume.sub}</span>}
            <IconCaret dir="right" size={14} />
          </button>
        )}
        <div className="u3-go">
          <div className="u3h-head">
            <AnimatePresence initial={false} mode="popLayout" custom={u3Hold}>
              <motion.h1 key={mode.id} className="u3h-title" style={{ fontSize: fit }} custom={u3Hold} variants={U3_TITLE} initial="from" animate="in" exit="out">{mode.title}</motion.h1>
            </AnimatePresence>
            {atPos ? (
              <button type="button" className="u3h-line u2-press" onClick={openPicker} aria-label={`${mode.sub}. Change the position${AT_POSITION[mode.id] ? ' and players' : ''}`}>
                <U3Line key={mode.sub} hold={u3Hold}>{line}</U3Line><span className="u3h-line-k">CHANGE<IconCaret dir="down" size={11} /></span>
              </button>
            ) : line ? <span className="u3h-line is-still"><U3Line key={line} hold={u3Hold}>{line}</U3Line></span> : null}
          </div>
          <div className="u3h-keys">
            <SkewButton variant="primary" className="u3-play" onClick={() => { sfx('tap'); mode.run?.() }} aria-label={`Play ${mode.title}`}>PLAY</SkewButton>
            <SkewButton variant="secondary" className="u3h-modes" haptics="light" onClick={open} aria-label="Game modes">MODES</SkewButton>
          </div>
        </div>
        {drawers}
      </div>
    )
  }

  return (
    <div className={`u2-home u2-home--${sport} ag-home ag-home--${sport}${resume ? ' has-resume' : ''}`} ref={rootRef}>
      <div className="u2-bg" aria-hidden="true" style={{ '--bg': `url('${BACKDROP[sport] ?? BACKDROP.nfl}')` }}>
        <i className="u2-bg-photo" /><i className="u2-bg-warm" /><i className="u2-bg-cool" /><i className="u2-bg-spot" /><i className="u2-bg-fade" />
      </div>

      <div className="u2-title">
        <i className="u2-rule u2-rule--top" aria-hidden="true" />
        <div className="u2-title-slot">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div key={mode.id} className="u2-title-word"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE_OUT } }}
              exit={{ opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } }}>
              <MetalTitle style={{ fontSize: titleSize }}>{mode.title}</MetalTitle>
            </motion.div>
          </AnimatePresence>
        </div>
        <i className="u2-rule u2-rule--bot" aria-hidden="true" />
        {/* the position and the players, as one key (it opens their picker): only for the modes built at a position */}
        {atPos ? (
          <button type="button" className="u2-sub u2-sub--key u2-press" onClick={openPicker} aria-label={`${mode.sub}. Change the position${AT_POSITION[mode.id] ? ' and players' : ''}`}>
            <span>{mode.sub}</span><IconCaret dir="down" size={12} />
          </button>
        ) : <span className="u2-sub-room" aria-hidden="true" />}
      </div>

      <div className="u2-stage">
        <i className="u2-floor" aria-hidden="true" />
        <div className="u2-hero">{figure}</div>
        <div className="u2-edges u2-edges--left">
          <PassTab />
        </div>
        <div className="u2-edges u2-edges--right">
          <DropTab />
        </div>
      </div>

      {resume && (
        <button type="button" className="u2-resume u2-press" onClick={resume.onClick}>
          <small>CONTINUE</small><b>{resume.label}</b>{resume.sub && <span>{resume.sub}</span>}
          <IconCaret dir="right" size={14} />
        </button>
      )}

      <div className="u2-go">
        <SkewButton variant="primary" className="u2-play" breathe onClick={() => { sfx('tap'); mode.run?.() }} aria-label={`Play ${mode.title}`}>PLAY</SkewButton>
        <SkewButton variant="secondary" className="u2-mode" haptics="light" onClick={open} aria-label="Game modes">MODE</SkewButton>
      </div>

      <nav className="u2-pager" aria-label="Sport">
        {sports.map(s => {
          const locked = s.soon && !s.open && s.id !== sport
          return (
            <button type="button" key={s.id} className={`u2-pg u2-sport--${s.id}${s.id === sport ? ' is-on' : ''}${locked ? ' is-locked' : ''} u2-press`} aria-current={s.id === sport ? 'true' : undefined}
              aria-label={locked ? `${s.label}, coming soon` : s.label} aria-disabled={locked || undefined}
              onClick={() => { if (s.id === sport) return; if (locked) { sfx('deny'); haptic('light'); return } sfx('swap'); onSport(s.id) }}>
              {/* (owner 12-18, "make it closer to web's": the website's sport tiles, its ball icon on each) */}
              <i className="u2-pg-dot" aria-hidden="true">{locked ? <GlyphLock size={14} /> : s.Icon ? <s.Icon size={17} /> : null}</i>
              <b>{s.label}</b>
            </button>
          )
        })}
      </nav>

      <DrawerSheet open={drawer} onClose={close} title="GAME MODES" accent={sportName} className={`u2-modes u2-sport--${sport}`} bodyRef={drawerBody}>
        {catalog.map(m => (
          <div key={m.id} className="u2-mode-slot">
            <ChamferCard title={m.title} line={m.line} art={m.art} tag={m.tag} on={m.id === mode.id}
              onClick={() => { sfx('tap'); onChoose(m.id); close() }} />
          </div>
        ))}
        {legal && <div className="u2-legal">{legal}</div>}
      </DrawerSheet>

      {atPos && (
        <DrawerSheet open={picker} onClose={() => setPicker(false)} title={AT_POSITION[mode.id] ? 'POSITION & PLAYERS' : 'POSITION'} className={`u2-modes u2-pick u2-sport--${sport}`}>
          <Setup setup={{ ...setup, onPick: p => { setup.onPick(p); if (!AT_POSITION[mode.id]) setPicker(false) }, onPool: id => { setup.onPool(id); setPicker(false) } }} era={AT_POSITION[mode.id]} />
        </DrawerSheet>
      )}
    </div>
  )
}
