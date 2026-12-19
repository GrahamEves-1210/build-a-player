import { useEffect, useRef, useState } from 'react'
import { AwardCard } from '../sim/SimKit'
import { reducedMotion } from '../simFlow'
import { sfx, haptic } from '../../lib/juice'
import { earnGoat } from '../../lib/progress'
import { IconCaret } from './icons'
import './goat-trophy.css'

// The GOAT counter's trophy (owner 12-17): the brand goat's head cast in gold, no plinth (owner 12-18) (scripts/brand/goat-trophy.mjs).
// One for every No. 1 all-time finish (lib/progress.js earnGoat). Not an achievement: a count, the head of the Profile
// showcase, and the moment one is won (GoatMoment) in the season's GOAT status or the career.
const SRC = { sm: '/brand/goat/goat-trophy-210.webp?v=3', md: '/brand/goat/goat-trophy-420.webp?v=3', lg: '/brand/goat/goat-trophy.webp?v=3' }

// A No. 1 all-time finish on a screen: counted as soon as the screen knows it (on), once per event key (lib/progress.js
// earnGoat), and its moment shown once the screen reveals it (show). A GOAT already counted (a reload, the screen
// mounted again) is never celebrated twice. -> [goat to celebrate or null, close]
export function useGoatWin(on, key, info, show = true) {
  const won = useRef(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!on || !key) return
    const g = earnGoat(key, info)
    if (g?.fresh) won.current = g
  }, [on, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!show || !won.current || open === 'done') return undefined
    const t = setTimeout(() => setOpen(true), 700)
    return () => clearTimeout(t)
  }, [show, on, key]) // eslint-disable-line react-hooks/exhaustive-deps
  return [open === true ? won.current : null, () => setOpen('done')]
}

// the statue (dim: none won yet, a dark silhouette; shine: one light sweep across it when it shows, never a loop)
export function GoatTrophyArt({ size = 'md', dim = false, shine = false, className = '' }) {
  const src = SRC[size] ?? SRC.md
  const sweep = shine && !dim && !reducedMotion()
  return (
    <span className={`gt-art gt-art--${size}${dim ? ' is-dim' : ''}${sweep ? ' is-shine' : ''}${className ? ` ${className}` : ''}`} style={{ '--gt-src': `url(${src})` }} aria-hidden="true">
      <img src={src} alt="" draggable={false} decoding="async" />
      {sweep && <i className="gt-sweep" />}
    </span>
  )
}

// the number going up: the old count, then the new one (Reduce Motion: the new one, straight away)
function CountStep({ from, to, delay = 900 }) {
  const still = reducedMotion()
  const [v, setV] = useState(still ? to : from)
  useEffect(() => {
    if (still || from === to) return undefined
    const t = setTimeout(() => { setV(to); sfx('claim'); haptic('success') }, delay)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <b key={v} className={`gt-step${v === to && !still ? ' is-up' : ''}`}>{v}</b>
}

// The moment a GOAT is won, as the league's awards graphic (the kit's AwardCard): the gold statue, GOAT No. n, the
// line that earned it, the player's name, the count stepping up.
// goat: { no, n } (lib/progress.js earnGoat); eyebrow / title / deck: the words of where it happened
export function GoatMoment({ goat, name, eyebrow, deck, whoSub = null, onClose }) {
  const n = goat?.n ?? 1
  return (
    <AwardCard eyebrow={eyebrow} kicker="No. 1 all-time" title={`GOAT No. ${goat?.no ?? n}`} deck={deck}
      art={<GoatTrophyArt size="md" shine className="gt-art--moment" />}
      who={name || 'Guest'} whoSub={whoSub}
      stats={[[<CountStep key="n" from={Math.max(0, n - 1)} to={n} />, n === 1 ? 'GOAT' : 'GOATS']]}
      sound onClose={onClose} look="gt-moment" />
  )
}

// Profile → Showcase, its head: the statue large, the count in the display type. None yet: the statue dark, and how
// one is won in a line.
// goats: the progress store's map (event key → { from: 'season' | 'career', … })
// (count: a friend's profile, where only the number is public: accounts.cos.goats)
// (onOpen: the trophy and the count are one button, to the list of GOATs and the builds behind them)
export function GoatShowcase({ goats = {}, count = null, friend = false, onOpen = null }) {
  const all = Object.values(goats || {}), n = count ?? all.length, won = n > 0
  const seasons = all.filter(g => g?.from !== 'career').length, careers = n - seasons
  const split = [seasons ? `${seasons} ${seasons === 1 ? 'SEASON' : 'SEASONS'}` : null, careers ? `${careers} ${careers === 1 ? 'CAREER' : 'CAREERS'}` : null].filter(Boolean).join(', ')
  const tap = won && onOpen
  const Tag = tap ? 'button' : 'section'
  return (
    <Tag {...(tap ? { type: 'button', onClick: onOpen } : {})} className={`gt-show${won ? '' : ' is-none'}${friend ? ' gt-show--friend' : ''}${tap ? ' is-tap' : ''}`}
      aria-label={won ? `GOAT trophies: ${n}${tap ? '. View the builds' : ''}` : 'GOAT trophies: none yet'}>
      <GoatTrophyArt size={friend ? 'sm' : 'lg'} dim={!won} shine={won} className="gt-art--show" />
      <div className="gt-show-txt">
        <span className="gt-show-n">{won ? n : 0}</span>
        <span className="gt-show-l">{n === 1 ? 'GOAT' : 'GOATS'}</span>
        {won ? (split && count == null ? <span className="gt-show-split">{split}</span> : null) : friend ? null : <p className="gt-show-how">Finish No. 1 all-time in a season or a career</p>}
        {tap && <span className="gt-show-go">VIEW THE BUILDS <IconCaret dir="right" size={13} /></span>}
      </div>
    </Tag>
  )
}
