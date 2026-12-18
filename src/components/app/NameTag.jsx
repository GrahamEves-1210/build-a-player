import { useEffect, useState } from 'react'
import { useProgress, progressUser } from '../../lib/progress'
import { itemById } from '../../lib/cosmetics'
import { useCosOf } from '../../lib/peopleCos'
import { getUsername } from '../../lib/discord'
import {
  IconFootball, IconBasketball, IconCrown, IconFlame, IconBolt, IconStar, IconTrophy, IconMedal, IconRing,
  IconTarget, IconShield, IconCoin, IconPodium, IconClipboard, IconVersus, IconWhistle, IconHelmet, IconHoop, IconSoccer, IconBaseball,
} from './icons'
import '../../app-shop.css'
import { RUNNER, DUNKER } from './mascotPaths'
import { STREAK_MIN } from '../../lib/winStreak'
import { StagePreview } from './StageBackdrop'

// Cosmetics, drawn: a username with its color, effect and nameplate, and the
// avatar badge. `cos` is { avatar, nameColor, nameFx, plate } (item ids) — the
// player's own when `self` (or when `uid` is mine), what another player shared
// (chat, lobbies), or looked up by their account id (`uid`: leaderboards, results).

// Whose look to draw: mine (live), the one passed in, or theirs by account id
function useCosFor({ self, cos, uid }) {
  const mine = useMyCos()
  const p = useProgress()
  const theirs = useCosOf(!self && !cos ? uid : null)
  if (self || (uid && uid === p.user?.id)) return mine
  return cos || theirs || {}
}

// the logo's two players as avatar glyphs (traced paths, components/app/mascotPaths.js)
const figureGlyph = m => ({ size = 24 }) => (
  <svg width={size} height={size} viewBox={`${-(Math.max(m.w, m.h) - m.w) / 2} ${-(Math.max(m.w, m.h) - m.h) / 2} ${Math.max(m.w, m.h)} ${Math.max(m.w, m.h)}`} aria-hidden="true">
    <path fill="currentColor" fillRule="evenodd" d={m.d} />
  </svg>
)
const IconRunner = figureGlyph(RUNNER)
const IconDunker = figureGlyph(DUNKER)

export const GLYPHS = {
  runner: IconRunner, dunker: IconDunker,
  football: IconFootball, basketball: IconBasketball, crown: IconCrown, flame: IconFlame, bolt: IconBolt, star: IconStar,
  trophy: IconTrophy, medal: IconMedal, ring: IconRing, target: IconTarget, shield: IconShield, coin: IconCoin,
  podium: IconPodium, clipboard: IconClipboard, versus: IconVersus, whistle: IconWhistle, helmet: IconHelmet, hoop: IconHoop,
  soccer: IconSoccer, baseball: IconBaseball,
}

export function useMyCos() {
  const p = useProgress()
  return { avatar: p.equip?.avatar ?? null, nameColor: p.equip?.nameColor ?? null, nameFx: p.equip?.nameFx ?? null, plate: p.equip?.plate ?? null, winFx: p.equip?.winFx ?? null, winSound: p.equip?.winSound ?? null }
}

// Only ids the catalog knows are drawn (anything else a peer sends is ignored)
const known = (id, slot) => (itemById(id)?.slot === slot ? id : null)

export function NameText({ name, color, fx, className = '' }) {
  const nc = known(color, 'nameColor'), nfx = known(fx, 'nameFx')
  const text = name || 'Guest'
  const wave = nfx === 'nfx-wave'
  const el = (
    <span className={`nt${nc ? ` ${nc} nt-colored` : ''}${nfx ? ` ${nfx}` : ''}${className ? ` ${className}` : ''}`} data-text={text} style={wave ? { '--n': [...text].length } : undefined}>
      {wave
        ? [...text].map((ch, i) => <span key={i} className="nt-ch" style={{ '--i': i }}>{ch === ' ' ? ' ' : ch}</span>)
        : text}
    </span>
  )
  // these two glow from a layer behind the name, not from the name itself
  if (nfx === 'nfx-pro-aura' || nfx === 'nfx-spotlight') return <span className="nt-halo-host"><span className={`nt-halo nt-halo--${nfx}`} aria-hidden="true" />{el}</span>
  return el
}

// A win streak online (lib/winStreak.js, owner 12-02): the flame and the number, after a name, from three in a row
// (min: the auction menu shows his own from one). Still: no flicker, no loop
export function StreakFlame({ n, min = STREAK_MIN, className = '' }) {
  if (!(Number.isInteger(n) && n >= min)) return null
  return (
    <span className={`ntag-streak${n >= 10 ? ' is-big' : ''}${className ? ` ${className}` : ''}`} title={`${n} wins in a row`} aria-label={`${n} wins in a row`}>
      <IconFlame size={13} /><b>{n}</b>
    </span>
  )
}

// A name with its look. plate: draw the nameplate behind it (cards, chat, lobby).
// Another player's name with their account id opens their profile when tapped
// (AppTabBar's PlayerSheet); link={false} where a tap already opens it.
// streak: his online win streak in the mode on screen (the flame from three: StreakFlame)
export function NameTag({ streak = 0, ...props }) {
  if (!(Number.isInteger(streak) && streak >= STREAK_MIN)) return <NameTagBare {...props} />
  return <span className="ntag-st"><NameTagBare {...props} /><StreakFlame n={streak} /></span>
}
function NameTagBare({ name, cos, uid = null, self: self0 = false, plate = true, className = '', link = true }) {
  const P = useProgress(), me = progressUser()?.id ?? P.user?.id
  // (owner 12-18: a Career player's own name, "Rome Coleman", never wears the account's look: `self` draws it only on
  // the account's own label, his username or Guest)
  const own = getUsername(progressUser()) || 'Guest'
  const self = self0 && (name == null || String(name).trim().toLowerCase() === own.toLowerCase())
  const c = useCosFor({ self, cos: self0 && !self ? {} : cos, uid })
  const pl = plate ? known(c.plate, 'plate') : null
  const inner = <NameText name={name} color={c.nameColor} fx={c.nameFx} />
  const tag = !pl
    ? <span className={`ntag${className ? ` ${className}` : ''}`}>{inner}</span>
    : <span className={`ntag np ${pl}${className ? ` ${className}` : ''}`}><span className="np-shine" aria-hidden="true" />{inner}</span>
  if (!link || self || !uid || uid === me) return tag
  const open = e => { e.preventDefault(); e.stopPropagation(); window.dispatchEvent(new CustomEvent('bap:player', { detail: { id: uid, username: name } })) }
  return (
    <span className="ntag-link" role="button" tabIndex={0} aria-label={`${name || 'Guest'}'s profile`} onClick={open}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') open(e) }}>{tag}</span>
  )
}
// The illustrated avatars (avatarArt.jsx, items with `art`) are their own chunk: it
// loads the first time one is drawn, so pages without one never fetch it
let ART = null, artLoad = null
const loadArt = () => artLoad || (artLoad = import('./avatarArt').then(m => (ART = m.AVATAR_ART), () => { artLoad = null; return null }))
function useArt(key) {
  const [, redraw] = useState(0)
  useEffect(() => {
    if (!key || ART) return
    let on = true
    loadArt().then(a => { if (on && a) redraw(n => n + 1) })
    return () => { on = false }
  }, [key])
  return key && ART ? ART[key] ?? null : null
}

export function AvatarBadge({ cos, uid = null, self = false, name, size = 44, level = null, className = '' }) {
  const c = useCosFor({ self, cos, uid })
  const av = itemById(known(c.avatar, 'avatar'))
  const initial = (name || '?').trim().slice(0, 1).toUpperCase()
  const Art = useArt(av?.img ? null : av?.art)
  const Glyph = av && !av.art && av.glyph !== 'mono' ? GLYPHS[av.glyph] : null
  return (
    <span className={`avb${av ? ` avp-${av.pal}${av.anim ? ` ava-${av.anim}` : ''}` : ' avp-none'}${className ? ` ${className}` : ''}`} style={{ width: size, height: size, '--avs': `${size}px` }}>
      <span className="avb-ring" aria-hidden="true" />
      {av?.img ? <span className="avb-art avb-img" aria-hidden="true"><img src={av.img} alt="" loading="lazy" decoding="async" draggable={false} /></span> : av?.art ? (Art && <span className="avb-art" aria-hidden="true"><Art /></span>) : Glyph ? <Glyph size={Math.round(size * 0.56)} /> : <span className="avb-init">{initial}</span>}
      {level != null && <span className="avb-lvl">{level}</span>}
    </span>
  )
}

// A lobby entrance (Compete, Blacktop): plays once on the seat it's in when a player
// takes it (keyed by the player, so it replays only for someone new). The seat needs
// the ent-host class (position: relative).
export function Entrance({ cos }) {
  const id = known(cos?.entrance, 'entrance')
  return id ? <span className={`ent ${id}`} aria-hidden="true" /> : null
}
// The shop's look at one: a seat that plays it every few seconds
function EntrancePreview({ id, name, big }) {
  const [n, setN] = useState(0)
  useEffect(() => { if (!id) return; const t = setInterval(() => setN(x => x + 1), 2600); return () => clearInterval(t) }, [id])
  return (
    <span className={`ip-ent ent-host${big ? ' is-big' : ''}`}>
      <AvatarBadge self name={name} size={big ? 34 : 24} />
      <span className="ip-ent-name"><NameText name={name} /></span>
      {id && <span key={n} className={`ent ${id}`} aria-hidden="true" />}
    </span>
  )
}

// The reel sample's three teams, from the game it's shown in (football's DAL, KC, LAR sat in the basketball, soccer and
// baseball shops too; audit 12-15)
const REEL_TEAMS = { nfl: ['DAL', 'KC', 'LAR'], bucket: ['BOS', 'LAL', 'MIA'], soccer: ['ARS', 'BAR', 'PSG'], baseball: ['NYY', 'LAD', 'CHC'] }

// Item previews for the shop tiles (a default of a slot: { slot, id: null })
export function ItemPreview({ item, name = 'Guest', big = false }) {
  if (!item) return null
  const reelTeams = (typeof window !== 'undefined' && REEL_TEAMS[window.__bapPage?.sport]) || REEL_TEAMS.nfl
  if (item.slot === 'entrance') return <EntrancePreview id={item.id} name={name} big={big} />
  if (item.slot === 'reel') return (
    <span className={`ip-reel${item.id ? ` rs-on ${item.id}` : ''}${big ? ' is-big' : ''}`}>
      <span className="ip-reel-lbl">TEAM</span>
      <span className="ip-reel-win"><span className="ip-reel-row">{reelTeams[0]}</span><span className="ip-reel-row is-sel">{reelTeams[1]}</span><span className="ip-reel-row">{reelTeams[2]}</span></span>
    </span>
  )
  if (item.slot === 'avatar') return <AvatarBadge cos={{ avatar: item.id }} name={name} size={big ? 96 : 58} />
  if (item.slot === 'nameColor') return <span className="ip-name"><NameText name={name} color={item.id} /></span>
  if (item.slot === 'nameFx') return <span className="ip-name"><NameText name={name} color={big ? null : 'nc-ice'} fx={item.id} /></span>
  if (item.slot === 'stage') return <StagePreview id={item.id} big={big} />
  if (item.slot === 'court') return <img className={`ip-court${big ? ' is-big' : ''}`} src={big ? item.img : item.thumb} alt={item.name} loading="lazy" draggable={false} />
  if (item.slot === 'plate') return <span className={`ntag np ${item.id} ip-plate`}><span className="np-shine" aria-hidden="true" /><NameText name={name} /></span>
  return <span className={`ip-fx ip-fx--${item.slot}`}><span className={`ip-fx-ico ip-${item.id}`} /></span>
}
