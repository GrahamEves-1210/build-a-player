// The app Home hero's first card (owner 12-15, app only): a real player at the position picked, drawn as the game's own
// model in his team's colours (Silhouette modelOnly, as Home's Career card draws a career), with his name, team and OVR
// on the caption plate. He is one of the position's best on today's rosters, a different one each day.
// Its own file, loaded once Home is up: the rosters and the OVR come from lib/career.js (the app loads it at start for
// the saved career), and soccer's from its own career module.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Silhouette from '../Silhouette'
import { SPORT, ensureSport, sportReady } from '../../lib/career'

const TOP = 8   // the day's player comes from the position's top eight by OVR
const dayNo = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) }

// the position's player of the day: { p, ovr, photo, build, types, attr }
function featured(sport, pos) {
  const S = SPORT[sport]
  if (!S?.pool?.[pos] || !S.types?.[pos]) return null
  const list = S.pool[pos].filter(p => p?.attrs).map(p => ({ p, ovr: Math.round(S.realOvr?.(pos, p) ?? p.ovr ?? 0) }))
  list.sort((a, b) => b.ovr - a.ovr || (a.p.name < b.p.name ? -1 : 1))
  const top = list.slice(0, TOP)
  if (!top.length) return null
  const { p, ovr } = top[(dayNo() * 7 + pos.length) % top.length]
  const types = S.types[pos]
  const T = S.teamOf?.(p.team) ?? null   // (basketball's and soccer's rosters carry the team, its colours are the team's)
  const color = p.color ?? T?.color ?? '#2b3a52', color2 = p.color2 ?? T?.color2 ?? '#ffffff'
  const photo = S.photo?.(p.name) ?? null
  const chip = t => ({
    type: t, val: p.attrs[t] ?? 5, qb: p.short ?? p.name, qbFull: p.name,
    teamColor: color, teamColor2: color2, skinColor: p.skin, number: p.number, team: p.team, captain: p.captain ?? false,
    photo, height: p.height ?? null, weight: p.weight ?? null, attrs: p.attrs, subpos: p.subpos ?? null,
    ...(p.role ? { role: p.role } : {}),
  })
  return { p, ovr, types, attr: S.attr?.[pos], build: Object.fromEntries(types.map(t => [t, chip(t)])), team: p.teamName ?? T?.name ?? p.team, color }
}

export default function AppHeroFeatured({ sport, pos, online = 0, fallback = null }) {
  const [, bump] = useState(0)
  const ready = sportReady(sport)
  useEffect(() => { if (!ready) ensureSport(sport).then(() => bump(n => n + 1), () => {}) }, [sport, ready])
  const f = useMemo(() => (ready ? featured(sport, pos) : null), [sport, pos, ready])
  // the model is drawn to its width (each position's figure has its own shape): the widest that stands in the room
  // between the banner and the caption, feet on the floor
  const box = useRef(null), fig = useRef(null)
  useLayoutEffect(() => {
    const b = box.current, i = fig.current
    if (!b || !i) return undefined
    const fit = () => {
      // (the figure's own picture sets its shape: its height for its width)
      const img = i.querySelector('.sil-img, img')
      const r = img && img.offsetWidth ? img.offsetHeight / img.offsetWidth : 0
      if (!r) return
      const w = Math.floor(Math.min(b.clientWidth, b.clientHeight / r))
      i.style.width = `${w}px`; i.style.height = `${Math.round(w * r)}px`
    }
    const ro = new ResizeObserver(fit)
    ro.observe(b)
    const img = i.querySelector('.sil-img, img'); if (img) { ro.observe(img); img.addEventListener('load', fit) }
    fit()
    return () => ro.disconnect()
  }, [f])
  if (!f) return fallback
  const { p, ovr, build, types, attr, team, color } = f
  return (
    <>
      <span className="apx-art apx-art--build apx-art--player">
        <span className="ag-stage-photo" />
        <span className="apx-model" ref={box} key={`${sport}-${pos}-${p.name}`}>
          <span className="apx-model-in" ref={fig}>
          <Silhouette build={build} types={types} attrMap={attr} modelOnly
            isBucket={sport === 'bucket'} isSoccer={sport === 'soccer'}
            isRB={pos === 'rb'} isWR={pos === 'wr'} isTE={pos === 'te'} isDB={pos === 'db'} isDL={pos === 'dl'} isLB={pos === 'lb'} isOL={pos === 'ol'} isK={pos === 'k'} />
          </span>
        </span>
        <span className="ag-platform"><span className="ag-platform-ring" /></span>
      </span>
      <span className="apx-cap apx-cap--player">
        <span className="apx-ovr" style={{ '--team': color }}><b>{ovr}</b><small>OVR</small></span>
        <span className="apx-cap-txt">
          <b>{p.name}</b>
          <small>{team}</small>
        </span>
        {online > 0 && <span className="apx-online"><b>{online.toLocaleString('en-US')}</b><small>ONLINE</small></span>}
      </span>
    </>
  )
}
