import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { APP_BADGE_URL as APP_STORE_URL } from '../../lib/storeLinks'
import { POS_OPTIONS, SPLASH_ATTRS } from '../SplashScreen'
import { getUsername } from '../../lib/discord'
import { useProgress, fetchPlayersOfDay, cachedPlayersOfDay, myToday, POTD_COINS, tierFor } from '../../lib/progress'
import { sfx } from '../../lib/juice'
import Tutorial, { startTutorial } from './Tutorial'
import { IS_APP } from '../../lib/platform'
import Disclaimer from '../Disclaimer'
import { rampAdd } from '../../lib/ads'
import { NameTag } from './NameTag'
import { usePresence, fmtCount, crowd } from '../../lib/presence'
import { CoinPill } from './AppShop'
import { switchSport, SPORTS } from './AppHome'
import { prefetchSports, rootGen } from '../../lib/sportSwitch'
import { SOCCER_POOL } from '../../lib/soccerUi'
import { BASEBALL_POS } from '../../lib/baseballUi'
import './home-classic.css'

// Classic Home (Settings → Classic Home, lib/homeLook.js): the game's first Home, as it was in June 2026 (commit
// 674cf31f, the "UI polish" release of Jun 26): the big BUILD-A-PLAYER over a faint figure on the night with its
// glow and yard lines, the trait tags floating round him on a computer, SPIN THE WHEEL · BUILD YOUR QB, and the two
// mode cards. Today's game inside it: the sports, the positions, every mode, the build waiting to be picked up, the
// coins, the menu, Players of the Day, the website's ad and footer. Same props as AppHome, so every key goes where
// today's goes. Its spin screen is the classic one too (lib/classicSpin.js).
// Styling: home-classic.css, everything under .cl-home, so nothing reaches today's Home.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const openMenu = () => window.dispatchEvent(new CustomEvent('bap:menu'))
// the website on a desktop-width screen: the home ad is a pair of boxes
const HOME_AD_PAIR = !IS_APP && typeof matchMedia === 'function' && matchMedia('(min-width: 769px)').matches
// the entrance plays once a page load (the title down, the figure up, the tags, then the cards), then it's just there
let shown = false
let homeScroll = 0, homeScrollAt = 0

// the faint figure: the position's own silhouette (public/ghost)
const GHOST = { qb: 'qb', rb: 'rb', wr: 'wr', te: 'te', ol: 'ol', dl: 'dl', lb: 'lb', db: 'db', k: 'k', guard: 'bkt', big: 'bkt', st: 'st', bat: 'bkt', pit: 'bkt' }
const NFL_ORDER = ['qb', 'rb', 'wr', 'te', 'ol', 'dl', 'lb', 'db', 'k']
const PLURAL = { bat: 'HITTERS', pit: 'PITCHERS', qb: 'QBS', rb: 'RBS', wr: 'WRS', te: 'TES', db: 'DBS', dl: 'DLS', lb: 'LBS', ol: 'LINEMEN', k: 'KICKERS', guard: 'GUARDS', big: 'BIGS' }
// basketball's and soccer's tags (football's are SplashScreen's, the ones Home has always floated)
const BUCKET_ATTRS = ['Shooting', 'Finishing', 'Playmaking', 'Defense', 'Rebounding', 'Athleticism', 'Size', 'IQ']
const SOCCER_ATTRS = ['Finishing', 'Pace', 'Dribbling', 'Strength', 'Heading', 'Movement', 'Composure', 'Link-up']
const TAG_COLS = ['#f87171', '#60a5fa', '#fb923c', '#e879f9', '#34d399', '#a78bfa', '#fbbf24', '#2dd4bf', '#38bdf8']
// June's orbit: where each tag sits round the figure (angle, distance)
const ORBIT = [[-35, 1.32], [55, 1.3], [15, 1.28], [210, 1.31], [-130, 1.3], [-70, 1.29], [100, 1.32], [-160, 1.28], [80, 1.31]]

function Arrow() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  )
}
function Grid() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      {[3, 10, 17].flatMap(y => [3, 10, 17].map(x => <rect key={`${x}-${y}`} x={x} y={y} width="4.5" height="4.5" rx="1" fill="currentColor" />))}
    </svg>
  )
}

// players online right now (lib/presence.js); nothing until a real count is in
function Online() {
  const real = crowd(usePresence()?.total ?? 0)
  if (!real) return null
  return <span className="cl-online">{fmtCount(real + 100)} online</span>   // (no live dot: owner 12-19)
}

// Players of the Day: the five with the most XP today (the board that pays at midnight ET)
function PlayersOfDay() {
  const p = useProgress()
  const [rows, setRows] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    const get = (first = false) => ((first && cachedPlayersOfDay()) || fetchPlayersOfDay()).then(r => { if (!live) return; setFailed(!!r.error); if (!r.error) setRows(r.rows) })
    get(true)
    const id = setInterval(get, 120000)
    return () => { live = false; clearInterval(id) }
  }, [])
  const me = p.user?.id
  const t = myToday()
  return (
    <section className="cl-potd" aria-label="Players of the Day">
      <div className="cl-potd-head">
        <b>PLAYERS OF THE DAY</b>
        <small>Top {POTD_COINS.length} at midnight ET win {POTD_COINS.map(n => n.toLocaleString()).join(' / ')} coins</small>
      </div>
      {!rows ? <p className="cl-potd-note">{failed ? "Today's board didn't load. It'll try again in a minute." : 'Loading the board…'}</p>
        : rows.length ? (
          <ol className="cl-potd-list">
            {rows.map((r, i) => (
              <li key={r.id} className={r.id === me ? 'is-me' : ''}>
                <span className="cl-potd-rank">{i + 1}</span>
                <span className="cl-potd-name"><NameTag name={r.username} cos={r.cos} uid={r.id} self={r.id === me} /></span>
                <span className="cl-potd-xp"><b>{(r.cos.today.xp ?? 0).toLocaleString()}</b> XP</span>
              </li>
            ))}
          </ol>
        ) : <p className="cl-potd-note">Nobody on the board yet. Play anything today to take #1.</p>}
      {rows && !rows.some(r => r.id === me) && (
        <p className="cl-potd-note">{me ? <>{getUsername(p.user) || 'Guest'} today: <b>{t.xp.toLocaleString()} XP</b>, {t.g} {t.g === 1 ? 'game' : 'games'}</> : 'Sign in to get on the board.'}</p>
      )}
    </section>
  )
}

// one of the other modes: a wide banner, the way The Depth Chart and Build-A-Bucket sat under the cards in the summer
function Way({ tone, title, sub, live = 0, onClick }) {
  return (
    <button type="button" className={`cl-way cl-way--${tone}`} onClick={() => { sfx('tap'); onClick() }}>
      <span className="cl-way-title">{title}</span>
      <span className="cl-way-sub">{sub}</span>
      {live > 0 && <span className="cl-way-live"><i aria-hidden="true" />{fmtCount(live)} PLAYING</span>}
    </button>
  )
}

export default function AppHomeClassic({ sport = 'nfl', onStart, onDepthChart, onFinalDrive = null, onBlacktop, blacktop, onSquad: onSquadIn, squad = null, onAuction, onCareer: onCareerIn, career = null, onSixty = null, resume = null, user, footer = null, soon = null, onCFB = null, onCBB = null, onFranchise = null, onNbaFranchise = null }) {
  const onSquad = soon?.squad ? null : onSquadIn, onCareer = soon?.career ? null : onCareerIn
  const prog = useProgress()
  const here = usePresence()?.areas ?? {}
  const isBucket = sport === 'bucket', isSoccer = sport === 'soccer', isBaseball = sport === 'baseball'
  const nfl = !isBucket && !isSoccer && !isBaseball
  const storeKey = isBaseball ? 'baseballPosition' : isSoccer ? 'soccerPosition' : isBucket ? 'bucketPosition' : 'lastPosition'
  const positions = isBaseball ? ['bat', 'pit'].map(p => ({ pos: p, label: BASEBALL_POS[p].label }))
    : isSoccer ? [{ pos: 'st', label: 'ST' }]
    : isBucket ? [{ pos: 'guard', label: 'GUARD' }, { pos: 'big', label: 'BIG' }]
    : NFL_ORDER.map(p => POS_OPTIONS.find(o => o.pos === p)).filter(o => o && !o.disabled).map(o => ({ pos: o.pos, label: o.label }))
  const [position, setPosition] = useState(() => {
    let saved = null
    try { saved = localStorage.getItem(storeKey) } catch {}
    return positions.some(o => o.pos === saved) ? saved : positions[0].pos
  })
  const pick = pos => { if (pos === position) return; sfx('swap'); setPosition(pos); try { localStorage.setItem(storeKey, pos) } catch {} }
  const start = mode => { sfx('tap'); try { localStorage.setItem(storeKey, position) } catch {}; onStart(mode, position) }

  // the entrance (once a page load; at once with Reduce Motion)
  const [phase, setPhase] = useState(() => (shown || document.documentElement.classList.contains('bap-reduce-motion') ? 3 : 0))
  useEffect(() => {
    if (phase === 3) { shown = true; return }
    const ts = [setTimeout(() => setPhase(1), 80), setTimeout(() => setPhase(2), 420), setTimeout(() => { setPhase(3); shown = true }, 800)]
    return () => ts.forEach(clearTimeout)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  // back from a mode, Home opens where it was left (a reload or a sport switch starts at the top)
  const homeRef = useRef(null)
  useLayoutEffect(() => {
    const el = homeRef.current
    if (homeScrollAt === rootGen() && homeScroll > 0) el.scrollTop = homeScroll
    prefetchSports()
    const save = () => { homeScroll = el.scrollTop; homeScrollAt = rootGen() }
    el.addEventListener('scroll', save, { passive: true })
    return () => el.removeEventListener('scroll', save)
  }, [])

  // the website: the in-page ad pair under the modes (computers only, never in the app or ad-free)
  useEffect(() => {
    if (IS_APP || !HOME_AD_PAIR || document.documentElement.classList.contains('ads-hidden')) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-home' }, { type: 'standard_iab_cntr1', selectorId: 'ramp-cntr1-home-2' }])
  }, [sport])

  const name = getUsername(user)
  const posWord = isBaseball ? (position === 'pit' ? 'PITCHER' : 'HITTER') : isSoccer ? 'STRIKER' : isBucket ? position.toUpperCase() : position.toUpperCase()
  const tags = (nfl ? (SPLASH_ATTRS[position] ?? []).map(a => a.label) : isBucket ? BUCKET_ATTRS : isSoccer ? SOCCER_ATTRS : []).slice(0, ORBIT.length)
  const ol = prog.stats?.online ?? { rating: 800, played: 0 }
  const btLive = !!blacktop && blacktop.phase !== 'idle'
  const sqBuilt = squad ? squad.slots.filter(s => s.build).length : 0
  const crSub = !career ? (isSoccer ? 'Academy to the Ballon d\'Or' : isBaseball ? 'Draft day to Cooperstown' : 'Draft day to the Hall of Fame')
    : career.phase === 'retired' ? `Retired after ${career.seasons.length}`
    : career.phase === 'draft' ? (career.sport === 'soccer' ? 'Academy trials' : 'Draft day')
    : career.phase === 'hs' ? 'In high school' : career.phase === 'college' ? 'In college'
    : `${career.pos === 'big' ? 'BIG' : career.pos === 'guard' ? 'GUARD' : String(career.pos ?? '').toUpperCase()}, year ${career.year + 1}${career.fit?.name ? `, ${career.fit.name}` : ''}`

  // every other mode, the sport's own (the same ones today's Home shows)
  const ways = [
    onCareer && { tone: 'career', title: 'CAREER', sub: crSub, onClick: onCareer },
    onAuction && { tone: 'auction', title: 'TRAIT AUCTION', sub: ol.played ? `Online, ${tierFor(ol.rating)[1]} ${ol.rating}` : 'Online, 2–3 bidders, $20 each', live: here.auction ?? 0, onClick: onAuction },
    isBucket && onBlacktop && { tone: 'blacktop', title: 'BLACKTOP', sub: btLive ? (blacktop.phase === 'queue' ? 'In the lobby' : blacktop.phase === 'build' ? 'Building' : 'Game on') : '1v1, 2v2, King of the Hill', live: btLive ? 0 : here.blacktop ?? 0, onClick: onBlacktop },
    !soon?.salary && { tone: 'salary', title: 'SALARY CAP', sub: 'Daily grid', onClick: () => start('salarycap') },
    nfl && onFinalDrive && { tone: 'drive', title: 'THE 2M DRILL', sub: "Today's drive", onClick: onFinalDrive },
    nfl && onDepthChart && { tone: 'depth', title: 'THE DEPTH CHART', sub: 'Mini game', onClick: onDepthChart },
    nfl && onCFB && { tone: 'college', title: 'COLLEGE FOOTBALL', sub: 'All top-division schools', onClick: onCFB },
    isBucket && onCBB && { tone: 'college', title: 'COLLEGE BASKETBALL', sub: 'March Madness', onClick: onCBB },
    nfl && onFranchise && { tone: 'franchise', title: 'FRANCHISE', sub: 'Run a team', onClick: onFranchise },
    isBucket && onNbaFranchise && { tone: 'franchise', title: 'FRANCHISE', sub: 'Run a team', onClick: onNbaFranchise },
    onSquad && !(nfl && onFranchise) && { tone: 'squad', title: 'SQUAD BUILDER', sub: !squad ? 'Build the whole team' : squad.phase === 'build' ? `Building, ${sqBuilt} of ${squad.slots.length}` : squad.team ? 'Ready to play' : 'Needs a team', onClick: onSquad },
    onSixty && { tone: 'blacktop', title: 'SIXTY FEET', sub: 'Online 1v1 duel', onClick: onSixty },
  ].filter(Boolean)

  const sportName = isBucket ? 'BUCKET' : 'PLAYER'
  const disclaimer = isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'

  return (
    <div className={`ag-home cl-home cl-home--${sport} cl-phase-${phase}`} ref={homeRef}>
      <div className="cl-night" aria-hidden="true">
        <div className="cl-glow" />
        <div className="cl-yards">{Array.from({ length: 7 }, (_, i) => <i key={i} style={{ transitionDelay: `${600 + i * 60}ms` }} />)}</div>
      </div>

      {/* the top: the player, coins, the sports, the menu */}
      <header className="cl-top">
        <button type="button" className="cl-me" onClick={() => nav('profile')}>
          <span className="cl-me-av" aria-hidden="true">{(name || 'G').slice(0, 1).toUpperCase()}</span>
          <span className="cl-me-name">{name ? <NameTag self name={name} /> : 'Guest'}</span>
          <span className="cl-me-lv">LV {prog.lvl?.level ?? 1}</span>
        </button>
        <nav className="cl-sports" aria-label="Sport">
          {SPORTS.map(({ id, label, soon: locked, open }) => {
            const off = locked && !open && sport !== id
            return (
              <span key={id} className="cl-sport-wrap">
                {off && <small className="cl-soon">COMING SOON</small>}
                <button type="button" className={`cl-sport${sport === id ? ' is-on' : ''}${off ? ' is-off' : ''}`} aria-pressed={sport === id} disabled={off}
                  onClick={() => { if (sport !== id && !off) { sfx('swap'); switchSport(id) } }}>{label}</button>
              </span>
            )
          })}
        </nav>
        <div className="cl-keys">
          <CoinPill className="cl-coins" />
          <button type="button" className="cl-menu" onClick={openMenu} aria-label="Settings and more"><Grid /></button>
        </div>
      </header>

      <main className="cl-stage">
        <h1 className="cl-title">BUILD<em>-A-</em>{sportName}</h1>

        {positions.length > 1 && (
          <div className={`cl-pos cl-pos--${positions.length}`} role="tablist" aria-label="Position">
            {positions.map(o => (
              <button key={o.pos} type="button" role="tab" aria-selected={o.pos === position} className={o.pos === position ? 'is-on' : ''} onClick={() => pick(o.pos)}>{o.label}</button>
            ))}
          </div>
        )}

        <div className="cl-figure-box">
          <div className="cl-figure" key={position}>
            <img src={`/ghost/${GHOST[position] ?? 'qb'}-480.webp`} alt="" draggable={false} />
            <span className="cl-floor" aria-hidden="true" />
          </div>
          {/* the trait tags floating round him (computers; June hid them on a phone too) */}
          <div className="cl-tags" aria-hidden="true">
            {tags.map((t, i) => {
              const [ang, d] = ORBIT[i]
              const x = 50 + d * 34 * Math.cos(ang * Math.PI / 180), y = 48 + d * 30 * Math.sin(ang * Math.PI / 180)
              const col = TAG_COLS[i % TAG_COLS.length]
              return <span key={`${position}-${t}`} className="cl-tag" style={{ left: `${x}%`, top: `${y}%`, color: col, borderColor: col, transitionDelay: `${300 + Math.abs(ang) % 400}ms` }}><i style={{ background: col }} />{t}</span>
            })}
          </div>
          <Online />
        </div>

        <div className="cl-foot">
          <div className="cl-tagline">Spin the wheel · Build your {posWord}</div>
          {resume && (
            <button type="button" className="cl-resume" onClick={() => { sfx('tap'); resume.onClick() }}>
              <span>CONTINUE</span><b>{resume.label}</b><Arrow />
            </button>
          )}
          <div className="cl-modes">
            <button type="button" className="cl-mode cl-mode--now" onClick={() => start('classic')}>
              <span className={`cl-mode-title${isSoccer ? ' is-long' : ''}`}>{isSoccer ? SOCCER_POOL.current.label : 'CURRENT'}</span>
              <span className="cl-mode-badge">{isSoccer ? '36 clubs' : `Current ${PLURAL[position] ?? ''}`}</span>
              <span className="cl-mode-cta">START DRAFTING <Arrow /></span>
            </button>
            <button type="button" className="cl-mode cl-mode--greats" onClick={() => start('all-time')}>
              <span className={`cl-mode-title${isSoccer ? ' is-long' : ''}`}>{isSoccer ? SOCCER_POOL.alltime.label : 'ALL-TIME'}</span>
              <span className="cl-mode-badge">{isSoccer ? '48 nations' : 'Draft the Greats'}</span>
              <span className="cl-mode-cta">START DRAFTING <Arrow /></span>
            </button>
          </div>
          {!IS_APP && <button type="button" className="cl-howto" onClick={() => { sfx('tap'); startTutorial() }}>HOW TO PLAY</button>}
        </div>
      </main>

      {/* the rest of the game, under the fold */}
      <section className="cl-more" aria-label="More ways to play">
        <h2 className="cl-more-label">More ways to play</h2>
        <div className="cl-ways">
          {ways.map(w => <Way key={w.title + w.tone} {...w} />)}
        </div>
        {!IS_APP && HOME_AD_PAIR && (
          <div key={`home-ad-${sport}`} className="ag-home-ad ag-home-ad--pair cl-ad">
            <div id="ramp-cntr1-home" className="ag-home-ad-slot" />
            <div id="ramp-cntr1-home-2" className="ag-home-ad-slot" />
          </div>
        )}
        <PlayersOfDay />
      </section>

      {!IS_APP && APP_STORE_URL && (
        <div className="cl-getapp">
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" aria-label="Download on the App Store">
            <img src="/badges/app-store.svg" alt="Download on the App Store" width="150" height="50" />
          </a>
        </div>
      )}
      <Disclaimer sport={disclaimer} className="cl-disclaimer" />
      {footer && <div className="ag-home-site">{footer}</div>}
      {IS_APP && <a className="ag-home-maker-link" href="https://playmkr.net" target="_blank" rel="noopener noreferrer" aria-label="Playmkr, the studio behind Build-A-Player"><img className="ag-home-maker" src="/playmkr.png" alt="Playmkr" width="1272" height="283" loading="lazy" draggable={false} /></a>}
      <Tutorial onGuided={() => onStart('classic', isBaseball ? 'bat' : isSoccer ? 'st' : isBucket ? 'guard' : 'qb')} />
    </div>
  )
}
