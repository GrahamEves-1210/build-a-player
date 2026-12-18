import { useEffect, useMemo, useState } from 'react'
import HSLogo from './HSLogo'
import { schoolTitle, newSchool } from '../../lib/hsSchool'
import { CALENDAR, ALLSTAR_CUT, hsInit, bookSeason, bookSummer, bookSigning, bookAllStar, sign, nextStage, stageDone, toCollege } from '../../lib/hs/recruit'
import { SimFrame, SimHeader, SimGrid, ActionBar, PrimaryButton, SeasonLog, StatSheet, sheetRows, GameDetail, EndCard, Ceremony, SectionHead, Ico, MilestoneList } from '../sim/SimKit'
import { MILESTONES } from '../../lib/seasonFacts'
import { useSeasonReveal, reducedMotion } from '../simFlow'
import { footballDetail, hoopsQuarters } from '../../lib/gameDetail'
import { OfferBoard as FBBoard, Stars } from '../cfb/CFBOffers'
import { OfferBoard as BKBoard } from '../cbb/CBBOffers'
import { cfbLogo, cfbLogoDark } from '../cfb/cfbShared'
import { cbbLogo, cbbLogoDark, registerLogos, cbbTimeline } from '../cbb/cbbShared'
import FootballLive from '../sim/FootballLive'
import { HoopsLive } from '../sim/College'
import { sfx, haptic } from '../../lib/juice'
import '../cfb/cfb.css'
import '../sim/college.css'
import './hs.css'

// ── Career: HIGH SCHOOL (owner 12-18) ───────────────────────────────────────────────────────────────────────────────
// Career's third start, before college: two high school seasons at his made-up school (lib/hsSchool.js; the school
// he named on the new-career form), the recruiting calendar of his sport (lib/hs/recruit.js), Signing Day, then the
// college phase as a freshman already signed (CareerCollege / CareerCollegeHoops start that school's season at once).
// One screen for both sports: the sport's adapter (lib/hs/football.js, lib/hs/hoops.js) plays the seasons and deals the
// offers; this draws them. The stages are the calendar's (c.hs.stage), each played by its one key and kept on the save,
// so leaving and coming back opens the same screen:
//   the junior season (before it: his card and the offers off his sophomore film), the summer (football's camps, the
//   basketball circuit), the senior season, Signing Day (the sport's offer board: football's in December after the
//   season, basketball's in November before it), basketball's national all-star game for a top-30 senior, then college.
// A season is the adapter's, played again from its seed whenever it's shown (the save keeps a line of it); it comes in
// game by game the first time (the record and the offers with it), then all at once. A state title gets the sim kit's
// ceremony, once. The player is his name, never "You". No in-game moments in high school.
// Loaded only for a career in high school (AppCareer.jsx: lazy), with College Football's or College Basketball's data.

// (his class: the college phase's freshman season is 2026, CareerCollege's seasons 2026 + k)
const CLASS_OF = 2026
const STAGE_WORD = { jr: 'Junior', summer: 'Summer', sr: 'Senior', signing: 'Signing Day', allstar: 'All-Star' }
const CLASS_WORD = { JR: 'Junior', SR: 'Senior' }
const SPORT_UI = {
  nfl: { word: 'Football', Board: FBBoard, logo: s => cfbLogoDark(s), logo2: s => cfbLogo(s), signWhen: 'Early signing period, December', season: 'Season', trophy: '/trophy.webp' },
  bucket: { word: 'Basketball', Board: BKBoard, logo: s => cbbLogoDark(s), logo2: s => cbbLogo(s), signWhen: 'Early signing period, November', season: 'Season', trophy: '/trophybasketball.webp' },
}
const n0 = v => (v == null ? '–' : Number(v).toLocaleString('en-US'))
// the best schools first: a program's level, then where it ranks this year
const prestige = (t, o) => (o?.tier ?? 0) * 1000 - (t?.fpiRank ?? t?.bpiRank ?? 400) - (t?.ap ? 60 - t.ap : 0) * -0.5
const sortOffers = (list, teamsBy) => [...list].sort((a, b) => prestige(teamsBy[b.short], b) - prestige(teamsBy[a.short], a))
// the adapter's stat sheet, whichever way it gives it (recruit.js NOTES)
const colsOf = (A, c, s) => { const x = typeof A.statCols === 'function' ? A.statCols(c, s) : A.statCols ?? []; return x.map(col => ('val' in col ? col : { ...col, val: s?.totals?.[col.key] ?? 0 })) }
const topOf = (A, c, s) => (typeof A.statTop === 'function' ? A.statTop(c, s) : A.statTop) ?? null

export default function CareerHighSchool({ c, setCareer, onExit }) {
  const sport = c.sport === 'bucket' ? 'bucket' : 'nfl'
  const U = SPORT_UI[sport]
  const [A, setA] = useState(null)
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    const mod = sport === 'bucket' ? import('../../lib/hs/hoops') : import('../../lib/hs/football')
    mod.then(m => { const a = m.hsHoops ?? m.hsFootball ?? m.default; return a.loadColleges().then(d => { if (sport === 'bucket') registerLogos(d.teams, d.others); if (live) { setA(a); setData(d) } }) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [sport])
  const hs = c.hs ?? {}
  // the first open: his school (one made for him when the form had none), his grade and the offers off his sophomore film
  useEffect(() => {
    if (!A || !data || hs.base) return
    const school = hs.school ?? newSchool(c.seed)
    const c1 = { ...c, hs: { ...hs, school, stage: hs.stage ?? 'jr' } }
    setCareer({ ...c1, hs: hsInit(c1, A, data) })
  }, [A, data]) // eslint-disable-line react-hooks/exhaustive-deps
  const teamsBy = useMemo(() => Object.fromEntries([...(data?.teams ?? []), ...(data?.others ?? [])].map(t => [t.short, t])), [data])
  const confOf = useMemo(() => Object.fromEntries((data?.conferences ?? []).map(x => [x.id, x])), [data])

  if (failed) return <div className="ag-screen"><p className="hs-wait">High school didn’t load. Check the connection and open the career again.</p></div>
  if (!A || !data || !hs.base) return <div className="ag-screen ag-screen--wait" />

  const school = hs.school
  const put = h => setCareer({ ...c, hs: { ...hs, ...h } })
  const stage = hs.stage ?? 'jr'
  const done = stageDone(c, stage)
  const k = stage === 'sr' ? 1 : 0
  const P = { c, A, data, hs, school, sport, U, teamsBy, confOf, put, setCareer, onExit }
  if ((stage === 'jr' || stage === 'sr') && done) return <SeasonView key={`s${k}`} {...P} k={k} />
  if (stage === 'summer') return <SummerView {...P} />
  if (stage === 'signing') return hs.committed ? <SignedView {...P} /> : <SigningView {...P} />
  if (stage === 'allstar') return <AllStarView {...P} />
  return <PreView {...P} />
}

// ── the frame: the brand line, the school's bar (its badge, its name, his class, the record), the calendar ──
function Frame({ c, hs, school, sport, U, teamsBy, onExit, k = null, rec = null, champ = false, children }) {
  const cal = CALENDAR[sport].filter(s => s !== 'allstar' || hs.allstar?.invited || (hs.seasons?.some(x => x.k === 1) && (hs.st?.rank?.overall ?? 999) <= ALLSTAR_CUT))
  const at = Math.max(0, cal.indexOf(hs.stage ?? 'jr'))
  // (his class: a junior through his junior season, a senior from the summer before his senior year)
  const cls = k != null ? (k ? 'SR' : 'JR') : (hs.stage ?? 'jr') === 'jr' ? 'JR' : 'SR'
  const signed = hs.committed ? teamsBy?.[hs.committed]?.school ?? hs.committed : null
  return (
    <SimFrame sport={sport} team={{ color: school.colors?.[0] ?? '#0b2a5b', color2: school.colors?.[1] ?? '#e8b21a' }} stage={hs.stage} className={`hs-page col-page--dock${champ ? ' is-champ' : ''}`}>
      <div className="hs-brand">
        <span className="bap-eyebrow">High School {U.word}</span>
        <button type="button" className="bap-iconbtn" onClick={onExit} aria-label="Home">{Ico.close}</button>
      </div>
      <SimHeader team={{ name: schoolTitle(school), color: school.colors?.[0], color2: school.colors?.[1] }} logo={<HSLogo school={school} size={60} />}
        eyebrow={school.name} name={school.mascot} tag={CLASS_WORD[cls]?.toUpperCase()} stages={cal.map(s => (s === 'signing' && cal.length > 4 ? 'Signing' : STAGE_WORD[s]))} at={at}
        end={rec ? <span className="hs-rec" aria-label={`Record ${rec}`}>{rec}</span> : null}
        below={signed ? <p className="col-role hs-role">Signed with {signed}</p> : null} />   {/* (his name and spot are on his card below) */}
      {children}
    </SimFrame>
  )
}

// ── his recruiting card: the stars, the national and position rankings, the offers (and what the stretch moved) ──
function RecruitCard({ c, hs, from = null, offers = null }) {
  const st = hs.st, f = from ?? st
  const move = (a, b) => { const d = (a ?? 0) - (b ?? 0); return d > 0 ? <em className="is-up">▲{n0(d)}</em> : d < 0 ? <em className="is-down">▼{n0(-d)}</em> : null }
  const starUp = st.stars - f.stars
  return (
    <section className="bap-panel hs-card" aria-label={`${c.name}'s recruiting`}>
      <div className="hs-card-top">
        <span className="hs-card-who"><b>{c.name}</b><small>{hs.base?.posLabel} · CLASS OF {CLASS_OF}</small></span>
        <span className="hs-card-stars"><Stars n={st.stars} />{starUp ? <i className={starUp > 0 ? 'is-up' : 'is-down'}>{starUp > 0 ? 'UP A STAR' : 'DOWN A STAR'}</i> : null}</span>
      </div>
      <div className="hs-card-nums">
        <span><b>No. {n0(st.rank.overall)}</b><small>NATIONAL {move(f.rank.overall, st.rank.overall)}</small></span>
        <span><b>No. {n0(st.rank.posRank)}</b><small>{hs.base?.posLabel} {move(f.rank.posRank, st.rank.posRank)}</small></span>
        <span><b>{offers ?? hs.offers.length}</b><small>OFFERS</small></span>
      </div>
    </section>
  )
}

// the offers a stretch brought, the best first: a row a school (its badge, its name, its conference, when it came);
// past `show`, the rest as a count
function OfferList({ title = 'New offers', list, teamsBy, confOf, U, show: show0 = 6, when = null, empty = null }) {
  const rows = sortOffers(list.filter(o => teamsBy[o.short]), teamsBy)
  // (owner 12-18: the count opens the rest of the list)
  const [all, setAll] = useState(false)
  const show = all ? rows.length : show0
  if (!rows.length) return empty ? <section className="sk-sec"><SectionHead small>{title}</SectionHead><p className="hs-empty">{empty}</p></section> : null
  return (
    <section className="sk-sec">
      <SectionHead small count={rows.length}>{title}</SectionHead>
      <div className="bap-list hs-offers">
        {rows.slice(0, show).map(o => {
          const t = teamsBy[o.short]
          return (
            <div key={o.short} className="bap-row hs-offer">
              <img src={U.logo(o.short)} alt="" loading="lazy" onError={e => { if (!e.currentTarget.dataset.f) { e.currentTarget.dataset.f = 1; e.currentTarget.src = U.logo2(o.short) } else e.currentTarget.style.visibility = 'hidden' }} />
              <span className="hs-offer-name"><b>{t.school}</b><small>{confOf[t.conf]?.short ?? ''}</small></span>
              {when && <span className="hs-offer-when">{when(o)}</span>}
            </div>
          )
        })}
        {rows.length > show && <button type="button" className="bap-row hs-offer is-more" onClick={() => { setAll(true); sfx('tap') }}><span className="hs-offer-name"><b>SHOW {rows.length - show} MORE</b></span></button>}
      </div>
    </section>
  )
}

// ── the key that moves the calendar on ──
function nextLabel(c, teamsBy) {
  const n = nextStage(c)
  if (!n) return `ON TO ${String(teamsBy[c.hs.committed]?.school ?? 'COLLEGE').toUpperCase()}`
  return { summer: 'SUMMER', sr: 'SENIOR SEASON', signing: 'SIGNING DAY', allstar: 'ALL-STAR GAME' }[n]
}
function advance({ c, A, data, setCareer }) {
  const n = nextStage(c)
  sfx('tap'); window.scrollTo?.({ top: 0, behavior: 'instant' })
  if (!n) { setCareer(toCollege(c)); sfx('whistle'); haptic('success'); return }
  if (n === 'summer') setCareer({ ...c, age: Math.max(17, c.age ?? 17), hs: bookSummer(c, A, data) })
  else if (n === 'sr') { setCareer({ ...c, hs: bookSeason(c, A, data, 1) }); sfx('whistle') }
  else if (n === 'signing') setCareer({ ...c, hs: bookSigning(c, A, data) })
  else if (n === 'allstar') setCareer({ ...c, hs: bookAllStar(c) })
}

// ── before the junior season: his card, the offers already in, the season to play ──
function PreView(P) {
  const { c, A, data, hs, teamsBy, confOf, U, setCareer } = P
  const soph = hs.offers.filter(o => o.at === 'soph')
  const go = () => { setCareer({ ...c, hs: bookSeason(c, A, data, 0) }); sfx('whistle'); haptic('medium'); window.scrollTo?.({ top: 0, behavior: 'instant' }) }
  return (
    <Frame {...P} k={0}>
      <SimGrid rail={<>
        <div className="sk-desk"><RecruitCard c={c} hs={hs} /></div>
        <ActionBar><PrimaryButton onClick={go} data-whistle>PLAY JUNIOR SEASON</PrimaryButton></ActionBar>
      </>}>
        <div className="sk-phone"><RecruitCard c={c} hs={hs} /></div>
        {/* (12-18: no 'year ahead' list, the step bar above already reads Junior, Summer, Senior, Signing Day) */}
        <OfferList title="Offers so far" list={soph} teamsBy={teamsBy} confOf={confOf} U={U} empty="None yet. Coaches will be watching his junior film." />
      </SimGrid>
    </Frame>
  )
}

// ── a season: the games coming in, then where it ended, his numbers, his honors, the offers that followed ──
// The season's milestones as the games come in (owner 12-18: college has them, high school didn't): his stat marks
// from the pro and college lists (the same keys), and a high school season's own team marks
const HS_TEAM = {
  nfl: [
    { id: 'streak-4', label: '4 straight wins', test: x => x.streak >= 4 },
    { id: 'streak-7', label: 'Seven straight', test: x => x.streak >= 7, big: true },
    { id: 'start-5-0', label: '5-0 start', test: x => x.games.length === 5 && x.wins === 5, big: true },
    { id: 'perfect-10', label: 'A perfect regular season', test: x => x.games.length === 10 && x.losses === 0, big: true },
  ],
  bucket: [
    { id: 'streak-6', label: 'Six straight wins', test: x => x.streak >= 6 },
    { id: 'streak-12', label: 'Twelve straight', test: x => x.streak >= 12, big: true },
    { id: 'wins-20', label: '20 wins', test: x => x.wins >= 20 },
    { id: 'g-30', label: '30-point game', test: x => x.last?.pts >= 30 }, { id: 'g-40', label: '40-point game', test: x => x.last?.pts >= 40, big: true },
    { id: 'g-20-10', label: '20 and 10', test: x => x.last?.pts >= 20 && x.last?.reb >= 10 },
    { id: 'trip-dbl', label: 'Triple-double', test: x => x.last && x.last.pts >= 10 && x.last.reb >= 10 && x.last.ast >= 10, big: true },
    { id: 'pts-500', label: '500 points', test: x => x.games.reduce((t, g) => t + (g.pts ?? 0), 0) >= 500 },
    { id: 'pts-750', label: '750 points', test: x => x.games.reduce((t, g) => t + (g.pts ?? 0), 0) >= 750, big: true },
  ],
}
// The state semifinal and final played live (owner 12-18: "like college does the big games"): football on its score
// bug, basketball in four 8-minute quarters, the schools' own logos on the bug
const BIG = /^State (Semifinal|Final)$/
const lumOf = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h ?? ''); if (!m) return 0.5; const x = parseInt(m[1], 16); return (0.2126 * (x >> 16) + 0.7152 * ((x >> 8) & 255) + 0.0722 * (x & 255)) / 255 }
// (the bug's tile behind the logo: the school colour taken down to a dark shade, so a logo in that same colour shows)
const bugColor = sc => {
  const [a, b] = sc?.colors ?? ['#4f8fe8', '#ffffff']
  const c = lumOf(a) < 0.22 ? (b && lumOf(b) < 0.95 ? b : '#4f8fe8') : a
  const x = parseInt(c.replace('#', ''), 16) || 0
  return '#' + [x >> 16, (x >> 8) & 255, x & 255].map(v => Math.round(v * 0.38 + 8).toString(16).padStart(2, '0')).join('')
}
function HSLive({ g, school, sport, seed, next, onDone, speed, paused, onSpeed, onPause }) {
  const opp = g.opp ?? {}
  const me = { short: school.abbr, mark: <HSLogo school={school} size={34} />, color: bugColor(school) }
  const op = { name: opp.name ?? '', short: opp.abbr ?? '', mark: <HSLogo school={opp} size={34} />, color: bugColor(opp) }
  const neutral = g.site === 'neutral'
  const fin = g.round === 'State Final'
  const [tl] = useState(() => (sport === 'bucket' ? cbbTimeline(g.us, g.them, g.ot ?? 0, `${seed}|${g.round}`, { reg: 1920, otl: 240 }) : null))
  if (sport === 'bucket') {
    return <HoopsLive g={{ ...g, mySc: g.us, oppSc: g.them, neutral, home: !!g.home }} tl={tl} quarters label={g.round} info={neutral ? 'Neutral site' : g.home ? 'Home' : 'Away'}
      me={me} op={op} title={fin} onDone={onDone} nextLabel={next?.round ?? null} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause} />
  }
  return <FootballLive round={g.round} opponent={op.name} home={!!g.home && !neutral} neutral={neutral} weather={null} mySc={g.us} oppSc={g.them} won={!!g.won} overtime={!!g.ot}
    team={me} opp={op} isFinal={fin} onDone={onDone} nextLabel={next?.round ?? null} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause}
    words={{ champ: 'State champions', win: 'Advancing', loss: 'Eliminated' }} />
}
function hsMilestones(sport, pos, games, n) {
  const defs = [...HS_TEAM[sport], ...(sport === 'nfl' ? MILESTONES.nfl[pos] ?? [] : [])]
  const out = [], hit = new Set()
  let wins = 0, losses = 0, streak = 0
  const lines = []
  for (let i = 0; i < n; i++) {
    const g = games[i]
    if (g.won) { wins++; streak++ } else { losses++; streak = 0 }
    lines.push(g.stats ?? {})
    const x = { games: lines, wins, losses, streak, last: g.stats ?? {} }
    for (const m of defs) if (!hit.has(m.id) && m.test(x)) { hit.add(m.id); out.push({ id: m.id, label: m.label, big: !!m.big, at: i }) }
  }
  return out
}
function SeasonView(P) {
  const { c, A, hs, school, k, teamsBy, confOf, U, put, sport } = P
  const s = useMemo(() => A.playSeason(c, k), [c.seed, school?.name, k]) // eslint-disable-line react-hooks/exhaustive-deps
  const seen = !!hs.seen?.[k]
  const pace = sport === 'bucket' ? 140 : 380
  // (the state semifinal on: played live, a game at a time, the reveal stopping in front of them)
  const big = s.games.findIndex(g => BIG.test(g.round ?? ''))
  const liveOn = !seen && big >= 0 && !reducedMotion()
  const R = useSeasonReveal(liveOn ? big : s.games.length, { pace: reducedMotion() ? 1 : pace, instant: seen })
  const [skip, setSkip] = useState(false)
  const [played, setPlayed] = useState(0)
  const [speed, setSpeed] = useState(1), [paused, setPaused] = useState(false)
  const n = skip || seen ? s.games.length : liveOn ? (R.n < big ? R.n : Math.min(s.games.length, big + played)) : R.n
  const liveG = liveOn && !skip && R.n >= big && big + played < s.games.length ? s.games[big + played] : null
  const over = n >= s.games.length
  useEffect(() => { if (over && !seen) put({ seen: { ...(hs.seen ?? {}), [k]: true } }) }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const [cer, setCer] = useState(false)
  useEffect(() => { if (over && s.champion && !hs.cel?.[k]) { setCer(true) } }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const shown = s.games.slice(0, n)
  const w = shown.filter(g => g.won).length, l = shown.length - w
  const at = k ? 'sr' : 'jr'
  const log = hs.log.find(x => x.at === at)
  const mine = hs.offers.filter(o => o.at === at)
  const landed = mine.filter(o => (o.g == null ? over : o.g < n))
  const name = c.name
  const rows = s.games.map((g, i) => {
    const opp = g.opp ?? {}
    return {
      key: `g${i}`, when: g.round ? roundShort(g.round) : `${sport === 'bucket' ? 'G' : 'WK'} ${g.n}`,
      mark: <HSLogo school={opp} size={24} />, opp: opp.name ?? '', vs: g.site === 'neutral' ? 'vs' : g.home ? 'vs' : '@', tag: g.round ? g.round.replace(/^State /, '').toUpperCase() : null,
      result: i < n ? (g.won ? 'W' : 'L') : null, score: `${g.us}–${g.them}${g.ot ? ' OT' : ''}`, line: g.line,
      detail: () => <HSGame c={c} A={A} g={g} school={school} name={name} sport={sport} seed={`${c.seed}-hs-${k}`} />,
    }
  })
  const cols = over ? colsOf(A, c, s) : null
  const miles = useMemo(() => hsMilestones(sport, c.twoWay ? 'wr' : c.pos, s.games, n), [s, n]) // eslint-disable-line react-hooks/exhaustive-deps
  const tone = s.champion ? 'champ' : /Missed/.test(s.finish) ? 'miss' : 'out'
  const offerWhen = o => (o.g == null ? 'AFTER THE SEASON' : s.games[o.g]?.round ? roundShort(s.games[o.g].round) : `${sport === 'bucket' ? 'G' : 'WK'} ${s.games[o.g]?.n ?? ''}`)
  const rail = <>
    <RecruitCard c={c} hs={hs} from={over ? log?.from : null} offers={hs.offers.length - mine.length + landed.length} />
    <ActionBar>
      {over
        ? <PrimaryButton onClick={() => advance(P)}>{nextLabel(c, teamsBy)}</PrimaryButton>
        : <button type="button" className="bap-btn bap-btn--ghost bap-btn--lg bap-btn--block" onClick={() => { setSkip(true); sfx('tap') }}>SKIP TO THE END</button>}
    </ActionBar>
    <OfferList title={k ? 'Offers this fall' : 'Offers this season'} list={landed} teamsBy={teamsBy} confOf={confOf} U={U} when={offerWhen} empty={over ? (hs.committed ? `Signed with ${teamsBy[hs.committed]?.school ?? hs.committed}.` : 'No new offers this season.') : null} />
  </>
  return (
    <Frame {...P} k={k} rec={`${w}-${l}`} champ={over && s.champion}>
      <SimGrid rail={rail}>
        {over && (
          <EndCard tone={tone} eyebrow={`${CLASS_WORD[s.cls] ?? ''} season, ${s.w}-${s.l}`} title={s.finish} line={s.line}>
            {s.honors?.length > 0 && <div className="hs-honors">{s.honors.map(h => <span key={h} className={`bap-chip${/Player of the Year|All-American|all-star/.test(h) ? ' bap-chip--gold' : ''}`}>{h}</span>)}</div>}
          </EndCard>
        )}
        {over && cols?.length > 0 && <StatSheet name={name} cols={cols} rows={A.statRow ? [{ ...sheetRows(cols, s.games.length)[0], label: A.statRow }] : sheetRows(cols, s.games.length)} top={topOf(A, c, s)} lead={topOf(A, c, s)?.[0] ?? null} color={school.colors?.[0]} />}
        {liveG && <HSLive key={big + played} g={liveG} school={school} sport={sport} seed={`${c.seed}-hs-${k}`} next={s.games[big + played + 1] ?? null}
          onDone={() => setPlayed(p => p + 1)} speed={speed} paused={paused} onSpeed={x => { setSpeed(x); setPaused(false) }} onPause={() => setPaused(p => !p)} />}
        <MilestoneList items={miles} />
        <SeasonLog rows={rows} title={over ? 'The season' : 'Schedule'} count={`${w}-${l}`} />
      </SimGrid>
      {cer && (
        <Ceremony kind="ring" team={{ name: schoolTitle(school), color: school.colors?.[0], color2: school.colors?.[1] }} eyebrow={schoolTitle(school)} title="State Champions"
          line={`${s.w}-${s.l}${s.games.length ? `, ${s.games[s.games.length - 1].us}-${s.games[s.games.length - 1].them} in the final` : ''}`}
          art={<span className="hs-cer-badge"><HSLogo school={school} size={132} /></span>} tag={`${CLASS_WORD[s.cls]?.toUpperCase() ?? ''} SEASON`}
          confetti={[school.colors?.[0], school.colors?.[1], '#ffffff']} sound onClose={() => { setCer(false); put({ cel: { ...(hs.cel ?? {}), [k]: true } }) }} />
      )}
    </Frame>
  )
}
const roundShort = r => ({ 'State First Round': 'R1', 'State Second Round': 'R2', 'State Third Round': 'R3', 'State Quarterfinal': 'QF', 'State Semifinal': 'SF', 'State Final': 'FINAL' })[r] ?? String(r).replace(/^State /, '').slice(0, 5).toUpperCase()

// a game opened from the log: the score by quarter (football's scoring plays too) and his line
function HSGame({ c, A, g, school, name, sport, seed }) {
  const opp = g.opp ?? {}
  const st = g.stats ?? {}
  const box = { wk: g.n, g: g.n, opponent: opp.name, mySc: g.us, oppSc: g.them, overtime: !!g.ot, ...st, ...(st.td != null && (c.pos === 'db' || c.pos === 'lb') ? { pickSixes: st.td } : {}) }
  const fb = sport === 'nfl' ? footballDetail(box, c.twoWay ? 'wr' : c.pos, name, seed) : null
  const q = fb ? fb.q : g.periods ? [g.periods.us, g.periods.them] : hoopsQuarters(box, seed)   // (basketball: the engine's quarters, an overtime game level after four)
  const me = { key: 'me', short: school.abbr, mark: <HSLogo school={school} size={26} />, q: q[0], t: g.us, win: g.won }
  const op = { key: 'op', short: opp.abbr, mark: <HSLogo school={opp} size={26} />, q: q[1], t: g.them, win: !g.won }
  const stats = typeof A.gameStats === 'function' ? A.gameStats(c, g) : []
  return (
    <GameDetail status={`Final${g.ot ? ', OT' : ''}`} teams={g.home || g.site === 'neutral' ? [op, me] : [me, op]} name={name} stats={stats}
      plays={fb?.plays ?? null} myLogo={<HSLogo school={school} size={20} />} opLogo={<HSLogo school={opp} size={20} />} notes={[...(stats.length ? [] : [g.line]), ...(g.note ? [g.note] : [])]} />
  )
}

// ── the summer: football's camps and evaluation period, basketball's circuit ──
function SummerView(P) {
  const { c, hs, teamsBy, confOf, U, sport } = P
  const log = hs.log.find(x => x.at === 'summer') ?? { from: hs.st, to: hs.st, offers: [] }
  const add = hs.offers.filter(o => o.at === 'summer')
  const d = (log.from?.rank?.overall ?? 0) - (log.to?.rank?.overall ?? 0)
  // (owner 12-18, "what does this even mean": the summer in plain numbers, where he's ranked now and where he was)
  const to = log.to?.rank?.overall, from = log.from?.rank?.overall
  const head = to ? `No. ${n0(to)} in the country` : 'His summer'
  const line = [d > 0 ? `Up ${n0(d)} from No. ${n0(from)} before the summer.` : d < 0 ? `Down ${n0(-d)} from No. ${n0(from)} before the summer.` : 'Same ranking as before the summer.', `${add.length} new offer${add.length === 1 ? '' : 's'}.`].join(' ')
  const rail = <>
    <RecruitCard c={c} hs={hs} from={log.from} />
    <ActionBar><PrimaryButton onClick={() => advance(P)}>{nextLabel(c, teamsBy)}</PrimaryButton></ActionBar>
  </>
  return (
    <Frame {...P} k={1}>
      <SimGrid rail={rail}>
        <section className="bap-panel hs-summer">
          <span className="bap-eyebrow">{sport === 'bucket' ? 'After the summer circuit' : 'After the summer camps'}</span>
          <h2>{head}</h2>
          <p>{line}</p>
        </section>
        {log.camps?.length > 0 && (
          <section className="sk-sec">
            <SectionHead small count={log.camps.length}>Camps</SectionHead>
            <div className="bap-list hs-offers">
              {log.camps.filter(s => teamsBy[s]).map(s => {
                const o = hs.offers.find(x => x.short === s)
                return (
                  <div key={s} className="bap-row hs-offer">
                    <img src={U.logo(s)} alt="" loading="lazy" onError={e => { e.currentTarget.src = U.logo2(s) }} />
                    <span className="hs-offer-name"><b>{teamsBy[s].school}</b><small>{confOf[teamsBy[s].conf]?.short ?? ''}</small></span>
                    <span className={`hs-offer-when${o?.at === 'summer' ? ' is-new' : ''}`}>{o?.at === 'summer' ? 'OFFERED AT CAMP' : 'HAD OFFERED'}</span>
                  </div>
                )
              })}
            </div>
          </section>
        )}
        <OfferList title={log.camps?.length ? "Other offers this summer" : "Offers this summer"} list={add.filter(o => !(log.camps ?? []).includes(o.short ?? o))} teamsBy={teamsBy} confOf={confOf} U={U} show={8} empty="No new offers this summer." />
      </SimGrid>
    </Frame>
  )
}

// ── Signing Day: every offer on the sport's board, one pick, his name on the letter ──
function SigningView(P) {
  const { c, hs, teamsBy, confOf, U, put, sport } = P
  const [picked, setPicked] = useState(null)
  const all = sortOffers(hs.offers.filter(o => teamsBy[o.short]), teamsBy)
  const top = all.slice(0, 5), more = all.slice(5)
  const Board = U.Board
  const pos = sport === 'bucket' ? c.pos : c.twoWay ? 'wr' : c.pos
  // (owner 12-18: "a search where you can pick another smaller school on signing day, like NDSU"): any school a step
  // under his best offer would take him (a smaller program takes a recruit the bigger ones wanted), found by name
  const [q, setQ] = useState('')
  const rk = t => t?.fpiRank ?? t?.bpiRank ?? 400
  const bar = all.length ? Math.min(...all.map(o => rk(teamsBy[o.short]))) : 0
  const have = new Set(all.map(o => o.short))
  const pool = useMemo(() => [...new Map(Object.values(teamsBy).filter(t => t?.short).map(t => [t.short, t])).values()].filter(t => !have.has(t.short) && rk(t) >= bar), [teamsBy, bar]) // eslint-disable-line react-hooks/exhaustive-deps
  const qq = q.trim().toLowerCase()
  const hits = qq.length < 2 ? [] : pool.filter(t => [t.school, t.name, t.short].some(x => String(x ?? '').toLowerCase().includes(qq))).sort((a, b) => String(a.school).localeCompare(String(b.school))).slice(0, 8)
  const sel = picked ? all.find(o => o.short === picked) ?? (teamsBy[picked] ? { short: picked } : null) : null
  const go = () => { if (!sel) return; put({ ...sign(hs, sel.short), cel: { ...(hs.cel ?? {}), sign: false } }); sfx('purchase'); haptic('success'); window.scrollTo?.({ top: 0, behavior: 'instant' }) }
  // (the key in the same place as every other stretch's: under the board on a phone, beside it on a desktop)
  const rail = <>
    <div className="sk-desk"><RecruitCard c={c} hs={hs} /></div>
    <ActionBar><PrimaryButton onClick={go} disabled={!sel}>{sel ? `SIGN WITH ${String(teamsBy[sel.short]?.school ?? sel.short).toUpperCase()}` : 'PICK A SCHOOL'}</PrimaryButton></ActionBar>
  </>
  return (
    <Frame {...P} k={1}>
      <SimGrid rail={rail}>
        <div className="sk-phone"><RecruitCard c={c} hs={hs} /></div>
        <section className="sk-sec hs-sign">
          <SectionHead small count={all.length}>{U.signWhen}</SectionHead>
          {all.length
            ? <div className="cfbr hs-board"><Board compete={false} pos={pos} teamsBy={teamsBy} confOf={confOf} offers={top} more={more} picked={picked} onPick={s => { setPicked(s); sfx('tap') }} /></div>
            : <p className="hs-empty">No offers.</p>}
        </section>
        <section className="sk-sec hs-find">
          <SectionHead small>Another school</SectionHead>
          <input className="cr-name-in hs-find-in" value={q} onChange={e => setQ(e.target.value.slice(0, 30))} placeholder="Search a smaller school" autoComplete="off" spellCheck={false} aria-label="Search a smaller school" />
          {qq.length >= 2 && (
            <div className="bap-list hs-offers">
              {hits.length ? hits.map(t => (
                <button key={t.short} type="button" className={`bap-row hs-offer hs-find-row${picked === t.short ? ' is-on' : ''}`} onClick={() => { setPicked(t.short); sfx('tap') }}>
                  <img src={U.logo(t.short)} alt="" loading="lazy" onError={e => { if (!e.currentTarget.dataset.f) { e.currentTarget.dataset.f = 1; e.currentTarget.src = U.logo2(t.short) } else e.currentTarget.style.visibility = 'hidden' }} />
                  <span className="hs-offer-name"><b>{t.school}</b><small>{confOf[t.conf]?.short ?? ''}</small></span>
                  <span className="hs-offer-when">{picked === t.short ? 'PICKED' : 'PICK'}</span>
                </button>
              )) : <p className="hs-empty">No smaller school by that name.</p>}
            </div>
          )}
        </section>
      </SimGrid>
    </Frame>
  )
}
// signed: the ceremony once, then the school he's going to and the key on
function SignedView(P) {
  const { c, hs, teamsBy, U, put, sport } = P
  const t = teamsBy[hs.committed] ?? { school: hs.committed }
  const [cer, setCer] = useState(hs.cel?.sign === false)
  const rail = <>
    <RecruitCard c={c} hs={hs} />
    <ActionBar><PrimaryButton onClick={() => advance(P)}>{nextLabel(c, teamsBy)}</PrimaryButton></ActionBar>
  </>
  return (
    <Frame {...P} k={1}>
      <SimGrid rail={rail}>
        <section className="bap-panel hs-signed" style={{ '--sc': t.color ?? 'var(--bap-accent)' }}>
          <img src={U.logo(hs.committed)} alt="" onError={e => { e.currentTarget.src = U.logo2(hs.committed) }} />
          <span className="bap-eyebrow">{U.signWhen}</span>
          <h2>Signed with {t.school}</h2>
          <p>{sport === 'bucket' ? `${c.name} plays his senior season signed, then reports as a freshman.` : `${c.name} reports as a freshman. ${hs.offers.length} offers in all.`}</p>
        </section>
        <HsSeasons hs={hs} />
      </SimGrid>
      {cer && (
        <Ceremony kind="honor" team={{ name: t.school, color: t.color, color2: t.color2 }} eyebrow={c.name} title={`Signs with ${t.school}`} line={U.signWhen}
          art={<img className="hs-cer-logo" src={U.logo(hs.committed)} alt="" onError={e => { e.currentTarget.src = U.logo2(hs.committed) }} />}
          tag={`${hs.st.stars}-STAR, NO. ${n0(hs.st.rank.overall)}`} confetti={[t.color, t.color2, '#ffffff']} sound
          onClose={() => { setCer(false); put({ cel: { ...(hs.cel ?? {}), sign: true } }) }} />
      )}
    </Frame>
  )
}
// the seasons so far, a line each
function HsSeasons({ hs }) {
  if (!hs.seasons?.length) return null
  return (
    <section className="sk-sec">
      <SectionHead small>High school</SectionHead>
      <div className="bap-list hs-plan">
        {hs.seasons.map(s => <div key={s.k} className={`bap-row hs-plan-row${s.champion ? ' is-gold' : ''}`}><b>{CLASS_WORD[s.cls]} season, {s.w}-{s.l}</b><small>{s.finish}. {s.line}</small></div>)}
      </div>
    </section>
  )
}
// basketball: the national all-star game, for a top-30 senior
function AllStarView(P) {
  const { c, hs, teamsBy } = P
  const rail = <>
    <RecruitCard c={c} hs={hs} />
    <ActionBar><PrimaryButton onClick={() => advance(P)}>{nextLabel(c, teamsBy)}</PrimaryButton></ActionBar>
  </>
  return (
    <Frame {...P} k={1}>
      <SimGrid rail={rail}>
        <section className="bap-panel hs-summer">
          <span className="bap-eyebrow">National all-star game</span>
          <h2>{c.name} makes the national all-star game</h2>
          <p>Picked with the best seniors in the country. No. {n0(hs.st.rank.overall)} in the final national rankings.</p>
        </section>
        <HsSeasons hs={hs} />
      </SimGrid>
    </Frame>
  )
}
