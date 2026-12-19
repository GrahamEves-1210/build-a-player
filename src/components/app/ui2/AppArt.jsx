import { useEffect, useState } from 'react'
import { haptic } from '../../../lib/juice'

// The app's art (owner 12-19, "Under the Lights": Downloads/bap-app-style/STYLE.md). Each mode has one hero picture
// in public/app-art/<name>.webp, all made in one style from the prompts in Downloads/bap-app-style/PROMPTS.md. A file
// that is there is used; until it is, the scene is built from our own pieces (the sport's stadium photo, graded to the
// same night, with the mode's own piece lit in the middle). Drop a file in and it shows: nothing else to change.
// Clean look only (HomeStage's APP_CLEAN branch, DailyScreen): the website never renders any of this.

const SP = { nfl: 'nfl', bucket: 'bkt', soccer: 'soc', baseball: 'nfl' }
// the mode's picture: per sport where the scene is the sport's own
const NAME = {
  quick: s => `home-${SP[s] ?? 'nfl'}`,
  career: s => `career-${SP[s] ?? 'nfl'}`,
  squad: s => `squad-${s === 'soccer' ? 'soc' : 'nfl'}`,
  auction: () => 'auction', salary: () => 'salary', cfb: () => 'cfb', cbb: () => 'cbb',
  blacktop: () => 'blacktop', drive: () => 'drive', daily: () => 'daily',
}
export const artName = (id, sport) => NAME[id]?.(sport) ?? null
export const artUrl = name => `/app-art/${name}.webp`

// the stand-in's backdrop: the sport's arena, or the mode's own surface
export const BACKDROP = { nfl: '/footballbackground-soft.webp', bucket: '/bucketbackground.webp', soccer: '/soccerbackground-nolights.webp', baseball: '/baseballbackground.webp' }
const OWN_BG = { blacktop: '/court-blacktop1.webp', salary: s => `/modes/${s === 'soccer' ? 'soccer' : s === 'bucket' ? 'bucket' : s === 'baseball' ? 'baseball' : 'nfl'}-salary.webp` }
export const standInBg = (id, sport) => { const o = OWN_BG[id]; return (typeof o === 'function' ? o(sport) : o) ?? BACKDROP[sport] ?? BACKDROP.nfl }

// whether a picture is there: probed once per name per session (a missing file costs one request, once)
const known = new Map()
export function useArt(name) {
  const [s, set] = useState(() => (name ? known.get(name) ?? 'try' : 'no'))
  useEffect(() => {
    if (!name) { set('no'); return undefined }
    const k = known.get(name)
    if (k) { set(k); return undefined }
    set('try')
    let live = true
    const im = new Image()
    im.decoding = 'async'
    im.onload = () => { known.set(name, 'ok'); if (live) set('ok') }
    im.onerror = () => { known.set(name, 'no'); if (live) set('no') }
    im.src = artUrl(name)
    return () => { live = false }
  }, [name])
  return s
}

// A scene filling its box: the picture when it's there, the stand-in until then. `own`: the stand-in's backdrop is
// the mode's own surface (Salary Cap's board, the blacktop), graded harder. `pos`: the picture's focus.
export function SceneArt({ name, bg, subject = null, own = false, pos = '50% 46%', className = '' }) {
  const s = useArt(name)
  const ok = s === 'ok'
  return (
    <span className={`u3-scene${ok ? ' is-art' : ' is-stand'}${own ? ' is-own' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {ok
        ? <img className="u3-scene-img" src={artUrl(name)} alt="" decoding="async" draggable={false} style={{ objectPosition: pos }} />
        : <>
            <img className="u3-scene-bg" src={bg} alt="" decoding="async" draggable={false} />
            <i className="u3-scene-grade" />
            {subject && <span className="u3-scene-subj">{subject}</span>}
          </>}
      <i className="u3-scene-floor" />
    </span>
  )
}

// A mode as a poster: the scene fills the card, the name huge on it, one state line when there is one. The whole card
// is the key. big: the lead modes stand taller (never an even grid).
export function PosterCard({ title, line = null, tag = null, on = false, big = false, scene, onClick }) {
  const long = String(title).length > 13
  return (
    <button type="button" className={`u3-poster${big ? ' is-big' : ''}${on ? ' is-on' : ''} u2-press`} aria-pressed={on} aria-label={title}
      onPointerDown={() => haptic('light')} onClick={onClick}>
      {scene}
      <span className="u3-poster-txt">
        <b className={long ? 'is-long' : undefined}>{title}</b>
        {line && <small>{line}</small>}
      </span>
      {tag && <i className="u2-tag">{tag}</i>}
    </button>
  )
}
