// DEV ONLY (owner 12-15): try football greens on the whole page. AppHome mounts this only when import.meta.env.DEV,
// and main.jsx re-applies the saved pick in dev, so none of it reaches a production build. It sets --fb-green (every
// football green reads it: styles/bap-ui.css), --fb-on (type on the green: white when the green is dark) and --fb-ink
// (the green as type on the dark page, lifted toward white until it reads).
import { useState } from 'react'
import { createPortal } from 'react-dom'

export const GREENS = [
  ['Kelly', '#4CBB17'], ['Turf', '#4A8B2C'], ['Field', '#3F7D20'], ['Artificial turf', '#2E8B3A'], ['Forest', '#2D5A27'],
  ['Hunter', '#355E3B'], ['Dark green', '#203731'], ['Jets green', '#125740'], ['Midnight green', '#004C54'],
  ['Action green', '#69BE28'], ['College green', '#154733'], ['Lime', '#60E400'], ['Leaf', '#54B418'], ['Deep leaf', '#0A9A40'],
  ['Emerald', '#2ECC71'], ['Spring', '#3DDC84'], ['Jade', '#00C28A'], ['Seafoam', '#3EE0A5'], ['Teal green', '#1FC79B'], ['Old mint', '#62E29F'],
]
const KEY = 'bap-dev-green'
const DARK_INK = '#06120d', PAGE = '#070b0a'

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const lum = c => rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const toWhite = (h, t) => '#' + rgb(h).map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('')

export function applyGreen(hex) {
  const s = document.documentElement.style
  if (!hex || hex.toUpperCase() === GREENS[0][1]) { ['--fb-green', '--fb-on', '--fb-ink'].forEach(p => s.removeProperty(p)); return }
  const on = ratio(hex, '#ffffff') > ratio(hex, DARK_INK) ? '#ffffff' : DARK_INK
  let ink = hex, t = 0
  while (ratio(ink, PAGE) < 4.5 && t < 1) { t += 0.05; ink = toWhite(hex, t) }
  s.setProperty('--fb-green', hex); s.setProperty('--fb-on', on); s.setProperty('--fb-ink', ink)
}
const saved = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export function applySaved() { const h = saved(); if (h) applyGreen(h) }

export default function GreenSwatches() {
  const [pick, setPick] = useState(() => saved() || GREENS[0][1])
  const [open, setOpen] = useState(false)
  const name = (GREENS.find(g => g[1] === pick) ?? GREENS[0])[0]
  const choose = hex => { setPick(hex); applyGreen(hex); try { localStorage.setItem(KEY, hex) } catch {} }
  const box = { position: 'fixed', left: 8, bottom: 'calc(var(--app-bottom, 84px) + 8px)', zIndex: 2147483000, fontFamily: 'var(--bap-label, sans-serif)', fontSize: 14, letterSpacing: '.08em', color: '#fff' }
  return createPortal(
    <div style={box} data-dev-green>
      {open && (
        <div style={{ marginBottom: 6, padding: 6, background: 'rgba(7,11,10,.96)', border: '1px solid rgba(255,255,255,.18)', borderRadius: 5, display: 'grid', gap: 2, maxHeight: '60vh', overflowY: 'auto' }}>
          {GREENS.map(([label, hex]) => (
            <button key={hex} onClick={() => choose(hex)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px 4px 4px', border: 0, borderRadius: 3, background: hex === pick ? 'rgba(255,255,255,.12)' : 'transparent', color: '#fff', font: 'inherit', letterSpacing: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
              <i style={{ width: 22, height: 22, borderRadius: 3, background: hex, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.25)', flex: 'none' }} />
              <span>{label.toUpperCase()}</span><span style={{ marginLeft: 'auto', paddingLeft: 10, opacity: 0.55 }}>{hex}</span>
            </button>
          ))}
        </div>
      )}
      <button onClick={() => setOpen(o => !o)} style={{ display: 'flex', alignItems: 'center', gap: 7, height: 32, padding: '0 10px 0 6px', border: '1px solid rgba(255,255,255,.22)', borderRadius: 5, background: 'rgba(7,11,10,.92)', color: '#fff', font: 'inherit', letterSpacing: 'inherit', cursor: 'pointer' }}>
        <i style={{ width: 20, height: 20, borderRadius: 3, background: pick, flex: 'none' }} />DEV GREEN · {name.toUpperCase()}
      </button>
    </div>,
    document.body
  )
}
