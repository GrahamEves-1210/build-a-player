import { Link, andList, word, n0, usd } from './wikiBits'
import { BUDGET, AUCTION_SIZE, AUCTION_MIN, RESET_SECS } from '../../lib/auctionCore'
import { TIERS as SAL_TIERS, BUDGET_OPTIONS } from '../../lib/salaryCore'
import { FORFEIT_RATING, blacktopDelta } from '../../lib/rating'
import { INFINITE_PAID } from '../../lib/progress'
import { ITEMS } from '../../lib/cosmetics'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { FRANCHISE_LIVE } from '../../lib/franchiseLive'
import { CFB_LIVE } from '../../lib/cfbLive'
import { CBB_LIVE } from '../../lib/cbbLive'

// The modes outside Career, Franchise and college: the Trait Auction, Blacktop, Salary Cap, Squad Builder,
// the Depth Chart, Sandbox. Every number is read from the module the mode runs on.
const signed = n => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)
const unlocks = ITEMS.filter(i => i.unlock)

export function ModesPage({ go }) {
  const btWin = blacktopDelta({ won: true }), btLoss = blacktopDelta({ won: false })
  return (
    <>
      <p className="wk-lead">The ways to play beyond a single build and season. <Link go={go} to="career">Career</Link>{FRANCHISE_LIVE && <>, <Link go={go} to="franchise">Franchise</Link></>}{(CFB_LIVE || CBB_LIVE) && <> and <Link go={go} to="college">College</Link></>} have their own pages.</p>

      <h2 id="current-all-time">Current and All-Time</h2>
      <p>Current deals today's rosters at their real ratings, which move through the season. All-Time deals each franchise's legends and plays against teams at their best eras. Legends rate higher, so All-Time seasons are tuned to come out only slightly easier.</p>

      <h2 id="auction">Trait Auction</h2>
      <p>A live auction for {word(AUCTION_MIN)} or {word(AUCTION_SIZE)} players. Each starts with {usd(BUDGET)} and five empty rating slots. Every lot is a real player's grade for one slot, and each bid puts the clock back to {RESET_SECS} seconds. The first player to fill all five slots ends the auction, the others' open slots are filled from the deck, and the best overall wins. Places move the online rating.</p>
      <p>About one lot in ten is a double: one player's two best grades sold together for one price. With both slots open, both are filled. With one open, it fills that one and takes the other slot only if its grade is higher than the card already there. With neither open, you can't bid. Team chemistry: two or more different players from the same team in one build each play one grade higher (A to A+, A+ to S), and that counts toward the overall.</p>

      <h2 id="blacktop">Blacktop</h2>
      <p>Live streetball against other players in basketball: 1v1, 2v2 or King of the Hill. Games go to 11, win by 2, with ones and twos and make-it-take-it. Teams can call plays on both ends as the game goes. A win is worth {signed(btWin)} rating and a loss {signed(btLoss)}.</p>
      <p>Leaving the Trait Auction or Blacktop before the end counts as a forfeit: last place, no rewards and {signed(FORFEIT_RATING)} rating.</p>

      <h2 id="salary-cap">Salary Cap</h2>
      <p>A daily board of players in five columns and five price tiers ({SAL_TIERS.map(usd).join(', ')}), priced by rating with the grades hidden. Take one player from each column without going over the day's budget, between {usd(BUDGET_OPTIONS[0])} and {usd(BUDGET_OPTIONS[BUDGET_OPTIONS.length - 1])}. Everyone gets the same board. Infinite deals new boards for practice, and the first {word(INFINITE_PAID)} each day pay rewards.</p>

      <h2 id="squad-builder">Squad Builder</h2>
      <p>Build several players and play one season with all of them on the same real team. The real roster fills every other spot, and each build takes over a starting job. The squad shares one record, and each build keeps his own stats and award chances.{FRANCHISE_LIVE ? ` In football, Franchise has taken its place; Squad Builder is played in basketball${SOCCER_LIVE ? ' and soccer' : ''}.` : ''}</p>

      <h2 id="depth-chart">Depth Chart</h2>
      <p>A quick mini game: three real players, one hidden stat, and ten seconds to put them in order. Every right answer extends the streak, and one miss ends it.</p>

      <h2 id="sandbox">Sandbox</h2>
      <p>Sandbox, switched on from the build screen, opens every player's grades for editing, deals from the starters only, or lets the season be played with any team. Sandbox seasons are never saved, ranked or rewarded. It is free on a normal build; in other modes it is a one-time Shop unlock ({andList(unlocks.map(i => `${i.name}, ${n0(i.price)} coins`))}).</p>
    </>
  )
}
export const MODES_TOC = [
  ['current-all-time', 'Current and All-Time', 'current all-time legends pool'],
  ['auction', 'Trait Auction', 'bid budget online rating auction live'],
  ['blacktop', 'Blacktop', '1v1 2v2 king of the hill koth streetball online forfeit leave'],
  ['salary-cap', 'Salary Cap', 'daily grid budget board infinite'],
  ['squad-builder', 'Squad Builder', 'squad team lineup positions season'],
  ['depth-chart', 'Depth Chart', 'mini game streak'],
  ['sandbox', 'Sandbox', 'custom ratings edit grades starters only one team unlock'],
]
