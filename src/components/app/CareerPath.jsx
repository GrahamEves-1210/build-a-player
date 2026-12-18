import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { sportOf, HEADLINE_STATS, STAT_LABEL } from '../../lib/career'
import { GAME_LINE } from '../../lib/seasonDirector'
import { CHAPTERS, seasonPath, careerRoad } from '../../lib/careerPath'
import { sfx, haptic } from '../../lib/juice'
import { NowCard } from './AppSeasonPlus'
import ModeSheet from './ovh-modes/ModeSheet'
import { IconRing, IconTrophy, IconMedal, IconStar, IconFlame, IconCrown, IconLock } from './icons'
import './career-path.css'

// CAREER'S PATH (owner, 2026-12-15): the map the hub opens on. One frame draws both zoom levels on his sport's own
// surface: the season (a stop a game, lib/careerPath.js seasonPath) and the career (a stop a season, careerRoad). The
// path climbs from the bottom; his face sits on the stop he's at; the way ahead is dimmed. No loops: the token slides
// once when he moves on (none with Reduce Motion), a season's stars pop in once on the recap.

const MARK_ICON = { ring: IconRing, award: IconTrophy, first: IconMedal, honor: IconStar, record: IconFlame }
const clubColor = (S, short) => { try { return S.teamOf?.(short)?.color ?? null } catch { return null } }
const logoOf = (S, short) => { try { return short ? S.logo(short) : null } catch { return null } }

// three stars over a badge, the middle one raised (n: 0-3; null: none drawn)
export function Stars({ n, pop = false, size = 13 }) {
  if (n == null) return null
  return (
    <span className={`cp-stars${pop ? ' is-pop' : ''}`} aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i < n ? 'is-on' : ''} style={{ '--d': `${i * 170}ms` }} aria-hidden="true">
          <path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z" />
        </svg>
      ))}
    </span>
  )
}

// ── the surface: turf, hardwood, a pitch, a diamond. Flat, drawn to the map's size ──
function Surface({ sport, w, h, tint }) {
  const lines = []
  if (sport === 'bucket') {
    // planks, then the court: the sidelines, a half-court line and its circle every so often, a key at each end
    for (let x = 0; x < w; x += 18) lines.push(<line key={`p${x}`} x1={x} y1={0} x2={x} y2={h} className="cp-plank" />)
    lines.push(<line key="sl" x1={14} y1={0} x2={14} y2={h} className="cp-court" />, <line key="sr" x1={w - 14} y1={0} x2={w - 14} y2={h} className="cp-court" />)
    for (let y = 640; y < h - 200; y += 900) lines.push(<g key={`hc${y}`}><line x1={14} y1={y} x2={w - 14} y2={y} className="cp-court" /><circle cx={w / 2} cy={y} r={58} className="cp-court" /><circle cx={w / 2} cy={y} r={20} className="cp-court" /></g>)
    const kw = Math.min(150, w * 0.42)
    for (const [y0, dir] of [[h, -1], [0, 1]]) lines.push(<g key={`k${y0}`}><rect x={w / 2 - kw / 2} y={dir < 0 ? y0 - 190 : y0} width={kw} height={190} className="cp-paint" style={tint ? { fill: tint } : undefined} /><rect x={w / 2 - kw / 2} y={dir < 0 ? y0 - 190 : y0} width={kw} height={190} className="cp-court" /><circle cx={w / 2} cy={y0 + dir * 190} r={kw / 2} className="cp-court" /><path d={`M ${w / 2 - w * 0.44} ${y0} L ${w / 2 - w * 0.44} ${y0 + dir * 90} A ${w * 0.44} ${w * 0.44} 0 0 ${dir < 0 ? 1 : 0} ${w / 2 + w * 0.44} ${y0 + dir * 90} L ${w / 2 + w * 0.44} ${y0}`} className="cp-court" /></g>)
  } else if (sport === 'soccer') {
    for (let y = 0; y < h; y += 120) lines.push(<rect key={`m${y}`} x={0} y={y} width={w} height={60} className="cp-mow" />)
    lines.push(<line key="tl" x1={12} y1={0} x2={12} y2={h} className="cp-chalk" />, <line key="tr" x1={w - 12} y1={0} x2={w - 12} y2={h} className="cp-chalk" />)
    for (let y = 700; y < h - 300; y += 1100) lines.push(<g key={`hw${y}`}><line x1={12} y1={y} x2={w - 12} y2={y} className="cp-chalk" /><circle cx={w / 2} cy={y} r={64} className="cp-chalk" /><circle cx={w / 2} cy={y} r={3} className="cp-dot" /></g>)
    const bw = Math.min(250, w * 0.7), sw = Math.min(110, w * 0.32)
    for (const [y0, dir] of [[h, -1], [0, 1]]) lines.push(<g key={`b${y0}`}><rect x={w / 2 - bw / 2} y={dir < 0 ? y0 - 120 : y0} width={bw} height={120} className="cp-chalk" /><rect x={w / 2 - sw / 2} y={dir < 0 ? y0 - 44 : y0} width={sw} height={44} className="cp-chalk" /><circle cx={w / 2} cy={y0 + dir * 84} r={3} className="cp-dot" /></g>)
  } else if (sport === 'baseball') {
    for (let y = 0; y < h; y += 100) lines.push(<rect key={`m${y}`} x={0} y={y} width={w} height={50} className="cp-mow" />)
    const s = Math.min(200, w * 0.55)
    lines.push(<path key="dia" d={`M ${w / 2} ${h - 30} L ${w / 2 + s / 2} ${h - 30 - s / 2} L ${w / 2} ${h - 30 - s} L ${w / 2 - s / 2} ${h - 30 - s / 2} Z`} className="cp-dirt" />)
  } else {
    // football: the mowing between the five-yard lines, the yard lines, the hash marks and the numbers down each side
    const step = 64
    for (let y = h, i = 0; y > -step; y -= step, i++) {
      if (i % 2) lines.push(<rect key={`m${i}`} x={0} y={y - step} width={w} height={step} className="cp-mow" />)
      lines.push(<line key={`y${i}`} x1={10} y1={y} x2={w - 10} y2={y} className={i % 2 ? 'cp-yard cp-yard--5' : 'cp-yard'} />)
      for (let t = 1; t < 5; t++) { const yy = y - t * step / 5; lines.push(<line key={`h${i}-${t}`} x1={w * 0.36} y1={yy} x2={w * 0.36 + 10} y2={yy} className="cp-hash" />, <line key={`H${i}-${t}`} x1={w * 0.64 - 10} y1={yy} x2={w * 0.64} y2={yy} className="cp-hash" />) }
      if (i % 2 === 0 && i > 0) { const yd = ((i / 2) % 10) * 10; const num = yd <= 50 ? yd : 100 - yd; if (num > 0) lines.push(<text key={`n${i}`} x={26} y={y} className="cp-ydnum" transform={`rotate(90 26 ${y})`}>{num}</text>, <text key={`N${i}`} x={w - 26} y={y} className="cp-ydnum" transform={`rotate(-90 ${w - 26} ${y})`}>{num}</text>) }
    }
    lines.push(<line key="sl" x1={10} y1={0} x2={10} y2={h} className="cp-yard" />, <line key="sr" x1={w - 10} y1={0} x2={w - 10} y2={h} className="cp-yard" />)
  }
  return <g className="cp-surface-art">{lines}</g>
}

// a smooth line through the points (Catmull-Rom as cubic Béziers)
const curve = pts => {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    d += ` C ${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`
  }
  return d
}
const useWidth = () => {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const set = () => setW(Math.round(el.clientWidth))
    set()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(set); ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// The frame: the items laid out bottom to top (each its own row height), the path through them, his token on the
// current one, the box scrolled so the current one sits a little under the middle. render(item, i, at) draws a stop.
function MapFrame({ sport, items, cur, rowOf, render, face, tint, className = '', label, scrollKey, focus = null, tokenAt = null }) {
  const [boxRef, w] = useWidth()
  const scRef = useRef(null)
  const pad = { top: 70, bottom: 64 }
  const lay = useMemo(() => {
    let y = 0
    const rows = items.map(it => { const h = rowOf(it); const at = y; y += h; return { at, h } })
    const H = Math.max(y + pad.top + pad.bottom, 300)
    // (the swing leaves room at the edge for his face beside the stop he's on)
    const cx = w / 2, amp = Math.max(40, Math.min(w * 0.29, 132, w / 2 - 88))
    let wi = 0
    const pos = items.map((it, i) => {
      const yy = H - pad.bottom - rows[i].at - (i === 0 ? 0 : rows[i].h / 2) + (i === 0 ? -rows[0].h / 2 + 24 : 0)
      const centered = it.kind === 'gate' || it.kind === 'hof' || it.kind === 'retired'
      const x = centered ? cx : cx + amp * Math.sin(wi * 0.95 + 0.4)
      if (!centered) wi++
      return [Math.round(x), Math.round(yy)]
    })
    return { H, pos }
  }, [items, w]) // eslint-disable-line react-hooks/exhaustive-deps
  // the current stop into view: on open at once, after that smoothly (he just moved on)
  const first = useRef(true)
  useEffect(() => {
    const box = scRef.current
    if (!box || !w) return
    const p = lay.pos[focus != null && focus >= 0 ? focus : cur >= 0 ? cur : lay.pos.length - 1]
    if (!p) return
    // (a short box: the stop sits lower, so his face over it stays inside)
    const top = Math.max(0, p[1] - box.clientHeight * (box.clientHeight < 260 ? 0.68 : 0.58))
    const reduce = typeof matchMedia !== 'undefined' && (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('bap-reduce-motion'))
    if (first.current || reduce) { box.scrollTop = top; first.current = false } else box.scrollTo({ top, behavior: 'smooth' })
  }, [cur, w, lay.H, scrollKey, focus]) // eslint-disable-line react-hooks/exhaustive-deps
  const pts = lay.pos.filter((_, i) => items[i].kind !== 'hof')
  const k = cur >= 0 ? cur : pts.length - 1
  const tok = cur >= 0 ? lay.pos[cur] : null
  return (
    <div className={`cp-box cp-box--${sport} ${className}`} ref={boxRef}>
      <div className="cp-scroll" ref={scRef} role="region" aria-label={label} tabIndex={0}>
        {w > 0 && (
          <div className="cp-map" style={{ height: lay.H }}>
            <svg className="cp-svg" width={w} height={lay.H} viewBox={`0 0 ${w} ${lay.H}`} aria-hidden="true">
              <Surface sport={sport} w={w} h={lay.H} tint={tint} />
              <path d={curve(pts.slice(k))} className="cp-trail cp-trail--ahead" />
              <path d={curve(pts.slice(0, k + 1))} className="cp-trail" />
            </svg>
            {items.map((it, i) => (
              <div key={it.id ?? i} className={`cp-at cp-at--${it.kind}`} style={{ left: lay.pos[i][0], top: lay.pos[i][1] }}>{render(it, i, lay.pos[i], w)}</div>
            ))}
            {tok && face && (() => {
              // his face beside the stop, never over it or the stops above and below: on the outside of a game (its
              // words are on the inside), on the inside of a week off or a deadline (the pill is wide, the edge is near)
              const [off, inner] = tokenAt ? tokenAt(items[cur]) : [58, false]
              const right = (tok[0] > w / 2) !== inner
              return <div className="cp-token" style={{ left: Math.max(23, Math.min(w - 23, tok[0] + (right ? off : -off))), top: tok[1] }} aria-hidden="true">{face}</div>
            })()}
          </div>
        )}
      </div>
    </div>
  )
}

// ── This season ──
const SPECIAL_ROW = 62, GAME_ROW = 82, ROUND_ROW = 104
const gameRow = it => (it.kind === 'game' ? GAME_ROW : it.kind === 'round' ? ROUND_ROW : SPECIAL_ROW)
// the words on the current stop: the matchup ahead, or the stop itself
const gameWord = (S, x) => (x.from === x.to ? (S.isSoccer ? `MATCH ${x.from}` : x.week ? `WEEK ${x.week}` : `GAME ${x.from}`) : `${S.isSoccer ? 'MATCHES' : 'GAMES'} ${x.from}–${x.to}`)
export const stopWord = (S, x) => !x ? '' : x.kind === 'game' ? `${gameWord(S, x)}${x.from === x.to && x.opp ? `, ${x.opp.home ? 'VS' : 'AT'} ${String(x.opp.code ?? '').toUpperCase()}` : ''}` : String(x.label ?? '').toUpperCase()
export function SeasonMap({ c, sp, face, onOpen, className = '' }) {
  const S = sportOf(c)
  const tc = c.fit?.color ?? clubColor(S, c.team)
  const render = (x, i, at, w) => {
    const now = i === sp.cur
    if (x.kind === 'game') {
      const cls = `cp-stop${now ? ' is-now' : ''}${x.state === 'done' ? (x.dnp ? ' is-dnp' : x.res === 'W' ? ' is-w' : x.res === 'D' ? ' is-d' : ' is-l') : now ? '' : ' is-ahead'}`
      const can = x.state === 'done' || (now && x.played > 0)
      return <>
        {x.state === 'done' && <Stars n={x.dnp ? null : x.stars} />}
        <button type="button" className={cls} disabled={!can} onClick={() => { onOpen?.(x); sfx('tap') }} aria-label={`${stopWord(S, x)}${x.res ? `, ${x.res === 'W' ? 'won' : x.res === 'D' ? 'drawn' : 'lost'}` : ''}${x.stars != null ? `, ${x.stars} stars` : ''}`}>
          <b>{x.label}</b>
          {x.moments?.length > 0 && <i className="cp-mo" title="Key moment"><IconFlame size={11} /></i>}
        </button>
        {now && <span className={`cp-callout${at[0] > w / 2 ? ' is-left' : ''}`}>{stopWord(S, x)}{x.partial ? <small>{x.played} OF {x.to - x.from + 1} PLAYED</small> : null}</span>}
        {x.state === 'done' && x.from !== x.to && <span className="cp-rec">{x.rec}</span>}
      </>
    }
    if (x.kind === 'round') {
      const cls = `cp-round${now ? ' is-now' : ''}${x.state === 'done' ? (x.res === 'W' ? ' is-w' : ' is-l') : x.state === 'gone' ? ' is-gone' : now ? '' : ' is-ahead'}${x.final ? ' is-final' : ''}`
      return <>
        {x.state === 'done' && <Stars n={x.stars} />}
        <button type="button" className={cls} disabled={x.state !== 'done'} onClick={() => { onOpen?.(x); sfx('tap') }} aria-label={`${x.label}${x.score ? `, ${x.res === 'W' ? 'won' : 'lost'} ${x.score}` : ''}`}>
          {x.state === 'ahead' && !now ? <IconLock size={15} /> : <b>{x.short}</b>}
          {x.score && <small>{x.score}</small>}
        </button>
        <span className="cp-round-name">{x.label}</span>
      </>
    }
    return <span className={`cp-special${now ? ' is-now' : x.state === 'done' ? ' is-done' : ' is-ahead'}`}>{x.short}</span>
  }
  return <MapFrame sport={S.isBucket ? 'bucket' : S.isSoccer ? 'soccer' : S.isBaseball ? 'baseball' : 'nfl'} items={sp.stops} cur={sp.cur} rowOf={gameRow} render={render} face={face} tint={tc ? `${tc}55` : null} className={className} label="The season, game by game" scrollKey={sp.k} tokenAt={x => (x.kind === 'game' ? [58, false] : x.kind === 'round' ? [64, false] : [40 + String(x.short ?? '').length * 4.4, true])} />
}

// what a played stop holds, for its sheet: his line in each game, the score, the moment
export function StopDetail({ c, x, NowCard, logoFor }) {
  // (soccer's card says the matchday; the old feed's card keeps its own words)
  const cardLabel = g => (sportOf(c).isSoccer ? `MATCHDAY ${x.from}, ${g.home ? 'HOME' : 'AWAY'}` : undefined)
  const S = sportOf(c)
  if (x.kind === 'round') return (
    <div className="cp-detail">
      <p className="cp-detail-head"><Stars n={x.stars} size={16} /><b>{x.res === 'W' ? 'WON' : 'LOST'} {x.score}</b>{x.opp ? <span>{x.series ? 'the series ' : ''}vs {x.opp}</span> : null}</p>
      {x.swing && <p className="cp-detail-note">{x.swing}</p>}
    </div>
  )
  const one = x.from === x.to && x.games[0]?.g
  const line = g => GAME_LINE[c.pos]?.(g) ?? ''
  return (
    <div className="cp-detail">
      {one ? <>
        <p className="cp-detail-head"><Stars n={x.games[0].stars} size={16} /><b>{x.games[0].dnp ? 'DID NOT PLAY' : line(one)}</b></p>
        {NowCard && <NowCard game={one} pos={c.pos} sport={c.sport} team={c.era ? { short: one.tm ?? c.team, name: S.teamOf(one.tm ?? c.team).name } : { short: one.tm ?? c.team }} logoFor={logoFor} idx={x.from - 1} total={0} label={cardLabel(one)} />}
      </> : (
        <ul className="cp-games">
          {x.games.map(gm => (
            <li key={gm.i} className={gm.res === 'W' ? 'is-w' : gm.res === 'D' ? 'is-d' : gm.res ? 'is-l' : ''}>
              <span className="cp-g-n">{S.isSoccer ? 'MATCH' : 'GAME'} {gm.i}</span>
              <b className="cp-g-r">{gm.res ?? '–'}{gm.g ? ` ${gm.g.mySc}–${gm.g.oppSc}` : ''}</b>
              <span className="cp-g-opp">{gm.g ? `${gm.g.home ? 'vs' : 'at'} ${gm.g.oppName ?? gm.g.opponent}` : ''}</span>
              <span className="cp-g-line">{gm.dnp ? 'Did not play' : gm.g ? line(gm.g) : ''}</span>
              <Stars n={gm.stars} size={12} />
            </li>
          ))}
        </ul>
      )}
      {x.games.some(g => g.hits?.some(h => h.big)) && <div className="cp-detail-lines">{x.games.flatMap(g => g.hits ?? []).filter(h => h.big).map(h => <span key={h.id} className="cr-ms"><IconStar size={12} /> {h.label}</span>)}</div>}
      {x.games.some(g => g.headline?.length) && <p className="cp-detail-note">{x.games.flatMap(g => g.headline ?? []).slice(-1)[0]}</p>}
      {x.moments?.map((m, i) => <div key={i} className="cp-detail-mo"><span className="ag-eyebrow"><IconFlame size={12} /> KEY MOMENT, {String(m.title ?? '').toUpperCase()}</span>{m.pick && <b>{m.pick}</b>}{m.line && <small>{m.line}</small>}</div>)}
      {x.notes?.map((n, i) => <div key={`n${i}`} className="cp-detail-mo is-note"><span className="ag-eyebrow">{n.kind}</span><small>{n.text}</small></div>)}
    </div>
  )
}

// ── The career ──
const roadRow = it => (it.kind === 'gate' ? 66 : it.kind === 'hof' ? 92 : it.kind === 'retired' ? 70 : it.kind === 'college' ? 86 : 104)
export function RoadMap({ c, road, face, onOpen, celebrate = null, className = '' }) {
  const S = sportOf(c)
  // the Hall of Fame at the top of the road
  // (each chapter is named once, at its first stop: worked out with the list, so a redraw of the map names them again)
  const items = useMemo(() => { const seen = new Set(); return [...road.stops.map(x => (x.chapter && !seen.has(x.chapter) ? (seen.add(x.chapter), { ...x, chapFirst: true }) : x)), { kind: 'hof', id: 'hof', ...road.hof }] }, [road])
  const render = (x, i, at, w) => {
    if (x.kind === 'gate') return <span className={`cp-gate${x.passed ? ' is-passed' : ''}`} style={{ width: w - 28 }}><b>{String(x.name).toUpperCase()}</b><small>{x.passed ? `REACHED, ${x.at} PTS` : `${x.at} PTS, ${x.short} ${road.retired ? 'SHORT' : 'TO GO'}`}</small></span>
    if (x.kind === 'hof') return <span className={`cp-hof${x.in ? ' is-in' : ''}`} style={{ width: w - 28 }}><IconCrown size={18} /><b>{x.name}</b><small>{x.decided ? (x.in ? (x.ballot ? String(x.ballot).toUpperCase() : 'INDUCTED') : String(x.ballot ?? 'NOT INDUCTED').toUpperCase()) : x.short > 0 ? `${x.at} LEGACY PTS, ${x.short} TO GO` : 'ON A HALL OF FAME LINE'}</small></span>
    if (x.kind === 'retired') return <span className="cp-special is-done cp-retired">{x.label}</span>
    const chap = x.chapFirst ? CHAPTERS[x.chapter] : null
    const side = at[0] > w / 2 ? ' is-left' : ''
    const chapAt = { left: 12 - at[0] }
    if (x.kind === 'college') return <>
      {chap && <span className="cp-chapter" style={chapAt}>{chap}</span>}
      <button type="button" className="cp-season cp-season--college is-done" onClick={() => { onOpen?.(x); sfx('tap') }} aria-label={`${x.label} year at ${x.school}`}><b>{x.label}</b></button>
      <span className={`cp-season-cap${side}`}><b>{String(x.school ?? '').toUpperCase()}</b>{x.record && <small>{x.record}</small>}</span>
      {x.marks.length > 0 && <span className="cp-marks">{x.marks.slice(0, 3).map(([k], j) => { const Ico = MARK_ICON[k] ?? IconStar; return <Ico key={j} size={13} className={`is-${k}`} /> })}</span>}
    </>
    const now = x.state === 'now', done = x.state === 'done'
    const tc = x.team ? clubColor(S, x.team) : null, logo = x.team && (done || now) ? logoOf(S, x.team) : null
    const pop = celebrate && x.id === celebrate
    return <>
      {chap && <span className="cp-chapter" style={chapAt}>{chap}</span>}
      {done && <Stars n={x.stars} pop={pop} />}
      <button type="button" className={`cp-season${now ? ' is-now' : done ? ' is-done' : ' is-ahead'}${x.cb ? ' is-cb' : ''}${pop ? ' is-pop' : ''}`} style={tc ? { '--yc': tc } : undefined} disabled={!done} onClick={() => { onOpen?.(x); sfx('tap') }} aria-label={done ? `${x.season}, ${x.teamName ?? x.team}, ${x.rec}` : `Age ${x.age}`}>
        {logo ? <img src={logo} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} /> : <b>{x.age}</b>}
        {done && x.ovr != null && <i className="cp-ovr">{x.ovr}</i>}
      </button>
      <span className={`cp-season-cap${side}`}>
        <b>{done || now ? `${twoWord(S, x.season)}, AGE ${x.age}` : `AGE ${x.age}`}</b>
        {done && <small>{x.rec}{x.goals ? `, GOALS ${x.met}/${x.goals}` : ''}</small>}
        {now && <small>{x.upcoming || !(x.prog > 0) ? 'NEXT UP' : `IN PROGRESS, ${Math.round(x.prog * 100)}%`}</small>}
      </span>
      {done && x.marks.length > 0 && <span className={`cp-marks${pop ? ' is-pop' : ''}`}>{x.marks.slice(0, 3).map(([k, t], j) => { const Ico = MARK_ICON[k] ?? IconStar; return <Ico key={j} size={14} className={`is-${k}`} aria-label={t} /> })}</span>}
      {x.flag && <span className={`cp-flag${x.flagAhead ? ' is-ahead' : ''}${side}`}>{x.flagRec ? <em>RECORD</em> : null}{x.flag}</span>}
    </>
  }
  return <MapFrame sport={S.isBucket ? 'bucket' : S.isSoccer ? 'soccer' : S.isBaseball ? 'baseball' : 'nfl'} items={items} cur={road.cur} rowOf={roadRow} render={render} face={face} className={`cp-box--road ${className}`} label="The career, season by season" scrollKey={road.stops.length} focus={celebrate ? items.findIndex(x => x.id === celebrate) : null} tokenAt={() => [62, false]} />
}
// (soccer, and basketball in another era, say the season as two years: 1968-69; today's basketball keeps its one)
const twoWord = (S, y) => (S.isSoccer || (S.isBucket && S.era && !S.era.custom) ? `${y}-${String((y + 1) % 100).padStart(2, '0')}` : y)

// a season's game strip, for a season's sheet: its stops in a row, each with its stars
export function SeasonStrip({ c, sp }) {
  if (!sp || sp.none) return null
  return (
    <div className="cp-strip" aria-label="The season, game by game">
      {sp.stops.filter(x => x.kind === 'game' || x.kind === 'round').map(x => (
        <span key={x.id} className={`cp-strip-s ${x.res === 'W' ? 'is-w' : x.res === 'L' ? 'is-l' : x.res === 'D' ? 'is-d' : x.dnp ? 'is-dnp' : ''}${x.kind === 'round' ? ' is-round' : ''}`}>
          <Stars n={x.dnp ? null : x.stars} size={9} />
          <b>{x.kind === 'round' ? x.short : x.label}</b>
        </span>
      ))}
    </div>
  )
}
// (a season's headline numbers, the strip's caption)
export const seasonLine = (c, s) => (HEADLINE_STATS[c.pos] ?? []).map(k => `${s.stats?.[k] ?? 0} ${STAT_LABEL[k] ?? k}`).join(', ')

// ── On the hub (components/app/AppCareer.jsx, behind lib/careerPathLive.js) ─────────────────────────────────────────
const teamLogoFor = S => x => { try { return S.logo(S.teams?.find(t => t.short === x || t.name === x)?.short ?? x) } catch { return null } }
// the two zoom levels' keys: this season, the whole career
function ZoomKeys({ on, onPick }) {
  return (
    <div className="cp-keys" role="tablist" aria-label="The path">
      {[['season', 'SEASON'], ['career', 'CAREER']].map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={on === id} className={on === id ? 'is-on' : ''} onClick={() => { if (on !== id) { onPick(id); sfx('tap'); haptic('light') } }}>{label}</button>
      ))}
    </div>
  )
}
// the last game played, one line: his stars, the score, his line (tap: the stop's sheet)
function lastPlayed(sp) {
  for (let i = sp.stops.length - 1; i >= 0; i--) {
    const x = sp.stops[i]
    if (x.kind !== 'game' || !x.played) continue
    const gm = [...x.games].reverse().find(g => g.g)
    if (gm) return { x, gm }
  }
  return null
}
function LastLine({ c, S, last, onOpen }) {
  const { x, gm } = last, g = gm.g
  const one = x.from === x.to
  return (
    <button type="button" className={`cp-last${one ? ' is-one' : ''}${gm.res === 'W' ? ' is-w' : gm.res === 'D' ? ' is-d' : ' is-l'}`} onClick={() => { onOpen(x); sfx('tap') }} aria-label={`${stopWord(S, x)}, the box score`}>
      <Stars n={one || x.stars == null ? gm.stars : x.stars} size={15} />
      <span className="cp-last-txt">
        <b><em>{gm.res}</em> {g.mySc}–{g.oppSc} {g.home ? 'VS' : 'AT'} {String(x.from === x.to && x.opp?.code ? x.opp.code : g.oppName ?? g.opponent ?? '').toUpperCase()}</b>
        <small>{gm.dnp ? 'Did not play' : GAME_LINE[c.pos]?.(g) ?? ''}</small>
      </span>
      {!one && <span className="cp-last-rec">{S.isSoccer ? 'MATCHES' : 'GAMES'} {x.from}–{x.to}<i>{x.rec}</i></span>}
    </button>
  )
}
// a stop's sheet: a played game (or run of games), a playoff round
function StopSheet({ c, x, onClose }) {
  const S = sportOf(c)
  return (
    <ModeSheet title={x.kind === 'round' ? String(x.label).toUpperCase() : stopWord(S, x)} onClose={onClose} className="cp-sheet">
      <StopDetail c={c} x={x} NowCard={NowCard} logoFor={teamLogoFor(S)} />
    </ModeSheet>
  )
}
// a season's sheet, off the career road: the year in a line, the hardware, the goals, its games in a row
function SeasonSheet({ c, x, onClose }) {
  const S = sportOf(c)
  if (x.kind === 'college') return (
    <ModeSheet title={`${String(x.school ?? '').toUpperCase()}, ${x.label}`} onClose={onClose} className="cp-sheet">
      <div className="cp-detail">
        {x.record && <p className="cp-detail-head"><b>{x.record}</b></p>}
        {x.line && <p className="cp-detail-note cp-detail-line">{x.line}</p>}
        {x.marks.length > 0 && <div className="cr-badges">{x.marks.map(([k, t], i) => <span key={i} className={`cr-badge${k === 'ring' || k === 'award' ? ' is-gold' : ''}`}>{String(t).toUpperCase()}</span>)}</div>}
      </div>
    </ModeSheet>
  )
  const s = x.s, sp = s?.path ? seasonPath(c, s) : null
  return (
    <ModeSheet title={`${twoWord(S, x.season)}, ${String(x.teamName ?? x.team ?? '').toUpperCase()}`} onClose={onClose} className="cp-sheet">
      <div className="cp-detail">
        <p className="cp-detail-head"><Stars n={x.stars} size={16} /><b>{x.rec}</b><span>AGE {x.age}{x.ovr != null ? `, ${x.ovr} OVR` : ''}</span></p>
        {s && <p className="cp-detail-note cp-detail-line">{seasonLine(c, s)}</p>}
        {x.marks.length > 0 && <div className="cr-badges">{x.marks.map(([k, t], i) => <span key={i} className={`cr-badge${k === 'ring' || k === 'award' || k === 'first' ? ' is-gold' : k === 'record' ? ' is-rec' : ''}`}>{String(t).toUpperCase()}</span>)}</div>}
        {x.flag && <p className="cp-detail-note">Passed {x.flag} for his career.</p>}
        {s?.goals?.length > 0 && <div className="cr-goals"><span className="ag-eyebrow">GOALS, {x.met}/{x.goals}</span>{s.goals.map(g => <span key={g.k} className={`cr-goal${g.met ? ' is-met' : ' is-miss'}`}>{g.label}</span>)}</div>}
        {sp && !sp.none && <SeasonStrip c={c} sp={sp} />}
      </div>
    </ModeSheet>
  )
}

// The career road with its sheet. celebrate: the season just booked (its stars pop in once a visit: the recap)
const popKey = k => `bap_cp_pop_${k}`
export function PathRoad({ c, face, celebrate = null, className = '' }) {
  const road = useMemo(() => careerRoad(c), [c])
  const [open, setOpen] = useState(null)
  const [pop] = useState(() => { if (!celebrate) return false; try { return !sessionStorage.getItem(popKey(celebrate)) } catch { return true } })
  useEffect(() => { if (celebrate) { try { sessionStorage.setItem(popKey(celebrate), '1') } catch { /* (no storage: it pops again next visit) */ } } }, [celebrate])
  const last = c.seasons?.[c.seasons.length - 1]
  return <>
    <RoadMap c={c} road={road} face={face} onOpen={setOpen} celebrate={pop && last ? `y${last.year}` : null} className={className} />
    {open && <SeasonSheet c={c} x={open} onClose={() => setOpen(null)} />}
  </>
}

// The PATH tab while a season is on: the season's map (or, zoomed out, the career's), the stop that's waiting on him
// (cards: a key moment, an injury, the bye, the deadline, the playoffs…: the hub's own screens), the last game in a
// line, and the one button (action). On a computer the map keeps the left and the rest sits beside it.
export function PathSeason({ c, face, fit = false, cards = null, busy = false, extra = null, action = null, note = null, goals = null }) {
  const S = sportOf(c)
  const [zoom, setZoom] = useState('season')
  const [open, setOpen] = useState(null)
  const sp = useMemo(() => seasonPath(c), [c])
  const last = useMemo(() => lastPlayed(sp), [sp])
  const cur = sp.stops[sp.cur] ?? null
  // (zoomed out, beside the road: the chapter he's in and the next gate on it)
  const road = useMemo(() => (zoom === 'career' ? careerRoad(c) : null), [c, zoom])
  const nowAt = road?.stops[road.cur] ?? null, gate = road?.stops.find(x => x.kind === 'gate' && !x.passed) ?? null
  return (
    <section className={`cr-sec cp-wrap${fit ? ' cp-wrap--fill' : ''}${busy ? ' is-busy' : ''} is-${zoom}`}>
      <div className="cp-zoom">
        <ZoomKeys on={zoom} onPick={setZoom} />
        {note && <span className="cp-zoom-note">{note}</span>}
      </div>
      <div className="cp-cols">
        {zoom === 'career'
          ? <PathRoad c={c} face={face} />
          : <SeasonMap c={c} sp={sp} face={face} onOpen={setOpen} className={busy ? 'cp-box--stop' : ''} />}
        <div className="cp-side">
          {zoom === 'season' && !busy && cur && <p className="cp-next"><b>{cur.kind === 'game' ? gameWord(S, cur) : String(cur.label ?? '').toUpperCase()}</b>{cur.kind === 'game' && cur.from === cur.to && cur.opp?.name ? <span>{cur.opp.home ? 'vs' : 'at'} {cur.opp.name}</span> : cur.partial ? <span>{cur.played} of {cur.to - cur.from + 1} played</span> : null}</p>}
          {zoom === 'career' && nowAt && <p className="cp-next"><b>{CHAPTERS[nowAt.chapter] ?? ''}</b><span>Year {(c.year ?? 0) + 1}, age {nowAt.age}{gate ? `, ${gate.short} legacy points from ${gate.name}` : road.hof.short > 0 ? `, ${road.hof.short} legacy points from the ${S.isSoccer ? 'club legends' : 'Hall of Fame'}` : ''}</span></p>}
          {zoom === 'season' && busy && <div className="cp-stopcard">{cards}</div>}
          {zoom === 'season' && !busy && last && <>
            {last.x.from === last.x.to && <div className="cp-lastcard"><NowCard game={last.gm.g} pos={c.pos} sport={c.sport} team={c.era ? { short: last.gm.g.tm ?? c.team, name: S.teamOf(last.gm.g.tm ?? c.team).name } : { short: last.gm.g.tm ?? c.team }} logoFor={teamLogoFor(S)} idx={last.x.from - 1} total={0} label={S.isSoccer ? `MATCHDAY ${last.x.from}, ${last.gm.g.home ? 'HOME' : 'AWAY'}` : undefined} /></div>}
            <LastLine c={c} S={S} last={last} onOpen={setOpen} />
          </>}
          {(zoom === 'career' || !busy) && goals}
          {zoom === 'season' && extra}
          {action && <div className="cp-act">{action}</div>}
        </div>
      </div>
      {open && <StopSheet c={c} x={open} onClose={() => setOpen(null)} />}
    </section>
  )
}

// A wrapper only while the path is on: off, the children stand where they stood (the old hub's markup, untouched)
export const WrapIf = ({ on, className, tail = null, children }) => (on ? <div className={className}>{children}{tail}</div> : children)
// Pre-season and the recap lead with the road: the map first, the screen's own card beside it on a computer and
// straight under it on a phone; action is the step's one button, held under the map
export function PathLead({ on, c, face, celebrate = null, action = null, children }) {
  if (!on) return children
  return (
    <div className="cp-cols cp-cols--lead">
      <div className="cp-lead-map">
        <PathRoad c={c} face={face} celebrate={celebrate} className="cp-box--lead" />
        {action && <div className="cp-act">{action}</div>}
      </div>
      <div className="cp-side">{children}</div>
    </div>
  )
}
