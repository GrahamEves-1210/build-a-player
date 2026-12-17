import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

// DEV ONLY (localhost): a switch to try shades of the Build-A-Player blue (owner 12-16: "add test toggle for shades of
// blue, keep similar"). It sets --bap-blue / --bap-blue-ink (styles/bap-ui.css) and the build screen's trait cards,
// lines and dots, which still name the blue outright. Remembered in this browser. Nothing here ships: main.jsx only
// loads it on the dev server. Pick the shade, then the chosen hex goes into bap-ui.css, slot-card.css and index.css.
const SHADES = [
  ['DEEPER', '#0038a8'],
  ['DEEP', '#0042c0'],
  ['NOW', '#004bd4'],
  ['BRIGHT', '#0656e6'],
  ['BRIGHTER', '#1a62f2'],
  ['COBALT', '#0057c4'],
  ['INDIGO', '#2a4ed6'],
]
const KEY = 'bap_dev_blue'
const ink = c => `color-mix(in srgb, ${c} 68%, #fff)`
const css = c => `:root{--bap-blue:${c};--bap-blue-ink:${ink(c)}}
.sil-wrap[class*="slots-sport-"]{--sl-c:${c}}
.cz-dot{background:${c}!important;border-color:${ink(c)}!important}
.cz-card{background:${c}!important}
.cz-line{stroke:${c}!important}
.cz-qb-name{color:${ink(c)}!important}
.ag-bc.ag-bc--quick{--bcq-c:${c}}`

function DevBlue() {
  const [pick, setPick] = useState(() => { try { return localStorage.getItem(KEY) || '#004bd4' } catch { return '#004bd4' } })
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let el = document.getElementById('dev-blue-style')
    if (!el) { el = document.createElement('style'); el.id = 'dev-blue-style'; document.head.appendChild(el) }
    el.textContent = pick === '#004bd4' ? '' : css(pick)
    try { localStorage.setItem(KEY, pick) } catch {}
  }, [pick])
  const box = { position: 'fixed', left: 8, top: '42%', zIndex: 2147483000, display: 'flex', flexDirection: 'column', gap: 4, padding: 6, borderRadius: 8, background: 'rgba(8,10,14,.92)', border: '1px solid rgba(255,255,255,.18)', font: '600 13px/1 system-ui, sans-serif', color: '#fff' }
  const row = on => ({ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 7px', border: 0, borderRadius: 5, cursor: 'pointer', background: on ? 'rgba(255,255,255,.14)' : 'transparent', color: '#fff', font: 'inherit', textAlign: 'left' })
  return (
    <div style={box} data-dev-blue>
      <button type="button" style={row(false)} onClick={() => setOpen(o => !o)}>
        <i style={{ width: 16, height: 16, borderRadius: 3, background: pick }} />BLUE {open ? '▾' : '▸'}
      </button>
      {open && SHADES.map(([n, c]) => (
        <button key={c} type="button" style={row(pick === c)} onClick={() => setPick(c)}>
          <i style={{ width: 16, height: 16, borderRadius: 3, background: c }} />{n} <span style={{ opacity: .6 }}>{c}</span>
        </button>
      ))}
    </div>
  )
}

export function mountDevBlue() {
  if (document.getElementById('dev-blue')) return
  const el = document.createElement('div'); el.id = 'dev-blue'; document.body.appendChild(el)
  createRoot(el).render(<DevBlue />)
}
