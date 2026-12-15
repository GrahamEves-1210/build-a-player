// BLACKTOP TIP-OFF CARD (owner 12-15): before an online game tips off, the matchup the way a broadcast puts it up.
// Over his court, the game and the court's name; each side's men slide in from their own side with the build's
// OVR and its three best traits, the username, the online tier and the win streak he came in with; under them his
// series with each man on the other side (lib/btRivals.js), or FIRST MEETING. Plays once a game, about three
// seconds, and a tap anywhere skips it.
// How it fits the game (BucketApp: BlacktopTip wraps LobbyLive): the live room (live/src/btlive.js) tips off once
// every man's device has dialled in (it waits up to 20 s), so the card plays BEFORE this device dials: nobody's
// game is running under it, and a man who skips only waits on TIPPING OFF for the others. A device that comes back
// to a game already on (a reload, the app reopened) never plays it again (seen, below).
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { useProgress } from '../../lib/progress'
import { sfx } from '../../lib/juice'
import { valToGrade } from '../../utils/simulation'
import { spectrumColor } from '../../lib/gradeColors'
import { BUCKET_ATTR } from '../../data/nba-attrs'
import { VERSUS_GUARD_TYPES } from '../../data/nba-guards'
import { VERSUS_BIG_TYPES } from '../../data/nba-bigs'
import { seriesVs, pullH2H, rivalKey } from '../../lib/btRivals'
import { useCourt } from './BlacktopCourt'
import { NameTag, AvatarBadge } from './NameTag'
import { IconFlame } from './icons'
import { TierChip } from './OnlineRecord'
import { liveOvr, archOf } from './AppBlacktop'
import { EASE_OUT } from '../../lib/motion'
import './blacktop-intro.css'

const HOLD_MS = 2600          // the card up, from the first frame
const HOLD_H2H_MS = 3100      // ...a little longer with a series to read
const OUT_MS = 240
const SEEN = 'bap_bt_tipseen'

const seenList = () => { try { const a = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
const markSeen = k => { try { localStorage.setItem(SEEN, JSON.stringify([k, ...seenList().filter(x => x !== k)].slice(0, 30))) } catch { /* */ } }
const asBot = p => !!p?.bot && !p?.mimic
const gameOf = size => (size === 'koth' ? 'KING OF THE HILL' : size === 2 ? '2V2' : '1V1')

// The gate: the card first (once a game), then the game itself
export default function BlacktopTip({ bt, children, preload }) {
  const key = `${bt.final?.live}|${bt.final?.seed ?? ''}`
  const [on, setOn] = useState(() => {
    const out = bt.final?.afk?.includes(bt.me?.vid)
    return !out && !!bt.match?.players?.length && !seenList().includes(key)
  })
  useEffect(() => { if (on) { markSeen(key); preload?.() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!on) return children
  return <BlacktopIntro bt={bt} onDone={() => setOn(false)} />
}

// each man on the card: his build's OVR, its name, its three best, and what he brings in (tier, streak)
function manOf(p, bt) {
  const bot = asBot(p)
  const b = bot ? null : bt.final?.builds?.[p.vid] ?? bt.builds?.[p.vid]?.build ?? null
  const types = p.pos === 'big' ? VERSUS_BIG_TYPES : VERSUS_GUARD_TYPES
  const has = !!b && types.some(t => b[t])
  const one = has ? { build: b, pos: p.pos } : null
  const top = has ? types.filter(t => b[t]).map(t => ({ t, v: +b[t].val || 0 })).sort((x, y) => y.v - x.v).slice(0, 3) : []
  return { ...p, bot, ovr: one ? liveOvr(one) : null, arch: one ? archOf(one) : null, top }
}

export function BlacktopIntro({ bt, onDone, ratings: given = null, series: givenSeries = null }) {
  const court = useCourt()
  const prog = useProgress()
  const size = bt.size
  const koth = size === 'koth'
  const meVid = bt.me?.vid
  const meName = bt.me?.name || 'Guest'
  const players = bt.match?.players ?? []
  const sides = useMemo(() => {
    const men = players.map(p => manOf(p, bt))
    return koth ? men.map(m => [m]) : [0, 1].map(t => men.filter(m => m.team === t))
  }, [players, bt.final, koth]) // eslint-disable-line react-hooks/exhaustive-deps
  const myTeam = koth ? players.findIndex(p => p.vid === meVid) : players.find(p => p.vid === meVid)?.team ?? 0

  // the online ratings (online_ratings: anyone can read it), the tier on each card; his own from his progress
  const [ratings, setRatings] = useState(given ?? {})
  useEffect(() => {
    if (given || !supabase) return
    const uids = players.filter(p => p.uid && !asBot(p)).map(p => p.uid)
    if (!uids.length) return
    let live = true
    supabase.from('online_ratings').select('user_id,rating').in('user_id', uids).then(({ data }) => {
      if (live && Array.isArray(data)) setRatings(Object.fromEntries(data.map(r => [r.user_id, r.rating])))
    }, () => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ratingOf = p => (p.vid === meVid ? prog.stats?.online?.rating ?? ratings[p.uid] : p.uid ? ratings[p.uid] : null)

  // his series with each man on the other side (this device's games now; his account's once they're in)
  const opps = players.filter(p => !asBot(p) && p.vid !== meVid && (koth || p.team !== myTeam) && rivalKey(p.name))
  const readSeries = () => givenSeries ?? Object.fromEntries(opps.map(p => [p.vid, seriesVs(p.name)]))
  const [series, setSeries] = useState(readSeries)
  useEffect(() => { if (givenSeries) return; let live = true; pullH2H().then(() => { if (live) setSeries(readSeries()) }); return () => { live = false } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const anyMet = opps.some(p => series[p.vid])

  // the clock: up, held, out. A tap anywhere skips it
  const [out, setOut] = useState(false)
  const done = useRef(false)
  const finish = () => { if (done.current) return; done.current = true; setOut(true); setTimeout(onDone, OUT_MS) }
  const hold = anyMet ? HOLD_H2H_MS : HOLD_MS
  useEffect(() => {
    sfx('lock')
    const id = setTimeout(finish, hold)
    return () => clearTimeout(id)
  }, [hold]) // eslint-disable-line react-hooks/exhaustive-deps

  const many = sides.some(s => s.length > 1)
  // the matchup, the way the graphic heads it: the two men (a side of two: its first man's team, as the lobby says it)
  const sideName = men => { const h = men.find(m => !m.bot) ?? men[0]; return men.length > 1 ? `TEAM ${h?.name || 'Guest'}` : h?.name || 'Guest' }
  const title = koth ? sides.map(sideName).join(' VS ') : `${sideName(sides[0])} VS ${sideName(sides[1])}`
  return (
    <motion.div className={`bti bti--${koth ? 'koth' : `s${size}`}${many ? ' is-many' : ''}`} role="dialog" aria-label="Matchup"
      onPointerDown={finish} initial={{ opacity: 0 }} animate={{ opacity: out ? 0 : 1 }} transition={{ duration: out ? OUT_MS / 1000 : 0.18 }}>
      <div className="bti-floor" aria-hidden="true"><img src={court.src} alt="" draggable={false} /></div>
      <div className="bti-in">
        <motion.header className="bti-head" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
          <span className="bti-bug"><b>BLACKTOP</b><i>{koth ? 'KOTH' : gameOf(size)} · FIRST TO 11</i></span>
          <span className="bti-court"><small>COURT</small>{court.label}</span>
          <h1 className="bti-title">{title}</h1>
        </motion.header>

        <div className="bti-mid">
        <div className="bti-board">
          {sides.map((men, t) => (
            <div key={t} className={`bti-side ${koth ? 'bt-k' : `bt-t${t}`}`}>
              {men.map((m, k) => (
                <Card key={m.vid} m={m} me={m.vid === meVid} rating={ratingOf(m)} from={koth ? (t % 2 ? 1 : -1) : t ? 1 : -1} delay={0.06 + (t * men.length + k) * 0.07} />
              ))}
              {!koth && t === 0 && <motion.span className="bti-vs" aria-hidden="true" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.28, duration: 0.22, ease: EASE_OUT }}>VS</motion.span>}
            </div>
          ))}
        </div>

        <motion.div className="bti-h2h" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.3, ease: EASE_OUT }}>
          {opps.length > 0 && <span className="bti-h2h-tag">HEAD TO HEAD</span>}
          {opps.map(p => <SeriesRow key={p.vid} meName={meName} opp={p} s={series[p.vid]} />)}
        </motion.div>
        </div>
        <span className="bti-skip">TAP TO SKIP</span>
      </div>
    </motion.div>
  )
}

function Card({ m, me, rating, from, delay }) {
  const streak = m.bot ? 0 : m.streak ?? 0
  return (
    <motion.div className={`bti-card${me ? ' is-me' : ''}${m.pos === 'big' ? ' is-big' : ''}`}
      initial={{ opacity: 0, x: from * 56 }} animate={{ opacity: 1, x: 0 }} transition={{ delay, duration: 0.42, ease: EASE_OUT }}>
      <div className="bti-card-top">
        {m.bot ? <span className="bti-cpu">CPU</span> : <AvatarBadge name={m.name} cos={m.cos} self={me} size={42} className="bti-av" />}
        <span className="bti-who">
          <span className="bti-name">{m.bot ? m.name : <NameTag name={m.name || 'Guest'} cos={m.cos} self={me} plate={false} link={false} />}</span>
          <span className="bti-role">{m.pos === 'big' ? 'BIG' : 'GUARD'}{m.arch && <em>{m.arch}</em>}</span>
        </span>
        <span className="bti-ovr"><b>{m.ovr ?? '–'}</b><small>OVR</small></span>
      </div>
      <div className="bti-card-foot">
        <span className="bti-traits">
          {m.top.map(x => (
            <span key={x.t} className="bti-trait"><small>{BUCKET_ATTR[x.t]?.shortLabel ?? x.t}</small><b style={{ color: spectrumColor(x.v) }}>{valToGrade(x.v)}</b></span>
          ))}
        </span>
        <span className="bti-form">
          {rating != null && <span className="bti-tier"><TierChip rating={rating} size="sm" /><b>{rating}</b></span>}
          {streak > 0 && <span className="bti-streak"><small>STREAK</small><b>{streak >= 3 && <IconFlame size={13} />}W{streak}</b></span>}
        </span>
      </div>
    </motion.div>
  )
}

// a series as a broadcast puts it: who leads it and by what, and how the last one went (the winner's score first)
function SeriesRow({ meName, opp, s }) {
  const them = opp.name || 'Guest'
  if (!s) return <span className="bti-h2h-row is-first"><span className="bti-h2h-opp">{them}</span><b>FIRST MEETING</b></span>
  const lead = s.w === s.l ? `Series tied ${s.w}–${s.l}` : s.w > s.l ? `${meName} leads ${s.w}–${s.l}` : `${them} leads ${s.l}–${s.w}`
  const L = s.last
  const last = L ? `${L.won ? meName : them} won ${Math.max(L.mine, L.theirs)}–${Math.min(L.mine, L.theirs)}` : null
  return (
    <span className="bti-h2h-row">
      <span className="bti-h2h-opp">{them}</span>
      <b>{lead}</b>
      {last && <span className="bti-h2h-last"><small>LAST MEETING</small>{last}</span>}
    </span>
  )
}
