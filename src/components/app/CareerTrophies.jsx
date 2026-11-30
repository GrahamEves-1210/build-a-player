import { TrophyArt, TrophyDefs } from './TrophyArt'
import './career-trophies.css'

// Basketball Career's trophy shelf: every trophy the career has won, each its own piece (TrophyArt), standing on one
// shelf, the count under it. Read off careerTotals (lib/career.js), so a save from before a trophy existed shows what
// it has. The Career tab and the retired-legacy screen both show it.
const pl = (n, one, many = `${one}S`) => (n === 1 ? one : many)
export function hoopTrophies(t) {
  const old = Math.max(0, (t.allPros ?? 0) - (t.allNba1 ?? 0) - (t.allNba2 ?? 0) - (t.allNba3 ?? 0))   // (All-NBA seasons from before the tiers)
  const w70 = t.wins70 ?? 0, w60 = Math.max(0, (t.wins60 ?? 0) - w70)
  return [
    ['rings', t.rings, pl(t.rings, 'RING')],
    ['mvp', t.awards, pl(t.awards, 'MVP')],
    ['fmvp', t.fmvps, pl(t.fmvps, 'FINALS MVP')],
    ['cfmvp', t.cfmvps, pl(t.cfmvps, 'CONF. FINALS MVP')],
    ['dpoy', t.dpoys, pl(t.dpoys, 'DEFENSIVE POY', 'DEFENSIVE POYS')],
    ['scoring', t.scoring, pl(t.scoring, 'SCORING TITLE')],
    ['roy', t.roy ? 1 : 0, 'ROOKIE OF THE YEAR'],
    ['smoy', t.smoys, 'SIXTH MAN'],
    ['mip', t.mips, 'MOST IMPROVED'],
    ['clutch', t.clutches, 'CLUTCH POY'],
    ['allnba1', t.allNba1, 'ALL-NBA 1ST TEAM'],
    ['allnba2', t.allNba2, 'ALL-NBA 2ND TEAM'],
    ['allnba3', t.allNba3, 'ALL-NBA 3RD TEAM'],
    ['allpro', old, 'ALL-NBA'],
    ['alldef1', t.allDef1, 'ALL-DEFENSIVE 1ST'],
    ['alldef2', t.allDef2, 'ALL-DEFENSIVE 2ND'],
    ['allstar', t.proBowls, pl(t.proBowls, 'ALL-STAR')],
    ['asgmvp', t.asgMvps, pl(t.asgMvps, 'ALL-STAR GAME MVP')],
    ['three', t.threeTitles, pl(t.threeTitles, '3-POINT CONTEST')],
    ['dunk', t.dunkTitles, pl(t.dunkTitles, 'SLAM DUNK TITLE')],
    ['best', t.bestRecords, 'BEST RECORD'],
    ['wins70', w70, pl(w70, '70-WIN SEASON')],
    ['wins60', w60, pl(w60, '60-WIN SEASON')],
  ].filter(([, n]) => (n ?? 0) > 0).map(([kind, n, label]) => ({ kind, n, label }))
}
export function HoopShelf({ t }) {
  const list = hoopTrophies(t)
  if (!list.length) return null
  return (
    <div className="ct-shelf" role="list" aria-label="Trophies">
      <TrophyDefs />
      {list.map(x => (
        <span key={x.kind} className="ct-item" role="listitem" aria-label={`${x.n} ${x.label}`}>
          <TrophyArt kind={x.kind} />
          <b>{x.n}</b>
          <small>{x.label}</small>
        </span>
      ))}
    </div>
  )
}
