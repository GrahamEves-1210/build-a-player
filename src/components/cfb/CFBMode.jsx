import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import SpinScreen, { setGradesHidden, gradesHiddenNow } from '../SpinScreen'
import Silhouette from '../Silhouette'
import ReportCard from '../ReportCard'
import TeamPickerModal from '../TeamPickerModal'
import CustomRatingsModal from '../CustomRatingsModal'
import SiteFeatures from '../SiteFeatures'
import SiteFooter from '../SiteFooter'
import Disclaimer from '../Disclaimer'
import { TYPES, ATTR, CATEGORIES } from '../../data/qbs'
import { RB_TYPES, RB_ATTR } from '../../data/rbs'
import { WR_TYPES, WR_ATTR, WR_CATEGORIES } from '../../data/wrs'
import { TE_TYPES, TE_ATTR, TE_CATEGORIES } from '../../data/tes'
import { DL_TYPES, DL_ATTR, DL_CATEGORIES } from '../../data/dls'
import { DB_TYPES, DB_ATTR, DB_CATEGORIES } from '../../data/dbs'
import { LB_TYPES, LB_ATTR, LB_CATEGORIES } from '../../data/lbs'
import { OL_TYPES, OL_ATTR, OL_CATEGORIES } from '../../data/ols'
import { collegeHint } from '../../lib/teamHint'
import { HEADSHOT_BASE, calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDL, calcOVRDB, calcOVRLB, calcOVROL, getArchetype, getArchetypeRB, getArchetypeWR, getArchetypeTE, getArchetypeDL, getArchetypeDB, getArchetypeLB, getArchetypeOL } from '../../utils/simulation'
import { collegeOVR } from '../../utils/cfbOvr'
import { useDropMode, useDropSheet, DropBar, DropSheet, BuildComplete } from '../app/AppBuildTray'
import { IconClose, IconPlay, IconSpin, IconArrow } from '../app/icons'
import { IconChevron } from '../Navbar'
import { collegeArch } from '../../lib/collegeArch'
import { TW_TYPES, TW_ATTR, TW_LABEL, TW_DB_ONLY, dbBuildOf, collegeDefense, collegePoints, twoWayDefOpt } from '../../lib/twoWay'
// (the reload's build page is gone back to once a page load: lib/buildSave.js)
const resumedAtLoad = {}
import { NavMe, NavKeys } from '../NavHud'
import { IS_APP } from '../../lib/platform'
import { sfx } from '../../lib/juice'
import { owns } from '../../lib/progress'
import { getUsername } from '../../lib/discord'
import { loadCFB, loadCFBLegends } from '../../lib/cfbLoad'
import { CFB_POS, CFB_POOLS, SPOT_LABEL, spotOf, poolOf, classLabel, cfbLogo, cfbLogoDark, confLogo, loadProgress, saveProgress, saveSeasonLocal, seasonsLocal, summaryOf, seasonEvent, photoLookup, seasonData } from './cfbShared'
import { barAt, offersFor, moreOffers, cardFor, stockOf, collegeStars } from './cfbRecruit'
import { Stars, OfferBoard, CommitBar } from './CFBOffers'
import CFBSimPage from './CFBSimPage'
import CFBDraft from './CFBDraft'
import CFBOffseason from './CFBOffseason'
import CFBCareerStats, { seasonEntry, careerOf } from './CFBCareerStats'
import { CLASSES, CLASS_NAME, classAt, seasonsFrom, canDeclare, canComeBack, isUnder, classAge, draftAge, upgradePoints, backupSeason } from './cfbClass'
import { randomName } from '../../lib/playerNames'
import './cfb.css'
import { buildPageAtLoad, markBuildPage } from '../../lib/buildSave'
import Wordmark from '../Wordmark'
import '../app/ovh-modes.css'
import { usePhoneFit } from '../app/ovh-modes/fit'

// ── College Football: a mode inside football (MORE WAYS TO PLAY). Its own screens: the position
// pick, the build (football's spin, figure, chips, report card, OVR, footer and Sandbox, on college
// rosters: a CONFERENCE wheel, then a starter from it), and the season (CFBSimPage), from which a
// build can ENTER THE NFL DRAFT as a new Career (CFBDraft), RETURN TO SCHOOL for another season or
// TRANSFER and play one somewhere else.
// CLASS YEARS (the owner, 2026-11-11; cfbClass.js): he starts as a freshman, sophomore, junior or senior (the
// switch under his name on the offers) and plays from that class to the draft, a freshman up to four seasons, a
// senior one. Every season earns one to three upgrade points, spent on his traits in the offseason (CFBOffseason)
// on the way to the next one. The draft opens after his junior season; a senior can't come back. An underclassman
// who signs where the starter grades out better sits behind him that year. Everything here,
// the rosters and the sim included, loads only when the mode opens (App.jsx: lazy).
// Current / All-Time (the switch on the first screen, cfbShared CFB_POOLS): All-Time deals each school's legends
// (data/cfb-legends.js) in place of this season's rosters. Only the wheels change: the offers, the season against
// today's schools, the portal and the draft are the same, and the seasons it plays are tagged All-Time
const POS = {
  qb: { types: TYPES, attr: ATTR, cats: CATEGORIES, flags: {}, ovr: (b, t) => collegeOVR(calcOVR(b, t)), arch: collegeArch(getArchetype) },
  wr: { types: WR_TYPES, attr: WR_ATTR, cats: WR_CATEGORIES, flags: { isWR: true }, ovr: (b, t) => collegeOVR(calcOVRWR(b, t)), arch: collegeArch(getArchetypeWR) },
  rb: { types: RB_TYPES, attr: RB_ATTR, cats: undefined, flags: { isRB: true }, ovr: (b, t) => collegeOVR(calcOVRRB(b, t)), arch: collegeArch(getArchetypeRB) },
  te: { types: TE_TYPES, attr: TE_ATTR, cats: TE_CATEGORIES, flags: { isTE: true }, ovr: (b, t) => collegeOVR(calcOVRTE(b, t)), arch: collegeArch(getArchetypeTE) },
  // (the offensive line: the NFL OL build's traits, figure and names; five spots, his Size chip's man's is his)
  ol: { types: OL_TYPES, attr: OL_ATTR, cats: OL_CATEGORIES, flags: { isOL: true }, ovr: (b, t) => collegeOVR(calcOVROL(b, t)), arch: collegeArch(getArchetypeOL) },
  // (defenders: the NFL builders' traits, figure and names. His spot, edge or tackle, corner or safety, is his Size
  // chip's man's, as the NFL build reads it)
  dl: { types: DL_TYPES, attr: DL_ATTR, cats: DL_CATEGORIES, flags: { isDL: true }, ovr: (b, t) => collegeOVR(calcOVRDL(b, t)), arch: collegeArch(getArchetypeDL) },
  db: { types: DB_TYPES, attr: DB_ATTR, cats: DB_CATEGORIES, flags: { isDB: true }, ovr: (b, t) => collegeOVR(calcOVRDB(b, t)), arch: collegeArch(getArchetypeDB) },
  // (an off-ball linebacker: the NFL LB build's traits, figure and names; one spot, LB1 and LB2 both start)
  lb: { types: LB_TYPES, attr: LB_ATTR, cats: LB_CATEGORIES, flags: { isLB: true }, ovr: (b, t) => collegeOVR(calcOVRLB(b, t)), arch: collegeArch(getArchetypeLB) },
}
const emptyBuild = pos => Object.fromEntries(POS[pos].types.map(t => [t, null]))
const newSeed = () => ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1

// Sandbox, the mode's own (football's switch and ratings stay football's): its switch and custom ratings
const SANDBOX_KEY = 'bap_cfb_sandbox'
const RATINGS_KEY = 'bap_cfb_custom_ratings'
const RATINGS_KEY_AT = 'bap_cfb_custom_ratings_alltime'   // (All-Time's own: a legend's edits never sit on a current player)
const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

// The phone navbar's grades switch (Navbar.jsx keeps its own; this one is the same button)
function GradesSwitch() {
  const [hidden, setHidden] = useState(gradesHiddenNow)
  useEffect(() => { const on = e => setHidden(!!e.detail); window.addEventListener('bap:grades', on); return () => window.removeEventListener('bap:grades', on) }, [])
  return (
    <button className={`nav-grades${hidden ? ' is-off' : ''}`} onClick={() => setGradesHidden(!hidden)} aria-pressed={!hidden} aria-label={hidden ? 'Turn grades on' : 'Turn grades off'}>
      GRADES <b>{hidden ? 'OFF' : 'ON'}</b>
    </button>
  )
}

// The build page's top bar: football's navbar, with the mode in place of the position menu
// onSwitch: the pill opens the other positions, and a pick starts a new build there (as football's does). 2026-11-19:
// the pill looked like football's menu but did nothing, so a new build couldn't change position
function CFBNav({ pos, onHome, grades, era = 'current', onSwitch = null, user = null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const shut = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', shut)
    document.addEventListener('touchstart', shut)
    return () => { document.removeEventListener('mousedown', shut); document.removeEventListener('touchstart', shut) }
  }, [open])
  const pill = <>
    <span className="nav-pos-badge" style={{ '--pos-col': '#ffffff' }}>{CFB_POS[pos].label}</span>
    <span className="nav-pos-name">{era === 'alltime' ? 'All-Time' : 'College'} {CFB_POS[pos].name}</span>
  </>
  return (
    <header className={`navbar cfb-nav${IS_APP ? '' : ' navbar--hud'}${IS_APP && grades ? ' u2b-bar' : ''}`}>
      {/* the app on a phone: the same back key the pro build's bar has (Navbar.jsx), out of the build the way the
          logo goes. This bar had none, and the only way off the build was the tab bar (audit 12-15) */}
      {IS_APP && (
        <button type="button" className="nav-back" aria-label="Back to Home" onClick={onHome}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
        </button>
      )}
      {/* the app's build screen (UI2 phase 3A, ui2/build.css): the position and its players as the bar's title */}
      {IS_APP && grades && <div className={`u2b-title${CFB_POS[pos].name.length > 12 ? ' is-long' : ''}`}><b>{CFB_POS[pos].name}</b><small>{era === 'alltime' ? 'All-Time' : 'College'}</small></div>}
      {/* the website: Home's top with the wordmark in the middle, no position menu (owner 12-17, as Navbar.jsx) */}
      {!IS_APP && <NavMe user={user} />}
      <div className="logo" onClick={onHome} style={{ cursor: 'pointer' }}>
        <div className="logo-text-stack">
          <img src="/bap-mark.webp" alt="Build-A-Player" className="logo-img-full" draggable={false} />
          <div className="logo-text-row">
            <div className="logo-text logo-text--small"><Wordmark /></div>
          </div>
        </div>
      </div>
      {IS_APP && <div className="nav-pos-dropdown" ref={ref}>
        {onSwitch ? (
          <button className="tab-pill tab-pill-qb active nav-pos-trigger cfb-nav-pill" onClick={() => { sfx('tap'); setOpen(o => !o) }} aria-expanded={open}>
            {pill}<IconChevron up={open} />
          </button>
        ) : <span className="tab-pill tab-pill-qb active nav-pos-trigger nav-pos-trigger--static cfb-nav-pill">{pill}</span>}
        {open && onSwitch && (
          <div className="nav-pos-menu">
            {Object.keys(CFB_POS).filter(p => p !== pos).map(p => (
              <button key={p} className="nav-pos-item" onClick={() => { setOpen(false); onSwitch(p) }}>
                <span className="nav-pos-badge" style={{ '--pos-col': '#ffffff' }}>{CFB_POS[p].label}</span>
                {CFB_POS[p].name}
              </button>
            ))}
          </div>
        )}
      </div>}
      {grades && IS_APP && <GradesSwitch />}
      <div className="nav-right">
        {!IS_APP && <NavKeys grades={grades ? <GradesSwitch /> : null} />}
      </div>
    </header>
  )
}

// The way in: which position, plus where things stand (a build or a season to pick back up, the last few seasons)
function CFBEntry({ data, progress, seasons, userName, era, onEra, onPick, onResume, onClose }) {
  // (phone, app overhaul: the pool and the positions on one screen; the conferences and the recent seasons are sections under them)
  const fit = usePhoneFit()
  const poolTag = progress && poolOf(progress.pool) === 'alltime' ? ', All-Time' : ''
  const clsTag = progress?.cls0 != null ? `, ${CLASS_NAME[classAt(progress.cls0, progress.history?.length ?? 0)]}` : ''
  // (a season still being played: no record yet, and it isn't in Recent Seasons until it's over. The season is saved as it's
  // simulated, so the home card used to show the final record before he'd played it: the owner, 2026-11-12)
  const playing = !!progress?.result && !progress.off?.open && progress.stage !== 'final'
  const past = playing ? seasons.slice(1) : seasons
  // the college career on this save, season by season (CFBCareerStats): the row opens it once a season is over
  const career = useMemo(() => careerOf(progress), [progress])
  const [stats, setStats] = useState(false)
  const name = progress?.playerName?.trim() || userName
  const resumeLine = progress && (progress.result
    ? `${progress.twoWay ? TW_LABEL : CFB_POS[progress.pos].label}${poolTag}${clsTag}, ${progress.result.team?.school ?? progress.result.team?.name ?? ''}${playing ? '' : ` ${progress.result.cfb?.record?.final ?? `${progress.result.wins}-${progress.result.losses}`}`}`
    : `${progress.twoWay ? TW_LABEL : CFB_POS[progress.pos].label}${poolTag}, ${Object.values(progress.build ?? {}).filter(Boolean).length} of ${progress.twoWay ? TW_TYPES.length : POS[progress.pos].types.length} traits`)
  return (
    <div className={`ag-screen cfb-screen cfb-entry${fit ? ' ovh-fit cfb-fit' : ''}`}>
      <div className="ag-screen-head">
        <div><h1 className="ag-h1">College Football</h1></div>
        <button className="ag-round-btn" onClick={onClose} aria-label="Home"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        {progress && (
          <button className="cfb-resume" onClick={onResume}>
            <span className="cfb-resume-ico"><IconPlay size={16} /></span>
            <span><small>{progress.result ? (progress.off?.open ? 'OFFSEASON' : 'SEASON') : 'BUILD IN PROGRESS'}</small><b>{resumeLine}</b></span>
          </button>
        )}
        {/* the pool the wheels deal from: this season's rosters, or each school's legends. Only the wheels change */}
        <h2 className="cfb-label">PLAYER POOL</h2>
        <div className="cfb-pool" role="radiogroup" aria-label="Player pool">
          {Object.entries(CFB_POOLS).map(([k, p]) => (
            <button key={k} role="radio" aria-checked={era === k} className={`cfb-pool-opt${era === k ? ' is-on' : ''}`} onClick={() => { if (era !== k) { sfx('tap'); onEra(k) } }}>
              <b>{p.label.toUpperCase()}</b><small>{p.sub}</small>
            </button>
          ))}
        </div>
        <h2 className="cfb-label">PICK A POSITION</h2>
        <div className="cfb-pos-row" role="list">
          {Object.entries(CFB_POS).flatMap(([k, p]) => (k === 'wr' ? [[k, p], ['wrdb', { ...p, label: TW_LABEL, name: 'Two-way' }]] : [[k, p]])).map(([k, p]) => (
            <button key={k} role="listitem" className={`cfb-pos cfb-pos--${k === 'wrdb' ? 'wr' : k}`} onClick={() => { sfx('tap'); onPick(k) }}>
              <img className="cfb-pos-fig" src={p.fig} alt="" draggable={false} />
              <span className="cfb-pos-txt"><b>{p.label}</b><small>{p.name.toUpperCase()}</small></span>
            </button>
          ))}
        </div>
        {/* (the conferences strip is gone from the menu, owner 12-16; the recent seasons are the only thing under the positions) */}
        {(past.length > 0 || career.length > 0) && (
          <section className="cfb-past" aria-label="Recent seasons">
            <h2 className="cfb-label">RECENT SEASONS</h2>
            {career.length > 0 && (
              <button type="button" className="cfb-past-row cfb-career-link" onClick={() => { sfx('tap'); setStats(true) }}>
                <img src={cfbLogoDark(career[career.length - 1].school)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
                <span className="cfb-past-main"><b>Career stats</b><small>{name}, {progress.twoWay ? TW_LABEL : CFB_POS[progress.pos]?.label}, {career.length} {career.length === 1 ? 'season' : 'seasons'}, {[...new Set(career.map(s => s.schoolName ?? s.school))].join(', ')}</small></span>
                <IconArrow size={14} className="cfb-career-chev" />
              </button>
            )}
            {past.slice(0, 5).map(s => (
              <div key={s.at} className="cfb-past-row">
                <img src={cfbLogoDark(s.team)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />
                <span className="cfb-past-main"><b>{s.teamName} {s.record}</b><small>{s.pos.toUpperCase()}, {s.ovr} OVR{s.finalRank ? `, Final No. ${s.finalRank}` : ''}</small></span>
                <span className="cfb-past-tags">{s.pool === 'alltime' && <i className="is-at">ALL-TIME</i>}{s.sandbox && <i className="is-sb">SANDBOX</i>}{s.title && <i className="is-gold">NATIONAL CHAMPS</i>}{s.heisman && <i>HEISMAN</i>}{!s.title && s.cfp && <i>CFP</i>}</span>
              </div>
            ))}
          </section>
        )}
        <Disclaimer sport="cfb" className="cfb-disclaimer" />
      </div>
      {stats && <CFBCareerStats name={name} pos={progress.pos} twoWay={!!progress.twoWay} seasons={career} onClose={() => setStats(false)} />}
    </div>
  )
}

// The schools offering him, as a recruiting board (Career's Start in College has the same board): his card (stars,
// where he ranks among the country's players at his spot, his OVR), the offers, and the button that signs him.
// The first school (SIMULATE SEASON) and the transfer portal (TRANSFER: his school is the row at the top while he
// can still go back, and the card says how the season just played moved his stock). Sandbox: any school at all
// (the player's own name: letters, spaces, apostrophes, periods and hyphens, like Career's)
const cleanName = v => v.replace(/[^A-Za-zÀ-ſ' .-]/g, '').replace(/\s+/g, ' ').replace(/^ /, '').slice(0, 22)

// onName (the first school only): the name on the card is a field. Whatever he's called here is his name for the
// college seasons and, through Enter the NFL Draft, his Career's; left empty, he goes by the username
// cls / onCls (the first school only): his class, the four-way switch under the name. compete: an upperclassman plays
// wherever he signs (a job to win in camp); an underclassman behind a better starter is that school's backup
function OffersScreen({ eyebrow = null, title, name, pos, ovr, card, stock, offers, more = null, teamsBy, confOf, current = null, onCommit, onClose, onAny, nameValue = '', onName = null, cls = null, onCls = null, compete = true }) {
  const [picked, setPicked] = useState(null)
  const sel = picked ? [...offers, ...(more ?? [])].find(o => o.short === picked) : null
  const schoolOf = short => String(teamsBy[short]?.school ?? short).toUpperCase()
  const label = !sel ? 'PICK A SCHOOL' : sel.stay ? `RETURN TO ${schoolOf(sel.short)}` : current ? `TRANSFER TO ${schoolOf(sel.short)}` : `COMMIT TO ${schoolOf(sel.short)}`
  const moved = card.stars !== card.base
  return (
    <div className="ag-screen cfb-screen cfbr cfbo">
      <div className="ag-screen-head">
        <div>{eyebrow && <span className="ag-eyebrow">{eyebrow}</span>}<h1 className="ag-h1">{title}</h1></div>
        <button className="ag-round-btn" onClick={onClose} aria-label="Back"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        <section className="cfbr-card">
          <div className="cfbr-who"><small>{CFB_POS[pos].name.toUpperCase()}{current ? `, ${String(teamsBy[current]?.school ?? current).toUpperCase()}` : ''}</small>{onName
            ? (
              <div className="cfbr-name">
                <span id="cfbr-name-l">NAME THE PLAYER</span>
                <div className="cfbr-name-row">
                <input className="cfbr-name-in" aria-labelledby="cfbr-name-l" value={nameValue} onChange={e => onName(cleanName(e.target.value))} placeholder="TYPE A NAME" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" aria-label="Player name" onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
                <svg className="cfbr-name-pen" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                {/* Career's random-name button, the same names (lib/playerNames.js): a new one every tap */}
                <button type="button" className="cfbr-name-rand" onClick={() => { onName(randomName(nameValue)); sfx('tap') }} aria-label="Random name" title="Random name"><IconSpin size={20} /></button>
                </div>
                {onCls && (
                  <>
                    <span className="cfbr-cls-l" id="cfbr-cls-l">CLASS<i>{seasonsFrom(CLASSES.indexOf(cls)) === 1 ? '1 SEASON' : `UP TO ${seasonsFrom(CLASSES.indexOf(cls))} SEASONS`}</i></span>
                    <div className="cfbr-cls" role="radiogroup" aria-labelledby="cfbr-cls-l">
                      {CLASSES.map((k, i) => <button key={k} type="button" role="radio" aria-checked={cls === k} className={cls === k ? 'is-on' : ''} onClick={() => { if (cls !== k) { onCls(i); sfx('tap') } }}>{CLASS_NAME[k].toUpperCase()}</button>)}
                    </div>
                  </>
                )}
              </div>
            )
            : <b>{name}</b>}</div>
          <Stars n={card.stars} />
          <div className="cfbr-rank">
            <span><b>No. {card.posRank}</b><small>{CFB_POS[pos].label} NATIONALLY</small></span>
            <span><b>{ovr}</b><small>OVR</small></span>
          </div>
          {stock && <p className="cfbo-stock">{stock.line}{moved ? ` A ${card.base}-star on talent, a ${card.stars}-star now.` : ''}</p>}
        </section>
        {/* the one commit button, above the board (not pinned over it): grey until a school is picked */}
        <div className="cfbo-commit"><button className="cfbs-next cfbr-commit" disabled={!sel} onClick={() => sel && onCommit(sel.short)}><b>{label}</b></button></div>
        <section>
          <h2 className="cfb-label">{current ? (offers.some(o => o.stay) ? 'STAY OR TRANSFER' : 'TRANSFER PORTAL OFFERS') : 'SCHOLARSHIP OFFERS'}</h2>
          <OfferBoard compete={compete} pos={pos} teamsBy={teamsBy} confOf={confOf} offers={offers} more={more} picked={picked} onPick={short => { setPicked(short); sfx('tap') }} />
        </section>
        {/* (a school picked far down every school that offered: the commit button pinned too, so he needn't scroll back up) */}
        {sel?.more && <CommitBar label={label} on onGo={() => onCommit(sel.short)} />}
        {onAny && <button className="cfbs-btn cfbo-any" onClick={() => { sfx('tap'); onAny() }}>ANY SCHOOL<small>Sandbox: pick or spin any school in the country</small></button>}
      </div>
    </div>
  )
}

export default function CFBMode({ user, onHome, onCareer }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const saved = useMemo(loadProgress, [])
  const [progress, setProgress] = useState(saved)
  // (a reload on the build or the season goes straight back to it, as it was: lib/buildSave.js)
  // (only the first time the mode opens after the reload: opened again later, it starts on the position pick. 2026-11-19: a
  // reload on the build page kept every later visit going straight back into that build, at that position)
  const [phase, setPhase] = useState(() => (saved?.build && buildPageAtLoad('nfl') === 'cfb' && !resumedAtLoad.cfb ? (saved.result ? 'season' : 'build') : 'pick'))
  useEffect(() => { resumedAtLoad.cfb = true }, [])   // 'pick' | 'build' | 'season'
  useEffect(() => { markBuildPage('nfl', phase === 'pick' ? null : 'cfb') }, [phase])
  const [pos, setPos] = useState(saved?.pos ?? 'qb')
  // two-way WR/DB (lib/twoWay.js): pos stays 'wr' (his recruiting, his season, his draft class); the build is the
  // receiver's nine, then the corner's page with the four carried ratings in place and the five DB-only ones to spin
  const [twoWay, setTwoWay] = useState(!!saved?.twoWay && saved?.pos === 'wr')
  // Current or All-Time: the pool this build's wheels deal from (cfbShared CFB_POOLS). era is the build's, kept with
  // it (a reload mid-build deals the same pool); pickEra is the switch on the first screen, which the next new build takes
  const [era, setEra] = useState(poolOf(saved?.pool))
  const [pickEra, setPickEra] = useState(poolOf(saved?.pool))
  const [legends, setLegends] = useState(null)
  const [build, setBuild] = useState(saved?.build ?? emptyBuild(saved?.pos ?? 'qb'))
  const [spin, setSpin] = useState(saved?.spin ?? null)
  const [result, setResult] = useState(saved?.result ?? null)
  const [stage, setStage] = useState(saved?.stage ?? 'pre')   // the season page it's on ('pre' … 'final'; an older save's number, CFBSimPage reads both)
  const [story, setStory] = useState(saved?.story ?? null)   // the regular season as it played out (the final report's season story)
  // the seasons this build has already played (RETURN TO SCHOOL, TRANSFER): each one's school, record, honors
  // and totals. The draft board reads his whole college career from them (cfbSimulation opts.career)
  const [history, setHistory] = useState(Array.isArray(saved?.history) ? saved.history : [])
  // CLASS YEARS (cfbClass.js). cls0: the class he started as (0 freshman … 3 senior), so his class this season is
  // cls0 plus the seasons behind him. (A run saved before classes had none and was always draft-eligible: it reads as
  // a junior's season, a senior's once he has come back twice, so the draft is still there for it.)
  // bank: upgrade points he hasn't spent. off: the offseason in progress ({ to: 'return' | 'transfer', build: the
  // build with this offseason's upgrades, left: points still to spend, open }); the build itself only changes when
  // the next season starts
  const [cls0, setCls0] = useState(() => (Number.isInteger(saved?.cls0) ? Math.max(0, Math.min(3, saved.cls0)) : saved?.result ? Math.max(0, 2 - (Array.isArray(saved.history) ? saved.history.length : 0)) : 0))
  const [bank, setBank] = useState(() => (Number.isFinite(saved?.bank) ? saved.bank : 0))
  const [off, setOff] = useState(() => (saved?.off?.build && saved?.result ? saved.off : null))
  const cls = classAt(cls0, history.length)
  const [moving, setMoving] = useState(false)   // the transfer portal (its offers screen)
  const [anyMove, setAnyMove] = useState(false)   // Sandbox: the transfer's any-school picker
  const [offering, setOffering] = useState(false)   // the first school: the scholarship offers
  const [activeDrag, setActiveDrag] = useState(null)
  const [activeCategory, setActiveCategory] = useState('physical')
  const [spinResetKey, setSpinResetKey] = useState(0)
  const [gameKey, setGameKey] = useState(0)
  const [spinPhase, setSpinPhase] = useState('idle')
  const [picker, setPicker] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)   // the college career's stats, from the season report
  const [seasons, setSeasons] = useState(seasonsLocal)
  // Sandbox: on for this mode, the ratings it edits, Starters Only for this build
  // (Sandbox here is a 5,000-coin unlock, sandbox-cfb: AppSandbox asks to buy it; on only once it's owned)
  const [sandboxOn, setSandboxOn] = useState(() => readJSON(SANDBOX_KEY, false) === true && owns('sandbox-cfb'))
  // (one store for both pools, Current and All-Time, as the NBA and NFL sandboxes keep theirs: the owner, 2026-11-12. The
  // All-Time store this mode used to keep apart is folded into it the first time)
  const ratingsKey = RATINGS_KEY
  const [customRatings, setCustomRatings] = useState(() => {
    const main = readJSON(RATINGS_KEY, {}), old = readJSON(RATINGS_KEY_AT, null)
    if (old && typeof old === 'object') {
      for (const [k, v] of Object.entries(old)) main[k] = { ...(v ?? {}), ...(main[k] ?? {}) }
      try { localStorage.setItem(RATINGS_KEY, JSON.stringify(main)); localStorage.removeItem(RATINGS_KEY_AT) } catch { /* private mode */ }
    }
    return main
  })
  const [showCustom, setShowCustom] = useState(false)
  const [startersPick, setStartersPick] = useState(!!saved?.starters)
  // a build that had Sandbox on at any point stays a Sandbox build until it's reset (football's rule)
  const tainted = useRef(sandboxOn || !!saved?.sandbox)
  useEffect(() => { if (sandboxOn) tainted.current = true }, [sandboxOn])
  const userName = getUsername(user) || 'Guest'
  // the player's name, typed on the first school's offers (kept with the build; empty: he goes by the username)
  const [playerName, setPlayerName] = useState(() => loadProgress()?.playerName ?? '')
  const who = playerName.trim() || userName
  const P = POS[pos]
  // (two-way: the card's 14 types; the corner's page once the receiver is built)
  const PT = twoWay ? TW_TYPES : P.types, PA = twoWay ? TW_ATTR : P.attr
  const dbStage = twoWay && P.types.every(t => build[t])
  const V = dbStage ? POS.db : P, bpos = dbStage ? 'db' : pos
  const vBuild = dbStage ? dbBuildOf(build) : build

  // the mode's colours: NCAA blue on its own screens only (cfb.css, html.is-cfb)
  useEffect(() => {
    document.documentElement.classList.add('is-cfb')
    return () => document.documentElement.classList.remove('is-cfb')
  }, [])
  useEffect(() => {
    let live = true
    loadCFB().then(d => { if (live) setData(d) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [])
  // (the legends: only once a build is All-Time)
  useEffect(() => {
    if ((era !== 'alltime' && !sandboxOn) || legends) return
    let live = true
    loadCFBLegends().then(l => { if (live) setLegends(l) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [era, legends, sandboxOn])

  // the college pool, as the spin reads it: the school's logo through the team field
  // (public/logos/cfb/{short}.png), the school and its conference kept beside it.
  // Starters only (the owner's rule): one per school, so a conference deals its schools' QB1s,
  // RB1s or WR1s, never a backup, respins included. (The season still plays each team's real depth)
  const teamsBy = useMemo(() => Object.fromEntries((data?.teams ?? []).map(t => [t.short, t])), [data])
  // (the wheel always deals the first season's real rosters; the seasons after it play cfbShared seasonData's)
  // All-Time: the same rows from data/cfb-legends.js, a school's one to three greats at the spot (every one of them
  // is on the wheel: they're all 'starters'), with the years he played there where a current player has his class.
  // The legends don't age with the build's seasons: only the country he plays against does
  // (a defender: every starter on the line, at linebacker or in the secondary, the two edges and the tackle, the two
  // linebackers, the two corners and the safety; pos is the figure's label there, EDGE or DT as the NFL rows carry it)
  const rowsOf = useCallback((list, pos) => (list ?? []).filter(p => p.starter === true || (pos === 'wr' && (p.depth ?? 9) <= 3) || ((pos === 'dl' || pos === 'db' || pos === 'lb') && (!!p.slot || (p.depth ?? 9) <= 1))).map(p => {
    const t = teamsBy[p.team]
    return {
      ...p,
      ...(pos === 'dl' || pos === 'db' || pos === 'lb' ? { pos: SPOT_LABEL[p.subpos] ?? p.espnPos ?? pos.toUpperCase() } : pos === 'ol' ? { pos: p.subpos ?? 'OL' } : {}),
      team: `cfb/${p.team}`, school: p.team, conf: p.conf ?? t?.conf,
      teamName: t?.name ?? p.teamName ?? p.team,
      color: p.color ?? t?.color, color2: p.color2 ?? t?.color2,
      years: p.years ?? classLabel(p.year),
      headshot: p.headshot ?? undefined,
    }
  }), [teamsBy])
  const poolCur = useMemo(() => rowsOf(data?.pools[bpos], bpos), [rowsOf, data, bpos])
  const poolAT = useMemo(() => rowsOf(legends?.[bpos], bpos), [rowsOf, legends, bpos])
  const pool = era === 'alltime' ? poolAT : poolCur
  // Sandbox's custom ratings, laid over the pool (its own store: RATINGS_KEY)
  const displayPool = useMemo(() => {
    const o = sandboxOn ? customRatings[bpos] : null
    return o ? pool.map(p => (o[`${p.name}|${p.team}`] ? { ...p, attrs: { ...p.attrs, ...o[`${p.name}|${p.team}`] } } : p)) : pool
  }, [pool, sandboxOn, customRatings, bpos])
  const byKey = useMemo(() => new Map([...poolCur, ...poolAT].map(p => [`${p.name}|${p.team}`, p])), [poolCur, poolAT])   // (a sandbox chip can come from either pool)
  // The conference wheel, weighted by size: each conference is on it once per two schools, so the
  // Big Ten (18) comes up nine times as often as the Independents (2), a school's own share of the
  // country. The wheel shows what it deals: the big ones fill more of it
  const confs = useMemo(() => (data?.conferences ?? []).flatMap(c => Array.from({ length: Math.max(1, Math.round((c.teams ?? 2) / 2)) }, () => ({ ...c, short: c.id, label: c.short }))), [data])
  const group = useMemo(() => ({
    key: 'conf', respin: 'CONF', logo: confLogo,
    display: c => {
      const [first, ...rest] = String(c.label).split(' ')
      return (
        <span className={`cfb-reel-conf${rest.length ? ' is-two' : ''}`}>
          <img className="cfb-conf-plate" src={c?.logo ?? `/logos/cfb/sm/conf-${c?.id ?? c?.short}.webp`} alt="" draggable={false} decoding="async" onError={e => { const el = e.currentTarget, full = confLogo(c); if (el.src.endsWith('.webp') && !el.dataset.tried) { el.dataset.tried = '1'; el.src = full } else el.style.display = 'none' }} />
          <span>{first}{rest.length ? <><br />{rest.join(' ')}</> : null}</span>
        </span>
      )
    },
  }), [])
  const schools = useMemo(() => (data?.teams ?? []).map(t => ({ ...t, logo: cfbLogo(t.short) })), [data])
  // a real player's headshot by name and school (the season page's Heisman ceremony)
  const photoOf = useMemo(() => photoLookup(data?.pools, HEADSHOT_BASE), [data])

  // a chip carries the college player's school, conference, class and size with it
  const withCollege = useCallback(chip => {
    const p = byKey.get(`${chip.qbFull}|${chip.team}`)
    const short = p?.school ?? String(chip.team).replace(/^cfb\//, '')
    // (jerseyWord: the word across the chest. A college chip's team is 'cfb/IND', which the figure printed as it was)
    return { ...chip, cfb: true, school: short, photo: collegeHint(chip.photo, short), jerseyWord: String(teamsBy[short]?.school ?? short).toUpperCase(), conf: p?.conf ?? null, year: p?.year ?? null, height: chip.height ?? p?.height ?? null, weight: chip.weight ?? p?.weight ?? null }
  }, [byKey, teamsBy])

  // kept on the device: a reload, or Home and back, picks the build (or the season) back up
  useEffect(() => {
    if (phase === 'pick') return
    const p = { pos, ...(twoWay ? { twoWay: true } : {}), pool: era, build, spin, result, stage, story, history, playerName, cls0, bank, off, sandbox: tainted.current, starters: startersPick, at: Date.now() }
    saveProgress(p); setProgress(p)
  }, [phase, pos, twoWay, era, build, spin, result, stage, story, history, startersPick, playerName, cls0, bank, off])

  const activeDragRef = useRef(activeDrag)
  activeDragRef.current = activeDrag
  const handleDrop = useCallback(() => {
    const drag = activeDragRef.current
    if (!drag) return
    setBuild(prev => ({ ...prev, [drag.type]: withCollege(drag) }))
    setActiveDrag(null)
    setSpinResetKey(k => k + 1)
  }, [withCollege])
  const handleChipTap = useCallback(chip => {
    setBuild(prev => (prev[chip.type] ? prev : { ...prev, [chip.type]: withCollege(chip) }))
    setSpinResetKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [withCollege])

  const freshBuild = useCallback(p0 => {
    const p = p0 === 'wrdb' ? 'wr' : p0
    setTwoWay(p0 === 'wrdb')
    setPos(p); setBuild(p0 === 'wrdb' ? Object.fromEntries(TW_TYPES.map(t => [t, null])) : emptyBuild(p)); setSpin(null); setResult(null); setStage('pre'); setStory(null); setHistory([]); setPlayerName(''); setBank(0); setOff(null); setActiveDrag(null)
    setActiveCategory('physical'); setSpinResetKey(k => k + 1); setGameKey(k => k + 1); setStartersPick(false)
    tainted.current = sandboxOn
  }, [sandboxOn])
  // (a new build from the first screen takes its switch; Reset and a new build off the season page stay in the pool they're in)
  const start = (p, e = era) => { setEra(e); setPickEra(e); freshBuild(p); setPhase('build'); window.scrollTo(0, 0) }
  const resume = () => { setPickEra(era); setPhase(result ? 'season' : 'build'); window.scrollTo(0, 0) }
  const reset = useCallback(() => { freshBuild(twoWay ? 'wrdb' : pos); window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' }) }, [freshBuild, pos, twoWay])

  // Sandbox: football's switch, Starters Only (one wheel of every starter, no conference spin) and Custom Ratings
  const sandboxToggle = on => {
    try { localStorage.setItem(SANDBOX_KEY, JSON.stringify(!!on)) } catch {}
    setSandboxOn(!!on)
    if (!on && startersPick) { setStartersPick(false); reset() }   // off during a Starters Only build: it starts over, as a normal one
  }
  const startersOn = startersPick && sandboxOn
  const startersProp = phase === 'build' ? { on: startersOn, locked: spinPhase !== 'idle' || PT.some(t => build[t]), onToggle: setStartersPick } : null
  const addChip = (p, overrides, type) => withCollege({
    type, val: overrides?.[type] ?? p.attrs?.[type] ?? 5, qb: p.short || p.name, qbFull: p.name,
    teamColor: p.color, teamColor2: p.color2, skinColor: p.skin, number: p.number, team: p.team, captain: !!p.captain, sandbox: true,
    photo: p.headshot ? `${HEADSHOT_BASE}/${p.headshot}.webp` : null, height: p.height, weight: p.weight, ...(p.subpos ? { subpos: p.subpos } : {}),
  })

  const complete = PT.every(t => build[t])
  // (two-way: a season's upgrade points scaled to his 14 ratings, 14/9: lib/twoWay.js)
  const twoPts = useCallback(e => (twoWay ? { ...e, pts: collegePoints(e.pts) } : e), [twoWay])
  const onSimulate = () => { if (result) { setPhase('season'); window.scrollTo(0, 0); return } setOffering(true); window.scrollTo(0, 0) }
  // A season at a school, simulated and booked, in his class that year (cfbClass.js: the engine is told it, and that
  // going or staying is his call). prior: the seasons he's already played (the board reads his whole college career);
  // b: the build it's played with (the offseason's upgrades on it); start: the class he started as
  // An underclassman who isn't better than the school's starter is the backup that year (the school plays its real
  // starter: cfbClass backupSeason), unless the job was already his there; a junior or senior plays wherever he signs
  const startsAt = useCallback((short, prior, ovr, start = cls0) => {
    const k = prior.length, last = prior[k - 1]
    if (!isUnder(classAt(start, k)) || (last && last.school === short && last.role !== 'backup')) return true
    const bar = barAt(seasonData(data, k), short, pos, spotOf(pos, build))
    return !bar || ovr > (bar.ovr ?? 0)
  }, [data, pos, cls0, build])
  const playSeason = useCallback((team, prior = [], b = build, start = cls0) => {
    const build = b   // (everything below reads the build this season is played with)
    const seed = newSeed()
    const k = prior.length, year = classAt(start, k)
    const best = (k, order) => order.find(x => prior.some(s => s[k] === x)) ?? null
    // (a year as the backup is a year on campus, not a season on tape: the board counts the ones he started)
    const played = prior.filter(s => s.role !== 'backup')
    const career = prior.length ? { seasons: prior.length, heisman: best('heisman', ['won', 'finalist']), allAmerica: best('allAmerica', ['first', 'second']), totals: played.map(s => s.totals ?? {}), teams: played.map(s => ({ w: s.w, l: s.l, cfp: !!s.cfp, title: !!s.title, conf: !!s.confChamp })) } : null
    // (season two on: the rosters a year later, the seniors gone and their spots filled: cfbShared seasonData)
    const pools = k ? seasonData(data, k).pools : null
    const starts = startsAt(team.short, prior, P.ovr(build, P.types), start)
    // (two-way: the same season at the same school as the corner, cut to his share of the defense's snaps, played first so
    // the receiver's award votes read both sides (twoWayDefOpt). A year as the receivers' backup is a year on the scout
    // team: no defense either)
    const tw = twoWay && starts ? (() => { const db = dbBuildOf(build); return collegeDefense(data.sim.runCFBSimulation(db, POS.db.types, team, 'db', seed, 'classic', null, { name: who, year, season: 2026 + k, ...(pools ? { pools } : {}) }), POS.db.ovr(db, POS.db.types)) })() : null
    const r = starts
      ? data.sim.runCFBSimulation(build, P.types, team, pos, seed, 'classic', null, { name: who, year, choice: true, season: 2026 + k, ...(career ? { career } : {}), ...(pools ? { pools } : {}), ...twoWayDefOpt(tw) })
      : backupSeason(data.sim, seasonData(data, k).pools, P.types, team, pos, seed, { ovr: P.ovr(build, P.types), cls: year, build, name: who, season: 2026 + k, usePools: !!k })
    r.seed = r.seed ?? seed
    if (tw && r.role !== 'backup') r.twoWay = tw
    r.ovr = P.ovr(build, P.types)   // (the college overall the build page and the offseason show: utils/cfbOvr.js; the engine's own is football's raw number)
    const sb = tainted.current || P.types.some(t => build[t]?.sandbox)
    r.sandbox = sb
    r.pool = era   // (Current or All-Time: which pool the build was spun from)
    setResult(r); setStage('pre'); setStory(null)
    // kept on this device (cfbShared saveSeasonLocal; the boards hook is there for later), and booked
    // for XP, coins and achievements the way any season is (lib/progress.js; a Sandbox season pays nothing)
    saveSeasonLocal({ ...summaryOf(r, { pos, build, types: P.types, ovr: P.ovr(build, P.types), name: P.arch(P.ovr(build, P.types), build, P.types), userName, pool: era }), sandbox: sb }, sb ? null : user)
    window.dispatchEvent(new CustomEvent('bap:season', { detail: seasonEvent(r, pos, sb, era) }))
    setSeasons(seasonsLocal())
    setPhase('season')
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [data, build, P, pos, userName, who, user, era, cls0, startsAt, twoWay])
  const teamPicked = useCallback(team => { setPicker(false); setOffering(false); setHistory([]); setBank(0); setOff(null); playSeason(team, []) }, [playSeason])
  // RETURN TO SCHOOL / TRANSFER: the season just played goes on his résumé, then the next year, a class older and
  // with the offseason's upgrades on the build, from the pre-season page, booked like any season
  const another = useCallback(team => {
    if (!result || !team) return
    const earned = twoPts(upgradePoints(result, pos))
    // (the season's line, OVR and honors stay with it: the career stats read them, CFBCareerStats)
    const prior = [...history, { ...seasonEntry(result, { cls, pos }), pts: earned.pts }]
    // (the offseason's upgrades go on the build now; the points he didn't spend stay in the bank)
    const next = off?.build ?? build
    setBuild(next); setBank(off ? off.left : bank + earned.pts); setOff(null)
    setMoving(false); setAnyMove(false); setHistory(prior); playSeason(team, prior, next)
  }, [result, history, playSeason, cls, pos, off, build, bank, twoPts])
  // THE OFFSEASON, on the way to the next season (Return to School) or the portal (Transfer): this season's points
  // go in with the ones he kept, to spend on his traits. Left and come back to, it's as he left it
  const openOff = to => {
    setOff(o => (o ? { ...o, to, open: true } : { to, build, left: bank + twoPts(upgradePoints(result, pos)).pts, open: true }))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // phones: the player is the screen and the spin drops down over it (football's build)
  const drop = useDropMode(phase === 'build')
  const [dropOpen, setDropOpen] = useDropSheet(drop, vBuild, V.types, spinResetKey)
  const ovrNow = complete ? P.ovr(build, P.types) : 0
  const close = () => { onHome() }

  // the offers: the same build gets the same schools (seeded from the build), a season later his stock moves them
  const confOf = useMemo(() => Object.fromEntries((data?.conferences ?? []).map(x => [x.id, x])), [data])
  const buildKey = useMemo(() => P.types.map(t => `${t}:${build[t]?.qbFull ?? ''}:${build[t]?.val ?? ''}`).join('|'), [build, P.types])
  // (his eligibility is his class: a senior is done; everyone else can come back, or transfer)
  const canReturn = canComeBack(cls)
  const nextBuild = off?.build ?? build   // (the build he takes into next season: this offseason's upgrades on it)
  const recruit = useMemo(() => {
    if (!offering || !data || !complete) return null
    const card = cardFor(data, data, pos, ovrNow)
    const offers = offersFor(data, { stars: card.stars, ovr: ovrNow, pos, sub: spotOf(pos, build), seed: `oneoff-${pos}-${buildKey}`, n: 10 })
    return { card, offers, more: moreOffers(data, { stars: card.stars, ovr: ovrNow, pos, sub: spotOf(pos, build), skip: offers.map(o => o.short), seed: `oneoff-${pos}-${buildKey}` }) }
  }, [offering, data, complete, pos, ovrNow, buildKey, build])
  const portal = useMemo(() => {
    if (!moving || !data || !result) return null
    const ovr = P.ovr(nextBuild, P.types)
    const next = seasonData(data, history.length + 1)   // (next season's rosters: who he'd be up against there)
    const cur = result.team?.short
    const stock = stockOf(result, result.team?.confShort ?? confOf[result.team?.conf]?.short, collegeStars(data, pos, ovr).stars)
    const card = cardFor(data, next, pos, ovr, stock)
    const away = offersFor(next, { stars: card.stars, ovr, pos, sub: spotOf(pos, nextBuild), seed: `oneoff-portal-${pos}-${buildKey}-${history.length}-${result.seed}`, skip: [cur], n: 10, lift: stock.lift })
    const bar = barAt(next, cur, pos, spotOf(pos, nextBuild))
    const stay = { short: cur, stay: true, starts: !isUnder(classAt(cls0, history.length + 1)) || result.role !== 'backup' || !bar || ovr > (bar.ovr ?? 0), bar: bar ? { name: bar.name, ovr: bar.ovr, year: bar.year } : null }
    // (he pressed Transfer: his own school isn't one of the options. The owner, 2026-11-12; staying is the other button)
    return { ovr, card, stock, offers: away, stay }
  }, [moving, data, result, nextBuild, P, history.length, pos, buildKey, confOf, canReturn, cls0])

  if (phase === 'pick') {
    return <CFBEntry data={data} progress={progress} seasons={seasons} userName={userName} era={pickEra} onEra={setPickEra} onPick={p => start(p, pickEra)} onResume={resume} onClose={close} />
  }
  if (!data || (era === 'alltime' && !legends)) {
    return (
      <div className="ag-screen cfb-screen cfb-loading">
        <div className="ag-screen-head"><div><h1 className="ag-h1">College Football</h1></div><button className="ag-round-btn" onClick={close} aria-label="Home"><IconClose size={16} /></button></div>
        <p className="cfb-wait">{failed ? 'Couldn\'t connect. Try again.' : era === 'alltime' && data ? 'Loading the legends…' : 'Loading the rosters…'}</p>
      </div>
    )
  }
  if (phase === 'season' && result && moving && portal) {
    return (
      <>
        <OffersScreen title="Transfer" name={who} pos={pos} ovr={portal.ovr}
          card={portal.card} stock={portal.stock} offers={portal.offers} teamsBy={teamsBy} confOf={confOf} current={result.team?.short} compete={!isUnder(classAt(cls0, history.length + 1))}
          onCommit={short => { sfx('whistle'); another(schools.find(t => t.short === short) ?? teamsBy[short]) }}
          onClose={() => setMoving(false)}
          onAny={sandboxOn ? () => setAnyMove(true) : null} />
        {anyMove && <TeamPickerModal onSelect={another} onCancel={() => setAnyMove(false)} build={nextBuild} anyTeam teams={schools.filter(t => t.short !== result.team?.short)} teamOf={c => c.school} eyebrow="Transfer" />}
      </>
    )
  }
  if (phase === 'season' && result && off?.open) {
    const earned = twoPts(upgradePoints(result, pos))
    const nextCls = classAt(cls0, history.length + 1)
    const school = result.team?.school ?? result.team?.name
    const spent = off.left !== bank + earned.pts
    return (
      <CFBOffseason who={who} pos={pos} school={school} cls={cls} nextCls={nextCls} earned={earned} attr={PA}
        career={{ sport: 'nfl', pos, types: PT, ...(twoWay ? { twoWay: true } : {}), build: off.build, age: classAge(nextCls), year: 0, phase: 'offseason', name: who, dev: { points: off.left, spent: 0 }, decisions: [] }}
        onCareer={n => setOff({ ...off, build: n.build, left: n.dev.points })}
        ovr={P.ovr(off.build, P.types)} ovrWas={P.ovr(build, P.types)}
        cta={off.to === 'transfer' ? 'TRANSFER PORTAL' : `START ${CLASS_NAME[nextCls].toUpperCase()} SEASON`}
        onGo={() => { if (off.to === 'transfer') { sfx('tap'); setMoving(true); window.scrollTo({ top: 0, behavior: 'instant' }) } else { sfx('whistle'); another(schools.find(t => t.short === result.team?.short) ?? result.team) } }}
        onReset={spent ? () => setOff({ ...off, build, left: bank + earned.pts }) : null}
        onClose={() => setOff({ ...off, open: false })} />
    )
  }
  if (phase === 'build' && offering && recruit) {
    return (
      <>
        <OffersScreen title="Offers" name={who} nameValue={playerName} onName={setPlayerName} pos={pos} ovr={ovrNow}
          card={recruit.card} offers={recruit.offers} more={recruit.more} teamsBy={teamsBy} confOf={confOf}
          cls={classAt(cls0, 0)} onCls={setCls0} compete={!isUnder(classAt(cls0, 0))}
          onCommit={short => { sfx('whistle'); teamPicked(schools.find(t => t.short === short) ?? teamsBy[short]) }}
          onClose={() => setOffering(false)}
          onAny={sandboxOn ? () => setPicker(true) : null} />
        {picker && <TeamPickerModal onSelect={teamPicked} onCancel={() => setPicker(false)} build={build} isPlus={sandboxOn} teams={schools} teamOf={c => c.school} eyebrow="College Football" />}
      </>
    )
  }
  if (phase === 'season' && result) {
    return (
      <>
        {/* football's season page, page for page (the navbar over it, as App.jsx puts football's) */}
        <CFBSimPage result={result} build={build} types={PT} attrMap={PA} pos={pos} userName={who} teams={teamsBy}
          archetype={P.arch(P.ovr(build, P.types), build, P.types)}
          nav={<CFBNav user={user} pos={pos} onHome={close} grades={false} era={era} />}
          stage={stage} onStage={setStage}
          story={story} onStory={setStory} photoOf={photoOf}
          key={result.seed}
          userYear={cls} season={2026}
          roleNote={result.role === 'backup' ? `${CLASS_NAME[cls]}, backup to ${result.starterName ?? 'the starter'}` : `${CLASS_NAME[cls]}, ${P.arch(P.ovr(build, P.types), build, P.types)}`}
          seasonNote={[era === 'alltime' ? 'All-Time build' : null, `${CLASS_NAME[cls]} season`, history.length ? (history[history.length - 1].school === result.team?.short ? `back at ${result.team?.school ?? result.team?.name}` : `transferred from ${history[history.length - 1].schoolName}`) : null].filter(Boolean).join(', ')}
          onAgain={() => { setPickEra(era); setPhase('pick'); window.scrollTo(0, 0) }}
          onDraft={canDeclare(cls) ? () => setDrafting(true) : null}
          onReturn={canReturn ? () => openOff('return') : null}
          nextNote={canReturn ? (canDeclare(cls) ? null : `${CLASS_NAME[classAt(cls0, history.length + 1)]} year is next. Draft-eligible after the junior season.`) : 'Out of eligibility: the NFL Draft is next.'}
          onTransfer={canReturn ? () => openOff('transfer') : null}
          onStats={history.length ? () => setStatsOpen(true) : null}
          onHome={close} />
        {statsOpen && <CFBCareerStats name={who} pos={pos} twoWay={twoWay} seasons={careerOf({ result, history, cls0, stage: 'final', pos })} onClose={() => setStatsOpen(false)} />}
        {drafting && (
          <CFBDraft build={build} types={PT} twoWay={twoWay} pos={pos} result={result} user={user} userName={userName} playerName={who} sandbox={!!result.sandbox}
            cls={cls} age={draftAge(cls)} history={history}
            onCancel={() => setDrafting(false)}
            onDone={c => { setDrafting(false); onCareer?.(c) }} />
        )}
      </>
    )
  }

  const spinEl = (
    <SpinScreen artLeague="cfb"
      build={vBuild}
      activeDrag={activeDrag}
      onDragStart={setActiveDrag}
      onDragEnd={() => setActiveDrag(null)}
      activeCategory={activeCategory}
      resetKey={spinResetKey}
      onChipTap={handleChipTap}
      types={V.types}
      qbPool={displayPool}
      savedResult={spin}
      onSaveResult={setSpin}
      onPhaseChange={setSpinPhase}
      gameKey={gameKey}
      onReset={reset}
      adsDisabled={IS_APP}
      startersOnly={startersOn}
      {...V.flags}
      teamsPool={confs}
      group={group}
      teamLabel="CONF"
      getTeamSub={() => ''}
      logoDir="/logos/"
      playerLabel={dbStage ? 'CB' : CFB_POS[pos].label}
      headshotsMap={{}}
      headshotsDir={`${HEADSHOT_BASE}/`}
      attrMap={V.attr}
      categoriesData={V.cats}
      key={`cfb-${era}-${bpos}`}
    />
  )
  // football's build page, as App.jsx renders it: the navbar, then the one scrolling box with the
  // spin, the figure, the report card and the site's footer (on the website the two sit straight
  // in #root, its flex column: a wrapper here cut that chain and the page couldn't scroll)
  const page = (
    <>
      <CFBNav user={user} pos={pos} onHome={close} grades={drop} era={era} onSwitch={p => start(p)} />
      <div className="game-page-scroll">
        {drop && <DropBar open={dropOpen} setOpen={setDropOpen} build={vBuild} types={V.types} attrMap={V.attr}
          waiting={spin?.selectedQB?.name ?? null} complete={complete} />}
        <main className={`game-layout ${drop ? 'mobile-build ag-drop' : 'mobile-spin'}`}>
          {drop ? <DropSheet open={dropOpen} setOpen={setDropOpen}>{spinEl}</DropSheet> : spinEl}
          <Silhouette
            build={vBuild}
            activeDrag={activeDrag}
            onDrop={handleDrop}
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            types={V.types}
            onReset={reset}
            {...V.flags}
            categoriesData={V.cats}
            attrMap={V.attr}
            isCustomMode={sandboxOn}
            onOpenCustomModal={() => setShowCustom(true)}
            onSandboxToggle={sandboxToggle}
            sandboxStarters={startersProp}
          />
          <div className="right-panel-wrap">
            <ReportCard
              build={vBuild}
              onSimulate={onSimulate}
              onReset={reset}
              types={V.types}
              hasResult={!!result}
              calcOvr={V.ovr}
              {...V.flags}
              attrMap={V.attr}
              isCustomMode={sandboxOn}
              onOpenCustomModal={() => setShowCustom(true)}
              onSandboxToggle={sandboxToggle}
              sandboxStarters={startersProp}
            />
          </div>
        </main>
        {!IS_APP && <div className="build-footer-section">
          <SiteFeatures sport="nfl" className="build-site-features" />
          <SiteFooter sport="nfl" />
        </div>}
      </div>
      <BuildComplete complete={complete} ovr={ovrNow} name={ovrNow ? P.arch(ovrNow, build, P.types) : null} build={build} types={PT} attrMap={PA} />
      {showCustom && sandboxOn && (
        <CustomRatingsModal {...V.flags} logoDir="/logos/cfb/" storageKey={ratingsKey} gameMode="classic" attrMap={V.attr}
 noPicks={startersOn}
          pool={[...pool].sort((a, b) => a.school.localeCompare(b.school) || a.name.localeCompare(b.name))}
          poolCurrent={[...poolCur].sort((a, b) => a.school.localeCompare(b.school) || a.name.localeCompare(b.name))} poolLegends={[...poolAT].sort((a, b) => a.school.localeCompare(b.school) || a.name.localeCompare(b.name))}
          build={vBuild} buildTypes={V.types}
          onClose={() => setShowCustom(false)}
          onSave={r => setCustomRatings(r)}
          onAddToBuild={(p, o, type) => { tainted.current = true; setBuild(prev => ({ ...prev, [type]: addChip(p, o, type) })) }}
          onAddAllToBuild={(p, o) => { tainted.current = true; setBuild(prev => ({ ...prev, ...Object.fromEntries((dbStage ? TW_DB_ONLY : P.types).map(t => [t, prev[t] ?? addChip(p, o, t)])) })); setShowCustom(false) }} />
      )}
    </>
  )
  return IS_APP ? <div className="ag-game-host">{page}</div> : page
}
