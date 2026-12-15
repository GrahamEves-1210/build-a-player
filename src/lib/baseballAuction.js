// TRAIT AUCTION, baseball: the batter or the pitcher, the position the room draws (lib/auctionCore auctionPosFor).
// The batter is Salary Cap's five baseball columns and its pool (data/mlb-salary.js: the 2026 batters and the
// franchise legends with an ESPN headshot). The pitcher has no Salary Cap board, so his five slots are set here the
// way the game groups a pitcher: the fastball (velocity and its shape), the breaking ball (slider, curveball), the
// cutter and the change, control, and stamina with composure. His pool is the 2026 arms and the legends with an ESPN
// headshot, by the same floor as the batters'. A pitch is graded only for a pitcher who throws it (data/mlb-attrs.js),
// so the pitcher's kit is sparse (lib/auctionCore slotKit): a card is the pitches he throws in that slot, and a slot
// he throws none of is never dealt to him. Both are scored with the build screen's OVR (calcBaseballOVR), unrounded.
// Importing this file adds the kit to lib/auctionCore.js; its own file so baseball's rosters stay out of the other
// sports' bundles. The baseball app (lib/baseballAuctionUi.js) and the live worker (live/src/auction.js) import it:
// the worker must be redeployed with it.
import { addAuctionKit, slotKit } from './auctionCore'
import { MLB_SAL_POOL, MLB_SAL_COLS } from '../data/mlb-salary'
import { MLB_ATTR, BAT_TYPES, PIT_TYPES } from '../data/mlb-attrs'
import { MLB_PITCHERS } from '../data/mlb-pitchers'
import { MLB_LEGEND_PITCHERS } from '../data/mlb-legend-pitchers'
import MLB_HEADSHOTS from '../data/mlb-headshots.json'
import { calcBaseballOVR } from '../utils/baseballSimulation'

// the pitcher's five slots (keys are the slots', the types the traits they cover)
export const MLB_AUCTION_PIT_COLS = [
  { key: 'heat',     label: 'FASTBALL',        types: ['velocity', 'fastball'] },
  { key: 'breaking', label: 'BREAKING BALL',   types: ['slider', 'curveball'] },
  { key: 'second',   label: 'CUTTER & CHANGE', types: ['cutter', 'changeup'] },
  { key: 'command',  label: 'CONTROL',         types: ['control'] },
  { key: 'workload', label: 'BODY & MIND',     types: ['stamina', 'composure'] },
]
// the pitchers: the 2026 arms, and the legends with an ESPN headshot (a legend's card always has his face), one row a
// name, the batters' floor on the core traits (a pitch he doesn't throw doesn't count against him)
const CORE = PIT_TYPES.filter(t => !['slider', 'curveball', 'changeup', 'cutter'].includes(t))
const hasPhoto = p => p.espn != null && !!MLB_HEADSHOTS[String(p.espn)]
const floor = p => { const v = CORE.map(t => p.attrs?.[t]).filter(x => x != null); return v.length && v.reduce((s, x) => s + x, 0) / v.length >= 3.0 }
const NOW = new Set(MLB_PITCHERS.map(p => p.name))
export const MLB_AUCTION_PIT_POOL = [
  ...MLB_PITCHERS.map(p => ({ ...p, legend: false })),
  ...MLB_LEGEND_PITCHERS.filter(p => hasPhoto(p) && !NOW.has(p.name)).map(p => ({ ...p, legend: true })),
]
  .filter(p => p.attrs && floor(p))
  .filter((p, i, a) => a.findIndex(q => q.name === p.name) === i)

const kits = {}
export function baseballAuctionKit(pos) {
  const p = pos === 'pit' ? 'pit' : 'bat'
  return (kits[p] ??= p === 'bat'
    ? slotKit({
      sport: 'baseball', pos: 'bat',
      slots: MLB_SAL_COLS.map(c => ({ key: c.key, label: c.label, types: c.types, alt: [] })),
      posTypes: BAT_TYPES, attr: MLB_ATTR, pool: MLB_SAL_POOL,
      ovr: b => calcBaseballOVR(b, BAT_TYPES, 'bat', true),
    })
    : slotKit({
      sport: 'baseball', pos: 'pit', sparse: true,
      slots: MLB_AUCTION_PIT_COLS.map(c => ({ ...c, alt: [] })),
      posTypes: PIT_TYPES, attr: MLB_ATTR, pool: MLB_AUCTION_PIT_POOL,
      ovr: b => calcBaseballOVR(b, PIT_TYPES, 'pit', true),
    }))
}
addAuctionKit('baseball', baseballAuctionKit)
