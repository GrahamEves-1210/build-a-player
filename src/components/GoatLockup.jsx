import { useState } from 'react'
import { createPortal } from 'react-dom'
import './goat-lockup.css'

// The website's logo on Home (owner 12-16: "on menu enlarge text and use the goat mascot over the text placed
// delicately, use all the assets around that that make sense"): his icon art, taken apart and laid out for the page.
// The goat stands behind the two-line BUILD A / PLAYER lettering, the ball in the corner the letters leave on the
// left and the brain badge in the one on the right, the other two badges where the art has them. No field, no icon
// box: the page is the background. Every sport's Home, the website only; basketball's is named Build-A-Bucket (name).
//   - pictures: public/brand/goat/, cut from assets/brand-src/goat-icon-source.png, sized by scripts/brand/goat-lockup.py
//     (lossless; three widths each, the browser takes the one the slot needs at the screen's density)
//   - layout: goat-lockup.css, all in em of the lockup's own size, so it is one shape at every size
const set = (name, widths, full) => widths.map(w => `/brand/goat/${name}${w === full ? '' : `-${w}`}.webp ${w}w`).join(', ')
// (sizes: how wide each is drawn: desktop on a tall window, desktop, a phone. goat-lockup.css sets the real sizes)
const at = (tall, desk, phone) => `(min-width: 1024px) and (min-height: 880px) ${tall}px, (min-width: 1024px) ${desk}px, ${phone}px`
// the figure behind the letters: 'goat' (his art as drawn), 'goat-brown' (the head recoloured), 'qb' (the
// helmeted quarterback). Owner 12-16 asked to try each; all four are the same size and cut (scripts/brand/goat-variants.mjs)
const FIGURE = 'goat-brown'
// the lettering: 'line' (BUILD-A-PLAYER on one line with small hyphens, owner 12-16) or 'stack' (BUILD A over PLAYER)
const LAYOUT = 'line'
const PIC = {
  goat: { w: 765, h: 665, widths: [192, 384, 765], sizes: at(236, 192, 96) },
  stack: { w: 727, h: 303, widths: [291, 582, 727], sizes: at(320, 270, 206) },
  line: { w: 1388, h: 145, widths: [380, 760, 1388], sizes: at(500, 440, 340) },   // BUILD-A-PLAYER on one line, small hyphens (scripts/brand/wordmark-hyphen.mjs)
  'badge-arm': { w: 299, h: 308, widths: [75, 150, 299], sizes: at(92, 75, 37) },
  'badge-bolt': { w: 184, h: 223, widths: [46, 92, 184], sizes: at(57, 46, 23) },
  'badge-brain': { w: 299, h: 309, widths: [75, 150, 299], sizes: at(92, 75, 37) },
}
const Pic = ({ name, file = name, alt = '' }) => {
  const p = PIC[name]
  return <img className={`gl-${name}`} src={`/brand/goat/${file}-${p.widths[0]}.webp`} srcSet={set(file, p.widths, p.w)} sizes={p.sizes} width={p.w} height={p.h} alt={alt} decoding="async" draggable={false} />
}

// The tester (owner 12-16: "add toggle for them"): the dev server only, a small switch pinned to the corner that swaps
// the figure and remembers the pick on this device. The built site never draws it and always shows FIGURE.
const FIGURES = [['goat', 'GOAT'], ['goat-brown', 'BROWN HEAD'], ['qb', 'HELMET']]   // (the grey head is dropped, owner 12-16)
const LAYOUTS = [['line', 'ONE LINE'], ['stack', 'TWO LINES']]
// the badges' colour: 'green' is football's own jade, #00C28A, baked into its own pictures (owner 12-16: "change
// hexagons to same color"; scripts/brand/badges-green.mjs); 'red' is the art's; the rest are the red ones turned by a
// css filter (goat-lockup.css), for the tester
const BADGE = 'green'
const BADGES = [['green', 'GREEN'], ['red', 'RED'], ['gold', 'GOLD'], ['blue', 'BLUE'], ['steel', 'STEEL']]
// Home's stage figure: 'base' (the build screen's dark figure), 'ghost' (the shaded mannequin, public/ghost) or
// 'model' (the full model in mixed team colours);
// AppHome reads the same key and hears the 'bap-dev-stage' event
const STAGES = [['ghost', 'GHOST'], ['base', 'BUILD BASE'], ['model', 'FULL MODEL']]
const TEST = import.meta.env.DEV, KEY = 'bap_dev_lockup_figure', KEY_L = 'bap_dev_lockup_layout', KEY_B = 'bap_dev_lockup_badge', KEY_S = 'bap_dev_stage'
const pickOf = (key, list, def) => () => { try { const v = localStorage.getItem(key); return list.some(f => f[0] === v) ? v : def } catch { return def } }
const savedL = () => { try { const v = localStorage.getItem(KEY_L); return LAYOUTS.some(f => f[0] === v) ? v : LAYOUT } catch { return LAYOUT } }
const saved = () => { try { const v = localStorage.getItem(KEY); return FIGURES.some(f => f[0] === v) ? v : FIGURE } catch { return FIGURE } }

export default function GoatLockup({ name = 'Build A Player' }) {
  const [fig, setFig] = useState(TEST ? saved : FIGURE)
  const pick = v => { setFig(v); try { localStorage.setItem(KEY, v) } catch {} }
  const [lay, setLay] = useState(TEST ? savedL : LAYOUT)
  const pickL = v => { setLay(v); try { localStorage.setItem(KEY_L, v) } catch {} }
  const [badge, setBadge] = useState(TEST ? pickOf(KEY_B, BADGES, BADGE) : BADGE)
  const pickB = v => { setBadge(v); try { localStorage.setItem(KEY_B, v) } catch {} }
  const [stage, setStage] = useState(TEST ? pickOf(KEY_S, STAGES, 'ghost') : 'ghost')
  const pickS = v => { setStage(v); try { localStorage.setItem(KEY_S, v) } catch {} window.dispatchEvent(new CustomEvent('bap-dev-stage', { detail: v })) }
  return (
    <div className={`goat-lock goat-lock--${lay}`} data-badge={badge} role="img" aria-label={`${name}: Make the GOAT. The goat quarterback, ball in hand, behind the BUILD A PLAYER lettering`}>
      <Pic name="badge-bolt" file={badge === 'green' ? 'badge-bolt-jade' : 'badge-bolt'} key={`badge-bolt-${badge === 'green'}`} />
      <Pic name="goat" file={fig} key={fig} />
      <Pic name="badge-arm" file={badge === 'green' ? 'badge-arm-jade' : 'badge-arm'} key={`badge-arm-${badge === 'green'}`} />
      <Pic name={lay} alt={name} key={lay} />
      {/* (the tagline under the one-line lettering, from the owner's icon art, 12-16) */}
      {lay === 'line' && <span className="gl-tag">MAKE THE GOAT</span>}
      <Pic name="badge-brain" file={badge === 'green' ? 'badge-brain-jade' : 'badge-brain'} key={`badge-brain-${badge === 'green'}`} />
      {TEST && createPortal(
        <div className="gl-test" role="group" aria-label="Lockup figure (dev)">
          {FIGURES.map(([v, label]) => <button key={v} type="button" className={v === fig ? 'is-on' : ''} onClick={() => pick(v)}>{label}</button>)}
          <i />
          {LAYOUTS.map(([v, label]) => <button key={v} type="button" className={v === lay ? 'is-on' : ''} onClick={() => pickL(v)}>{label}</button>)}
          <i />
          {BADGES.map(([v, label]) => <button key={v} type="button" className={v === badge ? 'is-on' : ''} onClick={() => pickB(v)}>{label}</button>)}
          <i />
          {STAGES.map(([v, label]) => <button key={v} type="button" className={v === stage ? 'is-on' : ''} onClick={() => pickS(v)}>{label}</button>)}
        </div>, document.body)}
    </div>
  )
}
