// The website's "what is this" strip under the home menu and the build screens: four parts,
// one per part of the game (never in the app)
import { IS_APP } from '../lib/platform'
import { teamArt } from '../lib/appArt'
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
    { Icon: IconTrophy, title: 'Play it out', text: 'The ratings play the games. Win the title, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Career, Franchise, the Trait Auction and the Daily Challenge. Every game earns XP and coins, and the best builds go on the leaderboards.' },
  ],
  bucket: [
    { Icon: IconSpin, title: 'Spin for a star', text: 'First a team, then a player off its roster. Some spins land Steph. Some land the end of the bench.' },
    { Icon: IconSpin, title: 'Take the best trait', text: "One trait per player: Steph's jumper, Kyrie's handles, Giannis's size. Fill every slot and the overall is set." },
    { Icon: IconTrophy, title: 'Play it out', text: 'The ratings play the games. Win the title, or go back and build a better one.' },
    { Icon: IconClimb, title: 'Keep building', text: 'Career, Franchise, Blacktop and the Trait Auction. Every game earns XP and coins, and the best builds go on the leaderboards.' },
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

// How it plays, as the game's own pieces (owner 12-01: the numbered paragraphs read vibe-coded): a reel landing on a
// team, a player's best trait taken, a final, a place on the board. The words above stay for search (FEATURES:
// the step titles' long text is the section's description). Our team tags, never a logo (lib/appArt.js teamArt).
const LOOK = {
  nfl: { lg: '', reel: ['BUF', 'KC', 'PHI'], who: 'P. MAHOMES', pos: 'QB', trait: 'ARM', val: 99, alt: ['LEGS', 84], score: [31, 24], opp: 'DAL', unit: 'OVR' },
  bucket: { lg: 'nba', reel: ['BOS', 'GSW', 'DEN'], who: 'S. CURRY', pos: 'PG', trait: 'SHOOTING', val: 99, alt: ['SIZE', 71], score: [118, 109], opp: 'LAL', unit: 'OVR' },
  soccer: { lg: 'soccer', reel: ['ARS', 'MCI', 'RMA'], who: 'E. HAALAND', pos: 'ST', trait: 'FINISHING', val: 98, alt: ['PACE', 89], score: [3, 1], opp: 'BAR', unit: 'OVR' },
  baseball: { lg: 'mlb', reel: ['LAD', 'NYY', 'HOU'], who: 'A. JUDGE', pos: 'RF', trait: 'POWER', val: 99, alt: ['SPEED', 72], score: [6, 3], opp: 'BOS', unit: 'OVR' },
}
const tag = (lg, t) => { try { return teamArt(lg, t) } catch { return '' } }

export default function SiteFeatures({ sport = 'nfl', className = '' }) {
  if (IS_APP) return null   // the website's strip, never in the app (owner 11-30)
  const key = sport === 'bucket' || sport === 'soccer' || sport === 'baseball' ? sport : 'nfl'
  const list = FEATURES[key], L = LOOK[key]
  return (
    <section className={`splash-features hp hp--${key} ${className}`} aria-label="How it plays" aria-describedby={`hp-txt-${key}`}>
      <h2 className="splash-features-head">How to play</h2>
      <p id={`hp-txt-${key}`} className="hp-sr">{list.map(f => `${f.title}. ${f.text}`).join(' ')}</p>
      <ol className="hp-row">
        <li className="hp-step hp-step--spin">
          <div className="hp-reel" aria-hidden="true">
            {L.reel.map((t, i) => <span key={t} className={i === 1 ? 'is-hit' : ''}><img src={tag(L.lg, t)} alt="" draggable={false} /><b>{t}</b></span>)}
          </div>
          <b className="hp-cap">Spin a team</b>
          <small>Then a player off its roster</small>
        </li>
        <li className="hp-step hp-step--pick">
          <div className="hp-pick" aria-hidden="true">
            <div className="hp-pick-who"><b>{L.who}</b><small>{L.pos}</small></div>
            <span className="hp-trait is-on"><small>{L.trait}</small><b>{L.val}</b></span>
            <span className="hp-trait"><small>{L.alt[0]}</small><b>{L.alt[1]}</b></span>
          </div>
          <b className="hp-cap">Take one trait</b>
          <small>The best thing each player does</small>
        </li>
        <li className="hp-step hp-step--play">
          <div className="hp-final" aria-hidden="true">
            <span className="hp-final-tag">FINAL</span>
            <span className="hp-final-row is-win"><b>BUILD</b><i>{L.score[0]}</i></span>
            <span className="hp-final-row"><img src={tag(L.lg, L.opp)} alt="" draggable={false} /><b>{L.opp}</b><i>{L.score[1]}</i></span>
          </div>
          <b className="hp-cap">Play it out</b>
          <small>The ratings play the games</small>
        </li>
        <li className="hp-step hp-step--climb">
          <div className="hp-board" aria-hidden="true">
            <span className="hp-board-row is-you"><i>1</i><b>GUEST</b><em>97</em></span>
            <span className="hp-board-row"><i>2</i><b>TWOMINUTE</b><em>95</em></span>
            <span className="hp-board-row"><i>3</i><b>REDZONE</b><em>94</em></span>
          </div>
          <b className="hp-cap">Climb the board</b>
          <small>Best builds of the day</small>
        </li>
      </ol>
    </section>
  )
}
