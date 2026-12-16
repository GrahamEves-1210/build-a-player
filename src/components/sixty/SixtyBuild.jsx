// SIXTY FEET, the build: each player builds a BATTER card and a PITCHER card (nine traits each, the baseball build's
// own) on the 4:00 clock, both from his own seeded spins so the room can replay them (lib/sixty/core.js dealSpin and
// legalSlotsOrdered). It is the baseball build screen itself: SpinScreen (its seedPlan deals through core's dealSpin),
// the Silhouette, and on a phone the drop-down spin (AppBuildTray DropBar / DropSheet), with two tabs over it.
//   A pitch slot only takes a pitcher who throws that pitch: the wheel only lands on players who can fill an open slot
//   (the solo build's spinPool rule), and a pitch he doesn't throw says DOESN'T THROW IT on its slot.
//   A tab can't change mid-spin (the spin in hand is this card's: it's placed, then the other card).
//   Out of time: what's in goes in. An empty trait plays as a free agent (C), an empty pitch slot is a pitch he doesn't
//   throw (core.js cleanSide).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SpinScreen from '../SpinScreen'
import Silhouette from '../Silhouette'
import { useDropMode, useDropSheet, DropBar, DropSheet } from '../app/AppBuildTray'
import { IS_APP, APP_LOOK } from '../../lib/platform'
import { dealSpin, sixtyRespinSeed } from '../../lib/sixty/core.js'
import { hasTrait } from '../../data/mlb-attrs'
import { valToGrade } from '../../utils/simulation'
import { spectrumColor } from '../../lib/gradeColors'
import { sfx, haptic } from '../../lib/juice'
import { IconClose, IconCheck } from '../app/icons'
import { NameTag } from '../app/NameTag'

const SIDES = [['bat', 'BATTER'], ['pit', 'PITCHER']]
const blank = types => Object.fromEntries(types.map(t => [t, null]))
const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const filledOf = (b, types) => types.filter(t => b?.[t]).length

// the clock, in whole seconds left (null without one)
function useClock(endsAt) {
  const left = () => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null)
  const [n, setN] = useState(left)
  useEffect(() => {
    if (!endsAt) return
    const id = setInterval(() => setN(left()), 500)
    return () => clearInterval(id)
  }, [endsAt]) // eslint-disable-line react-hooks/exhaustive-deps
  return n
}

/**
 * kit:     BaseballApp's build pieces (pools, types, cats, attr, logoDir, teams, teamSub, playerSub, kitNick, ovr)
 * seeds:   { bat, pit } this seat's seeds (core sixtySeed)
 * me/opp:  { name, uid?, cos?, self? } ; oppN: the opponent's progress (0-18), oppDone
 * endsAt:  the build clock's end (ms)
 * onProgress(cards, done)  every change (the room's `card` messages)
 * onDone(cards)            both cards in and PLAY BALL, or the clock ran out
 */
export default function SixtyBuild({ kit, seeds, me, opp, oppN = 0, oppDone = false, endsAt, practice = false, locked = false, onProgress, onDone, onLeave }) {
  const [side, setSide] = useState('bat')
  const [builds, setBuilds] = useState(() => ({ bat: blank(kit.types.bat), pit: blank(kit.types.pit) }))
  const [saved, setSaved] = useState({ bat: null, pit: null })
  const [cats, setCats] = useState(() => ({ bat: kit.cats.bat[0].id, pit: kit.cats.pit[0].id }))
  const [phase, setPhase] = useState('idle')
  const [drag, setDrag] = useState(null)
  const [resetKey, setResetKey] = useState(0)
  const [note, setNote] = useState('')
  const dragRef = useRef(null); dragRef.current = drag
  const sideRef = useRef(side); sideRef.current = side

  const types = kit.types[side]
  const build = builds[side]
  const n = { bat: filledOf(builds.bat, kit.types.bat), pit: filledOf(builds.pit, kit.types.pit) }
  const of = kit.types.bat.length + kit.types.pit.length
  const complete = { bat: n.bat === kit.types.bat.length, pit: n.pit === kit.types.pit.length }
  const allIn = complete.bat && complete.pit

  // the wheel: this card's players who can fill an open slot (a pitch slot: only a pitcher who throws it)
  const openKey = types.filter(t => !build[t]).join(',')
  const pool = useMemo(() => {
    const open = openKey ? openKey.split(',') : []
    const all = kit.pools[side]
    if (!open.length) return all
    const can = all.filter(p => open.some(t => hasTrait(p, t)))
    return can.length ? can : all
  }, [kit, side, openKey])
  const byKey = useMemo(() => new Map(kit.pools[side].map(p => [`${p.name}|${p.team}`, p])), [kit, side])
  // the seeded plan: every deal is core.js dealSpin's (the room replays it), the player shown as the wheel's own card
  const seed = seeds[side]
  const nextSpin = useCallback(() => 1 + Math.max(-1, ...Object.values(builds[sideRef.current] || {}).filter(Boolean).map(c => (Number.isInteger(c.spin?.i) ? c.spin.i : -1))), [builds])
  const plan = useMemo(() => {
    const open = openKey ? openKey.split(',') : []
    return {
      seed, respinSeed: sixtyRespinSeed(seed), separateRespins: true, getStart: nextSpin, onSpin: () => {},
      deal: ({ i, free, draw }) => {
        const how = free ? 'tr' : draw > 0 ? 'pr' : 'spin'
        const d = free ? Math.min(1, draw) : draw > 0 ? 1 : 0
        const r = dealSpin({ seed, side, i, open, how, d })
        return r ? { team: r.team, player: byKey.get(`${r.player.name}|${r.player.team}`) ?? r.player } : null
      },
    }
  }, [seed, side, openKey, byKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // tell the room (and the opponent's count) as the cards fill
  useEffect(() => { onProgress?.(builds, false) }, [builds]) // eslint-disable-line react-hooks/exhaustive-deps

  // the clock: out of time, what's in goes in
  const left = useClock(endsAt)
  const sent = useRef(false)
  const finish = useCallback(() => {
    if (sent.current) return
    sent.current = true
    onDone?.(builds)
  }, [builds, onDone])
  useEffect(() => { if (left === 0 && !locked) finish() }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  const urgent = left != null && left <= 20

  const place = useCallback(chip => {
    const s = sideRef.current
    setBuilds(prev => (prev[s][chip.type] ? prev : { ...prev, [s]: { ...prev[s], [chip.type]: chip } }))
    setResetKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.querySelector('.game-page-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  const onDrop = useCallback(() => { const d = dragRef.current; if (d) place(d); setDrag(null) }, [place])

  const pick = s => {
    if (s === side) return
    if (phase !== 'idle') { sfx('deny'); haptic('light'); setNote(`Place ${saved[side]?.selectedQB?.name ?? 'the player'} first`); setTimeout(() => setNote(''), 2200); return }
    sfx('tap'); haptic('light'); setSide(s); setDrag(null)
  }
  // one card done: on to the other
  const was = useRef(complete)
  useEffect(() => {
    const now = complete
    if (now[side] && !was.current[side]) {
      sfx('complete'); haptic('success')
      const other = side === 'bat' ? 'pit' : 'bat'
      if (!now[other]) setTimeout(() => setSide(other), 700)
    }
    was.current = now
  }, [complete.bat, complete.pit]) // eslint-disable-line react-hooks/exhaustive-deps

  const drop = useDropMode(IS_APP || APP_LOOK)
  const [dropOpen, setDropOpen] = useDropSheet(drop, build, types, resetKey)
  const ovr = s => (filledOf(builds[s], kit.types[s]) ? kit.ovr(builds[s], kit.types[s], s) : null)
  const oppName = opp?.name || 'Guest'

  return (
    <div className="sxb">
      <div className="game-page-scroll">
        <div className={`cp-hud sxb-hud${urgent ? ' is-urgent' : ''}`} role="status">
          <span className="sxb-clock" aria-label="Build clock"><small>BUILD</small><b>{left != null ? fmt(left) : '–'}</b></span>
          <span className="sxb-tabs" role="tablist" aria-label="Card">
            {SIDES.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={side === k} className={`sxb-tab${side === k ? ' is-on' : ''}${complete[k] ? ' is-done' : ''}`} onClick={() => pick(k)}>
                <b>{label}</b><small>{complete[k] ? <><IconCheck size={12} /> IN</> : `${n[k]}/${kit.types[k].length}`}</small>
              </button>
            ))}
          </span>
          <span className="sxb-opp" title={oppName}>
            <small className="sxb-opp-name">{opp?.bot ? 'CPU' : <NameTag name={oppName} uid={opp?.uid ?? null} cos={opp?.cos ?? null} plate={false} link={false} />}</small>
            <b>{oppDone ? 'IN' : `${oppN}/${of}`}</b>
          </span>
          <button className="sxb-leave" onClick={() => { sfx('back'); onLeave?.() }} aria-label={practice ? 'Leave practice' : 'Leave the game'}><IconClose size={15} /></button>
        </div>
        {note && <div className="sxb-note" role="alert">{note}</div>}
        {drop && <DropBar open={dropOpen} setOpen={setDropOpen} build={build} types={types} attrMap={kit.attr} waiting={saved[side]?.selectedQB?.name ?? null} complete={complete[side]} />}
        <main className={`game-layout sxb-layout ${drop ? 'mobile-build ag-drop' : 'mobile-build'}`}>
          {(el => (drop ? <DropSheet open={dropOpen} setOpen={setDropOpen}>{el}</DropSheet> : el))(
            <SpinScreen
              key={`sx-${side}`}
              build={build}
              activeDrag={drag}
              onDragStart={setDrag}
              onDragEnd={() => setDrag(null)}
              activeCategory={cats[side]}
              resetKey={resetKey}
              onChipTap={place}
              types={types}
              qbPool={pool}
              savedResult={saved[side]}
              onSaveResult={r => setSaved(v => ({ ...v, [sideRef.current]: r }))}
              onPhaseChange={setPhase}
              gameKey={side}
              onReset={undefined}
              adsDisabled
              isVersusMode
              seedPlan={plan}
              noPitchNote
              isBaseball
              baseballPos={side}
              getPlayerSub={kit.playerSub}
              attrMap={kit.attr}
              categoriesData={kit.cats[side]}
              teamsPool={kit.teams}
              teamLabel="TEAM"
              getTeamSub={kit.teamSub}
              logoDir={kit.logoDir}
              playerLabel={side === 'pit' ? 'PITCHER' : 'BATTER'}
              headshotsMap={{}}
              headshotsDir={`${kit.headshotBase}/`}
              headshotFallback={() => null}
            />,
          )}
          <Silhouette
            key={`sil-${side}`}
            isBaseball
            baseballPos={side}
            build={build}
            activeDrag={drag}
            onDrop={onDrop}
            activeCategory={cats[side]}
            onCategoryChange={id => setCats(c => ({ ...c, [side]: id }))}
            types={types}
            onReset={undefined}
            attrMap={kit.attr}
            categoriesData={kit.cats[side]}
            logoDir={kit.logoDir}
            kitNick={kit.kitNick}
          />
          <div className="right-panel-wrap sxb-side">
            <CardsPanel kit={kit} builds={builds} side={side} ovr={ovr} onPick={pick} />
          </div>
        </main>
        <div className="sxb-foot">
          {allIn
            ? locked
              ? <div className="sxb-wait"><b>CARDS IN</b><small>{oppDone ? 'FIRST PITCH COMING' : `WAITING ON ${oppName.toUpperCase()}`}</small></div>
              : <button className="ag-btn btl-btn btl-go sxb-go" onClick={() => { sfx('lock'); haptic('medium'); finish() }}>PLAY BALL</button>
            : <p className="sxb-tip">{side === 'pit' ? 'A pitch slot only takes a pitcher who throws it.' : `${me?.name || 'Guest'}'s batter is the whole lineup, and the defence behind his pitcher.`}</p>}
        </div>
      </div>
    </div>
  )
}

// Both cards at a glance (the desktop's right column; on a phone, under the player): OVR and every grade
function CardsPanel({ kit, builds, side, ovr, onPick }) {
  return (
    <aside className="sxb-cards" aria-label="Both cards">
      {SIDES.map(([k, label]) => {
        const b = builds[k], v = ovr(k)
        return (
          <button key={k} className={`sxb-card${side === k ? ' is-on' : ''}`} onClick={() => onPick(k)}>
            <span className="sxb-card-head"><b>{label}</b><span className="sxb-card-ovr">{v ?? '–'}<small>OVR</small></span></span>
            <span className="sxb-card-grades">
              {kit.types[k].map(t => (
                <span key={t} className={`sxb-g${b[t] ? ' is-in' : ''}`}>
                  <small>{kit.attr[t]?.shortLabel ?? t}</small>
                  <b style={b[t] ? { color: spectrumColor(b[t].val) } : undefined}>{b[t] ? valToGrade(b[t].val) : ''}</b>
                </span>
              ))}
            </span>
          </button>
        )
      })}
    </aside>
  )
}
