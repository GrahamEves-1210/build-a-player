// The season's moments for the soccer and baseball season pages: basketball's directed reveal (the moment cards, the
// milestone chips, the record overlay) on the season director. Loaded only when the moments are on (SoccerSimPage,
// BaseballSimPage import it with their sport's director module), so the default page stays light.
import { useDirectedReveal, RecordOverlay } from './app/AppSeasonPlus'
import { MomentCard, MilestoneList } from './sim/SimKit'

// render prop: children(dr) draws the season screen from the director's reveal
export function DirectedReveal({ director, pace, onFinal, live = null, children }) {
  const dr = useDirectedReveal({ director, pace, onFinal, live })
  return children(dr)
}
// what the season screen draws while the director drives: the decision, the chips, the record
export function MomentsLayer({ dr, userName }) {
  return (
    <>
      {dr.moment && <MomentCard moment={dr.moment} onPick={dr.choose} onTurnOff={dr.turnOff} />}
      <MilestoneList items={dr.fresh} />
      {dr.record && <RecordOverlay record={dr.record} name={userName} onClose={dr.clearRecord} />}
    </>
  )
}
