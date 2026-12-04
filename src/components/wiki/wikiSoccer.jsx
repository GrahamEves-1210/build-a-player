import { Link, Weights, useMods, Loading, word, n0 } from './wikiBits'
import { SOCCER_ATTR, SOCCER_CATEGORIES } from '../../data/soccer-attrs'
import { CAPS } from '../../lib/squad'

// Soccer (SOCCER_LIVE): the striker's ratings, the two pools, the seasons. The weights, the clubs and the nations come
// from the soccer engine and data, loaded with this page only.
const MODS = [
  ['soccer-sim', () => import('../../utils/soccerSimulation')],
  ['soccer-clubs', () => import('../../data/soccer-clubs')],
  ['soccer-legends', () => import('../../data/soccer-legends')],
]

export function SoccerPage({ go }) {
  const got = useMods(MODS)
  if (!got) return <Loading />
  const [Sim, Clubs, Legends] = got
  return (
    <>
      <p className="wk-lead">Soccer builds a striker out of real forwards and midfielders and plays him through a Champions League campaign or a World Cup.</p>

      <h2 id="ratings">Ratings</h2>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Group</th><th>Ratings</th></tr></thead>
          <tbody>{SOCCER_CATEGORIES.map(c => <tr key={c.id}><td>{c.label}</td><td>{c.types.map(t => SOCCER_ATTR[t].label).join(', ')}</td></tr>)}</tbody>
        </table>
      </div>
      <p>Dribbling includes ball control and first touch, and Size comes from height and weight. The overall uses the same scale as basketball.</p>
      <div className="wk-weights"><Weights title="Weights" weights={Sim.SOCCER_OVR_WEIGHTS} attr={SOCCER_ATTR} /></div>

      <h2 id="pools">Pools</h2>
      <p><b>Champions League</b> deals the {word(Clubs.UCL_SHORTS.length)} clubs in the 2026–27 competition, then one of the club's forwards or midfielders. <b>World Cup</b> deals the legends of the {Legends.WC_LEGEND_NATIONS.length} most successful World Cup nations, {n0(Legends.WC_LEGENDS.length)} players in all, most of them from the 1990s on.</p>

      <h2 id="season">The season</h2>
      <p>The build replaces his team's first-choice No. 9, so the side scores more or less depending on how he compares with the man he replaced. His goals, shots, expected goals and match ratings come from the same simulated matches as the scores.</p>
      <p>A Champions League season is the club's campaign: eight league-phase matches, two-legged knockouts and a one-match final. A World Cup follows the 2026 format, with 48 nations in twelve groups and a Round of 32. The Champions League names its top scorer and Player of the Season; the World Cup awards the Golden Boot, the Golden Ball and Best Young Player.</p>

      <h2 id="modes">Other soccer modes</h2>
      <p><Link go={go} to="career" hash="soccer">Career</Link> runs from the academy to the Ballon d'Or. Squad Builder takes up to {word(CAPS.soccer.st)} forwards at the same club, and Salary Cap works as it does in the other sports.</p>
    </>
  )
}
export const SOCCER_TOC = [
  ['ratings', 'Soccer ratings', 'pace finishing shot power dribbling passing positioning heading size composure striker OVR'],
  ['pools', 'Pools', 'champions league world cup legends nations clubs wheel'],
  ['season', 'Soccer season', 'goals xG match rating league phase knockouts final group round of 32 golden boot golden ball'],
  ['modes', 'Other soccer modes', 'career squad builder salary cap'],
]
