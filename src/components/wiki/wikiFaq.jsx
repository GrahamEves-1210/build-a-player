import { Link } from './wikiBits'
import { POOLS } from '../RatingsTable'
import { SITE_SUMMARY, NOT_AFFILIATED } from '../../lib/siteCopy'
import { valToGrade } from '../../utils/simulation'

// Questions: the ones people ask about the game, answered from the game's own data. The answers are plain text, so
// the same words go into the page's FAQPage JSON-LD (scripts/prerender-pages.mjs reads faqItems()). The "best player"
// answers rank by the plain average of a player's ratings, the Avg column on the Ratings page: the game's overall
// formulas weigh the traits by position, so this is the simplest fair ranking across the whole pool.

const avg = (p, types) => { const v = types.filter(t => p.attrs?.[t] != null); return v.length ? v.reduce((s, t) => s + p.attrs[t], 0) / v.length : 0 }
// (a legend can be in the pool once per franchise: each man counts once, at his best)
const top = (list, types, n = 3) => [...list].filter(p => p?.attrs).sort((a, b) => avg(b, types) - avg(a, types))
  .filter((p, i, all) => all.findIndex(x => x.name === p.name) === i).slice(0, n)
const named = (list, types) => list.map(p => `${p.name} (${p.team}, ${avg(p, types).toFixed(1)})`)
const words = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export function faqItems() {
  const pool = id => POOLS.find(p => p.id === id)
  const qb = pool('qb'), g = pool('guard'), b = pool('big')
  const qbAll = top(qb.legends, qb.legendTypes), qbNow = top(qb.players, qb.types)
  const gAll = top(g.legends, g.legendTypes), bAll = top(b.legends, b.legendTypes)
  const gNow = top(g.players, g.types, 2), bNow = top(b.players, b.types, 2)
  const fbPos = POOLS.filter(p => p.sport === 'nfl').map(p => p.label)
  return [
    { id: 'what', q: 'What is Build-A-Player?', a: SITE_SUMMARY, to: 'gameplay' },
    { id: 'free', q: 'Is Build-A-Player free?', a: 'Yes. It plays in any web browser with no download, and every mode is free to play. An account saves builds, seasons and careers across devices. Coins, BAP Pro and the Builder Pass are optional purchases for cosmetics, boosts and extras.', to: 'rewards' },
    { id: 'nfl', q: 'Can I create my own NFL player from real players?', a: `Yes. Build-A-Player is a create-a-player game built on real NFL rosters. Pick a position (${words(fbPos)}), spin for a team, spin for one of its players, and keep one of his ratings. Repeat until every slot is filled, then play a 17-game season with the playoffs, the Super Bowl and the awards. Current spins deal today's rosters; All-Time spins deal each franchise's legends.`, to: 'gameplay', hash: 'spinning' },
    { id: 'nba', q: 'Can I build an NBA player?', a: 'Yes. Build-A-Bucket, at build-a-player.com/bucket, builds a guard or a big from real NBA players, current or all-time, and plays him through an 82-game season, the play-in and four best-of-seven rounds.', to: 'seasons', hash: 'nba' },
    { id: 'ratings', q: 'How do the ratings work?', a: 'Every player is graded by hand in each trait of his position on a 0 to 11 scale, shown as letter grades from F to S. The top marks are set by the best ever (Dan Marino\'s arm is an 11), and current players are graded against those marks and updated through the season. A build\'s overall rating (OVR) is a weighted average of its ratings, with each position weighting the traits that win games at that spot, and it never goes past 99.', to: 'gameplay', hash: 'scale' },
    { id: 'best-qb', q: 'Who is the best quarterback in Build-A-Player?', a: `By the average of his ratings, the top quarterback in the game's All-Time pool is ${named(qbAll, qb.legendTypes)[0]}, ahead of ${words(named(qbAll, qb.legendTypes).slice(1))}. Among current quarterbacks the leaders are ${words(named(qbNow, qb.types))}. Grades run from 0 (F) to 11 (S); ${qbAll[0]?.name} averages ${valToGrade(avg(qbAll[0], qb.legendTypes))}.`, to: 'ratings' },
    { id: 'best-nba', q: 'Who are the best NBA players of all time in Build-A-Player?', a: `By the average of their ratings, the top guards in the All-Time pool are ${words(named(gAll, g.legendTypes))}, and the top bigs are ${words(named(bAll, b.legendTypes))}. Among current players the leading guards are ${words(named(gNow, g.types))} and the leading bigs ${words(named(bNow, b.types))}.`, to: 'ratings' },
    { id: 'season', q: 'How is a season simulated?', a: 'The build joins a real team, and the team\'s strength sets the baseline. The build\'s overall moves the win chance up or down, then every game is played one at a time at that chance, each with a real score and the build\'s stat line. The playoffs and the awards follow from those results; nothing is changed after the fact.', to: 'seasons' },
    { id: 'career', q: 'How does Career mode work?', a: 'Career follows one player from the combine and the draft to retirement, in football or basketball. His build becomes his starting ratings; he goes through combine drills, team interviews and the draft, then plays season by season with goals, development points, contracts, trade demands and injuries. A great career ends with a legacy score and a shot at the Hall of Fame.', to: 'career' },
    { id: 'franchise', q: 'How does Franchise mode work?', a: 'Franchise puts the player in charge of a real NFL or NBA team as its general manager and head coach. He builds his own players and his coach on the wheel, then runs the team season after season: the games, the depth chart, the salary cap, re-signings, free agency, scouting, the draft and the coaching staff.', to: 'franchise' },
    { id: 'online', q: 'Can I play against other people?', a: 'Yes. The Trait Auction is a live auction against other players for real players\' traits, and Blacktop is live streetball (1v1, 2v2 and King of the Hill). The Daily Challenge and the daily Salary Cap board give everyone the same spins, with their own leaderboards.', to: 'modes' },
    { id: 'affiliated', q: 'Is Build-A-Player affiliated with the NFL or the NBA?', a: NOT_AFFILIATED, to: 'behind-the-scenes' },
  ]
}

export function FaqPage({ go }) {
  const items = faqItems()
  return (
    <>
      <p className="wk-lead">Short answers to the questions people ask most about Build-A-Player, with links to the pages that go deeper.</p>
      {items.map(it => (
        <section key={it.id}>
          <h2 id={it.id}>{it.q}</h2>
          <p>{it.a}</p>
          {it.to && <p className="wk-hat">More: <Link go={go} to={it.to} hash={it.hash}>{it.to.charAt(0).toUpperCase() + it.to.slice(1).replace(/-/g, ' ')}</Link></p>}
        </section>
      ))}
    </>
  )
}

export const FAQ_TOC = [
  ['what', 'What is Build-A-Player?', 'about game'], ['free', 'Is it free?', 'price cost free'],
  ['nfl', 'Create an NFL player', 'create a player nfl football'], ['nba', 'Build an NBA player', 'basketball bucket'],
  ['ratings', 'How the ratings work', 'grades scale'], ['best-qb', 'Best quarterback', 'goat qb best quarterback'],
  ['best-nba', 'Best NBA players', 'goat nba best'], ['season', 'How a season is simulated', 'simulate sim'],
  ['career', 'How Career works', 'career mode'], ['franchise', 'How Franchise works', 'franchise gm'],
  ['online', 'Playing online', 'multiplayer online auction blacktop'], ['affiliated', 'Affiliation', 'nfl nba official'],
]
