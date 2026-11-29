// Dev-only comparison sheet for the basketball figure's trim styles: current (0) vs A (faithful) vs B (bold simple).
// Open http://localhost:5209/scripts/kit-styles/kitlab.html?teams=NYK,LAL&w=390   (render.mjs shoots it)
import { createRoot } from 'react-dom/client'
import BucketFigureOverlay from '../../src/components/BucketFigureOverlay'
import { NBA_TEAMS } from '../../src/data/nba-teams'

const q = new URLSearchParams(location.search)
const TEAMS = (q.get('teams') || 'NYK,LAL,BOS,SAS,MIA,PHX,BKN,MIL').split(',')
const STYLES = (q.get('styles') || '0,a,b').split(',').map(s => (s === '0' ? 0 : s))
const W = +(q.get('w') || 390)
const LABELS = q.get('labels') !== '0'
const NUM = { NYK: 11, LAL: 23, BOS: 0, SAS: 1, MIA: 13, PHX: 1, BKN: 33, MIL: 34, GSW: 30, CHI: 6, UTA: 24, MEM: 12, TOR: 4, SAC: 5, WAS: 2, ATL: 11, CHA: 1, OKC: 2, ORL: 5, MIN: 5 }
const SKIN = ['#7b4a2e', '#c8956c', '#5a3622', '#a8714a', '#e0b08a', '#6b3f24', '#8d5524', '#b07a52']

function buildFor(t, i) {
  const team = NBA_TEAMS.find(x => x.short === t)
  const chip = { team: t, teamColor: team.color, teamColor2: team.color2, number: NUM[t] ?? 7, skinColor: SKIN[i % SKIN.length] }
  return { clutch: chip, speed: chip, size: chip, bounce: chip }
}

function Figure({ build, style }) {
  const H = Math.round(W * 897 / 936)
  return (
    <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden', background: '#140a04' }}>
      <div style={{ position: 'absolute', inset: -20, backgroundImage: "url('/bucketbackground.webp')", backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(4px) brightness(1.4)' }} />
      <div style={{ position: 'absolute', inset: 0 }}>
        <img src="/basketballsilhouette.png" alt="" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain', position: 'relative', zIndex: 4, transform: 'scale(1.1)', transformOrigin: 'center center' }} />
        <BucketFigureOverlay build={build} kitStyle={style} />
      </div>
    </div>
  )
}

const NAME = { 0: 'CURRENT', a: 'A · FAITHFUL TRIM', b: 'B · BOLD SIMPLE' }
function Sheet() {
  return (
    <div style={{ display: 'inline-block', background: '#0d0805', padding: 12, fontFamily: "'Bebas Neue', Impact, sans-serif", color: '#f3e7da' }}>
      {LABELS && <div style={{ display: 'grid', gridTemplateColumns: `90px repeat(${STYLES.length}, ${W}px)`, gap: 8, fontSize: 28, letterSpacing: 2, marginBottom: 6 }}>
        <div />{STYLES.map(s => <div key={s} style={{ textAlign: 'center' }}>{NAME[s]}</div>)}
      </div>}
      {TEAMS.map((t, i) => (
        <div key={t} id={`row-${t}`} style={{ display: 'grid', gridTemplateColumns: `${LABELS ? '90px ' : ''}repeat(${STYLES.length}, ${W}px)`, gap: 8, marginBottom: 8, alignItems: 'center' }}>
          {LABELS && <div style={{ fontSize: 34, letterSpacing: 2, textAlign: 'center' }}>{t}</div>}
          {STYLES.map(s => <div key={s} className="cell" data-team={t} data-style={s}><Figure build={buildFor(t, i)} style={s} /></div>)}
        </div>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Sheet />)
