import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { IconClose, IconTrophy, IconStar, IconMedal, IconRing } from '../app/icons'
import { CFB_POS, cfbLogoDark } from './cfbShared'
import { CLASS_NAME, classAt } from './cfbClass'
import { sfx } from '../../lib/juice'

// THE COLLEGE CAREER, season by season: Career's table (AppCareer SeasonTable: .cr-seasons, the first column pinned
// and the rest scrolling across on a phone), a CAREER row under it, the totals over it and each year's honors.
// A season's line is the one his history keeps when it's over (seasonEntry below); an older save's history from
// before the honors were kept shows what it did keep (the Heisman, All-America, the title, the CFP)

// the season just played, as the history keeps it (CFBMode another(); the draft board reads totals off it too)
export function seasonEntry(r, { cls, pos }) {
  const c = r.cfb ?? {}, a = c.awards ?? {}
  const rec = c.record?.final ?? `${r.wins}-${r.losses}`
  const num = o => Object.fromEntries(Object.entries(o ?? {}).filter(([, x]) => typeof x === 'number'))
  const ap = c.apPath ?? []
  return {
    cls, pos, role: r.role === 'backup' ? 'backup' : 'starter', ovr: r.ovr ?? null,
    w: +String(rec).split('-')[0], l: +String(rec).split('-')[1], cfp: !!c.cfpSeed, title: !!r.champion, confChamp: !!c.confChamp,
    school: r.team?.short, schoolName: r.team?.school ?? r.team?.name, record: rec,
    heisman: a.heisman?.userWon ? 'won' : a.heisman?.userFinalist ? 'finalist' : null, allAmerica: a.allAmerica?.user ?? null,
    totals: num(c.totals?.full),
    ...(r.twoWay?.full ? { def: num(r.twoWay.full) } : {}),
    finalRank: ap.length ? ap[ap.length - 1].rank ?? null : null,
    honors: honorsOf(r),
  }
}

const AWARD_KEYS = ['maxwell', 'walterCamp', 'daveyOBrien', 'doakWalker', 'biletnikoff', 'mackey', 'bednarik', 'nagurski', 'outland', 'hendricks', 'thorpe', 'butkus']
const TEAM_WORD = { first: 'First-team', second: 'Second-team' }
function honorsOf(r) {
  const c = r.cfb ?? {}, a = c.awards ?? {}
  const conf = r.team?.confShort ?? c.conf?.short ?? a.allConference?.conf ?? null
  const out = []
  if (r.champion) out.push('National champions')
  if (a.heisman?.userWon) out.push('Heisman Trophy')
  else if (a.heisman?.userFinalist) out.push('Heisman finalist')
  for (const k of AWARD_KEYS) if (a[k]?.userWon && a[k]?.award) out.push(a[k].award)
  if (a.confPOY?.userWon && a.confPOY.award) out.push(a.confPOY.award)
  if (a.allAmerica?.user) out.push(`${TEAM_WORD[a.allAmerica.user] ?? ''} All-American`.trim())
  if (a.allConference?.user) out.push(`${TEAM_WORD[a.allConference.user] ?? ''} All-${a.allConference.conf ?? conf ?? 'Conference'}`.trim())
  if (c.confChamp) out.push(`${conf ?? 'Conference'} champions`)
  if (c.cfpSeed && !r.champion) {
    const rd = r.sbResult?.round
    out.push(rd === 'National Championship' ? 'CFP runner-up' : rd ? `CFP ${rd.toLowerCase()}` : 'CFP')
  }
  if (c.bowl?.bowl) out.push(`${c.bowl.bowl}, ${c.bowl.won ? 'won' : 'lost'}`)
  return out
}
// (a season saved before honors were kept: what it did keep)
const honorsFor = s => (Array.isArray(s.honors) ? s.honors : [
  s.title && 'National champions',
  s.heisman === 'won' ? 'Heisman Trophy' : s.heisman === 'finalist' ? 'Heisman finalist' : null,
  s.allAmerica && `${TEAM_WORD[s.allAmerica] ?? ''} All-American`.trim(),
  s.confChamp && 'Conference champions',
  !s.title && s.cfp && 'CFP',
].filter(Boolean))
const GOLD = /^(National champions|Heisman Trophy)$/

// The college career a save holds: the seasons behind him, plus the one on the page once it's over
export function careerOf(p) {
  if (!p?.result) return []
  const done = p.stage === 'final' || !!p.off
  const past = (Array.isArray(p.history) ? p.history : []).filter(Boolean)
  const cls0 = Number.isInteger(p.cls0) ? p.cls0 : 0
  const rows = past.map((s, i) => ({ ...s, cls: s.cls ?? classAt(cls0, i) }))
  if (done) rows.push(seasonEntry(p.result, { cls: classAt(cls0, past.length), pos: p.pos }))
  return rows.map((s, i) => ({ ...s, year: 2026 + i }))
}

// the position's columns: [key in the season* totals, label, kind] (kind: 'h' halves, 'r' a rate the career
// row works out from the counts, 'max' the longest)
const COLS = {
  qb: [['seasonCompletions', 'CMP'], ['seasonAttempts', 'ATT'], ['seasonCompPct', 'PCT', 'r'], ['seasonPassYds', 'YDS'], ['seasonTDs', 'TD'], ['seasonINTs', 'INT'], ['seasonEff', 'EFF', 'r'], ['seasonRushYds', 'RUSH'], ['seasonRushTDs', 'RUSH TD']],
  rb: [['seasonCarries', 'CAR'], ['seasonRushYds', 'YDS'], ['seasonYPC', 'AVG', 'r'], ['seasonRushTDs', 'TD'], ['seasonRecs', 'REC'], ['seasonRecYds', 'REC YDS'], ['seasonRecTDs', 'REC TD'], ['seasonFumbles', 'FUM']],
  wr: [['seasonTargets', 'TGT'], ['seasonRecs', 'REC'], ['seasonRecYds', 'YDS'], ['seasonYPR', 'AVG', 'r'], ['seasonRecTDs', 'TD'], ['seasonLong', 'LNG', 'max']],
  dl: [['seasonTackles', 'TKL'], ['seasonTFL', 'TFL', 'h'], ['seasonSacks', 'SACK', 'h'], ['seasonQBHits', 'HURR'], ['seasonPD', 'PD'], ['seasonFF', 'FF'], ['seasonFR', 'FR']],
  lb: [['seasonTackles', 'TKL'], ['seasonSolo', 'SOLO'], ['seasonTFL', 'TFL', 'h'], ['seasonSacks', 'SACK', 'h'], ['seasonINTs', 'INT'], ['seasonPD', 'PD'], ['seasonFF', 'FF']],
  db: [['seasonTackles', 'TKL'], ['seasonINTs', 'INT'], ['seasonPD', 'PD'], ['seasonTFL', 'TFL', 'h'], ['seasonSacks', 'SACK', 'h'], ['seasonFF', 'FF'], ['seasonDefTDs', 'TD']],
  ol: [['seasonSnaps', 'SNAPS'], ['seasonGrade', 'GRADE', 'r'], ['seasonSacksAllowed', 'SACKS'], ['seasonPressures', 'PRESS'], ['seasonPancakes', 'PNK'], ['seasonPenalties', 'FLAGS']],
}
COLS.te = COLS.wr
// a two-way receiver's corner, after the receiver's numbers
const DEF_COLS = [['seasonTackles', 'TKL'], ['seasonINTs', 'INT'], ['seasonPD', 'PD']]
// the headline numbers over the table
const HEAD = { qb: ['seasonPassYds', 'seasonTDs', 'seasonINTs'], rb: ['seasonRushYds', 'seasonRushTDs', 'seasonYPC'], wr: ['seasonRecs', 'seasonRecYds', 'seasonRecTDs'], te: ['seasonRecs', 'seasonRecYds', 'seasonRecTDs'], dl: ['seasonSacks', 'seasonTFL', 'seasonTackles'], lb: ['seasonTackles', 'seasonTFL', 'seasonSacks'], db: ['seasonINTs', 'seasonPD', 'seasonTackles'], ol: ['seasonGrade', 'seasonSacksAllowed', 'seasonPancakes'] }
const HEAD_WORD = { seasonPassYds: 'PASS YDS', seasonTDs: 'PASS TD', seasonINTs: 'INT', seasonRushYds: 'RUSH YDS', seasonRushTDs: 'RUSH TD', seasonYPC: 'YDS/CARRY', seasonRecs: 'REC', seasonRecYds: 'REC YDS', seasonRecTDs: 'REC TD', seasonSacks: 'SACKS', seasonTFL: 'TFL', seasonTackles: 'TACKLES', seasonPD: 'PASSES DEF', seasonGrade: 'GRADE', seasonSacksAllowed: 'SACKS ALLOWED', seasonPancakes: 'PANCAKES' }

const n0 = v => (v == null || !Number.isFinite(v) ? '—' : Math.round(v).toLocaleString('en-US'))
const n1 = v => (v == null || !Number.isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1))
const half = v => (v == null || !Number.isFinite(v) ? '—' : Number.isInteger(v) ? String(v) : (Math.round(v * 2) / 2).toFixed(1))
const fmtCol = (k, kind, v) => (kind === 'h' ? half(v) : kind === 'r' && k !== 'seasonGrade' ? n1(v) : n0(v))

// the career line: the counts added up, the rates worked out from them (the NCAA's passer efficiency off the
// career counts, yards a carry and a catch off the career yards), the grade weighted by snaps, the longest the longest
function careerLine(rows) {
  const has = rows.filter(s => s.totals && Object.keys(s.totals).length)
  if (!has.length) return null
  const sum = k => has.reduce((a, s) => a + (s.totals[k] ?? 0), 0)
  const t = {}
  for (const s of has) for (const k of Object.keys(s.totals)) t[k] = sum(k)
  const cmp = t.seasonCompletions ?? 0, att = t.seasonAttempts ?? 0
  t.seasonCompPct = att ? (cmp / att) * 100 : null
  t.seasonEff = att ? (8.4 * (t.seasonPassYds ?? 0) + 330 * (t.seasonTDs ?? 0) + 100 * cmp - 200 * (t.seasonINTs ?? 0)) / att : null
  t.seasonYPC = t.seasonCarries ? (t.seasonRushYds ?? 0) / t.seasonCarries : null
  t.seasonYPR = t.seasonRecs ? (t.seasonRecYds ?? 0) / t.seasonRecs : null
  t.seasonLong = Math.max(0, ...has.map(s => s.totals.seasonLong ?? 0))
  const snaps = t.seasonSnaps ?? 0
  t.seasonGrade = snaps ? has.reduce((a, s) => a + (s.totals.seasonGrade ?? 0) * (s.totals.seasonSnaps ?? 0), 0) / snaps : null
  return t
}
function defLine(rows) {
  const has = rows.filter(s => s.def)
  if (!has.length) return null
  return Object.fromEntries(DEF_COLS.map(([k]) => [k, has.reduce((a, s) => a + (s.def[k] ?? 0), 0)]))
}

export default function CFBCareerStats({ name, pos, twoWay = false, seasons, onClose }) {
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const cols = COLS[pos] ?? COLS.wr
  const dcols = twoWay || seasons.some(s => s.def) ? DEF_COLS : []
  const t = careerLine(seasons), dt = defLine(seasons)
  const w = seasons.reduce((a, s) => a + (s.w || 0), 0), l = seasons.reduce((a, s) => a + (s.l || 0), 0)
  const gp = seasons.reduce((a, s) => a + (s.totals?.gp ?? 0), 0)
  const label = twoWay ? 'WR/CB' : CFB_POS[pos]?.label ?? String(pos).toUpperCase()
  const last = seasons[seasons.length - 1]
  const honored = seasons.filter(s => honorsFor(s).length)
  const kv = [
    ...(HEAD[pos] ?? []).map(k => [HEAD_WORD[k] ?? k, t ? fmtCol(k, (cols.find(c => c[0] === k) ?? [])[2], t[k]) : '—']),
    ['GAMES', gp || '—'],
    ['RECORD', `${w}-${l}`],
    ['TITLES', seasons.filter(s => s.title).length],
  ]
  const close = () => { sfx('tap'); onClose() }
  return createPortal(
    <div className="ag-screen ag-screen--read cfb-screen cr cr-past cfb-career" role="dialog" aria-modal="true" aria-label={`${name}'s college career`}>
      <div className="ag-screen-head">
        <div>
          <span className="ag-eyebrow">COLLEGE CAREER, {label}{last ? `, ${CLASS_NAME[last.cls] ?? last.cls}` : ''}</span>
          <h1 className="ag-h1">{name}</h1>
        </div>
        <button className="ag-round-btn" onClick={close} aria-label="Back"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        {seasons.length === 0 ? <p className="cfb-wait">No finished seasons yet.</p> : <>
          <div className="ag-card">
            <div className="ag-card-head"><span className="ag-eyebrow">CAREER, {seasons.length} {seasons.length === 1 ? 'SEASON' : 'SEASONS'}</span></div>
            <div className="cr-wrap-stats cr-past-kv">{kv.map(([k, v]) => <span key={k}><b>{v}</b><small>{k}</small></span>)}</div>
          </div>
          <div className="ag-card cr-seasons">
            <div className="ag-card-head"><span className="ag-eyebrow">SEASON BY SEASON</span></div>
            <div className="cr-seasons-scroll" tabIndex={0} role="region" aria-label="Season by season stats">
              <table>
                <thead><tr>
                  <th scope="col">YEAR</th><th scope="col">SCHOOL</th><th scope="col">OVR</th><th scope="col">W-L</th><th scope="col">GP</th>
                  {cols.map(([k, l]) => <th key={k} scope="col">{l}</th>)}
                  {dcols.map(([k, l], i) => <th key={`d${k}`} scope="col" className={i ? undefined : 'cr-seasons-def'}>{l}</th>)}
                  <th scope="col" aria-label="Honors" />
                </tr></thead>
                <tbody>
                  {seasons.map(s => {
                    const h = honorsFor(s), tt = s.totals && Object.keys(s.totals).length ? s.totals : null
                    return (
                      <tr key={s.year} className={`cfb-career-row${s.title ? ' is-ring' : ''}`}>
                        <th scope="row">{s.cls}<small>{s.year}</small></th>
                        <td className="cr-seasons-team">{s.school && <img src={cfbLogoDark(s.school)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }} />}{s.school ?? '—'}{s.role === 'backup' && <small> BACKUP</small>}</td>
                        <td>{s.ovr ?? '—'}</td>
                        <td>{s.record ?? `${s.w}-${s.l}`}</td>
                        <td>{tt?.gp ?? '—'}</td>
                        {cols.map(([k, , kind]) => <td key={k}>{tt ? fmtCol(k, kind, tt[k]) : '—'}</td>)}
                        {dcols.map(([k], i) => <td key={`d${k}`} className={i ? undefined : 'cr-seasons-def'}>{s.def ? n0(s.def[k]) : '—'}</td>)}
                        <td className="cr-seasons-ico">{s.title && <IconRing size={13} />}{(s.heisman === 'won' || h.some(x => /Trophy|Award$/.test(x) && x !== 'Heisman Trophy')) && <IconTrophy size={13} />}{s.allAmerica ? <IconMedal size={13} /> : h.some(x => /All-/.test(x)) ? <IconStar size={13} /> : null}</td>
                      </tr>
                    )
                  })}
                </tbody>
                {seasons.length > 1 && (
                  <tfoot><tr>
                    <th scope="row">CAREER</th><td /><td /><td>{w}-{l}</td><td>{gp || '—'}</td>
                    {cols.map(([k, , kind]) => <td key={k}>{t ? fmtCol(k, kind, t[k]) : '—'}</td>)}
                    {dcols.map(([k], i) => <td key={`d${k}`} className={i ? undefined : 'cr-seasons-def'}>{dt ? n0(dt[k]) : '—'}</td>)}
                    <td />
                  </tr></tfoot>
                )}
              </table>
            </div>
          </div>
          {honored.length > 0 && (
            <div className="ag-card">
              <div className="ag-card-head"><span className="ag-eyebrow">AWARDS AND HONORS</span></div>
              <ul className="cr-past-honors cfb-career-honors">
                {honored.map(s => (
                  <li key={s.year}>
                    <b>{s.cls} {s.year}</b>
                    <span className="cfb-past-tags">{honorsFor(s).map(x => <i key={x} className={GOLD.test(x) ? 'is-gold' : undefined}>{x.toUpperCase()}</i>)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>}
      </div>
    </div>,
    document.body,
  )
}
