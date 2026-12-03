import { createContext, useContext, useEffect, useState } from 'react'
import {
  TEAM, STEPS, STEP_NAME, nextStep, manOf, teamOfMan, AWARD_FULL, seasonText, nick, FINISH_TEXT, onClock, available, makePick, draftTo,
  rangeOf, scout, starProspect, resignMine, signFA, faNext, campCheck, CAP_SIM, ROSTER_MAX, draftOrder, addNews, teamOptions, setOption, answerSheet, minPool, signMin, tenderQO, pullFA,
  records, recText, NC, campInvite, campInviteOk, SCOUT_CARRY, canSandbox, addSandboxProspect, slotOdds, lotteryLines,
} from '../../../lib/franchise2/nba'
import { cleanName, nameOk } from '../../../lib/franchise2/identity'
import { manPhoto } from './NbaBuilds'
import { nbaCoachPhoto } from './nbaCoachLg'
import { sfx, haptic } from '../../../lib/juice'
import { fkVars, KLogo, Chyron, LowerThird, Go, Flip, ActionBar, BackBar, Fold, reduced } from '../kit'
import { CapBar, dealText } from './NbaTeam'
import { money } from './NbaHub'
import { PlayerSheet, canOpenMan } from './NbaRoster'
import OfferSteppers from './OfferSteppers'
import { likeLine } from './ScoutReport'
import { per, f1, seasonOf, statLine } from './awardLine'
import './nbaoff.css'

export { seasonOf, statLine }

// THE SUMMER, a stop at a time: awards, the lottery, the draft, re-signing, free agency, camp. A stop behind him opens
// again from its pill, read-only (what happened there), and the next stop's button is always at the bottom.
// a tap on a man anywhere on these screens (and the history page) opens his page, PlayerSheet: the provider holds
// the open id; tapMan gives a row the tap (and the keyboard's Enter) when there is a page to open
export const ManOpen = createContext(null)
export function tapMan(open, F, id) {
  if (!open || !canOpenMan(F, id)) return {}
  return { role: 'button', tabIndex: 0, 'data-tap': '', onClick: e => { e.stopPropagation(); open(id); sfx('tap') }, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(id) } } }
}
const useTap = F => { const open = useContext(ManOpen); return id => tapMan(open, F, id) }
const useOpen = () => useContext(ManOpen)
export function ManSheetHost({ F, act, owner, children }) {
  const [man, setMan] = useState(null)
  return (
    <ManOpen.Provider value={setMan}>
      {children}
      {man != null && <PlayerSheet F={F} act={act} id={man} owner={owner} onClose={() => setMan(null)} />}
    </ManOpen.Provider>
  )
}
export default function NbaOffseason(props) {
  return <ManSheetHost {...props}><Summer {...props} /></ManSheetHost>
}
function Summer({ F, act, owner, onBuild = null }) {
  const st = F.off?.step ?? 'awards'
  const at = STEPS.indexOf(st)
  const [look, setLook] = useState(null)
  useEffect(() => { setLook(null) }, [st])
  // (leaving the draft: the league ages a year as the re-sign stop opens; every man's rating before and after is the
  // summer's development report, F.off.dev)
  const go = () => {
    act(X => {
      const was = X.off?.step === 'draft' ? snapLeague(X) : null
      nextStep(X)
      if (was && X.off) X.off.dev = devOf(X, was)
    })
    sfx('whistle'); haptic('light'); toTop()
  }
  const view = look && STEPS.indexOf(look) < at ? look : null
  return (
    <div className="nb-off">
      <nav className="nbo-steps" aria-label="Offseason steps">
        {STEPS.map((k, i) => (
          <button key={k} type="button" disabled={i > at} aria-current={i === at && !view ? 'step' : undefined}
            className={(view ? k === view : i === at) ? 'is-on' : i < at ? 'is-done' : ''}
            onClick={() => { setLook(i < at ? k : null); sfx('tap'); toTop() }}>
            <span className="nbo-step-l">{STEP_NAME[k]}</span><span className="nbo-step-s">{k === 'fa' ? 'FA' : STEP_NAME[k]}</span>
          </button>
        ))}
      </nav>
      {view ? (
        <>
          <BackBar label={`Back to ${STEP_NAME[st]}`} onBack={() => { setLook(null); sfx('back'); toTop() }} />
          {view === 'awards' && <Awards F={F} done />}
          {view === 'lottery' && <Lottery F={F} done />}
          {view === 'draft' && <DraftDone F={F} />}
          {view === 'resign' && <ResignDone F={F} owner={owner} />}
          {view === 'fa' && <FaDone F={F} />}
        </>
      ) : (
        <>
          {st === 'awards' && <Awards F={F} act={act} go={go} />}
          {st === 'lottery' && <Lottery F={F} go={go} />}
          {st === 'draft' && <Draft F={F} act={act} go={go} onBuild={onBuild} />}
          {st === 'resign' && <Resign F={F} act={act} go={go} owner={owner} />}
          {st === 'fa' && <FreeAgency F={F} act={act} go={go} />}
          {st === 'camp' && <Camp F={F} act={act} go={go} owner={owner} />}
        </>
      )}
    </div>
  )
}

// a confirm button that can't take the tap that opened it: it arms a moment after it shows (a double tap on the first
// button never lands on the second)
function useArmed(key, ms = 500) {
  const [on, setOn] = useState(false)
  useEffect(() => { setOn(false); if (key == null) return; const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t) }, [key, ms])
  return on
}
// (the hub's scroll box, else the page)
const toTop = () => { try { const b = document.querySelector('.fh-scroll'); if (b) b.scrollTo(0, 0); else window.scrollTo(0, 0) } catch { /* (no scroll box) */ } }
const yrs = n => `${n} ${n === 1 ? 'YR' : 'YRS'}`
const htText = ht => `${Math.floor(ht / 12)}'${ht % 12}"`
const lastName = n => String(n).split(' ').filter(w => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w)).slice(-1)[0] ?? n
const allMen = F => [...Object.values(F.teams).flatMap(t => t.r), ...(F.fa ?? [])]

// ── Player development: the summer's rating changes ──────────────────────────
export const snapLeague = F => { const m = {}; for (const p of allMen(F)) m[p.i] = p.o; return m }
export function devOf(F, was) {
  const now = allMen(F)
  const seen = now.filter(p => was[p.i] != null)
  const d = x => x[2] - x[1]
  const row = p => [p.i, was[p.i], p.o]
  const mineIds = new Set(F.teams[F.team].r.map(p => p.i))
  const m = seen.filter(p => mineIds.has(p.i) || p.fr === F.team).map(row).sort((a, b) => d(b) - d(a) || b[2] - a[2])
  // (the league's: the biggest moves among men who play, the rotation-level ones)
  const up = seen.filter(p => p.o > was[p.i] && p.o >= 70).map(row).sort((a, b) => d(b) - d(a) || b[2] - a[2]).slice(0, 8)
  const dn = seen.filter(p => p.o < was[p.i] && was[p.i] >= 72).map(row).sort((a, b) => d(a) - d(b) || b[1] - a[1]).slice(0, 8)
  const live = new Set(now.map(p => p.i))
  const rt = (F.retired ?? []).filter(r => was[r.i] != null && !live.has(r.i)).sort((a, b) => (b.o ?? 0) - (a.o ?? 0)).slice(0, 12).map(r => r.i)
  return { y: F.year, m, up, dn, rt }
}
function DevRow({ F, x }) {
  const tap = useTap(F)
  const p = manOf(F, x[0]), s = p ? teamOfMan(F, p.i) ?? p.fr ?? null : null
  const ch = x[2] - x[1]
  return (
    <li style={s ? fkVars(s) : undefined} {...tap(x[0])}>
      {s ? <KLogo s={s} size={20} /> : <i className="nbo-nologo" />}
      <span><b>{p?.n ?? '-'}</b><small>{p ? `${p.p} · AGE ${p.ag}` : ''}</small></span>
      <em className={ch > 0 ? 'is-up' : ch < 0 ? 'is-dn' : ''}>{`${x[1]} → ${x[2]}`}</em>
    </li>
  )
}
// (folded on the re-sign stop, a line saying how the roster moved; open when the stop is looked back at)
export function Development({ F, open = false }) {
  const tap = useTap(F)
  const D = F.off?.dev
  if (!D) return null
  const ret = (D.rt ?? []).map(i => (F.retired ?? []).find(r => r.i === i)).filter(Boolean)
  const up = (D.m ?? []).filter(x => x[2] > x[1]).length, dn = (D.m ?? []).filter(x => x[2] < x[1]).length
  return (
    <Fold className="nbo-dev" open={open} title="Player development" right={`${nick(F.team)}: ${up} up · ${dn} down`}>
      <p className="nbo-note">{`Everyone is a year older for ${seasonText(D.y + 1)}: young men grew, veterans slipped, and ${ret.length ? 'some retired' : 'the league moved on'}.`}</p>
      <div className="nbo-dev-box">
        <b>{TEAM[F.team].nick}</b>
        <ol className="nbo-dev-list">{(D.m ?? []).map(x => <DevRow key={x[0]} F={F} x={x} />)}</ol>
      </div>
      {D.up?.length > 0 && <div className="nbo-dev-box"><b>Around the league: up</b><ol className="nbo-dev-list">{D.up.map(x => <DevRow key={x[0]} F={F} x={x} />)}</ol></div>}
      {D.dn?.length > 0 && <div className="nbo-dev-box"><b>Around the league: down</b><ol className="nbo-dev-list">{D.dn.map(x => <DevRow key={x[0]} F={F} x={x} />)}</ol></div>}
      {ret.length > 0 && (
        <div className="nbo-dev-box">
          <b>Retired</b>
          <ol className="nbo-dev-list">{ret.map(r => <li key={r.i} style={r.s ? fkVars(r.s) : undefined} {...tap(r.i)}>{r.s ? <KLogo s={r.s} size={20} /> : <i className="nbo-nologo" />}<span><b>{r.n}</b><small>{`AGE ${r.ag} · ${r.yrs} ${r.yrs === 1 ? 'SEASON' : 'SEASONS'}${r.t?.[0] ? ` · ${(r.t[1] / r.t[0]).toFixed(1)} PPG` : ''}`}</small></span><em>{r.o ?? ''}</em></li>)}</ol>
        </div>
      )}
    </Fold>
  )
}

// the GM's own men who retired this summer (F.off.ret: his builds first, then the men off his roster), on the
// re-sign stop: a roster spot each has opened
export function MyRetired({ F, owner }) {
  const tap = useTap(F)
  const ret = F.off?.ret ?? []
  if (!ret.length) return null
  return (
    <div className="nbo-dev-box nbo-ret">
      <b>{`Retired: ${ret.length} ${nick(F.team)} ${ret.length === 1 ? 'player' : 'players'}`}</b>
      <ol className="nbo-dev-list">
        {ret.map(r => (
          <li key={r.i} style={fkVars(F.team)} {...tap(r.i)}>
            <KLogo s={F.team} size={20} />
            <span><b>{r.n}</b><small>{`AGE ${r.ag} · ${r.yrs} ${r.yrs === 1 ? 'SEASON' : 'SEASONS'}${r.b != null ? ` · ${String(owner || F.owner || 'Guest').toUpperCase()}'S BUILD` : ''}`}</small></span>
            <em>{r.o ?? ''}</em>
          </li>
        ))}
      </ol>
    </div>
  )
}

// ── 1. AWARDS ────────────────────────────────────────────────────────────────
const AW_KEYS = ['MVP', 'FMVP', 'DPOY', 'ROY', '6MOY', 'MIP', 'CLUTCH']
const AW_LABEL = { ...AWARD_FULL, ECF: 'Eastern Conference Finals MVP', WCF: 'Western Conference Finals MVP' }
// the conference finals MVPs (kept on the men's awards: { y, k: 'ECF' | 'WCF' }), unless the year's record has them
export function cfMvps(F, h) {
  const out = []
  for (const k of ['ECF', 'WCF']) {
    if (h.aw?.[k]) { out.push([k, h.aw[k]]); continue }
    const p = allMen(F).find(m => (m.aw ?? []).some(a => a.y === h.y && a.k === k))
    if (p) out.push([k, { i: p.i, n: p.n, s: seasonOf(F, p.i, h.y)?.s || teamOfMan(F, p.i) || p.was || null }])
  }
  return out
}
export function Awards({ F, act, go, done = false, next = 'The draft lottery' }) {
  const open = useOpen()
  const h = F.hist[F.hist.length - 1]
  if (!h) return null
  const A = h.aw ?? {}
  const list = [...AW_KEYS.filter(k => A[k]).map(k => [k, A[k]]), ...cfMvps(F, h)]
  return (
    <section className="nb-aw">
      <Chyron team={F.team} tag={seasonText(h.y)} title={`${nick(F.team)} ${h.w}-${h.l}`} sub={(FINISH_TEXT[h.finish] ?? '').toUpperCase()} />
      {h.champ && <p className="nbo-champ" style={fkVars(h.champ)}><KLogo s={h.champ} size={30} /><span><b>{TEAM[h.champ].name}</b><small>{`NBA CHAMPIONS${h.ru ? ` · BEAT THE ${TEAM[h.ru].nick.toUpperCase()} IN THE FINALS` : ''}`}</small></span></p>}
      <Chyron tone="ink" size="s" title="The awards" sub={seasonText(h.y)} />
      <div className="nbo-awards">
        {list.map(([k, w]) => {
          const p = manOf(F, w.i)
          const line = statLine(F, w.i, h.y, k, w)
          return (
            <div key={k} className={`nbo-aw${w.s === F.team ? ' is-me' : ''}`} style={w.s ? fkVars(w.s) : undefined}>
              <small className="nbo-aw-k">{AW_LABEL[k] ?? k}</small>
              <LowerThird name={w.n} pos={p?.p ?? w.p} num={p?.num} ovr={p?.o} photo={p ? manPhoto(F, p) : null} team={w.s} size="s" line={TEAM[w.s]?.name?.toUpperCase()} onClick={open && canOpenMan(F, w.i) ? () => { open(w.i); sfx('tap') } : undefined} />
              {line && <p className="nbo-aw-line">{line}</p>}
            </div>
          )
        })}
      </div>
      {h.coy && <CoachOfYear F={F} c={h.coy} />}
      <AwardTeams F={F} y={h.y} title="All-NBA" teams={A.ALL} names={['First team', 'Second team', 'Third team']} />
      <AwardTeams F={F} y={h.y} title="All-Defensive" teams={A.ALLDEF} names={['First team', 'Second team']} k="DEF" />
      <AwardTeams F={F} y={h.y} title="All-Rookie" teams={A.ROOKIE} names={['First team', 'Second team']} />
      <CoachMoves F={F} y={h.y} />
      {!done && <TeamOptions F={F} act={act} />}
      {!done && <ActionBar><Go onClick={go}>{next}</Go></ActionBar>}
    </section>
  )
}
// Coach of the Year (lib/franchise2/nba/coach.js coachOfYear) and the spring's coaching changes (coachCarousel)
function CoachOfYear({ F, c }) {
  const hc = NC.staffMen(F, c.s).hc
  const man = hc?.n === c.n ? hc : { n: c.n, real: 1 }
  return (
    <div className={`nbo-aw${c.s === F.team ? ' is-me' : ''}`} style={fkVars(c.s)}>
      <small className="nbo-aw-k">Coach of the Year</small>
      <LowerThird name={c.n} pos="HC" photo={nbaCoachPhoto(man, c.s)} team={c.s} size="s" mine={hc?.mine ? F.owner : undefined} line={`${TEAM[c.s].name.toUpperCase()} · ${c.rec}`} />
    </div>
  )
}
const MOVE_TAG = { fire: 'FIRED', ret: 'RETIRED', hire: 'HIRED', leave: 'HIRED AWAY' }
function CoachMoves({ F, y }) {
  const ev = F.cev?.y === y ? F.cev.ev.filter(e => e.k !== 'leave' || e.mine) : []
  if (!ev.length) return null
  const nickOf = s => TEAM[s]?.nick ?? s
  const text = e => e.k === 'fire' ? `${nickOf(e.s)} fire ${e.n} (${e.rec})` : e.k === 'ret' ? `${nickOf(e.s)} head coach ${e.n} retires` : e.k === 'hire' ? `${nickOf(e.s)} hire ${e.from ? `${e.from} ` : ''}${e.n}` : `${e.n} leaves the ${nickOf(e.s)} staff for the ${nickOf(e.to)} job`
  return (
    <section className="nbo-tl">
      <Chyron tone="ink" size="s" title="Coaching changes" right={String(ev.filter(e => e.k === 'hire').length)} />
      <ul className="nbo-coach-moves">
        {ev.map((e, j) => <li key={j} style={fkVars(e.k === 'leave' ? e.to : e.s)}><KLogo s={e.k === 'leave' ? e.to : e.s} size={22} /><span>{text(e)}</span><small>{MOVE_TAG[e.k]}</small></li>)}
      </ul>
    </section>
  )
}
// an award's teams (All-NBA, All-Defensive, All-Rookie): five men a team, each with his club and his line
export function AwardTeams({ F, y, title, teams, names, k = 'ALL', me = F.team }) {
  const tap = useTap(F)
  if (!teams?.length) return null
  return (
    <section className="nbo-tl">
      <Chyron tone="ink" size="s" title={title} />
      {teams.map((t, j) => (
        <div key={j} className="nbo-tl-team">
          <b>{names[j]}</b>
          <ol>
            {t.map(x => {
              const p = manOf(F, x.i)
              return (
                <li key={x.i} className={x.s === me ? 'is-me' : ''} style={x.s ? fkVars(x.s) : undefined} {...tap(x.i)}>
                  {x.s ? <KLogo s={x.s} size={22} /> : <i className="nbo-nologo" />}
                  <span><b>{x.n}</b><small>{[p?.p ?? x.p, TEAM[x.s]?.short].filter(Boolean).join(' · ')}</small></span>
                  <em>{statLine(F, x.i, y, k, x)}</em>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </section>
  )
}

// ── 2. THE LOTTERY ───────────────────────────────────────────────────────────
// the odds first (the order the records gave, each team's chance at No. 1 and who owns the pick); then the drawing
// read out the way the league does it, from the last lottery spot to No. 1, slower once it reaches the drawn picks.
// Every label reads F.lot: its teams, its balls (the 3-2-1 system from 2027: 16 teams, 37 balls, all 16 picks
// drawn; the 2019 system before it: 14 teams, 1,000 combinations, the top four drawn), each team's odds.
// (the 3-2-1's rule in a line under the title, so a worst record falling reads as the rule, not a glitch)
const is321 = L => L?.sys === '321'
const drawnOf = L => Math.min(L?.lottery?.length ?? 0, L?.drawn ?? (is321(L) ? L.lottery.length : 4))
function Lottery({ F, go, done = false }) {
  const L = F.lot
  const list = (L?.lottery ?? []).slice().reverse()
  const n = list.length
  const drawn = drawnOf(L)
  const all = drawn >= n
  // (the read-out slows for the last four cards: the drawn picks in the 2019 system, the top four of the 3-2-1)
  const slow = Math.min(drawn, 4)
  const [k, setK] = useState(() => (done ? n : -1))   // -1: the odds table; then the cards turned (from the last spot)
  useEffect(() => {
    if (k < 0 || k >= n) return
    const left = n - k   // the spot the next card shows
    const t = setTimeout(() => setK(k + 1), reduced() ? 60 : k === 0 ? 700 : left === slow ? 2600 : left < slow ? 2000 : 800)
    return () => clearTimeout(t)
  }, [k, n, slow])
  // (the card being turned stays on screen)
  useEffect(() => { if (k > 0 && k <= n && !done) try { document.querySelectorAll('.nbo-lot-slot')[k - 1]?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }) } catch { /* (old browsers) */ } }, [k, n, done])
  if (!L) return <p className="nb-why">The lottery hasn't been drawn.</p>
  const owner = s => (F.picks ?? []).find(p => p.y === L.y && p.r === 1 && p.o === s)?.t ?? s
  const mine = L.lottery.filter(x => owner(x.s) === F.team)
  const gave = L.lottery.find(x => x.s === F.team && owner(x.s) !== F.team)
  const over = k >= n
  const parts = mine.map(x => `${x.s !== F.team ? `${TEAM[x.s].short} PICK ` : ''}${over ? `NO. ${x.to}` : `${x.odds.toFixed(1)}% FOR NO. 1`}`)
  if (gave) parts.push(`OWN PICK TO ${TEAM[owner(F.team)].short}`)
  const sub = `${nick(F.team).toUpperCase()}: ${parts.length ? parts.join(' · ') : 'NOT IN THE LOTTERY'}`
  return (
    <section className="nb-lot">
      <Chyron team={F.team} title={`${L.y} Draft Lottery`} sub={sub} />
      {is321(L) && <p className="nbo-lot-rule">3-2-1 LOTTERY · THE THREE WORST RECORDS HOLD TWO BALLS</p>}
      {(k < 0 || done) && (
        <>
          <Chyron tone="ink" size="s" title="The odds" sub={`${n} TEAMS · ${is321(L) ? `${L.balls ?? L.lottery.reduce((a, x) => a + (x.balls ?? 0), 0)} BALLS` : `${(L.balls ?? 1000).toLocaleString('en-US')} COMBINATIONS`} · ${all ? `ALL ${n} PICKS DRAWN` : `THE TOP ${drawn} PICKS DRAWN`}`} />
          {is321(L) && <BallsNote L={L} />}
          <OddsTable F={F} L={L} owner={owner} drawn={done} />
          {!done && <ActionBar><Go onClick={() => { setK(0); sfx('whistle') }}>Open the envelopes</Go></ActionBar>}
        </>
      )}
      {k >= 0 && (
        <div className="nb-lot-list">
          {list.map((x, i) => {
            const o = owner(x.s)
            return (
              <div key={x.s} className="nbo-lot-slot">
                {!all && n - i === drawn && i <= k && <p className="nbo-lot-top">{`THE TOP ${drawn}`}</p>}
                <Flip open={i < k} className="nb-lot-card" back={<span className="nb-lot-back">{x.to}</span>}
                  front={(
                    <span className={`nb-lot-face${o === F.team ? ' is-me' : ''}`} style={fkVars(x.s)}>
                      <i>{x.to}</i><KLogo s={x.s} size={30} />
                      <span className="nbo-lot-who"><b>{TEAM[x.s].nick}</b>{o !== x.s && <small>{`OWNED BY ${TEAM[o].short}`}</small>}</span>
                      <small className="nbo-lot-move"><span>{x.to < x.from ? `UP FROM ${x.from}` : x.to > x.from ? `DOWN FROM ${x.from}` : `STAYS AT ${x.from}`}</span><span>{`${x.odds.toFixed(1)}%`}</span></small>
                    </span>
                  )} />
              </div>
            )
          })}
        </div>
      )}
      {k >= 0 && !over && <button type="button" className="fh-textbtn" onClick={() => setK(n)}>Show all</button>}
      {over && <LotteryLines F={F} L={L} owner={owner} />}
      {over && !done && (
        <>
          <Chyron tone="ink" size="s" title="The odds" sub={`WHERE EACH TEAM WENT IN · ${n} TEAMS`} />
          <OddsTable F={F} L={L} owner={owner} drawn />
          <ActionBar><Go onClick={go}>Draft night</Go></ActionBar>
        </>
      )}
    </section>
  )
}

// THE ODDS (owner-approved player report 12-02: the lottery "felt rigged", so every number is on the screen): each
// team where the records put it, its chance at No. 1 and at the top four (the 2019 system's table, worked out exactly:
// draft.js slotOdds, ties split), and once drawn, where it landed
function OddsTable({ F, L, owner, drawn = false }) {
  const R = records(F)
  const P = slotOdds(L)
  const pre = L.lottery.slice().sort((a, b) => a.from - b.from)
  const ownTag = x => { const o = owner(x.s); return o === x.s ? null : `OWNED BY ${TEAM[o].short}` }
  const top = drawnOf(L)
  const t4 = x => P ? P[x.from - 1].slice(0, top).reduce((a, v) => a + v, 0) * 100 : null
  return (
    <ol className={`nbo-odds${P ? ' is-t4' : ''}${drawn ? ' is-drawn' : ''}`}>
      <li className="nbo-odds-h"><i>SPOT</i><span>TEAM</span><em>NO. 1</em>{P && <em>{`TOP ${top}`}</em>}{drawn && <em>PICK</em>}</li>
      {pre.map(x => (
        <li key={x.s} className={owner(x.s) === F.team ? 'is-me' : ''} style={fkVars(x.s)}>
          <i>{x.from}</i>
          <span><KLogo s={x.s} size={22} /><span><b>{TEAM[x.s].nick}</b><small>{[recText(R[x.s]), x.balls != null && is321(L) ? `${x.balls} ${x.balls === 1 ? 'BALL' : 'BALLS'}` : null].filter(Boolean).join(' · ')}</small>{ownTag(x) && <small>{ownTag(x)}</small>}</span></span>
          <em>{`${x.odds.toFixed(1)}%`}</em>
          {P && <em className="nbo-odds-t4">{`${t4(x).toFixed(1)}%`}</em>}
          {drawn && <em className={`nbo-odds-to${x.to < x.from ? ' is-up' : x.to > x.from ? ' is-down' : ''}`}>{x.to}</em>}
        </li>
      ))}
    </ol>
  )
}
// how it fell, a line a team that jumped (and the worst record's fall), each with the chance it had
function LotteryLines({ F, L, owner }) {
  const lines = lotteryLines(L)
  if (!lines.length) return <p className="nbo-note">{`No team jumped: the top ${drawnOf(L)} went by record.`}</p>
  return (
    <ul className="nbo-lot-why">
      {lines.map(x => <li key={x.s} className={owner(x.s) === F.team ? 'is-me' : ''} style={fkVars(x.s)}><KLogo s={x.s} size={22} /><span>{x.text}</span></li>)}
    </ul>
  )
}
// the 3-2-1 system's balls as this lottery gave them (F.lot.lottery: balls, rel)
function BallsNote({ L }) {
  const c = b => L.lottery.filter(x => x.balls === b && !x.rel).length
  const rel = L.lottery.filter(x => x.rel)
  const parts = [
    rel.length && `the ${rel.length} worst records ${rel[0].balls} each (they fall no lower than No. 12)`,
    c(3) && `the ${c(3)} other teams that missed the play-in 3 each`,
    c(2) && `the ${c(2)} play-in teams seeded 9th and 10th 2 each`,
    c(1) && `the ${c(1)} teams that lost the 7-8 game 1 each`,
  ].filter(Boolean)
  return <p className="nbo-note">{`${L.balls ?? L.lottery.reduce((a, x) => a + (x.balls ?? 0), 0)} balls in the drum: ${parts.join('; ')}. Every pick in the lottery is drawn.`}</p>
}

// ── 3. THE DRAFT ─────────────────────────────────────────────────────────────
const rows = (F, ids) => ids.map(i => (F.dc ?? []).find(p => p.i === i)).filter(Boolean)
// (a prospect's age on the board: the age he turns in his draft year, the one he plays his rookie season at. A
// freshman reads 19, a senior 22 or 23. The draft stores him a year younger until the summer's birthday.)
export const draftAge = p => p.ag ?? 20
export function Draft({ F, act, go, next = 'Re-sign', onBuild = null }) {
  const pk = onClock(F)
  const mine = pk?.t === F.team
  const made = F.dn?.made ?? []
  const [show, setShow] = useState(() => (pk ? 'board' : 'made'))
  const [sel, setSel] = useState(null)
  const [recent, setRecent] = useState([])
  const armed = useArmed(sel)
  useEffect(() => { if (!pk) setShow(v => (v === 'board' ? 'made' : v)) }, [!pk]) // eslint-disable-line react-hooks/exhaustive-deps
  const board = available(F).slice().sort((a, b) => a.rank - b.rank)
  const starred = rows(F, F.board ?? []).filter(p => !p.dt)
  const best = starred[0] ?? board[0] ?? null
  const simTo = () => { const r = act(X => draftTo(X)) ?? []; setRecent(r.filter(Boolean).map(x => x.pick.n)); setSel(null); sfx('flip'); toTop() }
  // SKIP THE DRAFT (2026-12-02, players): every pick left made at once, his own by the scouts (draft.js cpuPick: the
  // best man on the board, leaning to what the roster lacks), then straight to the picks made
  const skip = () => {
    act(X => { for (const r of draftTo(X, { stopMine: false })) if (r?.pick.t === X.team) addNews(X, { k: 'draft', tag: 'DRAFT', s: X.team, text: `With the No. ${r.pick.n} pick, the ${TEAM[X.team].name} select ${r.man.n}, ${r.man.p}, ${r.man.c}` }) })
    setRecent([]); setSel(null); setShow('made'); sfx('whistle'); haptic('medium'); toTop()
  }
  const pick = id => {
    const r = act(X => { const r = makePick(X, id); if (r) addNews(X, { k: 'draft', tag: 'DRAFT', s: X.team, text: `With the No. ${r.pick.n} pick, the ${TEAM[X.team].name} select ${r.man.n}, ${r.man.p}, ${r.man.c}` }); return r })
    if (r) setRecent([r.pick.n])
    setSel(null); sfx('claim'); haptic('medium'); toTop()
  }
  const mineLeft = draftOrder(F).slice(F.dn?.at ?? 0).filter(p => p.t === F.team)
  const selP = sel != null ? board.find(p => p.i === sel) : null
  const last = made[made.length - 1]
  const earlier = made.filter(m => recent.includes(m.n) && m !== last)
  return (
    <section className="nb-draft">
      <Chyron team={pk?.t ?? F.team} tag={pk ? `NO. ${pk.n}` : 'DONE'} title={pk ? `${TEAM[pk.t].nick} on the clock` : 'The draft is over'}
        sub={pk ? `ROUND ${pk.r}${pk.o !== pk.t ? ` · FROM ${TEAM[pk.o].short}` : ''} · ${mineLeft.length ? `${nick(F.team).toUpperCase()} PICK ${mineLeft.map(p => p.n).join(', ')}` : `${nick(F.team).toUpperCase()}: NO PICKS LEFT`}` : `${made.length} PICKS · ${made.filter(m => m.t === F.team).length} FOR THE ${nick(F.team).toUpperCase()}`} />
      {last && <PickCard F={F} m={last} />}
      {earlier.length > 0 && (
        <details className="nbo-recent">
          <summary>{`Picks ${earlier[0].n} to ${earlier[earlier.length - 1].n} before it`}</summary>
          <ol className="nb-made">{earlier.slice().reverse().map(m => <MadeRow key={m.n} F={F} m={m} />)}</ol>
        </details>
      )}
      {pk && !made.length && onBuild && <SandboxBox F={F} act={act} onBuild={onBuild} />}
      {pk && <button type="button" className="fh-textbtn nbo-skipdraft" onClick={skip}>{made.length ? 'Auto-draft the rest' : 'Skip the draft · auto-draft every pick'}</button>}
      {pk && mine && <p className="nbo-note">{`The ${nick(F.team)} are on the clock. ${(F.sp ?? 0) > 0 ? `${F.sp} scouting ${F.sp === 1 ? 'report' : 'reports'} left${F.sp > SCOUT_CARRY ? ` (only ${SCOUT_CARRY} carry over to next year's class)` : ''}. ` : ''}Pick a man from the board, or take the best available: ${starred.length ? 'the top of the starred board' : 'the top of the consensus board (star men to set a board of the team’s own)'}.`}</p>}
      <div className="nb-by" role="tablist">
        {pk && <button type="button" role="tab" aria-selected={show === 'board'} className={show === 'board' ? 'is-on' : ''} onClick={() => setShow('board')}>Big board</button>}
        <button type="button" role="tab" aria-selected={show === 'mine'} className={show === 'mine' ? 'is-on' : ''} onClick={() => setShow('mine')}>{`Starred${starred.length ? ` (${starred.length})` : ''}`}</button>
        <button type="button" role="tab" aria-selected={show === 'made'} className={show === 'made' ? 'is-on' : ''} onClick={() => setShow('made')}>{`Picks made (${made.length})`}</button>
      </div>
      {show !== 'made' && (
        <div className="nb-board">
          {(show === 'mine' ? starred : board).slice(0, 40).map(p => <Prospect key={p.i} F={F} p={p} act={act} sel={sel === p.i} onPick={pk && mine ? () => { setSel(p.i); sfx('tap') } : null} />)}
          {show === 'mine' && !starred.length && <p className="nbo-note">Star men on the Big board. Best available takes the top of the starred list, in the order they were starred.</p>}
        </div>
      )}
      {/* (the latest pick first while the draft is on; once it's over, the round in pick order, No. 1 at the top) */}
      {show === 'made' && <ol className="nb-made">{(pk ? made.slice().reverse() : made.slice().sort((a, b) => a.n - b.n)).map(m => <MadeRow key={m.n} F={F} m={m} />)}</ol>}
      {pk && mine && selP && (
        <ActionBar className="nbo-confirm">
          <p className="nbo-confirm-q">{`No. ${pk.n}: ${selP.n}`}<small>{`${selP.p} · AGE ${draftAge(selP)} · ${htText(selP.ht)} · ${selP.c} · OVR ${selP.o} · ${rangeOf(selP).text}`}</small></p>
          <div className="nbo-two">
            <Go ghost onClick={() => { setSel(null); sfx('back') }}>Back</Go>
            <Go disabled={!armed} onClick={() => pick(selP.i)}>{`Draft ${lastName(selP.n)}`}</Go>
          </div>
        </ActionBar>
      )}
      {pk && mine && !selP && best && <ActionBar><Go onClick={() => { setSel(best.i); sfx('tap') }}>{`Best available: ${lastName(best.n)}`}</Go></ActionBar>}
      {pk && !mine && <ActionBar><Go onClick={simTo}>{mineLeft.length ? `Sim to pick ${mineLeft[0].n}` : 'Sim the rest'}</Go></ActionBar>}
      {!pk && <ActionBar><Go onClick={go}>{next}</Go></ActionBar>}
    </section>
  )
}
// SANDBOX (League rules > Sandbox, draft.js addSandboxProspect): before the first pick, a build into the class. Pick
// his spot, build him on the build page, name him here; he's on the board with everyone else. Locked with Sandbox off,
// so the feature is there to see (football's draft week does the same).
const SB_SPOTS = ['PG', 'SG', 'SF', 'PF', 'C']
function SandboxBox({ F, act, onBuild }) {
  const [add, setAdd] = useState(false)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const on = canSandbox(F)
  const wait = on && F.sbp
  const fresh = (F.dc ?? []).filter(p => p.sb && !p.dt)
  if (!F.sandbox) return (
    <div className="nbo-sbx is-locked">
      <b className="nbo-sbx-h">Sandbox</b>
      <button type="button" className="nbo-sbx-add is-locked" aria-disabled="true" onClick={() => sfx('deny')}>Add a prospect</button>
      <p className="nbo-note">Turn Sandbox on in the Settings tab and a build can go into the draft class.</p>
    </div>
  )
  if (!on) return null
  const ok = nameOk(first, last)
  return (
    <div className="nbo-sbx">
      <b className="nbo-sbx-h">{`Sandbox${fresh.length ? ` · ${fresh.length} in the class` : ''}`}</b>
      {wait ? (
        <form className="nbo-sbx-name" onSubmit={e => e.preventDefault()}>
          <span className="nbo-note">{`Name the ${F.sbp.spot ?? (F.sbp.pos === 'big' ? 'big' : 'guard')} for the board.`}</span>
          <input aria-label="First name" placeholder="First" value={first} maxLength={14} onChange={e => setFirst(e.target.value)} />
          <input aria-label="Last name" placeholder="Last" value={last} maxLength={16} onChange={e => setLast(e.target.value)} />
          <div className="nbo-two">
            <Go ghost onClick={() => { act(X => { delete X.sbp }); sfx('back') }}>Drop him</Go>
            <Go disabled={!ok} onClick={() => { if (!ok) return; act(X => addSandboxProspect(X, { ...X.sbp, name: `${cleanName(first)} ${cleanName(last)}` })); setFirst(''); setLast(''); sfx('claim'); haptic('success') }}>Into the class</Go>
          </div>
        </form>
      ) : (
        <>
          <button type="button" className={`nbo-sbx-add${add ? ' is-on' : ''}`} aria-expanded={add} onClick={() => { setAdd(!add); sfx('tap') }}>{add ? 'Pick his spot' : '+ Add a prospect'}</button>
          {add && <div className="nbo-sbx-pos">{SB_SPOTS.map(k => <button key={k} type="button" onClick={() => { sfx('tap'); onBuild({ id: 'prospect', pos: k === 'PF' || k === 'C' ? 'big' : 'guard', spot: k, n: 1, of: 1, team: F.team }) }}>{k}</button>)}</div>}
        </>
      )}
    </div>
  )
}
// the pick as the commissioner reads it: the team, the slot, the man
function PickCard({ F, m }) {
  const tap = useTap(F)
  const p = (F.dc ?? []).find(x => x.i === m.i) ?? manOf(F, m.i)
  if (!p) return null
  const inClass = p.seen != null
  const R = inClass ? rangeOf(p) : null
  const me = m.t === F.team
  return (
    <div className={`nbo-pick${me ? ' is-me' : ''}`} style={fkVars(m.t)}>
      <div className="nbo-pick-h">
        <KLogo s={m.t} size={36} />
        <span><small>{`NO. ${m.n} · ROUND ${m.r}${m.o && m.o !== m.t ? ` · FROM ${TEAM[m.o].short}` : ''}${me ? ` · ${String(F.owner || 'Guest').toUpperCase()}'S PICK` : ''}`}</small><b>{`The ${TEAM[m.t].name} select`}</b></span>
      </div>
      <div className="nbo-pick-man" {...tap(m.i)}>
        <span><b>{p.n}</b><small>{`${p.p} · AGE ${inClass ? draftAge(p) : p.ag} · ${htText(p.ht)} · ${p.c ?? ''}`}</small></span>
        <span className="nbo-pick-gr">{R && <b>{R.text}</b>}<small>{`OVR ${p.o}`}</small></span>
      </div>
    </div>
  )
}
function MadeRow({ F, m }) {
  const tap = useTap(F)
  const p = (F.dc ?? []).find(x => x.i === m.i) ?? manOf(F, m.i)
  return (
    <li className={m.t === F.team ? 'is-me' : ''} style={fkVars(m.t)} {...tap(m.i)}>
      <i>{m.n}</i><KLogo s={m.t} size={22} />
      <b>{p?.n ?? m.n2}</b>
      <small>{[m.o && m.o !== m.t ? `VIA ${TEAM[m.o].short}` : null, p?.p, p?.c].filter(Boolean).join(' · ')}</small>
      {p && <span className="nbo-made-o">{p.o}</span>}
    </li>
  )
}
export function Prospect({ F, p, act, onPick, sel = false }) {
  const R = rangeOf(p)
  const star = (F.board ?? []).includes(p.i)
  // (scouting is for the class still to be picked: not once the draft is over)
  const step = F.phase === 'off' ? F.off?.step : null
  const canScout = !p.dt && (!step || step === 'awards' || step === 'lottery' || (step === 'draft' && !!onClock(F)))
  const tap = useTap(F)
  return (
    <div className={`nb-pros${sel ? ' is-sel' : ''}${p.gen ? ' is-gen' : ''}`}>
      <span className="nb-pros-rk">{p.rank}</span>
      <span className="nb-pros-txt" {...tap(p.i)}><b>{p.n}</b><small>{p.p} · {draftAge(p)} · {htText(p.ht)} · {p.c}{p.sb ? ' · SANDBOX' : ''}</small><small className="nb-pros-like">{likeLine(F, p)}</small></span>
      <span className="nb-pros-gr"><b>{R.text}</b><small>{`${p.sc >= 2 ? R.tag : p.sc === 1 ? 'SCOUTED' : 'CEILING'} · ${p.o} TODAY`}</small></span>
      <span className="nb-pros-acts">
        <button type="button" aria-pressed={star} className={star ? 'is-on' : ''} onClick={() => { act(X => { starProspect(X, p.i) }); sfx('tap') }} aria-label="Star">★</button>
        {canScout && p.sc < 2 && (F.sp ?? 0) > 0 && <button type="button" onClick={() => { act(X => { scout(X, p.i) }); sfx('flip') }}>Scout</button>}
        {onPick && <button type="button" className="is-go" onClick={onPick}>{sel ? 'Picked' : 'Pick'}</button>}
      </span>
    </div>
  )
}
function DraftDone({ F }) {
  const y = F.year + 1
  const made = F.drafts?.[y] ?? F.dn?.made ?? []
  const mine = made.filter(m => m.t === F.team)
  return (
    <section className="nb-draft">
      <Chyron team={F.team} tag={y} title="The draft" sub={`${made.length} PICKS · ${mine.length} FOR THE ${nick(F.team).toUpperCase()}`} />
      {mine.map(m => <PickCard key={m.n} F={F} m={m} />)}
      <ol className="nb-made">{made.map(m => <MadeRow key={m.n} F={F} m={m} />)}</ol>
    </section>
  )
}

// ── 4. RE-SIGN ───────────────────────────────────────────────────────────────
const RIGHTS = { bird: 'Bird rights', ebird: 'Early Bird rights', nbird: 'Non-Bird rights' }
const rightsOf = p => (!p.fr || p.rn ? null : (p.bird ?? 0) >= 3 ? 'bird' : p.bird === 2 ? 'ebird' : 'nbird')
const RIGHTS_SAYS = { bird: 'he can be paid over the cap, up to his max', ebird: 'he can be paid over the cap, up to 175% of his last salary', nbird: 'he can be paid over the cap, up to 120% of his last salary' }
function Resign({ F, act, go, owner }) {
  const open = useOpen()
  const ids = F.off?.mine ?? []
  const [why, setWhy] = useState(null)
  const men = ids.map(i => (F.fa ?? []).find(p => p.i === i)).filter(Boolean)
  const sheet = CAP_SIM.capSheet(F, F.team)
  const holdOf = p => sheet.holds?.find(h => h.i === p.i)?.$ ?? 0
  const kept = (F.off?.kept ?? []).map(i => F.teams[F.team].r.find(p => p.i === i)).filter(Boolean)
  const free = !!F.noCap
  // (the room a renounced hold opens: how far under the cap the payroll comes without it)
  const roomIf = off => (free ? 0 : Math.max(0, sheet.cap - ((sheet.capPay ?? sheet.pay) - off)) - sheet.room)
  const ufa = men.filter(p => !p.rfa)
  const allHolds = ufa.reduce((a, p) => a + holdOf(p), 0)
  return (
    <section className="nb-resign">
      <Development F={F} />
      <MyRetired F={F} owner={owner} />
      <CapBar F={F} />
      <Chyron team={F.team} title="Re-sign" sub={men.length ? `${men.length} ${nick(F.team).toUpperCase()} ${men.length === 1 ? 'FREE AGENT' : 'FREE AGENTS'}` : 'NOBODY LEFT TO DECIDE ON'} />
      {men.length > 0 && <p className="nbo-note">Keep a man at his ask, or let him go and clear his cap hold.</p>}
      {men.length > 0 && (
        <details className="nbo-how">
          <summary>How re-signing works</summary>
          <ul>
            <li>{`Let a man go and his rights are renounced: his cap hold comes off the ${poss(nick(F.team))} books. Holds count against cap room only, never the tax or the aprons.`}</li>
            <li>Anyone still undecided when re-signing ends is renounced too.</li>
            <li>{`A restricted free agent stays restricted only with his qualifying offer tendered (Tender QO): then the ${nick(F.team)} can match any offer sheet he signs.`}</li>
            {!free && allHolds > 0.05 && <li>{`Renouncing every unrestricted man here clears ${money(allHolds)} in holds${roomIf(allHolds) > 0.05 ? ` (${money(sheet.room + roomIf(allHolds))} in cap room)` : `; the ${nick(F.team)} would still be over the cap`}.`}</li>}
          </ul>
        </details>
      )}
      {men.map(p => {
        const d = CAP_SIM.resignOffer(F, p)
        const rt = rightsOf(p)
        const hold = holdOf(p)
        const gain = roomIf(hold)
        const c = d ? CAP_SIM.canSign(F, F.team, p, { ...d, bird: true }) : null
        const x = seasonOf(F, p.i, F.year)
        return (
          <div key={p.i} className="nbo-rs">
            <LowerThird name={p.n} pos={p.p} num={p.num} ovr={p.o} photo={manPhoto(F, p)} team={F.team} size="s" mine={p.b != null ? owner : null} line={`AGE ${p.ag}${x ? ` · ${f1(per(x, 'pts'))} PPG` : ''}`} onClick={open ? () => { open(p.i); sfx('tap') } : undefined} />
            <div className="nbo-rs-facts">
              <span><small>Asks</small><b>{d ? `${money(d.$)} × ${yrs(d.y)}` : 'To test the market'}</b></span>
              <span><small>Rights</small><b>{rt ? RIGHTS[rt] : 'None'}</b></span>
              <span><small>Cap hold</small><b>{free ? 'No cap' : money(hold)}</b></span>
              <span><small>Status</small><b>{p.rfa ? `Restricted · ${p.qtw ? 'Two-way QO' : `QO ${money(p.qo)}`}` : 'Unrestricted'}</b></span>
            </div>
            <ul className="nbo-rs-if">
              <li><b>Keep:</b> {d ? (c?.ok ? `${money(d.$)} a season for ${d.y} ${d.y === 1 ? 'year' : 'years'}${rt ? `; with ${RIGHTS[rt]} ${RIGHTS_SAYS[rt]}` : ''}.` : `not possible: ${c?.why ?? 'no deal'}.`) : 'he wants to see what the market offers.'}</li>
              <li><b>Let go:</b> {`renounced${p.rfa ? ', he becomes an unrestricted free agent' : ''}.${free ? '' : ` His ${money(hold)} hold comes off the books${gain > 0.05 ? `: ${money(gain)} more cap room` : '; still over the cap'}.`}`}</li>
              {p.rfa && <li><b>Do nothing:</b> {p.qot ? `restricted free agency: his ${p.qtw ? 'two-way' : money(p.qo)} qualifying offer is tendered. Another team can sign him to an offer sheet and the ${nick(F.team)} get the day to match it; if nobody does, he re-signs or plays on the qualifying offer.` : `no qualifying offer tendered, so he becomes an unrestricted free agent when re-signing ends. Tender QO keeps him restricted.`}</li>}
            </ul>
            <span className="nb-fa-acts">
              <button type="button" className="is-go" disabled={!d || c?.ok === false} onClick={() => { const r = act(X => resignMine(X, p.i, true)); setWhy(r?.ok ? null : r?.why ?? null); sfx(r?.ok ? 'claim' : 'deny') }}>{d ? `Keep: ${money(d.$)} × ${d.y}` : 'Keep'}</button>
              {p.rfa && (p.qo || p.qtw) && <button type="button" className={p.qot ? 'is-go' : ''} onClick={() => { act(X => { tenderQO(X, p.i, !p.qot) }); sfx('tap') }}>{p.qot ? 'QO tendered' : 'Tender QO'}</button>}
              <button type="button" onClick={() => { act(X => { resignMine(X, p.i, false) }); sfx('tap') }}>Let go</button>
            </span>
          </div>
        )
      })}
      {why && <p className="nb-why">{why}</p>}
      {kept.length > 0 && <KeptList F={F} kept={kept} title="Re-signed" />}
      <ActionBar><Go onClick={go}>Free agency</Go></ActionBar>
    </section>
  )
}
export function KeptList({ F, kept, title }) {
  const tap = useTap(F)
  return (
    <div className="nbo-dev-box">
      <b>{title}</b>
      <ol className="nbo-dev-list">{kept.map(p => <li key={p.i} style={fkVars(F.team)} {...tap(p.i)}><KLogo s={F.team} size={20} /><span><b>{p.n}</b><small>{`${p.p} · AGE ${p.ag} · OVR ${p.o}`}</small></span><em>{p.y ? `${money(p.$)} × ${p.y}` : ''}</em></li>)}</ol>
    </div>
  )
}
function ResignDone({ F, owner }) {
  const kept = (F.off?.kept ?? []).map(i => manOf(F, i)).filter(Boolean)
  return (
    <section className="nb-resign">
      <Development F={F} open />
      <MyRetired F={F} owner={owner} />
      <Chyron team={F.team} title="Re-sign" sub={`${kept.length} RE-SIGNED`} />
      {kept.length > 0 ? <KeptList F={F} kept={kept} title="Re-signed" /> : <p className="nbo-note">Nobody was re-signed this summer.</p>}
    </section>
  )
}

// ── 5. FREE AGENCY ───────────────────────────────────────────────────────────
// the market as a list he can sort through on a phone: by spot, and by whether he can fit the man; a row opens his
// offer. With the cap engine's offers (offerSheet: an offer, or an offer sheet to a restricted man, that he answers
// when the next day opens) the GM bids; once the days are done (or without that call) he signs a man at his ask.
// (a team's possessive: the Hornets' books, the Heat's)
const poss = n => (/s$/.test(n) ? `${n}'` : `${n}'s`)
const VIA = { room: 'cap room', rmle: 'the room mid-level', mle: 'the mid-level exception', tmle: 'the taxpayer mid-level', bae: 'the bi-annual exception', min: 'a minimum deal', bird: 'Bird rights', ebird: 'Early Bird rights', nbird: 'Non-Bird rights', rookie: 'the rookie scale', tw: 'a two-way deal' }
const SPOTS = ['PG', 'SG', 'SF', 'PF', 'C']
const faDays = () => CAP_SIM.FA_DAYS ?? 6
const faDayNow = F => Math.max(F.off?.day ?? 0, CAP_SIM.faDayOf ? CAP_SIM.faDayOf(F) ?? 0 : 0)
const bidsOn = F => typeof CAP_SIM.offerSheet === 'function' && faDayNow(F) < faDays()
const pendOf = (F, id) => F.fao?.[id] ?? null
// the next day of free agency, and what happened in it: every man who signed (the wire: F.off.wire [day, id, team,
// $, years]) and what became of the GM's offers (F.off.fres [id, team or null])
function nextDay(X) {
  const before = new Set((X.fa ?? []).map(p => p.i))
  const offers = Object.keys(X.fao ?? {}).map(Number)
  faNext(X)
  const d = X.off.day
  const left = new Set((X.fa ?? []).map(p => p.i))
  const signed = [...before].filter(i => !left.has(i)).map(i => { const p = manOf(X, i); return [d, i, teamOfMan(X, i), p?.$ ?? 0, p?.y ?? 0] }).filter(x => x[2])
  X.off.wire = [...(X.off.wire ?? []), ...signed]
  // (only the offers still out when the day was played: a man who signed on an earlier day isn't listed again)
  X.off.fres = offers.filter(i => before.has(i)).map(i => [i, left.has(i) ? null : teamOfMan(X, i)])
}
function FreeAgency({ F, act, go }) {
  const tap = useTap(F)
  const [why, setWhy] = useState(null)
  const [open, setOpen] = useState(null)
  const [spot, setSpot] = useState('all')
  const [fits, setFits] = useState(true)
  const [news, setNews] = useState(null)   // the last move: { k: 'sign' | 'offer' | 'pull', id, d }
  const [sure, setSure] = useState(false)   // (leaving for camp with offers out: a second tap, after the line that says what happens to them)
  const days = faDays()
  const day = faDayNow(F)
  const bids = bidsOn(F)
  const T = F.teams[F.team]
  const std = T.r.filter(p => !p.tw).length
  const sheets = (F.rfq ?? []).map(q => ({ q, p: (F.fa ?? []).find(x => x.i === q.i) })).filter(x => x.p)
  const all = (F.fa ?? []).slice().sort((a, b) => b.o - a.o)
  const fitOf = p => { const d = CAP_SIM.askOf(F, p); return { d, c: CAP_SIM.canSign(F, F.team, p, d) } }
  const atSpot = all.filter(p => spot === 'all' || p.p === spot)
  const nAll = atSpot.length
  // (the best 150 at the spot are checked against the cap: the rest of the street only fits at the minimum)
  const pool = atSpot.slice(0, 150).map(p => ({ p, ...fitOf(p) }))
  const shown = (fits ? pool.filter(x => x.c.ok || pendOf(F, x.p.i)) : pool).slice(0, 40)
  const nFit = pool.filter(x => x.c.ok).length
  const pend = Object.keys(F.fao ?? {}).length
  const sign = p => {
    const r = act(X => { const r = signFA(X, p.i); if (r?.ok && !r.pending) { const q = manOf(X, p.i); X.off.wire = [...(X.off.wire ?? []), [faDayNow(X), p.i, X.team, q?.$ ?? 0, q?.y ?? 0]] } return r })
    if (r?.ok) { setNews({ k: r.pending ? 'offer' : 'sign', id: p.i, d: r.deal }); setOpen(null); setWhy(null); sfx('claim'); haptic('success') } else { setWhy(r?.why ?? `He can’t sign with the ${nick(F.team)}`); sfx('deny') }
  }
  const offer = (p, d) => {
    const r = act(X => CAP_SIM.offerSheet(X, (X.fa ?? []).find(x => x.i === p.i) ?? p, d))
    if (r?.ok) { setNews({ k: 'offer', id: p.i, d }); setOpen(null); setWhy(null); sfx('claim'); haptic('light') } else { setWhy(r?.why ?? 'That offer can’t be made'); sfx('deny') }
  }
  const pull = p => { act(X => { if (CAP_SIM.pullOffer) CAP_SIM.pullOffer(X, p.i); else if (X.fao?.[p.i]) { const n = { ...X.fao }; delete n[p.i]; X.fao = n } }); setNews({ k: 'pull', id: p.i }); setOpen(null); sfx('tap') }
  const next = () => { act(X => nextDay(X)); setNews(null); setOpen(null); setWhy(null); setSure(false); sfx('flip'); toTop() }
  const nm = id => manOf(F, id)?.n ?? ''
  return (
    <section className="nb-fa">
      <CapBar F={F} />
      <Chyron team={F.team} tag={day >= days ? 'LATE' : `DAY ${day + 1} OF ${days}`} title="Free agency"
        sub={`${(F.fa ?? []).length} ON THE MARKET · ${std} UNDER CONTRACT${std > ROSTER_MAX ? ` · CUT TO ${ROSTER_MAX} AT CAMP` : ''}`} />
      <p className="nbo-note">{day >= days ? `The ${days} days of free agency are done. The men still out there sign on the spot, at their ask.` : bids ? `Make offers. Each man answers when day ${day + 1} is played and takes the best offer he has, from any team.` : `Day ${day + 1} of ${days}. A man signs at his ask.`}</p>
      {news && (
        <div className={`nbo-done${news.k === 'pull' ? ' is-quiet' : ''}`} style={fkVars(F.team)} role="status">
          <b>{news.k === 'sign' ? 'SIGNED' : news.k === 'offer' ? 'OFFER IN' : 'OFFER PULLED'}</b>
          <span>{news.k === 'sign' ? `${nm(news.id)} agrees to ${news.d ? `${news.d.y} ${news.d.y === 1 ? 'year' : 'years'}, ${money(news.d.$ * news.d.y)}` : 'a deal'} with the ${nick(F.team)}.` : news.k === 'offer' ? `${nm(news.id)}: ${news.d ? `${money(news.d.$)} a season for ${news.d.y} ${news.d.y === 1 ? 'year' : 'years'}. ` : ''}He answers when day ${day + 1} is played.` : `${nm(news.id)}: the offer is off the table.`}</span>
        </div>
      )}
      {(F.off?.fres ?? []).length > 0 && (
        <div className="nbo-dev-box">
          <b>{`The ${poss(nick(F.team))} offers on day ${day}`}</b>
          <ol className="nbo-dev-list">{F.off.fres.map(([i, s]) => { const p = manOf(F, i); return <li key={i} style={s ? fkVars(s) : undefined} {...tap(i)}>{s ? <KLogo s={s} size={20} /> : <i className="nbo-nologo" />}<span><b>{p?.n ?? '-'}</b><small>{s === F.team ? `SIGNED WITH THE ${nick(F.team).toUpperCase()}` : s ? `CHOSE THE ${TEAM[s].nick.toUpperCase()}` : 'STILL DECIDING · THE OFFER STANDS'}</small></span><em>{s && p?.y ? `${money(p.$)} × ${p.y}` : ''}</em></li> })}</ol>
        </div>
      )}
      {sheets.map(({ q, p }) => (
        <div key={p.i} className="nb-counter">
          <p>{`${p.n} has signed an offer sheet with the ${TEAM[q.s].name}: ${q.d.y} ${q.d.y === 1 ? 'year' : 'years'}, ${money(q.d.$)} a season. Match it and he stays on those terms; let it go and he joins them.`}</p>
          <span className="nb-fa-acts"><button type="button" className="is-go" onClick={() => { act(X => { answerSheet(X, p.i, true) }); sfx('claim') }}>Match</button><button type="button" onClick={() => { act(X => { answerSheet(X, p.i, false) }); sfx('tap') }}>Let him go</button></span>
        </div>
      ))}
      <Wire F={F} />
      <div className="nbo-filter">
        <div className="nb-by" role="group" aria-label="Position">
          {['all', ...SPOTS].map(k => <button key={k} type="button" aria-pressed={spot === k} className={spot === k ? 'is-on' : ''} onClick={() => { setSpot(k); sfx('tap') }}>{k === 'all' ? 'All' : k}</button>)}
        </div>
        <div className="nb-by nbo-fits" role="group" aria-label="Who">
          <button type="button" aria-pressed={fits} className={fits ? 'is-on' : ''} onClick={() => { setFits(true); sfx('tap') }}>{`Fits the cap (${nFit})`}</button>
          <button type="button" aria-pressed={!fits} className={!fits ? 'is-on' : ''} onClick={() => { setFits(false); sfx('tap') }}>{`Everyone (${nAll})`}</button>
        </div>
      </div>
      <div className="nbo-fa-list">
        {shown.map(({ p, d, c }) => <FaRow key={p.i} F={F} p={p} d={d} c={c} open={open === p.i} onOpen={() => { setOpen(o => (o === p.i ? null : p.i)); setWhy(null); sfx('tap') }} bids={bids} onSign={sign} onOffer={offer} onPull={pull} />)}
        {!shown.length && <p className="nbo-note">{fits ? `Nobody on the market fits under the ${poss(nick(F.team))} cap or exceptions now. Tap the filter to see everyone, or look at the minimum deals below.` : 'Nobody left at this spot.'}</p>}
      </div>
      {why && <p className="nb-why">{why}</p>}
      <MinDeals F={F} act={act} />
      {sure && pend > 0 && day < days && <p className="nb-why nb-fa-sure">{`${pend === 1 ? 'An offer is' : `${pend} offers are`} still out. Going to camp plays out the rest of free agency without you: each man answers on his own day, and the market's other offers can beat yours. Tap Go to camp to leave now.`}</p>}
      <ActionBar>
        {day < days && <Go onClick={next}>{`Play day ${day + 1} of ${days}`}</Go>}
        <Go ghost={day < days} onClick={() => { if (pend > 0 && day < days && !sure) { setSure(true); sfx('tap'); requestAnimationFrame(() => document.querySelector('.nb-fa-sure')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return } go() }}>{sure && pend > 0 && day < days ? 'Go to camp' : 'Training camp'}</Go>
      </ActionBar>
    </section>
  )
}
function FaRow({ F, p, d, c, open, onOpen, bids, onSign, onOffer, onPull }) {
  const was = p.was ?? p.fr ?? null
  const pend = pendOf(F, p.i)
  const rfa = !!(p.rfa && p.fr && p.fr !== F.team && !p.rn)
  return (
    <div className={`nbo-fa${open ? ' is-open' : ''}${pend ? ' is-pend' : ''}${c.ok ? '' : ' is-out'}`} style={was && TEAM[was] ? fkVars(was) : undefined}>
      <button type="button" className="nbo-fa-row" aria-expanded={open} onClick={onOpen}>
        <span className="nbo-ovr">{p.o}</span>
        <span className="nbo-fa-who">
          <b>{p.n}</b>
          <small><span>{`${p.p} · AGE ${p.ag} · ${was && TEAM[was] ? TEAM[was].short : 'NO TEAM'}`}</span>{rfa && <em className="nbo-rfa">RFA</em>}{pend && <em className="nbo-pend">OFFER IN</em>}</small>
        </span>
        <span className="nbo-fa-ask"><b>{money(d.$)}</b><small>{c.ok ? yrs(d.y) : 'NO FIT'}</small></span>
      </button>
      {open && <OfferPanel F={F} p={p} ask={d} c={c} bids={bids} pend={pend} rfa={rfa} onSign={onSign} onOffer={onOffer} onPull={onPull} />}
    </div>
  )
}
function OfferPanel({ F, p, ask, c, bids, pend, rfa, onSign, onOffer, onPull }) {
  const open = useOpen()
  const year = CAP_SIM.capYear ? CAP_SIM.capYear(F) : F.year + 1
  const mn = CAP_SIM.minOf(p.ys ?? 0, year), mx = CAP_SIM.maxOf(p.ys ?? 0, year)
  const [amt, setAmt] = useState(pend?.$ ?? ask.$)
  const [y, setY] = useState(pend?.y ?? ask.y)
  const deal = { $: Math.round(amt * 10) / 10, y, r: ask.r ?? 0 }
  const cc = bids ? CAP_SIM.canSign(F, F.team, p, deal) : c
  const under = deal.$ < ask.$ - 0.05
  const was = p.was ?? p.fr
  return (
    <div className="nbo-offer">
      <p>{`He is asking ${money(ask.$)} a season for ${ask.y} ${ask.y === 1 ? 'year' : 'years'}, ${money(ask.$ * ask.y)} in all.${was && TEAM[was] ? ` Last season with the ${TEAM[was].nick}${p.$l ? ` at ${money(p.$l)}` : ''}.` : ''}`}</p>
      {rfa && <p>{`Restricted: an offer to him is an offer sheet. The ${TEAM[p.fr].nick} get a day to match it and keep him on those terms.`}</p>}
      {bids && (
        <OfferSteppers amt={amt} setAmt={setAmt} y={y} setY={setY} mn={mn} mx={mx} />
      )}
      <p className={cc.ok ? 'nbo-fitok' : 'nbo-fitno'}>{cc.ok ? (F.noCap ? 'Fits: no salary cap.' : `Fits: ${VIA[cc.via] ?? 'yes'}.`) : `${String(cc.why ?? 'It doesn’t fit').replace(/\.$/, '')}.`}{bids && under && cc.ok ? ' Under his ask: he takes it only if nothing better comes.' : ''}</p>
      <span className="nb-fa-acts">
        {bids ? <button type="button" className="is-go" disabled={!cc.ok} onClick={() => onOffer(p, deal)}>{pend ? 'Change the offer' : 'Make the offer'}</button>
          : <button type="button" className="is-go" disabled={!c.ok} onClick={() => onSign(p)}>{`Sign him: ${money(ask.$)} × ${ask.y}`}</button>}
        {pend && <button type="button" onClick={() => onPull(p)}>Pull the offer</button>}
        {open && <button type="button" onClick={() => { open(p.i); sfx('tap') }}>Player page</button>}
      </span>
    </div>
  )
}
// around the league: who signed where, day by day (the GM's own first)
export function Wire({ F, all = false }) {
  const tap = useTap(F)
  const W = F.off?.wire ?? []
  const days = [...new Set(W.map(x => x[0]))].sort((a, b) => b - a)
  const [d, setD] = useState(null)
  const [more, setMore] = useState(false)
  if (!W.length) return null
  const on = d != null && days.includes(d) ? d : days[0]
  const list = W.filter(x => x[0] === on).map(x => ({ x, p: manOf(F, x[1]) })).filter(r => r.p && TEAM[r.x[2]]).sort((a, b) => (b.x[2] === F.team) - (a.x[2] === F.team) || b.p.o - a.p.o)
  const cut = all || more ? list : list.slice(0, 8)
  return (
    <section className="nbo-wire">
      <Chyron tone="ink" size="s" title="Around the league" sub={`${list.length} ${list.length === 1 ? 'SIGNING' : 'SIGNINGS'} ON ${on === 0 ? 'THE OPENING' : `DAY ${on}`}`} />
      {days.length > 1 && <div className="nb-by">{days.map(k => <button key={k} type="button" className={k === on ? 'is-on' : ''} onClick={() => { setD(k); setMore(false); sfx('tap') }}>{k === 0 ? 'Opening' : `Day ${k}`}</button>)}</div>}
      <ol className="nbo-dev-list">
        {cut.map(({ x, p }) => <li key={x[1]} className={x[2] === F.team ? 'is-me' : ''} style={fkVars(x[2])} {...tap(x[1])}><KLogo s={x[2]} size={20} /><span><b>{p.n}</b><small>{`${p.p} · OVR ${p.o}${p.was && p.was !== x[2] && TEAM[p.was] ? ` · FROM ${TEAM[p.was].short}` : ''}`}</small></span><em>{x[4] ? `${money(x[3])} × ${x[4]}` : ''}</em></li>)}
      </ol>
      {!all && list.length > 8 && <button type="button" className="fh-textbtn" onClick={() => setMore(v => !v)}>{more ? 'Show fewer' : `Show all ${list.length}`}</button>}
    </section>
  )
}
function FaDone({ F }) {
  // (the men the summer brought in who are still on the roster)
  const mine = (F.off?.wire ?? []).filter(x => x[2] === F.team && teamOfMan(F, x[1]) === F.team).map(x => manOf(F, x[1])).filter(Boolean)
  return (
    <section className="nb-fa">
      <Chyron team={F.team} title="Free agency" sub={`${mine.length} ${mine.length === 1 ? 'SIGNING' : 'SIGNINGS'} FOR THE ${nick(F.team).toUpperCase()}`} />
      {mine.length > 0 && <KeptList F={F} kept={mine} title="Signed" />}
      <Wire F={F} all />
      {!(F.off?.wire ?? []).length && <p className="nbo-note">No signings were logged this summer.</p>}
    </section>
  )
}

// ── 6. TRAINING CAMP ─────────────────────────────────────────────────────────
// the roster down to 15 standard and 3 two-way deals. Waive on a man selects him: what it costs (his dead money, or
// stretched) and the buttons show in the bar at the foot of the screen, and they arm a moment later.
export function Camp({ F, act, go, owner }) {
  const open = useOpen()
  const page = id => (open ? () => { open(id); sfx('tap') } : undefined)
  const t = F.teams[F.team]
  const chk = campCheck(F)
  const std = t.r.filter(p => !p.tw).sort((a, b) => b.o - a.o)
  const tw = t.r.filter(p => p.tw)
  const [sel, setSel] = useState(null)
  const armed = useArmed(sel, 600)
  const man = sel != null ? t.r.find(p => p.i === sel) : null
  const cost = man ? CAP_SIM.cutCost(F, man) : null
  const costS = man ? CAP_SIM.cutCost(F, man, { stretch: true }) : null
  const dead = cost?.total ?? 0
  const canStretch = !!(costS?.stretch && (costS.years ?? 0) > (cost?.years ?? 0) && dead > 0)
  const cut = stretch => {
    if (!man) return
    const p = man
    act(X => { CAP_SIM.cutMan(X, X.team, p.i, { stretch }); addNews(X, { k: 'cut', tag: 'WAIVED', s: X.team, text: `The ${nick(X.team)} have waived ${stretch ? 'and stretched ' : ''}${p.n}` }) })
    setSel(null); sfx('deny'); haptic('medium')
  }
  const over = std.length - ROSTER_MAX
  return (
    <section className="nb-camp">
      <Chyron team={F.team} title="Training camp" sub={`${std.length} STANDARD · ${tw.length} TWO-WAY · ${ROSTER_MAX} AND 3 ON OPENING NIGHT`} />
      <CapBar F={F} />
      {!chk.ok && <p className="nb-why">{over > 0 ? `${std.length} standard contracts: waive ${over} ${over === 1 ? 'man' : 'men'} to get to ${ROSTER_MAX}.` : chk.why}</p>}
      {chk.short && <p className="nbo-note">{`${chk.why}. The front office fills the last spot once the season is under way.`}</p>}
      {std.length < 14 && !chk.short && <MinDeals F={F} act={act} open />}
      <div className="nbo-camp-list">
        {std.map(p => {
          const c = CAP_SIM.cutCost(F, p)
          return (
            <div key={p.i} className={`nbo-camp${sel === p.i ? ' is-sel' : ''}`}>
              <LowerThird name={p.n} pos={p.p} num={p.num} ovr={p.o} photo={manPhoto(F, p)} team={F.team} size="s" mine={p.b != null ? owner : null} line={`AGE ${p.ag}${p.rk === F.year + 1 ? ' · ROOKIE' : ''}`} onClick={page(p.i)} />
              <div className="nbo-camp-cost">
                <span><span>{dealText(p)}</span><b className={c?.total > 0 ? 'is-dead' : ''}>{c?.total > 0 ? `${money(c.total)} DEAD IF WAIVED` : 'NO DEAD MONEY'}</b></span>
                <button type="button" className={sel === p.i ? 'is-on' : ''} aria-pressed={sel === p.i} onClick={() => { setSel(s => (s === p.i ? null : p.i)); sfx('tap') }}>{sel === p.i ? 'Selected' : 'Waive'}</button>
              </div>
            </div>
          )
        })}
      </div>
      {tw.length > 0 && <Chyron tone="ink" size="s" title="Two-way" sub={`${tw.length} OF 3`} />}
      {tw.map(p => <LowerThird key={p.i} name={p.n} pos={p.p} num={p.num} ovr={p.o} photo={manPhoto(F, p)} team={F.team} size="s" line={`AGE ${p.ag} · TWO-WAY`} onClick={page(p.i)} />)}
      {man ? (
        <ActionBar className="nbo-confirm">
          <p className="nbo-confirm-q">{`Waive ${man.n}?`}<small>{dead > 0 ? (cost.years > 1 ? `Dead money: ${money(cost.now ?? dead)} this season, ${money(dead)} over ${cost.years} seasons` : `Dead money: ${money(dead)} this season`) : 'No dead money: nothing left on his deal is guaranteed'}{canStretch ? `. Stretched: ${money(costS.now)} a season for ${costS.years} seasons` : ''}</small></p>
          <div className={`nbo-two${canStretch ? ' is-three' : ''}`}>
            <Go ghost onClick={() => { setSel(null); sfx('back') }}>Keep</Go>
            <Go disabled={!armed} onClick={() => cut(false)}>Waive</Go>
            {canStretch && <Go disabled={!armed} onClick={() => cut(true)}>Stretch</Go>}
          </div>
        </ActionBar>
      ) : (
        <ActionBar><Go disabled={!chk.ok} onClick={go} sub={!chk.ok && over > 0 ? `WAIVE ${over} MORE FIRST` : null}>{`Start the ${seasonText(F.year + 1)} season`}</Go></ActionBar>
      )}
    </section>
  )
}

// team options on next season: the GM picks each up or declines it (any he leaves, the front office decides)
function TeamOptions({ F, act }) {
  const open = useOpen()
  const due = teamOptions(F)
  if (!due.length) return null
  return (
    <>
      <Chyron tone="ink" size="s" title="Team options" sub={`${F.year + 1}-${String((F.year + 2) % 100).padStart(2, '0')} SEASON`} />
      {due.map(({ p }) => (
        <div key={p.i} className="nb-fa-row">
          <LowerThird name={p.n} pos={p.p} num={p.num} ovr={p.o} photo={manPhoto(F, p)} team={F.team} size="s" line={`AGE ${p.ag} · ${money(p.sc?.[0] ?? p.$)}${p.optd === 1 ? ' · PICKED UP' : p.optd === 0 ? ' · DECLINED' : ''}`} onClick={open ? () => { open(p.i); sfx('tap') } : undefined} />
          <span className="nb-fa-acts">
            <button type="button" className={p.optd === 1 ? 'is-go' : ''} onClick={() => { act(X => { setOption(X, p.i, true) }); sfx('tap') }}>Pick it up</button>
            <button type="button" className={p.optd === 0 ? 'is-go' : ''} onClick={() => { act(X => { setOption(X, p.i, false) }); sfx('tap') }}>Decline</button>
          </span>
        </div>
      ))}
    </>
  )
}

// the minimum deals: the end of the bench, open to any team (camp lists them while the roster is short of 14)
function MinDeals({ F, act, open = false }) {
  const tap = useTap(F)
  const [why, setWhy] = useState(null)
  const [done, setDone] = useState(null)
  const men = minPool(F)
  // (camp, short of 14 and nobody left on the street who can sign: a camp invite, so the roster can always get there)
  const invite = open && !men.length && campInviteOk(F).ok
  if (!men.length && !done && !invite) return null
  return (
    <section className="nbo-min">
      <Chyron tone="ink" size="s" title="Minimum deals" sub={open ? `${F.teams[F.team].r.filter(p => !p.tw).length} OF 14 SIGNED: FILL THE ROSTER` : 'VETERANS WHO TAKE THE MINIMUM · THEY SIGN ON THE SPOT'} />
      {done && <div className="nbo-done" style={fkVars(F.team)} role="status"><b>SIGNED</b><span>{`${done} signs a one-year minimum deal.`}</span></div>}
      {men.map(p => (
        <div key={p.i} className="nbo-minrow">
          <span className="nbo-ovr">{p.o}</span>
          <span className="nbo-fa-who" {...tap(p.i)}><b>{p.n}</b><small><span>{`${p.p} · AGE ${p.ag} · ${p.ys ?? 0} YRS IN THE LEAGUE${p.was && TEAM[p.was] ? ` · ${TEAM[p.was].short}` : ''}`}</span></small></span>
          <button type="button" onClick={() => { const r = act(X => signMin(X, p.i)); setWhy(r?.ok ? null : r?.why ?? null); if (r?.ok) setDone(p.n); sfx(r?.ok ? 'claim' : 'deny') }}>Sign</button>
        </div>
      ))}
      {invite && <p className="nbo-note">No free agent left can sign for the minimum. A camp invite is an undrafted man on a one-year, non-guaranteed minimum deal.</p>}
      {invite && (
        <div className="nbo-minrow">
          <span className="nbo-ovr">+</span>
          <span className="nbo-fa-who"><b>Camp invite</b><small><span>UNDRAFTED · NON-GUARANTEED</span></small></span>
          <button type="button" onClick={() => { const r = act(X => campInvite(X)); setWhy(r?.ok ? null : r?.why ?? null); if (r?.ok) setDone(r.man?.n ?? 'A camp invite'); sfx(r?.ok ? 'claim' : 'deny') }}>Sign</button>
        </div>
      )}
      {why && <p className="nb-why">{why}</p>}
    </section>
  )
}
