import { useEffect, useMemo, useState } from 'react'
import Silhouette from '../Silhouette'
import { POS_ATTR, inTeamColors, figureBuild, captainOf, ensureSport, sportReady, jerseyOf } from '../../lib/career'

// Home's Career card: the career's own player, the same model as in Career.
// Its own file, so home loads this (and the career code) only once there is a career.
// (soccer: the striker's own figure, lib/soccerUi.js SOCCER_SILHOUETTE; its traits' labels arrive with
// lib/careerSoccer.js, which this asks for)
export default function CareerFigure({ c }) {
  const [, bump] = useState(0)
  const ready = sportReady(c.sport ?? 'nfl')
  const cap = captainOf(c)
  const shown = useMemo(() => (c.era ? figureBuild(c, ready ? jerseyOf(c) : null, cap) : inTeamColors(c.build, c.fit, ready ? jerseyOf(c) : null, cap)), [c.build, c.fit, ready, c.number, c.team, cap.on, cap.years]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!ready) ensureSport(c.sport).then(() => bump(n => n + 1)) }, [c.sport, ready])
  if (!ready) return <span className="ag-career-fig" aria-hidden="true" />
  return (
    <span className="ag-career-fig" aria-hidden="true">
      <Silhouette build={shown} types={c.types} attrMap={POS_ATTR[c.pos]} isSoccer={c.sport === 'soccer'} isRB={c.pos === 'rb'} isWR={c.pos === 'wr'} isTE={c.pos === 'te'} isDB={c.pos === 'db'} isDL={c.pos === 'dl'} isLB={c.pos === 'lb'} isOL={c.pos === 'ol'} isK={c.pos === 'k'} modelOnly />
    </span>
  )
}
