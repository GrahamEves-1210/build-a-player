// TRAIT AUCTION, baseball, in the baseball app: the rules' kit (lib/baseballAuction.js) and how its cards look, the way
// Salary Cap's baseball cards do (BaseballSalaryCap.jsx): the club's cap logo and colours, his ESPN photo (none: the logo).
import './baseballAuction'
import { addAuctionLook } from './auction'
import { MLB_TEAMS } from '../data/mlb-teams'
import MLB_HEADSHOTS from '../data/mlb-headshots.json'
import { MLB_SAL_POOL } from '../data/mlb-salary'
import { MLB_AUCTION_PIT_POOL } from './baseballAuction'
import { HEADSHOT_BASE } from '../utils/simulation'

const CLUB = Object.fromEntries(MLB_TEAMS.map(t => [t.short, t]))
const POOL = { bat: new Map(MLB_SAL_POOL.map(p => [p.name, p])), pit: new Map(MLB_AUCTION_PIT_POOL.map(p => [p.name, p])) }
const photoOf = p => { const f = p?.espn != null ? MLB_HEADSHOTS[String(p.espn)] : null; return f ? `${HEADSHOT_BASE}/${String(f).replace(/\.(webp|png|jpe?g)$/i, '')}.webp` : null }

addAuctionLook('baseball', pos => ({
  label: pos === 'pit' ? 'PITCHER' : 'BATTER',
  // (Shohei Ohtani is in both pools: each position finds its own row)
  photo: name => photoOf(POOL[pos === 'pit' ? 'pit' : 'bat'].get(name)),
  logo: team => `/logos/mlb/${team}.png`,
  teamColor: team => CLUB[team]?.color ?? '#3a2a22',
}))
