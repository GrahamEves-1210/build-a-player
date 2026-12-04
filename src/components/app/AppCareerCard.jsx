import { lazy, Suspense } from 'react'
import { useProgress, careerRings, careerSeasons, TITLE_LEVELS } from '../../lib/progress'
import { getUsername } from '../../lib/discord'
import { IconBag, IconMedal, IconCrown, IconArrow } from './icons'
import { NameTag, AvatarBadge } from './NameTag'
import { TierBadge } from './RatingChange'
import { CoinPill } from './AppShop'
import './profile-v2.css'
import { IS_APP } from '../../lib/platform'

const CardsStrip = lazy(() => import('./AppCards').then(m => ({ default: m.CardsStrip })))

// App: the top of the Profile page, a player card: the avatar and name with the level beside them, the XP to the
// next level, a strip of figures (seasons, rings, streak, online rating), the Locker / Shop / Achievements keys,
// and the cards. The page's sections sit in tabs under it (ProfilePage). profile-v2.css.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

export default function AppCareerCard({ user }) {
  const p = useProgress()
  const name = getUsername(user) || 'Guest'
  const next = TITLE_LEVELS.find(t => t.level > p.lvl.level)
  const seasons = careerSeasons()
  const rating = p.stats?.online?.rating ?? 800
  return (
    <section className="pf2-card">
      <div className="pf2-id">
        {/* (the app: a smaller avatar, the coins beside the name; the website keeps its card as it was) */}
        <AvatarBadge self name={name} size={IS_APP ? 60 : 76} />
        <span className="pf2-who">
          <span className="pf2-name"><NameTag self name={name} /></span>
          <span className="pf2-title">{p.lvl.title}{p.pro ? <i className="ag-pro-tag">PRO</i> : null}</span>
          {!IS_APP && <span className="pf2-coins"><CoinPill /></span>}
        </span>
        {IS_APP && <span className="pf2-coins"><CoinPill /></span>}
      </div>
      <div className="pf2-xp">
        <span className="pf2-lvl" aria-label={`Level ${p.lvl.level}`}><small>LVL</small><b>{p.lvl.level}</b></span>
        <span className="pf2-xp-bar"><span style={{ width: `${Math.max(2, p.lvl.pct * 100)}%` }} /></span>
        <span className="pf2-xp-txt">
          <b>{p.lvl.max ? 'MAX FOR THIS SEASON' : `${p.lvl.into.toLocaleString()} / ${p.lvl.need.toLocaleString()} XP`}</b>
          {next && <em>{next.name.toUpperCase()} AT {next.level}</em>}
          {p.bp && <em>RESETS NEXT SEASON</em>}
        </span>
      </div>
      <div className="pf2-strip">
        <span><b>{seasons.toLocaleString()}</b><small>SEASONS</small></span>
        <span><b>{careerRings().toLocaleString()}</b><small>RINGS</small></span>
        <button onClick={() => nav('daily')}><b className="is-streak">{p.streak.count}</b><small>STREAK</small></button>
        <button onClick={() => nav('online')} aria-label={`Online rating ${rating}`}><b>{rating}</b><small>ONLINE RATING</small></button>
      </div>
      <div className="pf2-keys">
        <button className="pf2-key" onClick={() => nav('locker')}><IconCrown size={16} /> LOCKER</button>
        <button className="pf2-key" onClick={() => nav('shop')}><IconBag size={16} /> SHOP</button>
        <button className={`pf2-key${p.claimable ? ' is-hot' : ''}`} onClick={() => nav('achievements')}><IconMedal size={16} /> ACHIEVEMENTS{p.claimable ? <span className="ag-tab-badge">{p.claimable}</span> : null}</button>
      </div>
      <Suspense fallback={<div className="ag-cards-tile" />}><CardsStrip /></Suspense>
      {(p.stats?.online?.played ?? 0) > 0 && (
        <button className="pf2-online" onClick={() => nav('online')}>
          <span><TierBadge rating={p.stats.online.rating} /> {p.stats.online.played} ONLINE GAMES · BEST {p.stats.online.best}</span><IconArrow size={13} />
        </button>
      )}
    </section>
  )
}
