// The website's "what is this" strip under the home menu and the build screens: four parts,
// one per part of the game (never in the app)
import { lazy, Suspense } from 'react'
import { IS_APP } from '../lib/platform'
import { teamArt, appImage } from '../lib/appArt'
import { letterColor } from '../lib/gradeColors'
import { FRANCHISE_ART } from '../lib/franchiseLive'
import { Rafters, GavelArt } from './app/AppHome'
const I = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

const IconSpin = () => (
  <svg {...I}><path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21 3 21 9 15 9" /><circle cx="12" cy="12" r="2.5" /></svg>
)
const IconTrophy = () => (
  <svg {...I}><path d="M8 21h8M12 17v4M7 4h10l-1 8a4 4 0 0 1-8 0L7 4z" /><path d="M5 4h2v4a3 3 0 0 1-3-3V4zM19 4h-2v4a3 3 0 0 0 3-3V4z" /></svg>
)
const IconLive = () => (
  <svg {...I}><circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.48M7.76 16.24a6 6 0 0 1 0-8.48M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" /></svg>
)
const IconClimb = () => (
  <svg {...I}><rect x="3" y="13" width="4" height="8" rx="1" /><rect x="10" y="8" width="4" height="13" rx="1" /><rect x="17" y="3" width="4" height="18" rx="1" /></svg>
)

// How to play, in the app intro's words (onboarding/Onboarding.jsx: spin, the trait, play it out), then the rest
const FEATURES = {
  nfl: [
    { Icon: IconSpin, title: 'Spin for a star', text: 'First a team, then a player off its roster. Some spins land Mahomes. Some land the backup.' },
    { Icon: IconSpin, title: 'Take the best trait', text: "One trait per player: Mahomes' arm, Lamar's legs, Allen's frame. Fill all nine and the overall is set." },
    { Icon: IconTrophy, title: 'Play it out', text: 'Sim the build through a full season. Win the title, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Career with its eras, Franchise, the Trait Auction and the 2M Drill. Every game earns XP and coins, and the best builds go on the leaderboards.' },
  ],
  bucket: [
    { Icon: IconSpin, title: 'Spin for a star', text: 'First a team, then a player off its roster. Some spins land Steph. Some land the end of the bench.' },
    { Icon: IconSpin, title: 'Take the best trait', text: "One trait per player: Steph's jumper, Kyrie's handles, Giannis's size. Fill every slot and the overall is set." },
    { Icon: IconTrophy, title: 'Play it out', text: 'Sim the build through a full season. Win the title, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Career with its eras, Franchise, Blacktop and the Trait Auction. Every game earns XP and coins, and the best builds go on the leaderboards.' },
  ],
  soccer: [
    { Icon: IconSpin, title: 'Spin for a star', text: 'First a club, then a player off its squad. Some spins land Haaland. Some land a squad player.' },
    { Icon: IconSpin, title: 'Take the best trait', text: "One trait per player: Haaland's finishing, Mbappé's pace, Kane's vision. Fill every slot and the overall is set." },
    { Icon: IconTrophy, title: 'Play it out', text: 'The ratings play the matches: a Champions League run or a World Cup. Lift it, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Career, Salary Cap and the Trait Auction. Every match earns XP and coins, and the best builds go on the leaderboards.' },
  ],
  baseball: [
    { Icon: IconSpin, title: 'Spin for a star', text: 'First a team, then a hitter or pitcher off its roster. Some spins land Judge. Some land the long man.' },
    { Icon: IconSpin, title: 'Take the best trait', text: "One trait per player: Judge's power, Skenes's fastball, a leadoff man's speed. Fill every slot and the overall is set." },
    { Icon: IconTrophy, title: 'Play it out', text: 'The ratings play 162 games and the postseason. Win it all, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Every game earns XP and coins, and the best builds go on the leaderboards.' },
  ],
}


// How it plays, as the game's own pieces in small (owner 12-01: "more customized to how the game actually makes those
// things look"): the spin screen's two wheels landed (SpinScreen SlotReel's markup and classes, names only, the drum's
// tilt worked out once), the spin's player card with two of his trait cards (the same classes), the sim kit's own score
// bug at the final (sim/SimKit ScoreBug, loaded on its own) and Home's mode cards (AppHome's cards and art, shrunk as one).
// The words above stay for search (FEATURES). Our team tags, never a logo (lib/appArt.js teamArt); real grades off
// the rosters (data/*.js); the cleaned words (lib/termMap.js) as the game shows them.
const LOOK = {
  nfl: {
    lg: '', team: 'TEAM', pl: 'QB',
    teams: [['BUF', 'Buffalo'], ['PHI', 'Philadelphia'], ['KC', 'Kansas City'], ['DET', 'Detroit'], ['DEN', 'Denver']],
    players: [['Garrett', 'Nussmeier'], ['Justin', 'Fields'], ['Patrick', 'Mahomes'], ['Garrett', 'Nussmeier'], ['Justin', 'Fields']],
    tag: 'KC', color: '#E31837', name: 'Patrick Mahomes', pos: 'QB', posColor: '#fb923c', traits: [['ARM', 'A+'], ['SIZE', 'B']],
    bug: { label: 'Championship', sym: 'vs', away: { short: 'KC', color: '#E31837', score: 31, me: true }, home: { short: 'PHI', color: '#004C54', score: 24 }, clock: 'Final', result: 'Champions, 31–24' },
    modes: 'nfl',
  },
  bucket: {
    lg: 'nba', team: 'TEAM', pl: 'PLAYER',
    teams: [['DEN', 'Denver'], ['BOS', 'Boston'], ['GSW', 'Golden State'], ['MEM', 'Memphis'], ['MIA', 'Miami']],
    players: [['Brandon', 'Williams'], ['Moses', 'Moody'], ['Stephen', 'Curry'], ['Brandon', 'Williams'], ['Moses', 'Moody']],
    tag: 'GSW', color: '#1D428A', name: 'Stephen Curry', pos: 'PG', posColor: '#7dd3fc', traits: [['JUMP SHOT', 'S'], ['SIZE', 'C']],
    bug: { label: 'Finals Game 6', sym: '@', away: { short: 'BOS', color: '#007A33', score: 109 }, home: { short: 'GSW', color: '#1D428A', score: 118, me: true }, clock: 'Final', result: 'Won, 118–109' },
    modes: 'bucket',
  },
  soccer: {
    lg: 'soccer', team: 'CLUB', pl: 'PLAYER',
    teams: [['ARS', 'Islington'], ['BVB', 'Dortmund'], ['FCB', 'Munich (Red)'], ['BAR', 'Barcelona'], ['PSG', 'Paris']],
    players: [['Luis', 'Díaz'], ['Jamal', 'Musiala'], ['Harry', 'Kane'], ['Michael', 'Olise'], ['Luis', 'Díaz']],
    tag: 'FCB', color: '#DC052D', name: 'Harry Kane', pos: 'ST', posColor: '#DC052D', traits: [['FINISHING', 'S'], ['PACE', 'C']],
    bug: { label: 'Cup Final', sym: 'v', away: { short: 'FCB', color: '#DC052D', score: 3, me: true }, home: { short: 'RMA', color: '#FFFFFF', score: 1 }, clock: 'Full time', result: 'Champions, 3–1' },
    modes: 'soccer',
  },
}
// baseball's own (owner 12-15): the wheels land New York and Judge; his card with his real grades (data/mlb-batters.js:
// power 11 = S, eye 10 = A+ Discipline); a Game 7 final; baseball's mode cards
LOOK.baseball = {
  lg: 'mlb', team: 'TEAM', pl: 'BATTER',
  teams: [['LAD', 'Los Angeles'], ['HOU', 'Houston'], ['NYY', 'New York'], ['ATL', 'Atlanta'], ['PHI', 'Philadelphia']],
  players: [['Jazz', 'Chisholm Jr.'], ['Cody', 'Bellinger'], ['Aaron', 'Judge'], ['Ben', 'Rice'], ['Jazz', 'Chisholm Jr.']],
  tag: 'NYY', color: '#0C2340', name: 'Aaron Judge', pos: 'RF', posColor: '#f87171', traits: [['POWER', 'S'], ['DISCIPLINE', 'A+']],
  bug: { label: 'Game 7', sym: '@', away: { short: 'NYY', color: '#0C2340', score: 5, me: true }, home: { short: 'LAD', color: '#005A9C', score: 3 }, clock: 'Final', result: 'Champions, 5–3' },
  modes: 'baseball',
}
const tag = (lg, t) => { try { return teamArt(lg, t) } catch { return '' } }

// SlotReel's drum (SpinScreen.jsx): each row turned away from the window's middle, worked out for the still wheel
const ROW = 44, WIN = 120, TOP = (WIN - ROW) / 2 - 2 * ROW
const drum = i => {
  const d = (TOP + i * ROW + ROW / 2 - WIN / 2) / (WIN / 2), dy = -d * WIN / 2
  return `translateY(${dy.toFixed(1)}px) perspective(300px) translateY(${(-dy).toFixed(1)}px) rotateX(${(-Math.sign(d) * Math.pow(Math.abs(d), 1.5) * 32).toFixed(2)}deg)`
}
const Wheel = ({ label, rows }) => (
  <div className="reel-outer reel-locked">
    <div className="reel-label">{label}</div>
    <div className="reel-window">
      <div className="reel-selector" />
      <div className="reel-track" style={{ transform: `translateY(${TOP}px)` }}>
        {rows.map(([a, b], i) => <div key={i} className={`reel-row${i === 2 ? ' is-hit' : ''}`} style={{ height: ROW, transform: drum(i) }}><div className="reel-primary">{a}</div><div className="reel-secondary">{b}</div></div>)}
      </div>
    </div>
    <div className="reel-locked-pip" />
  </div>
)

// the score bug comes with the sim kit's file (the Simulate Season screens' chunk), after the page is up
const ScoreBug = lazy(() => import('./sim/SimKit').then(m => ({ default: m.ScoreBug })))

// Home's MORE WAYS TO PLAY, a few of its cards as they are, drawn at Home's size and shrunk as one (zoom)
const Card = ({ tone, title, cls = '', tag = null, children }) => <span className={`ag-mc ag-mc--${tone} ${cls}`}><span className="ag-mc-head"><b>{title}{tag && <i className="ag-mc-tag ag-mc-tag--eras">{tag}</i>}</b></span>{children}</span>
// (the Trait Auction with its daily tournament panel, as Home's card has it: AppHome AuctionCard, TourneyEvent)
const Auction = () => (
  <span className="ag-mc ag-mc--auction ag-mc--au has-tn hp-au">
    <span className="ag-au-floor"><span className="ag-mc-head"><b>TRAIT AUCTION</b></span><GavelArt /></span>
    <span className="tn-ev tn-ev--card is-open">
      <span className="tn-ev-head"><b>DAILY TOURNAMENT</b></span>
      <span className="tn-ev-body"><span className="tn-ev-stat"><small>EVERY DAY</small><b className="tn-ev-clock">12–1 PM</b><span className="tn-ev-at">ET</span></span></span>
    </span>
  </span>
)
function Modes({ sport }) {
  if (sport === 'nfl') return (
    <>
      <Card tone="fr" cls="ag-mc--fr-wide hp-mc-wide" title="FRANCHISE"><span className="ag-fr-art"><img src={FRANCHISE_ART.card} alt="" width="450" height="300" loading="lazy" decoding="async" draggable={false} /></span></Card>
      <Card tone="career" title="CAREER" tag="NOW WITH ERAS"><Rafters career={null} /><img className="ag-art ag-art--hero" src="/modes/clean/fig-qb.webp" alt="" loading="lazy" decoding="async" draggable={false} /></Card>
      <Auction />
    </>
  )
  return (
    <>
      <Card tone="career" cls="hp-mc-wide" title="CAREER" tag={sport === 'bucket' ? 'NOW WITH ERAS' : null}><Rafters career={null} sport={sport} /></Card>
      {sport === 'bucket'
        ? <Card tone="blacktop" title="BLACKTOP"><img className="ag-mc-court" src="/courts/thumbs/ct-blacktop.webp" alt="" loading="lazy" decoding="async" draggable={false} /><span className="ag-paint"><b>1V1</b><b>2V2</b><b>KOTH</b></span></Card>
        : <Card tone="salary" title="SALARY CAP"><span className="ag-mc-shot"><img src={appImage(sport === 'baseball' ? '/modes/baseball-salary.webp' : '/modes/soccer-salary.webp')} alt="" loading="lazy" decoding="async" draggable={false} /></span></Card>}
      <Auction />
    </>
  )
}

export default function SiteFeatures({ sport = 'nfl', className = '' }) {
  if (IS_APP) return null   // the website's strip, never in the app (owner 11-30)
  const key = sport === 'bucket' || sport === 'soccer' || sport === 'baseball' ? sport : 'nfl'
  const list = FEATURES[key], L = LOOK[key]
  const side = s => ({ ...s, logo: tag(L.lg, s.short) })
  return (
    <section className={`splash-features hp hp--${key} ${className}`} aria-label="How it plays" aria-describedby={`hp-txt-${key}`}>
      <h2 className="splash-features-head">How to play</h2>
      <p id={`hp-txt-${key}`} className="hp-sr">{list.map(f => `${f.title}. ${f.text}`).join(' ')}</p>
      <ol className="hp-row">
        <li className="hp-step hp-step--spin">
          <div className="hp-pic hp-spin" aria-hidden="true">
            <div className="reels-wrap">
              <div className="reel-tri reel-tri-l" />
              <div className="reels-row">
                <Wheel label={L.team} rows={L.teams} />
                <Wheel label={L.pl} rows={L.players} />
              </div>
              <div className="reel-tri reel-tri-r" />
            </div>
          </div>
          <b className="hp-cap">Spin a team</b>
        </li>
        <li className="hp-step hp-step--pick">
          <div className="hp-pic hp-pick" aria-hidden="true" style={{ '--qb-bg': L.color }}>
            <div className="qb-reveal-card">
              <img className="hp-pick-tag" src={tag(L.lg, L.tag)} alt="" draggable={false} />
              <div className="qb-reveal-text"><div className="qb-reveal-name">{L.name}</div></div>
              <div className="qb-reveal-pos" style={{ '--pos': L.posColor }}>{L.pos}</div>
            </div>
            {L.traits.map(([t, g]) => (
              <div key={t} className="attr-chip" style={{ '--chip-col': letterColor(g) }}>
                <div className="chip-text"><span className="chip-name">{t}</span></div>
                <span className="chip-val">{g}</span>
              </div>
            ))}
          </div>
          <b className="hp-cap">Take one trait from each</b>
        </li>
        <li className="hp-step hp-step--play">
          <div className="hp-pic hp-final" aria-hidden="true">
            <Suspense fallback={null}>
              <ScoreBug label={L.bug.label} sym={L.bug.sym} title phase="post" away={side(L.bug.away)} home={side(L.bug.home)} clock={L.bug.clock} progress={1} result={L.bug.result} win />
            </Suspense>
          </div>
          <b className="hp-cap">Play it out</b>
        </li>
        <li className="hp-step hp-step--more">
          <div className="hp-pic hp-modes" aria-hidden="true">
            <div className={`hp-home ag-home--${L.modes}`}><Modes sport={L.modes} /></div>
          </div>
          <b className="hp-cap">More ways to play</b>
        </li>
      </ol>
    </section>
  )
}
