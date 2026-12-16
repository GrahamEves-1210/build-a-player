import { useEffect, useMemo, useRef, useState } from 'react'
import { XpIco } from './GainIcons'
import { POS_INFO, posInfo, AUCTION_SIZE, AUCTION_MIN, AUCTION_FILL_SECS, BUDGET, RESET_SECS, DRAW_STEP_MS, openSlots, maxBid, minNext, lotEnd, spinOf, callOf, maxBidLot, canBidLot, lotOpen, lotSlots, withChem, chemOf } from '../../lib/auction'
import { COMPETE_REWARDS } from '../../lib/progress'
import { RatingChangeAfter } from './RatingChange'
import { valToGrade } from '../../utils/simulation'
import { seededShuffle } from '../../lib/rng'
import { sfx, haptic, victory } from '../../lib/juice'
import { IconTrophy } from './icons'
import { LinkPill } from './OnlineRecord'
import { NameTag, AvatarBadge, Entrance } from './NameTag'
import { LiveLeaveButton } from './LiveLeave'
import { RollingNumber } from './MotionText'
import { spectrumColor } from '../../lib/gradeColors'

// TRAIT AUCTION (lib/auction.js): the queue, the floor, the draw, the results.
// The floor: who's bidding and what they've got left, the deck shuffling and its
// top card turning over on a player (for one of the slots), the grade face down
// until the gavel (sold or not: an unsold card turns over and goes back in the deck,
// and comes back up face up), going once / going twice, your five slots. When one
// bidder fills his build, the rest of the room's open slots are dealt from the deck.

const ord = n => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'th'}`
const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)   // rounded like the letter (valToGrade)
const Pic = ({ p, me, size = 34 }) => <AvatarBadge name={p.name} cos={p.cos} self={p.vid === me} size={size} className="cp-avb" />
// (streak: his win streak in the auction, the flame from three: what he came in with, or the server's new one at the end)
const Name = ({ p, me, streak }) => <NameTag name={p.name} cos={p.cos} self={p.vid === me} streak={streak ?? p.streak ?? 0} />

// a slot's name, short enough for the build strip (PACE & SIZE → PACE/SIZE, SIZE & ATHLETICISM → SIZE)
const shortLabel = l => String(l)   // (every slot by its full name, owner 11-26: no ELUSIVE, no PACE/SIZE)
const ovr1 = o => (Number.isFinite(o) ? o.toFixed(1) : '–')   // one decimal: 87.4
const lastName = n => { const w = String(n || '').split(' '); return w.length > 1 ? w.slice(1).join(' ') : w[0] }

// The lot: a real player card, the way Salary Cap draws one (his team's colour, the logo faded behind him, the ESPN
// headshot; no photo, the logo), his name along the bottom
function LotCard({ kit, lot, shown = false, className = '' }) {
  const [bad, setBad] = useState(false)
  const src = kit.photo(lot.name, lot.team)
  const [first, ...rest] = lot.name.split(' ')
  const logo = kit.crest ? kit.crest(lot.name, lot.team) : kit.logo(lot.team)
  // the rarity frame, once the grade is turned over: A and A+ gold, S its own (cardTier)
  const tier = shown ? cardTier(lot) : null
  return (
    <div className={`sc-card sc-card--view au-lc${tier ? ` is-${tier}` : ''}${lot.pair ? ' is-double' : ''} ${className}`} style={{ '--tc': kit.teamColor(lot.team, lot.name) }}>
      {lot.pair && <span className="au-lc-dbl" aria-hidden="true" />}
      {tier && <span className="au-lc-tier" key={tier}>{tier === 's' ? 'S TIER' : 'ELITE'}</span>}
      <div className="sc-card-visual" data-team={lot.team}>
        <img src={logo} alt="" aria-hidden="true" className="sc-card-logo-bg" draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />
        {src && !bad
          ? <img src={src} alt={lot.name} className="sc-card-headshot" draggable={false} onError={() => setBad(true)} />
          : <div className="sc-card-no-photo"><img src={logo} alt={lot.team} draggable={false} /></div>}
      </div>
      <div className="sc-card-name-wrap">
        <span className="sc-card-first">{rest.length ? first : lot.team}</span>
        <span className="sc-card-last">{rest.length ? rest.join(' ') : first}</span>
      </div>
    </div>
  )
}

// a card's rarity, by its best grade: S, or A / A+ (elite); the rest plain
const gradeStep = v => Math.max(0, Math.min(11, Math.round(Number(v) || 0)))
function cardTier(lot) {
  const g = Math.max(gradeStep(lot?.val), lot?.pair?.val != null ? gradeStep(lot.pair.val) : 0)
  return lot?.val == null ? null : g >= 11 ? 's' : g >= 9 ? 'elite' : null
}

// Team chemistry's mark (lib/auctionCore chemOf): two links, on a slot whose player has a teammate in the build.
// The grade shown beside it is the lifted one
export function ChemMark({ size = 13 }) {
  return (
    <svg className="au-chem" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6.6 9.4l2.8-2.8M7.1 4.3l1-1a3 3 0 0 1 4.3 4.3l-1 1M8.9 11.7l-1 1a3 3 0 0 1-4.3-4.3l1-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
const chemTitle = (label, w) => `${label}: ${w.name}${w.chem ? `, team chemistry (${w.chem}): ${valToGrade(w.base)} plays as ${valToGrade(w.val)}` : ''}`

// ── Team chemistry, shown (owner 12-06: "it's just a bar over two grades"). The rule is lib/auctionCore's (chemOf,
// withChem); everything here is worked out on the phone from the ledger every seat already has. A link is one team
// with two or more different players in a build: a rail under the slots joins them, a line names the team and what
// it's worth, a lifted grade reads "B+ ▸ A-", and a card on the block that would make a link says so before the bid ──
const gradeUp = w => !!w?.chem && valToGrade(w.base) !== valToGrade(w.val)
// a slot's grade; a lifted one shows the card's own grade, then the grade it plays at
const ChemGrade = ({ w }) => (gradeUp(w) ? <><s>{valToGrade(w.base)}</s><u aria-hidden="true">▸</u>{valToGrade(w.val)}</> : valToGrade(w.val))
// a build's links, in slot order: the team, its slots, its players, and the OVR it adds (the links are lifted one at
// a time on the real numbers, so the parts add up to the build's whole gain); up: the slots playing a grade higher
function chemLinks(kit, types, won) {
  const chem = chemOf(won)
  const teams = [...new Set(types.map(t => chem[t]).filter(Boolean))]
  if (!teams.length) return { links: [], total: 0, up: 0 }
  const full = withChem(won), cur = { ...won }
  const base = kit.calcOvr(kit.buildOf(cur))
  let prev = base
  const links = teams.map(team => {
    const slots = types.filter(t => chem[t] === team)
    for (const t of slots) cur[t] = full[t]
    const now = kit.calcOvr(kit.buildOf(cur))
    const l = { team, slots, who: won[slots[0]].name, names: [...new Set(slots.map(t => lastName(won[t].name)))], up: slots.filter(t => gradeUp(full[t])).length, upNames: [...new Set(slots.filter(t => gradeUp(full[t])).map(t => lastName(won[t].name)))], ovr: Math.round((now - prev) * 10) / 10 }
    prev = now
    return l
  })
  return { links, total: Math.round((prev - base) * 10) / 10, up: links.reduce((n, l) => n + l.up, 0) }
}
// the card on the block, for one bidder: the link winning it would make (or join). Only while he has one of its
// slots open, and only with a different player from the same team in a slot this card can't replace
function chemPending(L, vid, lot, types) {
  if (!lot?.team || L.out.includes(vid)) return null
  const won = L.won[vid] ?? {}, open = lotOpen(L, vid, lot), up = lotSlots(lot)
  if (!open.length) return null
  const mates = types.filter(t => !up.includes(t) && won[t]?.team === lot.team && won[t].name !== lot.name)
  if (!mates.length) return null
  return { pend: true, team: lot.team, who: lot.name, slots: types.filter(t => mates.includes(t) || open.includes(t)), open, names: [...new Set(mates.map(t => lastName(won[t].name)))], joins: !!chemOf(won)[mates[0]], n: mates.length + open.length }
}
// a DOUBLE with one slot open takes his other slot if it grades higher: the link that would end with the card in it
// (the last of its teammates gone from the build)
function chemRisk(L, vid, lot, types) {
  if (!lot?.pair || L.out.includes(vid) || lotOpen(L, vid, lot).length !== 1) return null
  const won = L.won[vid] ?? {}, chem = chemOf(won)
  const t = lotSlots(lot).find(x => won[x]), old = won[t]
  if (!old || !chem[t] || old.name === lot.name || lot.team === chem[t]) return null
  const left = new Set(types.filter(x => x !== t && chem[x] === chem[t]).map(x => won[x].name))
  return left.size < 2 ? { team: chem[t], name: lastName(old.name) } : null
}
const pendWorth = p => (p.joins ? 'THIS CARD +1 GRADE' : p.n === 2 ? 'BOTH +1 GRADE' : `ALL ${p.n} +1 GRADE`)
// (a card already at S can't go higher: then the line names who does go up)
const linkWorth = l => (l.up === l.slots.length ? '+1 GRADE EACH' : l.up ? `${l.upNames.join(' + ')} +1 GRADE` : 'ALREADY AT S')
const signed1 = n => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(1)}`
const teamLogo = (kit, l) => (kit.crest ? kit.crest(l.who, l.team) : kit.logo(l.team))

// The rail under a row of slots: each link is a line joining its slots, a tick up into each one. A link the card on
// the block would make is dashed. Two links whose slots interleave take two lanes (the rail's height never changes)
function ChemRail({ types, links, pend = null, className = '' }) {
  const lanes = []
  const list = [...links, ...(pend ? [pend] : [])].map(l => {
    const idx = l.slots.map(t => types.indexOf(t)), a = Math.min(...idx), b = Math.max(...idx)
    // (a card joining a link runs along that link's own lane)
    const same = l.pend && lanes.find(x => x.team === l.team)
    const lane = same ? same.lane : lanes.some(x => x.lane === 0 && a <= x.b && b >= x.a) ? 1 : 0
    lanes.push({ team: l.team, a, b, lane })
    return { ...l, idx, a, b, lane }
  })
  return (
    <span className={`au-rail ${className}`} style={{ '--n': types.length }} aria-hidden="true">
      {list.map(l => (
        <span key={`${l.team}${l.pend ? ':if' : ''}`} className={`au-rail-l${l.pend ? ' is-pend' : ''}`} style={{ gridColumn: `${l.a + 1} / ${l.b + 2}`, '--k': l.b - l.a + 1, '--lane': l.lane }}>
          {l.idx.map(i => <u key={i} style={{ '--i': i - l.a }} />)}
        </span>
      ))}
    </span>
  )
}
// A link, in a line: the team's logo and name, its players, what it's worth
function ChemRow({ kit, l, worth, risk = false }) {
  return (
    <span className={`au-chemrow${l.pend ? ' is-pend' : ''}`}>
      {l.pend && <i className="au-chem-if">IF WON</i>}
      <img src={teamLogo(kit, l)} alt="" draggable={false} />
      <b>{l.team} TEAMMATES</b>
      <span>{l.pend ? `with ${l.names.join(' + ')}` : l.names.join(' + ')}</span>
      <em className={risk ? 'is-risk' : undefined}>{worth ?? (l.pend ? pendWorth(l) : linkWorth(l))}</em>
    </span>
  )
}
// Under the bidder's own slots. With no link it's one line: what chemistry is, or the link the card on the block would
// make. With links: the running total (links, slots up a grade, the OVR they add), then a line a link; a card on the
// block that would make another takes the last line while it's up, so nothing moves during the bidding
function ChemLines({ kit, chem, pend, risk = null }) {
  const { links, total, up } = chem
  if (!links.length) return (
    <div className="au-chemlines">
      {pend
        ? <ChemRow kit={kit} l={pend} />
        : <span className="au-chemhead"><ChemMark size={13} /><b>CHEMISTRY</b><span>TEAMMATES IN ONE BUILD</span><em>+1 GRADE EACH</em></span>}
    </div>
  )
  const at = pend ? links.findIndex(l => l.team === pend.team) : -1
  const rows = !pend ? links : links.map((l, i) => (i === (at >= 0 ? at : links.length - 1) ? pend : l))
  return (
    <div className="au-chemlines">
      <span className="au-chemhead is-on">
        <ChemMark size={13} /><b>CHEMISTRY</b>
        <span>{links.length} LINK{links.length === 1 ? '' : 'S'}, {up} SLOT{up === 1 ? '' : 'S'} UP A GRADE</span>
        <strong>{signed1(total)} OVR</strong>
      </span>
      {rows.map(l => (risk && !l.pend && l.team === risk.team
        ? <ChemRow key={l.team} kit={kit} l={l} risk worth={`ENDS IF ${risk.name} IS REPLACED`} />
        : <ChemRow key={`${l.team}${l.pend ? ':if' : ''}`} kit={kit} l={l} />))}
    </div>
  )
}
// On the block, beside the card's team: whose teammate this is and what the link is worth. The bidder's own link first
// (green); else a rival's, by name (what every seat can already see in his build)
function ChemCue({ mine, rival, rivalP, me }) {
  if (mine) return (
    <span className="au-chemcue">
      <em><ChemMark size={12} />CHEMISTRY</em>
      <b>TEAMMATE OF {mine.names.join(' + ')}</b>
      <em>{pendWorth(mine)}</em>
    </span>
  )
  if (rival && rivalP) return (
    <span className="au-chemcue is-rival">
      <em><ChemMark size={12} />CHEMISTRY FOR</em>
      <b><Name p={rivalP} me={me} /> HAS {rival.names.join(' + ')}</b>
      <em>{pendWorth(rival)}</em>
    </span>
  )
  return null
}

// A rival's bid, live: the amount it went up by pops beside the price (keyed on the bid, so each one plays once)
function useBidFlash(st) {
  const [flash, setFlash] = useState(null)
  const prev = useRef(null)
  const h = st?.stage === 'lot' ? st.high : null
  useEffect(() => {
    if (!h) { prev.current = null; return }
    const p = prev.current
    if (!p || p.amount !== h.amount || p.vid !== h.vid) setFlash({ vid: h.vid, amount: h.amount, up: h.amount - (p?.amount ?? 0), k: `${st.n}:${h.vid}:${h.amount}` })
    prev.current = h
  }, [h?.vid, h?.amount, st?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setFlash(null); prev.current = null }, [st?.n])
  return flash
}

// The end of the auction, one screen from the first card turned to PLAY AGAIN (owner 12-04: no spoiler, no jump).
// The rows sit in their final places from the start, face down, and turn over last place first, the winner last,
// each OVR counting up as it lands. Nothing about where he finished shows until then: the top block holds a "?" in
// the place's own box, the prize line is held, the result toast waits (lib/progress.js holdToast). When the winner's
// row is up, the "?" turns over on his place and the buttons come up where SKIP was. Every box keeps its size the
// whole way, so nothing moves. A tap skips; Reduce Motion, or coming back to it, lands at once
const REVEAL_STEP = 1000, REVEAL_LEAD = 500, REVEAL_TAIL = 650
export const releaseResultToast = code => window.dispatchEvent(new CustomEvent('bap:compete-show', { detail: { code } }))
function AuctionResults({ au, m, kit, mine, intro: intro0, onDone, onHome, onPlayAgain, since }) {
  const { ranked, me } = au
  const n = ranked.length
  const [intro] = useState(intro0)                     // (held: the room's reveal plays once, start to end)
  const [k, setK] = useState(intro ? 0 : n)            // how many rows are face up (from the bottom)
  const [done, setDone] = useState(!intro)
  useEffect(() => {
    if (done) return
    if (k >= n) { const t = setTimeout(() => setDone(true), REVEAL_TAIL); return () => clearTimeout(t) }
    const t = setTimeout(() => {
      const p = ranked[n - 1 - k]
      if (p?.place === 1) { sfx('stamp'); haptic('heavy') } else { sfx('flip'); haptic('light') }
      setK(x => x + 1)
    }, k === 0 ? REVEAL_LEAD : REVEAL_STEP)
    return () => clearTimeout(t)
  }, [k, done]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (done) { releaseResultToast(m.code); onDone() } }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  const skip = () => { if (done) return; sfx('tap'); setK(n); setDone(true) }

  const meR = ranked.find(p => p.vid === mine)
  const [xp, coins] = COMPETE_REWARDS[meR?.place] ?? COMPETE_REWARDS[5]
  const closer = ranked.find(p => p.closer)
  const win = done && meR?.place === 1
  // team chemistry, itemised a build (from the room's own ledger): each link and the OVR it added
  const chemBy = Object.fromEntries(ranked.map(p => [p.vid, p.forfeit ? null : chemLinks(kit, m.types, au.st?.L?.won?.[p.vid] ?? {})]))
  const first = ranked[0], second = ranked.find(p => p !== first && !p.forfeit)
  const firstChem = first && !first.forfeit ? chemBy[first.vid]?.total ?? 0 : 0
  return (
    <div className={`au-end${done ? ' is-done' : ' is-revealing'}${intro ? ' is-intro' : ''}`} onClick={skip}>
      <div className={`au-podium${win ? ' is-win' : ''}`}>
        <span className="au-lbl">FINAL BUILDS, ROOM {m.code}</span>
        <div className="au-podium-row">
          {/* (the place and the line under the name are laid out at their final size from the start, held under the
              "?" and the reveal line, so turning them over moves nothing) */}
          <b className={`au-podium-place${done ? ' is-up' : ''}`} aria-label={done && meR ? `${ord(meR.place)} place` : 'Turning over the builds'}>
            <span className="au-held" aria-hidden={!done}>{meR ? ord(meR.place) : '—'}</span>
            {!done && <span className="au-hold">?</span>}
          </b>
          <span className="au-podium-who">
            <span className="au-podium-name"><NameTag name={me.name} self streak={au.streaks?.[mine]} /></span>
            <span className={`au-podium-ovr${done ? ' is-up' : ''}`}>
              <span className="au-held" aria-hidden={!done}>{meR && <><b>{ovr1(meR.ovr)}</b> OVR, ${meR.left} LEFT{meR.place === 1 ? (ranked.every(p => p === meR || p.vid === meR.vid || p.forfeit) ? ', THE OTHERS LEFT' : ', BEST BUILD IN THE ROOM') : `, OF ${n}`}</>}</span>
              {!done && <span className="au-hold">REVEALING THE BUILDS</span>}
            </span>
          </span>
        </div>
        {meR && <span className={`au-podium-pay gain${done ? ' is-up' : ''}`} aria-hidden={!done}><XpIco /> +{xp} <span className="coin-ico coin-ico--sm" /> +{coins}</span>}
      </div>
      <div className="au-final">
        {ranked.map((p, i) => {
          const up = i >= n - k
          return (
            <div key={p.vid} className={`au-final-row${up ? ' is-up' : ' is-down'}${p.vid === mine && up ? ' is-me' : ''}${p.place === 1 ? ' is-first' : ''}`}>
              <span className="au-final-rank">{p.place === 1 ? <IconTrophy size={18} /> : p.place}</span>
              <span className="au-final-face" aria-hidden={!up}>
                <Pic p={p} me={mine} size={32} />
                <span className="au-final-who">
                  <span className="au-final-name"><Name p={p} me={mine} streak={au.streaks?.[p.vid]} />{p.closer && <i className="au-tag">FILLED FIRST</i>}</span>
                  <span className="au-final-traits">
                    {m.types.map((t, j) => { const w = p.slots[t]; return <i key={t} className={`${w.drawn ? 'is-drawn' : ''}${w.chem ? ' is-chem' : ''}`} style={{ '--g': gradeColor(w.val), '--k': j }} title={`${chemTitle(kit.attrLabel(t), w)}${w.drawn ? ' (the draw)' : ''}`}>{shortLabel(kit.attrLabel(t))} <b><ChemGrade w={w} /></b></i> })}
                  </span>
                  {(chemBy[p.vid]?.links ?? []).map(l => (
                    <span key={l.team} className="au-final-chem" title={l.names.join(' + ')}>
                      <img src={teamLogo(kit, l)} alt="" draggable={false} /><b>{l.team} TEAMMATES</b><em>{signed1(l.ovr)} OVR</em><span>{l.names.join(' + ')}</span>
                    </span>
                  ))}
                </span>
                <span className="au-final-ovr">{p.forfeit ? <b className="is-left">LEFT</b> : <><b>{up && intro ? <RollingNumber value={p.ovr} from={0} format={ovr1} /> : ovr1(p.ovr)}</b><small>OVR, ${p.left}</small></>}</span>
              </span>
              {!up && <span className="au-final-back" aria-hidden="true"><i>?</i></span>}
            </div>
          )
        })}
      </div>
      {/* (the winner's margin beside what his teammates were worth; held with the places until the reveal is done) */}
      {firstChem > 0 && second && <span className="au-fine au-fine--chem au-held" aria-hidden={!done}><ChemMark /><span><Name p={first} me={mine} streak={au.streaks?.[first.vid]} /> won by {ovr1(Math.round((first.ovr - second.ovr) * 10) / 10)} OVR, with {signed1(firstChem)} from team chemistry.</span></span>}
      {closer && <span className="au-fine"><Name p={closer} me={mine} streak={au.streaks?.[closer.vid]} /> filled his build first. The last open slots went to the draw.</span>}
      <div className="cp-actions au-actions">
        {done
          ? <>
              <button className="ag-btn au-end-btn" onClick={() => { sfx('tap'); onPlayAgain() }}>PLAY AGAIN</button>
              <button className="ag-btn ag-btn--ghost au-end-btn" onClick={() => { au.leave(); onHome() }}>HOME</button>
            </>
          : <button className="ag-btn ag-btn--ghost au-end-skip" onClick={e => { e.stopPropagation(); skip() }}>SKIP</button>}
      </div>
      {done && <RatingChangeAfter mode="compete" label="TRAIT AUCTION" since={since} />}
    </div>
  )
}

// a double, in a line: what it does for this bidder's build (both open, one open and what it replaces, or neither)
function dblLine(L, vid, lot, kit) {
  const open = lotOpen(L, vid, lot)
  if (open.length === 2) return 'Fills both slots'
  if (!open.length) return 'Both slots already filled'
  const other = lotSlots(lot).find(t => t !== open[0])
  return `Fills ${kit.attrLabel(open[0])}, takes ${kit.attrLabel(other)} only if it grades higher`
}

// The bidding window, draining: the time left is read once, then CSS runs it
function Drain({ end, total }) {
  const [ms] = useState(() => Math.max(0, end - Date.now()))
  return <i className="is-run" style={{ '--ms': `${ms}ms`, '--from': Math.min(1, ms / total) }} />
}

// The deck: the cards shuffle, then the top one is pulled and turns over on the lot's player
const DECK_MS = 1500
function Deck({ kit, lot, seed }) {
  const backs = useMemo(() => seededShuffle([0, 1, 2, 3], `${seed}:deck:${lot.n}`), [lot.n, seed])
  return (
    <div className="au-deck" aria-hidden="true" style={{ '--deck': `${DECK_MS}ms` }}>
      {backs.map((k, i) => (
        <div key={k} className="au-card" style={{ '--i': i, '--s': i % 2 ? 1 : -1 }}>
          <div className="au-card-in"><CardBack /></div>
        </div>
      ))}
      <div className="au-card is-pull" style={{ '--i': backs.length, '--s': 1 }}>
        <div className="au-card-in">
          <CardBack />
          <div className="au-card-face"><LotCard kit={kit} lot={lot} /></div>
        </div>
      </div>
    </div>
  )
}
const CardBack = () => <div className="au-card-back"><span>BAP</span></div>

// The room's position, drawn from its seed (lib/auctionCore auctionPosFor): before the first card the sport's
// positions run past and land on it, big, with its name under it. About 1.5s; Reduce Motion lands at once, and so
// does a phone that comes in after it's landed. One position (soccer): it just shows
const STEPS = [60, 60, 65, 70, 80, 95, 115, 140, 175, 220]
const reduced = () => { try { return document.documentElement.classList.contains('bap-reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
function PosReveal({ sport, pos, since }) {
  const list = POS_INFO[sport] ?? []
  const target = Math.max(0, list.findIndex(o => o.pos === pos))
  const instant = list.length < 2 || since > 1200 || reduced()
  const start = ((target - STEPS.length) % list.length + list.length) % list.length || 0
  const [i, setI] = useState(instant ? target : start)
  const [landed, setLanded] = useState(instant)
  useEffect(() => {
    if (instant) return
    let k = 0, cur = start, t
    const step = () => {
      if (k >= STEPS.length) { setLanded(true); sfx('flip'); haptic('medium'); return }
      t = setTimeout(() => { cur = (cur + 1) % list.length; setI(cur); sfx('tick'); k++; step() }, STEPS[k])
    }
    step()
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const o = list[i] ?? posInfo(sport, pos)
  return (
    <div className={`au-reveal${landed ? ' is-landed' : ''}`} aria-live="polite" aria-label={landed ? `Position: ${o?.name}` : 'Drawing the position'}>
      <span className="au-lbl">{landed ? 'POSITION' : 'DRAWING THE POSITION'}</span>
      <b className="au-reveal-tag" key={landed ? 'landed' : i}>{o?.tag}</b>
      <small className="au-reveal-name">{landed && o?.name.toUpperCase() !== o?.tag ? o?.name : '\u00a0'}</small>
      {list.length > 1 && <span className="au-reveal-row" aria-hidden="true">{list.map((x, j) => <i key={x.pos} className={j === i ? 'is-on' : ''}>{x.tag}</i>)}</span>}
    </div>
  )
}

// The gavel (public/fx: the hammer and its block, cut from one picture so they line up):
// it winds back, comes down on the block, bounces, and lifts away again
function Gavel() {
  return (
    <span className="gv-swing au-hammer is-hit" aria-hidden="true">
      <img className="gv-block" src="/fx/gavel-block.webp" alt="" draggable={false} />
      <img className="gv-head" src="/fx/gavel-hammer.webp" alt="" draggable={false} />
    </span>
  )
}

// Two bidders under one name (two guests are both "Guest") are told apart by seat: Guest, Guest 2. The paddles, the
// high bid and the results all read the same name for both, and nobody could say whose bid it was (audit 12-15).
// The seats' order is the room's, so every bidder sees the same numbers.
const tellApart = list => {
  const seen = new Map()
  return (list ?? []).map(p => {
    if (!p) return p
    const n = p.name || 'Guest', k = (seen.get(n) ?? 0) + 1
    seen.set(n, k)
    return k > 1 ? { ...p, name: `${n} ${k}` } : p.name ? p : { ...p, name: n }
  })
}
export default function AppAuction({ au: au0, posName, onHome, onPlayAgain }) {
  const au = useMemo(() => {
    if (!au0.match?.players) return au0
    const players = tellApart(au0.match.players)
    if (players.every((p, i) => p === au0.match.players[i])) return au0
    const by = Object.fromEntries(players.map(p => [p.vid, p.name]))
    const fix = p => (p && by[p.vid] && by[p.vid] !== p.name ? { ...p, name: by[p.vid] } : p)
    return { ...au0, match: { ...au0.match, players }, me: fix(au0.me), ranked: (au0.ranked ?? []).map(fix) }
  }, [au0])
  const { kit, match: m, st, me } = au
  const mine = me.vid
  const cheered = useRef(null)
  const [openVid, setOpenVid] = useState(null)
  // the final builds' reveal: once a room, on the results screen itself (AuctionResults)
  const [revealed, setRevealed] = useState(null)
  const resultAt = useRef(null)
  const flash = useBidFlash(st)
  // a rival's bid: his paddle pops and a tick sounds (mine already made its sound on the tap)
  useEffect(() => { if (flash && flash.vid !== mine) { sfx('tick'); haptic('light') } }, [flash?.k]) // eslint-disable-line react-hooks/exhaustive-deps

  // the gavel: a sound when a lot sells, a cheer at the end
  const lastSold = useRef(0)
  useEffect(() => {
    if (st?.stage !== 'sold' || lastSold.current === st.n) return
    lastSold.current = st.n
    // a sale: the sound lands with the gavel's hit (0.44s into its swing)
    const t = setTimeout(() => { if (st.sold?.vid === mine) { sfx('stamp'); haptic('heavy') } else sfx(st.sold ? 'tap' : 'deny') }, st.sold ? 440 : 0)
    return () => clearTimeout(t)
  }, [st?.stage, st?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  // the deck: a shuffle, then the pulled card flips; the auctioneer's calls tick
  const lotN = st?.stage === 'lot' ? st.n : 0
  useEffect(() => {
    if (!lotN) return
    sfx('swap')
    const t = setTimeout(() => sfx('flip'), st?.lot?.known ? 300 : 1500)
    return () => clearTimeout(t)
  }, [lotN]) // eslint-disable-line react-hooks/exhaustive-deps
  const nowCall = st?.stage === 'lot' && m && au.now >= st.t0 + spinOf(st.lot) ? callOf(Math.max(0, lotEnd(st, m) - au.now)) : null
  // the draw: a card turning over for each open slot, then the cheer for whoever's build it was
  const drawN = st?.stage === 'draw' ? st.n : 0
  useEffect(() => {
    if (!drawN) return
    const n = Object.values(st.draw?.cards ?? {}).reduce((k, c) => k + Object.keys(c).length, 0)
    sfx('swap')
    const ts = Array.from({ length: n }, (_, i) => setTimeout(() => sfx('flip'), 700 + i * DRAW_STEP_MS))
    return () => ts.forEach(clearTimeout)
  }, [drawN]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nowCall) { sfx('tick'); haptic('light') } }, [nowCall])
  useEffect(() => {
    // (once the reveal has turned the winner over: AuctionResults)
    if (au.phase !== 'result' || !m || cheered.current === m.code || !au.ranked.length || revealed !== m.code) return
    cheered.current = m.code
    const top = au.ranked[0]
    setTimeout(() => (top.vid === mine ? victory() : victory({ of: top.cos ?? {} })), 150)
  }, [au.phase, m?.code, au.ranked, revealed]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── the queue ──
  if (au.phase === 'queue') {
    const list = [...au.queue].sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
    const seats = tellApart(Array.from({ length: AUCTION_SIZE }, (_, i) => list[i] ?? null))
    const n = Math.min(list.length, AUCTION_SIZE)
    return (
      <>
        <div className="cp-finding ag-pop">
          <span className="cp-pulse" />
          <span className="ag-eyebrow">FINDING AN AUCTION, {posName}</span>
          <b className="cp-count">{n}<i>/{AUCTION_SIZE}</i></b>
          <span className="cp-sub">{n >= AUCTION_SIZE ? 'Starting…' : n < AUCTION_MIN ? 'Waiting for another bidder.' : `Starts in ${Math.max(0, AUCTION_FILL_SECS - au.waited)}s with ${n}, or as soon as a third is in.`}</span>
          <LinkPill link={au.link} onRetry={au.retry} room={`${{ bucket: 'BASKETBALL', soccer: 'SOCCER', baseball: 'BASEBALL' }[kit.sport] ?? 'FOOTBALL'} AUCTION`} />
          <span className="cp-sub cp-sub--room">Friends find you by picking the same sport and position.</span>
        </div>
        <div className="cp-seats au-seats">
          {seats.map((p, i) => (
            <div key={i} className={`cp-seat ent-host${p ? '' : ' is-open'}${p?.vid === mine ? ' is-me' : ''}`}>
              {p && <Entrance key={p.vid} cos={p.cos} />}
              {p ? <Pic p={p} me={mine} /> : <span className="cp-av">?</span>}
              <span className="cp-seat-name">{p ? <Name p={p} me={mine} /> : 'Open seat'}</span>
            </div>
          ))}
        </div>
        <div className="cp-actions">
          {n >= AUCTION_MIN && n < AUCTION_SIZE && <button className="ag-btn" onClick={() => { sfx('tap'); au.fillNow() }}>START WITH {n}</button>}
          <button className="ag-btn ag-btn--ghost" onClick={() => au.leave()}>CANCEL</button>
        </div>
      </>
    )
  }
  if (!m || !st) return null
  const nameOf = vid => m.players.find(p => p.vid === vid)

  // ── the results ──
  if (au.phase === 'result') {
    if (!resultAt.current || resultAt.current.code !== m.code) resultAt.current = { code: m.code, at: Date.now() }
    return <AuctionResults key={m.code} au={au} m={m} kit={kit} mine={mine} intro={revealed !== m.code && au.ranked.length > 0 && !reduced()}
      onDone={() => setRevealed(m.code)} onHome={onHome} onPlayAgain={onPlayAgain} since={resultAt.current.at} />
  }

  const L = st.L
  const lot = st.lot
  const onBlock = st.stage === 'lot' && lot
  const myOpen = openSlots(L, mine, m.types).length
  const here = new Set(au.present.map(p => p.vid))
  const high = st.stage === 'draw' ? null : st.high
  // the slots this card is for (a DOUBLE: two), and my build with team chemistry's lift on it
  const upSlots = onBlock ? lotSlots(lot) : []
  const myWon = withChem(L.won[mine])
  // team chemistry: every bidder's links, and the link the card on the block would make for him (once the card has
  // turned over; nothing a seat can't already see: the builds and the card's team are on every phone)
  const cardUp = onBlock && (lot.known || au.now >= st.t0 + spinOf(lot))
  const chemBy = Object.fromEntries(m.players.map(p => [p.vid, chemLinks(kit, m.types, L.won[p.vid] ?? {})]))
  const pendBy = Object.fromEntries(m.players.map(p => [p.vid, cardUp ? chemPending(L, p.vid, lot, m.types) : null]))
  const rivalPend = m.players.find(p => p.vid !== mine && pendBy[p.vid])

  // the paddles: every bidder in the room, his money and how much of his build is in
  // the paddles: every bidder, his money, and his build as it stands (a grade a slot, the slot on the block ringed),
  // so it's plain who still needs what. Tap another bidder for his five slots in full
  const room = (
    <div className="au-roomwrap">
      <div className="au-room" role="list" aria-label="Bidders">
        {m.players.map(p => {
          const out = L.out.includes(p.vid)
          const full = openSlots(L, p.vid, m.types).length === 0
          const tag = out ? 'LEFT' : full ? 'DONE' : onBlock && st.passed.includes(p.vid) ? 'PASS' : null
          const other = p.vid !== mine
          const Tag = other ? 'button' : 'div'
          const wonC = withChem(L.won[p.vid])
          const popped = flash?.vid === p.vid && st.stage === 'lot'
          return (
            <Tag key={p.vid} role="listitem" {...(other ? { type: 'button', 'aria-expanded': openVid === p.vid, onClick: () => { setOpenVid(v => (v === p.vid ? null : p.vid)); sfx('tap') } } : {})}
              className={`au-paddle${p.vid === mine ? ' is-me' : ''}${high?.vid === p.vid && st.stage !== 'sold' ? ' is-high' : ''}${popped ? ' is-bid' : ''}${out || (!here.has(p.vid) && p.vid !== mine) ? ' is-away' : ''}${openVid === p.vid ? ' is-open' : ''}`}>
              <span className="au-paddle-top">
                <Pic p={p} me={mine} size={22} />
                <span className="au-paddle-name"><Name p={p} me={mine} /></span>
                {popped && <span className="au-paddle-bid" key={flash.k}>BID ${flash.amount}</span>}
                <b className="au-paddle-cash">${L.wallets[p.vid]}</b>
              </span>
              <span className="au-grades" aria-label="Build">
                <span className="au-gchips" style={{ '--n': m.types.length }}>
                  {m.types.map(t => {
                    const w = wonC[t]
                    return <i key={t} className={`${w ? 'is-in' : ''}${onBlock && upSlots.includes(t) ? ' is-up' : ''}${w?.chem ? ' is-chem' : ''}`} style={w ? { '--g': gradeColor(w.val) } : undefined} title={w ? chemTitle(kit.attrLabel(t), w) : kit.attrLabel(t)}>{w ? valToGrade(w.val) : '·'}</i>
                  })}
                  {(chemBy[p.vid].links.length > 0 || pendBy[p.vid]) && <ChemRail types={m.types} links={chemBy[p.vid].links} pend={pendBy[p.vid]} className="is-mini" />}
                </span>
                {tag && <em>{tag}</em>}
              </span>
            </Tag>
          )
        })}
      </div>
      {openVid && nameOf(openVid) && (
        <div className="au-peek" aria-label="His build">
          {m.types.map(t => {
            const w = withChem(L.won[openVid])[t]
            return (
              <span key={t} className={`au-peek-cell${w ? ' is-in' : ''}${onBlock && upSlots.includes(t) ? ' is-up' : ''}${w?.chem ? ' is-chem' : ''}`} style={w ? { '--g': gradeColor(w.val) } : undefined} title={w ? chemTitle(kit.attrLabel(t), w) : undefined}>
                <small>{kit.attrLabel(t)}</small><b>{w ? <ChemGrade w={w} /> : '—'}</b><i>{w ? lastName(w.name) : 'OPEN'}</i>
              </span>
            )
          })}
          {(chemBy[openVid]?.links.length > 0 || pendBy[openVid]) && (
            <span className="au-peek-chem">
              <ChemRail types={m.types} links={chemBy[openVid].links} pend={pendBy[openVid]} />
              {chemBy[openVid].links.map(l => <ChemRow key={l.team} kit={kit} l={l} worth={`${signed1(l.ovr)} OVR`} />)}
              {/* (the link the card on the block would make him: its line only when he has none; else the dashed rail) */}
              {pendBy[openVid] && !chemBy[openVid].links.length && <ChemRow kit={kit} l={pendBy[openVid]} />}
            </span>
          )}
        </div>
      )}
    </div>
  )

  // the build strip: the five slots, what's in them and what it cost
  const mySlots = (
    <div className="au-mine">
      <div className="au-mine-head">
        <span className="au-mine-who"><NameTag name={me.name} self /></span>
        <span className="au-mine-cash"><b>${L.wallets[mine]}</b> LEFT{myOpen ? <>, MAX BID <b>${maxBid(L, mine, m.types)}</b></> : ', BUILD DONE'}</span>
      </div>
      <div className="au-strip">
        {m.types.map(t => {
          const w = myWon[t]
          const up = onBlock && upSlots.includes(t) && (!w || (!!lot.pair && lotOpen(L, mine, lot).length === 1))
          return (
            <div key={t} className={`au-cell${w ? ' is-in' : ''}${w?.drawn ? ' is-drawn' : ''}${up ? ' is-up' : ''}${w?.chem ? ' is-chem' : ''}`} style={w ? { '--g': gradeColor(w.val) } : undefined} title={w ? chemTitle(kit.attrLabel(t), w) : kit.attrLabel(t)}>
              <span className="au-cell-t">{shortLabel(kit.attrLabel(t))}</span>
              <b className="au-cell-g">{w ? <ChemGrade w={w} /> : '—'}</b>
              <span className="au-cell-n">{w && up ? 'IF BETTER' : w ? lastName(w.name) : up ? 'UP NOW' : 'OPEN'}</span>
              <span className="au-cell-p">{w ? (w.drawn ? 'DRAW' : w.dbl && !w.price ? 'DBL' : `$${w.price}`) : ''}</span>
            </div>
          )
        })}
      </div>
      <ChemRail types={m.types} links={chemBy[mine].links} pend={pendBy[mine]} />
      <ChemLines kit={kit} chem={chemBy[mine]} pend={pendBy[mine]} risk={cardUp ? chemRisk(L, mine, lot, m.types) : null} />
    </div>
  )

  const top = (label) => (
    <div className="au-top">
      <span className="au-lbl">{label}</span>
      <LiveLeaveButton />
    </div>
  )

  // ── the draw: one bidder filled his build; every other bidder's open slots get a random card each. His build
  // small up top; the rest of the room's builds are the show, their bought cards face up and the draw turning over ──
  if (st.stage === 'draw' && st.draw) {
    const by = nameOf(st.draw.by)
    const face = (t, c, extra) => {
      const src = kit.photo(c.name, c.team)
      return (
        <span className="au-dcard-face">
          <small>{shortLabel(kit.attrLabel(t))}</small>
          <span className="au-dcard-pic">{src ? <img src={src} alt="" draggable={false} /> : <img className="is-logo" src={kit.crest ? kit.crest(c.name, c.team) : kit.logo(c.team)} alt="" draggable={false} />}</span>
          <b>{valToGrade(c.val)}</b>
          <i>{lastName(c.name)}</i>
          {extra}
        </span>
      )
    }
    let k = 0
    const rest = m.players.filter(p => p.vid !== st.draw.by && !L.out.includes(p.vid))
    return (
      <div className="au-floor is-draw">
        {top(`ROOM ${m.code}, THE DRAW`)}
        <div className="au-draw ag-pop">
          <div className="au-draw-top">
            <span className="au-draw-head">{by ? <Name p={by} me={mine} /> : 'A bidder'} filled his build</span>
            <span className="au-draw-chips" aria-label="His build">
              {m.types.map(t => { const w = L.won[st.draw.by]?.[t]; return <i key={t} style={{ '--g': gradeColor(w?.val ?? 0) }}>{shortLabel(kit.attrLabel(t))} <b>{w ? valToGrade(w.val) : '–'}</b></i> })}
            </span>
          </div>
          <span className="au-draw-sub">{rest.length > 1 ? 'Everyone else' : 'The rest of the room'}: every open slot gets a random card</span>
          <div className="au-draw-rows">
            {rest.map(p => {
              const got = st.draw.cards[p.vid] ?? {}
              const n = Object.keys(got).length
              return (
                <div key={p.vid} className={`au-draw-row${p.vid === mine ? ' is-me' : ''}`}>
                  <span className="au-draw-who"><Pic p={p} me={mine} size={24} /><Name p={p} me={mine} /><small>{n ? `${n} FROM THE DRAW` : 'BUILD FULL'}, ${L.wallets[p.vid]} LEFT</small></span>
                  <span className="au-draw-cards">
                    {m.types.map(t => {
                      const wc = withChem(L.won[p.vid])
                      const c = got[t] && wc[t]?.name === got[t].name ? wc[t] : got[t]
                      const w = wc[t]
                      if (c) {
                        const at = 700 + (k++) * DRAW_STEP_MS
                        return (
                          <span key={t} className="au-dcard is-dealt" style={{ '--at': `${at}ms`, '--g': gradeColor(c.val), '--tc': kit.teamColor(c.team, c.name) }}>
                            <span className="au-dcard-in"><span className="au-dcard-back"><span>?</span></span>{face(t, c, <em>DRAW</em>)}</span>
                          </span>
                        )
                      }
                      return w ? (
                        <span key={t} className="au-dcard is-bought" style={{ '--g': gradeColor(w.val), '--tc': kit.teamColor(w.team, w.name) }}>
                          <span className="au-dcard-in">{face(t, w, <em>${w.price}</em>)}</span>
                        </span>
                      ) : <span key={t} className="au-dcard is-empty" />
                    })}
                  </span>
                  {/* (his links, the drawn cards counted: shown once his last card has turned over) */}
                  {(() => {
                    const chem = chemLinks(kit, m.types, { ...got, ...L.won[p.vid] })
                    return chem.links.length > 0 && (
                      <span className="au-draw-chem" style={{ '--at': `${n ? 700 + k * DRAW_STEP_MS + 300 : 0}ms` }}>
                        <ChemRail types={m.types} links={chem.links} />
                        {chem.links.map(l => <ChemRow key={l.team} kit={kit} l={l} worth={`${linkWorth(l)}, ${signed1(l.ovr)} OVR`} />)}
                      </span>
                    )
                  })()}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // ── the floor ──
  const bidEnd = lotEnd(st, m)
  const spinning = st.stage === 'lot' && au.now < st.t0 + spinOf(lot)
  const bidding = st.stage === 'lot' && !spinning
  const left = bidding ? Math.max(0, bidEnd - au.now) : 0
  const call = bidding ? callOf(left) : null
  const total = (st.last ? (m.reset ?? RESET_SECS) : m.bidSecs) * 1000
  const highP = high && nameOf(high.vid)
  const myMax = lot ? maxBidLot(L, mine, m.types, lot) : 0
  const mayBid = lot && canBidLot(L, mine, m.types, lot)
  const passed = st.passed.includes(mine)
  const nextBid = minNext(high)
  // a bigger step when you want it: three over the high bid, if you can afford it
  const jumpBid = (high?.amount ?? 0) + 3 <= myMax ? (high?.amount ?? 0) + 3 : null
  const soldTo = st.sold && nameOf(st.sold.vid)
  const sold = st.stage === 'sold'
  // the grade turns over at the gavel, sold or not; a card back from the deck is already face up
  const shown = !!lot && (sold || lot.known) && lot.val != null
  const myDone = myOpen === 0
  // the cards that went back in the deck unsold, face up: what could still come back
  const state = sold ? (st.sold ? 'sold' : 'pass') : call ?? (bidding ? 'open' : 'wait')

  let act
  const note = (txt, cls = '') => <div className={`au-act au-act--note${cls}`}><span>{txt}</span></div>
  if (!lot || st.stage === 'wait') act = note(`Everyone has $${BUDGET}. ${m.types.length} slots to fill`)
  else if (sold) act = note(myDone ? 'Build done' : st.sold ? 'Next card coming up' : 'Back in the deck. Next card coming up')
  else if (!mayBid) act = note(lotOpen(L, mine, lot).length ? 'Out of money for this one' : lot.pair ? 'Both slots filled. Watching this one' : `${kit.attrLabel(lot.trait)} filled. Watching this one`)
  else if (spinning) act = note(lot.known ? 'Back up, grade showing. Bidding opens' : 'Bidding opens when the card turns')
  else if (high?.vid === mine) act = note(`Holding at $${high.amount}`, ' is-lead')
  else if (passed) act = note('Out on this one')
  else if (nextBid > myMax) act = note(`Can't top $${high?.amount}. Max bid $${myMax}`)
  else act = (
    <div className={`au-act au-bids${jumpBid ? ' has-jump' : ''}`}>
      <button className="au-pass" onClick={() => { au.pass(); sfx('tap') }}>PASS</button>
      <button className="au-bid" onClick={() => { if (au.bid(nextBid)) { sfx('tap'); haptic('light') } }}>
        <small>{high ? 'BID' : 'OPEN AT'}</small><b>${nextBid}</b>
      </button>
      {jumpBid && (
        <button className="au-bid au-bid--jump" onClick={() => { if (au.bid(jumpBid)) { sfx('tap'); haptic('medium') } }}>
          <small>JUMP +3</small><b>${jumpBid}</b>
        </button>
      )}
    </div>
  )

  return (
    <div className={`au-floor is-${state}`} data-lot={st.n || 0}>
      {top('')}
      <div className="au-main">
        <div className={`au-block is-${state}`}>
          {lot ? (
            <div className={`au-lot${spinning && !lot.known ? ' is-pulling' : ''}`} key={lot.n} style={{ '--deck': `${DECK_MS}ms` }}>
              <div className={`au-lot-card${lot.pair && !(spinning && !lot.known) ? ' is-pair' : ''}`}>
                <span className={`au-lot-n${lot.pair ? ' is-double' : ''}`}>CARD {st.n || 1}{lot.pair && <b>2 FOR 1</b>}</span>
                {spinning && !lot.known
                  ? <Deck kit={kit} lot={lot} seed={m.seed} />
                  : lot.pair
                    // (a DOUBLE, owner 12-04: the pulled card splits in two, one card a slot, side by side and tipped
                    // apart. Each names its slot under it and carries its own grade in the corner, face down until the
                    // gavel and then turning over one after the other; SOLD lands across both, clear of the tags)
                    ? <div className={`au-dbl-pair${shown ? ' is-open' : ''}${lot.known ? ' is-known' : ''}`} key={`d${lot.n}`}>
                        {[[lot.trait, lot.val], [lot.pair.trait, lot.pair.val]].map(([tr, v], i) => (
                          <div key={tr} className={`au-dbl-card is-${i ? 'b' : 'a'}`} style={v != null ? { '--g': gradeColor(v) } : undefined}>
                            <div className="au-dbl-in">
                              <LotCard kit={kit} lot={{ ...lot, pair: null, val: v }} shown={shown} />
                              <span className="au-dbl-g" aria-label={shown && v != null ? `${kit.attrLabel(tr)} grade ${valToGrade(v)}` : `${kit.attrLabel(tr)} grade hidden`}>
                                <span className="au-dbl-g-in">
                                  <i className="au-dbl-g-back">?</i>
                                  {shown && v != null && <i className="au-dbl-g-face">{valToGrade(v)}</i>}
                                </span>
                              </span>
                            </div>
                            <span className="au-dbl-tag">{kit.attrLabel(tr)}</span>
                          </div>
                        ))}
                      </div>
                    : <div className="au-card au-card--lot"><div className="au-card-face"><LotCard kit={kit} lot={lot} shown={shown} /></div></div>}
                {sold && <span className={`au-stamp${st.sold ? '' : ' is-pass'}`} key={`s${st.n}`}>{st.sold ? 'SOLD' : 'NO BIDS'}</span>}
              </div>
              <div className="au-lot-info">
                {lot.pair && <span className="au-lot-dbl">DOUBLE: TWO SLOTS, ONE PRICE</span>}
                <b className={`au-lot-trait${lot.pair ? ' is-double' : ''}`}>{lot.pair ? <>{kit.attrLabel(lot.trait)}<i> + </i>{kit.attrLabel(lot.pair.trait)}</> : kit.attrLabel(lot.trait)}</b>
                {lot.pair
                  ? !sold && <span className="au-lot-covers">{dblLine(L, mine, lot, kit)}</span>
                  : kit.slotTraits(lot.trait, lot.name).length > 1 && <span className="au-lot-covers">{kit.slotTraits(lot.trait, lot.name).join(', ')}</span>}
                <div className="au-lot-foot">
                  <span className="au-lot-team"><img src={kit.crest ? kit.crest(lot.name, lot.team) : kit.logo(lot.team)} alt={lot.team} /></span>
                  {!sold && <ChemCue mine={pendBy[mine]} rival={rivalPend && pendBy[rivalPend.vid]} rivalP={rivalPend} me={mine} />}
                  {/* (a double's grades are on its two cards) */}
                  {!lot.pair && (
                    <div className={`au-grade${shown ? ' is-open' : ''}${lot.known ? ' is-known' : ''}`} aria-label={shown ? `Grade ${valToGrade(lot.val)}` : 'Grade hidden'}>
                      <div className="au-grade-in">
                        <span className="au-grade-back"><small>GRADE</small>?</span>
                        {shown && <span className="au-grade-face" style={{ '--g': gradeColor(lot.val) }}><small>GRADE</small>{valToGrade(lot.val)}</span>}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <PosReveal sport={kit.sport} pos={m.pos} since={au.now - st.t0} />
          )}
          {(st.stage === 'lot' || sold) && (
            <div className="au-board">
              <div className="au-board-bid">
                <span className="au-lbl">{sold ? (st.sold ? 'SOLD FOR' : 'NO BIDS') : high ? 'HIGH BID' : 'OPENING BID'}</span>
                <b className={`au-amt${sold && !st.sold ? ' is-none' : ''}`}>{sold && !st.sold ? '—' : <>${sold ? <RollingNumber value={st.sold.amount} /> : high ? <RollingNumber value={high.amount} /> : 1}</>}{!sold && flash && flash.up > 0 && <span className="au-amt-up" key={flash.k}>+{flash.up}</span>}</b>
                <span className="au-holder">{sold
                  ? (st.sold ? (soldTo ? <><Pic p={soldTo} me={mine} size={20} /><Name p={soldTo} me={mine} /></> : '—') : 'Back in the deck')
                  : highP ? <span className="au-holder-in is-flash" key={flash?.k ?? 'h'}><Pic p={highP} me={mine} size={20} /><Name p={highP} me={mine} /></span> : 'No bids yet'}</span>
              </div>
              <div className="au-board-clock" key={sold ? `g${st.n}` : call ?? 'clock'}>
                {sold
                  ? (st.sold ? <Gavel key={st.n} /> : null)
                  : call
                    ? <><span className="au-lbl">GOING</span><b className={`au-call is-${call}`}>{call === 'once' ? 'ONCE' : 'TWICE'}</b></>
                    : <><span className="au-lbl">CLOCK</span><b className={`au-call${bidding ? '' : ' is-idle'}`}>{bidding ? Math.ceil(left / 1000) : m.bidSecs}</b></>}
              </div>
              <div className="au-bar" style={{ '--once': `${Math.min(100, 4000 / total * 100)}%`, '--twice': `${Math.min(100, 2000 / total * 100)}%` }}>
                {bidding ? <Drain key={`${st.n}:${st.last}`} end={bidEnd} total={total} /> : <i className={sold ? 'is-out' : ''} />}
              </div>
            </div>
          )}
        </div>
        {act}
      </div>

      <div className="au-side">
        {room}
        {/* (not while the position's being drawn: its five slots would give it away) */}
        {lot || st.n > 0 ? mySlots : null}
      </div>
    </div>
  )
}
