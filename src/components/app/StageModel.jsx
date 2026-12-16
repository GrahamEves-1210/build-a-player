// Home's stage on the website (owner 12-16: "instead of gray ghosts the full player model with randomized player
// combos for the fill ins"): the position's own model, built the way a finished build is: every trait from a different
// real player, each part in that player's team colours. A new mix each time the position is shown.
// Its own file, loaded once Home is up (the rosters come from lib/career.js); until then, and for a position with no
// roster, the ghost figure stands (fallback).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Silhouette from '../Silhouette'
import { SPORT, ensureSport, sportReady } from '../../lib/career'

const SIDE = { qb: 2.1, rb: 1.9, wr: 2.1, te: 2.1, ol: 1.8, dl: 2, lb: 1.7, db: 2.2, k: 1.15, guard: 1.08, big: 1.08 }   // (how far past the box the picture may run, by position: its edges are empty)
const TOP = 28   // the mix draws from the position's best players by OVR

// a finished build of mixed players: { build, types, attr }
function mixed(sport, pos) {
  const S = SPORT[sport]
  if (!S?.pool?.[pos] || !S.types?.[pos]) return null
  const list = S.pool[pos].filter(p => p?.attrs).map(p => ({ p, ovr: Math.round(S.realOvr?.(pos, p) ?? p.ovr ?? 0) }))
  list.sort((a, b) => b.ovr - a.ovr || (a.p.name < b.p.name ? -1 : 1))
  const top = list.slice(0, TOP).map(x => x.p)
  if (!top.length) return null
  // one player a trait, no team twice while there are teams left
  const bag = [...top].sort(() => Math.random() - 0.5), teams = new Set()
  const draw = () => { const i = bag.findIndex(p => !teams.has(p.team)); const p = bag.splice(i < 0 ? 0 : i, 1)[0] ?? top[Math.floor(Math.random() * top.length)]; teams.add(p.team); return p }
  const types = S.types[pos]
  const chip = (t, p) => {
    const T = S.teamOf?.(p.team) ?? null
    return {
      type: t, val: p.attrs[t] ?? 5, qb: p.short ?? p.name, qbFull: p.name,
      teamColor: p.color ?? T?.color ?? '#2b3a52', teamColor2: p.color2 ?? T?.color2 ?? '#ffffff', skinColor: p.skin, number: p.number, team: p.team, captain: p.captain ?? false,
      photo: S.photo?.(p.name) ?? null, height: p.height ?? null, weight: p.weight ?? null, attrs: p.attrs, subpos: p.subpos ?? null,
      ...(p.role ? { role: p.role } : {}),
    }
  }
  return { types, attr: S.attr?.[pos], build: Object.fromEntries(types.map(t => [t, chip(t, draw())])) }
}

// empty: the build screen's own figure before a trait is filled, the dark base silhouette (owner 12-16)
export default function StageModel({ sport, pos, leaving = false, empty = false, fallback = null }) {
  const [, bump] = useState(0)
  const ready = sportReady(sport)
  useEffect(() => { if (!ready) ensureSport(sport).then(() => bump(n => n + 1), () => {}) }, [sport, ready])
  const f = useMemo(() => { const m = ready ? mixed(sport, pos) : null; return m && empty ? { ...m, build: {} } : m }, [sport, pos, ready, empty])
  // the model is drawn to its width (each position's figure has its own shape): the widest that stands in the box,
  // feet on the floor (as the app's hero does it, AppHeroFeatured)
  const box = useRef(null), fig = useRef(null)
  useLayoutEffect(() => {
    const b = box.current, i = fig.current
    if (!b || !i || sport === 'soccer') return undefined   // (the striker sizes himself to the whole box)
    const fit = () => {
      const art = i.querySelector('.sil-wrap > div')
      if (!art) return
      i.style.scale = ''; i.style.width = '100%'; i.style.height = '100%'
      const aw = art.offsetWidth, ah = art.offsetHeight
      if (!aw || !ah) return
      i.style.width = `${aw}px`; i.style.height = `${ah}px`
      i.style.scale = String(Math.min(b.clientHeight / ah, (b.clientWidth * (SIDE[pos] ?? 1)) / aw))
    }
    const ro = new ResizeObserver(fit)
    ro.observe(b)
    fit()
    return () => ro.disconnect()
  }, [f, sport, pos])
  if (!f) return fallback
  return (
    <div className={`ag-stage-model ag-stage-model--${pos}${empty ? ' ag-stage-model--base' : ''}${leaving ? ' is-leaving' : ''}`} ref={box} aria-hidden="true">
      <div className={`ag-stage-model-in${sport === 'soccer' ? ' ag-stage-model-in--fill' : ''}`} ref={fig}>
        <Silhouette build={f.build} types={f.types} attrMap={f.attr} modelOnly
          isBucket={sport === 'bucket'} isSoccer={sport === 'soccer'}
          isRB={pos === 'rb'} isWR={pos === 'wr'} isTE={pos === 'te'} isDB={pos === 'db'} isDL={pos === 'dl'} isLB={pos === 'lb'} isOL={pos === 'ol'} isK={pos === 'k'} />
      </div>
    </div>
  )
}

// The ghost, remade (owner 12-16): the new figure's outline as a flat grey ghost (scripts/fig3d/ghosts.mjs ->
// public/ghost). One picture: nothing to build, so it follows the tap at once.
const GHOST = { guard: 'bkt', big: 'bkt', st: 'st' }
export function StageGhost({ pos }) {
  const name = GHOST[pos] ?? pos
  return (
    <div className={`ag-stage-model ag-stage-model--ghost ag-stage-model--${pos}`} aria-hidden="true">
      <img className="ag-stage-ghost" src={`/ghost/${name}-480.webp`} srcSet={`/ghost/${name}-480.webp 1x, /ghost/${name}.webp 2x`} alt="" draggable={false} decoding="async" />
    </div>
  )
}
