// The app's Home hero (owner 12-15, app only): a framed featured card that swipes sideways between three real things
// for today, each a full card under one slanted title banner: the position's figure (the default), the Players of the
// Day leader, and the day's missions. Page pips under the caption. No auto-advance: it only moves when the player
// swipes or taps a pip. A tap on a card opens its place (the Setup sheet, the board, the Daily tab).
// The position changes in the Setup sheet now (the PLAY row's left plate): one gesture on one surface, and the pips
// say what a swipe does.
import { useEffect, useRef, useState } from 'react'
import { useProgress, fetchPlayersOfDay, cachedPlayersOfDay, myToday, missionDef, POTD_COINS } from '../../lib/progress'
import { getUsername } from '../../lib/discord'
import { AvatarBadge, NameTag } from './NameTag'
import { IconCoin, IconCrown, IconCheck, IconCaret } from './icons'
import { sfx, haptic } from '../../lib/juice'
import './app-hero.css'

const CARDS = 3
const reduced = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// the day's board, read once when Home opens and again whenever its card comes round (no timer)
function usePotd(on) {
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(false)
  const live = useRef(true)
  const last = useRef(0)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  useEffect(() => {
    if (!on && last.current) return
    if (Date.now() - last.current < 60000) return   // (a minute between asks however often the card comes round)
    const first = !last.current
    last.current = Date.now()
    ;((first && cachedPlayersOfDay()) || fetchPlayersOfDay()).then(r => { if (!live.current) return; setFailed(!!r.error); if (!r.error) setRows(r.rows) })
  }, [on])
  return { rows, failed }
}

function PotdCard({ on, onOpen }) {
  const p = useProgress()
  const { rows, failed } = usePotd(on)
  const me = p.user?.id
  const lead = rows?.[0] ?? null
  const mine = rows ? rows.findIndex(r => r.id === me) : -1
  const t = myToday()
  const myName = getUsername(p.user) || 'Guest'
  return (
    <button className="apx-card apx-card--potd" onClick={onOpen} tabIndex={on ? 0 : -1} aria-label="Players of the Day: open the board">
      <span className="apx-art apx-art--potd">
        {lead ? (
          <>
            <span className="apx-lead">
              <span className="apx-lead-crown"><IconCrown size={40} /></span>
              <span className="apx-lead-face"><span className="apx-lead-in"><AvatarBadge cos={lead.cos} uid={lead.id} self={lead.id === me} name={lead.username} size={124} /></span></span>
              <span className="apx-lead-rank">1ST</span>
            </span>
            <ol className="apx-rest">
              {rows.slice(1, POTD_COINS.length).map((r, i) => (
                <li key={r.id} className={r.id === me ? 'is-me' : ''}>
                  <b>{i + 2}</b>
                  <span className="apx-rest-name">{r.username}</span>
                  <span className="apx-rest-xp">{(r.cos.today.xp ?? 0).toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <span className="apx-empty">
            <span className="apx-lead-crown"><IconCrown size={40} /></span>
            <b>{failed ? 'BOARD NOT IN YET' : rows ? 'NOBODY ON THE BOARD' : 'LOADING THE BOARD'}</b>
            <small>{failed ? 'It loads again next time this card comes up.' : 'The day’s top five XP earners are paid at midnight ET.'}</small>
          </span>
        )}
        {lead && mine < 0 && <span className="apx-note">{p.user ? `${myName}: ${t.xp.toLocaleString()} XP today` : 'Sign in to get on the board'}</span>}
      </span>
      <span className="apx-cap">
        {lead ? (
          <>
            <span className="apx-cap-txt">
              <b className="apx-cap-name"><NameTag name={lead.username} cos={lead.cos} uid={lead.id} self={lead.id === me} /></b>
              <small>{(lead.cos.today.xp ?? 0).toLocaleString()} XP, {lead.cos.today.g ?? 0} {lead.cos.today.g === 1 ? 'game' : 'games'}</small>
            </span>
            <span className="apx-cap-end apx-cap-end--prize"><span><IconCoin size={18} /><b>{POTD_COINS[0].toLocaleString()}</b></span><small>FOR 1ST</small></span>
          </>
        ) : (
          <>
            <span className="apx-cap-txt"><b>{myName}</b><small>{t.xp.toLocaleString()} XP today, {t.g} {t.g === 1 ? 'game' : 'games'}</small></span>
            <span className="apx-cap-end apx-cap-end--prize"><span><IconCoin size={18} /><b>{POTD_COINS[0].toLocaleString()}</b></span><small>FOR 1ST</small></span>
          </>
        )}
      </span>
    </button>
  )
}

function MissionsCard({ on, onOpen }) {
  const p = useProgress()
  const ms = (p.day?.missions ?? []).map(m => ({ ...m, def: missionDef(m.id) })).filter(m => m.def)
  const done = ms.filter(m => m.n >= m.def.goal).length
  const left = ms.filter(m => !m.claimed).reduce((s, m) => s + m.def.xp, 0)
  const ready = ms.filter(m => !m.claimed && m.n >= m.def.goal).length
  return (
    <button className="apx-card apx-card--daily" onClick={onOpen} tabIndex={on ? 0 : -1} aria-label={`Daily missions, ${done} of ${ms.length} done: open the Daily tab`}>
      <span className="apx-art apx-art--daily">
        <ol className="apx-ms">
          {ms.map((m, i) => {
            const n = Math.min(m.n, m.def.goal), full = n >= m.def.goal
            return (
              <li key={m.id} className={`apx-m is-t${i}${full ? ' is-done' : ''}`}>
                <span className="apx-m-tier">{['EASY', 'MEDIUM', 'HARD'][m.def.tier] ?? ''}</span>
                <span className="apx-m-text">{m.def.text}</span>
                <span className="apx-m-bar"><i style={{ width: `${(n / m.def.goal) * 100}%` }} /></span>
                <span className="apx-m-n">{full ? <IconCheck size={16} /> : `${n}/${m.def.goal}`}</span>
                <span className="apx-m-xp">+{m.def.xp} XP</span>
              </li>
            )
          })}
        </ol>
      </span>
      <span className="apx-cap">
        <span className="apx-cap-txt">
          <b>{done === ms.length && ms.length ? 'ALL DONE TODAY' : `${done} OF ${ms.length || 3} DONE`}</b>
          <small>{ready ? `${ready} ready to claim` : left ? `${left} XP still on the board` : 'New missions at midnight ET'}</small>
        </span>
        <span className="apx-cap-end apx-cap-end--go">{ready ? 'CLAIM' : 'OPEN'}<IconCaret dir="right" size={12} /></span>
      </span>
    </button>
  )
}

// figure: the stage's photo, figure and platform (AppHome's); caption: the build card's plate
// the build card before its player is in (and baseball's): the stage's figure, the pool and the online count
export const GhostBody = ({ figure, poolTitle, online, faces }) => (
  <>
    <span className="apx-art apx-art--build">{figure}</span>
    <span className="apx-cap">
      <span className="apx-cap-txt">
        <b>{poolTitle}</b>
        <small>{online ? <><i className="apx-dot" aria-hidden="true" />{online.toLocaleString('en-US')} online now</> : 'Tap to change'}</small>
      </span>
      <span className="apx-faces" aria-hidden="true">{faces}</span>
    </span>
  </>
)

// featured: card 1's own art and caption (AppHeroFeatured: the position's player of the day); else the ghost figure
export default function AppHero({ sport, title, figure, featured = null, faces, poolTitle, online, gold, onSetup, onPotd, onDaily }) {
  const [at, setAt] = useState(0)
  const [dx, setDx] = useState(0)
  const drag = useRef(null)
  const dragged = useRef(false)
  const frame = useRef(null)
  const go = i => {
    const to = Math.max(0, Math.min(CARDS - 1, i))
    if (to !== at) { sfx('swap'); haptic('light') }
    setAt(to)
  }
  const down = e => {
    if (e.button > 0) return
    const r = frame.current.getBoundingClientRect()
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, w: r.width, k: frame.current.offsetWidth / (r.width || 1), on: false }
    dragged.current = false
  }
  const move = e => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const mx = e.clientX - d.x, my = e.clientY - d.y
    if (!d.on) {
      if (Math.abs(mx) < 8 || Math.abs(mx) < Math.abs(my)) return
      d.on = true; dragged.current = true
      try { frame.current.setPointerCapture(d.id) } catch {}
    }
    // past either end it gives a little and stops
    const edge = (at === 0 && mx > 0) || (at === CARDS - 1 && mx < 0)
    setDx((edge ? mx / 3 : mx) * d.k)
  }
  const up = e => {
    const d = drag.current
    drag.current = null
    if (!d || !d.on) return
    const mx = e.clientX - d.x
    setDx(0)
    if (Math.abs(mx) > Math.min(60, d.w * 0.16)) go(at + (mx < 0 ? 1 : -1))
  }
  const cancel = () => { drag.current = null; setDx(0) }
  // a drag never counts as a tap on the card under it
  const eat = e => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false } }
  const BANNER = [title, 'PLAYERS OF THE DAY', 'DAILY MISSIONS']
  const tap = fn => () => { sfx('tap'); haptic('light'); fn?.() }
  return (
    <div className={`ag-stage apx${gold ? ' is-gold' : ''}`} ref={frame}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onClickCapture={eat}
      aria-roledescription="carousel" aria-label="Today">
      <div className={`apx-track${dx ? ' is-drag' : ''}${reduced() ? ' is-still' : ''}`} style={{ transform: `translateX(calc(${-at * 100}% + ${dx}px))` }}>
        <div className="apx-slot" aria-hidden={at !== 0}>
          <button className="apx-card apx-card--build" onClick={tap(onSetup)} tabIndex={at === 0 ? 0 : -1} aria-label={featured ? `${title}: pick a mode` : `${title}, ${poolTitle}. Change the sport, position or players`}>
            {featured ?? <GhostBody figure={figure} poolTitle={poolTitle} online={online} faces={faces} />}
          </button>
        </div>
        <div className="apx-slot" aria-hidden={at !== 1}><PotdCard on={at === 1} onOpen={tap(onPotd)} /></div>
        <div className="apx-slot" aria-hidden={at !== 2}><MissionsCard on={at === 2} onOpen={tap(onDaily)} /></div>
      </div>
      <span className="apx-title" aria-live="polite"><b key={at}>{BANNER[at]}</b></span>
      <div className="apx-pips" role="tablist" aria-label="Cards">
        {BANNER.map((b, i) => (
          <button key={i} role="tab" aria-selected={i === at} aria-label={b} className={`apx-pip${i === at ? ' is-on' : ''}`} onClick={() => go(i)}><i /></button>
        ))}
      </div>
    </div>
  )
}
