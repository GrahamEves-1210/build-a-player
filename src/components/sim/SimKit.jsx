// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// THE SIM KIT: every Simulate Season screen's pieces, on the design system (styles/bap-ui.css, ui/Bap.jsx).
// Football (SimPage), basketball (BucketSimPage), soccer (SoccerSimPage, SoccerMatchDay) and the college seasons
// (cfb/CFBSimPage, cbb/CBBSimPage, on the college pieces in ./College.jsx) are built from it. Styles: ./simKit.css
// (sk-*), ./college.css (col-*), ./soccer.css (so-*, smd-*). The look is Home's and the build screen's: flat
// colour, hairlines, small corners, Anton numbers, Bebas caps labels, Outfit sentences. No glows, sweeps or
// loops; a celebration plays once and ends.
//
//   Page        SimFrame (the scroller) > SimHeader (team bar + the stage stepper) > SimGrid (main + a side rail that
//               is sticky on a computer and stacks under the main column on a phone) > ActionBar (the one primary:
//               docked over the dock / ad rail on a phone, at the top of the rail on a computer)
//   The build   OvrPlate (the build screen's nameplate), Figure stage, BuildRows (the report card's rows), DepthList
//   The season  RecordHero, Pulse (simFlow's, labelled), Ticker, MomentCard, MilestoneList, WeekStrip, GameList,
//               StatSheet (the season stat block), LeadersList, StandingsTable, AwardRows
//   Live games  ScoreBug, SpeedControl, PlayByPlay, SeriesPips, PlayoffPath, Between
//   The end     EndCard (champions / out / missed), Ceremony (rings, records, honours),
//               ResultHero + the report's action pair, GOAT status (GoatScreen, GoatHead, GoatChecking, GoatTicker,
//               GoatMiss, GoatBanner, RankList), StoryList
//   Sheets      SheetShell (bottom sheet on a phone, a centred sheet on a computer, always a close button)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import './simKit.css'
import '../app/ovh-sim.css'
import { SlantTabs } from '../app/ui2/SlantTabs'
import { IS_APP } from '../../lib/platform'
import { rampSimAd, SIM_AD_ID } from '../../lib/ads'
import { TierRing, SectionHead, Stat, StatStrip } from '../ui/Bap'
import { NameTag } from '../app/NameTag'
import { whenStill } from '../../lib/userScroll'
import { sfx, haptic, titleConfetti, victory } from '../../lib/juice'
import { spectrumColor, letterColor } from '../../lib/gradeColors'
import { valToGrade } from '../../utils/simulation'
import { reducedMotion, readable } from '../simFlow'
import { APP_ART } from '../../lib/platform'
import { trueWire } from '../../lib/seasonFacts'
import GoatBadge from '../app/GoatBadge'

const cx = (...a) => a.filter(Boolean).join(' ')
// a bare team code ("DAL"): never printed beside the team's badge, which carries it (owner 12-02)
const isCode = x => typeof x === 'string' && /^[A-Z0-9&]{2,4}$/.test(x)
export { SectionHead, Stat, StatStrip, TierRing }

// ── icons (stroke, currentColor) ──
export const Ico = {
  back: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>,
  close: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>,   // (the one X, app/icons.jsx IconClose)
  share: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><polyline points="7 8 12 3 17 8" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>,
  pause: <svg viewBox="0 0 10 12" fill="currentColor" aria-hidden="true"><rect x="0" y="0" width="3.5" height="12" rx="1" /><rect x="6.5" y="0" width="3.5" height="12" rx="1" /></svg>,
  chev: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 5 16 12 9 19" /></svg>,
}

// ═══ PAGE ═════════════════════════════════════════════════════════════════════════════════════════════════════
// The season's scroller. It keeps .simp-page (the site and the app size and scroll it, and the pages scroll it back
// to the top between screens); everything it looks like is .sk-page's. sport: nfl | bucket | soccer | cfb.
// team: { color, color2 } for the team's bars.
export function SimFrame({ sport = 'nfl', team = null, stage, children, className = '', ...rest }) {
  const style = team ? { '--team': team.color, '--team2': team.color2 ?? team.color, '--team-ink': readable(team.color, team.color2) } : undefined
  return (
    <div className={cx('simp-page sk-page', `bap-sport--${sport}`, className)} data-sk-stage={stage} style={style} {...rest}>
      <div className="sk-wrap">{children}</div>
    </div>
  )
}

// The season's ad (owner 12-18): a 320x50 right under the team bar, the one thing on screen from the start to the report.
// Website phones only (simKit.css hides it everywhere else, so it's never asked for there); never in the app or for an
// ad-free player (off). Its 50px and Playwire's label are held from the start so nothing under it moves when it fills;
// one that hasn't filled after a while (an ad blocker, no fill) gives its room back, and takes it again if one lands.
export function SimAd({ off = false }) {
  const ref = useRef(null)
  const [empty, setEmpty] = useState(false)
  useEffect(() => {
    if (IS_APP || off) return undefined
    const el = ref.current
    const ask = setTimeout(rampSimAd, 300)   // (after the page change into /simulate, which clears the in-page units)
    if (import.meta.env.DEV || !el) return () => clearTimeout(ask)
    const check = () => setEmpty(!el.querySelector('iframe'))
    let mo = null
    const wait = setTimeout(() => { check(); mo = new MutationObserver(check); mo.observe(el, { childList: true, subtree: true }) }, 8000)
    return () => { clearTimeout(ask); clearTimeout(wait); mo?.disconnect() }
  }, [off])
  if (IS_APP || off) return null
  return <div className={cx('sim-ad-slot', import.meta.env.DEV && 'is-dev', empty && 'is-empty')}><div id={SIM_AD_ID} ref={ref} /></div>
}

// The team bar and where the season is: the logo, the city over the name, the team's grades right under the name as
// the game's grade chips (owner 11-30: they read with the team, not at the far edge), then the season as a track: a
// node a stage on one rail, the stages behind filled with a check, the one on lit in the sport's colour, the ones
// ahead muted and numbered (a progression, not a row of tabs).
//   grades: [['OFF', 'B+'], ['DEF', 'A-']] · tag: a chip by the name (ALL-TIME) · onBack: a square back key · end: a key at
//   the right of the bar · below: a row under the bar (basketball's starting five)
//   eyebrow / name: the line over the name and the name itself, when the team's name doesn't split into a city and a
//   nickname (a school: the conference and the poll over Alabama; a club: the competition over Real Madrid)
//   logoFallback: the logo to try when the first one doesn't load
export function SimHeader({ team, logo, stages, at = 0, grades = [], tag = null, onBack = null, end = null, below = null, eyebrow = null, name = null, logoFallback = null }) {
  const words = (team?.name ?? '').split(' ')
  // (the app and the clean build name a team by its place, never its nickname (lib/appTerms.js): the place is the name,
  // not the line over it too ("INDIANAPOLIS / INDIANAPOLIS")
  const place = APP_ART && !name && words.length > 1 && globalThis.__appSafe ? globalThis.__appSafe(team.name) : null
  const placeOnly = !!place && place !== team.name
  const nick = name ?? (placeOnly ? place : words.length > 1 ? words.slice(-1)[0] : team?.name ?? '')
  const city = eyebrow ?? (placeOnly ? '' : words.length > 1 ? words.slice(0, -1).join(' ') : '')
  return (
    <header className="sk-head">
      <div className="sk-head-bar">
        {onBack && <button type="button" className="bap-iconbtn sk-head-back" onClick={onBack} aria-label="Back">{Ico.back}</button>}
        {logo && (typeof logo === 'string'
          ? <img className="sk-head-logo" src={logo} alt="" draggable={false} onError={e => { if (logoFallback && !e.currentTarget.dataset.f) { e.currentTarget.dataset.f = 1; e.currentTarget.src = logoFallback } else e.currentTarget.style.visibility = 'hidden' }} />
          : <span className="sk-head-logo">{logo}</span>)}
        <div className="sk-head-id">
          {(city || tag) && <span className="bap-eyebrow">{city}{tag ? <b className="sk-head-tag">{tag}</b> : null}</span>}
          <h1 className={cx('sk-head-name', name && String(name).length > 14 && 'is-long')}>{nick}</h1>
          {grades.length > 0 && (
            <span className="sk-head-grades" aria-label={grades.map(([k, g]) => `${k} ${g}`).join(', ')}>
              {grades.map(([k, g]) => <span key={k} className="sk-grade"><small>{k}</small><b style={{ '--c': letterColor(g) ?? 'var(--bap-s3)' }}>{g}</b></span>)}
            </span>
          )}
        </div>
        {end && <div className="sk-head-end">{end}</div>}
      </div>
      {below}
      {stages?.length > 0 && (
        <ol className={cx('sk-steps', stages.length > 5 && 'is-dense')} style={{ '--n': stages.length }} aria-label={`Season: stage ${at + 1} of ${stages.length}, ${stages[at]}`}>
          {stages.map((st, i) => (
            <li key={st} className={i < at ? 'is-done' : i === at ? 'is-on' : ''} aria-current={i === at ? 'step' : undefined}>
              <span className="sk-step-lbl">{st}</span>
            </li>
          ))}
        </ol>
      )}
    </header>
  )
}

// The main column and the side rail. A computer: two columns, the rail sticky. A phone: the rail under the main.
// The rail is sticky, but never taller than the room: a rail longer than the window (the scoring plays, the standings,
// the leaders) used to pin at the top with its lower part out of reach, so the wheel over it seemed to do nothing
// (owner 11-30). It now sticks by its bottom edge: it scrolls with the page until its end is in view, then holds.
// The app on a phone (app overhaul, owner 12-02: no page scrolling): the season is one screen under a fixed header.
// tabs: [{ key, label, node, desk: 'rail' | 'main' }] are the screen's secondary pages (the schedule, the stats, the
// leaders): on a phone they sit behind a row of tabs over the main view (mainLabel names it); on a computer they
// stay where they always were, in the rail (or the main column). The rail's action bar stays on screen on every tab.
const PHONE_Q = '(max-width: 1023px)'
const subPhone = fn => { const m = window.matchMedia(PHONE_Q); m.addEventListener('change', fn); return () => m.removeEventListener('change', fn) }
export const usePhoneApp = () => useSyncExternalStore(subPhone, () => IS_APP && window.matchMedia(PHONE_Q).matches, () => false)

// railTab: on a phone, the rail's content gets a tab of its own (named so) instead of sitting under the main view
export function SimGrid({ rail = null, children, className = '', tabs = null, mainLabel = 'Overview', railTab = null }) {
  const phoneApp = usePhoneApp()
  const live = (Array.isArray(tabs) ? tabs : []).filter(Boolean)   // (tabs={IS_APP && [...]}: the website keeps its page)
  const [tab, setTab] = useState('main')
  const keys = ['main', ...live.map(t => t.key), ...(railTab && rail ? ['rail'] : [])]
  const on = keys.includes(tab) ? tab : 'main'
  const bodyRef = useRef(null)
  useLayoutEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0 }, [on])   // (each tab opens at its top, as it did when the body was remade per tab)
  if (phoneApp && (live.length || (railTab && rail))) {
    const railShown = railTab ? on === 'rail' : on === 'main'
    return (
      <div className={cx('sk-grid sk-grid--tabs', className)}>
        {/* (the app's tabs: UI2's leaning words on a navy plate, ui2/SlantTabs.jsx; this branch runs in the app only) */}
        <SlantTabs layout="sktabs" className="sk-tabs" label="Season pages" value={on} onChange={setTab}
          tabs={[{ id: 'main', label: mainLabel }, ...live.map(t => ({ id: t.key, label: t.label, pip: t.badge })), ...(railTab && rail ? [{ id: 'rail', label: railTab }] : [])]} />
        {/* (the first tab stays mounted while another is open: it holds the live game, which played again from the
            kickoff, to a different score at the same clock, each time its tab was left and come back to, even after
            FINAL; the Scoring tab beside it is fed by that game as it runs) */}
        <div className="sk-tabbody ovh-scroll" ref={bodyRef}>
          <div className="sk-main" hidden={on !== 'main'}>{children}</div>
          {on !== 'main' && on !== 'rail' && <div className="sk-main sk-tabpage" key={on}>{live.find(t => t.key === on).node}</div>}
          {/* (the rail: its action bar on every tab, the rest of it where it belongs) */}
          {rail && <aside className={cx('sk-rail', !railShown && 'is-away')}>{rail}</aside>}
        </div>
      </div>
    )
  }
  const desk = live.filter(t => t.deskShow !== false)   // (deskShow: false keeps a tab's page off the computer's layout)
  const deskMain = desk.filter(t => t.desk === 'main').map(t => <div key={t.key} className="sk-tabdesk">{t.node}</div>)
  const deskRail = desk.filter(t => t.desk !== 'main').map(t => <div key={t.key} className="sk-tabdesk">{t.node}</div>)
  return <SimGridBase rail={rail || deskRail.length ? <>{rail}{deskRail}</> : null} className={className}>{children}{deskMain}</SimGridBase>
}

function SimGridBase({ rail = null, children, className = '' }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      const railH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--web-rail')) || 0
      // the website's corner video (about 400x225, bottom right over the rail's column, from 1440 wide: lib/ads.js)
      const corner = window.innerWidth >= 1440 && !document.documentElement.classList.contains('is-app') ? 240 : 0
      // (the room is the page scroller's own box, down to the website's ad rail and the corner video)
      const box = (el.closest('.simp-page') ?? document.documentElement).getBoundingClientRect()
      const room = Math.min(box.bottom, window.innerHeight - railH - corner) - Math.max(0, box.top) - 14
      const top = el.offsetHeight + 14 > room ? Math.round(room - el.offsetHeight) : 14
      el.style.setProperty('--rail-top', `${top}px`)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    window.addEventListener('resize', fit)
    return () => { ro.disconnect(); window.removeEventListener('resize', fit) }
  }, [!!rail]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cx('sk-grid', !rail && 'sk-grid--solo', className)}>
      <div className="sk-main">{children}</div>
      {rail && <aside className="sk-rail" ref={ref}>{rail}</aside>}
    </div>
  )
}

// The one primary action (and anything beside it). A phone: a bar docked over the dock / the website's ad rail, the
// page scrolls clear of it. A computer: in the flow (put it first in the rail). note: a line over the buttons.
export function ActionBar({ children, note = null, className = '' }) {
  return (
    <div className={cx('sk-actbar', className)}>
      {note && <p className="sk-actbar-note">{note}</p>}
      <div className="bap-actions">{children}</div>
    </div>
  )
}
// (a long label steps its type down on a phone so it fits the key: "NEXT UP: CONFERENCE CHAMPIONSHIP" ran off both
// ends of it at 390 wide; styles/bap-ui.css .bap-btn--lg.is-long)
const keyFit = c => { const n = typeof c === 'string' ? c.length : 0; return n > 34 ? 'is-xlong' : n > 24 ? 'is-long' : '' }
export const PrimaryButton = ({ children, onClick, className = '', ...rest }) => (
  <button type="button" className={cx('bap-btn bap-btn--primary bap-btn--lg bap-btn--block', keyFit(children), className)} onClick={onClick} {...rest}>{children}</button>
)
export const ShareSquare = ({ onClick, label = 'Share' }) => (
  <button type="button" className="bap-btn bap-btn--square sk-share" onClick={onClick} aria-label={label}>{Ico.share}<span>{label}</span></button>
)

// A beat while something is worked out (Simulating season…, Counting votes…): a bar that fills once, no loop
export function Working({ label, ms = 900 }) {
  return (
    <div className="sk-working" role="status">
      <span className="sk-working-lbl">{label}</span>
      <span className="bap-meter sk-working-bar" style={{ '--ms': `${ms}ms` }}><i /></span>
    </div>
  )
}

// ═══ THE BUILD ════════════════════════════════════════════════════════════════════════════════════════════════
// The build screen's nameplate: the OVR in its tier ring, a rule, the position, the archetype, height and weight.
// note: a line under it (the OVR it started the season at, when the season changed it)
export function OvrPlate({ ovr, pos, title, stats = [], size = 'lg', note = null, className = '' }) {
  return (
    <div className={cx('sk-plate', className)}>
      <TierRing ovr={ovr} size={size} />
      <div className="sk-plate-id">
        {pos && <span className="bap-eyebrow">{pos}</span>}
        <b className="sk-plate-title">{title}</b>
        {stats.some(([v]) => v != null) && <span className="bap-stats">{stats.map(([v, k]) => <Stat key={k} v={v} label={k} />)}</span>}
        {note && <span className="sk-plate-note">{note}</span>}
      </div>
    </div>
  )
}

// The figure in the team's uniform, standing on the flat ground (no spotlight): the page passes the figure itself
export function FigureStage({ children, className = '' }) {
  return <div className={cx('sk-stage', className)}><div className="sk-stage-fig">{children}</div><span className="sk-stage-floor" aria-hidden="true" /></div>
}

// The report card's rows: the trait's team, the trait in the accent, the player it came from, the grade disc
// rows: [{ key, label, name, val, avatar (node), grade? }]. reveal: rows shown so far (the season start's roll-in)
export function BuildRows({ rows, reveal = null }) {
  return (
    <div className="bap-list sk-build">
      {rows.map((r, i) => (
        <div key={r.key} className={cx('bap-row sk-build-row', reveal != null && i >= reveal && 'is-hidden')}>
          <span className="sk-build-av">{r.avatar}</span>
          <span className="bap-row-main">
            <span className="sk-build-trait">{r.label}</span>
            <span className="sk-build-name">{r.name}</span>
          </span>
          <span className="sk-disc" style={{ '--c': r.color ?? spectrumColor(r.val) }}>{r.grade ?? valToGrade(r.val)}</span>
        </div>
      ))}
    </div>
  )
}

// A depth chart / a starting five: the spot, the face, the name, the OVR (his row lit)
// rows: [{ key, spot, avatar, name (node), ovr, me }]
export function DepthList({ title, rows }) {
  return (
    <section className="sk-sec">
      <SectionHead small>{title}</SectionHead>
      <div className="bap-list">
        {rows.map(r => (
          <div key={r.key} className={cx('bap-row bap-row--stripe sk-depth-row', r.me && 'is-me')}>
            <span className="sk-depth-spot">{r.spot}</span>
            <span className="sk-depth-who">{r.avatar}<span className="sk-depth-name">{r.name}</span></span>
            {r.ovr != null ? <span className="sk-depth-ovr">{r.ovr}</span> : <span />}
          </div>
        ))}
      </div>
    </section>
  )
}

// ═══ THE SEASON ═══════════════════════════════════════════════════════════════════════════════════════════════
// The record, big, and what it means under it. t: ties / draws (soccer)
// draws: soccer's record, won–drawn–lost
export function RecordHero({ w, l, t = null, draws = null, label = 'Record', sub = null, tone = null, children }) {
  return (
    <div className="sk-record">
      <div className="sk-record-main">
        <span className="bap-eyebrow">{label}</span>
        {draws != null ? (
          <span className="sk-record-num" aria-label={`${w} won, ${draws} drawn, ${l} lost`}>
            <b>{w}</b><i>–</i><b className="is-d">{draws}</b><i>–</i><b className="is-l">{l}</b>
          </span>
        ) : (
        <span className="sk-record-num" aria-label={`${w} wins, ${l} losses`}>
          <b>{w}</b><i>–</i><b className="is-l">{l}</b>{t != null ? <><i>–</i><b className="is-l">{t}</b></> : null}
        </span>
        )}
        {sub && <span className={cx('sk-record-sub', tone && `is-${tone}`)}>{sub}</span>}
      </div>
      {children && <div className="sk-record-side">{children}</div>}
    </div>
  )
}

// The season's line (simFlow's Pulse), with its two lines said: .500 and the playoff pace
// keys: the two lines' names (soccer's knockout pace and level)
export function PulseFrame({ children, keys = ['Playoff pace', '.500'] }) {
  return (
    <div className="sk-pulse">
      {children}
      <span className="sk-pulse-key"><i className="is-po" />{keys[0].toUpperCase()}<i className="is-zero" />{keys[1].toUpperCase()}</span>
    </div>
  )
}

// The wire: the latest headline, one line (it changes as the games come in, never on a timer)
export function Ticker({ items }) {
  const it = items[items.length - 1]
  if (!it) return null
  const text = typeof it === 'string' ? it : it.text
  return <p className="sk-ticker" aria-live="polite"><span className="bap-chip bap-chip--accent">NEWS</span><span key={text} className="sk-ticker-txt">{text}</span></p>
}

// A key moment: the season stops on it. The kicker, the situation, the options as rows; turning moments off is a
// line under them. (the logic is AppSeasonPlus's MomentCard: pick once, a gamble shows how it landed)
export function MomentCard({ moment, onPick, onTurnOff = null }) {
  const [picked, setPicked] = useState(null)
  const [outcome, setOutcome] = useState(null)
  const ref = useRef(null)
  const phoneApp = usePhoneApp()
  useEffect(() => { if (!phoneApp) return whenStill(() => ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = o => {
    if (picked) return
    setPicked(o)
    const out = onPick(o)
    setOutcome(out)
    sfx(out ? (out.hit ? 'claim' : 'pop') : 'lock'); haptic('medium')
  }
  // the app on a phone: the call comes up as a sheet over the season (the season waits on it, so no way to swipe it off)
  const card = (
    <section className={cx('sk-moment', phoneApp && 'is-sheet')} ref={ref} aria-label="Key moment" role={phoneApp ? 'dialog' : undefined} aria-modal={phoneApp || undefined}>
      {phoneApp && <span className="sk-moment-grab" aria-hidden="true" />}
      <span className="bap-eyebrow sk-moment-kicker">{moment.kicker}</span>
      <h2 className="sk-moment-title">{moment.title}</h2>
      <p className="sk-moment-body">{moment.body}</p>
      <div className="bap-list sk-moment-opts">
        {moment.options.map(o => (
          <button key={o.id} type="button" className={cx('bap-row sk-moment-opt', picked && (picked.id === o.id ? 'is-picked' : 'is-dim'))} onClick={() => pick(o)} disabled={!!picked}>
            <span className="bap-row-main"><b className="sk-moment-opt-t">{o.label}</b><small className="sk-moment-opt-s">{o.sub}</small></span>
            <span className="sk-go">{Ico.chev}</span>
          </button>
        ))}
      </div>
      {picked && outcome && <p className={cx('sk-moment-out', outcome.hit ? 'is-hit' : 'is-miss')}>{outcome.line}</p>}
      {onTurnOff && !picked && <button type="button" className="sk-textbtn" onClick={() => { sfx('tap'); onTurnOff() }}>Turn off key moments</button>}
    </section>
  )
  return phoneApp ? createPortal(<div className="sk-moment-layer"><div className="sk-moment-dim" />{card}</div>, document.body) : card
}

// The milestones he's hit: the latest few as a ruled list, the rest a tap away
export function MilestoneList({ items, show = 3, title = 'Milestones' }) {
  const [all, setAll] = useState(false)
  if (!items.length) return null
  const list = all ? items : items.slice(-show)
  return (
    <section className="sk-sec sk-ms">
      <SectionHead small count={items.length} end={items.length > show ? <button type="button" className="sk-textbtn" onClick={() => setAll(a => !a)}>{all ? 'Latest' : 'All'}</button> : null}>{title}</SectionHead>
      <ul className="sk-ms-list">
        {[...list].reverse().map(m => <li key={m.id} className={cx(m.big && 'is-big', m.record && 'is-rec')}><span className="sk-ms-mark" aria-hidden="true" />{m.label}</li>)}
      </ul>
    </section>
  )
}

// The season as a strip: a cell a game. Short seasons (17 weeks) number every cell; long ones (82) are thin bars
// that fill in rows of `per`. games: [{ won, wk|g }] · revealed: how many have been played · total
// tieWord: what a tie is called (soccer's draw: D)
export function WeekStrip({ games, revealed = games.length, total = games.length, per = 0, label = null, tieWord = 'T' }) {
  const long = total > 24
  const cols = long ? (per || 41) : total <= 8 ? total : Math.ceil(total / 2)
  return (
    <div className={cx('sk-weeks', long && 'is-long')} style={{ '--cols': cols }} aria-label={label ?? `${revealed} of ${total} games played`}>
      {Array.from({ length: total }, (_, i) => {
        const g = games[i], on = g && i < revealed
        return (
          <span key={i} className={cx('sk-wk', on && (g.won ? 'is-w' : g.tie ? 'is-t' : 'is-l'), on && i === revealed - 1 && 'is-now')}>
            {!long && <><small>{g?.wk ?? i + 1}</small><b>{on ? (g.won ? 'W' : g.tie ? tieWord : 'L') : ''}</b></>}
          </span>
        )
      })}
    </div>
  )
}

// The schedule: a row a game (week, the opponent's logo and name, the result and score, his line under). Games
// still to come wait as plain rows. rows: [{ key, when, logo, opp, vs ('vs' | '@'), result ('W' | 'L' | null), score,
// line, tag }] · onRow: a tap on a played game
export function GameList({ rows, title = null, count = null, onRow = null, end = null }) {
  return (
    <section className="sk-sec">
      {title && <SectionHead small count={count} end={end}>{title}</SectionHead>}
      <div className="bap-list sk-games">
        {rows.map(r => {
          const El = onRow && r.result ? 'button' : 'div'
          return (
            <El key={r.key} type={El === 'button' ? 'button' : undefined} onClick={El === 'button' ? () => onRow(r) : undefined}
              className={cx('bap-row bap-row--stripe sk-game', r.result === 'W' ? 'is-w' : r.result === 'L' ? 'is-l' : r.result === 'T' ? 'is-t' : 'is-up')}>
              <span className="sk-game-when">{r.when}</span>
              <span className="sk-game-mid">
                <span className="sk-game-opp">
                  {r.logo ? <img src={r.logo} alt={isCode(r.opp) ? r.opp : ''} loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} /> : <i className="sk-game-nologo" />}
                  <span className="sk-game-vs">{r.vs}</span>{!(r.logo && isCode(r.opp)) && <span className="sk-game-name">{r.opp}</span>}
                  {r.tag && <span className="bap-chip sk-game-tag">{r.tag}</span>}
                </span>
                {r.line && <span className="sk-game-line">{r.line}</span>}
              </span>
              <span className="sk-game-res">
                {r.result ? <><b className="sk-game-wl">{r.result}</b><span className="sk-game-score">{r.score}</span></> : <span className="sk-game-up">{r.upcoming ?? '—'}</span>}
              </span>
            </El>
          )
        })}
      </div>
    </section>
  )
}

// The season's game log (owner 12-18: the season as a list, any game a tap to open). A row a game, the latest on top
// as the season plays; a played game opens under its row (one at a time) and closes on a second tap. A long season
// (82 games) comes in months, the latest on top: the month being played is open, the finished ones fold to one row
// (its record and his averages) that opens to its games. Line scores show the badge, never the code beside it.
//   rows: GameList's rows, each with detail: () => node (what the game opens to)
//   groups: [{ key, label, state ('done' | 'now' | 'up'), rec, sub, rows }] in place of rows
export function SeasonLog({ rows = null, groups = null, title = 'Schedule', count = null, end = null }) {
  // (the latest game on top, so it's in view as it lands: owner 12-18, the season as a list you watch fill in)
  const latest = list => list.filter(r => r.result).reverse()
  const [open, setOpen] = useState(null)
  const [picked, setPicked] = useState({})   // the months opened or closed by hand (the rest follow the season)
  const toggle = k => { sfx('tap'); setOpen(o => (o === k ? null : k)) }
  const game = r => {
    const played = !!r.result && !!r.detail
    const on = played && open === r.key
    const El = played ? 'button' : 'div'
    return (
      <Fragment key={r.key}>
        <El type={played ? 'button' : undefined} onClick={played ? () => toggle(r.key) : undefined} aria-expanded={played ? on : undefined}
          className={cx('bap-row bap-row--stripe sk-game', r.result === 'W' ? 'is-w' : r.result === 'L' ? 'is-l' : r.result === 'T' ? 'is-t' : 'is-up', on && 'is-open')}>
          <span className="sk-game-when">{r.when}</span>
          <span className="sk-game-mid">
            <span className="sk-game-opp">
              {/* (mark: a drawn badge in place of a logo file, a Career high school's: components/hs/HSLogo.jsx) */}
              {r.mark ?? (r.logo ? <img src={r.logo} alt={isCode(r.opp) ? r.opp : ''} loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} /> : <i className="sk-game-nologo" />)}
              <span className="sk-game-vs">{r.vs}</span>{!(r.logo && isCode(r.opp)) && <span className="sk-game-name">{r.opp}</span>}
              {r.tag && <span className="bap-chip sk-game-tag">{r.tag}</span>}
            </span>
            {/* (open, the box under it has his full line: the row's short one would say it twice, owner 12-18) */}
            {r.line && !on && <span className="sk-game-line">{r.line}</span>}
          </span>
          <span className="sk-game-res">
            {r.result ? <><b className="sk-game-wl">{r.result}</b><span className="sk-game-score">{r.score}</span></> : <span className="sk-game-up">{r.upcoming ?? '—'}</span>}
            {played && <span className="sk-log-chev" aria-hidden="true">{Ico.chev}</span>}
          </span>
        </El>
        {on && <div className="sk-gx">{r.detail()}</div>}
      </Fragment>
    )
  }
  return (
    <section className="sk-sec sk-log">
      {title && <SectionHead small count={count} end={end}>{title}</SectionHead>}
      <div className="bap-list sk-games">
        {groups ? [...groups].filter(gr => gr.state !== 'up').reverse().map(gr => {
          const can = gr.state !== 'up'
          const on = can && (picked[gr.key] ?? gr.state === 'now')
          return (
            <Fragment key={gr.key}>
              <button type="button" disabled={!can} aria-expanded={can ? on : undefined} onClick={() => { sfx('tap'); setPicked(p => ({ ...p, [gr.key]: !on })) }}
                className={cx('bap-row sk-month', gr.state === 'up' && 'is-up', on && 'is-open')}>
                <span className="sk-month-main"><b>{gr.label}</b>{gr.sub && <small>{gr.sub}</small>}</span>
                <span className="sk-month-rec">{gr.rec}</span>
                <span className="sk-log-chev" aria-hidden="true">{can ? Ico.chev : null}</span>
              </button>
              {on && latest(gr.rows).map(game)}
            </Fragment>
          )
        }) : latest(rows).map(game)}
      </div>
    </section>
  )
}

// What a game opens to: the score by quarter, his line, the scoring plays, the headlines it made.
//   status: 'Final' | 'Final, OT' · teams: [{ key, short, logo, name?, q: [], t, win }] (away first, as a scoreboard has it)
//   name: the player's label · stats: [[v, label]] · plays: footballDetail's plays (mine marked) · notes: [text]
//   myShort / opShort: the teams' codes for the scoring plays
export function GameDetail({ status = '', teams, name, stats = [], plays = null, notes = [], myLogo = null, opLogo = null }) {
  const nq = Math.max(...teams.map(t => t.q?.length ?? 0))
  return (
    <div className="sk-gx-in">
      <div className="sk-gx-ls" style={{ '--nq': nq }} role="table" aria-label="Score by quarter">
        <div className="sk-gx-ls-row is-head" role="row"><span>{status}</span>{Array.from({ length: nq }, (_, i) => <span key={i}>{i < 4 ? i + 1 : 'OT'}</span>)}<span>T</span></div>
        {teams.map(t => (
          <div key={t.key} className={cx('sk-gx-ls-row', t.win === true && 'is-win', t.win === false && 'is-lose')} role="row">
            <span className="sk-gx-team">{t.mark ?? (t.logo ? <img src={t.logo} alt={t.short} onError={e => { e.currentTarget.style.visibility = 'hidden' }} /> : <b>{t.short}</b>)}{t.name && <span className="sk-gx-name">{t.name}</span>}</span>
            {Array.from({ length: nq }, (_, i) => <span key={i}>{t.q?.[i] ?? 0}</span>)}
            <span className="sk-gx-t">{t.t}</span>
          </div>
        ))}
      </div>
      {stats.length > 0 && (
        <div className="sk-gx-sec">
          <span className="sk-gx-h">{name}</span>
          <div className="sk-gx-stats">{stats.map(([v, label]) => <span key={label} className="sk-gx-stat"><b>{v}</b><small>{label}</small></span>)}</div>
        </div>
      )}
      {plays?.length > 0 && (
        <div className="sk-gx-sec">
          <span className="sk-gx-h">Scoring</span>
          <ol className="sk-gx-plays">
            {plays.map((p, i) => (
              <li key={i} className={cx(p.mine && 'is-me', p.his && 'is-his')}>
                <span className="sk-gx-at">{p.when}</span>
                <span className="sk-gx-logo">{(p.mine ? myLogo : opLogo) ? (typeof (p.mine ? myLogo : opLogo) === 'string' ? <img src={p.mine ? myLogo : opLogo} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden' }} /> : (p.mine ? myLogo : opLogo)) : null}</span>
                <span className="sk-gx-what">{p.text}</span>
                <span className="sk-gx-score">{p.my}–{p.op}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
      {notes.length > 0 && (
        <ul className="sk-gx-notes">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
      )}
    </div>
  )
}

// plain words for the short headers (a column's own `name` wins: "YDS" is pass yards for a QB, rushing for a back)
const STAT_NAME = {
  GP: 'Games', APPS: 'Apps', 'CMP%': 'Completion %', YDS: 'Yards', TD: 'Touchdowns', INT: 'Interceptions', RTG: 'Rating',
  'RSH YDS': 'Rush yards', 'RSH TD': 'Rush TDs', RUSH: 'Rush yards', SCK: 'Sacks', CAR: 'Carries', AVG: 'Average', YPC: 'Yards per carry',
  YPR: 'Yards per catch', 'REC YDS': 'Receiving yards', 'REC TD': 'Receiving TDs', REC: 'Catches', TGT: 'Targets', DRP: 'Drops',
  FUM: 'Fumbles', LNG: 'Longest', TKL: 'Tackles', TFL: 'Tackles for loss', PD: 'Passes defended', FF: 'Forced fumbles',
  FR: 'Fumble recoveries', 'QB HITS': 'QB hits', HURR: 'Hurries', PRS: 'Pressures allowed', PRESS: 'Pressures allowed',
  HITS: 'QB hits allowed', PEN: 'Penalties', FLAGS: 'Penalties', PNK: 'Pancakes', PBWR: 'Pass block win %', RBWR: 'Run block win %',
  GRADE: 'Grade', SACKS: 'Sacks allowed', FG: 'Field goals', 'FG%': 'Field goal %', XP: 'Extra points', PTS: 'Points', GW: 'Game-winners',
  REB: 'Rebounds', AST: 'Assists', STL: 'Steals', BLK: 'Blocks', TOV: 'Turnovers', '3P%': '3-point %', 'FT%': 'Free throw %',
  PER: 'Efficiency rating', HIGH: 'Season high', G: 'Goals', A: 'Assists', xG: 'Expected goals', SH: 'Shots',
}
const statName = c => c.name ?? STAT_NAME[c.label] ?? STAT_NAME[String(c.label).toUpperCase()] ?? c.label
// The season's stat block, read like a broadcast graphic: the three numbers that matter big, in words, with per game
// under them; the rest as a labelled list; games played up in the head (owner 12-18: "more human readable and
// prioritized", after the even grid). cols: [{ key, label, name? }] · rows: [{ label, cells }] (a second row is per
// game) · lead: the headline key (team colour) · top: the big three's keys (default: lead, then the next two)
export function StatSheet({ title = 'Season stats', name, meta = null, cols, rows, lead = null, top = null, tags = [], color = null }) {
  const show = v => (v == null || v === '' || (typeof v === 'number' && Number.isNaN(v)) ? '–' : v)
  const main = rows[0] ?? { cells: {} }, pg = rows[1] ?? null
  const gpCol = cols.find(c => c.key === 'gp' || c.key === 'apps')
  const gpVal = gpCol ? main.cells[gpCol.key] : null
  const rest0 = cols.filter(c => c !== gpCol)
  const topKeys = (top ?? [lead, ...rest0.map(c => c.key).filter(k => k !== lead)]).filter(Boolean).slice(0, 3)
  const big = topKeys.map(k => rest0.find(c => c.key === k)).filter(Boolean)
  const rest = rest0.filter(c => !big.includes(c))
  // (one row that isn't the season's, basketball's per game: the head says so, once)
  const unit = !pg && main.label && !/^season$/i.test(main.label) ? main.label.toLowerCase() : null
  // (the head says only what the page doesn't: the games played; his name, team and position are already on the
  // page: owner 12-18, "all that unnecessary info up there")
  // (games played is on the record over it, "Final, 17 games": not here a second time, owner 12-18)
  const head = unit
  return (
    <section className="sk-ss" style={color ? { '--team': color } : undefined} aria-label={title}>
      <div className="sk-ss-head">
        <span className="sk-ss-title">{title}</span>
        {head && <span className="sk-ss-who"><small>{head}</small></span>}
      </div>
      <div className="sk-ss-big" style={{ '--n': big.length }}>
        {big.map(c => {
          const sub = pg && pg.cells[c.key] != null && pg.cells[c.key] !== '' ? `${pg.cells[c.key]} ${pg.label.toLowerCase()}` : null
          return (
            <div key={c.key} className={cx('sk-ss-bigc', c.key === lead && 'is-lead')}>
              <b>{show(main.cells[c.key])}</b>
              <span>{statName(c)}</span>
              {sub && <small>{sub}</small>}
            </div>
          )
        })}
      </div>
      {rest.length > 0 && (
        <dl className="sk-ss-list">
          {rest.map(c => <div key={c.key}><dt>{statName(c)}</dt><dd>{show(main.cells[c.key])}</dd></div>)}
        </dl>
      )}
      {tags.length > 0 && <div className="sk-ss-tags">{tags.map(t => <span key={t.text} className={cx('sk-ss-tag', t.top && 'is-top')}>{t.text}</span>)}</div>}
    </section>
  )
}
// a stat block's rows from season totals: the season line, and per game where a stat adds up (not a %, a rating, a
// long or an x/y); cols: simParts statCols() shape ({ key, label, val, fmt }) · gp: games played
const AVG_SKIP = /^(gp|pct|fgp|cmp%|rtg|rate|rating|lng|long|grd|grade|pbwr|rbwr|fg|xp|avg|ypc|ypr|ypa)$/i
export function sheetRows(cols, gp) {
  const season = {}, pg = {}
  for (const c of cols) {
    const v = c.val
    season[c.key] = v == null ? null : c.fmt ? c.fmt(v) : (typeof v === 'number' ? v.toLocaleString() : v)
    pg[c.key] = c.key === 'gp' ? null : (typeof v === 'number' && gp > 0 && !AVG_SKIP.test(c.key) && !(c.fmt && String(c.fmt(v)).includes('%')) ? (v / gp).toFixed(1) : null)
  }
  // (the season line alone: no per-game row, owner 12-01)
  return [{ label: 'Season', cells: season }]
}
// a league-rank tag from a leaders board (lib/seasonFacts leaderBoard)
export const rankTag = board => (board?.rank ? { text: board.rank === 1 ? `Leads the league, ${board.label}` : `No. ${board.rank} in the league, ${board.label}`, top: board.rank === 1 } : null)

// League leaders, with his place. board: lib/seasonFacts leaderBoard() ({ label, rank, rows: [{ name, team, value, me, rank }] })
export function LeadersList({ board, name = 'Guest', title = 'League Leaders' }) {
  if (!board) return null
  const fmt = v => (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : typeof v === 'number' ? v.toLocaleString() : v)
  return (
    <section className="sk-sec">
      {/* (his place is his highlighted row: no "Guest #29" over it as well, owner 12-18) */}
      <SectionHead small>{`${title}, ${board.label}`}</SectionHead>
      <div className="bap-list">
        {board.rows.map((r, i) => (
          <div key={r.name + i} className={cx('bap-row bap-row--stripe sk-lead', r.me && 'is-me')}>
            <span className="bap-row-rank">{r.rank ?? i + 1}</span>
            <span className="bap-row-main"><span className="sk-lead-name">{r.me ? <NameTag name={r.name} self /> : r.name}</span><span className="bap-row-sub">{r.team}</span></span>
            <span className="sk-lead-val">{fmt(r.value)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

// A conference table: rank, team, W-L, GB, with lines where the playoff and play-in places end
// rows: [{ short, logo, w, l, gb, me }] · lines: { [index]: label } a rule above that row
export function StandingsTable({ title, rows, lines = {} }) {
  return (
    <section className="sk-sec">
      <SectionHead small>{title}</SectionHead>
      <div className="bap-list sk-std">
        <div className="sk-std-row sk-std-head"><span>#</span><span>Team</span><span>W–L</span><span>GB</span></div>
        {rows.map((r, i) => (
          <div key={r.short} style={{ display: 'contents' }}>
            {lines[i] && <div className="sk-std-div">{lines[i]}</div>}
            <div className={cx('sk-std-row', r.me && 'is-me')}>
              <span className="sk-std-n">{i + 1}</span>
              <span className="sk-std-team">{r.logo ? <img src={r.logo} alt={r.short} loading="lazy" /> : <b>{r.short}</b>}</span>
              <span className="sk-std-rec">{r.w}–{r.l}</span>
              <span className="sk-std-gb">{r.gb}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

// Award winners as rows (the league's MVP, DPOY…): the award, the face or logo, the winner, his line. his: he won it
// rows: [{ key, award, avatar, name (node), line, his, place }] (place: his finish in the race when he didn't win it)
export function AwardRows({ title = 'Season Awards', rows }) {
  if (!rows?.length) return null
  return (
    <section className="sk-sec">
      {title && <SectionHead small>{title}</SectionHead>}
      <div className="bap-list">
        {rows.map(r => (
          <div key={r.key} className={cx('bap-row bap-row--stripe bap-row--tall sk-award-row', r.his ? 'is-gold' : '')}>
            <span className="sk-award-av">{r.avatar}</span>
            <span className="bap-row-main"><span className="bap-row-sub sk-award-what">{r.award}</span><span className="sk-award-who">{r.name}</span>{r.line && <span className="sk-award-line">{r.line}</span>}{r.place && <span className="sk-award-line sk-award-place">{r.place}</span>}</span>
            {r.his ? <span className="bap-chip bap-chip--gold">WON</span> : <span />}
          </div>
        ))}
      </div>
    </section>
  )
}

// ═══ LIVE GAMES ═══════════════════════════════════════════════════════════════════════════════════════════════
// The score bug: the round over two sides (logo, the abbreviation, the score), the clock and LIVE between them,
// each side's colour as a bar, the game's progress under. phase: pre | live | post. side: { short, logo, mark (a drawn badge in place of the logo), color, seed, score, me }
// (place: a soccer club's town beside its crest, lib/clubWord.js, owner 12-02)
// clock: 'Q2 · 2:42' · info: a line under the round (venue, weather) · evt: the latest score, said · result: the post line
// pop: the score that just landed as the old board's popup (owner 11-30): { key, me, right, text } green on the player's
// side, red on the opponent's, under the side that scored, popping in on each score (football and soccer)
export function ScoreBug({ label, sub = null, info = null, away, home, phase, clock = null, progress = 0, evt = null, result = null, win = null, title = false, sym = '@', pop = null }) {
  const side = (s, right) => (
    <div className={cx('sk-bug-side', right && 'is-right', s.me && 'is-me')} style={{ '--c': s.color }}>
      <span className="sk-bug-team">
        {s.mark ?? (s.logo ? <img src={s.logo} alt={s.short ?? ''} draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} /> : <b>{s.short}</b>)}{s.logo && s.place ? <b className="sk-bug-place">{s.place}</b> : null}{s.seed ? <small>{s.seed}</small> : null}
      </span>
      <span key={phase === 'post' ? 'f' : s.score} className={cx('sk-bug-score', phase === 'live' && 'is-tick')}>{s.score}</span>
    </div>
  )
  return (
    <div className={cx('sk-bug', title && 'is-title', phase === 'post' && (win == null ? 'is-drawn' : win ? 'is-won' : 'is-lost'))} data-sk-live={phase}>
      <div className="sk-bug-top">
        <span className="sk-bug-round">{label}{sub && <small>{sub}</small>}</span>
        {phase === 'live' ? <span className="bap-chip bap-chip--live">LIVE</span> : phase === 'post' ? <span className="bap-chip sk-bug-final">FINAL</span> : <span className="bap-chip">PREGAME</span>}
      </div>
      {info && <span className="sk-bug-info">{info}</span>}
      <div className="sk-bug-board">
        {side(away, false)}
        <span className="sk-bug-mid"><i>{sym}</i>{clock && <span className="sk-bug-clock">{clock}</span>}</span>
        {side(home, true)}
      </div>
      <span className="bap-meter sk-bug-meter" style={{ '--h': '3px' }}><i style={{ '--v': Math.round(progress * 100) }} /></span>
      <div className="sk-bug-foot" aria-live="polite">
        {phase === 'post' ? <span className={cx('sk-bug-result', win == null ? '' : win ? 'is-w' : 'is-l')}>{result}</span>
          : pop ? <span key={pop.key} className={cx('sk-bug-pop', pop.me ? 'is-me' : 'is-opp', pop.right && 'is-right')}>{pop.text}</span>
          : evt ? <span className="sk-bug-evt">{evt}</span> : <span className="sk-bug-evt is-quiet">{phase === 'pre' ? 'Pregame' : ' '}</span>}
      </div>
    </div>
  )
}

// Slowest / Slow / pause / Fast / Skip, as a seg. steps: [[mult, label] | 'pause']
const SPEEDS = [[10, 'Slowest'], [4, 'Slow'], 'pause', [1, 'Fast']]
export function SpeedControl({ speed, paused, onSpeed, onPause, onSkip, skipLabel = 'Skip', steps = SPEEDS }) {
  return (
    <div className="bap-seg sk-speed" role="group" aria-label="Game speed" style={{ '--n': steps.length + 1 }}>
      {steps.map(x => (x === 'pause'
        ? <button key="pause" type="button" aria-label="Pause" aria-pressed={!!paused} onClick={onPause} className="sk-speed-pause">{Ico.pause}</button>
        : <button key={x[0]} type="button" aria-pressed={!paused && speed === x[0]} onClick={() => onSpeed(x[0])}>{x[1]}</button>))}
      <button type="button" className="sk-speed-skip" onClick={onSkip}>{Array.isArray(skipLabel) ? <>{skipLabel[0]}<small>{skipLabel[1]}</small></> : skipLabel}</button>
    </div>
  )
}

// Under a live game: the speed while it plays, then one key once it's final. Nothing moves on by itself (owner 11-30):
// the key reads "Next up: <round>" after a win that leads on, Continue otherwise. Both come into view clear of the dock
// and the website's ad rail when the game starts and when it ends.
export function LiveControls({ phase, won, nextLabel = null, doneLabel = 'Continue', onDone, children }) {
  const ref = useRef(null)
  useEffect(() => { if (phase !== 'pre') return whenStill(() => ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })); return undefined }, [phase])
  return (
    <div ref={ref} className="sk-live-ctl">
      {phase !== 'post' ? children : <ActionBar><PrimaryButton onClick={onDone}>{won && nextLabel ? `Next up: ${nextLabel}` : doneLabel}</PrimaryButton></ActionBar>}
    </div>
  )
}

// The game as it happened: the clock, who scored and how, the score after it (his team's plays lit)
// rows: [{ key, at, team, what, score, me }] newest first
export function PlayByPlay({ rows, title = 'Play-by-play', empty = 'Waiting for the first score' }) {
  return (
    <section className="sk-sec sk-pbp">
      <SectionHead small>{title}</SectionHead>
      {rows.length ? (
        <ol className="sk-pbp-list">
          {rows.map(r => (
            <li key={r.key} className={cx(r.me && 'is-me')}>
              <span className="sk-pbp-at">{r.at}</span>
              <span className="sk-pbp-what"><b>{r.team}</b> {r.what}</span>
              <span className="sk-pbp-score">{r.score}</span>
            </li>
          ))}
        </ol>
      ) : <p className="sk-pbp-empty">{empty}</p>}
    </section>
  )
}

// A series as seven pips (basketball): W, L, the games to come
export function SeriesPips({ games, of = 7, label = null }) {
  return (
    <span className="sk-pips" aria-label={label ?? `${games.filter(g => g === 'W').length}–${games.filter(g => g === 'L').length}`}>
      {Array.from({ length: of }, (_, i) => <i key={i} className={games[i] === 'W' ? 'is-w' : games[i] === 'L' ? 'is-l' : ''}>{games[i] ?? ''}</i>)}
    </span>
  )
}

// The road through the playoffs: a step a round (won, lost, live, a bye, to come). steps: [{ key, label, state, val }]
export function PlayoffPath({ steps }) {
  return (
    <ol className="sk-path" style={{ '--n': steps.length }}>
      {steps.map(s => <li key={s.key} className={`is-${s.state}`}><small>{s.label}</small><b>{s.val}</b></li>)}
    </ol>
  )
}

// Between games: the result that just went final and where it leads (the page puts the key to go on under it)
export function Between({ eyebrow, result, line, next = null }) {
  return (
    <div className="bap-panel sk-between">
      <span className="bap-eyebrow bap-eyebrow--accent">{eyebrow}</span>
      <span className="sk-between-res">{result}</span>
      {line && <span className="sk-between-line">{line}</span>}
      {next && <span className="sk-between-next">{next}</span>}
    </div>
  )
}

// ═══ THE END ══════════════════════════════════════════════════════════════════════════════════════════════════
// The season's end on the playoff screen: champions (gold, the trophy), out (the round, the score), missed.
// tone: champ | out | miss
export function EndCard({ tone = 'out', eyebrow, title, line = null, trophy = null, children }) {
  return (
    <div className={cx('sk-endcard', `is-${tone}`)}>
      {trophy && <img className="sk-endcard-trophy" src={trophy} alt="" draggable={false} />}
      {eyebrow && <span className="bap-eyebrow">{eyebrow}</span>}
      <h2 className="sk-endcard-title">{title}</h2>
      {line && <span className="sk-endcard-line">{line}</span>}
      {children}
    </div>
  )
}

// The full-screen beat for a title, a record or an honour: the team's colour as a flat band, the trophy, the title,
// the line, a gold tag, one gold key. The confetti and the victory sound play once; nothing loops.
//   kind: ring | record | honor · team: { name, color, color2 } · tagIcon: node · onClose · auto: ms to close on its own
export function Ceremony({ kind = 'ring', team = null, eyebrow, title, line = null, trophy = null, art = null, tag = null, big = null, sub = null, cta = 'Continue', onClose, auto = 0, confetti = null, sound = false }) {
  useEffect(() => {
    if (confetti) titleConfetti(confetti)
    if (sound) victory({ big: true })
    if (!auto) return undefined
    const t = setTimeout(onClose, auto)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const style = { '--tc': team?.color ?? 'var(--bap-gold)', '--tc2': team?.color2 ?? team?.color ?? '#000' }
  return createPortal(
    <div className={cx('sk-cer', `is-${kind}`, reducedMotion() && 'is-still')} style={style} onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sk-cer-band" aria-hidden="true" />
      <div className="sk-cer-in" onClick={e => e.stopPropagation()}>
        <span className="bap-eyebrow sk-cer-eyebrow">{eyebrow}</span>
        {art ?? (trophy && <img src={trophy} alt="" className="sk-cer-trophy" draggable={false} />)}
        {big != null && <span className="sk-cer-big">{big}</span>}
        <h2 className="sk-cer-title">{title}</h2>
        {line && <span className="sk-cer-line">{line}</span>}
        {sub && <span className="sk-cer-sub">{sub}</span>}
        {tag && <span className="bap-chip bap-chip--gold sk-cer-tag">{tag}</span>}
        <button type="button" className="bap-btn bap-btn--gold bap-btn--lg sk-cer-btn" onClick={onClose}>{cta}</button>
      </div>
    </div>,
    document.body,
  )
}

// An award, an honour or a record: the league's awards-show graphic (owner 12-02: "for preschoolers" before). A dark
// stage, one gold hairline, the award's piece on its plinth, the award named big in white, then a lower third: the
// player's name and team on a slab with the season's numbers beside it. kicker: the short name over the title (DPOY);
// deck: a line under it; stats: [[value, label]] (a plain `line` string when it isn't numbers); art: the trophy.
// Subtle motion only: it fades up once, the hairline draws; nothing loops, and none of it with reduced motion.
// (look: extra classes on the card's root, a Career in another era's: AppCareer.jsx eraLook)
export function AwardCard({ eyebrow, kicker = null, title, deck = null, art = null, who, whoSub = null, stats = null, line = null, edge = null, cta = 'Continue', onClose, auto = 0, sound = false, look = '' }) {
  useEffect(() => {
    if (sound) victory({ big: true })
    if (!auto) return undefined
    const t = setTimeout(onClose, auto)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return createPortal(
    <div className={cx('sk-cer sk-aw', reducedMotion() && 'is-still', look.trim() || null)} style={edge ? { '--aw-edge': edge } : undefined} onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sk-aw-in" onClick={e => e.stopPropagation()}>
        <div className="sk-aw-top"><i className="sk-aw-rule" /><span className="sk-aw-eyebrow">{eyebrow}</span><i className="sk-aw-rule" /></div>
        {art && <div className="sk-aw-art">{art}</div>}
        {kicker && <span className="sk-aw-kicker">{kicker}</span>}
        <h2 className={cx('sk-aw-title', String(title).length > 18 && 'is-long')}>{title}</h2>
        {deck && <p className="sk-aw-deck">{deck}</p>}
        <div className="sk-aw-l3">
          <div className="sk-aw-who"><b>{who}</b>{whoSub && <small>{whoSub}</small>}</div>
          {stats?.length ? (
            <div className="sk-aw-stats">{stats.map(([v, l], i) => <span key={i}><b>{v}</b><small>{l}</small></span>)}</div>
          ) : line ? <div className="sk-aw-line">{line}</div> : null}
        </div>
        <button type="button" className="bap-btn bap-btn--lg sk-aw-btn" onClick={onClose}>{cta}</button>
      </div>
    </div>,
    document.body,
  )
}
// "10 INT, 27 PD, 79 TKL" (or the older "10 INT · 27 PD") → [['10', 'INT'], …]; null when any part isn't a number and its label
export const statPairs = s => {
  const parts = String(s ?? '').split(/\s*·\s*|,\s+/).filter(Boolean)
  const out = parts.map(p => /^([\d.,%:+–-]+)\s+(.+)$/.exec(p.trim())).map(m => (m ? [m[1], m[2].toUpperCase()] : null))
  return out.length && out.every(Boolean) ? out : null
}

// The final report's opening: the result in words, the record, the OVR, the trophy or the round.
// tone: champ | out | miss
export function ResultHero({ tone, eyebrow, title, record, ovr, trophy = null, line = null, children }) {
  return (
    <section className={cx('sk-result', `is-${tone}`)}>
      <div className="sk-result-band" aria-hidden="true" />
      <div className="sk-result-in">
        <div className="sk-result-txt">
          {eyebrow && <span className="bap-eyebrow">{eyebrow}</span>}
          <h1 className="sk-result-title">{title}</h1>
          {line && <span className="sk-result-line">{line}</span>}
          <span className="bap-stats sk-result-stats">
            <Stat v={record} label="Record" size={30} />
            {ovr != null && <Stat v={ovr} label="OVR" size={30} />}
          </span>
        </div>
        {trophy && <img className="sk-result-trophy" src={trophy} alt="" draggable={false} />}
      </div>
      {children}
    </section>
  )
}

// GOAT status: the all-time list as leaderboard rows (rank, face, name, team and years), his row lit. No. 1 carries the
// gold trophy (GoatBadge), his own row too when he took it.
// rows: [{ rank, avatar, name (node), meta, color, me, goat }]
export function RankList({ rows, listRef = null }) {
  return (
    <div className="bap-list sk-ranks" ref={listRef}>
      {rows.map(r => (
        <div key={r.rank} className={cx('bap-row bap-row--stripe sk-rankrow', r.me && 'is-me', r.goat && 'is-gold')} style={r.me || r.goat ? undefined : { '--c': r.color ?? 'transparent' }} data-me={r.me ? '' : undefined}>
          <span className={cx('bap-place', r.rank <= 3 && `is-${r.rank}`)}>{r.rank}</span>
          <span className="sk-rank-who">{r.avatar}<span className="bap-row-main"><span className="sk-rank-name">{r.name}</span>{r.meta && <span className="bap-row-sub">{r.meta}</span>}</span></span>
          {r.goat || (r.me && r.rank === 1) ? <GoatBadge label="GOAT" /> : <span />}
        </div>
      ))}
    </div>
  )
}

// GOAT status keeps the current screen's structure (owner 11-30: "make sure the goat status is more like current one"),
// on the kit's look: GOAT STATUS over the list's name and OF ALL TIME; the check; the countdown from the bottom of the
// list (a tap jumps to the end); then the banner (the player's name, his place huge in gold) or the missed cut, a key
// over the full list and one under it. The page runs the phases; these are its parts, in one centred column (GoatScreen).
export function GoatScreen({ children }) {
  return <div className="sk-goat">{children}</div>
}
export function GoatHead({ title = 'GOAT status', list, eyebrow = null }) {
  return (
    <div className="sk-goat-head">
      <h2>{title}</h2>
      <span className="sk-goat-list-name">{list}</span>
      {eyebrow && <span className="bap-eyebrow">{eyebrow}</span>}
    </div>
  )
}
export function GoatChecking({ label, ms = 900 }) {
  return <div className="sk-goat-check"><Working label={label} ms={ms} /></div>
}
// the countdown: the place being read out, the face, the name, the team (a tap jumps to his place)
export function GoatTicker({ rank, avatar, name, sub, onSkip }) {
  return (
    <button type="button" className="sk-goat-tick" onClick={onSkip} aria-label="Skip the countdown">
      <span className="sk-goat-tick-rank">#{rank}</span>
      {avatar}
      <span className="sk-goat-name">{name}</span>
      {sub ? <span className="sk-goat-sub">{sub}</span> : null}
      <span className="sk-goat-skip">Tap to skip</span>
    </button>
  )
}
// off the list: the words, the OVR, a line
export function GoatMiss({ title = 'Missed the cut', ovr, note = null }) {
  return (
    <div className="bap-panel sk-goat-miss">
      <span className="sk-goat-miss-title">{title}</span>
      <span className="sk-goat-miss-ovr">OVR {ovr}</span>
      {note && <span className="sk-goat-miss-note">{note}</span>}
    </div>
  )
}
// on the list: "<name> is ranked" over the place
export function GoatBanner({ who, rank }) {
  return (
    <div className="sk-goat-banner">
      <span className="sk-goat-banner-who">{who}</span>
      <span className="sk-goat-banner-rank">#{rank}</span>
    </div>
  )
}

// The season's story on the report: the moments as a timeline, the records, the wire's last lines (no milestones, owner
// 12-18: neither their list nor their headlines)
// (fate: { clinched, eliminated } from the standings, so a wire line the result contradicts is not repeated here)
export function StoryList({ story, sport = 'nfl', fate = null }) {
  if (!story) return null
  const { moments = [], records = [], headlines = [] } = story
  const top = trueWire(headlines.filter(h => !h.ms), fate).slice(-3)
  if (!moments.length && !records.length && !top.length) return null
  // a football moment is a play in the game that came next (its card read WEEK 10, VS NEW YORK after nine games):
  // the week on its card is the week it is filed under, not the last one played
  const wkOf = m => /\bWEEK (\d+)\b/i.exec(m.moment?.kicker ?? '')?.[1] ?? m.stop.at
  return (
    <section className="sk-sec">
      <SectionHead small>Season story</SectionHead>
      <div className="bap-list sk-story">
        {records.map(r => (
          <div key={r.id} className="bap-row bap-row--stripe is-gold sk-story-row">
            <span className="sk-story-at">RECORD</span>
            <span className="sk-story-txt"><b>{r.label}: {r.got}</b> <span className="bap-muted">(was {r.value}, {r.holder})</span></span>
            <span />
          </div>
        ))}
        {moments.map((m, i) => (
          <div key={`m${i}`} className="bap-row sk-story-row">
            <span className="sk-story-at">{m.stop.kind === 'playoffs' ? 'PLAYOFFS' : sport === 'bucket' ? `GM ${m.stop.at}` : `WK ${wkOf(m)}`}</span>
            <span className="sk-story-txt"><b>{m.moment.title}</b><br />{m.option.label}</span>
            {m.outcome ? <span className={cx('bap-chip', m.outcome.hit ? 'bap-chip--w' : 'bap-chip--l')}>{m.outcome.hit ? 'PAID OFF' : 'BACKFIRED'}</span> : <span />}
          </div>
        ))}
        {top.map((h, i) => (
          <div key={`h${i}`} className="bap-row sk-story-row">
            {/* (when it happened, not the same NEWS tag on every row: owner 12-18) */}
            <span className="sk-story-at">{h.at ? (sport === 'bucket' ? `GM ${h.at}` : `WK ${h.at}`) : ''}</span>
            <span className="sk-story-txt">{h.text}</span>
            <span />
          </div>
        ))}
      </div>
    </section>
  )
}

// ═══ SHEETS ═══════════════════════════════════════════════════════════════════════════════════════════════════
// The build screen's sheet: from the bottom on a phone, centred on a computer, a title with a square close key,
// over a plain dark scrim (no blur, no tint). It stops above the website's ad rail.
export function SheetShell({ eyebrow = null, title, onClose = null, children, className = '', label }) {
  useEffect(() => {
    if (!onClose) return undefined
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="sk-scrim sk-sheet-wrap" onClick={e => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className={cx('sk-sheet', className)} role="dialog" aria-modal="true" aria-label={label ?? title}>
        <div className="sk-sheet-head">
          <div className="sk-sheet-titles">
            {eyebrow && <span className="bap-eyebrow bap-eyebrow--accent">{eyebrow}</span>}
            <h2 className="sk-sheet-title">{title}</h2>
          </div>
          {onClose && <button type="button" className="bap-iconbtn" onClick={onClose} aria-label="Close">{Ico.close}</button>}
        </div>
        {children}
      </div>
    </div>
  )
}

// the 32-0 cross-promo under a final report (the website only: the page decides)
export function Promo32() {
  return (
    <p className="sk-promo">
      <span>Enjoying Build-A-Player? Check out my college basketball game, <a href="https://32-0game.com" target="_blank" rel="noopener noreferrer">32-0game.com</a></span>
      <a href="https://32-0game.com" target="_blank" rel="noopener noreferrer"><img src="/32-0logocutout.png" alt="32-0" /></a>
    </p>
  )
}
