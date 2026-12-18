import { useProgress, claimAch, achStats, rewardText } from '../../lib/progress'
import { IS_APP } from '../../lib/platform'
import { XpIco } from './GainIcons'
import { ACHIEVEMENTS, ACH_GROUPS } from '../../lib/achievements'
import { itemById } from '../../lib/cosmetics'
import { sfx, haptic, claimFx } from '../../lib/juice'
import { GLYPHS } from './NameTag'
import { IconClose, IconCheck } from './icons'
import { CoinPill } from './AppShop'
import { MetalTitle } from './ui2/kit'
import './ui2/profile.css'

// Achievements (app): every goal, its progress, and the reward waiting to be
// claimed (XP, coins, and a few cosmetics you can't buy).

export default function AppAchievements({ onClose }) {
  const p = useProgress()
  const st = achStats()
  const done = ACHIEVEMENTS.filter(a => p.ach?.[a.id]).length
  const pct = Math.round((done / ACHIEVEMENTS.length) * 100)
  // rewards (XP, coins) need an account: a guest's claim asks them to sign in
  const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
  const claim = (a, el) => {
    if (!p.signedIn) { signIn(); return }
    const r = claimAch(a.id)
    if (r) { sfx('coins'); haptic('success'); claimFx(el, a.xp ? `+${a.xp} XP` : '') }   // achievements pay coins: the coin drop
  }
  const claimAll = () => {
    if (!p.signedIn) { signIn(); return }
    let any = false
    for (const a of ACHIEVEMENTS) if (p.ach?.[a.id] && !p.achClaimed?.[a.id]) { if (claimAch(a.id)) any = true }
    if (any) { sfx('coins'); haptic('success') }
  }
  // everything unlocked and not yet collected: the Claim All bar at the top
  const waiting = ACHIEVEMENTS.filter(a => p.ach?.[a.id] && !p.achClaimed?.[a.id])
  const waitXp = waiting.reduce((n, a) => n + (a.xp ?? 0), 0), waitCoins = waiting.reduce((n, a) => n + (a.coins ?? 0), 0)
  // claimable first, then closest to done, then the rest
  const order = list => [...list].sort((a, b) => {
    const ca = p.ach?.[a.id] && !p.achClaimed?.[a.id], cb = p.ach?.[b.id] && !p.achClaimed?.[b.id]
    if (ca !== cb) return ca ? -1 : 1
    const da = !!p.ach?.[a.id], db = !!p.ach?.[b.id]
    if (da !== db) return da ? 1 : -1
    return (st[b.metric] ?? 0) / b.goal - (st[a.metric] ?? 0) / a.goal
  })
  return (
    <div className={`ag-screen ovh-sticky${IS_APP ? ' u2ach' : ''}`}>
      <div className="ag-screen-head">
        <div>
          {!IS_APP && <span className="ag-eyebrow">LIFETIME GOALS</span>}   {/* (the app: no label over the title) */}
          {IS_APP ? <MetalTitle as="h1" className="u2ach-title">Achievements</MetalTitle> : <h1 className="ag-h1">Achievements</h1>}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <CoinPill />
          <button className={IS_APP ? 'u2ach-x' : 'ag-round-btn'} onClick={onClose} aria-label="Close"><IconClose size={IS_APP ? 18 : 16} /></button>
        </div>
      </div>
      <div className="ach-summary ag-pop">
        <span className="ach-ring" style={{ '--p': pct }}><span>{pct}%</span></span>
        <span>
          <b>{done} OF {ACHIEVEMENTS.length} UNLOCKED</b>
          <small>{p.claimable ? `${p.claimable} reward${p.claimable > 1 ? 's' : ''} waiting` : (p.signedIn ? 'Rewards: XP, coins and exclusive cosmetics' : 'Sign in to claim XP, coins and cosmetics')}</small>
        </span>
      </div>
      {waiting.length > 0 && (
        <button className="ach-claimall ag-pop" onClick={claimAll}>
          <span><b>{waiting.length} {waiting.length === 1 ? 'REWARD' : 'REWARDS'} WAITING</b><small>{p.signedIn ? <><span className="gain"><XpIco /> +{waitXp.toLocaleString()}</span>{waitCoins ? <>, <span className="gain"><span className="coin-ico coin-ico--sm" /> +{waitCoins.toLocaleString()}</span></> : null}</> : 'Sign in to collect them'}</small></span>
          <span className="ach-claimall-go">{p.signedIn ? 'CLAIM ALL' : 'SIGN IN'}</span>
        </button>
      )}
      <div className="ach-groups">
      {ACH_GROUPS.map(g => (
        <div key={g} className="ach-group">
          <div className="ach-group-title">{g.toUpperCase()}</div>
          {order(ACHIEVEMENTS.filter(a => a.group === g)).map((a, i) => {
            const unlocked = !!p.ach?.[a.id]
            const claimed = !!p.achClaimed?.[a.id]
            const now = Math.min(a.goal, st[a.metric] ?? 0)
            const Glyph = GLYPHS[a.glyph] ?? GLYPHS.star
            const item = a.item ? itemById(a.item) : null
            return (
              <div key={a.id} className={`ach-row ag-pop${unlocked ? (claimed ? ' is-done' : ' is-claim') : ''}`}>
                <span className="ach-ico">{claimed ? <IconCheck size={20} /> : <Glyph size={22} />}</span>
                <span className="ach-txt">
                  <span className="ach-title">{a.title}</span>
                  <span className="ach-desc" data-reward={rewardText(a.xp, a.coins)}>{a.desc}{item ? `, unlocks ${item.name}` : ''}</span>
                  {!unlocked && <span className="ach-bar"><span style={{ width: `${(now / a.goal) * 100}%` }} /></span>}
                </span>
                {unlocked && !claimed
                  ? <button className="ach-claim" onClick={e => claim(a, e.currentTarget)}>CLAIM</button>
                  : <span className="ach-reward">{claimed ? <span className="ach-done-tag">CLAIMED</span> : <span>{now.toLocaleString()}/{a.goal.toLocaleString()}</span>}{p.signedIn ? <span className="gain"><XpIco /> <b>+{a.xp}</b>{a.coins ? <>{IS_APP ? <i className="u2ach-sep" aria-hidden="true" /> : ', '}<span className="coin-ico coin-ico--sm" /> <b>+{a.coins}</b></> : null}</span> : <button className="ach-signin" onClick={signIn}>SIGN IN</button>}</span>}
              </div>
            )
          })}
        </div>
      ))}
      </div>
    </div>
  )
}
