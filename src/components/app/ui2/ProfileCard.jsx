import { lazy, Suspense } from 'react'
import { useProgress, careerRings, careerSeasons, TITLE_LEVELS } from '../../../lib/progress'
import { getUsername } from '../../../lib/discord'
import { sfx } from '../../../lib/juice'
import { NameTag } from '../NameTag'
import { IconCrown, IconMedal } from '../icons'
import { RingAvatar, SkewButton } from './kit'
import { SlantTabs } from './SlantTabs'
import { APP_CLEAN } from '../../../lib/appClean'
import './profile.css'

// The app's Profile on UI2 (phase 2, owner 12-17): the player card at the top of ProfilePage (the app only; the
// website keeps AppCareerCard). The player in the sport's ring with the name cosmetics, the title and the level bar,
// four figures on one ruled strip (seasons, rings, streak, online rating), and the Locker and Achievements keys.
// The sections sit on slanted tabs under it (ProfileTabs); scrolled down, the card folds away (the HUD keeps the
// name and level) and opens again at the top. The cards strip heads the Showcase tab (ShowcaseCards).

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const CardsStrip = lazy(() => import('../AppCards').then(m => ({ default: m.CardsStrip })))

export default function ProfileCard({ user }) {
  const p = useProgress()
  const name = getUsername(user) || 'Guest'
  const next = TITLE_LEVELS.find(t => t.level > p.lvl.level)
  const rating = p.stats?.online?.rating ?? 800
  const pct = Math.max(3, Math.min(100, (p.lvl.pct ?? 0) * 100))
  return (
    <section className="u2p-card" aria-label={`${name}, level ${p.lvl.level}`}>
      <div className="u2p-id">
        <RingAvatar self name={name} size={88} ring={5} />
        <div className="u2p-who">
          <b className="u2p-name"><NameTag self name={name} /></b>
          <span className="u2p-tags">
            {p.lvl.title && <i className="u2p-title">{p.lvl.title}</i>}
            {p.pro && <i className="u2p-title is-gold"><IconCrown size={13} className="u2-upright" /> PRO</i>}
          </span>
          <span className="u2p-xp">
            <b className="u2p-lv">LV. {p.lvl.level}</b>
            <span className="u2p-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
          </span>
          <small className="u2p-xp-txt">
            {p.lvl.max ? 'MAX FOR THIS SEASON' : `${p.lvl.into.toLocaleString()} / ${p.lvl.need.toLocaleString()} XP`}
            {next && <em>{APP_CLEAN ? `${next.name} at ${next.level}` : `${next.name.toUpperCase()} AT ${next.level}`}</em>}
          </small>
        </div>
      </div>
      <div className="u2p-strip">
        <span><b>{careerSeasons().toLocaleString()}</b><small>SEASONS</small></span>
        <span><b>{careerRings().toLocaleString()}</b><small>RINGS</small></span>
        <button type="button" onClick={() => { sfx('tap'); nav('daily') }}><b className="is-streak">{p.streak.count}</b><small>STREAK</small></button>
        <button type="button" onClick={() => { sfx('tap'); nav('online') }} aria-label={`Online rating ${rating}`}><b>{rating}</b><small>RATING</small></button>
      </div>
      <div className="u2p-keys">
        <SkewButton variant="secondary" size="sm" onClick={() => { sfx('tap'); nav('locker') }}><IconCrown size={17} className="u2-upright" /> LOCKER</SkewButton>
        <SkewButton variant="secondary" size="sm" tag={p.claimable ? String(p.claimable) : null} className={p.claimable ? 'is-hot' : ''} onClick={() => { sfx('tap'); nav('achievements') }}>
          <IconMedal size={17} className="u2-upright" /> ACHIEVEMENTS
        </SkewButton>
      </div>
    </section>
  )
}

// the section tabs (ProfilePage's pfTab)
export function ProfileTabs({ tabs, value, onChange }) {
  return <SlantTabs tabs={tabs.map(([id, label]) => ({ id, label }))} value={value} onChange={onChange} label="Profile sections" layout="u2p-tab" className="u2p-tabs" />
}

// the cards strip, at the top of the Showcase tab
export function ShowcaseCards() {
  return <div className="u2p-cards"><Suspense fallback={<div className="ag-cards-tile" />}><CardsStrip /></Suspense></div>
}
