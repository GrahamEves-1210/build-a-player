import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useProgress, claimFreeCoins, msToReset, walletOpen, COINS } from '../../../lib/progress'
import { TIERS } from '../../../lib/pass'
import { sfx, haptic, claimFx } from '../../../lib/juice'
import { EASE_OUT } from '../../../lib/motion'
import { useTourneyShown } from '../TourneyEvent'
import { IconGift, IconCrown, IconTrophy, IconCaret } from '../icons'
import { SkewButton, MetalTitle, ChevronKey, EdgeBadge, ChamferCard, DrawerSheet, GlyphLock } from './kit'
import './home-stage.css'

// The app's Home (UI2, owner 12-17): a stage, not a page. The sport's arena behind, lit warm on one side and cool on the
// other; the mode's name as the hero title in metal between two slanted rules, what it is under it; the player's
// figure standing in the middle; big chevrons page through the modes (a swipe too); event tabs docked to the edges
// (the Builder Pass, the daily drop, the Players of the Day, the daily tournament); PLAY (the mode, exactly as its
// card opens it) beside MODE (the drawer of every mode, with Quick Build's position and players); the sports under them.
// AppHome works out the modes (its `catalog`) and the figure; this lays them out.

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
function TourneyTab({ onOpen }) {
  const on = useTourneyShown()
  if (!on || !onOpen) return null
  return <EdgeBadge side="right" title="TOURNAMENT" value="TODAY" icon={<IconTrophy size={24} />} label="The daily tournament" onClick={() => { sfx('tap'); onOpen() }} />
}

// ── Quick Build's setup, in the drawer under its card: the position and the players ──────────────────────────
function Setup({ setup }) {
  const { positions, position, onPick, pool, onPool, poolNames, long } = setup
  return (
    <div className="u2-setup">
      <div className={`u2-qchips${positions.length <= 2 ? ' u2-qchips--2' : ''}`} style={{ '--cols': positions.length > 6 ? Math.ceil(positions.length / 2) : positions.length }} role="radiogroup" aria-label="Position">
        {positions.map(o => (
          <button type="button" key={o.pos} role="radio" aria-checked={o.pos === position} disabled={o.locked}
            className={`u2-qchip u2-press${o.pos === position ? ' is-on' : ''}${o.locked ? ' is-locked' : ''}`}
            onClick={() => { sfx('tap'); haptic('light'); onPick(o.pos) }}>
            <b>{o.label}</b>{o.locked && <small>SOON</small>}
          </button>
        ))}
      </div>
      <div className="u2-qchips u2-qchips--2" role="radiogroup" aria-label="Players">
        {[['classic', poolNames.classic], ['all-time', poolNames.alltime]].map(([id, name]) => (
          <button type="button" key={id} role="radio" aria-checked={pool === id}
            className={`u2-qchip u2-press${pool === id ? ' is-on' : ''}${id === 'all-time' ? ' is-gold' : ''}${long ? ' is-long' : ''}`}
            onClick={() => { sfx('tap'); onPool(id) }}>
            <b>{name}</b>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function HomeStage({ sport, sports, onSport, catalog, modeId, onChoose, figure, setup, resume = null, onPotd, onTourney, legal = null, sportName, rootRef = null }) {
  const at = Math.max(0, catalog.findIndex(m => m.id === modeId))
  const mode = catalog[at] ?? catalog[0]
  const [drawer, setDrawer] = useState(false)
  const dir = useRef(1)
  const step = by => {
    if (catalog.length < 2) return
    dir.current = by; sfx('swap'); haptic('light')
    onChoose(catalog[(at + by + catalog.length) % catalog.length].id)
  }
  // a swipe across the stage pages the modes too
  const from = useRef(null)
  const down = e => { if (e.target.closest('button')) return; from.current = { x: e.clientX, y: e.clientY } }
  const up = e => {
    const f = from.current; from.current = null
    if (!f) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1)
  }
  const fresh = catalog.some(m => m.tag)
  const open = () => { sfx('tap'); haptic('light'); setDrawer(true) }
  const close = () => setDrawer(false)
  // the title: set to fit its length (COLLEGE BASKETBALL is long), never past the screen's width
  const len = Math.max(8, String(mode.title).length)
  const titleSize = `min(var(--u2-t-hero), ${(620 / len / 3.9).toFixed(2)}vw)`
  const drawerBody = useRef(null)

  return (
    <div className={`u2-home u2-home--${sport} ag-home ag-home--${sport}${resume ? ' has-resume' : ''}`} ref={rootRef}>
      <div className="u2-bg" aria-hidden="true" style={{ '--bg': `url('${BACKDROP[sport] ?? BACKDROP.nfl}')` }}>
        <i className="u2-bg-photo" /><i className="u2-bg-warm" /><i className="u2-bg-cool" /><i className="u2-bg-spot" /><i className="u2-bg-fade" />
      </div>

      <div className="u2-title">
        <i className="u2-rule u2-rule--top" aria-hidden="true" />
        <div className="u2-title-slot">
          <AnimatePresence initial={false} mode="popLayout" custom={dir.current}>
            <motion.div key={mode.id} className="u2-title-word" custom={dir.current}
              initial={{ opacity: 0, x: dir.current * 46 }} animate={{ opacity: 1, x: 0, transition: { duration: 0.26, ease: EASE_OUT } }}
              exit={{ opacity: 0, x: dir.current * -46, transition: { duration: 0.16, ease: 'easeIn' } }}>
              <MetalTitle style={{ fontSize: titleSize }}>{mode.title}</MetalTitle>
            </motion.div>
          </AnimatePresence>
        </div>
        <i className="u2-rule u2-rule--bot" aria-hidden="true" />
        {/* what it is: Quick Build's position and players (a tap opens the drawer to change them), else the sport */}
        <button type="button" className="u2-sub u2-press" onClick={open} aria-label={`${mode.sub}. Change the mode`}>
          <span>{mode.sub}</span><IconCaret dir="down" size={12} />
        </button>
      </div>

      <div className="u2-stage" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { from.current = null }}>
        <i className="u2-floor" aria-hidden="true" />
        <div className="u2-hero">{figure}</div>
        <ChevronKey dir="left" label="Last mode" onClick={() => step(-1)} className="u2-stage-prev" />
        <ChevronKey dir="right" label="Next mode" onClick={() => step(1)} className="u2-stage-next" />
        <div className="u2-edges u2-edges--left">
          <PassTab />
          {onPotd && <EdgeBadge side="left" title="TOP 5" value="TODAY" icon={<IconCrown size={24} />} label="Players of the Day" onClick={() => { sfx('tap'); onPotd() }} />}
        </div>
        <div className="u2-edges u2-edges--right">
          <DropTab />
          <TourneyTab onOpen={onTourney} />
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
        <SkewButton variant="secondary" className="u2-mode" haptics="light" tag={fresh ? 'NEW' : null} onClick={open} aria-label="Game modes">MODE</SkewButton>
      </div>

      <nav className="u2-pager" aria-label="Sport">
        {sports.map(s => {
          const locked = s.soon && !s.open && s.id !== sport
          return (
            <button type="button" key={s.id} className={`u2-pg u2-sport--${s.id}${s.id === sport ? ' is-on' : ''}${locked ? ' is-locked' : ''} u2-press`} aria-current={s.id === sport ? 'true' : undefined}
              aria-label={locked ? `${s.label}, coming soon` : s.label} aria-disabled={locked || undefined}
              onClick={() => { if (s.id === sport) return; if (locked) { sfx('deny'); haptic('light'); return } sfx('swap'); onSport(s.id) }}>
              <i className="u2-pg-dot" aria-hidden="true">{locked && <GlyphLock size={12} />}</i>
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
            {m.id === 'quick' && setup && <Setup setup={setup} />}
          </div>
        ))}
        {legal && <div className="u2-legal">{legal}</div>}
      </DrawerSheet>
    </div>
  )
}
