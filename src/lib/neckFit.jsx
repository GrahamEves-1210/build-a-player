// The website's basketball figure wears the real ESPN headshot of his Basketball IQ player, placed by its NECK the way
// the clean build's filler head is (lib/fillerHead.jsx): every photo was measured offline
// (scripts/headshots/neck-fit.mjs → data/nba-neck-fit.json: neck centre and width, neck base, the jersey's neckline
// under it, the throat's colour), so
//   - the photo's neck is the figure's neck width (which makes the head the figure's size; held to a sane range),
//   - its neck base sits on the top of the figure's V-neck, centred on the figure's neck,
//   - below the base only the V shows it, and only down to the photo's own neckline: under that, the V is filled
//     with his throat's colour, so the photo's jersey never shows inside the figure's collar.
// A photo the measuring flagged (an action shot, hair over the neck) keeps the old hand-set faceCenter framing, as
// does one marked "legacy" in data/nba-neck-fit-overrides.json. Small fixes for the odd one: dx / dy (figure px) and
// s (scale) in that file, made with the dev nudge tool (?neckfit=1 on the build screen, NeckFitNudge below).
import { useEffect, useId, useState, useSyncExternalStore, useRef } from 'react'
import OVERRIDES from '../data/nba-neck-fit-overrides.json'
import { createPortal } from 'react-dom'

// the figure (basketballsilhouetteheadless.png, 936x897 px): its neck is 445-500 wide, the V-neck's top at y 104
export const FIG_NECK = { x: 472, y: 104 }
const NECK_W = 63
// the head ear to ear stays within this (figure px): a very thick or thin neck in the photo can't make a giant or a
// tiny head (the filler head is 80)
const HEAD_W = [86, 100]
// the inner edge of the figure's neck stripe (the V the neck shows through), from BucketFigureOverlay's NECK_V_INNER
// (its svg sits 76 px above the figure png)
const V_IN = [[438.5, 25], [439, 34.5], [441, 40], [444, 46.5], [446.5, 51.5], [451.5, 57], [456.5, 62.5], [462, 66.5], [468.5, 71.5], [473, 75],
  [477, 72.5], [486, 65], [492.5, 59], [498, 52.5], [502.5, 45.5], [506, 40], [507, 35.5], [507, 25]].map(([x, y]) => [x, y + 76])
const COLLAR_DX = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]
// the svg box round the neck the head is drawn in (figure px)
const BOX = { x: 342, y: -96, w: 260, h: 260 }

// the measurements: fetched once, on the first figure (the file is ~100 KB, kept out of the page's own bundle)
let FITS = null
const subs = new Set()
const loadFits = () => import('../data/nba-neck-fit.json').then(m => { FITS = m.default ?? m; subs.forEach(f => f()) }).catch(() => {})
let loading = null
const subscribe = f => { subs.add(f); if (!loading) loading = loadFits(); return () => subs.delete(f) }
const useFits = () => useSyncExternalStore(subscribe, () => FITS, () => FITS)

// the dev nudge tool's live edits, over the overrides file
const NUDGE = {}
const nudgeSubs = new Set()
let nudgeVer = 0
export function setNudge(id, v) { NUDGE[id] = v; nudgeVer++; nudgeSubs.forEach(f => f()) }
const useNudgeVer = () => useSyncExternalStore(f => { nudgeSubs.add(f); return () => nudgeSubs.delete(f) }, () => nudgeVer, () => nudgeVer)

const ID = /\/nba\/(\d+)\.(?:webp|png|jpe?g)(?:\?.*)?$/
export const photoId = src => ID.exec(String(src ?? ''))?.[1] ?? null
export const overrideOf = id => (id && (NUDGE[id] ?? OVERRIDES[id])) || null

// 'fit': placed by the measured neck; 'legacy': the old framing (flagged, marked legacy, or the player's data marks
// his faceCenter as an override); 'wait': the measurements are still loading; null: not an NBA headshot
export function neckFitMode(src, chip, fits = FITS) {
  const id = photoId(src)
  if (!id) return null
  if (chip?.faceOverride) return 'legacy'
  const o = overrideOf(id)
  if (o?.legacy) return 'legacy'
  if (!fits) return 'wait'
  const f = fits[id]
  return !f || (f.bad && !o?.force) ? 'legacy' : 'fit'
}

// where the photo goes, in figure px: its box, the clip (head column, then the V down to the photo's own neckline)
// and the V's fill under it
export function neckFitGeometry(f, o = null) {
  // (hair hanging over the neck hides its sides: the measured neck is only what shows, so such a photo is sized by
  // the typical neck of the photos framed like it, nwT)
  let imgW = NECK_W / (f.hair && f.nwT ? f.nwT : f.nw)
  const headW = f.hw * imgW
  if (!f.hair && headW < HEAD_W[0]) imgW *= HEAD_W[0] / headW
  if (!f.hair && headW > HEAD_W[1]) imgW *= HEAD_W[1] / headW
  imgW *= o?.s ?? 1
  const imgH = imgW * f.ar
  const x = FIG_NECK.x - f.nx * imgW + (o?.dx ?? 0)
  const y = FIG_NECK.y - f.ny * imgH + (o?.dy ?? 0)
  const hw = f.hw * imgW
  const hx = x + f.hx * imgW
  // the photo's neckline in figure px, as a function of x (straight between the measured columns)
  const cpts = COLLAR_DX.map((d, i) => [x + (f.nx + d * f.nw) * imgW, y + Math.min(1, f.collar[i]) * imgH - 0.8])
  const collarAt = px => {
    if (px <= cpts[0][0]) return cpts[0][1]
    for (let i = 1; i < cpts.length; i++) if (px <= cpts[i][0]) { const [x0, y0] = cpts[i - 1], [x1, y1] = cpts[i]; return y0 + (y1 - y0) * (px - x0) / (x1 - x0) }
    return cpts[cpts.length - 1][1]
  }
  // the V's bottom edge (its inner edge, 1.5 px out so the seam sits under the figure's trim) as a function of x
  const vAt = px => {
    for (let i = 1; i < V_IN.length; i++) {
      const [x0, y0] = V_IN[i - 1], [x1, y1] = V_IN[i]
      if ((px - x0) * (px - x1) <= 0 && x1 !== x0) return y0 + (y1 - y0) * (px - x0) / (x1 - x0) + 1.5
    }
    return FIG_NECK.y
  }
  const vl = V_IN[0][0] - 1.5, vr = V_IN[V_IN.length - 1][0] + 1.5
  const neckY = V_IN[0][1]
  // the head column ear to ear (the photo's shoulders hang below its neck base, under the figure's own), then the V
  const left = Math.min(hx - hw * 0.75, vl), right = Math.max(hx + hw * 0.75, vr)
  const bottom = []
  for (let px = vr; px >= vl - 0.01; px -= 1.5) bottom.push([px, Math.max(neckY, Math.min(vAt(Math.min(V_IN.at(-1)[0], Math.max(V_IN[0][0], px))), collarAt(px)))])
  // (the column narrows to the V's top over the last stretch of neck, so none of the photo's trapezius shows beside it)
  const taper = neckY - NECK_W * 0.45
  const clip = [[left, y - 2], [right, y - 2], [right, taper], [vr, neckY + 1], ...bottom, [vl, neckY + 1], [left, taper]]
  // (only inside the V: above its top the figure has no shoulders to hide a fill)
  const fill = V_IN.map(([px, py]) => [px, py + 1])
  return { x, y, w: imgW, h: imgH, clip, fill }
}
const pts = a => a.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')

// The head on a basketball figure from its measured neck. left/top: the figure's neck point (FIG_NECK) in the box,
// as CSS lengths; unit: screen px per figure px; chip: the slot (its faceOverride). A photo without a good fit shows
// `fallback` (the old framing); nothing shows while the measurements load (the first figure only).
export function PhotoHead({ src, chip = null, left, top, unit, zIndex = 1, nudge = NECKFIT_DEV, fallback = null }) {
  const fits = useFits()
  useNudgeVer()
  const uid = useId().replace(/:/g, '')
  const mode = neckFitMode(src, chip, fits)
  if (mode === 'wait') return null
  const id = photoId(src)
  const f = fits?.[id]
  if (mode !== 'fit') return nudge && import.meta.env.DEV && id ? <>{fallback}<NeckFitNudge id={id} f={f} unit={unit} legacy /></> : fallback
  const g = neckFitGeometry(f, overrideOf(id))
  return (
    <div style={{ position: 'absolute', left, top, width: 0, height: 0, zIndex, pointerEvents: 'none' }}>
      <svg viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} width={BOX.w * unit} height={BOX.h * unit} overflow="visible"
        style={{ position: 'absolute', left: `${(BOX.x - FIG_NECK.x) * unit}px`, top: `${(BOX.y - FIG_NECK.y) * unit}px`, overflow: 'visible' }}
        aria-hidden="true">
        <defs><clipPath id={`nf${uid}`}><polygon points={pts(g.clip)} /></clipPath></defs>
        {f.skin && <polygon points={pts(g.fill)} fill={f.skin} style={{ filter: 'saturate(0.75) contrast(1.05)' }} />}
        <image href={src} x={g.x} y={g.y} width={g.w} height={g.h} preserveAspectRatio="none" clipPath={`url(#nf${uid})`}
          style={{ filter: 'saturate(0.75) contrast(1.05)' }} />
      </svg>
      {nudge && import.meta.env.DEV && <NeckFitNudge id={id} f={f} unit={unit} />}
    </div>
  )
}

// ── dev only: nudge the current head (?neckfit=1 on the build screen) ───────────────────────────────────────────
// Arrow keys move it 0.5 figure px (shift: 2), [ and ] scale it 1% (shift: 4%); drag the head to move it. "Copy"
// puts the player's line on the clipboard for data/nba-neck-fit-overrides.json.
export const NECKFIT_DEV = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('neckfit')

function NeckFitNudge({ id, f, unit, legacy = false }) {
  const cur = overrideOf(id) ?? {}
  const o = { dx: cur.dx ?? 0, dy: cur.dy ?? 0, s: cur.s ?? 1 }
  const [msg, setMsg] = useState('')
  const drag = useRef(null)
  const set = v => setNudge(id, { ...o, ...(cur.force ? { force: true } : {}), ...v })
  const r2 = v => Math.round(v * 100) / 100
  useEffect(() => {
    const onKey = e => {
      if (e.target?.closest?.('input, textarea')) return
      const st = e.shiftKey ? 2 : 0.5, sc = e.shiftKey ? 0.04 : 0.01
      const m = { ArrowLeft: { dx: r2(o.dx - st) }, ArrowRight: { dx: r2(o.dx + st) }, ArrowUp: { dy: r2(o.dy - st) }, ArrowDown: { dy: r2(o.dy + st) }, '[': { s: r2(o.s - sc) }, ']': { s: r2(o.s + sc) }, '{': { s: r2(o.s - 0.04) }, '}': { s: r2(o.s + 0.04) } }[e.key]
      if (m && !legacy) { e.preventDefault(); set(m) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const line = `"${id}": ${JSON.stringify(cur.legacy ? { legacy: true } : { dx: o.dx, dy: o.dy, s: o.s, ...(cur.force ? { force: true } : {}) })}`
  const copy = () => { navigator.clipboard?.writeText(line).then(() => setMsg('copied'), () => setMsg('select + copy')); setTimeout(() => setMsg(''), 1500) }
  const btn = { font: '600 13px system-ui', padding: '4px 8px', borderRadius: 4, border: '1px solid #555', background: '#222', color: '#fff', cursor: 'pointer' }
  return (
    <>
      {/* the head's drag handle */}
      {!legacy && <div
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, dx: o.dx, dy: o.dy } }}
        onPointerMove={e => { const d = drag.current; if (d) set({ dx: r2(d.dx + (e.clientX - d.x) / unit), dy: r2(d.dy + (e.clientY - d.y) / unit) }) }}
        onPointerUp={() => { drag.current = null }}
        style={{ position: 'absolute', left: `${-45 * unit}px`, top: `${-120 * unit}px`, width: `${90 * unit}px`, height: `${120 * unit}px`, cursor: 'move', pointerEvents: 'auto', outline: '1px dashed rgba(98,226,159,0.6)' }}
      />}
      {createPortal(<div style={{ position: 'fixed', right: 12, top: 12, zIndex: 9999, pointerEvents: 'auto', background: 'rgba(10,10,10,0.94)', color: '#fff', padding: 10, borderRadius: 8, font: '13px system-ui', width: 300, boxShadow: '0 4px 20px rgba(0,0,0,.5)' }}>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Neck fit: {id}{f?.flags ? <span style={{ color: '#f6b' }}> ({f.flags.join(', ')})</span> : null}</div>
        {legacy
          ? <div style={{ marginBottom: 6 }}>Old framing ({!f ? 'not measured' : cur.legacy ? 'marked legacy' : 'flagged'}).{' '}
              {f && <button style={btn} onClick={() => setNudge(id, f.bad ? { dx: 0, dy: 0, s: 1, force: true } : { dx: 0, dy: 0, s: 1 })}>Use the auto fit</button>}</div>
          : <button style={{ ...btn, marginBottom: 6 }} onClick={() => setNudge(id, { legacy: true })}>Use the old framing</button>}
        {!legacy && <><div style={{ marginBottom: 6 }}>x {o.dx}  y {o.dy}  scale {o.s}</div>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 6 }}>
          <button style={btn} onClick={() => set({ dx: r2(o.dx - 0.5) })}>←</button>
          <button style={btn} onClick={() => set({ dx: r2(o.dx + 0.5) })}>→</button>
          <button style={btn} onClick={() => set({ dy: r2(o.dy - 0.5) })}>↑</button>
          <button style={btn} onClick={() => set({ dy: r2(o.dy + 0.5) })}>↓</button>
          <button style={btn} onClick={() => set({ s: r2(o.s - 0.01) })}>−</button>
          <button style={btn} onClick={() => set({ s: r2(o.s + 0.01) })}>+</button>
          <button style={btn} onClick={() => setNudge(id, { dx: 0, dy: 0, s: 1, ...(cur.force ? { force: true } : {}) })}>Reset</button>
        </div></>}
        <code style={{ display: 'block', background: '#000', padding: 6, borderRadius: 4, userSelect: 'all', wordBreak: 'break-all' }}>{line}</code>
        <button style={{ ...btn, marginTop: 6, background: '#2FCB7E', color: '#000', border: 0 }} onClick={copy}>Copy override</button>
        <span style={{ marginLeft: 8, color: '#9f9' }}>{msg}</span>
        <div style={{ marginTop: 6, color: '#aaa' }}>Arrows move (shift ×4), [ ] scale, drag the head. Paste the line into src/data/nba-neck-fit-overrides.json.</div>
      </div>, document.body)}
    </>
  )
}
