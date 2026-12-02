import { useEffect, useState } from 'react'
import { GamesSwitch as Switch } from '../simFlow'
import { Chyron } from './kit'
import { LeagueRules } from './Rules'
import './rules.css'
import './simple.css'

// FRANCHISE SETTINGS, the hub's own tab (2026-12-02, players: the cap and Sandbox sat off to the side): the league
// rules (salary cap, injuries, Sandbox, job security) and this device's Simple UI. Football (Hub.jsx) and basketball
// (nba/NbaHub.jsx) both.
//   rules: { cap, inj, sandbox, job } (true: on) · onRules(patch) · capWhat (the league's cap words) · note (under the
//   rules: football's cap-off note) · extra (the league's own switches, above the rules: none yet)

// SIMPLE UI (2026-12-02, players on slower devices): a setting on this device, not the save. On, while a franchise is
// open: html.fr-simple (simple.css: no motion, no blur, no shadows) and html.bap-reduce-motion (every reduced-motion
// path the mode already has: kit.jsx reduced(), the feeds and reveals timed to nothing). The second is only taken off
// again if Simple UI put it there (the app's own Reduce Motion stays as he set it).
const KEY = 'bap_fr_simple'
const readSimple = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
const SUBS = new Set()
export function setSimpleUI(on) {
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* (private window: this visit only) */ }
  MEM = !!on
  for (const f of SUBS) f(!!on)
}
let MEM = null
export function useSimpleUI() {
  const [on, setOn] = useState(() => (MEM ?? (MEM = readSimple())))
  useEffect(() => { SUBS.add(setOn); return () => { SUBS.delete(setOn) } }, [])
  return on
}
// the classes on the page while a franchise hub is up (both hubs call it)
export function useSimpleClass() {
  const on = useSimpleUI()
  useEffect(() => {
    if (!on) return undefined
    const c = document.documentElement.classList
    const had = c.contains('bap-reduce-motion')
    c.add('fr-simple', 'bap-reduce-motion')
    return () => { c.remove('fr-simple'); if (!had) c.remove('bap-reduce-motion') }
  }, [on])
  return on
}

const ONOFF = [['on', 'ON'], ['off', 'OFF']]
const CLS = { root: 'fr-rule', top: 'fr-rule-top', group: 'fr-rule-seg' }
const SIMPLE_WHAT = { on: 'No motion or blur', off: 'The full look' }

export default function FrSettings({ rules, onRules, nick, capWhat, note = null, extra = null }) {
  const simple = useSimpleUI()
  return (
    <div className="fr-set">
      <section className="fr-set-sec">
        <Chyron tone="ink" size="s" title="LEAGUE RULES" />
        {extra}
        <LeagueRules value={rules} nick={nick} capWhat={capWhat} onChange={onRules} />
        {note}
      </section>
      <section className="fr-set-sec">
        <Chyron tone="ink" size="s" title="THIS DEVICE" />
        <div className="fr-rules">
          <Switch mode={simple ? 'on' : 'off'} modes={ONOFF} what={SIMPLE_WHAT} title="Simple UI" sub="for slower phones and laptops"
            onPick={m => setSimpleUI(m === 'on')} cls={CLS} />
        </div>
      </section>
    </div>
  )
}
