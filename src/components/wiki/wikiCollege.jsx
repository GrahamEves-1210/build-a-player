import { Link, andList, orList, word, n0 } from './wikiBits'
import { CFB_LIVE } from '../../lib/cfbLive'
import { CBB_LIVE } from '../../lib/cbbLive'
import { CFB_CONFERENCES } from '../../data/cfb-conferences'
import { CBB_CONFERENCES } from '../../data/cbb-conferences'
import { CLASSES, CLASS_NAME } from '../cfb/cfbClass'

// College Football (CFB_LIVE) and College Basketball (CBB_LIVE): each section appears when its mode is on.
// Conference and school counts come from the data files the modes deal from.
const classWords = orList(CLASSES.map(c => CLASS_NAME[c].toLowerCase()))

export function CollegePage({ go }) {
  const fbs = CFB_CONFERENCES.reduce((s, c) => s + c.teams, 0)
  const cbbSchools = CBB_CONFERENCES.reduce((s, c) => s + c.teams, 0)
  return (
    <>
      <p className="wk-lead">The college modes build a player from real college players and take him through his college seasons. When he declares for the draft, the build carries into <Link go={go} to="career">Career</Link>.</p>
      <p>College players are graded against other college players, so each sits two grades above where he would on the pro scale. Size is the same at both levels.</p>

      <h2 id="classes">Class years</h2>
      <p>A player starts as a {classWords}; a freshman has up to four seasons. An underclassman who signs where the starter at his spot is better sits behind him for that year. Each season earns one to three upgrade points, depending on his honors and how he and the team played.</p>

      {CFB_LIVE && (
        <>
          <h2 id="cfb">College Football</h2>
          <p>Positions are QB, RB, WR, TE, OL, DL, LB and DB. The first wheel lands on a conference and the second on one of its starters, from {n0(fbs)} FBS teams; All-Time deals each school's legends (offensive linemen are Current only). His first school comes from ten scholarship offers.</p>
          <p>The season is twelve games with the AP Top 25 each week, then conference title games, bowls and the 12-team College Football Playoff. The awards include the Heisman, the major position awards and the All-America teams. After each season a scouting report projects where he would go in the draft.</p>
          <p>Between seasons he can return, transfer through the portal, or, once his junior year is done, enter the NFL Draft. Entering the draft starts a new Career with every trait but Size two grades lower.</p>
        </>
      )}

      {CBB_LIVE && (
        <>
          <h2 id="cbb">College Basketball</h2>
          <p>Guards and bigs from {n0(cbbSchools)} schools in {word(CBB_CONFERENCES.length)} conferences. The season runs through the conference tournament, Selection Sunday and the 68-team NCAA Tournament, and a team left out can play in the NIT. The Wooden Award and the Naismith head the awards. He can enter the NBA Draft after any season.</p>
        </>
      )}

      <h2 id="start-in-college">Starting a Career in college</h2>
      <p>A new {andList([...(CFB_LIVE ? ['football'] : []), ...(CBB_LIVE ? ['basketball'] : [])])} Career can start in college instead of at the combine. He picks a school from his offers and plays his college seasons as part of the career, two grades higher on every trait but Size until the draft.</p>
    </>
  )
}
export const COLLEGE_TOC = [
  ['classes', 'Class years', 'freshman sophomore junior senior upgrade points backup'],
  ...(CFB_LIVE ? [['cfb', 'College Football', 'college football heisman playoff conference offers transfer portal nfl draft']] : []),
  ...(CBB_LIVE ? [['cbb', 'College Basketball', 'college basketball march madness ncaa tournament wooden award nba draft']] : []),
  ['start-in-college', 'Starting a Career in college', 'career college start'],
]
