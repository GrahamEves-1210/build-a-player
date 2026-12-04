import RatingsTable, { POOLS, RATINGS_DATES, fmtDate, poolCounts, useLazyPools } from '../RatingsTable'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { BASEBALL_LIVE } from '../../lib/baseballLive'
import { CBB_LIVE } from '../../lib/cbbLive'
import { CFB_LIVE } from '../../lib/cfbLive'
import { FRANCHISE_LIVE } from '../../lib/franchiseLive'
import { BAT_TYPES, PIT_TYPES, MLB_ATTR } from '../../data/mlb-attrs'
import { Link, andList } from './wikiBits'
import { GameplayPage, GAMEPLAY_TOC } from './wikiGame'
import { CareerPage, CAREER_TOC } from './wikiCareer'
import { FranchisePage, FRANCHISE_TOC } from './wikiFranchise'
import { CollegePage, COLLEGE_TOC } from './wikiCollege'
import { SoccerPage, SOCCER_TOC } from './wikiSoccer'
import { ModesPage, MODES_TOC } from './wikiModes'
import { RewardsPage, REWARDS_TOC } from './wikiRewards'

// The wiki's pages. Each is a component plus its section list, which feeds search. The numbers on the pages are
// read from the modules the game runs on, so a change to a price, a rule or a roster shows on the next build.
// A mode's page or section appears only while its switch is on (lib/*Live.js), search included.
// Trimmed 12-03 (owner: "obviously AI vibe-coded"): Questions, Seasons, Leaderboards and Behind the scenes were
// folded into Overview, Gameplay, Rewards and Ratings; Wiki.jsx sends their old addresses on.

const sportName = sport => (sport === 'nfl' ? 'Football' : sport === 'soccer' ? 'Soccer' : sport === 'baseball' ? 'Baseball' : 'Basketball')
const COLLEGE_ON = CFB_LIVE || CBB_LIVE
const poolName = c => `${sportName(c.sport)}: ${c.label === sportName(c.sport) ? 'forwards and midfielders' : c.label}`

// ── Overview ─────────────────────────────────────────────────────────────────
function MainPage({ go }) {
  const fbPos = POOLS.filter(p => p.sport === 'nfl').map(p => p.label)
  return (
    <>
      <p className="wk-lead">Build-A-Player is a free sports game played in the browser. Every rating on a build comes from a different real player: the first wheel lands on a team, the second on one of its players, and the build keeps one of his ratings. Fill every slot and the build gets an overall rating, then plays a season{FRANCHISE_LIVE ? ', a career or a franchise' : ' or a career'}.</p>

      <h2 id="sports">Sports</h2>
      <ul>
        <li><b>Football</b> builds an NFL {andList(fbPos)}{CFB_LIVE ? ', and has a college football mode' : ''}.</li>
        <li><b>Basketball</b>, called Build-A-Bucket and found at <a href="/bucket">/bucket</a>, builds an NBA guard or big{CBB_LIVE ? ', and has a college basketball mode' : ''}.</li>
        {SOCCER_LIVE && <li><b>Soccer</b>, at <a href="/soccer">/soccer</a>, builds a striker from Champions League players or World Cup legends.</li>}
        {BASEBALL_LIVE && <li><b>Baseball</b> builds a batter or a pitcher.</li>}
      </ul>

      <h2 id="accounts">Accounts</h2>
      <p>The game is free and needs no download. Everything can be played as a guest, but only an account earns XP and coins, appears on the leaderboards and keeps builds, seasons and careers across devices.</p>

      <h2 id="start">Getting started</h2>
      <p><Link go={go} to="gameplay">How to play</Link> covers spinning, the rating scale and how seasons are simulated. <Link go={go} to="ratings">Player ratings</Link> lists every player in the game with his grades.</p>
    </>
  )
}

// ── Baseball (only while BASEBALL_LIVE is on) ────────────────────────────────
function BaseballPage() {
  return (
    <>
      <p className="wk-lead">Baseball builds a batter or a pitcher from real MLB players, nine ratings each. A pitch spin only lands on a pitcher who throws that pitch.</p>
      <h2 id="ratings">Ratings</h2>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Position</th><th>Ratings</th></tr></thead>
          <tbody>
            <tr><td>Batter</td><td>{BAT_TYPES.map(t => MLB_ATTR[t]?.label ?? t).join(', ')}</td></tr>
            <tr><td>Pitcher</td><td>{PIT_TYPES.map(t => MLB_ATTR[t]?.label ?? t).join(', ')}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  )
}

// ── Ratings ──────────────────────────────────────────────────────────────────
function RatingsPage({ query, pool }) {
  useLazyPools()
  const counts = poolCounts()
  return (
    <>
      <p>Every player the wheels can land on. Click a column to sort. Avg is the plain average of a player's ratings.</p>
      <h2 id="table" style={{ marginTop: 18 }}>All players</h2>
      <RatingsTable key={`${query}|${pool}`} initialQuery={query} initialPool={pool} />
      <p className="wk-note">Last change: {fmtDate(RATINGS_DATES.all)}. Spot a rating that looks wrong? Email <a href="mailto:buildaplayer@outlook.com">buildaplayer@outlook.com</a>.</p>

      <h2 id="how-rated">How players are rated</h2>
      <p>Every rating is set by hand on the 0–11 scale, position by position. The top of the scale is anchored by the best ever: Dan Marino's arm is an 11, and so are Tom Brady's processing and leadership. Current players are graded against those marks and updated through the season. All-Time pools are picked franchise by franchise.</p>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Pool</th><th className="num">Current</th><th className="num">All-Time</th><th>Last changed</th></tr></thead>
          <tbody>{counts.map(c => <tr key={c.id}><td>{poolName(c)}</td><td className="num">{c.current || '…'}</td><td className="num">{c.legends || '…'}</td><td>{fmtDate(c.updated)}</td></tr>)}</tbody>
        </table>
      </div>
      {SOCCER_LIVE && <p className="wk-note">In soccer, Current is the Champions League pool and All-Time the World Cup legends.</p>}
    </>
  )
}

// slug, title (the page list), heading (the page's h1, if not the title), description (meta and search), the page,
// its sections ([id, label, search words])
export const PAGES = [
  { slug: 'main', title: 'Overview', heading: 'Build-A-Player Wiki', description: `How Build-A-Player works: spinning, ratings, seasons, Career${FRANCHISE_LIVE ? ', Franchise' : ''}${COLLEGE_ON ? ', college' : ''}${SOCCER_LIVE ? ', soccer' : ''}, the other modes, rewards and every player's ratings.`, Component: MainPage,
    toc: [['sports', 'Sports', 'football basketball bucket soccer'], ['accounts', 'Accounts', 'free price guest account sign in save']] },
  { slug: 'gameplay', title: 'How to play', description: 'How a build works in Build-A-Player: spins and respins, the 0–11 rating scale, each position\'s ratings, the overall rating, and how NFL and NBA seasons are simulated.', Component: GameplayPage, toc: GAMEPLAY_TOC },
  { slug: 'career', title: 'Career', description: 'Career mode: the draft, seasons, contracts and trades, development, aging, legacy and the Hall of Fame.', Component: CareerPage, toc: CAREER_TOC },
  ...(FRANCHISE_LIVE ? [{ slug: 'franchise', title: 'Franchise', description: 'Franchise mode: run a real NFL or NBA team. The coach, the season, the staff, the salary cap, free agency, scouting and the draft.', Component: FranchisePage, toc: FRANCHISE_TOC }] : []),
  ...(COLLEGE_ON ? [{ slug: 'college', title: 'College', description: `${andList([...(CFB_LIVE ? ['College Football'] : []), ...(CBB_LIVE ? ['College Basketball'] : [])])}: offers, class years, the season, awards, the transfer portal and the draft.`, Component: CollegePage, toc: COLLEGE_TOC }] : []),
  ...(SOCCER_LIVE ? [{ slug: 'soccer', title: 'Soccer', description: 'Soccer: the striker\'s ratings, the Champions League and World Cup pools, and the season.', Component: SoccerPage, toc: SOCCER_TOC }] : []),
  ...(BASEBALL_LIVE ? [{ slug: 'baseball', title: 'Baseball', description: 'Baseball: batters, pitchers and their ratings.', Component: BaseballPage, toc: [['ratings', 'Ratings', 'batter pitcher']] }] : []),
  { slug: 'modes', title: 'Other modes', description: 'Current and All-Time, the Trait Auction, Blacktop, Salary Cap, Squad Builder, the Depth Chart and Sandbox.', Component: ModesPage, toc: MODES_TOC },
  { slug: 'rewards', title: 'Rewards', description: 'XP and levels, the Daily tab, coins and the Shop, the Builder Pass, BAP Pro, cards, achievements and leaderboards.', Component: RewardsPage, toc: REWARDS_TOC },
  { slug: 'ratings', title: 'Player ratings', description: 'Every player rating in Build-A-Player, current and all-time, sortable and searchable, with how the ratings are set.', Component: RatingsPage,
    toc: [['table', 'All players', 'players table search sort'], ['how-rated', 'How players are rated', 'anchors Marino Brady hand graded']] },
]

export const SEARCH_INDEX = PAGES.flatMap(p => [
  { slug: p.slug, anchor: null, label: p.title, page: p.title, keywords: p.description },
  ...p.toc.map(([id, label, keywords = '']) => ({ slug: p.slug, anchor: id, label, page: p.title, keywords })),
])
export { POOLS, useLazyPools }
