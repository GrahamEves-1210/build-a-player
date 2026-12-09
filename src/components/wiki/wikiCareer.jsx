import { Link, useMod, Loading, andList, word, Word, grade, pct } from './wikiBits'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { CFB_LIVE } from '../../lib/cfbLive'
import { CBB_LIVE } from '../../lib/cbbLive'
import { K_LIVE } from '../../lib/kLive'

// Career: every number here is read from lib/career.js (loaded with this page), the module the mode runs on.
const loadCareer = () => import('../../lib/career')
const POS_WORD = { qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', db: 'DB', dl: 'DL', lb: 'LB', ol: 'OL', k: 'K' }

export function CareerPage({ go }) {
  const C = useMod('career', loadCareer)
  if (!C) return <Loading />
  const nfl = C.SPORT.nfl, nba = C.SPORT.bucket
  const fbPos = nfl.positions.map(p => POS_WORD[p] ?? p.toUpperCase())
  const age = (sport, pos, extra = {}) => C.retireAge({ sport, pos, ovr: 80, durability: 5, ...extra })
  const retireRows = nfl.positions.map(p => [POS_WORD[p], age('nfl', p), p === 'k' ? age('nfl', p, { ovr: 90 }) : age('nfl', p, { ovr: 92, durability: 8 })])
  const deadline = C.deadlineGame({ sport: 'bucket', active: { base: { games: Array(82).fill(0) } } })
  return (
    <>
      <p className="wk-lead">Career follows one player from the draft to retirement, in football ({andList(fbPos)}), basketball{SOCCER_LIVE ? ' or soccer' : ''}. A career runs up to {C.MAX_SEASONS} seasons, starting in 2026.</p>

      <h2 id="start">Getting started</h2>
      <p>The career opens with a normal build at the chosen position, which becomes the player's starting ratings. He is named and his face is drawn in the face creator; it is never a real player's photo. A basketball career stays at the spot it was built for, PG through C.{(CFB_LIVE || CBB_LIVE) && <> A career can also <Link go={go} to="college" hash="start-in-college">start in college</Link>.</>}</p>
      <p>Big plays are mini games. The setting can be Advanced (full-screen games), Simple (quick ones) or None, which decides them from his grades.</p>

      <h2 id="draft">The combine and the draft</h2>
      <p>Combine drills are played as mini games matched to the position, with one redo each. A strong combine can move a mid-round prospect up a round, but a top pick's spot is mostly settled by his tape. Four teams near his projected range interview him. The draft runs {word(nfl.draft.rounds)} rounds in football and {word(nba.draft.rounds)} in basketball, and the slot sets his rookie contract. A player nobody takes signs as an undrafted free agent.</p>

      <h2 id="seasons">Seasons</h2>
      <p>Football plays a week at a time and basketball {word(nba.step)} games at a time, on the same engines as a normal season. A player who isn't the best at his position starts as a backup and has to win the job.</p>
      <p>Each season sets three goals based on his overall and role, and meeting {word(C.GOAL_POINT_AT)} of them earns a development point. Late in close games, and in every playoff game, a key moment can stop on a mini game played as the real snap or possession. Football's bye week falls between Weeks {C.BYE_FIRST} and {C.BYE_LAST}: extra work on a drill for a shot at an upgrade, or rest for durability. Injury risk follows durability, which starts from his frame and gets worse after 31.</p>

      <h2 id="contracts">Contracts and trades</h2>
      <p>When a deal runs out, three teams make offers: his own team, a contender paying less and a team paying more. He can negotiate with one of them for more money, another year, a no-trade clause or a starting job, but every ask costs some of the team's patience. Reputation, from 1 to 10, gives him more leverage, wins ties on the depth chart and can bring a shoe deal.</p>
      <p>Once in each year of his contract he can demand a trade, at a cost of two reputation. A request to go to a contender is granted {pct(C.TRADE_ODDS.contender)} of the time; a request to go anywhere always is. The deadline is after Week 9 in football and around game {deadline} in basketball.</p>

      <h2 id="development">Development</h2>
      <p>Development points buy grades. In football a player earns two a year while young and one a year in his prime; in basketball, two in each of his first two seasons and one in each of the next four. Awards, All-Pro or All-NBA selections, meeting the season's goals and winning the camp drill each add one more.</p>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>One grade up</th><th className="num">Points</th></tr></thead>
          <tbody>
            <tr><td>Up to {grade(8)}</td><td className="num">{C.stepCost(5)}</td></tr>
            <tr><td>{grade(9)} to {grade(10)}</td><td className="num">{C.stepCost(9)}</td></tr>
            <tr><td>{grade(10)} to {grade(11)}</td><td className="num">{C.stepCost(10)}</td></tr>
          </tbody>
        </table>
      </div>
      <p>A trait late in its window costs double, up to {C.COST_MAX} points. Size can be raised {word(C.UPGRADE_CAP.size)} times in a career and speed {word(C.UPGRADE_CAP.speed)} times.</p>

      <h2 id="aging">Aging and retirement</h2>
      <p>Athletic traits go first: speed, burst and bounce, then strength, then technique. Reads, leadership and the jump shot never fade. Every build has a specialty, its best one or two traits, which keep improving {word(C.SPEC_TRAIN)} years longer and start to slip later.</p>
      <p>A player can retire from age 29 or after eight seasons. Otherwise the career ends at the age limit for his position or when free agency brings no offers.</p>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Position</th><th className="num">Last age</th><th className="num">Elite and durable</th></tr></thead>
          <tbody>
            {retireRows.map(([p, a, b]) => <tr key={p}><td>{p}</td><td className="num">{a}</td><td className="num">{b}</td></tr>)}
            <tr><td>Basketball</td><td className="num">{age('bucket', 'guard')}</td><td className="num">{age('bucket', 'guard', { ovr: 92, durability: 8 })}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="wk-note">Elite and durable: an overall of 90 or more with durability of 7 or more{K_LIVE ? ' (for a kicker, an overall of 86 or more)' : ''}.</p>

      <h2 id="legacy">Legacy and the Hall of Fame</h2>
      <p>Legacy adds up seasons played, Pro Bowl or All-Star selections, All-Pro or All-NBA teams, awards, titles, playoff runs, records and career stats. The same formula scores the real greats, so a finished career ranks against them at his position. {Word(C.LEGACY_TIERS.length)} tiers run from {C.LEGACY_TIERS[0]?.[1]} to {C.LEGACY_TIERS[C.LEGACY_TIERS.length - 1]?.[1]}.</p>
      <p>At retirement his case goes to the Hall of Fame. Like the real halls, the committee never publishes a vote count: he is elected or he is not, and the strongest cases go in with the first class he is eligible for.</p>

      {SOCCER_LIVE && (
        <>
          <h2 id="soccer">Soccer careers</h2>
          <p>A striker starts in an academy and signs his first contract from there. His club plays its league, its domestic cup and Europe, transfer windows open between seasons, and a call-up can take him to the World Cup. The Golden Boot and the Ballon d'Or are the top individual honors.</p>
        </>
      )}
    </>
  )
}
export const CAREER_TOC = [
  ['start', 'Getting started', 'new career position name face creator mini games advanced simple none'],
  ['draft', 'The combine and the draft', 'combine drills interviews draft rookie deal undrafted'],
  ['seasons', 'Career seasons', 'depth chart backup goals key moments bye week injuries durability'],
  ['contracts', 'Contracts and trades', 'contract offers patience trade demand deadline contender reputation shoe deal'],
  ['development', 'Development', 'dev points upgrade cost S grade A+'],
  ['aging', 'Aging and retirement', 'retire age decline specialty'],
  ['legacy', 'Legacy and the Hall of Fame', 'legacy score all-time greatest hall of fame'],
  ...(SOCCER_LIVE ? [['soccer', 'Soccer careers', 'academy transfer ballon d\'or world cup']] : []),
]
