import { Fragment, lazy, memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { APP_BADGE_URL as APP_STORE_URL } from '../../lib/storeLinks'
import { POS_OPTIONS, hsUrl, StackedSilhouette, SPLASH_ATTRS } from '../SplashScreen'
import { teamHint } from '../../lib/teamHint'
import { getUsername } from '../../lib/discord'
import { useProgress, fetchPlayersOfDay, cachedPlayersOfDay, myToday, msToReset, POTD_COINS, dayKey } from '../../lib/progress'
import { IconProfile, IconClose, IconGear, IconBaseball, IconPlay, IconCoin, IconTrophy, IconRing, IconMedal, IconLock, IconCaret, IconFlame } from './icons'
import { sfx, haptic } from '../../lib/juice'
import SoundToggle from './SoundToggle'
import Tutorial, { startTutorial } from './Tutorial'
import useHowtoFlash from './useHowtoFlash'
import { IS_APP } from '../../lib/platform'
import { goSport, prefetchSports, rootGen } from '../../lib/sportSwitch'
import Disclaimer from '../Disclaimer'
import { rampAdd } from '../../lib/ads'
import { NameTag, AvatarBadge } from './NameTag'
import { ProCard } from './Promos'
import PassStrip from './PassStrip'
import { usePresence, fmtCount, crowd, presenceFast } from '../../lib/presence'
import { CoinPill } from './AppShop'
import { tierFor } from '../../lib/progress'
import { TierBadge } from './RatingChange'
import EmptyState from './EmptyState'
import { skDelay } from './Skeleton'
import { RollingNumber } from './MotionText'
import { LB_SOON } from '../../lib/lbLive'
import { OL_SOON } from '../../lib/olLive'
import { K_SOON } from '../../lib/kLive'
import { SOCCER_LIVE, SOCCER_SOON } from '../../lib/soccerLive'
import { SOCCER_POOL } from '../../lib/soccerUi'
import { BASEBALL_LIVE, BASEBALL_SOON, BASEBALL_TEASE } from '../../lib/baseballLive'
import { BASEBALL_POS } from '../../lib/baseballUi'
import { CFB_CARD_SCHOOLS } from '../../lib/cfbLive'
import { CBB_CARD_LOGOS } from '../../lib/cbbLive'
import FranchiseCard, { NbaFranchiseCard } from '../franchise2/FranchiseCard'   // (the card only: the mode itself loads when it's opened)
import Wordmark from '../Wordmark'
import GoatLockup from '../GoatLockup'
import { NEW_WORDMARK } from '../../lib/wordmark'
import './play-word.css'
import './pool-dim.css'
import './calm-cards.css'
// PLAY in the Build-A-Player lettering, cut from the wordmark, in black on a silver key like the letters' own face
// (owner 12-16; scripts/brand/play-word.mjs, play-word.css). Where the new
// wordmark shows (NEW_WORDMARK: the website); the app keeps its typed PLAY, as it keeps its own wordmark
// More Ways to Play as calmer cards (owner 12-16, a try): each card its art, its name and its one line; the extras inside
// them (Career's RINGS / MVPS / HOF banners, the Auction card's tournament panel, the 2M Drill's scoreboard bug) are
// left to the modes' own screens. app/calm-cards.css; false puts them back
const CALM_CARDS = false   // (tried 12-16; owner: "revert this card simplification")
if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm-cards', CALM_CARDS)
const PlayWord = () => NEW_WORDMARK
  ? <b className="play-word"><img src="/brand/wordmark/play-black-120.webp" srcSet="/brand/wordmark/play-black-120.webp 120w, /brand/wordmark/play-black-240.webp 240w, /brand/wordmark/play-black-360.webp 360w, /brand/wordmark/play-black.webp 453w" sizes="120px" width="453" height="145" alt="PLAY" draggable={false} /></b>
  : <b>PLAY</b>
import AppHero from './AppHero'
import { BonusBall, DropButton, PassRing, PotdButton, HomeSheet, markSeen, PassPanel, DailyPanel } from './ovh-home-delight'
import './ovh-home.css'
import './potd.css'   // Players of the Day's race bars, the viewer's line under the cut, the payout clock
import './home-modes.css'   // MORE WAYS TO PLAY's grid and the Trait Auction's card (the tournament inside it)
import './app-home-v2.css'   // the app's Home v2: the slim top, MODE + PLAY, the mode picker (html.is-app only)
import './app-brand.css'    // the Setup sheet's sport tiles and soccer's blue (the app only: html.is-app)
import './sport-lock.css'   // chains and a padlock over a sport's button that isn't open yet
// the daily Trait Auction tournament: a panel inside the Trait Auction's card (football, basketball and soccer Home)
import TourneyEvent, { TourneyTag, useTourneyShown } from './TourneyEvent'
// MORE WAYS TO PLAY on a phone as one row with a drop-down of every mode (WaysDrop.jsx)
import WaysDrop, { saveWayPick } from './WaysDrop'
import { FRANCHISE_ART, NBA_FRANCHISE_ART, franchiseCard, nbaFranchiseCard } from '../../lib/franchiseLive'

// Home screen — a game main menu. The app and the website (APP_LOOK) both use
// it in place of the old splash; same callbacks, so nothing else changes.
// Modes only show when their callback is passed (1v1 lives inside Blacktop).
// `footer` is the website's features + links, under the menu.
// Built like a game's main menu: the sports, the stage, its positions, the pool and PLAY
// are one block (each remembers the last pick, so a return visit is one press). Under
// it each mode is a card with the game's own built players on it (Salary Cap: its board).
// No entrance animations: the player photos and the type carry the page.
// Styling: src/app-game.css.

const NFL_FIGURE = {
  qb: { src: '/qb3d/base.webp', scale: 1 },
  rb: { src: '/rb-silhouette.webp', scale: 1 },
  wr: { src: '/wr-silhouette.png', scale: 1.18 },
  te: { src: '/fig3d/te/base.webp', scale: 1.18 },
  db: { src: '/db-silhouette.png', scale: 1.05 },
  dl: { src: '/dl-silhouette.webp', scale: 1 },
  lb: { src: '/lb-silhouette.webp', scale: 1 },
  ol: { src: '/ol-silhouette.webp', scale: 1 },
  k: { src: '/k-silhouette.webp', scale: 1 },
}
const reducedMotion = () => document.documentElement.classList.contains('bap-reduce-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// football's side of the ball (Home's OFFENSE / DEFENSE switch)
const SIDE_OF = { qb: 'off', rb: 'off', wr: 'off', te: 'off', ol: 'off', dl: 'def', db: 'def', lb: 'def', k: 'def' }
// the kicker while he's coming soon (K_SOON in lib/kLive.js): a locked tab at the end of the defense's bar. Live, he's a real tab there
const KICKER_SOON = { pos: 'k', label: 'K', soon: true, locked: true }
const PLURAL = { bat: 'Hitters', pit: 'Pitchers', qb: 'QBs', rb: 'RBs', wr: 'WRs', te: 'TEs', db: 'DBs', dl: 'DLs', lb: 'LBs', ol: 'Linemen', k: 'Kickers', guard: 'Guards', big: 'Bigs', st: 'Strikers' }
const NFL_NAMES = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', db: 'Defensive Back', dl: 'Defensive Line', lb: 'Linebacker', ol: 'Offensive Line', k: 'Kicker' }
// the player a Quick Build makes, with his article ("Build an offensive lineman": it read "Build a OL", "Build a K")
const NFL_PLAYER = { qb: 'a quarterback', rb: 'a running back', wr: 'a wide receiver', te: 'a tight end', db: 'a defensive back', dl: 'a defensive lineman', lb: 'a linebacker', ol: 'an offensive lineman', k: 'a kicker' }
// Who's on the Current and All-Time buttons, for the position picked (football's current
// faces are POS_OPTIONS.players). Every one of them is in that pool.
// (team: the jersey he's drawn in where the index has him on another team, lib/teamHint.js; owner 12-01: Brady a Patriot)
const face = (id, color, team = null) => ({ id, color, team })
const GREATS = {
  qb: [face('167', '#002244', 'NE'), face('294', '#003b7b'), face('289', '#9f8958')],                  // Brady, P. Manning, Brees
  rb: [face('2553', '#0080c6'), face('184', '#4f2683'), face('10456', '#69be28')],               // Tomlinson, A. Peterson, Lynch
  wr: [face('espn_1433', '#4f2683'), face('espn_1056', '#aa0000'), face('223', '#97233f')],      // Moss, Owens, Fitzgerald
  te: [face('espn_13229', '#002244'), face('espn_1231', '#e31837'), face('espn_5362', '#0080c6')], // Gronkowski, Gonzalez, Gates
  db: [face('espn_3552', '#241773'), face('espn_4474', '#a5acaf'), face('espn_10458', '#125740')], // Reed, Polamalu, Revis
  dl: [face('espn_16716', '#003594'), face('espn_13979', '#002244'), face('espn_3530', '#0085ca')], // Donald, Watt, Peppers
  lb: [face('espn_964', '#241773'), face('espn_4433', '#ffb612'), face('espn_14938', '#0085ca')], // Ray Lewis, James Harrison (in the DL all-time pool as an edge), Kuechly
  ol: [face('espn_10448', '#311d00'), face('espn_13241', '#aa0000'), face('espn_16709', '#003594')],  // Joe Thomas, Trent Williams, Zack Martin
  k: [face('espn_9704', '#002244'), face('espn_1097', '#002c5f'), face('espn_10636', '#203731')],   // Gostkowski (not Tucker: the owner, 2026-11-12), Vinatieri (his ESPN photo is in Colts blue), Crosby
  guard: [face('nba/893', '#ce1141'), face('nba/977', '#552583'), face('nba/947', '#006bb6')],  // Jordan, Kobe, Iverson (not Magic: too many Lakers, owner 12-02)
  big: [face('nba/406', '#552583'), face('nba/1495', '#8a8d8f'), face('nba/76003', '#00471b')],  // Shaq, Duncan, Kareem
}
const BUCKET_NOW = {
  guard: [face('nba/4278073', '#007ac1'), face('nba/4594268', '#0c2340'), face('nba/3975', '#1d428a')],  // Gilgeous-Alexander, Edwards, Curry (not Doncic: too many Lakers, owner 12-02)
  big: [face('nba/3112335', '#0e2240'), face('nba/5104157', '#8a8d8f'), face('nba/3032977', '#00471b')],    // Jokic, Wembanyama, Giannis
}

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
// the figure's bands fall one by one once a page load, then just arrive (not after a sport switch: SportPick)
let figureShown = false
// the website on a desktop-width screen: the home ad is a pair of boxes
const HOME_AD_PAIR = !IS_APP && typeof matchMedia === 'function' && matchMedia('(min-width: 769px)').matches
const openMenu = () => window.dispatchEvent(new CustomEvent('bap:menu'))
// The app on a phone: Home is one screen, a game's hub (app overhaul, owner 12-02): the stage, PLAY and a rail of
// modes; the rest in sheets. The website (every width) and wider screens keep the long page.
const PHONE_Q = '(max-width: 768px)'
function useCompact() {
  const [on, setOn] = useState(() => IS_APP && typeof matchMedia === 'function' && matchMedia(PHONE_Q).matches)
  useEffect(() => {
    if (!IS_APP || typeof matchMedia !== 'function') return
    const m = matchMedia(PHONE_Q), f = () => setOn(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])
  return on
}

// MORE WAYS TO PLAY on the website's phones (owner 12-17, a try): one row, the mode the player last chose with PLAY
// beside it, a tap on it dropping the list of every mode (WaysDrop.jsx). Computers keep the cards; the app keeps its
// own Home. false: the cards on phones too
const WAYS_DROPDOWN = true
const WAYS_Q = '(max-width: 767px)'
function useWaysDrop() {
  const ok = WAYS_DROPDOWN && !IS_APP && typeof matchMedia === 'function'
  const [on, setOn] = useState(() => ok && matchMedia(WAYS_Q).matches)
  useEffect(() => {
    if (!ok) return undefined
    const m = matchMedia(WAYS_Q), f = () => setOn(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [ok])
  return on
}
// the Trait Auction's line in the list: the day's tournament when there is one (TourneyTag: LIVE 12 LEFT, the clock
// to the start, NEXT), otherwise who's in it now
function AuctionLine({ live, line }) {
  const tn = useTourneyShown()
  return tn ? <TourneyTag /> : <LiveLine n={live} line={line} dot={false} />
}
// the 2M Drill's line: today's result once it's played on this device (lib/finalDrive/store.js)
const drillLine = () => {
  try {
    const d = JSON.parse(localStorage.getItem('bap_fd_v1'))?.daily
    if (d?.key === dayKey() && d.score != null) return `Today: ${d.score}, ${d.result === 'W' ? 'won' : d.result === 'T' ? 'tied' : 'lost'}${d.final?.length ? ` ${d.final.join('–')}` : ''}`
  } catch {}
  return "Today's drive"
}

export const HoopU = () => (
  <svg className="hoop-u-svg" viewBox="0 0 68 90" fill="none" aria-hidden="true">
    <circle cx="34" cy="14" r="14.4" fill="#f97316"/>
    <path d="M8 24 L18 88 L50 88 L60 24" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
    <line x1="17" y1="25" x2="38" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="27" y1="25" x2="48" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="41" y1="25" x2="20" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="51" y1="25" x2="30" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="5" y1="26" x2="63" y2="26" stroke="white" strokeWidth="5" strokeLinecap="round"/>
  </svg>
)

// Player card: avatar (spotlight colours) with level, name, title and XP bar
export function PlayerChip({ user, onClick }) {
  const p = useProgress()
  const name = getUsername(user)
  return (
    <button className="ag-player-chip" onClick={onClick}>
      {name ? <AvatarBadge self name={name} size={46} level={p.lvl.level} /> : (
        <span className="ag-avatar"><IconProfile size={22} /></span>
      )}
      <span className="ag-player-txt">
        <span className="ag-player-row">
          <span className="ag-player-name">{name ? <NameTag self name={name} /> : 'Guest'}</span>
          {name && <span className="ag-player-title">{p.lvl.title}</span>}
          {name && (p.stats?.online?.played ?? 0) > 0 && <TierBadge rating={p.stats.online.rating} className="ag-player-tier" />}
        </span>
        {name && <span className="ag-xpbar"><span style={{ width: `${Math.max(3, p.lvl.pct * 100)}%` }} /></span>}
        <span className="ag-player-sub">{name ? `${p.lvl.into.toLocaleString()}/${p.lvl.need.toLocaleString()} XP` : 'Sign in to save'}   {/* (no level title: owner 11-25) */}</span>
      </span>
    </button>
  )
}

// players online right now, website and app (lib/presence.js); nothing until a real count is in
// the full number, every 5 s while Home is up (owner 12-15), beside a small two-player mark (not a green dot)
const fmtFull = n => Math.round(n).toLocaleString('en-US')
function OnlineNow() {
  useEffect(() => { presenceFast(true); return () => presenceFast(false) }, [])
  const real = crowd(usePresence()?.total ?? 0)
  if (!real) return null
  const n = real + 100   // the splash count reads +100 (owner's call: the live count runs low)
  return (
    <span className="ag-live-count" aria-label={`${n} players online`}>
      <svg className="ag-live-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7.5" r="3.6" /><path d="M2 20c0-4 3.1-6.6 7-6.6s7 2.6 7 6.6z" /><circle cx="17" cy="8.5" r="2.9" opacity=".7" /><path d="M15.6 13.6c.5-.1 1-.2 1.5-.2 3 0 5 2.1 5 5.6h-4.7c0-2.2-.7-4-1.8-5.4z" opacity=".7" /></svg>
      <RollingNumber value={n} format={fmtFull} /> online
    </span>
  )
}

// the same count for the app's hero card (it sits in the card's caption there)
function useOnline() {
  useEffect(() => { if (!IS_APP) return; presenceFast(true); return () => presenceFast(false) }, [])
  const real = crowd(usePresence()?.total ?? 0)
  return real ? real + 100 : 0
}

function Hud({ user }) {
  return (
    <div className="ag-hud">
      <PlayerChip user={user} onClick={() => nav('profile')} />
      <CoinPill className="ag-hud-coins" />
      <SoundToggle className="ag-hud-sound" />   {/* (the app too since 11-25: mute on the phone's Home) */}
      <button className="ag-icon-btn" onClick={openMenu} aria-label="Settings and more"><IconGear size={22} /></button>
    </div>
  )
}

// Switching sport: each sport is its own page (/, /bucket, /soccer), so the tap marks the new ball at once,
// the stage clears, and the other game opens on its own Home; a build in progress here waits for PLAY.
// (`--sport-to` and data-sport-to: the classic Home's switch slides to them while it goes)
export function switchSport(to) {
  try { sessionStorage.setItem('bap_go_home', '1') } catch {}   // (the new Home, not a build there: App.jsx _goHome; read when it mounts)
  document.documentElement.classList.add('ag-sport-leaving')
  document.documentElement.style.setProperty('--sport-to', String(Math.max(0, SPORTS.findIndex(s => s.id === to))))
  document.documentElement.dataset.sportTo = to
  // no reload: the other game's root swaps in under the wipe (lib/sportSwitch.js; the dev server's ?soccer=1 and
  // ?baseball=1 ride along as sticky switches, lib/routes.js)
  goSport(to)
}
// The sport bar's balls (owner 11-25): balls.jsx (the sport switch's wipe draws them too)
import { BallFootball, BallBasketball, BallSoccer } from './balls'
// the sports, in order (soccer only once it's switched on)
export const SPORTS = [
  { id: 'nfl', label: 'FOOTBALL', Icon: BallFootball },
  { id: 'bucket', label: 'BASKETBALL', Icon: BallBasketball },
  // (soccer while it's coming soon: there, locked, SOON under it; live, a NEW tag over it)
  ...(SOCCER_LIVE || SOCCER_SOON ? [{ id: 'soccer', label: 'SOCCER', Icon: BallSoccer, soon: !SOCCER_LIVE, tag: null }] : []),
  // (open: the locked look can still be opened, the dev server's baseball: lib/baseballLive.js BASEBALL_TEASE)
  ...(BASEBALL_LIVE || BASEBALL_SOON ? [{ id: 'baseball', label: 'BASEBALL', Icon: IconBaseball, soon: BASEBALL_TEASE, open: BASEBALL_LIVE }] : []),
]

// One chain and a padlock on a sport's button that isn't open yet (owner 12-16: one chain, not a cross; not low and
// straight: it hangs). The chain drapes from the button's two top corners and sags to a padlock at the middle, under
// the sport's name; the date is written outside the button (over it on a computer, under it on a phone:
// sport-lock.css). Drawn link by link along the curve for the button's own size, no picture file
const LINK = 10.5   // one link's step along the chain, px
function SportLock() {
  const ref = useRef(null)
  const [box, setBox] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => { const w = el.offsetWidth, h = el.offsetHeight; if (w && h) setBox(b => (b && b.w === w && b.h === h ? b : { w, h })) }
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  let links = null, lock = null
  if (box) {
    const { w, h } = box
    // a hanging curve: high at both edges (just off them), lowest at the middle where the padlock hangs
    const x0 = -7, x1 = w + 7, yEdge = h * 0.3, yMid = h - 17
    const at = t => [x0 + (x1 - x0) * t, yEdge + (yMid - yEdge) * (1 - (2 * t - 1) ** 2)]
    // links at even steps along the curve, counted out from the middle so the two halves mirror
    const pts = [], N = 240
    let len = 0, prev = at(0)
    const samples = [[0, 0]]
    for (let i = 1; i <= N; i++) { const p = at(i / N); len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); samples.push([i / N, len]); prev = p }
    const tAt = d => { let k = 1; while (k < N && samples[k][1] < d) k++; const [ta, da] = samples[k - 1], [tb, db] = samples[k]; return ta + (tb - ta) * ((d - da) / (db - da || 1)) }
    const half = len / 2, n = Math.floor((half - LINK * 0.9) / LINK)
    for (let i = -n; i <= n; i++) {
      if (i === 0) continue   // (the padlock's shackle takes the middle link's place)
      const t = tAt(half + i * LINK), [x, y] = at(t), [xa, ya] = at(Math.min(1, t + 0.004)), [xb, yb] = at(Math.max(0, t - 0.004))
      pts.push({ x, y, a: Math.atan2(ya - yb, xa - xb) * 180 / Math.PI, flat: Math.abs(i) % 2 === 1 })
    }
    links = pts.map((p, i) => (
      <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.a.toFixed(1)})`}>
        {p.flat ? (
          <>
            <rect x="-7.6" y="-4.6" width="15.2" height="9.2" rx="4.6" fill="none" stroke="#0d1117" strokeWidth="4.6" />
            <rect x="-7.6" y="-4.6" width="15.2" height="9.2" rx="4.6" fill="none" stroke="#b9c2cd" strokeWidth="2.4" />
            <path d="M-5.6 -3.2a3.2 3.2 0 0 1 2.6 -1.5h6a3.2 3.2 0 0 1 2.6 1.5" fill="none" stroke="#f1f5f9" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            <rect x="-6.4" y="-2.3" width="12.8" height="4.6" rx="2.3" fill="#c9d2dc" stroke="#0d1117" strokeWidth="1.5" />
            <path d="M-3.6 -.8h6.6" stroke="#fff" strokeWidth=".9" strokeLinecap="round" />
          </>
        )}
      </g>
    ))
    const s = 0.6   // the padlock, hung from the curve's lowest point
    lock = (
      <g transform={`translate(${(w / 2).toFixed(1)} ${(yMid - 7).toFixed(1)}) rotate(-4) scale(${s}) translate(-17 0)`}>
        <path d="M10 18v-6.5a7 7 0 0 1 14 0V18" fill="none" stroke="#0d1117" strokeWidth="8.4" strokeLinecap="round" />
        <path d="M10 18v-6.5a7 7 0 0 1 14 0V18" fill="none" stroke="#dfe6ee" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M11.2 10.4a5.4 5.4 0 0 1 3.6-4.3" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="2.4" y="15.4" width="29.2" height="20.2" rx="6.5" fill="#ffc83a" stroke="#0d1117" strokeWidth="2.8" />
        <path d="M3.9 27.5h26.2v2.6a4.6 4.6 0 0 1-4.6 4.6H8.5a4.6 4.6 0 0 1-4.6-4.6z" fill="#e39a16" />
        <path d="M7.2 19.2c1-1.3 2.4-1.7 4.4-1.7" fill="none" stroke="#fff3c4" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="17" cy="23.6" r="3.1" fill="#0d1117" /><path d="M15.5 25h3l1 5.4h-5z" fill="#0d1117" />
      </g>
    )
  }
  return (
    <>
      <span className="spl" ref={ref} aria-hidden="true">
        {box && <svg width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`}>{links}{lock}</svg>}
      </span>
      <span className="spl-when" aria-hidden="true">COMING CHRISTMAS EVE</span>
    </>
  )
}
// Football / basketball / the sports coming soon: the switch at the top of Home (the live site's, owner 11-18)
function SportSwitch({ sport }) {
  const go = to => { if (to === sport) return; sfx('swap'); switchSport(to) }
  const three = SPORTS.length > 2
  return (
    <div className={`ag-sport ag-sport--${sport}${three ? ' ag-sport--three' : ''}${SPORTS.length > 3 ? ' ag-sport--four' : ''}`} style={three ? { '--si': Math.max(0, SPORTS.findIndex(s => s.id === sport)) } : undefined} role="tablist" aria-label="Sport">
      <span className="ag-sport-thumb" aria-hidden="true" />
      {SPORTS.map(({ id, label, Icon, soon, tag, open = false }) => (
        <button key={id} role="tab" aria-selected={sport === id} aria-disabled={soon && !open && sport !== id ? 'true' : undefined} className={`ag-sport-btn ag-sport-btn--${id}${sport === id ? ' is-on' : ''}${soon && sport !== id ? ' is-soon' : ''}`} onClick={() => { if (!soon || open) go(id) }}>
          {tag && <i className="ag-sport-tag">{tag}</i>}
          <span className="ag-sport-ico">{soon && sport !== id ? <IconLock size={15} /> : <Icon size={20} />}</span>
          <span className="ag-sport-txt"><b>{label}</b>{soon && sport !== id && <small className="ag-sport-soon">{id === 'baseball' ? 'CHRISTMAS EVE' : 'COMING SOON'}</small>}</span>
          {/* baseball until it opens (owner 12-16): the button as it is, dimmed, with chains and a padlock over the top of it */}
          {id === 'baseball' && soon && sport !== id && <SportLock />}
        </button>
      ))}
    </div>
  )
}

// The pool: the players in it, standing there. It only picks; PLAY starts.
function ModeCard({ gold = false, ucl = false, title, line, faces, on, onClick }) {
  return (
    <button role="radio" aria-checked={on} className={`ag-mode${gold ? ' ag-mode--gold' : ''}${ucl ? ' ag-mode--ucl' : ''}${on ? ' is-on' : ''}`} onClick={onClick}>
      <span className="ag-mode-title">{title}</span>
      <span className="ag-mode-line">{line}</span>
      <span className="ag-mode-faces" aria-hidden="true">
        {faces?.map(f => <img key={f.id} src={f.team ? teamHint(hsUrl(f.id), f.team) : hsUrl(f.id)} alt="" width="96" height="70" decoding="async" draggable={false} />)}
      </span>
    </button>
  )
}

// a live mode's line: how many are in it right now, when any are
// (dot false: the count in the game's green instead of a live dot; the Trait Auction's card, owner 12-04)
const LiveLine = ({ n, line, dot = true }) => (n > 0 ? <small className={`ag-mc-live${dot ? '' : ' is-type'}`}>{dot ? <i aria-hidden="true" /> : null}{dot ? fmtCount(n) : <b>{fmtCount(n)}</b>} playing</small> : line ? <small>{line}</small> : null)

// A mode's card: its colour, its name, where it stands, and its art (public/modes)
function ModeArt({ kind, tone, small = false, title, line, live = 0, color, onClick, children, tag = null, tagCls = '', soon = false, dot = true }) {
  // (soon: a mode that's on its way to this sport. It shows, locked, with COMING SOON)
  return (
    <button className={`ag-way ag-mc ag-mc--${tone} ag-way--${kind}${small ? ' is-small' : ''}${color ? ' has-team' : ''}${soon ? ' is-soon' : ''}`} style={color ? { '--team': color } : undefined} onClick={soon ? undefined : onClick} disabled={soon} aria-disabled={soon || undefined}>
      <span className="ag-mc-head"><b>{title}{soon ? <i className="ag-mc-tag ag-mc-tag--soon"><IconLock size={11} /> COMING SOON</i> : tag && <i className={`ag-mc-tag${tagCls ? ` ${tagCls}` : ''}`}>{tag}</i>}</b>{!soon && <LiveLine n={live} line={line} dot={dot} />}</span>
      {children}
    </button>
  )
}
const Art = ({ src, cls }) => <img className={`ag-art ${cls}`} src={`/modes/${src}.webp`} alt="" loading="lazy" decoding="async" draggable={false} aria-hidden="true" />
// College Football, a football mode: first in MORE WAYS TO PLAY, on its own row, in NCAA blue. A few
// school logos only (lib/cfbLive.js): the college rosters never load on Home. The line is where the last
// season ended, read off this device (components/cfb/cfbShared.js keeps it)
// (a small card shows four of the logos: the fifth is for the wide spot on a computer, home-modes.css)
function CFBCard({ onClick, small = false }) {
  return (
    <button className={`ag-way ag-mc ag-mc--cfb${small ? ' ag-mc--cfb-sm' : ''}`} onClick={onClick}>
      <span className="ag-mc-head"><b>COLLEGE FOOTBALL</b><small>All FBS schools<span className="ag-cfb-l2"><i>, </i>Spin by conference</span></small></span>
      <span className="ag-cfb-band" aria-hidden="true">
        {CFB_CARD_SCHOOLS.map(s => <img key={s} src={`/logos/cfb/${s}.png`} alt="" width="56" height="56" loading="lazy" decoding="async" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />)}
      </span>
    </button>
  )
}
// College Basketball, a basketball mode: College Football's card, on basketball's Home (lib/cbbLive.js: logos only).
// The line is where the last season ended, read off this device (components/cbb/cbbShared.js keeps it)
const cbbLine = () => {
  try {
    const s = JSON.parse(localStorage.getItem('bap_cbb_seasons'))?.[0]
    if (s?.teamName) return `${s.teamName} ${s.record}${s.title ? ', national champs' : s.finish && s.finish !== 'No postseason' ? `, ${s.finish}` : ''}`
  } catch {}
  return 'Conference spin, March Madness'
}
function CBBCard({ onClick, small = false }) {
  const [line] = useState(cbbLine)
  return (
    <button className={`ag-way ag-mc ag-mc--cfb ag-mc--cbb${small ? ' ag-mc--cfb-sm' : ''}`} onClick={onClick}>
      <span className="ag-mc-head"><b>COLLEGE BASKETBALL</b><small>{line}</small></span>
      <span className="ag-cfb-band" aria-hidden="true">
        {CBB_CARD_LOGOS.map(s => <img key={s} src={s} alt="" width="56" height="56" loading="lazy" decoding="async" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />)}
      </span>
    </button>
  )
}
const CareerFigure = lazy(() => import('./CareerFigure'))
const StageModel = lazy(() => import('./StageModel'))
const StageGhost = lazy(() => import('./StageModel').then(m => ({ default: m.StageGhost })))
// Home's stage figure on the website: 'base' (the build screen's dark figure before a trait is filled, owner 12-16),
// 'ghost' (the new figures' outlines as flat grey ghosts, owner 12-16: the pick) or 'model' (the full model in mixed team colours).
// The dev server's tester (GoatLockup.jsx) switches it
const STAGE_FIGURE = 'ghost'
const devStage = () => STAGE_FIGURE   // (the dev switch that tried the others is gone: owner 12-16 picked the ghost)
// Career: what ends up in the rafters. A career's real count lights each banner; before one starts they all hang
export function Rafters({ career, sport = null }) {
  const soccer = sport === 'soccer' || career?.sport === 'soccer'   // (soccer: titles and Ballon d'Ors)
  const s = career?.seasons ?? []
  const count = k => s.filter(x => x[k]).length
  // legacy toward the Hall (lib/career.js loads on its own: there's a career, so it's already here)
  const [hof, setHof] = useState(null)
  useEffect(() => {
    if (!career) { setHof(null); return }
    let live = true
    // (soccer's career module loads on its own: the legacy is read once it's in)
    import('../../lib/career').then(m => m.ensureSport(career.sport ?? 'nfl').then(() => m.ensureCareerEra(career)).then(() => { if (live && m.careerEraReady(career) && !m.eraMissing(career)) setHof(m.hofProgress(career)) }), () => {})   // (a career in another era: once its league is in, lib/era.js)
    return () => { live = false }
  }, [career])
  const flags = [
    { Icon: soccer ? IconTrophy : IconRing, n: count('champion'), word: soccer ? 'TITLES' : 'RINGS' },
    // (a lineman's award is Protector of the Year: the word takes no plural)
    { Icon: soccer ? IconMedal : IconTrophy, n: count('award'), word: career?.pos === 'ol' ? 'PROTECTOR' : `${s.find(x => x.awardName)?.awardName ?? (soccer ? "BALLON D'OR" : 'MVP')}S` },
    { Icon: IconMedal, n: hof ?? 0, word: soccer ? 'LEGEND' : 'HOF', stat: hof == null ? null : `${hof}%`, meter: hof },
  ]
  return (
    <span className="ag-rafters" aria-hidden="true">
      {flags.map(({ Icon, n, word, stat, meter }) => (
        <i key={word} className={`ag-banner${career && !n ? ' is-dark' : ''}`}><Icon size={17} /><b>{career ? stat ?? `${n}X` : word}</b>{career && <small>{word}</small>}{career && meter != null && <em className="ag-banner-meter"><span style={{ width: `${meter}%` }} /></em>}</i>
      ))}
    </span>
  )
}
// Trait Auction: the gavel (public/fx, the hammer and its block cut from one picture, so they line up),
// the hammer up over the block, and the lot beside it: a card, its grade face down
export const GavelArt = () => (
  <span className="ag-gavel" aria-hidden="true">
    <span className="ag-gavel-lot"><b>?</b><small>GRADE</small></span>
    {/* (the gavel's box holds its whole swing: app-game.css .gv-swing) */}
    <span className="gv-swing">
      <img className="gv-block" src="/fx/gavel-block.webp" alt="" loading="lazy" decoding="async" draggable={false} />
      <img className="gv-head" src="/fx/gavel-hammer.webp" alt="" loading="lazy" decoding="async" draggable={false} />
    </span>
  </span>
)
// Trait Auction's card on Home: the gavel and the lot as before, and the day's tournament as its own panel inside it
// (TourneyEvent: the clock, JOIN, the round, the champion). The card isn't one button any more, so JOIN can sit in it:
// a hit area under everything opens the auction, the panel's own keys sit over it. No tournament on the server: the
// plain card. On the app hub's rail (rail): the tournament as one line under the name
function AuctionCard({ small = false, rail = false, line, live = 0, onClick }) {
  const tn = useTourneyShown()
  const withTn = tn && !rail
  return (
    <div className={`ag-way ag-mc ag-mc--auction ag-way--auction ag-mc--au${small ? ' is-small' : ''}${withTn ? ' has-tn' : ''}`}>
      <button className="ag-mc-hit" onClick={onClick} aria-label="Trait Auction" />
      <span className="ag-au-floor">
        <span className="ag-mc-head"><b>TRAIT AUCTION</b>{rail && tn ? <TourneyTag /> : <LiveLine n={live} line={line} dot={false} />}</span>
        <GavelArt />
      </span>
      {withTn && <TourneyEvent where="card" />}
    </div>
  )
}
// Squad Builder, football: the whole team, one at each position, side by side
const TeamRow = () => (
  <span className="ag-team" aria-hidden="true">
    {['rb', 'qb2', 'wr'].map(p => <img key={p} className={`is-${p}`} src={`/modes/fig-${p}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />)}
  </span>
)
// Squad Builder, soccer: the team on a pitch, 4-3-3, the front three lit (the spots you build)
const FORMATION = [[50, 88], [16, 70], [38, 74], [62, 74], [84, 70], [28, 50], [50, 54], [72, 50], [20, 24], [50, 18], [80, 24]]
const Formation = () => (
  <span className="ag-formation" aria-hidden="true">
    <i className="ag-formation-box" />
    {FORMATION.map(([x, y], i) => <b key={i} className={i >= 8 ? 'is-on' : undefined} style={{ left: `${x}%`, top: `${y}%` }} />)}
  </span>
)
// Salary Cap, soccer: the board itself, like the other sports' (public/modes/soccer-salary.webp, a real
// screenshot of the soccer board with five picked)
const Fees = () => (
  <span className="ag-mc-shot" aria-hidden="true"><img src="/modes/soccer-salary.webp" alt="" width="480" height="575" loading="lazy" decoding="async" draggable={false} /></span>
)
// Squad Builder, baseball: the diamond, the nine spots in the field (C, P, 1B, 2B, SS, 3B, LF, CF, RF; where they stand
// on the art's field: home plate at the box's bottom centre, the infield and the wall drawn in baseball.css .ag-diamond)
const DIAMOND = [[50, 95], [50, 80], [66, 75], [57, 62], [43, 62], [34, 75], [24, 37], [50, 19], [76, 37]]
const Diamond = () => (
  <span className="ag-diamond" aria-hidden="true">
    {DIAMOND.map(([x, y], i) => <b key={i} className={i === 1 ? 'is-on' : undefined} style={{ left: `${x}%`, top: `${y}%` }} />)}
  </span>
)
// SIXTY FEET, baseball's online duel (lib/sixtyLive.js SIXTY_LIVE; BaseballApp passes onSixty only then): the ballpark
// at night, the game painted on it like Blacktop's card
const SixtyArt = () => (
  <>
    <img className="ag-mc-court" src="/baseballbackground.webp" alt="" loading="lazy" decoding="async" draggable={false} />
    <span className="ag-paint" aria-hidden="true"><b>1V1</b><b>BAT</b><b>PITCH</b></span>
  </>
)
// Salary Cap, baseball: the batters' board (public/modes/baseball-salary.webp, a screenshot of the board with five picked)
const BaseballFees = () => (
  <span className="ag-mc-shot" aria-hidden="true"><img src="/modes/baseball-salary.webp" alt="" width="480" height="726" loading="lazy" decoding="async" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} /></span>
)
// Depth Chart: the game itself, in numbers: stars in order, one stat
const DEPTH_NAMES = ['BRADY', 'MANNING', 'BREES']   // GREATS.qb, in order
const DepthArt = () => (
  <span className="ag-ranks" aria-hidden="true">
    {GREATS.qb.map((f, i) => (
      <i key={f.id}>
        <b>{i + 1}</b>
        <img src={hsUrl(f.id)} alt="" width="96" height="70" loading="lazy" decoding="async" draggable={false} />
        <em>{DEPTH_NAMES[i]}</em>
        <u />
      </i>
    ))}
  </span>
)

// Final Drive (Depth Chart's old spot, owner 11-30): the scoreboard bug of a late drive, the ball on the field
// The 2M Drill's card art (owner 12-01: "remake its card, looks sloppy"): the clock bug over a coach's play diagram on
// the field, the offense set at the line, two routes called, the end zone ahead
const DriveArt = () => (
  <span className="ag-drive" aria-hidden="true">
    <span className="ag-drive-bug"><b>Q4</b><em>1:52</em><i>3RD &amp; 6</i></span>
    <svg className="ag-drive-svg" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="agdrv-g" width="64" height="120" patternUnits="userSpaceOnUse"><rect width="32" height="120" fill="#2b7c49" /><rect x="32" width="32" height="120" fill="#26703f" /></pattern>
        <marker id="agdrv-a" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#fff" /></marker>
      </defs>
      <rect width="320" height="120" fill="url(#agdrv-g)" />
      {[32, 64, 96, 128, 160, 192, 224, 256].map(x => <line key={x} x1={x} x2={x} y1="0" y2="120" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" />)}
      <rect x="256" width="64" height="120" fill="#0f5a33" />
      <path d="M256 0V120" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
      <line x1="150" x2="150" y1="0" y2="120" stroke="#4ea8ff" strokeWidth="2.5" />
      <line x1="182" x2="182" y1="0" y2="120" stroke="#f2c94c" strokeWidth="2.5" />
      <path d="M152 28H196Q214 28 226 14" fill="none" stroke="#fff" strokeWidth="2.2" strokeDasharray="5 4" markerEnd="url(#agdrv-a)" />
      <path d="M152 94L190 66" fill="none" stroke="#fff" strokeWidth="2.2" strokeDasharray="5 4" markerEnd="url(#agdrv-a)" />
      {[46, 54, 62, 70, 78].map(y => <circle key={y} cx="145" cy={y} r="4" fill="#fff" />)}
      <circle cx="145" cy="28" r="4.5" fill="#fff" />
      <circle cx="145" cy="94" r="4.5" fill="#fff" />
      <circle cx="128" cy="62" r="5.5" style={{ fill: 'var(--fb-green)' }} stroke="#08130d" strokeWidth="1.5" />
      <ellipse cx="128" cy="62" rx="3" ry="1.8" fill="#8a4a20" />
      {[[160, 30], [160, 52], [160, 72], [168, 94], [196, 40], [204, 84]].map(([x, y]) => <path key={x + '' + y} d={`M${x - 3.5} ${y - 3.5}L${x + 3.5} ${y + 3.5}M${x + 3.5} ${y - 3.5}L${x - 3.5} ${y + 3.5}`} stroke="#0b1a12" strokeWidth="2.2" strokeLinecap="round" />)}
    </svg>
  </span>
)

// Players of the Day: the five who earned the most XP today, across every mode
// (fetchPlayersOfDay). Refreshes every couple of minutes while home is open.
// Each place's XP has a thin bar under it on the leader's scale (how close the race is), and the viewer always sees
// where he stands: his own row (a race note under his XP: "300 BEHIND 3RD", "LEADS BY 4,004"), or a line under the cut
// with his XP and what 5th takes, or for a Guest the sign-in. His own XP counts as it is on this device the moment a
// game ends (the board itself is worked out every 5 minutes: supabase/board_cache.sql)
const POTD_ORD = ['1ST', '2ND', '3RD', '4TH', '5TH']
const potdXp = r => r?.cos?.today?.xp ?? 0
const fmtXp = n => Math.round(n).toLocaleString('en-US')
// the board with the viewer's own XP as it is now: his row moved up, or him in, when he has more than it shows
function withMine(rows, me, name, t) {
  if (!rows || !me || !name || !(t.xp > 0)) return rows
  const i = rows.findIndex(r => r.id === me)
  if (i >= 0 && potdXp(rows[i]) >= t.xp) return rows
  const was = rows[i] ?? { id: me, username: name, cos: {} }
  const mine = { ...was, cos: { ...was.cos, today: { ...(was.cos.today || {}), d: t.d, xp: t.xp, g: Math.max(t.g, was.cos.today?.g ?? 0) } } }
  return [...rows.filter(r => r.id !== me), mine].sort((a, b) => potdXp(b) - potdXp(a)).slice(0, POTD_COINS.length)
}
// the time left until the midnight ET payout: one update a minute, and only while the board is on screen
function PotdClock({ onDay }) {
  const ref = useRef(null)
  const day = useRef(onDay)
  day.current = onDay
  const [ms, setMs] = useState(msToReset)
  useEffect(() => {
    let id = null, last = msToReset()
    const tick = () => {
      const m = msToReset()
      if (m > last + 60000) day.current?.()   // past midnight: a new day's board
      last = m
      setMs(m)
      id = setTimeout(tick, (m % 60000 || 60000) + 250)
    }
    const stop = () => { clearTimeout(id); id = null }
    if (typeof IntersectionObserver === 'undefined') { tick(); return stop }
    const io = new IntersectionObserver(([e]) => { stop(); if (e.isIntersecting) tick() })
    io.observe(ref.current)
    return () => { io.disconnect(); stop() }
  }, [])
  const min = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(min / 60)
  return <small ref={ref} className="ag-potd-pay" title="Paid at midnight ET">TOP {POTD_COINS.length} PAID IN <b>{h ? `${h}H ` : ''}{min % 60}M</b></small>
}
function PlayersOfDay() {
  const p = useProgress()
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(false)
  const [day, setDay] = useState(0)
  // (dev only: window.__potdFake = { rows, failed, me: { id, name }, t: { xp, g } } shows the board's other states)
  const fake = import.meta.env.DEV ? window.__potdFake : null
  useEffect(() => {
    if (fake) { setFailed(!!fake.failed); setRows(fake.failed ? null : fake.rows ?? []); return undefined }
    let live = true
    const get = (first = false) => ((first && cachedPlayersOfDay()) || fetchPlayersOfDay()).then(r => { if (!live) return; setFailed(!!r.error); if (!r.error) setRows(r.rows) })
    get(day === 0)
    const id = setInterval(get, 120000)
    return () => { live = false; clearInterval(id) }
  }, [day])
  const me = fake ? fake.me?.id : p.user?.id
  const name = fake ? fake.me?.name : getUsername(p.user)
  const t = fake?.t ? { d: '', ...fake.t } : myToday()
  const board = useMemo(() => withMine(rows, me, name, t), [rows, me, name, t.xp, t.g])
  const at = board ? board.findIndex(r => r.id === me) : -1
  const top = potdXp(board?.[0]) || 1
  const bar = xp => <i className="ag-potd-bar" style={{ '--w': Math.min(1, xp / top) }} />
  // the viewer's race note: in his own row, or on his line under the cut
  const note = i => i === 0 ? (board.length > 1 ? `LEADS BY ${fmtXp(potdXp(board[0]) - potdXp(board[1]))}` : 'LEADS')
    : potdXp(board[i - 1]) > potdXp(board[i]) ? `${fmtXp(potdXp(board[i - 1]) - potdXp(board[i]))} BEHIND ${POTD_ORD[i - 1]}` : `TIED FOR ${POTD_ORD[i - 1]}`
  const full = board?.length === POTD_COINS.length
  return (
    <section className="ag-potd" aria-label="Players of the Day">
      <div className="ag-potd-head">
        <h2 className="ag-potd-title">PLAYERS OF THE DAY</h2>
        <PotdClock onDay={() => setDay(d => d + 1)} />
      </div>
      {!board ? (
        failed ? <p className="ag-potd-mine">Today's board didn't load. It'll try again in a minute.</p>
          : <ol className="ag-potd-list" aria-hidden="true">{POTD_COINS.map((_, i) => <li key={i} className={`ag-potd-row is-wait is-${i + 1} sk-piece-row`} style={skDelay(i)}>
                <span className="ag-potd-rank">{i + 1}</span>
                <i className="sk-b potd-sk-av" />
                <span className="ag-potd-name"><i className="sk-b potd-sk-name" style={{ width: `${[64, 52, 70, 46, 58][i]}%` }} /></span>
                <span className="ag-potd-prize"><i className="sk-b potd-sk-prize" /></span>
                <span className="ag-potd-xp"><i className="sk-b potd-sk-xp" /><i className="sk-b potd-sk-g" /></span>
              </li>)}</ol>
      ) : board.length ? (
        <ol className="ag-potd-list">
          {board.map((r, i) => (
            <li key={r.id} className={`ag-potd-row is-${i + 1}${r.id === me ? ' is-me' : ''}`}>
              <span className="ag-potd-rank">{i + 1}</span>
              <AvatarBadge cos={r.cos} uid={r.id} self={r.id === me} name={r.username} size={36} />
              <span className="ag-potd-name"><NameTag name={r.username} cos={r.cos} uid={r.id} self={r.id === me} /></span>
              <span className="ag-potd-prize"><IconCoin size={14} />{POTD_COINS[i].toLocaleString('en-US')}</span>
              <span className="ag-potd-xp"><span><b>{fmtXp(potdXp(r))}</b> XP</span>{r.id === me ? <small className="ag-potd-note">{note(i)}</small> : <small>{r.cos.today.g ?? 0} {r.cos.today.g === 1 ? 'game' : 'games'}</small>}</span>
              {bar(potdXp(r))}
            </li>
          ))}
        </ol>
      ) : <EmptyState kind="podium" small title="Nobody on the board yet">Play anything today to take #1.</EmptyState>}
      {!board && !failed && (
        <div className="ag-potd-row ag-potd-you is-wait sk-piece-row" style={skDelay(5)} aria-hidden="true">
          <span className="ag-potd-rank" /><i className="sk-b potd-sk-av" />
          <span className="ag-potd-name"><i className="sk-b potd-sk-name" style={{ width: '40%' }} /></span>
          <span className="ag-potd-xp"><i className="sk-b potd-sk-xp" /><i className="sk-b potd-sk-g" /></span>
        </div>
      )}
      {board && at < 0 && (me && name ? (board.length > 0 || t.xp > 0) && (
        <div className="ag-potd-row ag-potd-you">
          <span className="ag-potd-rank" />
          <AvatarBadge self name={name} size={36} />
          <span className="ag-potd-name"><NameTag self name={name} /></span>
          <span className="ag-potd-xp"><span><b>{fmtXp(t.xp)}</b> XP</span>
            <small className="ag-potd-note">{full ? `${fmtXp(potdXp(board[board.length - 1]) - t.xp + 1)} TO ${POTD_ORD[POTD_COINS.length - 1]}` : `${POTD_ORD[board.length]} IS OPEN`}</small></span>
          {bar(t.xp)}
        </div>
      ) : (
        <button type="button" className="ag-potd-row ag-potd-you is-guest" onClick={() => { sfx('tap'); nav('profile') }}>
          <span className="ag-potd-rank" />
          <span className="ag-potd-face"><IconProfile size={20} /></span>
          <span className="ag-potd-name">{name || 'Guest'}</span>
          <span className="ag-potd-xp"><b>{me ? 'ADD A NAME' : 'SIGN IN'}</b><small>1ST PAYS {POTD_COINS[0].toLocaleString('en-US')}</small></span>
        </button>
      ))}
    </section>
  )
}

const HudOnce = memo(Hud)

// The app's top bar (owner 12-15, app only; the website keeps the Hud): settings, the coins, the player in the middle
// with his level, the streak, the sound; under it the Builder Pass and the Daily, two slanted panels
function AppTop({ user }) {
  const p = useProgress()
  const name = getUsername(user)
  const streak = p.streak?.count ?? 0
  return (
    <div className="apt">
      <div className="apt-row">
        <button className="apt-icon" onClick={openMenu} aria-label="Settings and more"><IconGear size={24} /></button>
        <CoinPill className="apt-coins" />
        <button className="apt-me" onClick={() => nav('profile')} aria-label={name ? `${name}, level ${p.lvl.level}` : 'Guest: sign in to save'}>
          <span className="apt-me-face">{name ? <AvatarBadge self name={name} size={58} /> : <IconProfile size={28} />}</span>
          <span className="apt-me-lvl">{name ? `LVL ${p.lvl.level}` : 'GUEST'}</span>
        </button>
        <button className="apt-streak" onClick={() => { sfx('tap'); nav('daily') }} aria-label={`${streak} day streak`}>
          <IconFlame size={18} /><b>{streak}</b><small>{streak === 1 ? 'DAY' : 'DAYS'}</small>
        </button>
        <SoundToggle className="apt-icon" />
      </div>
      <div className="apt-row apt-row--2">
        <PassPanel />
        <DailyPanel />
      </div>
    </div>
  )
}
// The app's Home v2 top (owner 12-15): one slim row. The player (his avatar on a hex, the name or Guest, a thin level
// bar; a tap opens the profile) and the coins (a tap opens the Shop's coins). Settings and sound live on the profile
const AppTopSlim = memo(function AppTopSlim({ user }) {
  const p = useProgress()
  const name = getUsername(user)
  return (
    <div className="ap2-top">
      <button className="ap2-me" onClick={() => { sfx('tap'); nav('profile') }} aria-label={name ? `${name}, level ${p.lvl.level}. Profile` : 'Guest. Profile and sign in'}>
        <span className="ap2-hex">{name ? <AvatarBadge self name={name} size={46} /> : <IconProfile size={24} />}</span>
        <span className="ap2-me-txt">
          <b>{name ? <NameTag self name={name} /> : 'Guest'}</b>
          <span className="ap2-lvl"><small>LVL {p.lvl.level}</small><span className="ap2-bar"><i style={{ width: `${Math.max(4, p.lvl.pct * 100)}%` }} /></span></span>
        </span>
      </button>
      <CoinPill className="ap2-coins" />
    </div>
  )
})
// The mode plate's line ("FOOTBALL · QB · CURRENT", "SOCCER · ACADEMY TO THE PLAYER OF THE YEAR"): whole, never an
// ellipsis. It takes a second row when it's long and breaks between its parts (the sport, then what the mode says), a
// dot staying with the part before it so a row never starts on one. A part is kept in one piece unless it is wider
// than the plate by itself (measured on the page: the app's wording can differ from the string here, lib/appTerms.js)
function ModeLine({ line }) {
  const ref = useRef(null)
  const parts = line.split(' · ')
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const fit = () => { for (const part of el.children) { part.classList.add('is-nw'); if (part.offsetWidth > el.clientWidth) part.classList.remove('is-nw') } }
    fit()
    let live = true
    document.fonts?.ready?.then(() => { if (live) fit() })
    window.addEventListener('resize', fit)
    return () => { live = false; window.removeEventListener('resize', fit) }
  }, [line])
  return <small ref={ref}>{parts.map((part, i) => <Fragment key={i}><span className="is-nw">{part}{i < parts.length - 1 ? '\u00A0·' : ''}</span>{i < parts.length - 1 ? ' ' : ''}</Fragment>)}</small>
}
const SportOnce = memo(SportSwitch)
const BoardOnce = memo(PlayersOfDay)
const PromosOnce = memo(function Promos() {
  return (
    <div className="ag-promos">
      <PassStrip />
      <ProCard home />
    </div>
  )
})

// Where the player was on home: a mode unmounts it, so this outlives the visit (a reload starts at the top)
let homeScroll = 0, homeScrollAt = 0   // (per game root: a sport switch opens the other Home at the top, as a reload did)

// `soon`: modes this sport shows locked as COMING SOON ({ career, salary, squad }: soccer's
// SOCCER_MODES). `faces`: soccer's strikers on its two pool cards ({ current, alltime }, headshot ids)
// 2 Minute Drill on Home (owner 11-30: hidden for now, Depth Chart back in its spot; /2-minute-drill still opens it)
const DRILL_LIVE = true

export default function AppHome({ sport = 'nfl', onStart, onDepthChart, onFinalDrive = null, onVersus, onBlacktop, blacktop, onSquad, squad = null, onAuction, onCareer, career = null, onSixty = null, resume = null, user, renderBucketFigure, footer = null, soon = null, faces = null, onCFB = null, onCBB = null, onFranchise = null, onNbaFranchise = null }) {
  const howtoFlash = useHowtoFlash(user)   // HOW TO PLAY flashes once for a new, signed-out visitor
  const prog = useProgress()
  const compact = useCompact()
  const waysDrop = useWaysDrop()
  const [sheet, setSheet] = useState(null)   // the phone hub's sheets: 'modes' | 'potd'
  // the app's Home (v2, owner 12-15): the mode PLAY starts, remembered a sport at a time, and its full-screen picker
  // (a sport switch from inside the picker opens the other sport's Home with the picker still up)
  // ('kept': it was up when the sport changed, so it is simply there on the new Home: sliding it up again let the new
  // Home show through for a moment, with no figure on it yet)
  const [picker, setPicker] = useState(() => { if (!IS_APP) return false; try { return sessionStorage.getItem('bap_picker_open') ? 'kept' : false } catch { return false } })
  useEffect(() => { try { sessionStorage.removeItem('bap_picker_open') } catch {} }, [])
  const [modeId, setModeId] = useState(() => { try { return localStorage.getItem(`bap_app_mode_${sport}`) || 'quick' } catch { return 'quick' } })
  // Back from a mode, home opens where it was left. The lists on it fill in as they load, so the
  // spot is put back as the page grows, for a moment, until the player moves it themselves.
  const homeRef = useRef(null)
  useLayoutEffect(() => {
    const el = homeRef.current
    const target = homeScrollAt === rootGen() ? homeScroll : 0
    let settling = target > 0
    const put = () => { if (settling) el.scrollTop = target }
    const settle = () => { settling = false }
    const save = () => { if (!settling) { homeScroll = el.scrollTop; homeScrollAt = rootGen() } }
    put()
    prefetchSports()   // (the other games' chunks, once Home is idle: a first switch is as quick as the rest)
    const grown = new ResizeObserver(put)
    if (settling) grown.observe(el.firstElementChild)
    const done = setTimeout(() => { settle(); grown.disconnect() }, 1500)
    const touched = ['wheel', 'touchstart', 'pointerdown', 'keydown']
    touched.forEach(t => el.addEventListener(t, settle, { passive: true }))
    el.addEventListener('scroll', save, { passive: true })
    return () => {
      clearTimeout(done); grown.disconnect()
      touched.forEach(t => el.removeEventListener(t, settle))
      el.removeEventListener('scroll', save)
    }
  }, [])
  const here = usePresence()?.areas ?? {}   // how many are in each online mode right now
  const auHere = here.auction ?? 0
  const cs = prog.stats?.compete
  const ol = prog.stats?.online ?? { rating: 800, played: 0 }
  const h2h = prog.stats?.h2h ?? {}
  const btW = prog.stats?.btWins ?? 0, btG = prog.stats?.btGames ?? 0
  const isBucket = sport === 'bucket'
  // the goat lockup (components/GoatLockup.jsx): the website's Home in every sport (owner 12-16: "should be used on all
  // of them"). Build-A-Bucket stays where search reads it: /bucket's title, h1, description and the lockup's alt text
  const goatLock = NEW_WORDMARK && !IS_APP
  // soccer: the striker (GK shows, locked, until it's built); the basketball figure stands in for now
  const isSoccer = sport === 'soccer'
  // baseball: a batter or a pitcher, on the basketball figure for now (lib/baseballUi.js BASEBALL_SILHOUETTE)
  const isBaseball = sport === 'baseball'
  const storeKey = isBaseball ? 'baseballPosition' : isSoccer ? 'soccerPosition' : isBucket ? 'bucketPosition' : 'lastPosition'
  const [position, setPosition] = useState(() => {
    let saved = null
    try { saved = localStorage.getItem(storeKey) } catch {}
    if (isSoccer) return 'st'
    if (isBaseball) return saved === 'pit' ? 'pit' : 'bat'
    if (isBucket) return saved === 'big' ? 'big' : 'guard'
    return POS_OPTIONS.some(o => o.pos === saved && !o.disabled) ? saved : 'qb'
  })
  const poolKey = isBaseball ? 'baseballPool' : isSoccer ? 'soccerPool' : isBucket ? 'bucketPool' : 'lastPool'
  const [pool, setPool] = useState(() => { try { return localStorage.getItem(poolKey) === 'all-time' ? 'all-time' : 'classic' } catch { return 'classic' } })
  const [ready, setReady] = useState(false)
  useEffect(() => { const t = setTimeout(() => setReady(true), figureShown ? 0 : 450); return () => clearTimeout(t) }, [])
  const [fast] = useState(() => figureShown)
  const [picked, setPicked] = useState(false)
  useEffect(() => { figureShown = true }, [])
  // the website: an in-page ad under the lists (never in the app, never ad-free)
  useEffect(() => {
    if (IS_APP || document.documentElement.classList.contains('ads-hidden')) return
    // desktop: two boxes side by side (one 300x250 left the wide row mostly empty); phones: one
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-home' }, ...(HOME_AD_PAIR ? [{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-home-2' }] : [])])
  }, [sport])

  const pick = pos => { setPicked(true); setPosition(pos); try { localStorage.setItem(storeKey, pos); if (SIDE_OF[pos]) localStorage.setItem(`lastPosition_${SIDE_OF[pos]}`, pos) } catch {} }
  const pickPool = m => { setPool(m); try { localStorage.setItem(poolKey, m) } catch {} }
  const start = mode => { try { localStorage.setItem(storeKey, position) } catch {}; onStart(mode, position) }
  const startRef = useRef(start); startRef.current = start
  const cfbRef = useRef(onCFB); cfbRef.current = onCFB   // (App hands in a new function each render: the cards only need to know it's there)
  const hasCFB = !!onCFB
  const cbbRef = useRef(onCBB); cbbRef.current = onCBB
  const hasCBB = !!onCBB
  // Franchise (football, lib/franchiseLive.js): while its switch is on, its card takes SQUAD BUILDER's place
  const frRef = useRef(onFranchise); frRef.current = onFranchise
  const nbaRef = useRef(onNbaFranchise); nbaRef.current = onNbaFranchise
  const hasFranchise = !!onFranchise && !isBucket && !isSoccer && !isBaseball

  const positions = isBaseball
    ? ['bat', 'pit'].map(p => ({ pos: p, label: BASEBALL_POS[p].label, sub: BASEBALL_POS[p].sub }))
    : isSoccer
    ? [{ pos: 'st', label: 'ST', sub: 'STRIKER' }, { pos: 'gk', label: 'GK', sub: 'COMING SOON', locked: true }]
    : isBucket
    ? [{ pos: 'guard', label: 'GUARD', sub: 'PG / SG / SF' }, { pos: 'big', label: 'BIG', sub: 'PF / C' }]
    : [...POS_OPTIONS.filter(o => !o.disabled), ...POS_OPTIONS.filter(o => (o.pos === 'lb' && LB_SOON) || (o.pos === 'ol' && OL_SOON)).map(o => ({ ...o, soon: true, locked: true })), ...(K_SOON ? [KICKER_SOON] : [])]   // (LB and OL while they're coming soon: locked, at the end of their side)
  // football: the positions split by side of the ball, one side's bar at a time (the defense front to back, a
  // position still coming at the end); the side switch sits on top of the bar
  const isNfl = !isBucket && !isSoccer && !isBaseball
  const side = SIDE_OF[position] ?? 'off'
  // the stage's model follows the pick a beat later (owner 12-16: "the picker feels very laggy"): making a model takes
  // the page over 100ms, so the bar answers the tap first and only the last of a run of taps is drawn
  const [modelPos, setModelPos] = useState(position)
  const stageFig = devStage()
  useEffect(() => { if (modelPos === position) return undefined; const id = setTimeout(() => setModelPos(position), 170); return () => clearTimeout(id) }, [position, modelPos])
  const SIDE_ORDER = { dl: 0, lb: 1, db: 2, k: 3 }
  const shown = isNfl ? positions.filter(o => (SIDE_OF[o.pos] ?? 'off') === side).sort((a, b) => (a.locked ? 1 : 0) - (b.locked ? 1 : 0) || (side === 'def' ? (SIDE_ORDER[a.pos] ?? 9) - (SIDE_ORDER[b.pos] ?? 9) : 0)) : positions
  const posIdx = Math.max(0, shown.findIndex(o => o.pos === position))
  // each side's position: the one picked, or the one it was left on (else its first)
  const sideFirst = s => {
    const open = positions.filter(o => !o.locked && (SIDE_OF[o.pos] ?? 'off') === s)
    let saved = null
    try { saved = localStorage.getItem(`lastPosition_${s}`) } catch {}
    return (SIDE_OF[position] === s ? open.find(o => o.pos === position) : null) ?? open.find(o => o.pos === saved) ?? [...open].sort((a, b) => (SIDE_ORDER[a.pos] ?? 0) - (SIDE_ORDER[b.pos] ?? 0))[0] ?? null
  }
  // the bar slides first (each side already lit on its position), then the position changes once it's there,
  // so the slide and the figure's swap don't land on the same frame
  const [view, setView] = useState(side)
  useEffect(() => { setView(side) }, [side])
  const slideT = useRef(0)
  useEffect(() => () => clearTimeout(slideT.current), [])
  const pickSide = s => {
    if (s === view) return
    const to = sideFirst(s)
    if (!to) return
    setView(s); sfx('swap')
    clearTimeout(slideT.current)
    slideT.current = setTimeout(() => { dir.current = s === 'def' ? 1 : -1; pick(to.pos) }, reducedMotion() ? 0 : 280)
  }
  // next or last position: swipe the stage, or the arrow keys on a computer (a locked one is skipped)
  const dir = useRef(1)
  const step = by => {
    const open = positions.filter(o => !o.locked)
    if (open.length < 2) return
    const at = Math.max(0, open.findIndex(o => o.pos === position))
    dir.current = by; sfx('swap'); pick(open[(at + by + open.length) % open.length].pos)
  }
  const swipeFrom = useRef(null)
  const stepRef = useRef(step); stepRef.current = step
  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.ag-menu-overlay, [role="dialog"]')) return
      stepRef.current(e.key === 'ArrowRight' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const fig = NFL_FIGURE[position] ?? NFL_FIGURE.qb
  const posShort = isBaseball ? BASEBALL_POS[position]?.label ?? 'BATTER' : isSoccer ? 'ST' : isBucket ? (position === 'big' ? 'BIG' : 'GUARD') : position.toUpperCase()
  const posWord = isBaseball ? posShort : isSoccer ? 'STRIKER' : isBucket ? posShort : NFL_NAMES[position]
  const sqBuilt = squad ? squad.slots.filter(s => s.build).length : 0
  const sqLast = squad?.seasons?.[squad.seasons.length - 1] ?? null
  const btLive = !!blacktop && blacktop.phase !== 'idle'
  const facesNow = isBaseball ? faces?.[position]?.current : isSoccer ? faces?.current : isBucket ? BUCKET_NOW[position] : positions.find(o => o.pos === position)?.players
  const facesGreat = isBaseball ? faces?.[position]?.alltime : isSoccer ? faces?.alltime : GREATS[position]
  const crLine = !career ? (isBaseball ? 'Draft day to Cooperstown' : isSoccer ? 'Academy to the Ballon d\'Or' : 'Draft day to the HOF')
    : career.phase === 'college' ? ((career.college?.seasons?.length ? career.college.seasons[career.college.seasons.length - 1].schoolName : null) ? `In college: ${(career.college?.seasons?.length ? career.college.seasons[career.college.seasons.length - 1].schoolName : null)}` : 'Recruiting')
    : career.phase === 'draft' ? (career.sport === 'soccer' ? 'Academy trials' : 'Draft day')
    : career.phase === 'season' ? `${career.sport === 'soccer' ? 'Match' : career.sport === 'bucket' || career.sport === 'baseball' ? 'Game' : 'Week'} ${(career.active?.k ?? 0) + 1} with ${career.sport === 'soccer' ? '' : 'the '}${career.fit?.name ?? ''}`
    : career.phase === 'offseason' ? `Year ${career.year + 1} offseason`
    : career.phase === 'retired' ? `Retired after ${career.seasons.length}`
    : `${career.fit?.name ?? ''}, ${career.seasons.length} ${career.seasons.length === 1 ? 'season' : 'seasons'} in`
  const auLine = '2–3 bidders, $20 each'
  const btStatus = !btLive ? null : blacktop.phase === 'queue' ? `In the lobby, ${blacktop.queue}/${blacktop.of ?? 4}` : blacktop.phase === 'build' ? 'Building' : 'Game on'
  const btLine = btStatus ?? ((btG || h2h.played) ? `Squads ${btW}–${btG - btW}, 1v1 ${h2h.wins ?? 0}–${h2h.losses ?? 0}${ol.played ? `, ${tierFor(ol.rating)[1]} ${ol.rating}` : ''}` : '1v1, 2v2, King of the Hill')
  const sqLine = !squad ? (isBaseball ? 'Build the lineup' : isSoccer ? 'Build the front line' : 'Build the whole team')
    : squad.phase === 'build' ? `Building, ${sqBuilt} of ${squad.slots.length}`
    : sqLast && squad.phase === 'result' ? (isSoccer
      ? (sqLast.pool === 'alltime'   // (a World Cup run: how far it went, not the group's record)
        ? `${sqLast.team}, ${sqLast.champion ? 'world champions' : sqLast.finish === 'Group stage' ? 'out in the group' : /^(Runners-up|Third place|Fourth place)$/.test(sqLast.finish ?? '') ? sqLast.finish.toLowerCase() : `out in the ${sqLast.finish ?? 'knockouts'}`}`
        : `${sqLast.team} ${sqLast.wins}-${sqLast.draws ?? 0}-${sqLast.losses}${sqLast.champion ? ', champions' : ''}`)
      : `${sqLast.team} ${sqLast.wins}-${sqLast.losses}${sqLast.champion ? ', champions' : sqLast.playoffs ? ', playoffs' : ''}`)
    : squad.team ? 'Ready to play' : 'Needs a team'

  const sp = isBucket ? 'bucket' : 'nfl'
  // Soccer and baseball: Career, Salary Cap and Squad Builder (no Blacktop, no Depth Chart); soccer's Trait Auction (the striker) in the row under them
  // Salary Cap's card: in the card grid on football, the bottom row on basketball (beside the Trait Auction)
  // (owner 11-30: Salary Cap and the Trait Auction swapped places: the auction takes the big card, Salary Cap the small row)
  const salaryCard = (small, act = (id, fn) => fn) => (
    <button className={`ag-way ag-mc ag-mc--salary ag-way--quick${small ? ' is-small' : ''}`} onClick={act('salary', () => startRef.current('salarycap'))}>
      <span className="ag-mc-head"><b>SALARY CAP</b><small>Daily grid</small></span>
      <span className="ag-mc-shot" aria-hidden="true"><img src={`/modes/${sp}-salary.webp`} alt="" loading="lazy" decoding="async" draggable={false} /></span>
    </button>
  )
  // the Trait Auction: its own card, the daily tournament inside it (AuctionCard)
  const auctionCard = (small = false, act = (id, fn) => fn) => onAuction && <AuctionCard small={small} line={auLine} live={auHere} onClick={act('auction', onAuction)} />
  // the third row: three cards side by side on a computer; on a phone the first takes the row, the other two share one
  const moreRow = list => { const l = list.filter(Boolean); return <div className={`ag-more ag-more--${['', 'one', 'two', 'three'][l.length] ?? 'three'}`}>{l}</div> }
  // football's and basketball's cards under Career and the auction, as one block (home-modes.css .ag-more--rest): on a
  // computer the first is the large square, one card runs wide beside it and the last two share the bottom row; on a
  // phone they pair up, an odd last one taking its row
  const restRow = list => { const l = list.filter(Boolean); return <div className={`ag-more ag-more--rest ag-more--n${l.length}`}>{l}</div> }
  // the modes' cards. act(id, fn): what a card's tap does (the website: it opens the mode; the app's mode picker: it
  // picks the mode, and PLAY opens it)
  const modesFor = act => isBaseball ? (
    <section className="ag-ways" aria-label="More ways to play">
      <h2 className="ag-ways-label">MORE WAYS TO PLAY</h2>
      {/* baseball: Career and the Trait Auction (soccer's layout: the daily tournament's place in it), Salary Cap and
          Squad Builder under them. The auction only once the live server runs baseball's (onAuction): until then
          Career and Salary Cap, Squad Builder under them */}
      <div className={`ag-cards ${onAuction ? 'ag-cards--au' : 'ag-cards--duo'}`}>
        {onCareer && (
          <ModeArt kind="career" tone="career" title="CAREER" line={crLine} color={career?.fit?.color} onClick={act('career', onCareer)} soon={!!soon?.career}>
            <Rafters career={career} sport={sport} />
          </ModeArt>
        )}
        {onAuction ? auctionCard(false, act) : (
          <ModeArt kind="quick" tone="salary" title="SALARY CAP" line="Daily grid" onClick={act('salary', () => startRef.current('salarycap'))} soon={!!soon?.salary}>
            <BaseballFees />
          </ModeArt>
        )}
      </div>
      {/* (the row under them: Salary Cap once the auction has the top row, Squad Builder, and Sixty Feet, the online duel) */}
      {moreRow([
        onAuction && (
          <ModeArt key="salary" small kind="quick" tone="salary" title="SALARY CAP" line="Daily grid" onClick={act('salary', () => startRef.current('salarycap'))} soon={!!soon?.salary}>
            <BaseballFees />
          </ModeArt>
        ),
        onSquad && (
          <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={act('squad', onSquad)} soon={!!soon?.squad}>
            <Diamond />
          </ModeArt>
        ),
        onSixty && <ModeArt key="sixty" small kind="blacktop" tone="sixty" title="SIXTY FEET" dot={false} line="Online 1v1 duel" onClick={act('sixty', onSixty)}><SixtyArt /></ModeArt>,
      ])}
    </section>
  ) : isSoccer ? (
    <section className="ag-ways" aria-label="More ways to play">
      <h2 className="ag-ways-label">MORE WAYS TO PLAY</h2>
      {/* soccer: Career and the Trait Auction (the wider card, the daily tournament in it, owner 12-04), Salary Cap under them */}
      <div className="ag-cards ag-cards--au">
        {onCareer && (
          <ModeArt kind="career" tone="career" title="CAREER" line={crLine} color={career?.fit?.color} onClick={act('career', onCareer)} soon={!!soon?.career}>
            <Rafters career={career} sport={sport} />
          </ModeArt>
        )}
        {auctionCard(false, act)}
      </div>
      {moreRow([
        <ModeArt key="salary" small kind="quick" tone="salary" title="SALARY CAP" line="Daily grid" onClick={act('salary', () => startRef.current('salarycap'))} soon={!!soon?.salary}>
          <Fees />
        </ModeArt>,
        /* Squad Builder beside Salary Cap (12-15): the front line built, the club's or the nation's XI around it */
        onSquad && (
          <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={act('squad', onSquad)} soon={!!soon?.squad}>
            <Formation />
          </ModeArt>
        ),
      ])}
    </section>
  ) : (
    <section className="ag-ways" aria-label="More ways to play">
      <h2 className="ag-ways-label">MORE WAYS TO PLAY</h2>
      {/* football and basketball (owner 12-16): Career and the Trait Auction lead (the daily tournament is in the
          auction's card); under them the rest as one block (restRow): the first card the large square (basketball:
          Blacktop, its online hub; football: Salary Cap, the daily), Franchise in the bottom row */}
      <div className="ag-cards ag-cards--au">
        {onCareer && (
          <ModeArt kind="career" tone="career" title="CAREER" tag={sport === 'nfl' || sport === 'bucket' ? 'NOW WITH ERAS' : 'POPULAR'} tagCls={sport === 'nfl' || sport === 'bucket' ? 'ag-mc-tag--eras' : ''} line={crLine} color={career?.fit?.color} onClick={act('career', onCareer)}>
            <Rafters career={career} />
            {!isBucket && (career?.build
              ? <Suspense fallback={null}><CareerFigure c={career} /></Suspense>
              : <Art src="fig-qb" cls="ag-art--hero" />)}
          </ModeArt>
        )}
        {auctionCard(false, act)}
      </div>
      {isBucket ? restRow([
        /* Blacktop is the online hub, its 1v1 / 2v2 lobbies and King of the Hill from inside it */
        onBlacktop && (
          <ModeArt key="bt" small kind="blacktop" tone="blacktop" title="BLACKTOP" dot={false} tag="UPDATED" line={btLine} live={btLive ? 0 : here.blacktop} onClick={act('blacktop', () => { markSeen('blacktop'); onBlacktop() })}>
            <img className="ag-mc-court" src="/courts/thumbs/ct-blacktop.webp" alt="" loading="lazy" decoding="async" draggable={false} />
            <span className="ag-paint" aria-hidden="true"><b>1V1</b><b>2V2</b><b>KOTH</b></span>
          </ModeArt>
        ),
        <Fragment key="salary">{salaryCard(true, act)}</Fragment>,
        hasCBB && <CBBCard key="cbb" small onClick={act('cbb', () => cbbRef.current?.())} />,
        onNbaFranchise && <NbaFranchiseCard key="nbafr" onClick={act('nbafr', () => nbaRef.current?.())} />,
      ]) : restRow([
        <Fragment key="salary">{salaryCard(true, act)}</Fragment>,
        /* Final Drive in Depth Chart's spot (owner 11-30): Depth Chart moved to the footer's games and the More sheet */
        onFinalDrive && DRILL_LIVE
          ? <ModeArt key="drive" small kind="quick" tone="drive" title="THE 2M DRILL" tag="UPDATED" line="Today's drive" onClick={act('drive', () => { markSeen('drive'); markSeen('drive-upd'); onFinalDrive() })}><DriveArt /></ModeArt>
          : <ModeArt key="depth" small kind="quick" tone="depth" title="DEPTH CHART" line="Mini game" onClick={act('depth', onDepthChart)}><DepthArt /></ModeArt>,
        hasCFB && <CFBCard key="cfb" small onClick={act('cfb', () => cfbRef.current?.())} />,
        hasFranchise && <FranchiseCard key="fr" wide onClick={act('franchise', () => frRef.current?.())} />,
        !hasFranchise && onSquad && <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={act('squad', onSquad)}><TeamRow /></ModeArt>,
      ])}
    </section>
  )

  // the phone row's list (WAYS_DROPDOWN): the same modes in the same order as the cards, each with its card's colour
  // and art (shown in small), its line and what its card does
  const wayModes = () => {
    const nfl = !isBucket && !isSoccer && !isBaseball
    const salaryArt = isBaseball ? <BaseballFees /> : isSoccer ? <Fees /> : <span className="ag-mc-shot" aria-hidden="true"><img src={`/modes/${sp}-salary.webp`} alt="" loading="lazy" decoding="async" draggable={false} /></span>
    const fr = nfl ? franchiseCard() : nbaFranchiseCard()
    const frArt = art => <span className="ag-fr-art" aria-hidden="true"><img src={art.card} alt="" width="450" height="300" loading="lazy" decoding="async" draggable={false} /></span>
    const band = (list, cbb) => <span className="ag-cfb-band" aria-hidden="true">{list.map(s => <img key={s} src={cbb ? s : `/logos/cfb/${s}.png`} alt="" width="56" height="56" loading="lazy" decoding="async" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />)}</span>
    const all = [
      onCareer && { id: 'career', title: 'CAREER', line: crLine, soon: !!soon?.career, run: onCareer,
        cls: `ag-mc--career ag-way--career${career?.fit?.color ? ' has-team' : ''}`, style: career?.fit?.color ? { '--team': career.fit.color } : undefined,
        art: <><Rafters career={career} sport={isSoccer || isBaseball ? sport : undefined} />{nfl && <Art src="fig-qb" cls="ag-art--hero" />}</> },
      onAuction && { id: 'auction', title: 'TRAIT AUCTION', line: <AuctionLine live={auHere} line={auLine} />, run: onAuction, cls: 'ag-mc--auction ag-way--auction', art: <GavelArt /> },
      isBucket && onBlacktop && { id: 'blacktop', title: 'BLACKTOP', line: <LiveLine n={btLive ? 0 : here.blacktop} line={btLine} dot={false} />, run: () => { markSeen('blacktop'); onBlacktop() },
        cls: 'ag-mc--blacktop ag-way--blacktop', art: <><img className="ag-mc-court" src="/courts/thumbs/ct-blacktop.webp" alt="" loading="lazy" decoding="async" draggable={false} /><span className="ag-paint" aria-hidden="true"><b>1V1</b><b>2V2</b><b>KOTH</b></span></> },
      { id: 'salary', title: 'SALARY CAP', line: 'Daily grid', soon: !!soon?.salary, run: () => startRef.current('salarycap'), cls: 'ag-mc--salary ag-way--quick', art: salaryArt },
      nfl && onFinalDrive && DRILL_LIVE && { id: 'drive', title: 'THE 2M DRILL', line: drillLine(), run: () => { markSeen('drive'); markSeen('drive-upd'); onFinalDrive() }, cls: 'ag-mc--drive ag-way--quick', art: <DriveArt /> },
      nfl && !(onFinalDrive && DRILL_LIVE) && onDepthChart && { id: 'depth', title: 'DEPTH CHART', line: 'Mini game', run: onDepthChart, cls: 'ag-mc--depth ag-way--quick', art: <DepthArt /> },
      nfl && hasCFB && { id: 'cfb', title: 'COLLEGE FOOTBALL', line: 'All FBS schools', run: () => cfbRef.current?.(), cls: 'ag-mc--cfb', art: band(CFB_CARD_SCHOOLS) },
      isBucket && hasCBB && { id: 'cbb', title: 'COLLEGE BASKETBALL', line: cbbLine(), run: () => cbbRef.current?.(), cls: 'ag-mc--cfb ag-mc--cbb', art: band(CBB_CARD_LOGOS, true) },
      nfl && hasFranchise && { id: 'franchise', title: 'FRANCHISE', line: fr?.line ?? 'Run the front office', run: () => frRef.current?.(), cls: 'ag-mc--fr', style: fr?.color ? { '--fr-team': fr.color } : undefined, art: frArt(FRANCHISE_ART) },
      isBucket && onNbaFranchise && { id: 'nbafr', title: 'FRANCHISE', line: fr?.line ?? 'Run the front office', run: () => nbaRef.current?.(), cls: 'ag-mc--fr', style: fr?.color ? { '--fr-team': fr.color } : undefined, art: frArt(NBA_FRANCHISE_ART) },
      ((nfl && !hasFranchise) || isSoccer || isBaseball) && onSquad && { id: 'squad', title: 'SQUAD BUILDER', line: sqLine, soon: !!soon?.squad, run: onSquad, cls: 'ag-mc--squad ag-way--squad', art: isBaseball ? <Diamond /> : isSoccer ? <Formation /> : <TeamRow /> },
      isBaseball && onSixty && { id: 'sixty', title: 'SIXTY FEET', line: 'Online 1v1 duel', run: onSixty, cls: 'ag-mc--sixty ag-way--blacktop', art: <SixtyArt /> },
    ]
    return all.filter(Boolean)
  }
  // (a mode opened from its card becomes the phone row's pick too: WaysDrop)
  const modes = useMemo(() => modesFor((id, fn) => (...a) => { saveWayPick(sport, id); return fn?.(...a) }), [sp, sport, isBucket, isSoccer, isBaseball, soon, career, crLine, auLine, btLine, btLive, sqLine, here.blacktop, auHere, onCareer, onBlacktop, onAuction, onSquad, onSixty, onDepthChart, onFinalDrive, hasCFB, hasCBB, hasFranchise, !!onNbaFranchise, !!squad])   // eslint-disable-line react-hooks/exhaustive-deps

  // the app: the hero is a featured card that swipes between the build, Players of the Day and the missions (AppHero)
  const online = useOnline()
  const figureEl = (
    <>
      <span className="ag-stage-photo" />
      <span className={`ag-figure ag-figure--${isBucket || isSoccer || isBaseball ? 'nba' : position}`} key={position} style={{ '--from': `${dir.current * 14}px` }}>
        {isBucket || isSoccer || isBaseball
          ? renderBucketFigure?.(position, ready, fast || picked)
          : (
            <>
              <img src={fig.src} alt="" draggable={false} className="ag-figure-base" style={fig.scale !== 1 ? { transform: `scale(${fig.scale})` } : undefined} />
              <StackedSilhouette position={position} attrs={SPLASH_ATTRS[position]} ready={ready} fast={fast || picked} />
            </>
          )}
      </span>
      <span className="ag-platform"><span className="ag-platform-ring" /></span>
    </>
  )
  const heroFaces = (pool === 'all-time' ? facesGreat : facesNow)?.slice(0, 3).map(f => <img key={f.id} src={f.team ? teamHint(hsUrl(f.id), f.team) : hsUrl(f.id)} alt="" width="96" height="70" decoding="async" draggable={false} />)
  const heroPool = isSoccer ? SOCCER_POOL[pool === 'all-time' ? 'alltime' : 'current'].label : `${pool === 'all-time' ? 'ALL-TIME' : 'CURRENT'} ${(PLURAL[position] ?? '').toUpperCase()}`   // (soccer's pool names are long enough alone)
  const stageEl = (extra = null) => IS_APP && compact ? (
    <AppHero sport={sport} title={posWord} figure={figureEl} faces={heroFaces} poolTitle={heroPool} online={online} gold={pool === 'all-time'}
      onSetup={() => setSheet('setup')} onPotd={() => setSheet('potd')} onDaily={() => nav('daily')} />
  ) : (
      <>
        {/* Character-select stage under stadium lights: swipe it, or tap a position */}
        <div className="ag-stage"
          onPointerDown={e => { swipeFrom.current = e.clientX }}
          onPointerUp={e => { const from = swipeFrom.current; swipeFrom.current = null; if (from != null && Math.abs(e.clientX - from) > 48 && !e.target.closest('.ag-positions, .sp-nav')) step(e.clientX < from ? 1 : -1) }}
          onPointerCancel={() => { swipeFrom.current = null }}>
          <div className="ag-stage-photo" />
          <div className="ag-stage-beam" />
          <span key={posWord} className="ag-stage-word" style={{ '--len': posWord.length }} aria-hidden="true">{posWord}</span>
          {/* the app: the position on a slanted title banner in the hero's corner (owner 12-15) */}
          {IS_APP && <span key={`b-${posWord}`} className="apx-banner"><b>{posWord}</b></span>}
          <OnlineNow />
          {/* the website doesn't open the tutorial by itself (cleared browser data
              would bring it back every visit): it's here when someone wants it */}
          {!IS_APP && <button className={`ag-howto${howtoFlash}`} onClick={() => { sfx('tap'); startTutorial() }}><svg className="ag-howto-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" /><path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.4c-.8.4-1.3 1-1.3 1.9v.6" /><circle cx="12" cy="17.2" r=".4" /></svg>How to play</button>}
          {(() => {
            const ghost = (
          <div className={`ag-figure ag-figure--${isBucket || isSoccer || isBaseball ? 'nba' : position}`} key={position} style={{ '--from': `${dir.current * 14}px` }}>
            {isBucket || isSoccer || isBaseball
              ? renderBucketFigure?.(position, ready, fast || picked)
              : (
                <>
                  <img src={fig.src} alt="" draggable={false} className="ag-figure-base" style={fig.scale !== 1 ? { transform: `scale(${fig.scale})` } : undefined} />
                  <StackedSilhouette position={position} attrs={SPLASH_ATTRS[position]} ready={ready} fast={fast || picked} />
                </>
              )}
          </div>
            )
            // the website: the full model in a mix of real players' colours (StageModel); the ghost until it loads
            return !IS_APP && !isBaseball
              ? stageFig === 'ghost' && (isSoccer || isBucket || isNfl)
                ? <Suspense fallback={null}><StageGhost key={`${sport}-${position}`} pos={isSoccer ? 'st' : position} /></Suspense>
                : <Suspense fallback={ghost}><StageModel key={`${sport}-${modelPos}-${stageFig}`} sport={sport} pos={isSoccer ? 'st' : modelPos} empty={stageFig === 'base'} leaving={modelPos !== position} fallback={ghost} /></Suspense>
              : ghost
          })()}
          <div className="ag-platform"><span className="ag-platform-ring" /></div>
          {(() => {
            // one brick: a position, or one still coming (locked, SOON under it)
            const brick = (o, i, list, at) => o.locked ? (
              <div key={o.pos} role="tab" aria-selected="false" aria-disabled="true" className={`ag-pos ag-pos--locked${o.soon ? ' ag-pos--soon' : ''}`}>
                <span className="ag-pos-label"><IconLock size={13} /> {o.label}</span>
                {o.soon ? <span className="ag-pos-sub">SOON</span> : o.sub && <span className="ag-pos-sub">{o.sub}</span>}
              </div>
            ) : (
              <button key={o.pos} role="tab" aria-selected={o.pos === position} className={`ag-pos${o.pos === position ? ' ag-pos--on' : ''}`} onClick={() => { dir.current = i < at ? -1 : 1; pick(o.pos) }}>
                <span className="ag-pos-label">{o.label}</span>
                {o.sub && <span className="ag-pos-sub">{o.sub}</span>}
              </button>
            )
            if (!isNfl) return (
              <div className={`ag-positions${isBucket || isSoccer || isBaseball ? ' ag-positions--two' : ''}`} style={{ '--n': shown.length, '--i': posIdx }} role="tablist" aria-label="Position">
                {shown.map((o, i) => brick(o, i, shown, posIdx))}
              </div>
            )
            // football: offense, then a DEFENSE brick at the end; tap it and the bar slides over to the defense, an
            // OFFENSE brick first to slide back
            const sideList = k => positions.filter(o => (SIDE_OF[o.pos] ?? 'off') === k).sort((a, b) => (a.locked ? 1 : 0) - (b.locked ? 1 : 0) || (k === 'def' ? (SIDE_ORDER[a.pos] ?? 9) - (SIDE_ORDER[b.pos] ?? 9) : 0))
            const off = sideList('off'), def = sideList('def')
            const at = (list, k) => Math.max(0, list.findIndex(o => o.pos === sideFirst(k)?.pos))
            const sw = (k, label) => (
              <button key={`to-${k}`} className={`ag-pos ag-pos--side ag-pos--to-${k}`} onClick={() => pickSide(k)} aria-label={`Show the ${label.toLowerCase()}`}>
                <span className="ag-side-word">{label}</span>
                <svg className="ag-side-arrow" viewBox="0 0 24 10" width="24" height="10" aria-hidden="true"><path d={k === 'def' ? 'M1 5h20M16 1l5 4-5 4' : 'M23 5H3M8 1L3 5l5 4'} /></svg>
              </button>
            )
            // both sides at once, a labelled row each (owner 12-16: the defense was hidden behind a DEFENSE brick that
            // slid the bar over). The picked position's block shows on its own row only.
            const cols = Math.max(off.length, def.length)   // (both rows on one grid: a defense brick is as wide as an offense one, the shorter row centred, owner 12-16)
            return (<>
              {/* (a short phone has no room for a second row: the sliding bar stays there, css picks) */}
              <div className="ag-positions ag-positions--sides ag-positions--slide" role="tablist" aria-label="Position">
                <div className={`ag-side-track${view === 'def' ? ' is-def' : ''}`}>
                  <div className="ag-side-panel" style={{ '--n': off.length + 1, '--i': at(off, 'off') }} inert={view === 'def' ? '' : undefined}>
                    {off.map((o, i) => brick(o, i, off, at(off, 'off')))}{sw('def', 'DEFENSE')}
                  </div>
                  <div className="ag-side-panel" style={{ '--n': def.length + 1, '--i': at(def, 'def') + 1 }} inert={view === 'off' ? '' : undefined}>
                    {sw('off', 'OFFENSE')}{def.map((o, i) => brick(o, i, def, at(def, 'def')))}
                  </div>
                </div>
              </div>
              <div className="ag-positions ag-positions--sides ag-positions--rows" role="tablist" aria-label="Position">
                {/* (the picked block: one for both rows, so it slides across and up or down to the position picked) */}
                <span className="ag-pos-pick" aria-hidden="true" style={{ '--n': cols, '--i': at(side === 'def' ? def : off, side) + (cols - (side === 'def' ? def : off).length) / 2, '--r': side === 'def' ? 1 : 0 }} />
                {[['off', 'OFFENSE', off], ['def', 'DEFENSE', def]].map(([k, label, list]) => (
                  <div className="ag-pos-row" key={k}>
                    <span className="ag-pos-row-label" aria-hidden="true">{label}</span>
                    <div className={`ag-side-panel${side === k ? '' : ' is-idle'}`} style={{ '--n': list.length, '--c': cols, '--o': (cols - list.length) / 2, '--i': at(list, k) }}>
                      {list.map((o, i) => brick(o, i, list, at(list, k)))}
                    </div>
                  </div>
                ))}
              </div>
            </>)
          })()}
          {extra}
        </div>

      </>
  )
  const resumeEl = (
      <>
        {/* CONTINUE: the build or season in progress, right above PLAY (back 11-14, a plain bar: the mode, where it stands) */}
        {resume && (
          <button className="ag-resume ag-resume--top ag-resume--bar" onClick={resume.onClick}>
            <span className="ag-resume-txt">
              <span className="ag-resume-eyebrow">CONTINUE</span>
              <span className="ag-resume-title">{resume.label}</span>
            </span>
            {resume.sub && <span className="ag-resume-sub">{resume.sub}</span>}
            <IconCaret dir="right" size={14} />
          </button>
        )}

      </>
  )
  const poolEl = (
      <>
        <div className="ag-modes" role="radiogroup" aria-label="Player pool">
          {/* soccer's pools: the clubs of the top five leagues, and the World Cup's nations */}
          <ModeCard ucl={isSoccer} title={isSoccer ? SOCCER_POOL.current.label : 'CURRENT'} line={isSoccer ? SOCCER_POOL.current.line : `Today's ${PLURAL[position] ?? ''}`} faces={facesNow} on={pool === 'classic'} onClick={() => pickPool('classic')} />
          <ModeCard gold title={isSoccer ? SOCCER_POOL.alltime.label : 'ALL-TIME'} line={isSoccer ? SOCCER_POOL.alltime.line : `The greatest ${PLURAL[position] ?? ''}`} faces={facesGreat} on={pool === 'all-time'} onClick={() => pickPool('all-time')} />
        </div>

      </>
  )
  const startEl = (
      <>
        <button className={`ag-start${pool === 'all-time' ? ' is-gold' : ''}`} onClick={() => start(pool)}>
          <PlayWord />
          <small>{posShort}, {isSoccer ? SOCCER_POOL[pool === 'all-time' ? 'alltime' : 'current'].label : pool === 'all-time' ? 'ALL-TIME' : 'CURRENT'}</small>
        </button>

      </>
  )

  // the app's PLAY row (owner 12-15): the pool on the left (a tap swaps CURRENT and ALL-TIME), PLAY big in the middle,
  // the player's level on the right
  const poolName = isSoccer ? SOCCER_POOL[pool === 'all-time' ? 'alltime' : 'current'].label : pool === 'all-time' ? 'ALL-TIME' : 'CURRENT'
  const playRowEl = (
    <div className={`apl${pool === 'all-time' ? ' is-gold' : ''}`}>
      <button className="apl-pool" onClick={() => { sfx('tap'); haptic('light'); setSheet('setup') }} aria-label={`${posShort}, ${poolName}. Change the sport, position or players`}>
        <small>{posShort}</small>
        <b>{poolName}</b>
        <span className="apl-swap" aria-hidden="true">CHANGE</span>
      </button>
      <button className="apl-play" onClick={() => start(pool)}><PlayWord /></button>
      <button className="apl-lvl" onClick={() => { sfx('tap'); nav('profile') }} aria-label={`Level ${prog.lvl.level}`}>
        <span className="apl-lvl-ring"><b>{prog.lvl.level}</b></span>
        <small>{prog.lvl.into.toLocaleString()}/{prog.lvl.need.toLocaleString()}</small>
      </button>
    </div>
  )

  // ── The app on a phone: Home v2 (owner 12-15) ────────────────────────────────
  // One calm screen above the tab bar: the player and his coins in one slim row, the featured card (today's player at
  // the position, Players of the Day, the missions), CONTINUE when something is under way, then the MODE plate and PLAY.
  // The mode plate opens the picker: the sports, Quick Build with its position and players, then every other mode as
  // its card. A pick there selects the mode; PLAY opens it exactly as its card does.
  if (compact && IS_APP) {
    const nfl = !isBucket && !isSoccer && !isBaseball
    const catalog = [
      { id: 'quick', title: 'QUICK BUILD', run: () => start(pool) },
      hasFranchise && { id: 'franchise', title: 'FRANCHISE', run: () => frRef.current?.() },
      isBucket && onNbaFranchise && { id: 'nbafr', title: 'FRANCHISE', run: () => nbaRef.current?.() },
      onCareer && !soon?.career && { id: 'career', title: 'CAREER', line: crLine, run: onCareer },
      onAuction && { id: 'auction', title: 'TRAIT AUCTION', line: auLine, run: onAuction },
      nfl && hasCFB && { id: 'cfb', title: 'COLLEGE FOOTBALL', line: 'All FBS schools', run: () => cfbRef.current?.() },
      isBucket && hasCBB && { id: 'cbb', title: 'COLLEGE BASKETBALL', line: 'March Madness', run: () => cbbRef.current?.() },
      isBucket && onBlacktop && { id: 'blacktop', title: 'BLACKTOP', line: btStatus ?? '1v1, 2v2, King of the Hill', run: () => { markSeen('blacktop'); onBlacktop() } },
      !soon?.salary && { id: 'salary', title: 'SALARY CAP', line: `${posShort} · daily grid`, run: () => startRef.current('salarycap') },
      nfl && onFinalDrive && DRILL_LIVE && { id: 'drive', title: 'THE 2M DRILL', line: "Today's drive", run: () => { markSeen('drive'); markSeen('drive-upd'); onFinalDrive() } },
      nfl && !(onFinalDrive && DRILL_LIVE) && onDepthChart && { id: 'depth', title: 'DEPTH CHART', line: 'Mini game', run: onDepthChart },
      ((nfl && !hasFranchise) || isBaseball || isSoccer) && onSquad && !soon?.squad && { id: 'squad', title: 'SQUAD BUILDER', line: sqLine, run: onSquad },
      isBaseball && onSixty && { id: 'sixty', title: 'SIXTY FEET', line: 'Online 1v1 duel', run: onSixty },
    ].filter(Boolean)
    const mode = catalog.find(m => m.id === modeId) ?? catalog[0]
    const sportName = SPORTS.find(s => s.id === sport)?.label ?? 'FOOTBALL'
    const choose = id => { setModeId(id); try { localStorage.setItem(`bap_app_mode_${sport}`, id) } catch {} }
    const openPicker = () => { sfx('tap'); haptic('light'); setPicker(true) }
    const closePicker = () => setPicker(false)
    // a card in the picker: it picks its mode and the picker closes
    const pickAct = id => () => { sfx('tap'); haptic('light'); choose(id); closePicker() }
    const gold = mode.id === 'quick' && pool === 'all-time'
    const modeLine = mode.id === 'quick' ? `${sportName} · ${posShort} · ${poolName}` : `${sportName} · ${String(mode.line ?? '').toUpperCase()}`
    const close = () => setSheet(null)
    // (no "today's player" card: owner 12-15, it made no sense; the first card is the position's own)
    const featured = null
    return (
      <div className={`ag-home ag-home--${sport} ovh-hub ap2${resume ? ' has-resume' : ''}`} ref={homeRef}>
        <div className="ag-home-inner ovh-hub-main">
          <AppTopSlim user={user} />
          <AppHero sport={sport} title={posWord} figure={figureEl} featured={featured} faces={heroFaces} poolTitle={heroPool} online={online} gold={false}
            onSetup={openPicker} onPotd={() => setSheet('potd')} onDaily={() => nav('daily')} />
          {resumeEl}
          <div className={`ap2-go${gold ? ' is-gold' : ''}`}>
            {/* (a long name, COLLEGE BASKETBALL, is set a step smaller; the line under it: ModeLine) */}
            <button className={`ap2-mode${mode.title.length > 16 ? ' is-long' : ''}`} onClick={openPicker} aria-label={`${mode.title}, ${modeLine}. Change the mode`}>
              <b>{mode.title}</b>
              <ModeLine line={modeLine} />
              <IconCaret dir="up" size={14} />
            </button>
            <button className="ap2-play" onClick={() => { sfx('tap'); haptic('medium'); mode.run?.() }}><PlayWord /></button>
          </div>
        </div>
        <BonusBall sport={sport} />
        {picker && createPortal(
          <div className={`ap2-pick ag-home--${sport}${picker === 'kept' ? ' is-kept' : ''}`} role="dialog" aria-modal="true" aria-label="Pick a mode">
            <header className="ap2-pick-head">
              <h2>GAME MODES</h2>
              <button className="ap2-pick-x" onClick={() => { sfx('tap'); closePicker() }} aria-label="Close">
                <IconClose size={18} />
              </button>
            </header>
            <div className="ap2-pick-body">
              <div className={`ag-home ag-home--${sport} ovh-hub aps-sport ap2-sport`} onClickCapture={e => { if (e.target.closest('.ag-sport-btn:not(.is-on):not(.is-soon)')) { try { sessionStorage.setItem('bap_picker_open', '1') } catch {} } }}><SportOnce sport={sport} /></div>
              <div className="ap2-quick-wrap ovh-modes" data-picked={mode.id === 'quick' ? 'quick' : undefined}>
                <button className={`ag-way ag-mc ap2-quick${mode.id === 'quick' ? ' is-picked' : ''}`} onClick={pickAct('quick')}>
                  <span className="ag-mc-head"><b>QUICK BUILD</b><small><span>Build {isBucket || isSoccer || isBaseball ? `a ${posWord.toLowerCase()}` : NFL_PLAYER[position] ?? `a ${posWord.toLowerCase()}`},</span> <span>play a season</span></small></span>
                  <span className="ag-mode-faces ap2-quick-faces" aria-hidden="true">{heroFaces}</span>
                </button>
              </div>
              <div className="ap2-setup">
                <h3 className="aps-h">POSITION</h3>
                <div className={`aps-grid${positions.length === 2 ? ' aps-grid--2' : ''}`}>
                  {positions.map(o => (
                    <button key={o.pos} className={`aps-btn${o.pos === position ? ' is-on' : ''}`} disabled={o.locked} onClick={() => { sfx('tap'); haptic('light'); pick(o.pos) }}>
                      {o.label}{o.locked && (o.soon || o.sub === 'COMING SOON') && <small>SOON</small>}
                    </button>
                  ))}
                </div>
                <h3 className="aps-h">PLAYERS</h3>
                <div className="aps-grid aps-grid--2">
                  {/* (soccer's pool names are long, WORLD CHAMPIONSHIP: a step smaller so they sit inside the key) */}
                  <button className={`aps-btn${isSoccer ? ' aps-btn--long' : ''}${pool === 'classic' ? ' is-on' : ''}`} onClick={() => { sfx('tap'); pickPool('classic') }}>{isSoccer ? SOCCER_POOL.current.label : 'CURRENT'}</button>
                  <button className={`aps-btn is-gold${isSoccer ? ' aps-btn--long' : ''}${pool === 'all-time' ? ' is-on' : ''}`} onClick={() => { sfx('tap'); pickPool('all-time') }}>{isSoccer ? SOCCER_POOL.alltime.label : 'ALL-TIME'}</button>
                </div>
              </div>
              <h3 className="aps-h ap2-more-h">MORE MODES</h3>
              <div className={`ovh-modes ap2-modes ag-home--${sport}`} data-picked={mode.id}>{modesFor(pickAct)}</div>
              <div className="ovh-legal">
                <a className="ag-home-maker-link" href="https://playmkr.net" target="_blank" rel="noopener noreferrer" aria-label="Playmkr, the studio behind Build-A-Player"><img className="ag-home-maker" src="/playmkr.png" alt="Playmkr" width="1272" height="283" loading="lazy" draggable={false} /></a>
                <Disclaimer sport={isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'} />
              </div>
            </div>
          </div>,
          document.body,
        )}
        <HomeSheet open={sheet === 'potd'} onClose={close} title="Players of the Day" className="ovh-sheet--potd">
          <BoardOnce />
        </HomeSheet>
        <Tutorial onGuided={() => onStart('classic', isBaseball ? 'bat' : isSoccer ? 'st' : isBucket ? 'guard' : 'qb')} />
      </div>
    )
  }

  // ── Phones: the hub (app overhaul, owner 12-02) ─────────────────────────────
  // One screen above the dock: the HUD, the sports, the stage (its corner buttons: the Daily drop, the Builder Pass,
  // the day's top five), the pool, PLAY and the modes on a rail that swipes. Every mode is also in ALL MODES (a sheet).
  if (compact) {
    const go = (id, fn) => () => { markSeen(id); fn?.() }
    // the rail: the same modes in the same order as MORE WAYS TO PLAY (the All modes sheet and the website's Home)
    const railCareer = onCareer && (
      <ModeArt key="career" small kind="career" tone="career" title="CAREER" tag={sport === 'nfl' || sport === 'bucket' ? 'NOW WITH ERAS' : null} tagCls={sport === 'nfl' || sport === 'bucket' ? 'ag-mc-tag--eras' : ''} line={crLine} color={career?.fit?.color} onClick={onCareer} soon={!!soon?.career}>
        <Rafters career={career} sport={isSoccer || isBaseball ? sport : undefined} />
      </ModeArt>
    )
    const railAuction = onAuction && <AuctionCard key="auction" small rail line={auLine} live={auHere} onClick={onAuction} />
    const railSalary = (
      <button key="salary" className="ag-way ag-mc ag-mc--salary ag-way--quick is-small" onClick={() => startRef.current('salarycap')}>
        <span className="ag-mc-head"><b>SALARY CAP</b><small>Daily grid</small></span>
        <span className="ag-mc-shot" aria-hidden="true"><img src={`/modes/${sp}-salary.webp`} alt="" loading="lazy" decoding="async" draggable={false} /></span>
      </button>
    )
    const railDrill = !isBucket && (onFinalDrive && DRILL_LIVE
      ? <ModeArt key="drive" small kind="quick" tone="drive" title="THE 2M DRILL" tag="UPDATED" line="Today's drive" onClick={go('drive-upd', onFinalDrive)}><DriveArt /></ModeArt>
      : onDepthChart && <ModeArt key="depth" small kind="quick" tone="depth" title="DEPTH CHART" line="Mini game" onClick={onDepthChart}><DepthArt /></ModeArt>)
    const rail = isBaseball ? [
      railCareer,
      railAuction,
      <ModeArt key="salary" small kind="quick" tone="salary" title="SALARY CAP" line="Daily grid" onClick={() => startRef.current('salarycap')} soon={!!soon?.salary}><BaseballFees /></ModeArt>,
      onSquad && <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={onSquad} soon={!!soon?.squad}><Diamond /></ModeArt>,
      onSixty && <ModeArt key="sixty" small kind="blacktop" tone="sixty" title="SIXTY FEET" dot={false} line="Online 1v1 duel" onClick={onSixty}><SixtyArt /></ModeArt>,
    ] : isSoccer ? [
      railCareer,
      railAuction,
      <ModeArt key="salary" small kind="quick" tone="salary" title="SALARY CAP" line="Daily grid" onClick={() => startRef.current('salarycap')} soon={!!soon?.salary}><Fees /></ModeArt>,
      onSquad && <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={onSquad} soon={!!soon?.squad}><Formation /></ModeArt>,
    ] : isBucket ? [
      railCareer,
      railAuction,
      onBlacktop && (
        <ModeArt key="bt" small kind="blacktop" tone="blacktop" title="BLACKTOP" dot={false} tag="UPDATED" line={btLine} live={btLive ? 0 : here.blacktop} onClick={go('blacktop', onBlacktop)}>
          <img className="ag-mc-court" src="/courts/thumbs/ct-blacktop.webp" alt="" loading="lazy" decoding="async" draggable={false} />
          <span className="ag-paint" aria-hidden="true"><b>1V1</b><b>2V2</b><b>KOTH</b></span>
        </ModeArt>
      ),
      railSalary,
      hasCBB && <CBBCard key="cbb" small onClick={() => cbbRef.current?.()} />,
      onNbaFranchise && <NbaFranchiseCard key="nfr" onClick={() => nbaRef.current?.()} />,
    ] : hasFranchise ? [
      railCareer,
      railAuction,
      railSalary,
      railDrill,
      hasCFB && <CFBCard key="cfb" small onClick={() => cfbRef.current?.()} />,
      <FranchiseCard key="fr" onClick={() => frRef.current?.()} />,
    ] : [
      railCareer,
      railAuction,
      railSalary,
      railDrill,
      hasCFB && <CFBCard key="cfb" small onClick={() => cfbRef.current?.()} />,
      onSquad && <ModeArt key="squad" small kind="squad" tone="squad" title="SQUAD BUILDER" line={sqLine} onClick={onSquad}><TeamRow /></ModeArt>,
    ]
    const close = () => setSheet(null)
    return (
      <div className={`ag-home ag-home--${sport} ovh-hub${resume ? ' has-resume' : ''}`} ref={homeRef}>
        <div className="ag-home-inner ovh-hub-main">
          {IS_APP ? <AppTop user={user} /> : (
            <>
              <HudOnce user={user} />
              <div className="ag-brand"><img src="/bap-mark.webp" alt="Build-A-Player" className="ag-brand-mark" draggable={false} /></div>
            </>
          )}
          {!IS_APP && <SportOnce sport={sport} />}
          {stageEl(IS_APP
            ? null
            : (
              <>
                <div className="ovh-sides ovh-sides--l"><DropButton /></div>
                <div className="ovh-sides ovh-sides--r"><PassRing /><PotdButton onClick={() => setSheet('potd')} /></div>
              </>
            ))}
          {resumeEl}
          {IS_APP ? playRowEl : <>{poolEl}{startEl}</>}
          <section className="ovh-rail-wrap" aria-label="More ways to play">
            <div className="ovh-rail-head">
              <h2>MORE WAYS TO PLAY</h2>
              <button className="ovh-rail-all" onClick={() => { sfx('tap'); setSheet('modes') }}>ALL MODES <IconCaret dir="right" size={12} /></button>
            </div>
            <div className="ovh-rail">{rail}</div>
          </section>
        </div>
        {/* the website on a phone: under the hub, as before (the ad, the pass and Pro, the day's top five, the footer) */}
        {!IS_APP && (
          <div className="ovh-hub-more">
            <div key={`home-ad-${sport}`} className="ag-home-ad ag-home-ad--pair">
              <div id="ramp-cntr1-home" className="ag-home-ad-slot" />
            </div>
            <PromosOnce />
            <BoardOnce />
            {APP_STORE_URL && (
              <div className="ag-getapp">
                <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Download on the App Store">
                  <img src="/badges/app-store.svg" alt="Download on the App Store" width="150" height="50" />
                </a>
              </div>
            )}
            {footer && <div className="ag-home-site">{footer}</div>}
          </div>
        )}
        <BonusBall sport={sport} />
        {/* the app: the sport, the position and the players live behind the PLAY row's left plate (owner 12-15: a
            simpler Home, nothing taken away) */}
        {IS_APP && (
          <HomeSheet open={sheet === 'setup'} onClose={close} title="Setup" className="ovh-sheet--setup">
            <div className="aps">
              <h3 className="aps-h">SPORT</h3>
              {/* (in Home's own classes, so the switch wears Home's tiles and figures) */}
              <div className={`ag-home ag-home--${sport} ovh-hub aps-sport`}><SportOnce sport={sport} /></div>
              <h3 className="aps-h">POSITION</h3>
              <div className="aps-grid">
                {positions.map(o => (
                  <button key={o.pos} className={`aps-btn${o.pos === position ? ' is-on' : ''}`} disabled={o.locked} onClick={() => { sfx('tap'); haptic('light'); pick(o.pos) }}>
                    {o.label}{o.locked && (o.soon || o.sub === 'COMING SOON') && <small>SOON</small>}
                  </button>
                ))}
              </div>
              <h3 className="aps-h">PLAYERS</h3>
              <div className="aps-grid aps-grid--2">
                <button className={`aps-btn${pool === 'classic' ? ' is-on' : ''}`} onClick={() => { sfx('tap'); pickPool('classic') }}>{isSoccer ? SOCCER_POOL.current.label : 'CURRENT'}</button>
                <button className={`aps-btn is-gold${pool === 'all-time' ? ' is-on' : ''}`} onClick={() => { sfx('tap'); pickPool('all-time') }}>{isSoccer ? SOCCER_POOL.alltime.label : 'ALL-TIME'}</button>
              </div>
              <button className="ag-btn aps-done" onClick={() => { sfx('tap'); close() }}>DONE</button>
            </div>
          </HomeSheet>
        )}
        <HomeSheet open={sheet === 'modes'} onClose={close} title="All modes" className="ovh-sheet--modes">
          <div className={`ovh-modes ag-home--${sport}`} onClick={e => { if (e.target.closest('button')) close() }}>{modes}</div>
          {IS_APP && (
            <div className="ovh-legal">
              <a className="ag-home-maker-link" href="https://playmkr.net" target="_blank" rel="noopener noreferrer" aria-label="Playmkr, the studio behind Build-A-Player"><img className="ag-home-maker" src="/playmkr.png" alt="Playmkr" width="1272" height="283" loading="lazy" draggable={false} /></a>
              <Disclaimer sport={isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'} />
            </div>
          )}
        </HomeSheet>
        <HomeSheet open={sheet === 'potd'} onClose={close} title="Players of the Day" className="ovh-sheet--potd">
          <BoardOnce />
        </HomeSheet>
        <Tutorial onGuided={() => onStart('classic', isBaseball ? 'bat' : isSoccer ? 'st' : isBucket ? 'guard' : 'qb')} />
      </div>
    )
  }

  return (
    <div className={`ag-home ag-home--${sport}`} ref={homeRef}>
      <div className="ag-home-inner">
        <HudOnce user={user} />
        {/* (the website's Home: the goat lockup in every sport, owner 12-16) */}
        {goatLock ? <div className="ag-brand ag-brand--goat"><GoatLockup name={isBucket ? 'Build-A-Bucket' : 'Build A Player'} /></div> : (
        <div className="ag-brand">
          <img src="/bap-mark.webp" alt="" className="ag-brand-mark" draggable={false} />
          {/* (the app: no text wordmark on Home, the mark in the bar is enough: owner 11-27) */}
          {!IS_APP && (
            <div className="ag-wordmark">
              <Wordmark tail={isBucket ? <><i className="wm-cb">B</i><HoopU />CKET</> : null} />
            </div>
          )}
        </div>
        )}

        <div className="ag-sport-wrap">
          <h2 className="ag-sport-label">PICK YOUR SPORT</h2>
          <SportOnce sport={sport} />
        </div>

        {stageEl()}

        {resumeEl}

        {poolEl}

        {startEl}

        {waysDrop ? <WaysDrop sport={sport} modes={wayModes()} cards={modes} playWord={<PlayWord />} /> : modes}

        {/* website: an ad under the mode cards, above the Builder Pass: the full width, no margins of its own (collapses when there's none) */}
        {!IS_APP && (
          <div key={`home-ad-${sport}`} className="ag-home-ad ag-home-ad--pair">
            <div id="ramp-cntr1-home" className="ag-home-ad-slot" />
            {HOME_AD_PAIR && <div id="ramp-cntr1-home-2" className="ag-home-ad-slot" />}
          </div>
        )}

        <PromosOnce />

        <BoardOnce />


      </div>
      {/* website: get the app (the official badge; hidden until the App Store link is set) */}
      {!IS_APP && APP_STORE_URL && (
        <div className="ag-getapp">
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Download on the App Store">
            <img src="/badges/app-store.svg" alt="Download on the App Store" width="150" height="50" />
          </a>
        </div>
      )}
      {footer && <div className="ag-home-site">{footer}</div>}
      {/* the app has no site footer: the maker's logo and the fan-project line on their own */}
      {IS_APP && <a className="ag-home-maker-link" href="https://playmkr.net" target="_blank" rel="noopener noreferrer" aria-label="Playmkr, the studio behind Build-A-Player"><img className="ag-home-maker" src="/playmkr.png" alt="Playmkr" width="1272" height="283" loading="lazy" draggable={false} /></a>}
      {IS_APP && <Disclaimer sport={isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'} />}
      <Tutorial onGuided={() => onStart('classic', isBaseball ? 'bat' : isSoccer ? 'st' : isBucket ? 'guard' : 'qb')} />
    </div>
  )
}
