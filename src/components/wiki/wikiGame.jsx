import { POOLS, gradeColor } from '../RatingsTable'
import { Link, Weights } from './wikiBits'
import {
  calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDB, calcOVRDL, calcOVRLB, calcOVROL, calcOVRK,
  ATTR_WEIGHT, RB_ATTR_WEIGHT, WR_ATTR_WEIGHT, TE_ATTR_WEIGHT, DB_ATTR_WEIGHT, DL_ATTR_WEIGHT, LB_ATTR_WEIGHT,
} from '../../utils/simulation'
import { calcBucketOVR, OVR_WEIGHTS } from '../../utils/bucketSimulation'
import { OL_ATTR_WEIGHT } from '../../data/ols'
import { K_ATTR_WEIGHT } from '../../data/ks'
import { LB_LIVE } from '../../lib/lbLive'
import { OL_LIVE } from '../../lib/olLive'
import { K_LIVE } from '../../lib/kLive'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { FRANCHISE_LIVE } from '../../lib/franchiseLive'

// How to play: the build, the scale, the positions, the overall, and how a season is simulated (Seasons was its own
// page until 12-03). The positions, their ratings, the weights and every example overall are read from the game's
// own modules.

const GRADES = ['F', 'D', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S']
const NAME = { qb: 'Quarterback', rb: 'Running back', wr: 'Wide receiver', te: 'Tight end', db: 'Defensive back (CB, S)', dl: 'Defensive line (EDGE, DT)', lb: 'Linebacker', ol: 'Offensive line (T, G, C)', k: 'Kicker', guard: 'Guard (PG, SG, SF)', big: 'Big (PF, C)', st: 'Striker' }
// every football position's overall, with its weights (OL and K keep theirs in their data files)
export const NFL_OVR = [
  ['qb', calcOVR, ATTR_WEIGHT], ['rb', calcOVRRB, RB_ATTR_WEIGHT], ['wr', calcOVRWR, WR_ATTR_WEIGHT], ['te', calcOVRTE, TE_ATTR_WEIGHT],
  ...(OL_LIVE ? [['ol', calcOVROL, OL_ATTR_WEIGHT]] : []),
  ['db', calcOVRDB, DB_ATTR_WEIGHT], ['dl', calcOVRDL, DL_ATTR_WEIGHT],
  ...(LB_LIVE ? [['lb', calcOVRLB, LB_ATTR_WEIGHT]] : []),
  ...(K_LIVE ? [['k', calcOVRK, K_ATTR_WEIGHT]] : []),
]
const poolOf = id => POOLS.find(p => p.id === id)
const flat = (types, v) => Object.fromEntries(types.map(t => [t, { val: v }]))
const EXAMPLES = [3, 6, 8, 9, 11]   // C, B, A-, A, S

export function GameplayPage({ go }) {
  const footballPos = ['qb', 'rb', 'wr', 'te', 'ol', 'db', 'dl', 'lb', 'k'].filter(id => poolOf(id))
  const rows = [...footballPos, 'guard', 'big', ...(poolOf('st') ? ['st'] : [])]
  return (
    <>
      <p className="wk-lead">A build is one player made out of many. Each spin lands on a real player, and the build keeps exactly one of his ratings.</p>

      <h2 id="building">Building a player</h2>
      <p>Choose a sport, a position and a pool on the home screen, then press Play. Current deals today's rosters, backups included. All-Time deals each franchise's legends.</p>
      <p>The first wheel stops on a team and the second on one of that team's players at the position.{SOCCER_LIVE && ' In soccer the first wheel is a club or a nation.'} His ratings appear as chips. Pick one and it locks into its slot; the rest of him is gone. Each build gets one team respin and one player respin, and the same team can come up more than once. The grades switch turns the letters off, so the picks are made on names alone.</p>

      <h2 id="ratings">Ratings</h2>
      <p>Every rating runs from 0 to 11 and is shown as a letter grade. An S is kept for the best in the league at that one skill.</p>
      <div className="wk-grades">{GRADES.map((g, v) => <span key={g} className="wk-grade" style={{ '--g': gradeColor(v) }}>{g}<small>{v}</small></span>)}</div>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Position</th><th>Ratings</th></tr></thead>
          <tbody>
            {rows.map(id => { const p = poolOf(id); return p && <tr key={id}><td>{NAME[id]}</td><td>{p.types.map(t => p.attr[t]?.label ?? t).join(', ')}</td></tr> })}
          </tbody>
        </table>
      </div>
      <p>Size comes from a player's listed height and weight. On the lines it also sets the spot: a defensive lineman plays EDGE or DT{OL_LIVE ? ', an offensive lineman tackle, guard or center' : ''}.</p>

      <h2 id="overall">Overall rating</h2>
      <p>The overall (OVR) is a weighted average of the build's ratings on a scale that tops out at 99. Each position weights the skills that matter most there, so a quarterback's accuracy counts for far more than his size. Raising a rating never lowers the overall, and a full football build with no rating below A- gets a small bonus. The archetype under the overall, such as Gunslinger or Dual Threat, comes from the build's best ratings.</p>
      <p>What a build scores with every rating the same:</p>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Position</th>{EXAMPLES.map(v => <th key={v} className="num">All {GRADES[v]}</th>)}</tr></thead>
          <tbody>
            {NFL_OVR.map(([id, fn]) => { const p = poolOf(id); return p && <tr key={id}><td>{NAME[id]}</td>{EXAMPLES.map(v => <td key={v} className="num">{fn(flat(p.types, v), p.types)}</td>)}</tr> })}
            {['guard', 'big'].map(id => { const p = poolOf(id); return <tr key={id}><td>{NAME[id]}</td>{EXAMPLES.map(v => <td key={v} className="num">{calcBucketOVR(flat(p.types, v), p.types, id)}</td>)}</tr> })}
          </tbody>
        </table>
      </div>
      <h3 id="weights">Weights by position</h3>
      <div className="wk-weights">
        {NFL_OVR.map(([id, , w]) => { const p = poolOf(id); return p && <Weights key={id} title={NAME[id]} weights={w} attr={p.attr} /> })}
        <Weights title={NAME.guard} weights={OVR_WEIGHTS.guard} attr={poolOf('guard').attr} />
        <Weights title={NAME.big} weights={OVR_WEIGHTS.big} attr={poolOf('big').attr} />
      </div>
      {SOCCER_LIVE && <p>The striker's weights are on the <Link go={go} to="soccer" hash="ratings">Soccer</Link> page.</p>}

      <h2 id="seasons">Seasons</h2>
      <p>Once the build is full, pick a team or spin for one, and the season is simulated game by game through the playoffs and the awards. A season in progress is saved on the device and comes back as it was after a reload.</p>
      <p>Some games stop on a moment, such as the last drive of a close game or the trade deadline, and the choice made there carries through the rest of the season. The Moments switch turns them off. In <Link go={go} to="career">Career</Link>{FRANCHISE_LIVE && <> and <Link go={go} to="franchise">Franchise</Link></>}, big plays are mini games inside the game itself.</p>

      <h3 id="nfl">NFL</h3>
      <p>Every team carries offense and defense grades from 1 to 10. They move the win chance, the supporting cast's numbers and how often the quarterback is sacked. All-Time teams play at their best eras. The 17-game schedule follows the league's real format, and cold-weather stadiums bring snow or rain in about one game in five. For a quarterback, accuracy, processing and vision drive the win chance, which stays between 15% and 84% a game.</p>
      <p>Ten wins makes the playoffs, nine is a coin flip, and fourteen earns the first-round bye. Playoff games turn on the overall, the matchup and home field. MVP goes to a quarterback on touchdowns, yards, interceptions and wins; under 11 wins rules him out. Backs, receivers and tight ends chase Offensive Player of the Year, defenders Defensive Player of the Year{OL_LIVE ? ', and offensive linemen Protector of the Year' : ''}.</p>

      <h3 id="nba">NBA</h3>
      <p>Build-A-Bucket plays an 82-game season, the play-in and four best-of-seven rounds. Each team's offense and defense ratings, fitted to the 2025–26 standings, set its baseline. An 82 overall leaves that baseline where it is; every point above it adds wins. The rest of the conference plays its own schedule, and the bracket goes to whoever wins on the floor.</p>
      <p>The build wins MVP if his points, assists and rebounds beat the league's top candidates and his team makes the playoffs. Defensive Player of the Year is decided by steals and blocks.</p>
      {SOCCER_LIVE && <p>Soccer seasons are covered on the <Link go={go} to="soccer" hash="season">Soccer</Link> page.</p>}
    </>
  )
}
export const GAMEPLAY_TOC = [
  ['building', 'Building a player', 'home sport position current all-time play spin wheel respin team player chips hide grades'],
  ['ratings', 'Ratings', `grades letter F S scale QB RB WR TE DB DL${LB_LIVE ? ' LB' : ''}${OL_LIVE ? ' OL' : ''}${K_LIVE ? ' K kicker' : ''} guard big${SOCCER_LIVE ? ' striker' : ''} attributes positions`],
  ['overall', 'Overall rating', 'OVR formula weights weighted average floor bonus archetype gunslinger dual threat'],
  ['seasons', 'Seasons', 'season simulate sim moments reload'],
  ['nfl', 'NFL seasons', 'football team grade schedule weather playoffs bye super bowl MVP OPOY DPOY'],
  ['nba', 'NBA seasons', 'basketball 82 games play-in playoffs MVP DPOY'],
]
