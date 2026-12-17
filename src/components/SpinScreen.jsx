import { useRef, useEffect, useLayoutEffect, useMemo, useCallback, useState } from 'react'
import { noteChipTap } from '../lib/chipFly'
import { isGuided, SpinHint } from './app/Tutorial'
import { QBS, ATTR, TYPES, CATEGORIES, QB_PHYSICALS, LITE_TYPES } from '../data/qbs'
import { TEAMS } from '../data/nfl-teams'
import { RB_CATEGORIES } from '../data/rbs'
import { valToGrade, HEADSHOT_BASE } from '../utils/simulation'
import HEADSHOTS from '../data/headshots.json'
import QBAvatar from './QBAvatar'
import { track } from '../lib/track'
import { seededShuffle, useProgress } from '../lib/progress'
import { dealTeam, dealPlayer } from '../lib/seatSpin'
import { itemById } from '../lib/cosmetics'
import { rampRail, rampSpinAd, rampNoLeftRail, SPIN_AD_ID } from '../lib/ads'
import { IS_APP } from '../lib/platform'
import QuitConfirm from './app/QuitConfirm'
import { LOW_POWER, sampleFrames } from '../lib/lowPower'
import { watchFor, REWARDED_ON, rewardedReady } from '../lib/rewardedAd'
import { spectrumColor } from '../lib/gradeColors'
import { photoOr } from '../lib/noPhoto'

function fmtHeight(inches) {
  return `${Math.floor(inches / 12)}'${inches % 12}"`
}

function parseHtToIn(ht) {
  if (!ht) return null
  const m = ht.match(/^(\d+)'(\d+)/)
  return m ? +m[1] * 12 + +m[2] : null
}

const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)

const ITEM_H  = 44
const CENTER  = 2
const IDLE_MS = 1200
const ROWS_BELOW = 4   // rows the window shows past the middle one
const WHEEL_ROWS = 30   // rows on Starters Only's one wheel
const FAST_MS = 36   // ms per item at peak speed — defines MAX_VEL

// The drum (rows tilting like a slot machine's reel) is off on the desktop website: a 3D reel
// re-tilting its rows every frame was a big part of the spin screen's stutter there. The slow idle
// drift stays, as a GPU animation instead of a script each frame. Phones and the app keep the drum,
// unless they're weak (lib/lowPower.js)
// (everywhere, the owner 11-13: a machine marked low-power for its core count lost it, and it costs little; only Reduce Motion turns it off)
const DRUM_ON = (() => { try { return localStorage.getItem('bap_reduce_motion') !== '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return true } })()
// how soon the bend starts: a phone's short wheel needs it sooner (2.0), desktop's tall one at the edges (2.6) (owner, 11-13)
const DRUM_PHONE = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 768px)').matches
const DRUM_EXP = DRUM_PHONE ? 1.25 : 1.5
const DRUM_PERSP = 300   // how deep the drum reads (380 to 300, owner)
const DRUM_MAX = DRUM_PHONE ? 48 : 32   // the tilt at the window's edge (52, then a touch less on a phone and a bit less on a computer, owner 11-13)   // (a steep curve made rows seem to speed up as they left: kept gentle)

// ─── Slot Reel ───────────────────────────────────────────────────────────────
// Same item on both sides of a reel, even when the pool was re-mapped (custom ratings)
const reelKey = x => `${x?.name}|${x?.team ?? x?.short}`

// the wheels show names only: no logos or headshots in the rows (owner 11-14)
export function SlotReel({ label, items, spinning, idle, locked, getDisplay, getSub, getImg = null, getImgFull = null, onStop, blurred, fast, durationMs = 1400, jitterMs = 500, target = null }) {
  useLayoutEffect(() => rampNoLeftRail(), [])   // (every wheel, wherever it spins: no left rail while it's up, lib/ads.js)
  const COPIES = useMemo(() => {
    const loopH  = items.length * ITEM_H
    const needed = Math.ceil(14000 / Math.max(loopH, 1))
    return Math.max(3, Math.min(needed, Math.ceil(99 / Math.max(items.length, 1))))
  }, [items])
  const allItems = useMemo(
    () => Array.from({ length: COPIES }, () => items).flat(),
    [items, COPIES]
  )
  // the strip's rows (about 100) are made once per list, not on every render: the spin
  // screen re-renders while a reel turns, and remaking them each time was most of its cost.
  // getDisplay/getSub only read the item, so the list alone decides them
  const rows = useMemo(() => allItems.map((item, i) => (
    <div key={i} className={`reel-row${getImg ? ' has-img' : ''}`} style={{ height: ITEM_H }}>
      {getImg && getImg(item) && <img className="reel-logo" src={getImg(item)} data-full={getImgFull?.(item) ?? undefined} alt="" width="22" height="22" decoding="async" draggable={false} onError={e => { const el = e.currentTarget; if (el.dataset.full) { const f = el.dataset.full; delete el.dataset.full; el.src = f } else el.style.visibility = 'hidden' }} />}
      <div className="reel-primary">{getDisplay(item)}</div>
      {getSub && <div className="reel-secondary">{getSub(item)}</div>}
    </div>
  )), [allItems]) // eslint-disable-line react-hooks/exhaustive-deps
  const initOffset = useMemo(
    () => Math.floor(COPIES / 2) * items.length * ITEM_H + CENTER * ITEM_H,
    [COPIES, items]
  )

  const posRef       = useRef(initOffset)
  const trackRef     = useRef(null)
  const rafRef       = useRef(null)
  const driftRef     = useRef(null)   // ends the desktop idle drift (it keeps its place)
  const stopRef      = useRef(null)
  const prevItemsRef = useRef(items)
  const onStopRef    = useRef(onStop)
  onStopRef.current  = onStop
  // 0.2 s before the wheel comes to rest: the reel ticks stop there (lib/juice.js), not after the slow tail and the settle
  // (they ran on about 0.2 s past the stop, owner 11-14)
  const reelStill = () => window.dispatchEvent(new CustomEvent('bap:reel-still', { detail: trackRef.current?.closest('.reel-outer') ?? null }))
  const windowRef    = useRef(null)

  // The drum: the rows tilt away from the middle like a slot machine's reel. Looks only:
  // the spin, its timing and where it stops are all the track's position (posRef), untouched.
  // Only the ~8 rows in the window are touched each frame. The window's height and the
  // track's top are measured once a render (measure()), never mid-spin: reading them right
  // after moving the track made the browser redo the page's layout every frame (desktop stutter)
  const metricsRef = useRef(null)
  const measure = () => {
    const track = trackRef.current, win = windowRef.current
    if (track && win) metricsRef.current = { h: win.clientHeight || 5 * ITEM_H, top: track.offsetTop }
  }
  const drum = (pos, transition = '') => {
    const track = trackRef.current
    if (!track || !DRUM_ON) return
    if (!metricsRef.current) measure()
    const { h, top } = metricsRef.current ?? { h: 5 * ITEM_H, top: 0 }
    const off = top - (pos - CENTER * ITEM_H)    // where row 0 sits in the window
    const first = Math.max(0, Math.floor(-off / ITEM_H) - 1)
    const last = Math.min(track.children.length - 1, first + Math.ceil(h / ITEM_H) + 2)
    // rows that have left the window go flat again: kept turned, every row the wheel ever showed stayed a 3D layer with its
    // picture, and the page got slower the longer it was played (the owner, 11-13)
    const was = track.__drum
    // (and out of sight: index.css hides the drum's rows that aren't in its window. All of the wheel's rows, painted under the
    // window's clip, were redrawn into the page's layers every frame the wheel turned)
    if (was) for (let i = was[0]; i <= was[1]; i++) if ((i < first || i > last) && track.children[i]) { const r = track.children[i]; r.style.transform = ''; r.style.transition = ''; r.__dt = ''; r.style.visibility = ''; r.__dv = false }
    track.__drum = [first, last]
    for (let i = first; i <= last; i++) {
      const el = track.children[i]
      const d = (off + i * ITEM_H + ITEM_H / 2 - h / 2) / (h / 2)   // -1 top edge · 0 middle · 1 bottom edge
      if (el.__dt !== transition) { el.style.transition = transition; el.__dt = transition }
      if (!el.__dv) { el.style.visibility = 'visible'; el.__dv = true }
      // (the bend mostly toward the edges: the middle rows nearly flat, the outer ones turned hard, the owner 11-13)
      // (each row carries the window's 300px perspective itself, seen from the window's middle: the same picture as a
      // perspective on the window over a preserve-3d track, which made every one of the wheel's rows a layer of its own
      // and re-sorted all of them each frame, most of the spin's cost on a computer)
      const dy = (-d * h / 2).toFixed(1)
      el.style.transform = `translateY(${dy}px) perspective(${DRUM_PERSP}px) translateY(${-dy}px) rotateX(${(-Math.sign(d) * Math.pow(Math.abs(d), DRUM_EXP) * DRUM_MAX).toFixed(2)}deg)`
    }
  }

  // After every React render, sync the DOM transform to posRef so React can
  // never overwrite our direct DOM updates with a stale value.
  useLayoutEffect(() => {
    if (trackRef.current) {
      if (!metricsRef.current) measure()
      trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
      drum(posRef.current)
    }
  })
  // a resized window: measure again on the next frame drawn
  useEffect(() => { const r = () => { metricsRef.current = null }; window.addEventListener('resize', r); return () => window.removeEventListener('resize', r) }, [])
  // The idle drift only turns while the reel can be seen: tucked up in the build's closed panel (or scrolled away) it
  // ran a frame of script and style every frame for nothing, the whole time the player sat on the build screen.
  // It picks up again from where it stopped the moment the reel is back on screen.
  const seenRef = useRef(true)
  const resumeRef = useRef(null)
  useEffect(() => {
    const el = windowRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => {
      seenRef.current = e.isIntersecting
      if (e.isIntersecting) resumeRef.current?.()
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    cancelAnimationFrame(rafRef.current)
    clearTimeout(stopRef.current)

    const itemsChanged = prevItemsRef.current !== items
    prevItemsRef.current = items

    if (itemsChanged) {
      const randomShift = Math.floor(Math.random() * items.length) * ITEM_H
      posRef.current = initOffset + randomShift
      if (trackRef.current) {
        trackRef.current.style.transition = 'none'
        trackRef.current.style.transform  = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
        drum(posRef.current)
      }
      if (!spinning && !idle) return
    }

    // One full cycle of items in pixels — subtracting this is visually invisible
    const loopH = items.length * ITEM_H

    const wrap = () => {
      if (posRef.current >= initOffset + loopH) posRef.current -= loopH
    }

    // No drum: the whole spin is one GPU animation, the same curve sampled ahead of time, so nothing
    // runs on the page while the reel turns and a busy page can't make it stutter. It starts from the
    // same place on the strip's first copy (the copies are identical), so the run fits on the strip.
    const gpuSpin = (from, dist, duration, ease, done) => {
      const track = trackRef.current
      const rest = ((from - CENTER * ITEM_H) % loopH + loopH) % loopH + CENTER * ITEM_H
      if (!track || DRUM_ON || !track.animate || rest + dist + (ROWS_BELOW * ITEM_H) > allItems.length * ITEM_H) return false
      const y = p => `translate3d(0,${-(p - CENTER * ITEM_H)}px,0)`
      const N = 32
      track.style.transition = 'none'
      const anim = track.animate(Array.from({ length: N + 1 }, (_, i) => ({ transform: y(rest + dist * ease(i / N)) })), { duration, easing: 'linear', fill: 'forwards' })
      const park = p => {
        posRef.current = initOffset + ((p - initOffset) % loopH + loopH) % loopH
        track.style.transform = y(posRef.current)
        anim.cancel()
      }
      driftRef.current = () => { park(-new DOMMatrix(getComputedStyle(track).transform).m42 + CENTER * ITEM_H) }
      anim.onfinish = () => { driftRef.current = null; park(rest + dist); done() }
      return true
    }

    if (spinning) sampleFrames()

    if (spinning && target) {
      // Fixed outcome (Daily Challenge): same speed curve as a normal spin, but
      // driven by distance so it always comes to rest on `target`.
      const duration = fast ? 1000 : durationMs + jitterMs / 2
      const KICK = 0.45
      const area = KICK + (1 - KICK) * 0.5                  // ∫ of the velocity curve over 0..1
      const start = posRef.current
      const len = items.length
      const tKey = reelKey(target)
      let end = Math.ceil((start + (ITEM_H / FAST_MS) * duration * area) / ITEM_H)
      for (let n = 0; n < len && reelKey(items[((end % len) + len) % len]) !== tKey; n++) end++
      const dist = end * ITEM_H - start
      const startTime = performance.now()
      if (trackRef.current) trackRef.current.style.transition = 'none'
      const ease = t => {
        if (t < KICK) return t / area
        const u = (t - KICK) / (1 - KICK)
        return (KICK + (1 - KICK) * (u - u * u * u + (u * u * u * u) / 2)) / area
      }
      const settle = () => {
        stopRef.current = setTimeout(() => {
          const idx = Math.round(posRef.current / ITEM_H)
          const winner = items[((idx % len) + len) % len]
          if (onStopRef.current) onStopRef.current(winner)
        }, 150)
      }
      if (gpuSpin(start, dist, duration, ease, settle)) {
        return () => { clearTimeout(stopRef.current); driftRef.current?.(); driftRef.current = null }
      }
      let stillSent = false
      const frame = now => {
        const t = Math.min((now - startTime) / duration, 1)
        if (!stillSent && now - startTime >= duration - 200) { stillSent = true; reelStill() }
        let pos = start + dist * ease(t)
        const over = pos - initOffset - loopH
        if (over >= 0) pos -= Math.ceil((over + 1) / loopH) * loopH
        posRef.current = pos
        if (trackRef.current) { trackRef.current.style.transform = `translate3d(0,${-(pos - CENTER * ITEM_H)}px,0)`; drum(pos) }
        if (t < 1) { rafRef.current = requestAnimationFrame(frame); return }
        settle()
      }
      rafRef.current = requestAnimationFrame(frame)

    } else if (spinning) {
      const duration = fast
        ? 900 + Math.random() * 200
        : durationMs + Math.random() * jitterMs
      const startTime = performance.now()
      const speedMult = 0.93 + Math.random() * 0.10  // subtle ±5% speed variance
      const MAX_VEL   = (ITEM_H / FAST_MS) * speedMult
      let lastFrame   = startTime

      // (as one GPU animation when there's no drum: the same speeds, added up ahead of time)
      const KICK0 = 0.45, area0 = KICK0 + (1 - KICK0) * 0.5
      const from0 = posRef.current
      const stopAt = Math.round((from0 + MAX_VEL * duration * area0) / ITEM_H) * ITEM_H
      const ease0 = t => {
        if (t < KICK0) return t / area0
        const u = (t - KICK0) / (1 - KICK0)
        return (KICK0 + (1 - KICK0) * (u - u * u * u + (u * u * u * u) / 2)) / area0
      }
      const landed = gpuSpin(from0, stopAt - from0, duration, ease0, () => {
        stopRef.current = setTimeout(() => {
          const idx    = Math.round(posRef.current / ITEM_H)
          const winner = items[((idx % items.length) + items.length) % items.length]
          if (onStopRef.current) onStopRef.current(winner)
        }, 150)
      })
      if (landed) {
        return () => { clearTimeout(stopRef.current); driftRef.current?.(); driftRef.current = null }
      }

      // Set transition once — not every frame
      if (trackRef.current) trackRef.current.style.transition = 'none'

      let stillSent = false
      const frame = (now) => {
        const elapsed = now - startTime
        const t       = Math.min(elapsed / duration, 1.0)
        if (!stillSent && elapsed >= duration - 200) { stillSent = true; reelStill() }

        // Full speed until KICK, then smoothstep S-curve to zero
        const KICK  = 0.45
        const t2    = t < KICK ? 0 : (t - KICK) / (1 - KICK)
        const eased = t2 * t2 * (3 - 2 * t2)

        const vel = MAX_VEL * (1 - eased)               // px/ms, peaks then tapers to 0
        const dt  = Math.min(now - lastFrame, 50)        // cap delta to guard against tab-switch jank
        lastFrame = now

        posRef.current += vel * dt
        wrap()

        if (trackRef.current) {
          trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
          drum(posRef.current)
        }

        if (t >= 1.0) {
          // Short ease-out snap to nearest item boundary
          const snapped      = Math.round(posRef.current / ITEM_H) * ITEM_H
          posRef.current     = snapped
          if (trackRef.current) {
            trackRef.current.style.transition = 'transform 140ms cubic-bezier(0.25,0.46,0.45,0.94)'
            trackRef.current.style.transform  = `translate3d(0,${-(snapped - CENTER * ITEM_H)}px,0)`
            drum(snapped, 'transform 140ms cubic-bezier(0.25,0.46,0.45,0.94)')   // the rows settle with the snap
          }
          stopRef.current = setTimeout(() => {
            if (trackRef.current) { trackRef.current.style.transition = 'none'; drum(snapped) }
            const idx    = Math.round(snapped / ITEM_H)
            const winner = items[((idx % items.length) + items.length) % items.length]
            if (onStopRef.current) onStopRef.current(winner)
          }, 150)
        } else {
          rafRef.current = requestAnimationFrame(frame)
        }
      }

      rafRef.current = requestAnimationFrame(frame)

    } else if (idle && LOW_POWER) {
      // weak machines: the reels just sit until they're spun
    } else if (idle && !DRUM_ON) {
      // Desktop website: the slow idle drift runs as one GPU transform animation (no script
      // each frame). When it stops, the track keeps the place it drifted to
      const track = trackRef.current
      if (track) {
        const VEL = ITEM_H / IDLE_MS
        const y0 = -(posRef.current - CENTER * ITEM_H)
        track.style.transition = 'none'
        const anim = track.animate([{ transform: `translate3d(0,${y0}px,0)` }, { transform: `translate3d(0,${y0 - loopH}px,0)` }],
          { duration: loopH / VEL, iterations: Infinity, easing: 'linear' })
        driftRef.current = () => {
          const t = Number(anim.currentTime) || 0
          posRef.current += (VEL * t) % loopH
          wrap()
          anim.cancel()
          track.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
        }
      }

    } else if (idle) {
      const VEL     = ITEM_H / IDLE_MS   // px/ms at idle speed
      let lastFrame = performance.now()

      if (trackRef.current) trackRef.current.style.transition = 'none'

      const frame = (now) => {
        if (!seenRef.current) {
          rafRef.current = 0
          resumeRef.current = () => { resumeRef.current = null; lastFrame = performance.now(); rafRef.current = requestAnimationFrame(frame) }
          return
        }
        const dt  = Math.min(now - lastFrame, 50)
        lastFrame = now
        posRef.current += VEL * dt
        wrap()
        if (trackRef.current) {
          trackRef.current.style.transform = `translate3d(0,${-(posRef.current - CENTER * ITEM_H)}px,0)`
          drum(posRef.current)
        }
        rafRef.current = requestAnimationFrame(frame)
      }

      rafRef.current = requestAnimationFrame(frame)
    }

    return () => {
      cancelAnimationFrame(rafRef.current)
      resumeRef.current = null
      clearTimeout(stopRef.current)
      driftRef.current?.(); driftRef.current = null   // a desktop drift ends where it got to
    }
  }, [spinning, idle, items, initOffset, fast]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`reel-outer${spinning ? ' reel-spinning' : ''}${locked ? ' reel-locked' : ''}${blurred ? ' reel-blurred' : ''}`}>
      <div className="reel-label">{label}</div>
      <div ref={windowRef} className={`reel-window${DRUM_ON ? ' is-drum' : ''}`}>
        <div className="reel-selector" />
        <div ref={trackRef} className="reel-track" style={{ willChange: 'transform' }}>
          {rows}
        </div>
      </div>
      {locked && <div className="reel-locked-pip" />}
    </div>
  )
}

// ─── Chip ────────────────────────────────────────────────────────────────────
function Chip({ type, spin = null, sandbox = false, meta, val, selectedQB, draggingType, onChipTap, onDragStart, onDragEnd, setDraggingType, hideGrades, headshotsMap, headshotsDir, isBucket, isWR, headshotFallback = () => null, artLeague = 'nfl' }) {
  const hsKey = selectedQB.headshot ?? headshotsMap[selectedQB.name]   // (a player whose name's key is somebody else's carries his own)
  const photo = hsKey ? `${headshotsDir}${hsKey}.webp` : headshotFallback(selectedQB.skin)
  // (the picture drawn: in the app a man with no photo wears his jersey, lib/noPhoto.js; the build keeps photo)
  const pic = photoOr(photo, selectedQB, artLeague)
  const chipData = {
    type, val,
    qb: selectedQB.short, qbFull: selectedQB.name,
    teamColor: selectedQB.color, teamColor2: selectedQB.color2,
    skinColor: selectedQB.skin, number: selectedQB.number,
    team: selectedQB.team, captain: selectedQB.captain ?? false, photo,
    height: selectedQB.height ?? parseHtToIn(selectedQB.ht), weight: selectedQB.weight ?? selectedQB.wt ?? null,
    attrs: selectedQB.attrs ?? null,
    subpos: selectedQB.subpos ?? null,
    ...(selectedQB.role ? { role: selectedQB.role } : {}),   // (soccer: the player's real position)
    ...(selectedQB.bats ? { bats: selectedQB.bats } : {}), ...(selectedQB.throws ? { throws: selectedQB.throws } : {}),   // (baseball: his hands, for the report card's B/T)
    ...(spin ? { spin } : {}),
    ...(sandbox ? { sandbox: true } : {}),   // saveGuard's hasSandboxChip: the mark survives a reload with the build
  }
  // The trait's name always on one line, whole: where the card's own size doesn't fit it, it comes down a little at a
  // time until it does (the owner, 11-13: PLAYMAKING/CREATIVITY showed a "..."). Only on the website's cards, which
  // keep names to one line
  const nameRef = useRef(null)
  // (measured again whenever the name gets its size: on a phone the cards are made while the drop-down is still shut,
  // with nothing to measure, and the name came out cut)
  useLayoutEffect(() => {
    const n = nameRef.current
    if (!n) return
    let lastW = -1
    const fit = () => {
      if (getComputedStyle(n).whiteSpace !== 'nowrap' || !n.clientWidth || n.clientWidth === lastW) return
      lastW = n.clientWidth
      n.style.removeProperty('font-size')
      let fs = parseFloat(getComputedStyle(n).fontSize), i = 0
      // (the text's own width, to the fraction of a pixel: the box's widths come whole, and a name a fraction over still showed ...)
      const r = document.createRange()
      r.selectNodeContents(n)
      const textW = () => r.getBoundingClientRect().width
      while (textW() > n.clientWidth - 0.5 && fs > 6.5 && i++ < 16) { fs -= 0.3; n.style.setProperty('font-size', `${fs}px`, 'important') }
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(fit)
    ro.observe(n)
    return () => ro.disconnect()
  }, [])
  return (
    <div
      className={`attr-chip attr-chip-${type}${draggingType === type ? ' chip-dragging' : ''}`}
      style={{ '--chip-col': hideGrades ? '#64748b' : gradeColor(val), '--chip-team': selectedQB.color }}
      draggable
      onClick={e => { if (!onChipTap) return; noteChipTap(e.currentTarget); onChipTap(chipData) }}
      onDragStart={e => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', type)
        const ghost = document.createElement('div')
        ghost.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:150px;border-radius:5px;overflow:hidden;box-shadow:0 2px 14px rgba(0,0,0,0.55);pointer-events:none;font-family:Outfit,sans-serif;'
        ghost.innerHTML = `<div style="display:flex;align-items:stretch;background:#fff;">${pic ? `<img src="${pic}" style="width:42px;height:42px;object-fit:cover;object-position:top center;flex-shrink:0;display:block;" />` : ''}<span style="font-size:11px;font-weight:900;color:#e8192c;text-transform:uppercase;letter-spacing:0.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;display:flex;align-items:center;padding:0 7px;line-height:1.2;">${selectedQB.name}</span></div>`
        // (the photo goes in through setAttribute, so the app's jersey art can take its place: lib/appArt.js)
        ghost.querySelectorAll('img').forEach(im => im.setAttribute('src', im.getAttribute('src')))
        document.body.appendChild(ghost)
        e.dataTransfer.setDragImage(ghost, 75, 21)
        requestAnimationFrame(() => document.body.removeChild(ghost))
        onDragStart(chipData)
      }}
      onDragEnd={onDragEnd}
    >
      {pic && <img src={pic} alt="" className="chip-photo" />}
      <div className="chip-text">
        <span ref={nameRef} className={`chip-name${meta.label.length > 16 ? ' is-long is-xlong' : meta.label.length > 14 ? ' is-long' : meta.label.length > 12 ? ' is-mid' : ''}`}>{meta.label.replace('/', '/​')}</span>
        <span className="chip-qb">{selectedQB.name}</span>
      </div>
      <span className="chip-val" style={hideGrades ? { visibility: 'hidden' } : undefined}>{valToGrade(val)}</span>
      <span className="chip-hint">drag</span>
    </div>
  )
}

// The player's card colour: the team's second colour (the owner, 11-13), unless it's too light to carry white text
// (a white or silver second colour): then the first
const lum = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 }
// (the sport's own colour, made dark by the panel's mix: football's teal, basketball's burnt orange, the owner 11-13)
// the panel's outline in the sport's colour (football's teal, basketball's orange: the SPIN button's), the owner 11-13
const SPORT_LINE = { nfl: '#000', bucket: '#000', soccer: '#000', baseball: '#000' }   // (black for now, the owner 11-13; the sport's colours were teal #2fcf9c, orange #f97316)
const SPORT_PANEL = { nfl: '#1e2427', bucket: '#1e2427', soccer: '#1e2427', baseball: '#1e2427' }   // (charcoal for all now: the team's colour is the outline, the owner 11-13)

const POS_COLORS = {
  QB: '#fb923c', RB: '#60a5fa', WR: '#34d399', TE: '#a78bfa',
  OL: '#fbbf24', DL: '#f87171', LB: '#2dd4bf', DB: '#e879f9',
  K: '#94a3b8',  P: '#94a3b8',
  PG: '#7dd3fc', SG: '#86efac', SF: '#fdba74', PF: '#d8b4fe', C: '#fca5a5',
}

// Hide or show the grades on the spin's chips. Shared: the spin's own switch and
// the phone navbar's both set it, and both follow it.
export const gradesHiddenNow = () => { try { return localStorage.getItem('bap-hide-grades') === 'true' } catch { return false } }
export function setGradesHidden(v) {
  try { localStorage.setItem('bap-hide-grades', String(!!v)) } catch {}
  window.dispatchEvent(new CustomEvent('bap:grades', { detail: !!v }))
}
// ─── SpinScreen ──────────────────────────────────────────────────────────────
export default function SpinScreen({ build, activeDrag, onDragStart, onDragEnd, activeCategory, resetKey, onChipTap, types = TYPES, isLite = false, qbPool = QBS, savedResult = null, onSaveResult, onPhaseChange, gameKey, onReset, adsDisabled = false, isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, isAllTime = false, isBucket = false, isSoccer = false, isBaseball = false, baseballPos = 'bat', getPlayerSub = null, teamLabel = 'TEAM', getTeamSub = null, getTeamDisplay = null, isVersusMode = false, attrMap = ATTR, categoriesData = CATEGORIES, teamsPool = TEAMS, logoDir = '/logos/', playerLabel, headshotsMap = HEADSHOTS, headshotsDir = `${HEADSHOT_BASE}/`, hideTeamResult = false, headshotFallback = () => null, seedPlan: seedPlanProp = null, noPitchNote = false, cardMeta = null, paused = false, gradesHidden = false, startersOnly = false, oneTeam = false, group = null, artLeague: artLeagueProp = null }) {
  // group (College Football): the first wheel deals a group of teams, not a team ({ key: the player's
  // field it matches, display: a row's look, logo: its logo, respin: the respin button's word }).
  // Without it the first wheel is teams, as always
  const teamOf = q => (group ? q[group.key] : q.team)
  // the league whose jersey the app draws for a man with no photo (lib/noPhoto.js)
  const artLeague = artLeagueProp ?? (isBucket ? 'nba' : 'nfl')
  // Sandbox's Starters Only: one wheel of the pool's starters, no team spin, no respins. Never on a
  // seeded plan (the Daily, a Compete pool, Blacktop) or a live game, whatever the page hands in
  const oneWheel = startersOnly && !seedPlanProp && !isVersusMode
  const oneWheelRef = useRef(oneWheel)
  oneWheelRef.current = oneWheel
  // Sandbox's One Team: the first spin deals a team and the whole build comes from it. Every spin after
  // that is the player wheel on that team (nobody twice), no team respin. Same limits as Starters Only
  // (2026-11-13, the owner: the team is picked when the switch goes on; the spin is one wheel of that team's players)
  const teamLock = !!oneTeam && !oneWheel && !seedPlanProp && !isVersusMode
  const teamLockRef = useRef(teamLock)
  teamLockRef.current = teamLock
  const lockedTeam = teamLock ? teamsPool.find(t => t.short === oneTeam.short) ?? oneTeam : null
  const lockedTeamRef = useRef(lockedTeam)
  lockedTeamRef.current = lockedTeam
  // the players already in the build (One Team never deals one twice)
  const usedNames = teamLock ? Object.values(build ?? {}).filter(Boolean).map(c => c.qbFull).filter(Boolean) : []
  const usedKey = usedNames.join('|')
  // a team's players on the wheel: on One Team, the ones not in the build yet (all of them again if none are left)
  const oneTeamRoster = team => {
    const all = qbPool.filter(q => teamOf(q) === team.short)
    if (!teamLock || !usedNames.length) return all
    const left = all.filter(q => !usedNames.includes(q.name))
    return left.length ? left : all
  }
  // the player's reel skin (the shop's Reel Skins: app-shop.css .rs-*)
  const equippedReel = useProgress().equip?.reel
  const reelSkin = itemById(equippedReel)?.slot === 'reel' ? equippedReel : null
  // live competitive modes (1v1, Compete pools): the grades stay hidden, no toggle
  const forceHide = isVersusMode || gradesHidden
  const pLabel = playerLabel ?? (isTE ? 'TE' : isWR ? 'WR' : isRB ? 'RB' : 'QB')
  // one player respin, every position; the app can earn one more with a video
  const [qbRespinBonus, setQbRespinBonus] = useState(() => savedResult?.qbRespinBonus ?? 0)
  const maxPlayerRespin = 1 + qbRespinBonus
  const [phase, setPhase]               = useState(() => savedResult?.selectedQB ? 'done' : 'idle')
  const [selectedTeam, setSelectedTeam] = useState(() => savedResult?.selectedTeam ?? null)
  const [selectedQB,   setSelectedQB]   = useState(() => savedResult?.selectedQB ?? null)
  const [qbRespinUsed,   setQbRespinUsed]   = useState(() => savedResult?.qbRespinUsed   ?? 0)
  const [teamRespinUsed, setTeamRespinUsed] = useState(() => savedResult?.teamRespinUsed ?? 0)
  const [excludedQB,     setExcludedQB]     = useState(null)
  const [draggingType, setDraggingType] = useState(null)
  const [spinCount, setSpinCount]       = useState(0)
  const [hideGrades,   setHideGrades]   = useState(() => localStorage.getItem('bap-hide-grades') === 'true')

  const toggleGrades = () => setGradesHidden(!hideGrades)
  // Reset in the app asks first once anything is picked: the key sits beside SPIN and one tap wiped the whole build
  // with no way back. (An empty build has nothing to lose; the guided first game and the website reset at once.)
  const [resetAsk, setResetAsk] = useState(false)
  const pickedN = types.filter(t => build?.[t]).length
  const askReset = () => { if (IS_APP && pickedN > 0 && !isGuided()) setResetAsk(true); else onReset?.() }
  // the switch can also live in the navbar (phones): stay in step with it
  useEffect(() => { const on = e => setHideGrades(!!e.detail); window.addEventListener('bap:grades', on); return () => window.removeEventListener('bap:grades', on) }, [])
  const usedTeamsRef = useRef([])
  const pauseRef = useRef(null)
  // App: every revealed player goes to the card binder ('bap:spin' → lib/progress.js)
  const cardMetaRef = useRef(cardMeta)
  cardMetaRef.current = cardMeta
  const poolRef = useRef(qbPool)
  poolRef.current = qbPool
  // Every other build deals from its own seed too (a fresh one each build, kept with the
  // build's saved spin), so a reload in the middle of a spin deals the same player again:
  // reloading used to be a free reroll of any spin you didn't like
  const newSeed = () => `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  const [autoSeed, setAutoSeed] = useState(() => (!seedPlanProp && savedResult?.seed) || newSeed())
  const autoPlan = useMemo(() => (seedPlanProp ? null : { seed: autoSeed, getStart: () => 0, onSpin: () => {}, separateRespins: true, respinSeed: `${autoSeed}:r` }), [seedPlanProp, autoSeed])
  const seedPlan = seedPlanProp ?? autoPlan
  // Daily Challenge: team spin #n lands on the nth team of the day's seeded
  // order (counted across visits, so leaving and coming back can't re-roll it)
  const spinBase = useRef(seedPlanProp ? seedPlanProp.getStart() : (savedResult?.si ?? 0))
  const spinCountRef = useRef(0)
  const [playerDraw, setPlayerDraw] = useState(0)
  // Compete (seedPlan.separateRespins): respins are this player's own draw and
  // don't use up the pool's shared order — the next regular spin is back on it
  const ownSpins = !!seedPlan?.separateRespins
  const seedSpinsRef = useRef(0)
  const [seedSpins, setSeedSpins] = useState(0)
  const [freeTeam, setFreeTeam] = useState(false)

  const complete = types.every(t => build[t])

  const clearAll = () => clearTimeout(pauseRef.current)

  // a reset (a new build) clears the reels. Only a change of resetKey: opening the screen again
  // (out to Profile, Shop… and back) must not, or the spin you saved is wiped and you get a
  // free reroll (people were using that to throw away a bad spin)
  const resetRef = useRef(resetKey)
  useEffect(() => {
    if (resetRef.current === resetKey) return
    resetRef.current = resetKey
    usedTeamsRef.current = []
    clearAll()
    setPhase('idle')
    setSelectedTeam(teamLockRef.current ? lockedTeamRef.current : null)   // One Team: the team wheel stays on the build's team
    setSelectedQB(null)
    setExcludedQB(null)
    setDraggingType(null)
    adInvokedRef.current = false
    const panel = document.querySelector('.spin-panel')
    if (panel) panel.scrollTop = 0
  }, [resetKey])

  // a man spun for another position (owner 12-02: a two-way build's last receiver on the corner's page) has none of
  // this page's ratings: his chips would go in blank (an F that upgrades never move, a defense that never shows up).
  // The reels start over instead
  // (by the pool, not his ratings: a receiver carries Speed, Size and Hands, which a corner has too, so he passed a
  // ratings check and his Press / Man Coverage chips still went in blank. Owner 12-02, a player's report after the fix)
  const stale = !!selectedQB && !isBaseball && qbPool?.length > 0 && !qbPool.some(p => p.name === selectedQB.name)
    && types.some(t => !build?.[t] && selectedQB.attrs?.[t] === undefined)
  useEffect(() => {
    if (!stale) return
    clearAll(); setPhase('idle'); setSelectedQB(null); setExcludedQB(null); setDraggingType(null)
  }, [stale]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearAll(), [])
  // no left rail while the wheels are up, on any page of any mode (lib/ads.js; a layout effect, so it's held before
  // the page's own ad call in the same commit)
  useLayoutEffect(() => rampNoLeftRail(), [])
  // the 320x50 is asked for as soon as the spin screen is up, not on the first SPIN (owner, 11-13); spins refresh it after that
  useEffect(() => { if (adsDisabled) return; const t = setTimeout(rampSpinAd, 2500); return () => clearTimeout(t) }, [])   // (after the page's own rail has loaded: both at once looked like two loading) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!onSaveResult) return
    // a build's own seed, and the spin to deal next (si): what a reload picks up from
    const at = spinBase.current + seedSpins
    const own = autoPlan ? { seed: autoPlan.seed } : {}
    const mark = oneWheel ? { starters: true } : teamLock && lockedTeam ? { lockedTeam } : {}
    if (phase === 'done' && selectedQB) onSaveResult({ selectedTeam, selectedQB, qbRespinUsed, teamRespinUsed, qbRespinBonus, ...mark, ...own, ...(autoPlan ? { si: at } : {}) })
    // between spins the build's re-spins used still count (a reload doesn't hand them back)
    else if (phase === 'idle') onSaveResult(qbRespinUsed || teamRespinUsed || qbRespinBonus || autoPlan ? { qbRespinUsed, teamRespinUsed, qbRespinBonus, ...mark, ...own, ...(autoPlan ? { si: at } : {}) } : null)
    // mid-spin: this spin is already dealt (a reload deals it again) and a respin is spent
    else onSaveResult({ qbRespinUsed, teamRespinUsed, qbRespinBonus, ...mark, ...own, ...(autoPlan ? { si: Math.max(0, at - 1) } : {}) })
  }, [phase, selectedTeam, selectedQB, qbRespinUsed, teamRespinUsed, qbRespinBonus, seedSpins, autoPlan, oneWheel, teamLock, lockedTeam]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (onPhaseChange) onPhaseChange(phase)
  }, [phase])

  // a new build gets its re-spins back; loading the same build (a reload) keeps what's used
  const keyRef = useRef(gameKey)
  useEffect(() => {
    if (keyRef.current === gameKey) return
    keyRef.current = gameKey
    setQbRespinUsed(0)
    setTeamRespinUsed(0)
    setQbRespinBonus(0)
    // a new build: a new seed, dealt from its first spin
    if (!seedPlanProp) { setAutoSeed(newSeed()); spinBase.current = 0; seedSpinsRef.current = 0; setSeedSpins(0) }
  }, [gameKey])

  // Team reel calls this when it naturally halts
  const handleTeamStop = useCallback((team) => {
    setSelectedTeam(team)
    usedTeamsRef.current = [...usedTeamsRef.current, team]
    setPhase('team-done')
    pauseRef.current = setTimeout(() => setPhase('qb'), 300)
  }, [])

  // QB reel calls this when it naturally halts
  const handleQBStop = useCallback((qb) => {
    setSelectedQB(qb)
    setPhase('done')
    if (cardMetaRef.current && !oneWheelRef.current) {
      window.dispatchEvent(new CustomEvent('bap:spin', { detail: { ...cardMetaRef.current, player: qb, pool: poolRef.current } }))
    }
  }, [])

  const countTeamSpin = (respin = false) => {
    spinCountRef.current += 1
    setSpinCount(spinCountRef.current)
    setPlayerDraw(0)
    const own = ownSpins && respin
    setFreeTeam(own)
    if (!own) { seedSpinsRef.current += 1; setSeedSpins(seedSpinsRef.current) }
    seedPlan?.onSpin(spinBase.current + (ownSpins ? seedSpinsRef.current : spinCountRef.current))
  }

  const adInvokedRef = useRef(false)

  // a spin brings the bottom rail back (it replaced the banner that sat under the
  // player card): requested again, closed or not, at most every 30 s (lib/ads.js)
  const triggerMobileAd = useCallback(() => {
    if (adsDisabled) return
    rampRail()
    rampSpinAd()
  }, [adsDisabled])

  const handleSpin = useCallback(() => {
    clearAll()
    respunFrom.current = null
    setSelectedTeam(null)
    setSelectedQB(null)
    setExcludedQB(null)
    countTeamSpin()
    // One Team after its first spin: straight to the player wheel on the build's team
    const locked = teamLockRef.current ? lockedTeamRef.current : null
    if (locked) setSelectedTeam(locked)
    setPhase(oneWheelRef.current || locked ? 'qb' : 'team')
    triggerMobileAd()
    track('spin', {
      app: isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl',
      position: isBaseball ? baseballPos : isSoccer ? 'st' : isBucket ? 'bucket' : isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb',
      gameMode: isLite ? 'lite' : null,
    })
  }, [onSaveResult, triggerMobileAd, isBaseball, baseballPos, isSoccer, isBucket, isK, isOL, isDB, isDL, isLB, isTE, isWR, isRB, isLite]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleQBRespin = useCallback(() => {
    if (oneWheelRef.current) return
    setExcludedQB(selectedQB)
    setQbRespinUsed(n => n + 1)
    setPlayerDraw(d => d + 1)
    setSelectedQB(null)
    setPhase('qb')
  }, [selectedQB])

  // Out of player respins (app only, never in a live competitive mode): a video
  // earns one more, once a build
  const [adBusy, setAdBusy] = useState(false)
  const [adNote, setAdNote] = useState('')
  const canEarn = REWARDED_ON && rewardedReady() && IS_APP && !isVersusMode && !seedPlanProp && !oneWheel && qbRespinBonus === 0
  const earnRespin = async () => {
    if (adBusy || oneWheelRef.current) return
    setAdBusy(true); setAdNote('')
    const r = await watchFor()
    setAdBusy(false)
    if (r.ok) setQbRespinBonus(1)
    else setAdNote(r.note)
    setTimeout(() => setAdNote(''), 3500)
  }

  // a respin never deals the team it's respinning (an unseeded build: Squad Builder, a normal build). Seeded
  // spins (the Daily, Compete) keep their own order, which the server checks
  const respunFrom = useRef(null)
  const handleTeamRespin = useCallback(() => {
    if (oneWheelRef.current || teamLockRef.current) return
    clearAll()
    setSelectedQB(null)
    setSelectedTeam(prev => { respunFrom.current = prev?.short ?? null; return null })
    setExcludedQB(null)
    setTeamRespinUsed(n => n + 1)
    countTeamSpin(true)
    setPhase('team')
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const isSpinningTeam = phase === 'team'
  const isSpinningQB   = phase === 'qb'
  const isSpinning     = isSpinningTeam || phase === 'team-done' || isSpinningQB
  const isDone         = phase === 'done'

  // Teams that have someone to draft in this pool, as a string so the reel
  // memo below only re-runs when that set actually changes (sandbox mode
  // hands in a freshly mapped pool array on every render).
  const draftableTeams = [...new Set(qbPool.map(teamOf))].sort().join(',')
  // A kicker's team has one kicker (only the kicker's pools: nothing changes for any other position): the player wheel has one name on it, so it lands
  // at once, and there is no player to respin to. The respin row is the team respin alone.
  // (2026-11-12, the owner: a kicker is one wheel of kickers, centred, no team wheel. The team is still drawn first, unseen and at once,
  // so the seeded order and the server's check of it are what they were; the one wheel then lands on that team's kicker)
  const kOne = isK && !oneWheel
  const soloTeam = kOne

  const lastTeamItems = useRef(null)
  const teamReelItems = useMemo(() => {
    // One Team, once its team is dealt: the team wheel stays as it stopped (a reshuffle would show another team)
    if (teamLock && lockedTeam && lastTeamItems.current) return lastTeamItems.current
    lastTeamItems.current = teamReelItemsFresh()
    return lastTeamItems.current
  }, [spinCount, teamsPool, draftableTeams, teamLock, lockedTeam]) // eslint-disable-line react-hooks/exhaustive-deps
  function teamReelItemsFresh() {
    // Only teams with someone to draft — landing on a team with no players
    // leaves the player reel empty and the spin stuck.
    const draftable = new Set(draftableTeams.split(','))
    const teams = teamsPool.some(t => draftable.has(t.short)) ? teamsPool.filter(t => draftable.has(t.short)) : teamsPool
    const usedShorts = new Set(seedPlan ? [] : usedTeamsRef.current.map(t => t.short))
    if (!seedPlan && respunFrom.current) usedShorts.add(respunFrom.current)
    const eligible = teams.filter(t => !usedShorts.has(t.short))
    const pool = eligible.length > 0 ? eligible : [...teams]
    const finalPool = [...pool]
    for (let i = finalPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[finalPool[i], finalPool[j]] = [finalPool[j], finalPool[i]]
    }
    return finalPool
  }

  // The one wheel: seeded like every build's spins, so a reload deals the same player. The winner is
  // the first of the whole pool's shuffle; the reel carries a sample of it (some pools run to 150)
  const starterKeys = oneWheel ? qbPool.filter(q => q.starter === true).map(reelKey).sort().join(',') : ''
  const wheelIndex = Math.max(0, spinBase.current + seedSpins - 1)
  const starterDraw = useMemo(() => {
    if (!oneWheel) return []
    const all = qbPool.filter(q => q.starter === true).sort((a, b) => reelKey(a).localeCompare(reelKey(b)))
    const order = seededShuffle(all, `${seedPlan?.seed}:starters`)   // one order per build: nobody lands twice until the pool runs out
    return Array.from({ length: Math.min(WHEEL_ROWS, order.length) }, (_, k) => order[(wheelIndex + k) % order.length])
  }, [oneWheel, starterKeys, seedPlan?.seed, wheelIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  // Stable QB items — minimal placeholder until team is selected (QB reel is blurred/hidden)
  const qbReelItems = useMemo(() => {
    if (oneWheel) return starterDraw
    if (kOne) { const all = [...qbPool]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]] } return all }
    if (!selectedTeam) return qbPool.slice(0, 3)
    const base = oneTeamRoster(selectedTeam)
    // (a respin on a team of two keeps both in: taking one out would just hand over the other)
    let arr = excludedQB && base.length > 2 ? base.filter(q => q !== excludedQB) : [...base]
    // the guided first game (owner 12-01): its spins land on good to elite players, not just the best: the team's
    // better half by their average rating (at least two to land on)
    if (isGuided() && arr.length > 2) {
      const avg = q => { const v = Object.values(q.attrs ?? {}).filter(x => typeof x === 'number'); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
      const ranked = [...arr].sort((a, b) => avg(b) - avg(a))
      arr = ranked.slice(0, Math.max(2, Math.ceil(ranked.length / 2)))
    }
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }, [selectedTeam, excludedQB, spinCount, oneWheel, starterDraw, kOne, teamLock, usedKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Daily Challenge outcomes
  const teamIndex = spinBase.current + (ownSpins ? seedSpins : spinCount) - 1
  const teamTarget = useMemo(() => {
    if (!seedPlan || spinCount < 1) return null
    // (a plan with its own dealer, SIXTY FEET's lib/sixty/core.js dealSpin: the club and the player both come from it)
    if (seedPlan.deal) return seedPlan.deal({ i: teamIndex, free: freeTeam, draw: playerDraw })?.team ?? null
    const sorted = [...teamReelItems].sort((a, b) => a.short.localeCompare(b.short))
    // Compete: a respin is this seat's own draw, seeded too (respinSeed) so the server can check it.
    // A team respin never lands on the team it respins (that wasted the respin: same team, and on a
    // one-player team the same player too): the same pick as competeCore respinTeam (lib/seatSpin.js)
    return dealTeam({ seed: seedPlan.seed, respinSeed: seedPlan.respinSeed, sorted, i: teamIndex, free: freeTeam })
  }, [seedPlan, spinCount, teamReelItems, teamIndex, freeTeam])
  const playerTarget = useMemo(() => {
    // a respun team or a player respin is the player's own draw (seeded by the seat in Compete)
    const own = ownSpins && (freeTeam || playerDraw > 0)
    if (!seedPlan || !selectedTeam || (own && !seedPlan.respinSeed)) return null
    if (seedPlan.deal) return seedPlan.deal({ i: teamIndex, free: freeTeam, draw: playerDraw })?.player ?? null
    const roster = oneTeamRoster(selectedTeam).sort((a, b) => a.name.localeCompare(b.name))
    // (a player respin never lands on the player the spin dealt, everywhere: the same rule as Compete's
    // server check. A team of two shows both on the wheel, and the respin always lands on the other one)
    return dealPlayer({ seed: seedPlan.seed, respinSeed: seedPlan.respinSeed, roster, team: selectedTeam, i: teamIndex, draw: playerDraw, own, free: freeTeam })
  }, [seedPlan, selectedTeam, teamIndex, playerDraw, freeTeam, teamLock, usedKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Compete: which seeded draw this player came from, so the server can check it
  // (competeCore dealtBy): spin #i, a regular spin, a player respin or a team respin
  const chipSpin = seedPlan?.respinSeed ? { i: teamIndex, how: freeTeam ? 'tr' : playerDraw > 0 ? 'pr' : 'spin', d: playerDraw } : null

  const visibleCategories = isRB ? RB_CATEGORIES : categoriesData
  // The position circle on the player's card: basketball's PG..C, and football's spot where a group has more than one
  // (the line's LT/LG/C/RG/RT, EDGE/DT, the secondary's CB/S), in its group's colour (the owner, 11-13)
  const fbSpot = !selectedQB || selectedQB.position ? null
    : (isOL || isDL) ? selectedQB.pos ?? null
    : isDB ? ({ cb: 'CB', s: 'S' })[selectedQB.subpos] ?? null : null
  // (every card has one, the owner 11-13: football's group where a group has one spot, QB RB WR TE LB K)
  const fbGroup = isBucket || isSoccer || isBaseball ? null : isK ? 'K' : isOL ? 'OL' : isDL ? 'DL' : isDB ? 'DB' : isLB ? 'LB' : isTE ? 'TE' : isWR ? 'WR' : isRB ? 'RB' : 'QB'
  const revealPos = selectedQB?.position ?? fbSpot ?? (selectedQB ? fbGroup : null)
  const revealPosColor = selectedQB?.position ? POS_COLORS[selectedQB.position] ?? selectedQB.color : POS_COLORS[fbGroup] ?? selectedQB?.color
  // (baseball: a pitch he doesn't throw is null on his card, not his to give: never offered, never an F)
  const gives = type => !isBaseball || selectedQB?.attrs?.[type] != null
  const hasAvailableChips = isDone && selectedQB && visibleCategories.some(cat =>
    cat.types.some(type => types.includes(type) && !build[type] && gives(type))
  )

  // Preload headshots + logo while QB reel is spinning so card appears instantly
  useEffect(() => {
    if (!selectedTeam) return
    const logo = new Image()
    logo.src = group?.logo ? group.logo(selectedTeam) : `${logoDir}${selectedTeam.short}.png`
    qbReelItems.forEach(qb => {
      const file = qb.headshot ?? headshotsMap[qb.name]
      if (file) {
        const img = new Image()
        img.src = `${headshotsDir}${file}.webp`
      }
    })
  }, [selectedTeam, qbReelItems])


  return (
    <div className="spin-panel-wrap">
      <SpinHint empty={pickedN === 0} />
      {IS_APP && onReset && <QuitConfirm open={resetAsk} eyebrow="" z={1400} title="Reset the build?"
        body={`${pickedN} of ${types.length} ${pickedN === 1 ? 'trait is' : 'traits are'} picked. A reset clears the build and starts it over.`}
        stay="KEEP THE BUILD" leave="RESET" onStay={() => setResetAsk(false)} onLeave={() => { setResetAsk(false); onReset() }} />}
      {onReset && (
        <button className="spin-panel-reset-tab" onClick={askReset}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
          </svg>
          <span>Reset</span>
        </button>
      )}
    <aside className="spin-panel" style={isDone && selectedQB ? { '--qb-color': selectedQB.color, '--qb-color2': SPORT_LINE[isBucket ? 'bucket' : isSoccer ? 'soccer' : isBaseball ? 'baseball' : 'nfl'], '--qb-bg': SPORT_PANEL[isBucket ? 'bucket' : isSoccer ? 'soccer' : isBaseball ? 'baseball' : 'nfl'] } : undefined}>
      {isSpinning && <div className="spin-blocker" />}
      <div className={`spin-panel-body${isDone && selectedQB ? ' has-card' : ''}`}>
        <div className="spin-panel-static">
          <div className="spin-top-row">
            {!forceHide && (
              <button className={`grade-toggle-btn${hideGrades ? ' grade-toggle-off' : ' grade-toggle-on'}`} onClick={toggleGrades}>
                {hideGrades ? 'TURN ON GRADES' : 'TURN OFF GRADES'}
              </button>
            )}
          </div>
          <div className={`reels-wrap${reelSkin ? ` rs-on ${reelSkin}` : ''}`}>
            <div className="reel-tri reel-tri-l" />
            <div className={`reels-row${oneWheel || kOne || teamLock ? ' reels-row--one' : ''}`}>
              {!oneWheel && !teamLock && <div className={kOne ? 'reel-ghost' : 'reel-pass'}><SlotReel
                label={teamLabel}
                items={teamReelItems}
                spinning={isSpinningTeam}
                idle={!paused && !isSpinning && !selectedTeam}
                locked={!!selectedTeam}
                blurred={hideTeamResult && !!selectedTeam}
                getDisplay={group?.display ?? getTeamDisplay ?? (t => t.short)}
                getSub={getTeamSub ?? (t => t.name.split(' ').slice(-1)[0])}
                onStop={handleTeamStop}
                durationMs={kOne ? 40 : 800}
                jitterMs={kOne ? 0 : 1000}
                target={teamTarget}
              /></div>}
              <SlotReel
                label={teamLock ? `${lockedTeam.short} ${pLabel}` : pLabel}
                items={qbReelItems}
                spinning={isSpinningQB}
                idle={!paused && !isSpinning && !selectedQB}
                locked={!!selectedQB && phase === 'done'}
                getDisplay={q => q.name.split(' ')[0]}
                getSub={getPlayerSub ?? (q => q.name.split(' ').slice(1).join(' '))}
                onStop={handleQBStop}
                durationMs={oneWheel || kOne ? 1700 : 1100}
                jitterMs={400}
                blurred={!kOne && !teamLock && (phase === 'team' || phase === 'team-done')}
                fast={!kOne && qbRespinUsed > 0}
                target={oneWheel ? starterDraw[0] ?? null : playerTarget}
              />
            </div>
            <div className="reel-tri reel-tri-r" />
          </div>

          <div className="spin-btn-wrap">
            {adNote && <p className="spin-ad-note" role="status">{adNote}</p>}
            {isDone && !complete && !oneWheel ? (
              <div className={`spin-respin-split${soloTeam || teamLock ? ' spin-respin-split--one' : ''}`}>
                {!teamLock && <button
                  className={`spin-respin-half spin-respin-team${teamRespinUsed >= 1 ? ' spin-respin-used' : ''}`}
                  onClick={teamRespinUsed < 1 ? handleTeamRespin : undefined}
                  disabled={teamRespinUsed >= 1}
                  onPointerDown={e => {
                    if (teamRespinUsed >= 1) return
                    const el = e.currentTarget
                    el.style.transform = 'scale(0.97) translateZ(0)'
                    setTimeout(() => { el.style.transform = '' }, 160)
                  }}
                >
                  RESPIN {kOne ? 'KICKER' : group?.respin ?? (isSoccer ? teamLabel : 'TEAM')} <span className="spin-btn-badge">{Math.max(0, 1 - teamRespinUsed)}</span>
                </button>}
                {!soloTeam && !teamLock && <div className="spin-respin-divider" />}
                {soloTeam ? null : qbRespinUsed >= maxPlayerRespin && canEarn ? (
                  <button className="spin-respin-half spin-respin-player spin-respin-earn" onClick={earnRespin} disabled={adBusy}>
                    {adBusy ? 'LOADING…' : 'WATCH VIDEO'} <span className="spin-btn-badge">AD +1</span>
                  </button>
                ) : <button
                  className={`spin-respin-half spin-respin-player${qbRespinUsed >= maxPlayerRespin ? ' spin-respin-used' : ''}`}
                  onClick={qbRespinUsed < maxPlayerRespin ? handleQBRespin : undefined}
                  disabled={qbRespinUsed >= maxPlayerRespin}
                  onPointerDown={e => {
                    if (qbRespinUsed >= maxPlayerRespin) return
                    const el = e.currentTarget
                    el.style.transform = 'scale(0.97) translateZ(0)'
                    setTimeout(() => { el.style.transform = '' }, 160)
                  }}
                >
                  RESPIN PLAYER <span className="spin-btn-badge">{Math.max(0, maxPlayerRespin - qbRespinUsed)}</span>
                </button>}
              </div>
            ) : (
              <button
                className={`spin-btn${isDone && (complete || oneWheel) ? ' spin-btn-wait' : ''}`}
                onClick={handleSpin}
                disabled={isSpinning || complete || (oneWheel && (isDone || !starterDraw.length))}
              >
                SPIN
              </button>
            )}
            {onReset && (
              <button className="spin-reset-circle" onClick={askReset} disabled={phase === 'team' || phase === 'team-done' || phase === 'qb'} aria-label="Reset build">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                  <path d="M3 3v5h5"/>
                </svg>
                <span className="spin-reset-circle-lbl">Reset</span>
              </button>
            )}
          </div>


          {isDone && selectedQB && (
            <div className="qb-reveal-card" style={{ '--qb-color': selectedQB.color, '--qb-color2': SPORT_LINE[isBucket ? 'bucket' : isSoccer ? 'soccer' : isBaseball ? 'baseball' : 'nfl'], '--qb-bg': SPORT_PANEL[isBucket ? 'bucket' : isSoccer ? 'soccer' : isBaseball ? 'baseball' : 'nfl'] }}>
              <div className="qb-reveal-hero">
                <QBAvatar
                  photo={photoOr((selectedQB.headshot ?? headshotsMap[selectedQB.name]) ? `${headshotsDir}${selectedQB.headshot ?? headshotsMap[selectedQB.name]}.webp` : headshotFallback(selectedQB.skin), selectedQB, artLeague)}
                  team={selectedQB.team}
                  color={selectedQB.color}
                  size={56}
                  logoDir={logoDir}
                />
              </div>
              <div className="qb-reveal-text">
                <div className="qb-reveal-name">{selectedQB.name}</div>
                {selectedQB.years && (
                  <div className="qb-reveal-year">{selectedQB.years}</div>
                )}
              </div>
              {revealPos && (
                <div className={`qb-reveal-pos${revealPos.length > 2 ? ' is-long' : ''}`} style={{ '--pos': revealPosColor }}>
                  {revealPos}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="spin-panel-scroll">
          {isDone && selectedQB && (
            hasAvailableChips ? (
              <>
                {/* grades switched off by the player (the navbar's GRADES switch, kept on this device): say so on the card
                    and put the way back right here, so the grey chips never read as missing ratings (player report 12-10) */}
                {hideGrades && !forceHide && (
                  <button type="button" className="spin-grades-off" onClick={() => setGradesHidden(false)}>
                    <span>GRADES ARE OFF</span><b>SHOW GRADES</b>
                  </button>
                )}
                {(isLite || types.length <= 4)
                  ? types.filter(t => !build[t] && gives(t)).map(t => {
                      const meta = attrMap[t]
                      const val  = selectedQB.attrs[t]
                      return <Chip artLeague={artLeague} key={t} spin={chipSpin} sandbox={oneWheel} type={t} meta={meta} val={val} selectedQB={selectedQB} draggingType={draggingType} onChipTap={onChipTap} onDragStart={onDragStart} onDragEnd={onDragEnd} setDraggingType={setDraggingType} hideGrades={forceHide || hideGrades} headshotsMap={headshotsMap} headshotsDir={headshotsDir} isBucket={isBucket} isWR={isWR} headshotFallback={headshotFallback} />
                    })
                  : visibleCategories.map((cat, catIdx) => {
                      const available = cat.types.filter(type => types.includes(type) && !build[type] && gives(type))
                      // (SIXTY FEET: an open pitch slot this pitcher can't fill says so on the slot, not just missing)
                      const cant = noPitchNote ? cat.types.filter(type => types.includes(type) && !build[type] && !gives(type)) : []
                      if (!available.length && !cant.length) return null
                      return (
                        <div key={cat.id} className="attr-category-section">
                          <div className="attr-category-hd">
                            <div className="attr-category-line" />
                            <span className="attr-category-lbl">{cat.label}</span>
                            <div className="attr-category-line" />
                          </div>
                          {available.map(type => {
                            const meta = attrMap[type]
                            const val  = selectedQB.attrs[type]
                            return <Chip artLeague={artLeague} key={type} spin={chipSpin} sandbox={oneWheel} type={type} meta={meta} val={val} selectedQB={selectedQB} draggingType={draggingType} onChipTap={onChipTap} onDragStart={onDragStart} onDragEnd={onDragEnd} setDraggingType={setDraggingType} hideGrades={forceHide || hideGrades} headshotsMap={headshotsMap} headshotsDir={headshotsDir} isBucket={isBucket} isWR={isWR} headshotFallback={headshotFallback} />
                          })}
                          {cant.map(type => (
                            <div key={type} className={`attr-chip attr-chip-${type} attr-chip--cant`} aria-disabled="true">
                              <div className="chip-text"><span className="chip-name">{attrMap[type]?.label ?? type}</span><span className="chip-qb">{selectedQB.name}</span></div>
                              <span className="chip-cant">DOESN'T THROW IT</span>
                            </div>
                          ))}
                        </div>
                      )
                    })
                }
              </>
            ) : (
              <div className="spin-hint-text">
                {complete ? 'All slots filled' : `All available slots filled for this ${pLabel}`}
              </div>
            )
          )}

          {!isDone && !complete && (
            <div className="spin-hint-text" style={{ marginBottom: '40px' }}>
              Spin to select an attribute for your build.
            </div>
          )}

          {complete && (
            <div className="spin-hint-text" style={{ color: 'var(--accent)', paddingTop: 4 }}>
              {/* (soccer: the button under it says what's next, the season, the career or the next player) */}
              All {types.length} slots filled
            </div>
          )}
        </div>
        {/* the 320x50 (phones on the website: lib/ads.js rampSpinAd), at the bottom of the panel, away from the spin buttons
            (owner 11-13). Its space is kept from the start so nothing moves when it fills. The dev server outlines it (is-dev) */}
        {!adsDisabled && <div className={`spin-ad-slot${import.meta.env.DEV ? ' is-dev' : ''}`}><div id={SPIN_AD_ID} /></div>}
      </div>
    </aside>
    </div>
  )
}
