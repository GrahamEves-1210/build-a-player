// DEV only (/bucket?neckfitsheet=1[&ids=2544,4278039,...]): the neck-fit contact sheet. Each player's head on the
// basketball figure at the website build screen's size, cropped to the neck: the old framing (left) and the measured
// neck fit (right, lib/neckFit.jsx). scripts/headshots/neck-fit.mjs measures; this is how it looks.
import Silhouette from './Silhouette'
import { BucketModelFigure } from './BucketSimPage'
import { NBA_GUARD_PLAYERS } from '../data/nba-guards'
import { NBA_BIG_PLAYERS } from '../data/nba-bigs'
import { NBA_ALLTIME_GUARD_PLAYERS } from '../data/nba-guard-legends'
import { NBA_ALLTIME_BIG_PLAYERS } from '../data/nba-big-legends'
import { NBA_TEAMS } from '../data/nba-teams'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
import FITS from '../data/nba-neck-fit.json'

const TEAM = Object.fromEntries(NBA_TEAMS.map(t => [t.short, t]))
const ALL = [...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS, ...NBA_ALLTIME_GUARD_PLAYERS, ...NBA_ALLTIME_BIG_PLAYERS]
const BY_ID = {}
for (const p of ALL) { const id = NBA_HEADSHOTS[p.name]; if (id && !BY_ID[id]) BY_ID[id] = p }

// the build screen's figure box at 1280x800 (sil-wrap), and the crop round the neck (figure px)
const BOX = { w: 429, h: 502.5 }
const CROP = { x0: 382, x1: 562, y0: -50, y1: 172 }
const FIG = { w: 936, h: 897, scale: 1.1 }

function chipOf(p, legacy) {
  const t = TEAM[p.team] ?? {}
  return {
    type: 'basketballIQ', val: 5, qb: p.short || p.name, qbFull: p.name, team: p.team, teamColor: t.color, teamColor2: t.color2,
    skinColor: p.skin, number: p.number, faceCenter: p.faceCenter, faceAdjust: p.faceAdjust,
    photo: `/headshots/nba/${NBA_HEADSHOTS[p.name]}.webp`, ...(legacy ? { faceOverride: true } : {}),
  }
}

function Crop({ p, legacy }) {
  const s0 = Math.min(BOX.w / FIG.w, BOX.h / FIG.h)
  const fy = (BOX.h - FIG.h * s0) / 2, fx = (BOX.w - FIG.w * s0) / 2
  const sx = X => BOX.w / 2 + (fx + X * s0 - BOX.w / 2) * FIG.scale
  const sy = Y => BOX.h / 2 + (fy + Y * s0 - BOX.h / 2) * FIG.scale
  const x0 = sx(CROP.x0), y0 = sy(CROP.y0), w = sx(CROP.x1) - x0, h = sy(CROP.y1) - y0
  const chip = chipOf(p, legacy)
  return (
    <div style={{ width: w, height: h, overflow: 'hidden', position: 'relative', background: '#1b1b1b', flex: 'none' }}>
      <div className="ag-career-fig" style={{ position: 'absolute', display: 'block', right: 'auto', bottom: 'auto', left: -x0, top: -y0, width: BOX.w, height: BOX.h }}>
        <Silhouette build={{ basketballIQ: chip, clutch: chip }} types={['basketballIQ', 'clutch']} isBucket modelOnly />
      </div>
    </div>
  )
}

export default function NeckFitSheet() {
  const q = new URLSearchParams(window.location.search)
  // ?model=1: the season page's model figure (BucketSimPage's BucketModelFigure) instead
  if (q.has('model')) return (
    <div style={{ background: '#101010', minHeight: '100vh', padding: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {(q.get('ids') ?? '').split(',').filter(id => BY_ID[id]).map(id => {
        const chip = chipOf(BY_ID[id])
        const t = TEAM[chip.team] ?? {}
        return <div key={id} style={{ width: 300, position: 'relative' }}><BucketModelFigure build={{ basketballIQ: chip, clutch: chip }} team={{ color: t.color, color2: t.color2, short: t.short }} /></div>
      })}
    </div>
  )
  const ids = (q.get('ids') ?? '').split(',').filter(id => BY_ID[id])
  const zoom = +(q.get('zoom') ?? 1)
  return (
    <div style={{ background: '#101010', minHeight: '100vh', padding: 8, display: 'flex', flexWrap: 'wrap', gap: 6, alignContent: 'flex-start', zoom }}>
      <style>{'.ag-tab, .ag-tabbar, .ag-dock, .ovh-tabbar { display: none !important }'}</style>
      <div style={{ width: '100%', color: '#ddd', font: '600 9px system-ui' }}>Each player: left = old framing, right = auto neck fit (build screen size, zoomed). Red border = flagged, keeps the old framing.</div>
      {ids.map(id => {
        const f = FITS[id]
        return (
          <div key={id} style={{ background: '#000', padding: 3, border: `1px solid ${f?.bad ? '#e0406a' : '#333'}` }}>
            <div style={{ display: 'flex', gap: 2 }}>
              <Crop p={BY_ID[id]} legacy />
              <Crop p={BY_ID[id]} />
            </div>
            <div style={{ color: f?.bad ? '#ff8fa8' : '#ddd', font: '600 5px system-ui', width: 0, minWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 1 }}>
              {BY_ID[id].name} {f?.bad ? '(flagged: old framing)' : ''}
            </div>
          </div>
        )
      })}
    </div>
  )
}
