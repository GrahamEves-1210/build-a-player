import { useSyncExternalStore } from 'react'
import { getProgress, owns } from '../../lib/progress'
import { itemById, DEFAULTS } from '../../lib/cosmetics'
import { BASEBALL_SILHOUETTE } from '../../lib/baseballUi'
import { IS_APP, APP_LOOK } from '../../lib/platform'
import './stage-blueprint.css'

// The build stage's backdrop, a cosmetic (slot 'stage', lib/cosmetics.js): the Blueprint (the default since 12-16),
// the Stadium (the sport's photo exactly as it was before the blueprint; every account owns it) and the Chalkboard
// (sold; scripts/brand/stage-chalk.mjs). The build screen (Silhouette.jsx) and the shop / Locker previews both draw it.
// sport: 'nfl' | 'bucket' | 'soccer' | 'baseball'

const sub = fn => { window.addEventListener('bap:progress', fn); return () => window.removeEventListener('bap:progress', fn) }
const worn = () => {
  const id = getProgress().equip?.stage
  return id && itemById(id)?.slot === 'stage' && owns(id) ? id : DEFAULTS.stage
}
// the stage being worn (re-renders only when it changes)
export const useStage = () => useSyncExternalStore(sub, worn)

// the section's own colour under it
export const stageSectionStyle = (id, sport) =>
  id === 'stg-stadium' ? (sport !== 'nfl' ? { backgroundColor: '#090a0d' } : undefined)
    : id === 'stg-chalk' ? { backgroundColor: '#1c2523' }
      : { backgroundColor: '#142236' }

const wrap = { position: 'absolute', inset: 0, overflow: 'hidden', zIndex: -1, pointerEvents: 'none' }

export default function StageBackdrop({ id, sport = 'nfl' }) {
  if (id === 'stg-stadium') {
    if (sport !== 'nfl') {
      const isBaseball = sport === 'baseball', isSoccer = sport === 'soccer'
      return (
        <div style={wrap} aria-hidden="true">
          {/* (baseball: the ballpark drawn taller from its foot, so the light towers stay above the frame) */}
          <div style={{ position: 'absolute', inset: '-20px', backgroundImage: isBaseball ? `url('${BASEBALL_SILHOUETTE.backdrop}')` : isSoccer ? "url('/soccerbackground.webp')" : "url('/bucketbackground.webp')", backgroundSize: isBaseball ? 'auto 135%' : 'cover', backgroundPosition: isBaseball ? 'center 100%' : 'center', filter: 'blur(4px) brightness(1.4)' }} />
        </div>
      )
    }
    return (
      <div style={wrap} aria-hidden="true">
        {/* the new UI: the blur and the dimming are baked into the image (a live filter repainted 900px every scroll frame) */}
        {IS_APP || APP_LOOK
          ? <div style={{ position: 'absolute', inset: '-20px', backgroundImage: "url('/footballbackground-blur.webp')", backgroundSize: 'cover', backgroundPosition: 'center' }} />
          : <div style={{ position: 'absolute', inset: '-20px', backgroundImage: "url('/footballbackground.webp')", backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(4px) brightness(0.7)' }} />}
      </div>
    )
  }
  if (id === 'stg-chalk') return (
    <div style={wrap} aria-hidden="true">
      <div style={{ position: 'absolute', inset: 0, backgroundImage: `url('/stages/chalk-${sport}.webp')`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
    </div>
  )
  return <div className="stage-blueprint" aria-hidden="true" />
}

// A shop / Locker tile's look at it: the stage in a small frame, for the sport being played (football elsewhere)
export function StagePreview({ id, big = false }) {
  const sport = (typeof window !== 'undefined' && window.__bapPage?.sport) || 'nfl'
  const s = ['nfl', 'bucket', 'soccer', 'baseball'].includes(sport) ? sport : 'nfl'
  return (
    <span className={`ip-stage${big ? ' is-big' : ''}`} style={stageSectionStyle(id, s)}>
      <StageBackdrop id={id} sport={s} />
    </span>
  )
}
