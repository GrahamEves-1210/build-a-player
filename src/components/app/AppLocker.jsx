import { useRef, useState } from 'react'
import './ovh-hub.css'
import './shop-v2.css'
import { useProgress, equip, owns, myVictory } from '../../lib/progress'
import { SLOTS, SLOT_GROUPS, RARITY, ITEMS, itemById, DEFAULTS } from '../../lib/cosmetics'
import { getUsername } from '../../lib/discord'
import { sfx, haptic, previewVictory } from '../../lib/juice'
import { NameTag, AvatarBadge, ItemPreview } from './NameTag'
import { CoinPill } from './AppShop'
import { IconClose, IconCheck, IconPlay, IconBag } from './icons'
import { SectionHead } from '../ui/Bap'
import { IS_APP } from '../../lib/platform'
import { MetalTitle, SkewButton } from './ui2/kit'
import { SlantChips } from './ui2/SlantTabs'
import './ui2/shop.css'
import { APP_CLEAN } from '../../lib/appClean'

// The Locker (app): everything you own, in one place, one tap to wear it.
// Your look up top (avatar, name color + effect, nameplate), your victory
// effect and sound below it, then a row per slot.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// The app's Locker on the UI2 kit (12-18): the Shop's own pieces, so the two read as one place. The metal title and the
// close key, the player's look on one plate (the victory with its PLAY key), the slots on slanted chips, the slot's
// looks as the Shop's tiles (a tap wears it; the lit rim is the one on), and a last tile back to the Shop's slot.
function AppLockerU2({ onClose }) {
  const p = useProgress()
  const name = getUsername(p.user) || 'Guest'
  const v = myVictory()
  const put = (slot, id) => {
    const cur = p.equip?.[slot] ?? null
    if (cur === id) return
    if (equip(slot, id)) {
      sfx('equip'); haptic('medium')
      if (slot === 'winFx' && id) previewVictory(id, null)
      if (slot === 'winSound' && id) setTimeout(() => sfx(id), 120)
    }
  }
  const [slot, setSlot] = useState('avatar')
  const bodyRef = useRef(null)
  const ownedN = ITEMS.filter(i => owns(i.id) && !i.free).length
  const slots = SLOT_GROUPS.flatMap(g => g.slots).map(id => SLOTS.find(s => s.id === id)).filter(Boolean)
  const sl = SLOTS.find(s => s.id === slot)
  const mine = ITEMS.filter(i => i.slot === sl.id && owns(i.id)).sort((a, b) => (sl.id === 'court' || sl.id === 'stage' ? 0 : b.rarity - a.rarity))
  const cur = p.equip?.[sl.id] ?? DEFAULTS[sl.id]
  const hasNone = DEFAULTS[sl.id] === null
  const wide = ['plate', 'court', 'nameFx', 'nameColor', 'stage'].includes(sl.id)
  const foot = on => <span className="u2s-tile-foot"><span className={`u2s-own${on ? ' is-on' : ''}`}>{APP_CLEAN ? (on ? 'Equipped' : 'Equip') : on ? 'EQUIPPED' : 'EQUIP'}</span></span>
  return (
    <div className="ag-screen hub-fit u2s u2lk">
      <header className="hub-top u2lk-top">
        <div className="u2lk-bar">
          <MetalTitle as="h1" className="u2s-title">Locker</MetalTitle>
          <button type="button" className="u2lk-x" onPointerDown={() => haptic('light')} onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>
        <div className="u2s-panel u2lk-me">
          <AvatarBadge self name={name} size={52} />
          <span className="u2lk-who">
            <b className="u2lk-name"><NameTag self name={name} /></b>
            <small>{ownedN} {APP_CLEAN ? 'owned' : 'OWNED'}</small>
          </span>
          <span className="u2lk-win">
            <small>{APP_CLEAN ? 'Victory' : 'VICTORY'}</small>
            <b>{itemById(v.fx)?.name ?? 'Confetti'}</b>
          </span>
          <SkewButton variant="ghost" size="sm" className="u2lk-play" onClick={() => previewVictory(v.fx, v.sound)} aria-label={`Play the victory: ${itemById(v.fx)?.name ?? 'Confetti'}, ${itemById(v.sound)?.name ?? 'Air Horn'}`}>
            <IconPlay size={14} className="u2-upright" /> PLAY
          </SkewButton>
        </div>
        <SlantChips label="Slots" value={slot} onChange={id => { setSlot(id); bodyRef.current?.scrollTo({ top: 0 }) }}
          tabs={slots.map(s => ({ id: s.id, label: APP_CLEAN ? s.label : s.label.toUpperCase(), count: ITEMS.filter(i => i.slot === s.id && owns(i.id) && !i.free).length }))} />
      </header>

      <div className="hub-scroll u2lk-body" ref={bodyRef}>
        <div className={`u2s-grid${wide ? ' u2s-grid--plate' : ''}`} key={sl.id}>
          {hasNone && (
            <button type="button" className={`u2s-tile u2s-tile--${sl.id} r0${!cur ? ' is-equipped' : ''} u2-press`} style={{ '--rar': '#9fb3a8' }} onClick={() => put(sl.id, null)} aria-pressed={!cur}>
              <span className="u2s-tile-stage">
                {sl.id === 'reel' || sl.id === 'entrance' ? <ItemPreview item={{ slot: sl.id, id: null }} name={name} /> : sl.id === 'avatar' ? <AvatarBadge name={name} size={58} cos={{}} /> : sl.id === 'plate' ? <NameTag name={name} cos={{}} className="ip-name" /> : <span className="ip-name"><NameTag name={name} cos={{}} /></span>}
              </span>
              <b className="u2s-tile-name">{sl.id === 'avatar' ? 'Initial' : 'None'}</b>
              <span className="u2s-tile-rar">Default</span>
              {foot(!cur)}
            </button>
          )}
          {mine.map(i => {
            const on = cur === i.id
            return (
              <button key={i.id} type="button" className={`u2s-tile u2s-tile--${i.slot} r${i.rarity}${on ? ' is-equipped' : ''} u2-press`} style={{ '--rar': RARITY[i.rarity].color }} onClick={() => put(sl.id, i.id)} aria-pressed={on}>
                <span className="u2s-tile-stage"><ItemPreview item={i} name={name} /></span>
                <b className="u2s-tile-name">{i.name}</b>
                <span className="u2s-tile-rar">{RARITY[i.rarity].name}</span>
                {foot(on)}
              </button>
            )
          })}
          <button type="button" className="u2s-tile u2lk-shop u2-press" onClick={() => nav(`shop:${sl.id}`)}>
            <span className="u2s-tile-stage"><IconBag size={30} /></span>
            <b className="u2s-tile-name">{mine.length || hasNone ? 'Get more' : 'Shop'}</b>
            <span className="u2s-tile-rar">{sl.label}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

// The website's Locker, as it was before the app overhaul (the overhaul is the phone app's only)
function AppLockerWeb({ onClose }) {
  const p = useProgress()
  const name = getUsername(p.user) || 'Guest'
  const v = myVictory()
  const put = (slot, id) => {
    const cur = p.equip?.[slot] ?? null
    if (cur === id) return
    if (equip(slot, id)) {
      sfx('equip'); haptic('medium')
      if (slot === 'winFx' && id) previewVictory(id, null)
      if (slot === 'winSound' && id) setTimeout(() => sfx(id), 120)
    }
  }
  const owned = ITEMS.filter(i => owns(i.id))
  return (
    <div className="ag-screen lk">
      <div className="ag-screen-head">
        <div>
          <span className="ag-eyebrow">THE LOOK</span>
          <h1 className="ag-h1">Locker</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <CoinPill />
          <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
        </div>
      </div>

      <div className="lk-hero ag-pop">
        <div className="lk-hero-id">
          <AvatarBadge self name={name} size={72} level={p.signedIn ? p.lvl.level : null} />
          <span className="lk-hero-name"><NameTag self name={name} /></span>
        </div>
        <div className="lk-hero-win">
          <span><b>VICTORY</b>{itemById(v.fx)?.name ?? 'Confetti'}, {itemById(v.sound)?.name ?? 'Air Horn'}</span>
          <button className="ag-chip" onClick={() => previewVictory(v.fx, v.sound)}><IconPlay size={12} /> PLAY IT</button>
        </div>
        <span className="lk-hero-count">{owned.filter(i => !i.free).length} items owned</span>
      </div>

      {SLOT_GROUPS.map(g => (
        <div key={g.id} className="lk-group">
          <div className="lk-group-head"><SectionHead>{g.label}</SectionHead></div>
      {g.slots.map(id => SLOTS.find(s => s.id === id)).map(sl => {
        const mine = ITEMS.filter(i => i.slot === sl.id && owns(i.id)).sort((a, b) => (sl.id === 'court' || sl.id === 'stage' ? 0 : b.rarity - a.rarity))
        const cur = p.equip?.[sl.id] ?? DEFAULTS[sl.id]
        const hasNone = DEFAULTS[sl.id] === null
        return (
          <section key={sl.id} className="lk-slot">
            <div className="lk-slot-head">
              <span className="lk-slot-title">{sl.label.toUpperCase()}</span>
              <span className="lk-slot-cur">{cur ? itemById(cur)?.name : sl.id === 'avatar' ? 'Initial' : 'None'}</span>
            </div>
            <div className="lk-row">
              {hasNone && (
                <button className={`lk-tile${!cur ? ' is-on' : ''}`} style={{ '--rar': '#6ee7b7' }} onClick={() => put(sl.id, null)}>
                  <span className="lk-tile-stage">
                    {sl.id === 'reel' || sl.id === 'entrance' ? <ItemPreview item={{ slot: sl.id, id: null }} name={name} /> : sl.id === 'avatar' ? <AvatarBadge name={name} size={50} cos={{}} /> : <span className="ip-name"><NameTag name={name} cos={{}} /></span>}
                  </span>
                  <span className="lk-tile-name">{sl.id === 'avatar' ? 'Initial' : 'None'}</span>
                  {!cur && <span className="lk-tile-check"><IconCheck size={12} /></span>}
                </button>
              )}
              {mine.map(i => {
                const on = cur === i.id
                return (
                  <button key={i.id} className={`lk-tile${on ? ' is-on' : ''}`} style={{ '--rar': RARITY[i.rarity].color }} onClick={() => put(sl.id, i.id)}>
                    <span className="lk-tile-stage">{i.slot === 'avatar' ? <AvatarBadge cos={{ avatar: i.id }} name={name} size={50} /> : <ItemPreview item={i} name={name} />}</span>
                    <span className="lk-tile-name">{i.name}</span>
                    {on && <span className="lk-tile-check"><IconCheck size={12} /></span>}
                  </button>
                )
              })}
              <button className="lk-tile lk-tile--shop" onClick={() => nav(`shop:${sl.id}`)}>
                <span className="lk-tile-stage"><IconBag size={26} /></span>
                <span className="lk-tile-name">{mine.length || hasNone ? 'Get more' : 'Shop'}</span>
              </button>
            </div>
          </section>
        )
      })}
        </div>
      ))}
    </div>
  )
}

export default function AppLocker(props) {
  return IS_APP ? <AppLockerU2 {...props} /> : <AppLockerWeb {...props} />
}
