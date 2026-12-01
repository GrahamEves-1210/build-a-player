// The website's "what is this" strip under the home menu and the build screens: four parts,
// one per part of the game (never in the app)
import { IS_APP } from '../lib/platform'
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

export default function SiteFeatures({ sport = 'nfl', className = '' }) {
  if (IS_APP) return null   // the website's strip, never in the app (owner 11-30)
  const list = FEATURES[sport === 'bucket' || sport === 'soccer' || sport === 'baseball' ? sport : 'nfl']
  return (
    <section className={`splash-features${sport === 'bucket' ? ' splash-features--bucket' : sport === 'soccer' ? ' splash-features--soccer' : sport === 'baseball' ? ' splash-features--baseball' : ''} ${className}`} aria-label="How it plays">
      <h2 className="splash-features-head">How to play</h2>
      {list.map(({ Icon, title, text }, i) => (
        <div key={title} className="splash-feature" style={{ '--i': i }}>
          <span className="splash-feature-icon"><Icon /></span>
          <div className="splash-feature-title">{title}</div>
          <p className="splash-feature-desc">{text}</p>
        </div>
      ))}
    </section>
  )
}
