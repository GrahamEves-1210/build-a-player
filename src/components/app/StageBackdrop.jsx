import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { getProgress, owns } from '../../lib/progress'
import { itemById, DEFAULTS } from '../../lib/cosmetics'
import { BASEBALL_SILHOUETTE } from '../../lib/baseballUi'
import { IS_APP, APP_LOOK } from '../../lib/platform'
import './stage-blueprint.css'

// The build stage's backdrop, a cosmetic (slot 'stage', lib/cosmetics.js): the Blueprint (the default since 12-16),
// the Stadium (the sport's photo exactly as it was before the blueprint; every account owns it) and the Chalkboard
// (sold; scripts/brand/stage-chalk.mjs) and Christmas Night (the Exclusive Christmas Bundle's: scripts/brand/stage-xmas.mjs,
// with a light snowfall over it). The build screen (Silhouette.jsx) and the shop / Locker previews both draw it.
// sport: 'nfl' | 'bucket' | 'soccer' | 'baseball'

const sub = fn => { window.addEventListener('bap:progress', fn); return () => window.removeEventListener('bap:progress', fn) }
const worn = () => {
  const id = getProgress().equip?.stage
  const own = id && itemById(id)?.slot === 'stage' && owns(id) ? id : null
  // (dev: the saved default counts as none worn, so Christmas Night shows)
  return own && !(import.meta.env.DEV && own === DEFAULTS.stage) ? own : DEV_STAGE
}
// (the dev server only: Christmas Night is the build screen's backdrop when none is worn, for the owner to test it,
// owner 12-18. Production keeps DEFAULTS.stage)
const DEV_STAGE = import.meta.env.DEV ? 'stg-xmas' : DEFAULTS.stage
// the stage being worn (re-renders only when it changes)
export const useStage = () => useSyncExternalStore(sub, worn)

// the section's own colour under it
export const stageSectionStyle = (id, sport) =>
  id === 'stg-stadium' ? (sport !== 'nfl' ? { backgroundColor: '#090a0d' } : undefined)
    : id === 'stg-chalk' ? { backgroundColor: '#1c2523' }
      : id === 'stg-xmas' ? { backgroundColor: '#13254a' }
      : { backgroundColor: '#142236' }

const wrap = { position: 'absolute', inset: 0, overflow: 'hidden', zIndex: -1, pointerEvents: 'none' }

export default function StageBackdrop({ id, sport = 'nfl', snow = true }) {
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
  if (id === 'stg-xmas') return (
    <div style={wrap} aria-hidden="true">
      <div style={{ position: 'absolute', inset: 0, backgroundImage: "url('/stages/xmas.webp')", backgroundSize: 'cover', backgroundPosition: 'center 28%' }} />
      {snow && <StageSnow />}
    </div>
  )
  if (id === 'stg-chalk') return (
    <div style={wrap} aria-hidden="true">
      <div style={{ position: 'absolute', inset: 0, backgroundImage: `url('/stages/chalk-${sport}.webp')`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
    </div>
  )
  return <div className="stage-blueprint" aria-hidden="true" />
}

// Christmas Night's snow: a few small flakes on the compositor (transform and opacity only, no filters), each falling
// three times and then gone, so it never runs for good (a new build's stage lets it fall again). Each fall fades in and
// out, so where it stops nothing jumps. Held while the tab is hidden or a skill game is up (stage-blueprint.css);
// none with Reduce Motion.
function flakes(n) {
  let s = 41
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
  return Array.from({ length: n }, (_, i) => ({ x: ((i + r()) / n) * 100, size: 2 + Math.round(r() * 25) / 10, t: 9 + r() * 6, d: -r() * 8, o: 0.45 + r() * 0.4, drift: i % 3 }))
}
function StageSnow() {
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden)
  useEffect(() => { const fn = () => setHidden(document.hidden); document.addEventListener('visibilitychange', fn); return () => document.removeEventListener('visibilitychange', fn) }, [])
  const list = useMemo(() => flakes(typeof window !== 'undefined' && window.innerWidth >= 900 ? 22 : 14), [])
  return (
    <div className={`stg-snow${hidden ? ' is-held' : ''}`}>
      {list.map((f, i) => <i key={i} style={{ left: `${f.x}%`, width: f.size, height: f.size, '--o': f.o, animationName: `stgFall${f.drift}`, animationDuration: `${f.t}s`, animationDelay: `${f.d}s` }} />)}
    </div>
  )
}

// A shop / Locker tile's look at it: the stage in a small frame, for the sport being played (football elsewhere)
export function StagePreview({ id, big = false }) {   // (snow only on the big look, the item sheet)
  const sport = (typeof window !== 'undefined' && window.__bapPage?.sport) || 'nfl'
  const s = ['nfl', 'bucket', 'soccer', 'baseball'].includes(sport) ? sport : 'nfl'
  return (
    <span className={`ip-stage${big ? ' is-big' : ''}`} style={stageSectionStyle(id, s)}>
      <StageBackdrop id={id} sport={s} snow={big} />
    </span>
  )
}
