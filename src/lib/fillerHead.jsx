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
  light: { ref: [232, 171, 124], cx: 289.5, eye: 147, gap: 27, nose: 189, mouth: 214 },
  dark:  { ref: [133, 78, 40],   cx: 289.5, eye: 123, gap: 27, nose: 165, mouth: 190 },
}
const rgbOf = c => { const m = String(c).match(/\d+(\.\d+)?/g); if (m && /^rgb/.test(c)) return m.slice(0, 3).map(Number); const h = String(c).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) }
const css = (r, k = 1, a = 1) => `rgba(${r.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')},${a})`
const cache = new Map()
export function paintHead(src, kind, skin) {
  const key = `${src}|${skin}`
  if (cache.has(key)) return cache.get(key)
  const p = new Promise(res => {
    const img = new Image()
    img.onload = () => {
      try {
        const F = FACE[kind], W = img.naturalWidth, H = img.naturalHeight
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H
        const g = cv.getContext('2d'); g.drawImage(img, 0, 0)
        // the colour the arms show on screen: their skin at 0.82 over the figure's dark arm art (about 26 grey) under
        // the screen blend (BucketFigureOverlay), so the head matches the arm beside it (owner 12-01)
        const t = rgbOf(skin).map(v => 26 + 0.736 * v), k = t.map((v, i) => v / F.ref[i])
        const d = g.getImageData(0, 0, W, H), px = d.data
        for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; px[i] = Math.min(255, px[i] * k[0]); px[i + 1] = Math.min(255, px[i + 1] * k[1]); px[i + 2] = Math.min(255, px[i + 2] * k[2]) }
        g.putImageData(d, 0, 0)
        // the face
        const { cx, eye, gap, nose, mouth } = F
        const dark = css(t, 0.42), shade = css(t, 0.72, 0.55), lid = css(t, 0.3)
        g.lineCap = 'round'; g.lineJoin = 'round'
        for (const sd of [-1, 1]) {
          const ex = cx + sd * gap
          // brow: straight and low, a slight frown at the inner end (serious)
          g.strokeStyle = 'rgba(28,20,15,.92)'; g.lineWidth = 4.2
          g.beginPath(); g.moveTo(ex - sd * 12, eye - 9); g.quadraticCurveTo(ex, eye - 14.5, ex + sd * 13, eye - 11.5); g.stroke()
          // eye: an almond of white, a dark brown iris under the upper lid, the lid line
          g.fillStyle = '#efe9e2'
          g.beginPath(); g.moveTo(ex - 10, eye); g.quadraticCurveTo(ex, eye - 6.5, ex + 10, eye); g.quadraticCurveTo(ex, eye + 5, ex - 10, eye); g.fill()
          g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(ex + sd * -0.5, eye - 0.2, 4.4, 0, Math.PI * 2); g.fill()
          g.fillStyle = '#0c0806'; g.beginPath(); g.arc(ex + sd * -0.5, eye - 0.2, 1.8, 0, Math.PI * 2); g.fill()
          g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(ex + sd * -0.5 + 1.4, eye - 1.6, 0.9, 0, Math.PI * 2); g.fill()
          g.strokeStyle = lid; g.lineWidth = 2.4
          g.beginPath(); g.moveTo(ex - 11, eye + 0.5); g.quadraticCurveTo(ex, eye - 7.5, ex + 11, eye + 0.5); g.stroke()
          g.strokeStyle = shade; g.lineWidth = 1.4
          g.beginPath(); g.moveTo(ex - 8, eye + 4.5); g.quadraticCurveTo(ex, eye + 6.5, ex + 8, eye + 4.5); g.stroke()
        }
        // nose: a soft shadow down one side, the nostrils and the wings
        // (no shadow line down one side: it turned the head, owner 12-01 "the faces are off center"; a soft shade under the
        // tip, centred, instead)
        g.fillStyle = css(t, 0.8, 0.35); g.beginPath(); g.ellipse(cx, nose + 1.5, 7, 2.6, 0, 0, Math.PI * 2); g.fill()
        g.strokeStyle = dark; g.lineWidth = 2.4
        g.beginPath(); g.moveTo(cx - 11, nose - 4); g.quadraticCurveTo(cx - 9, nose + 1.5, cx - 4, nose); g.stroke()
        g.beginPath(); g.moveTo(cx + 11, nose - 4); g.quadraticCurveTo(cx + 9, nose + 1.5, cx + 4, nose); g.stroke()
        g.fillStyle = css(t, 0.38, 0.8)
        g.beginPath(); g.ellipse(cx - 5, nose - 0.5, 2.4, 1.4, 0.3, 0, Math.PI * 2); g.fill()
        g.beginPath(); g.ellipse(cx + 5, nose - 0.5, 2.4, 1.4, -0.3, 0, Math.PI * 2); g.fill()
        // mouth: closed, level, the upper lip a shade darker, a line between, a little shade under the lower lip
        g.fillStyle = css(t, 0.66, 0.9)
        g.beginPath(); g.moveTo(cx - 15, mouth); g.quadraticCurveTo(cx - 6, mouth - 5, cx, mouth - 3); g.quadraticCurveTo(cx + 6, mouth - 5, cx + 15, mouth); g.closePath(); g.fill()
        g.fillStyle = css(t, 0.8, 0.85)
        g.beginPath(); g.moveTo(cx - 14, mouth); g.quadraticCurveTo(cx, mouth + 7, cx + 14, mouth); g.closePath(); g.fill()
        g.strokeStyle = css(t, 0.36); g.lineWidth = 2
        g.beginPath(); g.moveTo(cx - 15, mouth); g.quadraticCurveTo(cx, mouth + 1.2, cx + 15, mouth); g.stroke()
        g.strokeStyle = shade; g.lineWidth = 1.6
        g.beginPath(); g.moveTo(cx - 7, mouth + 11); g.quadraticCurveTo(cx, mouth + 12.5, cx + 7, mouth + 11); g.stroke()
        res(cv.toDataURL('image/png'))
      } catch { res(null) }
    }
    img.onerror = () => res(null)
    img.src = src
  })
  cache.set(key, p)
  return p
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
