// A trait slot on the build figure, as a TV lower-third (owner 12-15, picked from three trials): the trait on a tab
// in the sport's colour; under it a dark plate with the team's colour as a solid block (the jersey and logo), the
// player's first name small over his surname in italic Anton, and the grade on a tile in its colour. Empty, the plate
// reads OPEN; a chip dragged over it lights it in the sport's colour. Its line ends in a diamond marker on the body.
// Styles: slot-card.css (under .sl-lt on the figure's .sil-wrap). The card keeps the old card's box (.cz-card: its
// width, place and scale come from index.css / app-game.css); a narrow card (the phone layouts) is the same card scaled down.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import QBAvatar from './QBAvatar'
import { spectrumColor } from '../lib/gradeColors'
import { valToGrade } from '../utils/simulation'
import { chipHint } from '../lib/teamHint'
import './slot-card.css'

// the spin's grades switch (SpinScreen.jsx gradesHiddenNow / setGradesHidden: 'bap-hide-grades' + 'bap:grades')
function useGradesHidden() {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('bap-hide-grades') === 'true' } catch { return false } })
  useEffect(() => { const on = e => setHidden(!!e.detail); window.addEventListener('bap:grades', on); return () => window.removeEventListener('bap:grades', on) }, [])
  return hidden
}

// Text sized to its box: from the size the CSS gives it (--max) down to --min; past that it wraps (a label) or
// takes a second line (a surname). The size goes in --fit.
function useFit(dep) {
  const boxRef = useRef(null), textRef = useRef(null)
  useLayoutEffect(() => {
    const box = boxRef.current, tx = textRef.current
    if (!box || !tx) return
    const fit = () => {
      const w = box.clientWidth
      if (w <= 0) return
      const cs = getComputedStyle(box)
      const max = parseFloat(cs.getPropertyValue('--max')) || 30, min = parseFloat(cs.getPropertyValue('--min')) || 12
      let fs = max
      delete box.dataset.over   // (measured on one line: an over-long surname wraps once it is marked, and would then measure as fitting)
      box.style.setProperty('--fit', `${fs}px`)
      for (let i = 0; i < 40 && tx.scrollWidth > w + 0.5 && fs > min; i++) { fs = Math.max(min, fs * 0.95); box.style.setProperty('--fit', `${fs}px`) }
      if (tx.scrollWidth > w + 0.5) box.dataset.over = ''; else delete box.dataset.over
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [dep])
  return [boxRef, textRef]
}

function Surname({ full }) {
  const words = (full ?? '').split(' ')
  const first = words[0], last = words.slice(1).join(' ') || first
  const [boxRef, lastRef] = useFit(full)
  return (
    <span ref={boxRef} className="sla-name">
      {last !== first && <span className="sla-first">{first}</span>}
      <span ref={lastRef} className="sla-last">{last}</span>
    </span>
  )
}

function Label({ text }) {
  const [boxRef, textRef] = useFit(text)
  return <div ref={boxRef} className="sla-label"><span ref={textRef}>{text}</span></div>
}

// dark ink on a light team colour (a white or yellow kit), white on the rest
const lightHex = hex => {
  const h = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')?.[1]
  if (!h) return false
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62
}

export default function SlotCard({ zone, cardY, cardStyle, build, activeDrag, hidden, invisible, isMobile, attrMap, logoDir, league }) {
  const meta = attrMap[zone.type] ?? { label: zone.type }
  const data = build[zone.type]
  const filled = !!data
  const target = !filled && activeDrag?.type === zone.type
  const gradesHidden = useGradesHidden()
  const v = data?.val ?? data?.value
  const hasGrade = filled && typeof v === 'number' && !gradesHidden
  const num = data && data.number != null && data.number !== '' ? data.number : null
  const cls = ['cz-card', 'sl-card', `cz-${zone.side}`, `cz-type-${zone.type}`, filled && 'cz-filled sl-filled', target && 'sl-target', hidden && 'cz-hidden', invisible && 'cz-invisible'].filter(Boolean).join(' ')
  const vars = { top: `${cardY ?? 50}%`, ...cardStyle, ...(hasGrade ? { '--sl-g': spectrumColor(v) } : null), ...(data?.teamColor ? { '--sl-team': data.teamColor } : null), ...(lightHex(data?.teamColor) ? { '--sl-team-on': '#0a0e15', '--sl-team-shade': 'transparent' } : null) }
  return (
    <div className={cls} style={vars}>
      <Label text={meta.label} />
      <div className="sla-plate">
        <div className="sla-team">
          {filled ? (
            <>
              {/* (in a plain wrapper: the app's art pass, lib/appArt.js, strips the backdrop off any clipped box about
                  the picture's size, which would take the team's colour off this block) */}
              {/* (the jersey is the chip's: the team the trait was spun from and the number he wore there, lib/teamHint.js) */}
              <span className="sla-av"><QBAvatar photo={chipHint(data.photo, data)} team={data.team} who={league ? data : null} league={league} size={isMobile ? 30 : 50} logoDir={logoDir} /></span>
              {data.team && <span className="sla-abbr">{data.team}{num != null && <i>{num}</i>}</span>}
            </>
          ) : <span className="sla-team-empty" />}
        </div>
        <div className="sla-body">
          {filled ? <Surname full={data.qbFull} /> : <span className="sla-open">{target ? 'Drop here' : 'Open'}</span>}
        </div>
        <div className={`sla-grade${hasGrade ? '' : ' sla-grade--off'}`}>{hasGrade ? valToGrade(v) : filled ? '' : '–'}</div>
      </div>
    </div>
  )
}
