// The clean build's filler head on the basketball figure (public/genericdark.webp / genericlight.webp: a faceless
// head, neck and the top of a black jersey, the one the legends without a photo wear). A photo is framed by its face
// and faded out round the bottom; this art is placed by its neck instead, so the neck fills the figure's V-neck
// exactly: the base of the art's neck sits on the top of the figure's neckline, the art's neck is the figure's neck
// width (which makes the head the figure's own head size), and the art's own V (skin) runs a little past the
// figure's V at the sides and the tip, so no gap, none of the art's black jersey and no back collar show in the V.
// Behind the figure (z 1), so the figure's shoulders cover the art's shoulders. Measured from the files (art px):
//   dark  577x432: neck 235-344 at y 180-235, widens from y 240, its V's tip at y 337
//   light 577x433: neck 236-343 at y 195-245, widens from y 250, its V's tip at y 349
// and the figure (basketballsilhouetteheadless.png, 936x897): neck 445-500, the V's top at y 104 (440-504 wide),
// its tip at (472, 151).
import { useEffect, useState } from 'react'
import { CLEAN } from './platform'
import { FIG3D_LIVE } from './fig3d'

export const FILLER = /\/generic(dark|light)\.webp$/
// art px → figure px (k), and the art's point that goes on the top of the figure's neckline, centred on the neck
const ART = {
  dark:  { w: 577, h: 432, k: 0.515, ax: 289.5, ay: 240, tip: 337 },
  light: { w: 577, h: 433, k: 0.52,  ax: 289.5, ay: 250, tip: 349 },
}
// the art is cut to its head and neck: the column ear to ear (art x 212-367), down to just past its V's tip. Its
// shoulders and arms hang down where the figure's arms are raised, and showed beside the chest under the armpits
const COL = [212, 367]
// the top of the figure's V-neck, centred on its neck (figure px)
export const FIG_NECK = { x: 472, y: 104 }

// the clean build's filler head on a basketball figure: placed by its neck (the website keeps the photo framing,
// legends without a photo included)
export const fitsFiller = src => CLEAN && FILLER.test(String(src ?? ''))

// ── The head in the player's skin, with a face (owner 12-01: "draw a face on the current black and white player heads
// we already have and color the heads like the arms"). The art's skin is scaled channel by channel from its own tone
// (FACE.ref) to the arms' colour, so its shading, hair and ears keep their light and dark; then a flat drawn face,
// serious, in the figure's flat style: brows, eyes, the nose's shadow and nostrils, the lips closed. FACE: each art's
// eye line, nose foot, mouth line and the gap between the eyes (art px), measured off the files (ears, hairline, jaw).
const FACE = {
  // (owner 12-01: "too far down, not spread vertically enough": the eyes up, the mouth where it was)
  light: { ref: [232, 171, 124], cx: 289.5, eye: 152, tileEye: 145, gap: 26, nose: 190, mouth: 213 },
  dark:  { ref: [133, 78, 40],   cx: 289.5, eye: 128, gap: 26, nose: 166, mouth: 189 },
}
const rgbOf = c => { const m = String(c).match(/\d+(\.\d+)?/g); if (m && /^rgb/.test(c)) return m.slice(0, 3).map(Number); const h = String(c).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
const css = (r, k = 1, a = 1) => `rgba(${r.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')},${a})`
const cache = new Map()
// The Blender face (scripts/face3d/face.py): a soft relief of a generic face (brow, eye sockets, nose, lips, chin) lit
// like the figures, with plain brows and eyes, as a shade tile: grey 128 leaves the art as it is, darker shades it,
// lighter lifts it. 240x260 art px, its eye line at y 90 and its centre at x 120, laid on each head by FACE.
const TILE = { src: '/fig3d/face-generic.png', w: 240, h: 260, cx: 120, eye: 90 }
let tileData = null
const loadTile = () => (tileData ??= new Promise(res => {
  const im = new Image()
  im.onload = () => { try { const c = document.createElement('canvas'); c.width = TILE.w; c.height = TILE.h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, TILE.w, TILE.h); res(g.getImageData(0, 0, TILE.w, TILE.h).data) } catch { res(null) } }
  im.onerror = () => res(null)
  im.src = TILE.src
}))
export function paintHead(src, kind, skin, look = FIG3D_LIVE ? 'blender' : 'face') {
  const key = `${src}|${skin}|${look}`
  if (cache.has(key)) return cache.get(key)
  const p = new Promise(res => {
    const img = new Image()
    img.onload = async () => {
      const tile = look === 'blender' ? await loadTile() : null
      try {
        const F = FACE[kind], W = img.naturalWidth, H = img.naturalHeight
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const g = cv.getContext('2d'); g.drawImage(img, 0, 0)
        // the colour the arms show on screen: their skin at 0.82 over the figure's dark arm art (about 26 grey) under
        // the screen blend (BucketFigureOverlay), so the head matches the arm beside it (owner 12-01)
        const t = rgbOf(skin).map(v => 26 + 0.736 * v), k = t.map((v, i) => v / F.ref[i])
        const d = g.getImageData(0, 0, W, H), px = d.data
        for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; px[i] = Math.min(255, px[i] * k[0]); px[i + 1] = Math.min(255, px[i + 1] * k[1]); px[i + 2] = Math.min(255, px[i + 2] * k[2]) }
        if (look === 'blender' && tile) {
          const x0 = Math.round(F.cx - TILE.cx), y0 = Math.round((F.tileEye ?? F.eye) - TILE.eye)
          for (let y = 0; y < TILE.h; y++) for (let x = 0; x < TILE.w; x++) {
            const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue
            const i = (Y * W + X) * 4, k2 = tile[(y * TILE.w + x) * 4] / 128; if (!px[i + 3] || k2 === 1) continue
            px[i] = Math.min(255, px[i] * k2); px[i + 1] = Math.min(255, px[i + 1] * k2); px[i + 2] = Math.min(255, px[i + 2] * k2)
          }
          g.putImageData(d, 0, 0); res(cv.toDataURL('image/png')); return
        }
        g.putImageData(d, 0, 0)
        if (look === 'soft' || look === 'planes') { sculpt(g, F, t, look); res(cv.toDataURL('image/png')); return }
        // the face, abstract (owner 12-01: no eyes): a faint brow line, the shade under the nose, a short level mouth,
        // in the skin's own darker tone
        const { cx, eye, gap, nose, mouth } = F
        g.lineCap = 'round'
        for (const sd of [-1, 1]) {
          const ex = cx + sd * gap
          g.strokeStyle = css(t, 0.55, 0.8); g.lineWidth = 4.2
          g.beginPath(); g.moveTo(ex - sd * 14, eye - 9); g.quadraticCurveTo(ex, eye - 13, ex + sd * 15, eye - 9.5); g.stroke()
        }
        g.strokeStyle = css(t, 0.5, 0.85); g.lineWidth = 3.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 4, nose + 1.5); g.quadraticCurveTo(cx, nose + 3.2, cx + 4, nose + 1.5); g.stroke()
        // (a little more detail, owner 12-01: the wings either side curling in, a faint line down the bridge)
        g.lineWidth = 2.6
        g.beginPath(); g.moveTo(cx - 8, nose - 6); g.quadraticCurveTo(cx - 11, nose + 0.5, cx - 6, nose + 1.5); g.stroke()
        g.beginPath(); g.moveTo(cx + 8, nose - 6); g.quadraticCurveTo(cx + 11, nose + 0.5, cx + 6, nose + 1.5); g.stroke()
        g.strokeStyle = css(t, 0.62, 0.45); g.lineWidth = 2.2
        g.beginPath(); g.moveTo(cx - 3, eye + 2); g.quadraticCurveTo(cx - 4.5, nose - 14, cx - 6.5, nose - 7); g.stroke()
        // the mouth, simple again (owner 12-01): a short level line
        g.strokeStyle = css(t, 0.5, 0.88); g.lineWidth = 3.4; g.lineCap = 'round'
        g.beginPath(); g.moveTo(cx - 15, mouth); g.quadraticCurveTo(cx, mouth + 0.8, cx + 15, mouth); g.stroke()
        // (no cast shadow: owner 12-01 "remove shadow")
        res(cv.toDataURL('image/png'))
      } catch { res(null) }
    }
    img.onerror = () => res(null)
    img.src = src
  })
  // (bounded: each is a full-size PNG; owner 12-02 memory)
  if (cache.size >= 24) cache.delete(cache.keys().next().value)
  cache.set(key, p)
  return p
}
// Sculpted faces, no features (owner 12-01 "try 2 more of the abstract sculpt"): only light and shade, like an
// unpainted statue. soft: blended highlights and hollows; planes: flat cut facets
function sculpt(g, F, t, look) {
  const { cx, eye, nose, mouth } = F
  g.save(); g.globalCompositeOperation = 'source-atop'
  const lit = a => css(t.map(v => v + (255 - v) * 0.35), 1, a), dk = a => css(t, 0.55, a)
  if (look === 'soft') {
    const blob = (x, y, rx, ry, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, col(a)); gr.addColorStop(1, col(0)); g.save(); g.translate(x, y); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2); g.fill(); g.restore() }
    blob(cx - 26, eye + 2, 18, 11, dk, 0.55); blob(cx + 26, eye + 2, 18, 11, dk, 0.55)          // the eye hollows
    blob(cx, eye - 16, 46, 10, lit, 0.35)                                                     // the brow ridge catching light
    blob(cx, (eye + nose) / 2, 6, 22, lit, 0.5)                                               // the bridge of the nose
    blob(cx - 9, nose - 6, 5, 14, dk, 0.35); blob(cx + 9, nose - 6, 5, 14, dk, 0.35)          // its sides
    blob(cx, nose + 3, 10, 4, dk, 0.55)                                                       // under the nose
    blob(cx - 36, nose - 2, 14, 10, lit, 0.4); blob(cx + 36, nose - 2, 14, 10, lit, 0.4)      // the cheekbones
    blob(cx - 40, mouth + 8, 12, 16, dk, 0.35); blob(cx + 40, mouth + 8, 12, 16, dk, 0.35)    // under them
    blob(cx, mouth, 15, 4, dk, 0.45); blob(cx, mouth + 6, 10, 4, lit, 0.35)                   // the lips as form
    blob(cx, mouth + 14, 9, 4, dk, 0.4)                                                       // under the lower lip
  } else {
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill() }
    for (const sd of [-1, 1]) {
      const X = d => cx + sd * d
      poly([[X(6), eye - 12], [X(44), eye - 14], [X(46), eye + 4], [X(10), eye + 6]], dk(0.42))          // brow-to-cheek hollow
      poly([[X(10), eye + 6], [X(46), eye + 4], [X(50), nose + 4], [X(14), nose - 2]], lit(0.3))          // cheekbone plane
      poly([[X(14), nose - 2], [X(50), nose + 4], [X(42), mouth + 22], [X(14), mouth + 10]], dk(0.3))     // the cheek turning away
      poly([[X(2), eye], [X(9), nose - 2], [X(2), nose + 2]], dk(0.35))                                   // the nose's side
    }
    poly([[cx - 2, eye - 4], [cx + 2, eye - 4], [cx + 3, nose - 2], [cx - 3, nose - 2]], lit(0.5))       // the bridge
    poly([[cx - 11, nose + 1], [cx + 11, nose + 1], [cx + 6, nose + 6], [cx - 6, nose + 6]], dk(0.5))     // under the nose
    poly([[cx - 16, mouth - 2], [cx + 16, mouth - 2], [cx + 12, mouth + 2], [cx - 12, mouth + 2]], dk(0.5))
    poly([[cx - 12, mouth + 2], [cx + 12, mouth + 2], [cx + 8, mouth + 9], [cx - 8, mouth + 9]], lit(0.3))
    poly([[cx - 9, mouth + 11], [cx + 9, mouth + 11], [cx + 6, mouth + 16], [cx - 6, mouth + 16]], dk(0.4))
  }
  g.restore()
}
function usePainted(src, kind, skin) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!skin) { setUrl(null); return }
    let live = true
    paintHead(src, kind, skin).then(u => { if (live) setUrl(u) })
    return () => { live = false }
  }, [src, kind, skin])
  return url
}

// left/top: the figure's neck point (FIG_NECK) in the box, as CSS lengths; unit: screen px per figure px
// skin: the arms' colour (BucketFigureOverlay warmSkin(skin, -40)): the head painted to match, with a face
export function FillerHead({ src, left, top, unit, zIndex = 1, skin = null }) {
  const kind = FILLER.exec(src)?.[1] ?? 'dark'
  const a = ART[kind]
  const s = a.k * unit
  const painted = usePainted(src, kind, skin)
  return (
    <div style={{ position: 'absolute', left, top, width: 0, height: 0, zIndex, pointerEvents: 'none' }}>
      <img
        src={painted ?? src} alt="" draggable={false}
        onError={e => { e.currentTarget.style.display = 'none' }}
        style={{
          position: 'absolute', left: `${-a.ax * s}px`, top: `${-a.ay * s}px`, width: `${a.w * s}px`, height: 'auto',
          maxWidth: 'none', filter: painted ? 'none' : 'saturate(0.75) contrast(1.05)', visibility: skin && !painted ? 'hidden' : 'visible',
          clipPath: `inset(0 ${(a.w - COL[1]) / a.w * 100}% ${(a.h - a.tip - 18) / a.h * 100}% ${COL[0] / a.w * 100}%)`,
        }}
      />
    </div>
  )
}
