// A tapped trait chip flies to its spot on the figure, and the dashed drop ring that shows while dragging a chip
// flashes there once as it lands (owner 12-15). SpinScreen's Chip notes where the tap came from (noteChipTap); the
// figure plays the flight when that slot fills (flyChipTo). One short flight, nothing left running afterwards.
// (bare DOM and the Web Animations API: no React state, so a tap costs no extra renders)
let pending = null

export function noteChipTap(el) {
  if (!el) return
  pending = { el, rect: el.getBoundingClientRect(), at: performance.now() }
}

export function flyChipTo(dot) {
  const p = pending
  pending = null
  if (!p || !dot || performance.now() - p.at > 900) return
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const to = dot.getBoundingClientRect()
  if (!to.width || to.bottom < 0 || to.top > window.innerHeight) return
  // on a phone the spin sheet hangs over the top of the figure: with the spot covered, the chip goes to its slot in
  // the bar instead (AppBuildTray's .is-fresh slot, marked a few frames later), with no ring
  const fig = dot.closest('.cz-layer')?.parentElement
  const hit = document.elementFromPoint(to.left + to.width / 2, to.top + to.height / 2)
  if (fig && hit && !fig.contains(hit)) {
    let tries = 0
    const look = () => {
      const slot = document.querySelector('.drop-slots .ag-slot.is-fresh')
      if (slot) fly(p, slot.getBoundingClientRect(), 0.3)
      else if (++tries < 12) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
    return 'bar'
  }
  fly(p, to, 0.16)
  ring(dot)
  return 'figure'
}

// The figure takes the hit as the chip lands: it tips away from the spot it was struck, a few degrees, and springs
// straight back (Silhouette.jsx calls this when flyChipTo says the chip went to the figure)
export const LAND_MS = 330
export function impactTilt(fig, dot) {
  if (!fig || !dot || typeof fig.animate !== 'function') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const f = fig.getBoundingClientRect(), d = dot.getBoundingClientRect()
  if (!f.width || !f.height) return
  const nx = Math.max(-1, Math.min(1, ((d.left + d.width / 2) - (f.left + f.width / 2)) / (f.width / 2)))
  const ny = Math.max(-1, Math.min(1, ((d.top + d.height / 2) - (f.top + f.height / 2)) / (f.height / 2)))
  // a slot near the middle still gives a clear knock: at least half strength on each axis
  const push = v => Math.sign(v || 1) * Math.max(0.5, Math.abs(v))
  const sx = push(nx), sy = push(ny)
  // pushed back from the hit, in depth: the whole figure turns as one flat card about its own middle (left/right hit
  // turns it about the upright axis, high/low hit about the level one) and comes straight back. No lean, no wobble.
  const at = k => `perspective(900px) rotateY(${(sx * 13 * k).toFixed(2)}deg) rotateX(${(-sy * 9 * k).toFixed(2)}deg)`
  // the figure is several stacked siblings (base image, paint overlay, the 3D light layers): every one of them moves
  // together about the same point, while the dots, lines and cards stay put
  const parts = [...(fig.parentElement?.children || [fig])].filter(el =>
    !/^(STYLE|BUTTON|SCRIPT)$/.test(el.tagName) && !el.matches('.cz-layer, .cz-lines-svg') && el.getBoundingClientRect().width > 0)
  const px = f.left + f.width * 0.5, py = f.top + f.height * 0.5
  const frames = [
    { transform: at(0), offset: 0 },
    { transform: at(1), offset: 0.3, easing: 'ease-in-out' },
    { transform: at(0), offset: 1 },
  ]
  for (const el of parts) {
    const r = el.getBoundingClientRect()
    el.animate(frames.map(k => ({ ...k, transformOrigin: `${px - r.left}px ${py - r.top}px` })), { duration: 380, easing: 'ease-out', composite: 'add' })   // added to the figure's own scale, never in place of it
  }
}

function fly(p, to, endScale) {
  const from = p.rect
  if (!to.width || !from.width) return
  const tx = to.left + to.width / 2 - (from.left + from.width / 2)
  const ty = to.top + to.height / 2 - (from.top + from.height / 2)
  // the chip itself, lifted off the list
  const ghost = p.el.cloneNode(true)
  ghost.classList.add('chip-fly')
  Object.assign(ghost.style, {
    position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`,
    margin: '0', zIndex: '9999', pointerEvents: 'none', boxSizing: 'border-box',
  })
  document.body.appendChild(ghost)
  const a = ghost.animate([
    { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    { transform: `translate(${tx * 0.55}px, ${ty * 0.55}px) scale(${(1 + endScale) / 2.2})`, opacity: 0.95, offset: 0.55 },
    { transform: `translate(${tx}px, ${ty}px) scale(${endScale})`, opacity: 0 },
  ], { duration: 420, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' })
  a.onfinish = a.oncancel = () => ghost.remove()
}

// the drop ring: there the moment the chip is pressed, held until the chip lands, then gone
function ring(dot) {
  const r = document.createElement('div')
  r.className = 'cz-drop-zone cz-drop-zone--tap'
  r.style.left = dot.style.left
  r.style.top = dot.style.top
  dot.parentElement?.appendChild(r)
  const a = r.animate([
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.62 },
    { transform: 'translate(-50%, -50%) scale(0.35)', opacity: 0 },
  ], { duration: 640, easing: 'linear' })
  a.onfinish = a.oncancel = () => r.remove()
}
