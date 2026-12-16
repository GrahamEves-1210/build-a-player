// SIXTY FEET's matchup card (the spec's SixtyIntro): before the first pitch, the matchup the way a broadcast puts it
// up, Blacktop's tip-off card (app/BlacktopIntro.jsx) for baseball. Both players slide in from their own side with
// the username, the online tier and the win streak he came in with, and his two cards: BAT OVR and PIT OVR, the
// batter's three best traits and the pitcher's arsenal as letters (FB A−, SL B+, CH C). Under them his series with
// the other man (lib/sixtyH2H.js), or FIRST MEETING. Then who's home (the seeded coin flip) and TOP 1ST.
// About three seconds (a little longer with a series to read), a tap anywhere skips it, and it plays once a game.
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { supabase } from '../../lib/supabase'
import { useProgress } from '../../lib/progress'
import { sfx } from '../../lib/juice'
import { valToGrade } from '../../utils/simulation'
import { spectrumColor } from '../../lib/gradeColors'
import { MLB_ATTR, BAT_TYPES } from '../../data/mlb-attrs'
import { ovrOf } from '../../lib/sixty/core.js'
import { arsenalOf5 } from '../../lib/sixty/arsenal.js'
import { T, INNINGS } from '../../lib/sixty/tune.js'
import { seriesWith } from '../../lib/sixtyH2H'
import { NameTag, AvatarBadge } from '../app/NameTag'
import { IconFlame } from '../app/icons'
import { TierChip } from '../app/OnlineRecord'
import { EASE_OUT } from '../../lib/motion'
import '../app/blacktop-intro.css'

const OUT_MS = 240
const SEEN = 'bap_sx_introseen'
const seenList = () => { try { const a = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
const markSeen = k => { try { localStorage.setItem(SEEN, JSON.stringify([k, ...seenList().filter(x => x !== k)].slice(0, 30))) } catch { /* */ } }
export const introSeen = code => seenList().includes(code)

// the pitcher's arsenal as the card shows it: FB first, then what he throws, each with its grade
export function arsenalLetters(pitClean, throws = 'R') {
  const pit = {}
  for (const [t, c] of Object.entries(pitClean ?? {})) pit[t] = c ? c.val : null
  const a = arsenalOf5(pit, throws)
  return a.keys.map(k => ({ k, v: Math.round(a[k].grade), showMe: !!a[k].showMe }))
}
// the batter's three best
const topBat = batClean => BAT_TYPES.map(t => ({ t, v: Number(batClean?.[t]?.val) || 0 })).sort((x, y) => y.v - x.v).slice(0, 3)

export default function SixtyIntro({ match, onDone }) {
  const prog = useProgress()
  const players = match.players
  const mine = match.seat ?? 0, them = 1 - mine
  const homeSeat = match.home ?? 0, awaySeat = 1 - homeSeat
  useEffect(() => { markSeen(match.code) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // the online ratings (online_ratings: anyone can read it), the tier on each card; his own from his progress
  const [ratings, setRatings] = useState({})
  useEffect(() => {
    if (!supabase) return
    const uids = players.filter(p => p.uid && !p.bot).map(p => p.uid)
    if (!uids.length) return
    let live = true
    supabase.from('online_ratings').select('user_id,rating').in('user_id', uids).then(({ data }) => {
      if (live && Array.isArray(data)) setRatings(Object.fromEntries(data.map(r => [r.user_id, r.rating])))
    }, () => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ratingOf = (p, seat) => (p.bot ? null : seat === mine ? prog.stats?.online?.rating ?? ratings[p.uid] ?? null : p.uid ? ratings[p.uid] ?? null : null)

  // his series with the other man (the server's once both are signed in; this device's otherwise)
  const opp = players[them]
  const [series, setSeries] = useState(undefined)
  useEffect(() => {
    if (match.practice || opp?.bot) return
    let live = true
    seriesWith({ uid: players[mine]?.uid ?? null, name: players[mine]?.name }, opp).then(s => { if (live) setSeries(s ?? null) }, () => {})
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const met = !!series

  const [out, setOut] = useState(false)
  const done = useRef(false)
  const finish = () => { if (done.current) return; done.current = true; setOut(true); setTimeout(onDone, OUT_MS) }
  const hold = met ? T.INTRO_MAX : T.INTRO_MIN
  useEffect(() => {
    sfx('lock')
    const id = setTimeout(finish, hold)
    return () => clearTimeout(id)
  }, [hold]) // eslint-disable-line react-hooks/exhaustive-deps

  const nameOf = p => (p?.bot ? 'CPU' : p?.name || 'Guest')
  const sides = useMemo(() => [mine, them].map(seat => ({ seat, p: players[seat], clean: match.clean?.[seat] ?? null, card: match.cards?.[seat] ?? null })), [match]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div className="bti sxi" role="dialog" aria-label="Matchup"
      onPointerDown={finish} initial={{ opacity: 0 }} animate={{ opacity: out ? 0 : 1 }} transition={{ duration: out ? OUT_MS / 1000 : 0.18 }}>
      <div className="bti-floor" aria-hidden="true"><img src="/baseballbackground.webp" alt="" draggable={false} /></div>
      <div className="bti-in">
        <motion.header className="bti-head" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE_OUT }}>
          <span className="bti-bug"><b>SIXTY FEET</b><i>{match.practice ? `PRACTICE, ${INNINGS} INNINGS` : `${INNINGS} INNINGS`}</i></span>
          <span className="bti-court"><small>HOME</small>{nameOf(players[homeSeat])}</span>
          <h1 className="bti-title">{nameOf(players[mine])} VS {nameOf(players[them])}</h1>
        </motion.header>

        <div className="bti-mid">
          <div className="bti-board">
            {sides.map((x, t) => (
              <div key={x.seat} className={`bti-side bt-t${t}`}>
                <Card x={x} me={x.seat === mine} home={x.seat === homeSeat} rating={ratingOf(x.p, x.seat)} from={t ? 1 : -1} delay={0.06 + t * 0.07} />
                {t === 0 && <motion.span className="bti-vs" aria-hidden="true" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.28, duration: 0.22, ease: EASE_OUT }}>VS</motion.span>}
              </div>
            ))}
          </div>

          <motion.div className="bti-h2h" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.3, ease: EASE_OUT }}>
            {!match.practice && !opp?.bot && series !== undefined && <span className="bti-h2h-tag">HEAD TO HEAD</span>}
            {!match.practice && !opp?.bot && series !== undefined && <SeriesRow meName={nameOf(players[mine])} them={nameOf(opp)} s={series} />}
            <span className="bti-h2h-row sxi-first"><b>TOP 1ST</b><span className="sxi-first-who">{nameOf(players[awaySeat])} BATS FIRST</span></span>
          </motion.div>
        </div>
        <span className="bti-skip">TAP TO SKIP</span>
      </div>
    </motion.div>
  )
}

function Card({ x, me, home, rating, from, delay }) {
  const p = x.p ?? {}
  const streak = p.bot ? 0 : p.streak ?? 0
  const batOvr = x.clean ? ovrOf(x.clean, 'bat') : null, pitOvr = x.clean ? ovrOf(x.clean, 'pit') : null
  const top = topBat(x.clean?.bat)
  const ars = arsenalLetters(x.clean?.pit, x.card?.throws ?? 'R')
  return (
    <motion.div className={`bti-card sxi-card${me ? ' is-me' : ''}`}
      initial={{ opacity: 0, x: from * 56 }} animate={{ opacity: 1, x: 0 }} transition={{ delay, duration: 0.42, ease: EASE_OUT }}>
      <div className="bti-card-top sxi-top">
        {p.bot ? <span className="bti-cpu">CPU</span> : <AvatarBadge name={p.name} cos={p.cos} uid={me ? null : p.uid ?? null} self={me} size={42} className="bti-av" />}
        <span className="bti-who">
          <span className="bti-name">{p.bot ? 'CPU' : <NameTag name={p.name || 'Guest'} cos={p.cos} uid={me ? null : p.uid ?? null} self={me} plate={false} link={false} />}</span>
          <span className="bti-role">{home ? 'HOME' : 'AWAY'}{x.card?.bats && <em>BATS {x.card.bats}, THROWS {x.card.throws}</em>}</span>
        </span>
        <span className="sxi-ovrs">
          <span className="bti-ovr"><b>{batOvr ?? '–'}</b><small>BAT</small></span>
          <span className="bti-ovr"><b>{pitOvr ?? '–'}</b><small>PIT</small></span>
        </span>
      </div>
      <div className="bti-card-foot sxi-foot">
        <span className="bti-traits">
          {top.map(t => (
            <span key={t.t} className="bti-trait"><small>{MLB_ATTR[t.t]?.shortLabel ?? t.t}</small><b style={{ color: spectrumColor(t.v) }}>{valToGrade(t.v)}</b></span>
          ))}
        </span>
        <span className="bti-traits sxi-ars" aria-label="Arsenal">
          {ars.map(a => (
            <span key={a.k} className="bti-trait"><small>{a.k}</small><b style={{ color: spectrumColor(a.v) }}>{valToGrade(a.v)}</b></span>
          ))}
        </span>
        {(rating != null || streak > 0) && <span className="bti-form">
          {rating != null && <span className="bti-tier"><TierChip rating={rating} size="sm" /><b>{rating}</b></span>}
          {streak > 0 && <span className="bti-streak"><small>STREAK</small><b>{streak >= 3 && <IconFlame size={13} />}W{streak}</b></span>}
        </span>}
      </div>
    </motion.div>
  )
}

// a series as a broadcast puts it: who leads it and by what, and how the last one went (the winner's runs first)
function SeriesRow({ meName, them, s }) {
  if (!s) return <span className="bti-h2h-row is-first"><span className="bti-h2h-opp">{them}</span><b>FIRST MEETING</b></span>
  const lead = s.w === s.l ? `Series tied ${s.w}–${s.l}` : s.w > s.l ? `${meName} leads ${s.w}–${s.l}` : `${them} leads ${s.l}–${s.w}`
  const L = s.last
  const last = L && !L.tie ? `${L.won ? meName : them} won ${Math.max(L.mine, L.theirs)}–${Math.min(L.mine, L.theirs)}` : null
  return (
    <span className="bti-h2h-row">
      <span className="bti-h2h-opp">{them}</span>
      <b>{lead}</b>
      {last && <span className="bti-h2h-last"><small>LAST MEETING</small>{last}</span>}
    </span>
  )
}
