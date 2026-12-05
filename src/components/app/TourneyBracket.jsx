import { useEffect, useRef, useState } from 'react'
import { useTourney, useTick, useBracket, tnBracket, tnServerNow, clock } from '../../lib/tourney'
import { TN_SPORT_NAME, roomSizes } from '../../lib/tourneyCore'
import OvhSheet from './ovh/Sheet'
import Pager from './ovh/Pager'
import Segmented from './ovh/Segmented'
import { IconTrophy } from './icons'
import './tourney.css'

// THE DAILY TOURNAMENT's bracket (owner 12-04): every round's rooms as the hub has them (GET /tourney/bracket:
// usernames only), who's in each, how each stands (taking seats, bidding and for how long, decided, with the builds'
// OVRs), the players knocked out greyed, the viewer's own path lit, the champion at the end. The app's one sheet
// (ovh/Sheet.jsx). Phones: a round a page, swiped or picked from the tabs (ovh/Pager.jsx). A computer: the rounds side
// by side like a bracket on a wall, each column scrolling by itself, the tabs to jump along when they don't all fit.
// A big field's rounds come a page of rooms at a time (the hub's BR_PAGE), his own room's page first.

const fmt = n => Number(n || 0).toLocaleString('en-US')
const SHOW_TBD = 8   // rooms drawn as empty slots for a round still to come (the rest a count)

function useWide() {
  const q = '(min-width: 900px) and (hover: hover)'
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q); if (!m) return undefined
    const on = () => setWide(m.matches)
    m.addEventListener?.('change', on)
    return () => m.removeEventListener?.('change', on)
  }, [])
  return wide
}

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
  const wide = useWide()
  const [pages, setPages] = useState({})        // round → page asked for (a big field's rounds)
  const { b, err } = useBracket(true, pages)
  const [idx, setIdx] = useState(null)
  useTick()

  // a big round not sent whole: ask for the page with his room in it (else the first) once it's looked at
  const cols = b ? colsOf(b) : []
  const at = idx ?? startAt(b, cols)
  useEffect(() => {
    const c = cols[at]
    if (!b || !c?.r) return
    const d = b.rooms?.[c.r]
    if (d && d.page === null && pages[c.r] == null) setPages(p => ({ ...p, [c.r]: b.mine?.[c.r] ? Math.floor(b.mine[c.r][0] / (b.page || 60)) : 0 }))
  }, [b, at]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!b) return <p className="tn-br-wait">{err ? 'The bracket could not be reached. Trying again.' : 'Loading the bracket'}</p>
  if (!cols.length) return <p className="tn-br-wait">{b.status === 'cancelled' ? 'Called off: not enough players.' : 'The rooms are drawn at the start.'}</p>

  const label = (c, short) => (c.champ ? (short ? 'CHAMP' : 'CHAMPION') : c.final ? 'FINAL' : short ? `R${c.r}` : `ROUND ${c.r}`)
  const short = cols.length > 4
  const nodes = cols.map(c => (c.champ ? <Champ key="champ" b={b} /> : <Round key={c.r} b={b} c={c} pages={pages} setPages={setPages} />))

  return (
    <div className={`tn-br${wide ? ' is-wide' : ''}`}>
      <Top b={b} />
      {wide ? (
        <Wall cols={cols} nodes={nodes} at={at} setAt={setIdx} label={c => label(c, short && cols.length > 6)} />
      ) : (
        <Pager className="tn-br-pager" id="tn-br" header="line" index={at} onIndex={setIdx} lazy={false}
          pages={cols.map((c, i) => ({ key: c.champ ? 'champ' : `r${c.r}`, label: label(c, short), node: nodes[i] }))} />
      )}
    </div>
  )
}

// the rounds as columns: each drawn round, the rounds still to come, the champion
function colsOf(b) {
  const out = (b.cols ?? []).map((c, k, all) => ({ ...c, final: k === all.length - 1 && c.rooms === 1 }))
  if (out.length) out.push({ champ: true })
  return out
}
// where it opens: the round on now, or the champion once it's over
function startAt(b, cols) {
  if (!b) return 0
  if (b.status === 'done') return cols.length - 1
  const k = cols.findIndex(c => c.r === b.round)
  return Math.max(0, k)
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

// a computer: the columns side by side; the tabs jump along when they don't all fit
function Wall({ cols, nodes, at, setAt, label }) {
  const track = useRef(null)
  const first = useRef(true)
  useEffect(() => {
    const el = track.current, col = el?.children[at]
    if (!el || !col) return
    el.scrollTo({ left: col.offsetLeft - el.offsetLeft - 2, behavior: first.current ? 'auto' : 'smooth' })
    first.current = false
  }, [at])
  return (
    <>
      {/* (the tabs only when the rounds don't all fit across: otherwise the columns' own heads say it) */}
      {cols.length > 4 && <Segmented id="tn-br-wall" variant="line" size="sm" className="tn-br-tabs" value={String(at)} onChange={k => setAt(+k)}
        options={cols.map((c, i) => ({ key: String(i), label: label(c) }))} />}
      <div className="tn-br-wall" ref={track}>
        {nodes.map((n, i) => <div key={i} className={`tn-br-col ovh-scroll${i === at ? ' is-on' : ''}`}>{n}</div>)}
      </div>
    </>
  )
}

function Round({ b, c, pages, setPages }) {
  const d = b.rooms?.[c.r]
  const mine = b.mine?.[c.r]
  // his room in view in its round's column, once, when the rooms come in (the column's own scroller only)
  const box = useRef(null), shown = useRef(false)
  const myRoom = mine && d?.list?.some(x => x.i === mine[0]) ? mine[0] : null
  useEffect(() => {
    if (shown.current || myRoom == null) return
    const el = box.current?.querySelector('.tn-br-room.is-mine'), sc = box.current?.closest('.ovh-scroll')
    if (!el || !sc) return
    shown.current = true
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop
    if (top + el.offsetHeight > sc.clientHeight) sc.scrollTop = Math.max(0, top - 80)
  }, [myRoom])
  const state = !c.drawn ? 'TO COME' : c.done === c.rooms ? 'DECIDED' : c.r === b.round ? 'ON NOW' : ''
  return (
    <section ref={box} className={`tn-br-round${c.r === b.round && b.status === 'running' ? ' is-now' : ''}${!c.drawn ? ' is-tbd' : ''}`} aria-label={`Round ${c.r}`}>
      <header className="tn-br-rhead">
        <b>{c.final ? 'FINAL' : `ROUND ${c.r}`}</b>
        <small>{fmt(c.players)} PLAYERS · {fmt(c.rooms)} ROOM{c.rooms === 1 ? '' : 'S'}</small>
        {state && <em className={state === 'ON NOW' ? 'is-live' : ''}>{state === 'DECIDED' || !c.drawn ? state : `${fmt(c.done)}/${fmt(c.rooms)} IN`}</em>}
      </header>
      {!c.drawn ? <Tbd c={c} />
        : !d || d.page === null ? <p className="tn-br-wait">Loading rooms</p>
        : (
          <>
            {d.pages > 1 && <Pages r={c.r} d={d} per={b.page} total={c.rooms} mine={mine} setPages={setPages} />}
            <ol className="tn-br-rooms">
              {d.list.map(room => <Room key={room.i} room={room} mineSeat={mine && mine[0] === room.i ? mine[1] : -1} final={c.final} />)}
            </ol>
            {d.pages > 1 && <Pages r={c.r} d={d} per={b.page} total={c.rooms} mine={mine} setPages={setPages} />}
          </>
        )}
    </section>
  )
}

// a big round, a page of rooms at a time
function Pages({ r, d, per, total, mine, setPages }) {
  const go = p => setPages(x => ({ ...x, [r]: Math.max(0, Math.min(d.pages - 1, p)) }))
  const myPage = mine ? Math.floor(mine[0] / per) : null
  return (
    <div className="tn-br-pages">
      <button type="button" onClick={() => go(d.page - 1)} disabled={d.page <= 0}>PREV</button>
      <span>ROOMS {fmt(d.page * per + 1)}–{fmt(Math.min(total, (d.page + 1) * per))} OF {fmt(total)}</span>
      {myPage != null && myPage !== d.page ? <button type="button" className="is-mine" onClick={() => go(myPage)}>YOURS</button>
        : <button type="button" onClick={() => go(d.page + 1)} disabled={d.page >= d.pages - 1}>NEXT</button>}
    </div>
  )
}

function Room({ room, mineSeat, final }) {
  const live = room.s === 'live', done = room.s === 'done'
  const status = done ? (room.p.some(p => p.w) ? 'DECIDED' : 'NO WINNER') : live ? `BIDDING ${room.at ? clock(tnServerNow() - room.at) : ''}` : 'TAKING SEATS'
  return (
    <li className={`tn-br-room is-${room.s}${mineSeat >= 0 ? ' is-mine' : ''}`}>
      <div className="tn-br-room-head">
        <b>{final ? 'THE FINAL' : `ROOM ${room.i + 1}`}</b>
        <em>{status}</em>
      </div>
      <ul>
        {room.p.map((p, k) => (
          <li key={k} className={`tn-br-p${p.w ? ' is-w' : ''}${p.out ? ' is-out' : ''}${k === mineSeat ? ' is-me' : ''}`}>
            <span className="tn-br-name">{p.n}</span>
            {done && p.o != null && <span className="tn-br-ovr"><small>OVR</small>{Number(p.o).toFixed(1)}</span>}
            {done && p.f && <span className="tn-br-tag is-f">FORFEIT</span>}
            {p.w && <span className="tn-br-tag is-w">{final ? 'CHAMPION' : 'THROUGH'}</span>}
          </li>
        ))}
      </ul>
    </li>
  )
}

// a round still to come: its rooms as empty slots (they're drawn when the round before ends)
function Tbd({ c }) {
  const sizes = roomSizes(c.players)
  return (
    <>
      <ol className="tn-br-rooms">
        {sizes.slice(0, SHOW_TBD).map((n, i) => (
          <li key={i} className="tn-br-room is-tbd">
            <div className="tn-br-room-head"><b>{c.final ? 'THE FINAL' : `ROOM ${i + 1}`}</b><em>DRAWN AFTER ROUND {c.r - 1}</em></div>
            <ul>{Array.from({ length: n }, (_, k) => <li key={k} className="tn-br-p is-tbd"><span className="tn-br-name">TBD</span></li>)}</ul>
          </li>
        ))}
      </ol>
      {sizes.length > SHOW_TBD && <p className="tn-br-more">+ {fmt(sizes.length - SHOW_TBD)} MORE ROOMS</p>}
    </>
  )
}

function Champ({ b }) {
  const done = b.status === 'done'
  return (
    <section className={`tn-br-champ${done && b.champion ? ' is-crowned' : ''}`} aria-label="Champion">
      <IconTrophy size={34} />
      <small>CHAMPION</small>
      <b>{done ? b.champion ?? 'NONE' : 'TBD'}</b>
      <span>{done ? (b.champion ? `Won a field of ${fmt(b.entrants)} in ${b.round} round${b.round === 1 ? '' : 's'}` : 'No room had a winner') : `${fmt(b.remaining)} still standing`}</span>
    </section>
  )
}
