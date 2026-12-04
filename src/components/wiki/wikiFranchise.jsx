import { useMods, Loading, andList, word, Word } from './wikiBits'
import { NBA_FRANCHISE_LIVE } from '../../lib/franchiseLive'

// Franchise (FRANCHISE_LIVE): the GM mode. The numbers come from its engine (lib/franchise2), loaded with this page only.
const MODS = [
  ['fr-draft', () => import('../../lib/franchise2/draft')],
  ['fr-contracts', () => import('../../lib/franchise2/contracts')],
  ['fr-market', () => import('../../lib/franchise2/market')],
  ['fr-coach', () => import('../../lib/franchise2/coach')],
  ['fr-carousel', () => import('../../lib/franchise2/carousel')],
  ['fr-index', () => import('../../lib/franchise2/index')],
]
// (components/franchise2/Setup.jsx MAX_BUILDS: the screen keeps it; reading it here would load the screen and its CSS)
const MAX_BUILDS = 8
const title = s => s.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase())

export function FranchisePage() {
  const got = useMods(MODS)
  if (!got) return <Loading />
  const [D, K, M, Co, Ca, Ix] = got
  return (
    <>
      <p className="wk-lead">Franchise puts the player in charge of a real {NBA_FRANCHISE_LIVE ? 'NFL or NBA' : 'NFL'} team as general manager and head coach, season after season. The device keeps {word(Ix.SLOTS_N)} franchise saves.</p>

      <h2 id="setup">Setting up</h2>
      <p>Pick a team, then build up to {MAX_BUILDS} players of his own on the normal build screen. They join as rookies on the rookie wage scale. The head coach is built the same way: the wheel lands on the league's real head coaches, and each spin keeps one of five ratings ({andList(Co.CTYPES.map(t => Co.CLABEL[t].toLowerCase()))}). Then pick his style: {andList(Object.values(Co.STYLES).map(s => title(s.name)))}.</p>

      <h2 id="season">The season</h2>
      <p>The football side plays the NFL's 17-game schedule with a bye, and seven teams in each conference make the playoffs. Injuries follow the league's real rates by position, and the depth chart runs two deep. Some weeks bring a decision, such as a receiver who wants more targets or a trade call before the deadline, and the answer moves team chemistry.</p>
      <p>The team's own game plays like a broadcast, with the scorebug, the play-by-play and the box score. Key moments are real snaps inside that game: the player calls the play and runs it as a mini game.</p>

      <h2 id="staff">Coaching staff</h2>
      <p>Every team opens with its real head coach and coordinators. Whoever calls a side's plays uses his play-calling grade. The offseason starts on Black Monday: teams fire coaches after bad years, the player decides on his own coordinators, and he interviews up to {word(Ca.IV_N)} candidates for each opening.</p>

      <h2 id="cap">Contracts and the cap</h2>
      <p>The cap is the real one, ${K.capOf(2026)}M in 2026 and about 5% higher each year after. Real players keep their real contracts, and cutting a player leaves the bonus still owed as dead money. An expiring deal is negotiated with the agent on years, money and signing bonus; a lowball costs patience, and when it runs out the player tests the market. The franchise tag can be used once a year.</p>
      <p>Free agency runs {word(M.FA_DAYS)} days. Other teams bid too, and each free agent signs for the best mix of money, a contender, a starting job and the coach.</p>

      <h2 id="draft">Scouting and the draft</h2>
      <p>Each class holds about 300 prospects at real schools, with their true ratings hidden. The scouts get {word(D.PER_WEEK({ coach: {} }))} assignments a week for film and college games, then the Senior Bowl, the combine, pro days and {D.VISITS} pre-draft visits. The media's big board and the other teams misjudge some players, and nobody knows the gems from the busts until after the draft. The draft runs {word(D.ROUNDS_N)} rounds, with trades.</p>
      <p>Every player has a hidden potential, described as a scout would put it (a "Pro Bowl ceiling"). He grows toward it with age, playing time and coaching.</p>

      {NBA_FRANCHISE_LIVE && (
        <>
          <h2 id="nba">NBA Franchise</h2>
          <p>The basketball side runs on the NBA's own calendar and rules: an 82-game schedule with the All-Star break and the trade deadline, the play-in, the draft lottery and a two-round draft. The cap has the luxury tax, the aprons and Bird rights.</p>
        </>
      )}
    </>
  )
}
export const FRANCHISE_TOC = [
  ['setup', 'Setting up', 'franchise team builds coach style spin'],
  ['season', 'Franchise season', 'schedule events chemistry injuries depth chart game day key moments'],
  ['staff', 'Coaching staff', 'play caller coordinator head coach black monday carousel fire hire interview'],
  ['cap', 'Contracts and the cap', 'salary cap dead money rookie scale negotiate agent franchise tag free agency'],
  ['draft', 'Scouting and the draft', 'scouting draft class gem bust visits combine potential'],
  ...(NBA_FRANCHISE_LIVE ? [['nba', 'NBA Franchise', 'basketball lottery luxury tax apron bird rights']] : []),
]
export { Word }
