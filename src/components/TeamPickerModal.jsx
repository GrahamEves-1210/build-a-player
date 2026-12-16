import { rampNoLeftRail } from '../lib/ads'
import { useRef, useEffect, useLayoutEffect, useMemo, useCallback, useState } from 'react'
import { NFL_TEAMS } from '../data/nfl-teams'
import { useTapGuard } from '../lib/tapGuard'
import { teamSpinSig, readTeamSpin, dealTeamSpin } from '../lib/teamSpin'

const ITEM_H  = 44
const CENTER  = 2
const IDLE_MS = 1200
const FAST_MS = 36

// target: the team the spin was dealt when it started (lib/teamSpin.js): the wheel comes to rest on it
function SlotReel({ items, spinning, idle, onStop, target = null }) {
  const COPIES = useMemo(() => {
    const loopH  = items.length * ITEM_H
    const needed = Math.ceil(14000 / Math.max(loopH, 1))
    return Math.max(3, Math.min(needed, Math.ceil(99 / Math.max(items.length, 1))))
  }, [items])

  const allItems   = useMemo(() => Array.from({ length: COPIES }, () => items).flat(), [items, COPIES])
  const initOffset = useMemo(() => Math.floor(COPIES / 2) * items.length * ITEM_H + CENTER * ITEM_H, [COPIES, items])

  const posRef       = useRef(initOffset)
  const trackRef     = useRef(null)
  const rafRef       = useRef(null)
  const stopRef      = useRef(null)
  const prevItemsRef = useRef(items)
  const onStopRef    = useRef(onStop)
  onStopRef.current  = onStop

  useLayoutEffect(() => {
    if (trackRef.current)
      trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
  })

  useEffect(() => {
    cancelAnimationFrame(rafRef.current)
    clearTimeout(stopRef.current)

    const itemsChanged = prevItemsRef.current !== items
    prevItemsRef.current = items

    if (itemsChanged) {
      posRef.current = initOffset
      if (trackRef.current) {
        trackRef.current.style.transition = 'none'
        trackRef.current.style.transform  = `translate3d(0,${-(initOffset - CENTER * ITEM_H)}px,0)`
      }
      if (!spinning && !idle) return
    }

    const loopH = items.length * ITEM_H
    const wrap  = () => { if (posRef.current >= initOffset + loopH) posRef.current -= loopH }

    if (spinning && target) {
      // the same speed curve as before, run by distance so it always stops on `target`
      const duration = 2100
      const KICK = 0.45
      const area = KICK + (1 - KICK) * 0.5
      const len = items.length
      const start = posRef.current
      let end = Math.ceil((start + (ITEM_H / FAST_MS) * duration * area) / ITEM_H)
      for (let n = 0; n < len && items[((end % len) + len) % len]?.short !== target.short; n++) end++
      const dist = end * ITEM_H - start
      const ease = t => {
        if (t < KICK) return t / area
        const u = (t - KICK) / (1 - KICK)
        return (KICK + (1 - KICK) * (u - u * u * u + (u * u * u * u) / 2)) / area
      }
      const startTime = performance.now()
      if (trackRef.current) trackRef.current.style.transition = 'none'
      const frame = now => {
        const t = Math.min((now - startTime) / duration, 1)
        let pos = start + dist * ease(t)
        const over = pos - initOffset - loopH
        if (over >= 0) pos -= Math.ceil((over + 1) / loopH) * loopH
        posRef.current = pos
        if (trackRef.current) trackRef.current.style.transform = `translate3d(0,${-(pos - CENTER * ITEM_H)}px,0)`
        if (t < 1) { rafRef.current = requestAnimationFrame(frame); return }
        stopRef.current = setTimeout(() => {
          const idx = Math.round(posRef.current / ITEM_H)
          if (onStopRef.current) onStopRef.current(items[((idx % len) + len) % len])
        }, 150)
      }
      rafRef.current = requestAnimationFrame(frame)

    } else if (spinning) {
      const duration  = 1900 + Math.random() * 400
      const startTime = performance.now()
      const MAX_VEL   = ITEM_H / FAST_MS
      let lastFrame   = startTime

      if (trackRef.current) trackRef.current.style.transition = 'none'

      const frame = (now) => {
        const elapsed = now - startTime
        const t       = Math.min(elapsed / duration, 1.0)
        const KICK    = 0.45
        const t2      = t < KICK ? 0 : (t - KICK) / (1 - KICK)
        const eased   = t2 * t2 * (3 - 2 * t2)
        const vel     = MAX_VEL * (1 - eased)
        const dt      = Math.min(now - lastFrame, 50)
        lastFrame = now
        posRef.current += vel * dt
        wrap()
        if (trackRef.current)
          trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`

        if (t >= 1.0) {
          const snapped  = Math.round(posRef.current / ITEM_H) * ITEM_H
          posRef.current = snapped
          if (trackRef.current) {
            trackRef.current.style.transition = 'transform 140ms cubic-bezier(0.25,0.46,0.45,0.94)'
            trackRef.current.style.transform  = `translate3d(0,${-(snapped - CENTER * ITEM_H)}px,0)`
          }
          stopRef.current = setTimeout(() => {
            if (trackRef.current) trackRef.current.style.transition = 'none'
            const idx    = Math.round(snapped / ITEM_H)
            const winner = items[((idx % items.length) + items.length) % items.length]
            if (onStopRef.current) onStopRef.current(winner)
          }, 150)
        } else {
          rafRef.current = requestAnimationFrame(frame)
        }
      }

      rafRef.current = requestAnimationFrame(frame)

    } else if (idle) {
      const VEL     = ITEM_H / IDLE_MS
      let lastFrame = performance.now()

      const frame = (now) => {
        const dt  = Math.min(now - lastFrame, 50)
        lastFrame = now
        posRef.current += VEL * dt
        wrap()
        if (trackRef.current) {
          trackRef.current.style.transition = 'none'
          trackRef.current.style.transform  = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
        }
        rafRef.current = requestAnimationFrame(frame)
      }

      rafRef.current = requestAnimationFrame(frame)
    }

    return () => {
      cancelAnimationFrame(rafRef.current)
      clearTimeout(stopRef.current)
    }
  }, [spinning, idle, items, initOffset])

  return (
    <div className="reel-outer">
      <div className="reel-label">TEAM</div>
      <div className="reel-window">
        <div className="reel-selector" />
        <div ref={trackRef} className="reel-track" style={{ willChange: 'transform' }}>
          {allItems.map((team, i) => (
            <div key={i} className="reel-row" style={{ height: ITEM_H }}>
              <div className="reel-primary">{team.short}</div>
              <div className="reel-secondary">{team.name.split(' ').slice(-1)[0]}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// anyTeam: every team is on offer (Squad Builder), not only the build's
// teams / teamOf (College Football): the schools on offer, and which of them a build's trait came from
// onCancel (College Football's transfer): a way back out before a team is chosen; without it the modal is as it was
// onClose (Simulate Season): the close key in the card's corner, back to the build, until the wheel is spun or a team is picked
export default function TeamPickerModal({ onSelect, isPlus = false, build = {}, anyTeam = false, eyebrow = 'Simulate Season', teams = NFL_TEAMS, teamOf = c => c.team, onCancel = null, onClose = null }) {
  useLayoutEffect(() => rampNoLeftRail(), [])   // (a spin: no left rail while it's up, lib/ads.js)
  const tapGuard = useTapGuard()   // the second tap on Simulate isn't a spin
  const [phase, setPhase]       = useState('idle')
  const [result, setResult]     = useState(null)
  const [spinCount, setSpinCount] = useState(0)
  const [mode, setMode]         = useState('spin')
  const [search, setSearch]     = useState('')

  const items = useMemo(() => [...teams].sort(() => Math.random() - 0.5), [spinCount]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sandbox: any of the 32 teams. Normal mode: only the teams actually
  // represented in the player's build (the 9-10 drafted attribute sources).
  const draftedTeamsPool = useMemo(() => {
    const shorts = [...new Set(Object.values(build).filter(Boolean).map(teamOf))]
    return shorts.map(s => teams.find(t => t.short === s)).filter(Boolean)
  }, [build]) // eslint-disable-line react-hooks/exhaustive-deps
  const pickPool = isPlus || anyTeam ? teams : draftedTeamsPool

  // The spin counts the moment it starts (lib/teamSpin.js): its team is dealt and kept with the build, so
  // Pick, Cancel or a reload mid-spin can't throw it away. Once a build has spun, it's the spin's team
  const sig = useMemo(() => (teams.some(t => !pickPool.includes(t)) ? teamSpinSig(eyebrow, build, teams) : null), [pickPool]) // eslint-disable-line react-hooks/exhaustive-deps
  const [spun, setSpun] = useState(() => !!readTeamSpin(sig, teams))
  const [target, setTarget] = useState(null)
  const locked = spun || phase !== 'idle'

  const handleSpin = () => {
    if (phase === 'spinning' || phase === 'done') return
    setResult(null)
    setTarget(dealTeamSpin(sig, teams))
    setSpun(true)
    setSpinCount(c => c + 1)
    setPhase('spinning')
  }

  const handleStop = useCallback((team) => {
    setResult(team)
    setPhase('done')
    setTimeout(() => onSelect(team), 1500)
  }, [onSelect])

  const handlePickTeam = (team) => {
    setResult(team)
    setTimeout(() => onSelect(team), 800)
  }

  const filteredTeams = useMemo(() => {
    if (!search) return pickPool
    const s = search.toLowerCase()
    return pickPool.filter(t =>
      t.name.toLowerCase().includes(s) || t.short.toLowerCase().includes(s)
    )
  }, [search, pickPool])

  const cardStyle = result
    ? { '--tpm-color': result.color, borderColor: result.color + '55', boxShadow: '0 32px 80px rgba(0,0,0,0.55)' }
    : undefined

  return (
    <div className="tpm-overlay" onClickCapture={tapGuard.onClickCapture}>
      <div className={`tpm-card${mode === 'pick' ? ' tpm-card-pick' : ''}`} style={cardStyle}>
                {onClose && !result && phase === 'idle' && <button type="button" className="tpm-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>}
        <div className="tpm-eyebrow">{eyebrow}</div>
        <div className="tpm-heading">{mode === 'pick' ? 'Pick a Team' : 'Spin a Team'}</div>

        <div className="tpm-mode-tabs">
          <button
            className={`tpm-tab${mode === 'spin' ? ' tpm-tab-active' : ''}`}
            onClick={() => { if (locked) return; setMode('spin'); setResult(null); setSearch('') }}
          >Spin</button>
          <button
            className={`tpm-tab${mode === 'pick' ? ' tpm-tab-active' : ''}`}
            onClick={() => { if (locked) return; setMode('pick'); setResult(null); setPhase('idle') }}
            disabled={locked}
          >Pick</button>
        </div>

        {mode === 'spin' ? (
          <>
            <div className="reels-wrap tpm-reels">
              <div className="reel-tri reel-tri-l" />
              <div className="reels-row">
                <SlotReel
                  items={items}
                  spinning={phase === 'spinning'}
                  idle={phase === 'idle'}
                  target={target}
                  onStop={handleStop}
                />
              </div>
              <div className="reel-tri reel-tri-r" />
            </div>

            {result && (
              <div className="tpm-result" style={{ '--tpm-color': result.color }}>
                <div className="tpm-result-bg" />
                <img src={result.logo} alt={result.name} className="tpm-result-logo" />
                <div className="tpm-result-name">{result.name}</div>
                              </div>
            )}

            <button
              className="spin-btn"
              onClick={handleSpin}
              disabled={phase === 'spinning' || phase === 'done'}
            >
              SPIN
            </button>
          </>
        ) : (
          <div className="tpm-pick-wrap">
            {result ? (
              <div className="tpm-result" style={{ '--tpm-color': result.color }}>
                <div className="tpm-result-bg" />
                <img src={result.logo} alt={result.name} className="tpm-result-logo" />
                <div className="tpm-result-name">{result.name}</div>
                              </div>
            ) : (
              <>
                <input
                  className="tpm-pick-search"
                  placeholder="Search teams…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  autoComplete="off"
                />
                <div className="tpm-team-grid">
                  {filteredTeams.map(team => (
                    <button
                      key={team.short}
                      className="tpm-team-btn"
                      style={{ '--t-color': team.color }}
                      onClick={() => handlePickTeam(team)}
                    >
                      <img src={team.logo} alt={team.short} className="tpm-team-logo" />
                                          </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {onCancel && !result && phase === 'idle' && <button type="button" className="tpm-cancel" onClick={onCancel}>Cancel</button>}
      </div>
    </div>
  )
}
