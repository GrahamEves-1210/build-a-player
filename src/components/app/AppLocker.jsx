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

// The Locker (app): everything you own, in one place, one tap to wear it.
// Your look up top (avatar, name color + effect, nameplate), your victory
// effect and sound below it, then a row per slot.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// the app overhaul (12-02): the phone app only; the website keeps its own (Web, below)
function AppLockerApp({ onClose }) {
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
  const [slot, setSlot] = useState('avatar')
  const bodyRef = useRef(null), slotsRef = useRef(null)
  return (
    <div className="ag-screen lk hub-fit">
      {/* (app overhaul 12-02) a real game's locker: the look up top, a row of slots, the slot's items as a grid (the
          one region that scrolls) */}
      <header className="hub-top lk-top">
        <div className="hub-bar">
          <h1 className="hub-title">Locker</h1>
          <div className="hub-bar-end">
            <CoinPill />
            <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
        <div className="lk-hero lk3-hero">
          <div className="lk-hero-id">
            <AvatarBadge self name={name} size={56} level={p.signedIn ? p.lvl.level : null} />
            <span className="lk-hero-name"><NameTag self name={name} /></span>
          </div>
          <div className="lk-hero-win">
            <span><b>VICTORY</b>{itemById(v.fx)?.name ?? 'Confetti'}, {itemById(v.sound)?.name ?? 'Air Horn'}</span>
            <button className="ag-chip" onClick={() => previewVictory(v.fx, v.sound)}><IconPlay size={12} /> PLAY IT</button>
          </div>
          <span className="lk-hero-count">{owned.filter(i => !i.free).length} OWNED</span>
        </div>
        <div className="s2-sub lk3-slots" role="tablist" aria-label="Slots" ref={slotsRef}>
          {SLOT_GROUPS.flatMap(g => g.slots).map(id => SLOTS.find(s => s.id === id)).map(sl => (
            <button key={sl.id} role="tab" aria-selected={slot === sl.id} className={slot === sl.id ? 'is-on' : ''} onClick={() => { if (slot === sl.id) return; setSlot(sl.id); sfx('tap'); haptic('light'); bodyRef.current?.scrollTo({ top: 0 }) }}>
              {sl.label}<b>{ITEMS.filter(i => i.slot === sl.id && owns(i.id) && !i.free).length}</b>
            </button>
          ))}
        </div>
      </header>

      <div className="hub-scroll lk3-body" ref={bodyRef}>
        {(() => {
          const sl = SLOTS.find(s => s.id === slot)
          const mine = ITEMS.filter(i => i.slot === sl.id && owns(i.id)).sort((a, b) => (sl.id === 'court' || sl.id === 'stage' ? 0 : b.rarity - a.rarity))
          const cur = p.equip?.[sl.id] ?? DEFAULTS[sl.id]
          const hasNone = DEFAULTS[sl.id] === null
          return (
            <section key={sl.id} className="lk-slot lk3-slot">
              <div className="lk-slot-head">
                <span className="lk-slot-title">{sl.label.toUpperCase()}</span>
                <span className="lk-slot-cur">{cur ? itemById(cur)?.name : sl.id === 'avatar' ? 'Initial' : 'None'}</span>
              </div>
              <div className="lk-row lk3-grid">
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
        })()}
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
  return IS_APP ? <AppLockerApp {...props} /> : <AppLockerWeb {...props} />
}
