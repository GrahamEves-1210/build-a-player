import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTourney, useTick, useBracket, tnBracket, tnServerNow, clock } from '../../lib/tourney'
import { TN_SPORT_NAME, roomSizes } from '../../lib/tourneyCore'
import OvhSheet from './ovh/Sheet'
import { sfx } from '../../lib/juice'
import './tourney.css'

// THE DAILY TOURNAMENT's bracket (owner 12-04): a real bracket, the rounds as columns left to right, each room a match
// box (its players, the builds' OVRs, the winner's score lit), a line from each room's winner into the room of the
// next round he was drawn into, the final, then the champion with the Rotation Cup. The hub draws every round afresh
// (tourneyCore planRound), so the lines are the draw's: the hub sends, for each decided room, the next round's room and
// seat its winner landed in (GET /tourney/bracket nx, nk), and each round is ordered by the rooms it feeds so the lines
// never cross. A round not drawn yet: its rooms as empty boxes, dashed lines from the rooms that will fill them.
// The viewer's path is lit (his boxes and the lines between them green), the players knocked out greyed, live rooms
// carry their clock. Phones and computers alike: one canvas, scrolled both ways (touch, wheel, a mouse drag), zoomed
// with the keys, a pinch or ctrl+wheel; FIT shows the whole of it. A big field opens on the rounds that matter: the
// early rounds of more than nine rooms fold into one column at the left (SHOW brings each back), and a round sent a
// page at a time (the hub's BR_PAGE, fields of hundreds) is always folded.

const fmt = n => Number(n || 0).toLocaleString('en-US')
// the canvas's measures (px at 100%)
const BW = 220, HEAD = 30, ROW = 34, VG = 16, CG = 60, PAD = 16, STUB = 168, CHW = 210, CHH = 286
const CH_IN = 70                        // the champion's name line, up from his card's foot: the final's line comes in there
const boxH = n => HEAD + n * ROW
const FOLD_AT = 9                       // a decided round of more rooms than this starts folded
const Z_MIN = 0.22, Z_MAX = 1.5
const clampZ = z => Math.max(Z_MIN, Math.min(Z_MAX, z))

export default function TourneyBracket() {
  const t = useTourney()
  const sport = (TN_SPORT_NAME[t.info?.sport] ?? '').toUpperCase()
  return (
    <OvhSheet open={!!t.bracket} onClose={() => tnBracket(false)} eyebrow={`DAILY TOURNAMENT${sport ? ` · ${sport}` : ''}`} title="Bracket" height="full" className="tn-br-sheet">
      {t.bracket && <Body />}
    </OvhSheet>
  )
}

function Body() {
  const [pages, setPages] = useState({})        // round → page asked for (a round sent a page at a time: his room's)
  const { b, err } = useBracket(true, pages)
  const [from, setFrom] = useState(null)        // the first round drawn as a tree (null: the default)
  useTick()
  // a round sent a page at a time: the page with his room in it, so his path is there
  useEffect(() => {
    if (!b?.mine) return
    for (const [r, [i]] of Object.entries(b.mine)) {
      const d = b.rooms?.[r]
      if (d && d.page === null && pages[r] == null) setPages(p => ({ ...p, [r]: Math.floor(i / (b.page || 60)) }))
    }
  }, [b]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!b) return <p className="tn-br-wait">{err ? 'The bracket could not be reached. Trying again.' : 'Loading the bracket'}</p>
  if (!b.cols?.length) return <><Top b={b} /><p className="tn-br-wait">{b.status === 'cancelled' ? 'Called off: not enough players.' : 'The rooms are drawn at the start.'}</p></>
  return (
    <div className="tn-br">
      <Top b={b} />
      <Tree b={b} from={from ?? defaultFrom(b)} setFrom={setFrom} fold={from != null && from < defaultFrom(b) ? () => setFrom(null) : null} />
    </div>
  )
}

// where the tree starts by default: the first round of nine rooms or fewer, never past the round on now
function defaultFrom(b) {
  const cols = b.cols ?? []
  const small = cols.find(c => c.rooms <= FOLD_AT)?.r ?? 1
  return Math.max(1, Math.min(small, b.round || 1))
}

// the header: the field down to who's standing, the round, the rooms decided
function Top({ b }) {
  const cur = b.cols?.find(c => c.r === b.round)
  const done = b.status === 'done'
  return (
    <div className="tn-br-top">
      <span className="tn-left"><s>{fmt(b.entrants)}</s><svg className="tn-arrow" viewBox="0 0 22 14" aria-hidden="true"><path d="M1 7h17M13 2l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" /></svg><b>{fmt(b.remaining)}</b><u>{done && b.champion ? 'CHAMPION' : 'LEFT'}</u></span>
      <span className="tn-br-now">
        <b className={done ? 'is-done' : 'is-live'}>{done ? 'FINAL' : b.status === 'running' ? 'LIVE' : b.status === 'cancelled' ? 'CALLED OFF' : 'NOT STARTED'}</b>
        <small>{done ? (b.champion ? `${b.champion} WON IT` : 'NO CHAMPION') : cur ? `ROUND ${b.round} OF ${b.rounds} · ${fmt(cur.done)}/${fmt(cur.rooms)} ROOMS IN` : ''}</small>
      </span>
    </div>
  )
}

// ── the layout: every box and line on the canvas, worked out from the hub's rooms ──
function layout(b, fromWanted) {
  const cols = [...(b.cols ?? [])].sort((x, y) => x.r - y.r)
  const whole = r => { const d = b.rooms?.[r]; return !!d && d.page !== null && d.pages <= 1 }
  const lastR = cols[cols.length - 1].r
  // the tree starts at the round asked for, past any round only sent a page at a time
  let start = Math.max(1, Math.min(fromWanted, lastR))
  for (const c of cols) if (c.drawn && !whole(c.r) && c.r >= start) start = c.r + 1
  start = Math.min(start, lastR)
  const folded = cols.filter(c => c.r < start)
  const tree = cols.filter(c => c.r >= start)
  const drawn = tree.filter(c => c.drawn)
  const lastD = drawn.length ? drawn[drawn.length - 1].r : null
  const mine = b.mine ?? {}
  const finalR = lastR
  // each round in the order of the rooms it feeds (the last drawn round as the hub numbers it): no line crosses another
  const order = {}
  if (lastD != null) {
    order[lastD] = [...b.rooms[lastD].list].sort((x, y) => x.i - y.i)
    for (let r = lastD - 1; r >= start; r--) {
      const pos = new Map(order[r + 1].map((x, k) => [x.i, k]))
      const list = b.rooms[r].list
      const feeds = x => x.nx != null && pos.has(x.nx)
      order[r] = [
        ...list.filter(feeds).sort((x, y) => pos.get(x.nx) - pos.get(y.nx) || x.nk - y.nk),
        ...list.filter(x => !feeds(x)).sort((x, y) => x.i - y.i),   // (rooms nobody came through: under the rest)
      ]
    }
  }
  const nodes = [], lines = [], heads = []
  const byR = {}
  const x0 = PAD + (folded.length ? STUB + CG : 0)
  let bottom = PAD
  tree.forEach((c, ci) => {
    const x = x0 + ci * (BW + CG)
    const final = c.r === finalR && c.rooms === 1
    heads.push({ r: c.r, x, c, final })
    const col = []
    let yPrev = PAD - VG
    const place = (h, cy) => { const y = Math.max(cy == null ? yPrev + VG : cy - h / 2, yPrev + VG); yPrev = y + h; return y }
    if (c.drawn) {
      for (const room of order[c.r]) {
        const h = boxH(room.p.length)
        const feeders = (byR[c.r - 1] ?? []).filter(f => f.room && f.room.nx === room.i)
        const y = place(h, feeders.length ? feeders.reduce((s, f) => s + f.y + f.h / 2, 0) / feeders.length : null)
        const my = mine[c.r] && mine[c.r][0] === room.i ? mine[c.r][1] : -1
        col.push({ key: `${c.r}:${room.i}`, r: c.r, room, x, y, h, my, final })
      }
    } else {
      // a round still to come: its rooms as empty boxes, each over the rooms that will fill it (in order: the draw is
      // made when the round before ends, so these are its shape, not its seats)
      const prev = (byR[c.r - 1] ?? []).filter(f => !f.room || f.room.s !== 'done' || f.room.p.some(p => p.w))
      let k = 0
      roomSizes(c.players).forEach((n, j) => {
        const feeders = prev.slice(k, k + n); k += n
        const h = boxH(n)
        const y = place(h, feeders.length ? feeders.reduce((s, f) => s + f.y + f.h / 2, 0) / feeders.length : null)
        const node = { key: `${c.r}:t${j}`, r: c.r, room: null, tbd: n, x, y, h, my: -1, final }
        feeders.forEach((f, s) => lines.push({ f, t: node, ts: s, dash: true }))
        col.push(node)
      })
    }
    byR[c.r] = col
    nodes.push(...col)
    bottom = Math.max(bottom, yPrev)
  })
  // the drawn rounds' lines: a winner's row to his row in the next room
  for (const n of nodes) {
    const room = n.room
    if (!room || room.nx == null) continue
    const t = (byR[n.r + 1] ?? []).find(x => x.room?.i === room.nx)
    if (t) lines.push({ f: n, t, ts: room.nk ?? 0, lit: n.my >= 0 && room.p[n.my]?.w })
  }
  // the champion, at the end of the line (the final's winner into him)
  const last = byR[finalR] ?? []
  const fin = last.length === 1 ? last[0] : null
  const champX = x0 + tree.length * (BW + CG)
  const champ = { x: champX, y: Math.max(PAD, fin ? fin.y + fin.h / 2 - (CHH - CH_IN) : PAD), w: CHW, h: CHH, mine: b.status === 'done' && fin?.my >= 0 && fin.room?.p[fin.my]?.w }
  if (fin) lines.push({ f: fin, champ, lit: champ.mine, dash: !fin.room })
  bottom = Math.max(bottom, champ.y + CHH)
  return { nodes, lines, heads, champ, folded, start, W: champX + CHW + PAD, H: bottom + PAD + 8, x0 }
}

// a line's path: out of the winner's row (the box's middle while it's undecided), along, down to the row he takes
function pathOf(l) {
  const f = l.f, w = f.room ? f.room.p.findIndex(p => p.w) : -1
  const x1 = f.x + BW, y1 = w >= 0 ? f.y + HEAD + w * ROW + ROW / 2 : f.y + f.h / 2
  const x2 = l.champ ? l.champ.x : l.t.x
  const y2 = l.champ ? l.champ.y + CHH - CH_IN : l.t.y + HEAD + l.ts * ROW + ROW / 2
  const xm = x1 + CG / 2
  return `M${x1} ${y1}H${xm}V${y2}H${x2}`
}

function Tree({ b, from, setFrom, fold }) {
  const L = useMemo(() => layout(b, from), [b, from])
  const view = useRef(null)
  const [z, setZ] = useState(1)
  const [sc, setSc] = useState({ x: 0, w: 0, h: 0 })   // the canvas's scroll and size (the round heads follow it)
  const anchor = useRef(null)                           // the point kept still while zooming (canvas px)
  const zRef = useRef(z); zRef.current = z

  // zoom about a point of the view (the middle, a pinch's centre, the pointer)
  const zoomTo = (nz, px, py) => {
    const el = view.current; if (!el) return
    nz = clampZ(nz)
    const vx = px ?? el.clientWidth / 2, vy = py ?? el.clientHeight / 2
    anchor.current = { cx: (el.scrollLeft + vx) / zRef.current, cy: (el.scrollTop + vy) / zRef.current, vx, vy }
    setZ(nz)
  }
  useLayoutEffect(() => {
    const el = view.current, a = anchor.current
    if (!el || !a) return
    anchor.current = null
    el.scrollLeft = a.cx * z - a.vx; el.scrollTop = a.cy * z - a.vy
  }, [z])
  const fitZ = () => { const el = view.current; return el ? clampZ(Math.min(1, el.clientWidth / L.W, el.clientHeight / L.H)) : 1 }

  // opens on his room (else the round on now; the champion once it's over), the column a little in from the left
  const shown = useRef(false)
  const focus = (n, smooth) => {
    const el = view.current; if (!el || !n) return
    const zz = zRef.current
    const left = Math.max(0, (n.x - (el.clientWidth / zz > BW * 2.2 ? CG + BW * 0.45 : 12)) * zz)
    const top = Math.max(0, (n.y + n.h / 2) * zz - el.clientHeight / 2)
    el.scrollTo({ left, top, behavior: smooth ? 'smooth' : 'auto' })
  }
  const myNode = () => { const m = L.nodes.filter(n => n.my >= 0); return m[m.length - 1] ?? null }
  // (over: the final, its line into the champion beside it)
  const startNode = () => (b.status === 'done' ? L.nodes[L.nodes.length - 1] : myNode() ?? L.nodes.find(n => n.r === b.round && n.room?.s === 'live') ?? L.nodes.find(n => n.r === b.round) ?? L.nodes[0])
  useLayoutEffect(() => {
    if (shown.current || !view.current || !L.nodes.length) return
    shown.current = true
    focus(startNode(), false)
    onScroll()
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => { const el = view.current; if (el) setSc({ x: el.scrollLeft, w: el.clientWidth, h: el.clientHeight }) }
  useEffect(() => {
    const el = view.current; if (!el) return undefined
    const ro = new ResizeObserver(onScroll); ro.observe(el)
    // a pinch (two fingers) and ctrl+wheel (a trackpad's pinch) zoom; one finger, the wheel and a mouse drag pan
    let pinch = null, drag = null
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const ts = e => { if (e.touches.length === 2) { const r = el.getBoundingClientRect(); pinch = { d: dist(e.touches), z: zRef.current, x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top } } }
    const tm = e => { if (pinch && e.touches.length === 2) { e.preventDefault(); zoomTo(pinch.z * dist(e.touches) / pinch.d, pinch.x, pinch.y) } }
    const te = e => { if (e.touches.length < 2) pinch = null }
    const wh = e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = el.getBoundingClientRect(); zoomTo(zRef.current * Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.008),e.clientX - r.left, e.clientY - r.top) }
    const md = e => { if (e.button !== 0 || e.pointerType !== 'mouse' || e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false } }
    const mm = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 4) return; drag.moved = true; el.classList.add('is-drag'); el.scrollLeft = drag.l - dx; el.scrollTop = drag.t - dy }
    const mu = () => { drag = null; el.classList.remove('is-drag') }
    el.addEventListener('touchstart', ts, { passive: true }); el.addEventListener('touchmove', tm, { passive: false }); el.addEventListener('touchend', te)
    el.addEventListener('wheel', wh, { passive: false }); el.addEventListener('pointerdown', md); window.addEventListener('pointermove', mm); window.addEventListener('pointerup', mu)
    return () => {
      ro.disconnect()
      el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te)
      el.removeEventListener('wheel', wh); el.removeEventListener('pointerdown', md); window.removeEventListener('pointermove', mm); window.removeEventListener('pointerup', mu)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const mineN = myNode()
  const pct = Math.round(z * 100)
  const tap = fn => () => { sfx('tap'); fn() }
  return (
    <>
      {/* the round heads, over the canvas, kept in line with its scroll */}
      <div className="tn-br-heads" aria-hidden="true">
        {L.folded.length > 0 && <Head x={PAD} w={STUB} z={z} sx={sc.x} b={null} label="EARLIER" short={`R${L.folded[0].r}${L.folded.length > 1 ? `-${L.folded[L.folded.length - 1].r}` : ''}`} sub={`${L.folded.length} ROUND${L.folded.length === 1 ? '' : 'S'}`} />}
        {L.heads.map(h => <Head key={h.r} x={h.x} w={BW} z={z} sx={sc.x} label={h.final ? 'FINAL' : `ROUND ${h.r}`} short={h.final ? 'FINAL' : `R${h.r}`} sub={headSub(b, h.c)} now={h.c.r === b.round && b.status === 'running'} />)}
        <Head x={L.champ.x} w={CHW} z={z} sx={sc.x} label="CHAMPION" short="CHAMP" gold={b.status === 'done' && !!b.champion} />
      </div>
      <div className="tn-br-view" ref={view} onScroll={onScroll} tabIndex={0} aria-label="The bracket">
        <div className="tn-br-size" style={{ width: L.W * z, height: L.H * z }}>
          <div className="tn-br-canvas" style={{ width: L.W, height: L.H, transform: `scale(${z})` }}>
            <svg className="tn-br-lines" width={L.W} height={L.H} aria-hidden="true">
              {L.lines.filter(l => !l.lit).map((l, k) => <path key={k} d={pathOf(l)} className={l.dash ? 'is-tbd' : ''} />)}
              {L.lines.filter(l => l.lit).map((l, k) => <path key={`m${k}`} d={pathOf(l)} className="is-mine" />)}
            </svg>
            {L.folded.length > 0 && <Folded b={b} L={L} setFrom={setFrom} />}
            {L.nodes.map(n => <Box key={n.key} n={n} />)}
            <Champ b={b} c={L.champ} />
          </div>
        </div>
      </div>
      {/* under the canvas, in reach of a thumb: his room, the zoom */}
      <div className="tn-br-bar">
        <span className="tn-br-keys">
          {mineN && <button type="button" className="tn-br-k is-mine" onClick={tap(() => focus(myNode(), true))}>YOUR ROOM</button>}
          {fold && <button type="button" className="tn-br-k" onClick={tap(fold)} aria-label="Fold the early rounds">FOLD</button>}
        </span>
        <span className="tn-br-zoom" role="group" aria-label="Zoom">
          <button type="button" className="tn-br-k" onClick={tap(() => zoomTo(z / 1.25))} disabled={z <= Z_MIN} aria-label="Zoom out">−</button>
          <button type="button" className="tn-br-k is-pct" onClick={tap(() => zoomTo(1))} aria-label="Zoom to 100%">{pct}%</button>
          <button type="button" className="tn-br-k" onClick={tap(() => zoomTo(z * 1.25))} disabled={z >= Z_MAX} aria-label="Zoom in">+</button>
          <button type="button" className="tn-br-k" onClick={tap(() => { zoomTo(fitZ(), 0, 0); requestAnimationFrame(() => view.current?.scrollTo({ left: 0, top: 0 })) })}>FIT</button>
        </span>
      </div>
    </>
  )
}

const headSub = (b, c) => (!c.drawn ? 'TO BE DRAWN' : c.done === c.rooms ? `${fmt(c.rooms)} ROOM${c.rooms === 1 ? '' : 'S'} · DECIDED` : `${fmt(c.done)}/${fmt(c.rooms)} ROOMS IN`)
function Head({ x, w, z, sx, label, short, sub, now, gold }) {
  const ww = w * z
  return (
    <span className={`tn-br-head${now ? ' is-now' : ''}${gold ? ' is-gold' : ''}`} style={{ left: x * z - sx, width: Math.max(ww, 40) }}>
      <b>{ww < 110 && short ? short : label}</b>
      {sub && ww >= 168 && <small>{sub}</small>}
    </span>
  )
}

// a room: its number and how it stands on top, a row a player with his build's OVR at the right, the winner's lit
function Box({ n }) {
  const { room, final } = n
  if (!room) {
    return (
      <div className="tn-bx is-tbd" style={{ left: n.x, top: n.y, width: BW, height: n.h }}>
        <div className="tn-bx-h"><b>{final ? 'THE FINAL' : 'ROOM'}</b><em>TBD</em></div>
        {Array.from({ length: n.tbd }, (_, k) => <div key={k} className="tn-bx-p is-tbd"><span className="tn-bx-n">TBD</span><span className="tn-bx-s" /></div>)}
      </div>
    )
  }
  const live = room.s === 'live', done = room.s === 'done'
  const noWin = done && !room.p.some(p => p.w)
  const status = done ? (noWin ? 'NO WINNER' : 'OVR') : live ? `LIVE ${room.at ? clock(tnServerNow() - room.at) : ''}` : 'SEATING'
  return (
    <div className={`tn-bx is-${room.s}${n.my >= 0 ? ' is-mine' : ''}`} style={{ left: n.x, top: n.y, width: BW, height: n.h }}>
      <div className="tn-bx-h"><b>{final ? 'THE FINAL' : `ROOM ${room.i + 1}`}</b><em>{status}</em></div>
      {room.p.map((p, k) => (
        <div key={k} className={`tn-bx-p${p.w ? ' is-w' : ''}${p.out ? ' is-out' : ''}${k === n.my ? ' is-me' : ''}`}>
          <span className="tn-bx-n">{p.n}</span>
          <span className={`tn-bx-s${p.f ? ' is-f' : ''}`}>{p.f ? 'LEFT' : p.o != null ? Number(p.o).toFixed(1) : '–'}</span>
        </div>
      ))}
    </div>
  )
}

// the rounds folded away at the left: how each went, and SHOW to draw it again
function Folded({ b, L, setFrom }) {
  const whole = r => { const d = b.rooms?.[r]; return !!d && d.page !== null && d.pages <= 1 }
  return (
    <div className="tn-br-fold" style={{ left: PAD, top: PAD, width: STUB, height: L.H - PAD * 2 }}>
      {L.folded.map(c => {
        const my = b.mine?.[c.r]
        const myRoom = my && b.rooms?.[c.r]?.list?.find(x => x.i === my[0])
        const went = myRoom ? (myRoom.p[my[1]]?.w ? 'WON ROOM' : 'OUT') : null
        return (
          <div key={c.r} className="tn-br-fold-r">
            <b>ROUND {c.r}</b>
            <small>{fmt(c.players)} PLAYERS</small>
            <small>{fmt(c.rooms)} ROOMS · {c.done === c.rooms ? 'DECIDED' : `${fmt(c.done)} IN`}</small>
            {went && <em className={went === 'OUT' ? 'is-out' : ''}>{myRoom ? `ROOM ${myRoom.i + 1} · ${went}` : ''}</em>}
            {whole(c.r) && <button type="button" className="tn-br-k" onClick={() => { sfx('tap'); setFrom(c.r) }}>SHOW</button>}
          </div>
        )
      })}
    </div>
  )
}

function Champ({ b, c }) {
  const done = b.status === 'done'
  const crowned = done && !!b.champion
  return (
    <div className={`tn-br-champ${crowned ? ' is-crowned' : ''}${c.mine ? ' is-mine' : ''}`} style={{ left: c.x, top: c.y, width: CHW, height: CHH }}>
      <img src="/tourney/cup.webp" alt="The Rotation Cup" width="694" height="1583" draggable={false} />
      <small>CHAMPION</small>
      <b>{done ? b.champion ?? 'NONE' : 'TBD'}</b>
      <span>{done ? (b.champion ? `${fmt(b.entrants)} PLAYERS · ${b.round} ROUND${b.round === 1 ? '' : 'S'}` : 'NO ROOM HAD A WINNER') : `${fmt(b.remaining)} STILL STANDING`}</span>
    </div>
  )
}
