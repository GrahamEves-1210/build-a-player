import { useState } from 'react'
import { GamesSwitch as Switch } from '../simFlow'
import { SandboxBuy } from '../app/AppSandbox'
import { useProgress, owns, priceOf } from '../../lib/progress'
import { sfx } from '../../lib/juice'
import './rules.css'

// THE LEAGUE RULES (lib/franchise2/rules.js): the salary cap and injuries, each on or off. The same two switches on
// the setup's last screen and on the hub beside Key moments (Career's switch, simFlow.jsx GamesSwitch, in Key moments' look).
//   value: { cap, inj } (true: on), onChange(patch)
const ONOFF = [['on', 'ON'], ['off', 'OFF']]
const CLS = { root: 'fr-rule', top: 'fr-rule-top', group: 'fr-rule-seg' }
const CAP_WHAT = { on: 'The NFL cap', off: 'Sign anyone' }
const INJ_WHAT = { on: 'Players get hurt', off: 'Nobody gets hurt' }
const SANDBOX_WHAT = { on: 'Edit ratings, every rule', off: 'The real league' }
// SANDBOX (owner 12-02): the shop's Franchise Sandbox (cosmetics.js 'sandbox-franchise') turns it on. On: the build
// pages edit ratings (App/BucketApp start a Franchise build in Sandbox), builds go into the draft, a turned-down trade
// can be forced through (trades.js forceTrade), and the advanced rules open up (injuries). The salary cap and job
// security stay everyone's. Not owned: the switch shows its price and opens the unlock (a save that already had
// Sandbox on keeps it, and can turn it off). Turned off: the advanced rules go back to the real league's.
export const SANDBOX_ITEM = 'sandbox-franchise'
// JOB SECURITY (2026-12-02): off is the real league's way (a bad stretch gets the head coach fired, a winner gets
// asked about other jobs: carousel.js / nba/coach.js coachFate); on, nobody fires him and nobody calls
const JOB_WHAT = { on: 'Never fired or hired away', off: 'Fired or hired away' }
export function LeagueRules({ value, onChange, nick, className = '', capWhat = CAP_WHAT }) {
  useProgress()                                     // (re-render once the unlock is bought)
  const [ask, setAsk] = useState(false)
  const sbx = value.sandbox != null
  const owned = owns(SANDBOX_ITEM)
  // (where the league has a Sandbox, injuries are one of its advanced rules: off only in Sandbox; a save that already
  // had them off can still turn them back on)
  const injLocked = sbx && !value.sandbox && value.inj
  const lockTag = t => <i className="fr-rule-lock">{t}</i>
  return (
    <div className={`fr-rules ${className}`}>
      {ask && <SandboxBuy item={SANDBOX_ITEM} onClose={() => setAsk(false)} onUnlocked={() => { setAsk(false); onChange({ sandbox: true }) }} />}
      {sbx && <Switch mode={value.sandbox ? 'on' : 'off'} modes={ONOFF} what={SANDBOX_WHAT} title="Sandbox" sub="edit ratings, force trades, injuries off"
        extra={!owned && !value.sandbox ? lockTag(`${priceOf(SANDBOX_ITEM).toLocaleString()} COINS`) : null}
        onPick={m => { if (m === 'on' && !owned) { setAsk(true); sfx('tap'); return } onChange(m === 'on' ? { sandbox: true } : { sandbox: false, ...(!value.inj && { inj: true }) }) }}
        cls={!owned && !value.sandbox ? { ...CLS, root: 'fr-rule is-locked' } : CLS} />}
      <Switch mode={value.cap ? 'on' : 'off'} modes={ONOFF} what={capWhat} title="Salary cap" sub="across the league"
        onPick={m => onChange({ cap: m === 'on' })} cls={CLS} />
      {value.job != null && <Switch mode={value.job ? 'on' : 'off'} modes={ONOFF} what={JOB_WHAT} title="Job security" sub="the head coach's job"
        onPick={m => onChange({ job: m === 'on' })} cls={CLS} />}
      <Switch mode={value.inj ? 'on' : 'off'} modes={ONOFF} what={INJ_WHAT} title="Injuries" sub={sbx ? 'across the league · a Sandbox rule' : 'across the league'}
        extra={injLocked ? lockTag('SANDBOX') : null}
        onPick={m => { if (m === 'off' && injLocked) { sfx('deny'); if (!owned) setAsk(true); return } onChange({ inj: m === 'on' }) }}
        cls={injLocked ? { ...CLS, root: 'fr-rule is-locked' } : CLS} />
    </div>
  )
}
