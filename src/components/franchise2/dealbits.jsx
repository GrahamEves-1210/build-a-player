import { useState } from 'react'
import { TEAM, scoutRead, lastLineOf, statLine, BONUS, bonusOf, MAX_YEARS, NO_CAP_ROOM, extOk, extFits, openExt, offerExt, acceptExt, worthOf, SAY, minimumFor } from '../../lib/franchise2'
import { KLogo, Go, BigNum } from './kit'
import { sfx, haptic } from '../../lib/juice'
import { r1 } from '../../lib/franchise2/rng'
import './deals.css'

// The small parts the deal screens share (re-sign talks, free agency, a man's page): what the scouts say about a
// man, his last season, and the offer builder (years, money a year, signing bonus).
export const money = v => (v >= 10 ? `$${Math.round(v * 10) % 10 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v)}M` : `$${(Math.round(v * 10) / 10).toFixed(1)}M`)
const yrs = y => `${y} ${y === 1 ? 'YR' : 'YRS'}`

// what the scouts say: his ceiling and where he is on the road (never a number). own: our man (a closer read)
export function ScoutNote({ p, own = false, className = '' }) {
  const r = scoutRead(p, own)
  if (!r) return null
  return (
    <span className={`dl-scout ${className}`}>
      <small>SCOUTS</small>
      <b>{r.line}</b>
      {r.stage !== 'PAST HIS PEAK' && <em>{r.stage}</em>}
    </span>
  )
}
// his last season: the team, the line (a made-up veteran the market found: who let him go)
export function LastLine({ F, p, className = '' }) {
  const L = lastLineOf(p)
  if (!L) return null
  const nick = TEAM[L.team]?.nick?.toUpperCase() ?? ''
  if (!L.gp) return <span className={`dl-last ${className}`}><KLogo s={L.team} size={18} /><span>RELEASED BY THE {nick}</span></span>
  const year = F.phase === 'off' ? F.year : F.year - 1
  return (
    <span className={`dl-last ${className}`}>
      <KLogo s={L.team} size={18} />
      <span><i>{year} · {L.gp} G</i> {statLine(p, L.t)}</span>
    </span>
  )
}

// A − value + stepper (sub: a line under the value; LIGHT's compact rows, light.css .lt-terms)
export function Step({ label, text, sub = null, onDown, onUp, downOk = true, upOk = true, className = '' }) {
  return (
    <div className={`dl-step ${className}`}>
      <span className="dl-step-l">{label}</span>
      <button type="button" aria-label={`Less: ${label}`} disabled={!downOk} onClick={() => { onDown(); sfx('tap') }}>−</button>
      {sub != null ? <span className="dl-step-v"><b>{text}</b><small>{sub}</small></span> : <b>{text}</b>}
      <button type="button" aria-label={`More: ${label}`} disabled={!upOk} onClick={() => { onUp(); sfx('tap') }}>+</button>
    </div>
  )
}
// The offer: years, money a year (a slider and fine steps), the signing bonus. o: { $, y, b }; lo / hi: the money's range
export function Terms({ o, set, lo, hi }) {
  const step = o.$ >= 20 ? 0.5 : o.$ >= 5 ? 0.25 : 0.1
  const r = v => Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100
  return (
    <div className="dl-terms">
      <Step label="YEARS" text={o.y === 1 ? '1 YEAR' : `${o.y} YEARS`} onDown={() => set({ ...o, y: o.y - 1 })} onUp={() => set({ ...o, y: o.y + 1 })} downOk={o.y > 1} upOk={o.y < MAX_YEARS} />
      <Step label="A YEAR" text={money(o.$)} onDown={() => set({ ...o, $: r(o.$ - step) })} onUp={() => set({ ...o, $: r(o.$ + step) })} downOk={o.$ > lo + 1e-9} upOk={o.$ < hi - 1e-9} />
      <input className="dl-range" type="range" min={lo} max={hi} step={0.1} value={o.$} aria-label="Money a year" onChange={e => set({ ...o, $: r(+e.target.value) })} />
      <div className="dl-bonus">
        <span className="dl-step-l">SIGNING BONUS</span>
        <div className="dl-seg" role="radiogroup" aria-label="Signing bonus">
          {BONUS.map(([k], j) => <button key={k} type="button" role="radio" aria-checked={o.b === j} className={o.b === j ? 'is-on' : ''} onClick={() => { set({ ...o, b: j }); sfx('tap') }}>{k}</button>)}
        </div>
      </div>
      <p className="dl-sum"><span>TOTAL <b>{money(o.$ * o.y)}</b></span><span>BONUS <b>{money(bonusOf(o))}</b></span><span>{o.b ? 'MORE GUARANTEED · MORE DEAD MONEY IF CUT' : 'THE USUAL SHARE'}</span></p>
    </div>
  )
}
// the cap, live: the room now, what's out in offers, and what's left after this one
export function CapLine({ room, out = 0, take = 0 }) {
  // (the league rule NO SALARY CAP: rules.js)
  if (room >= NO_CAP_ROOM) return <div className="dl-cap"><span><small>SALARY CAP</small><b>OFF</b></span>{out > 0 && <span><small>OFFERS OUT</small><b>{money(out)}</b></span>}</div>
  const left = Math.round((room - out - take) * 10) / 10
  return (
    <div className={`dl-cap${left < 0 ? ' is-over' : ''}`}>
      <span><small>CAP ROOM</small><b>{room < 0 ? `-${money(-room)}` : money(room)}</b></span>
      {out > 0 && <span><small>OFFERS OUT</small><b>{money(out)}</b></span>}
      <span><small>{take ? 'AFTER THIS DEAL' : 'LEFT'}</small><b>{left < 0 ? `-${money(-left)}` : money(left)}</b></span>
    </div>
  )
}
export { yrs }

// AN EXTENSION, in season (deals.js extOk / openExt / offerExt / acceptExt): on his page, one of the GM's own men with
// two years or less left. His number and his agent's patience, the GM's offer (the new years on top of his deal),
// or sign at his number. Talks that run out of patience wait for the offseason.
export function ExtTalks({ F, act, p }) {
  const [on, setOn] = useState(false)
  const [o, setO] = useState(null)
  const e = extOk(F, p)
  const t = e.t
  if (!e.ok && !t) return e.why ? <p className="dl-ext-why">{`EXTENSION · ${e.why}`}</p> : null
  if (t?.st === 1) return <p className="dl-ext-done"><b>EXTENDED</b>{`${t.c.y} new ${t.c.y === 1 ? 'year' : 'years'} at ${money(t.c.$)} a year, ${money(t.c.$ * t.c.y)} in all`}</p>
  if (t?.st === 2) return <p className="dl-ext-why">{`EXTENSION · ${SAY.hold.toUpperCase()}`}</p>
  if (!on || !t || !o) {
    const begin = () => { const x = act(X => openExt(X, p.i)); if (x) setO({ $: r1(Math.max(minimumFor(p.ag, F.year + 1), x.c.$ * 0.93)), y: x.c.y, b: 0 }); setOn(true); sfx('tap') }
    return <div className="dl-ext"><Go ghost onClick={begin} sub={`${p.y} ${p.y === 1 ? 'YEAR' : 'YEARS'} LEFT ON HIS DEAL`}>Offer an extension</Go></div>
  }
  const fits = extFits(F, p, o), fitsAsk = extFits(F, p, t.c)
  const make = () => { const r = act(X => offerExt(X, p.i, o)); if (!r?.ok) { sfx('deny'); return } sfx(r.say === 'yes' ? 'claim' : r.say === 'hold' ? 'deny' : 'flip'); if (r.say === 'yes') haptic('success') }
  const take = () => { if (act(X => acceptExt(X, p.i))) { sfx('claim'); haptic('success') } else sfx('deny') }
  return (
    <section className="dl-ext is-open">
      <div className="fd-h">EXTENSION TALKS</div>
      <div className="dl-num">
        <span className="dl-num-h">{t.n ? 'HIS COUNTER' : 'HIS ASK'}</span>
        <BigNum v={money(t.c.$)} count={false} label="A YEAR" size={40} />
        <BigNum v={t.c.y} count={false} label={t.c.y === 1 ? 'NEW YEAR' : 'NEW YEARS'} size={40} />
      </div>
      <div className="dl-pat" aria-label={`Patience ${t.pat} of ${t.max}`}>
        <small>HIS AGENT'S PATIENCE</small>
        <span>{Array.from({ length: t.max }, (_, i) => <i key={i} className={i < t.pat ? 'is-on' : ''} />)}</span>
      </div>
      <p className={`dl-say is-${t.say}`}>{SAY[t.say]}</p>
      <Terms o={o} set={setO} lo={minimumFor(p.ag, F.year + 1)} hi={r1(Math.max(t.c.$ * 1.25, t.d * 1.25))} />
      <p className="dl-meet">{`THE NEW MONEY STARTS IN ${F.year + p.y}${worthOf(p, o) >= t.d * 0.995 ? ' · AT HIS NUMBER: HE SIGNS' : ''}`}</p>
      <div className="dl-alt">
        <Go onClick={make} disabled={!fits} sub={fits ? `${yrs(o.y)} · ${money(o.$ * o.y)}` : 'NOT ENOUGH ROOM NEXT YEAR'}>Make the offer</Go>
        <Go ghost onClick={take} disabled={!fitsAsk} sub={`${money(t.c.$)} · ${yrs(t.c.y)}`}>Sign at his number</Go>
      </div>
    </section>
  )
}
