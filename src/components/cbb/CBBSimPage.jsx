import { useEffect, useMemo, useState } from 'react'
import { noPhotoName } from '../../lib/noPhoto'
import { NameTag } from '../app/NameTag'
import { SeasonRewards } from '../app/AppSeason'
import { SeasonShareSheet } from '../app/SeasonShare'
import { Pulse } from '../simFlow'
import { offDefGrade } from '../simParts'
import QBAvatar from '../QBAvatar'
import { BucketModelFigure } from '../BucketSimPage'
import { SimGrid, ActionBar, PrimaryButton, Working, OvrPlate, BuildRows, SectionHead, RecordHero, PulseFrame, Ticker, MilestoneList, WeekStrip, GameList, LeadersList, PlayoffPath, EndCard } from '../sim/SimKit'
import { CollegeFrame, CollegePre, PollChart, SeasonLine, CollegeSchedule, KeyGames, LogTable, ConfTable, MatchCard, Bracket, MatchRow, runSteps, useRun, HoopsLive, SelectionHero, FieldList, Top25, RegionTabs, VoteCeremony, HonorList, DraftStock, CollegeFinal, Logo, reduced, ordinal } from '../sim/College'
import { valToGrade } from '../../utils/simulation'
import { useTapGuard } from '../../lib/tapGuard'
import { useRailOn } from '../../lib/ads'
import { IS_APP, CLEAN } from '../../lib/platform'
import { sfx } from '../../lib/juice'
import CutTheNet from './CutTheNet'
import { cbbLogo, cbbLogoDark, logoKey, CBB_POS, pickOf, projText, finishOf, cbbTimeline } from './cbbShared'

// ── College Basketball: the season ──────────────────────────────────────────
// A college basketball season, a page a stage, on the sim kit in the NCAA blue: College Football's season page
// (components/cfb/CFBSimPage.jsx) and its shared college pieces (components/sim/College.jsx), with college
// basketball's own content:
//   pre     PRE-SEASON: the nameplate, SIMULATE SEASON, the figure in school colours, the build
//   reg     REGULAR SEASON: live, game by game (record, pulse, wire, milestones, the schedule with rankings, the AP
//           poll), then his season line, the national scoring leaders, the key games, the standings, his game log
//   conf    CONFERENCE TOURNAMENT: his games live on the score bug, then the league's whole bracket
//   sel     SELECTION SUNDAY: his seed and region (or the NIT, or nothing), the 68 by region, the bubble, the AP's last poll
//   post    THE NCAA TOURNAMENT (or the NIT): the round path, each of his games live, the bracket region by region
//   awards  THE WOODEN AWARD: the ceremony (the finalists, the ballots counted, the winner), then the season's awards
//   draft   NBA DRAFT STOCK: a scouting report (the projection, his place on the board at his position, what scouts
//           like and question, the board)
//   final   FINAL REPORT: the result first and the way on, his season line, the postseason, the poll, every game;
//           the honours, the rewards and the build beside
// The player is the username (or Guest), never "you". Reduce Motion: no live reveal, no live games, no count.
// (reads runCBBSimulation's result, utils/cbbSimulation.js: result.cbb. view() gathers it)

const n = v => (v == null || Number.isNaN(+v) ? '–' : Math.round(+v).toLocaleString())
const f1 = v => (v == null || Number.isNaN(+v) ? '–' : (+v).toFixed(1))
const NCAA_ROUNDS = ['First Four', 'First Round', 'Second Round', 'Sweet 16', 'Elite Eight', 'Final Four', 'National Championship']
const isNcaa = g => g.event === 'NCAA Tournament'
const isNit = g => g.event === 'NIT'
const pollShort = label => (/^pre/i.test(label) ? 'PRE' : /^final/i.test(label) ? 'FINAL' : `W${String(label).replace(/\D+/g, '')}`)

function view(r, teams) {
  const c = r.cbb ?? {}
  const team = r.team ?? {}
  const T = short => teams[short] ?? { short, name: short, school: null }
  const names = Object.fromEntries((c.ncaa?.field ?? []).map(f => [f.short, f.short]))
  const school = short => T(short).school ?? names[short] ?? short
  const reg = (r.games ?? []).map(g => ({ ...g, post: false }))
  const post = (c.postseason ?? []).map(g => ({ ...g, post: true }))
  const confGames = post.filter(g => !isNcaa(g) && !isNit(g))
  const ncaaGames = post.filter(isNcaa), nitGames = post.filter(isNit)
  const ranks = (c.apPath ?? []).map(p => ({ label: p.label, ap: p.rank ?? null, rec: p.rec }))
  const finalRank = ranks.length ? ranks[ranks.length - 1].ap : null
  const champs = !!r.champion
  const x = c.ncaa?.exit
  const headline = champs ? 'National Champions'
    : c.ncaa?.seed ? (x === 'National Championship' ? 'Lost the National Championship' : x === 'Final Four' ? 'Lost in the Final Four' : `Out in the ${x ?? 'First Round'}`)
    : c.nit ? (c.nit.won ? 'NIT Champions' : 'Out in the NIT')
    : 'No Postseason'
  return { c, team, T, school, conf: c.conf ?? null, reg, post, confGames, ncaaGames, nitGames, ranks, finalRank, champs, headline, record: c.record?.final ?? `${r.wins}-${r.losses}`, logo: cbbLogoDark, logoLight: cbbLogo }
}

export const gameLine = g => (g.min == null ? '' : `${g.pts} pts, ${g.reb} reb, ${g.ast} ast${g.stl >= 3 ? `, ${g.stl} stl` : ''}${g.blk >= 3 ? `, ${g.blk} blk` : ''}`)
const roundName = g => (isNcaa(g) ? (g.round === 'National Championship' ? 'National Championship' : `NCAA ${g.round}`) : isNit(g) ? g.round : `${g.event} · ${g.round}`)
const postTag = g => (isNcaa(g) ? ({ 'First Four': 'FIRST 4', 'First Round': '1ST RD', 'Second Round': '2ND RD', 'Sweet 16': 'SWEET 16', 'Elite Eight': 'ELITE 8', 'Final Four': 'FINAL 4', 'National Championship': 'TITLE' })[g.round] : isNit(g) ? 'NIT' : 'CONF T')
const otTag = g => (g.ot ? ` ${g.ot > 1 ? `${g.ot}OT` : 'OT'}` : '')

// a game as the kit's schedule row: the game and date, the opponent's logo, his ranking (a seed in a tournament), the score, his line
const gameRow = (g, v, i) => ({
  key: `${g.post ? 'p' : 'r'}${i}`,
  when: g.post ? postTag(g) : <>GM {g.g}{g.meta?.date ? <small>{g.meta.date}</small> : null}</>,
  logo: v.logo(g.oppShort), vs: g.neutral ? 'vs' : g.home ? 'vs' : '@',
  opp: <>{(g.post && g.oppSeed ? g.oppSeed : g.meta?.oppRank) ? <em>{g.post && g.oppSeed ? g.oppSeed : g.meta.oppRank}</em> : null}{g.opponent}</>,
  tag: !g.post && g.confGame ? 'CONF' : g.neutral ? 'N' : null,
  result: g.won ? 'W' : 'L', score: `${g.mySc}–${g.oppSc}${otTag(g)}`, line: gameLine(g),
})
const upRow = (g, v, i) => ({
  key: `u${i}`, when: <>GM {g.g}{g.meta?.date ? <small>{g.meta.date}</small> : null}</>,
  logo: v.logo(g.oppShort), vs: g.neutral ? 'vs' : g.home ? 'vs' : '@', opp: g.opponent,
  result: null, upcoming: '', line: g.confGame ? `${v.conf?.short ?? 'Conference'} game` : g.meta?.event ?? 'Non-conference',
})

// ── his season, as the graphic puts it up ──
// the season per game in the stat block's caps headers (GP first, points the headline)
const statLine = t => (!t ? [] : [['GP', n(t.gp)], ['PTS', f1(t.ppg)], ['REB', f1(t.rpg)], ['AST', f1(t.apg)], ['STL', f1(t.spg)], ['BLK', f1(t.bpg)]])
const statMore = t => (!t ? [] : [['FG%', f1(t.fgPct)], ['3P%', f1(t.tpPct)], ['FT%', f1(t.ftPct)], ['HIGH', n(t.high)]])

// ── the games that made the regular season ──
function keyCards(games) {
  const wins = games.filter(g => g.won), losses = games.filter(g => !g.won)
  const big = wins.filter(g => g.meta?.oppRank).sort((a, b) => a.meta.oppRank - b.meta.oppRank)[0] ?? wins.slice().sort((a, b) => (b.mySc - b.oppSc) - (a.mySc - a.oppSc))[0]
  const tough = losses.slice().sort((a, b) => (a.oppSc - a.mySc) - (b.oppSc - b.mySc))[0]
  const val = g => (g.pts ?? 0) + (g.reb ?? 0) + (g.ast ?? 0)
  const best = games.slice().sort((a, b) => val(b) - val(a)).find(g => g !== big && g !== tough)
  return [big && { k: 'Biggest win', g: big }, tough && { k: tough.oppSc - tough.mySc <= 4 ? 'One that got away' : 'Toughest loss', g: tough }, best && { k: 'Best game', g: best }].filter(Boolean)
    .map(x => ({ ...x, when: x.g.meta?.date ?? `Gm ${x.g.g}`, opp: <>{x.g.meta?.oppRank ? <em>{x.g.meta.oppRank}</em> : null}{x.g.opponent}</>, line: gameLine(x.g) }))
}

// ── his game log: the box score line, game by game, with the averages ──
const LOG = [['MIN', g => n(g.min)], ['PTS', g => n(g.pts)], ['REB', g => n(g.reb)], ['AST', g => n(g.ast)], ['STL', g => n(g.stl)], ['BLK', g => n(g.blk)], ['FG', g => `${g.fgm}-${g.fga}`], ['3PT', g => `${g.tpm}-${g.tpa}`], ['FT', g => `${g.ftm}-${g.fta}`]]
function BoxLog({ games, totals, sub = null }) {
  const tot = totals ? [f1(totals.mpg), f1(totals.ppg), f1(totals.rpg), f1(totals.apg), f1(totals.spg), f1(totals.bpg), `${f1(totals.fgPct)}%`, `${f1(totals.tpPct)}%`, `${f1(totals.ftPct)}%`] : null
  return (
    <LogTable sub={sub} lead={['GM', 'OPP']} cols={['RES', ...LOG.map(([k]) => k)]}
      rows={games.map((g, i) => ({ key: i, l: !g.won, lead: [g.post ? (isNcaa(g) ? 'NCAA' : isNit(g) ? 'NIT' : 'CT') : g.g, `${g.neutral ? 'n ' : g.home ? '' : '@'}${g.oppShort}`], cells: [`${g.won ? 'W' : 'L'} ${g.mySc}-${g.oppSc}`, ...LOG.map(([, f]) => f(g))] }))}
      foot={tot ? ['Per game', '', ...tot] : null} />
  )
}

// the conference table: conference record, the overall record, the AP ranking, the champions
const confRows = v => (v.c.myStanding?.teams ?? []).map(x => ({ short: x.short, rank: x.ap ?? null, conf: `${x.confW}-${x.confL}`, all: `${x.w}-${x.l}`, champ: v.c.myStanding?.champions?.includes(x.short) }))

// The NCAA Tournament, region by region (tabs: his region first), then the Final Four. roundAt: the last round
// with its matchups set (an index in NCAA_ROUNDS); scoresAt: the last with its results in
const REGION_ROUNDS = ['First Round', 'Second Round', 'Sweet 16', 'Elite Eight']
// title: the title game's card, under a region (the Final Four tab has the game in its bracket already)
function NcaaBracket({ v, roundAt = 99, scoresAt = 99, title = null }) {
  const p = v.c.ncaa
  const mine = p?.region ?? p?.regions?.[0]
  const [tab, setTab] = useState(mine)
  if (!p?.games?.length) return null
  const g2 = g => ({ a: g.hi, b: g.lo, aSeed: g.hiSeed, bSeed: g.loSeed, aSc: g.hiSc, bSc: g.loSc, winner: g.winner })
  const tabs = [...p.regions, 'Final Four']
  const regionRounds = reg => REGION_ROUNDS.map(name => ({ name, games: p.games.filter(g => g.region === reg && g.round === name).map(g2) }))
  const ffRounds = [{ name: 'Final Four', games: p.games.filter(g => g.round === 'Final Four').map(g2) }, { name: 'National Championship', games: p.games.filter(g => g.round === 'National Championship').map(g2) }]
  const ff = p.games.filter(g => g.round === 'First Four')
  return (
    <>
      <RegionTabs tabs={tabs} at={tab} mine={mine} onPick={setTab} />
      {tab === 'Final Four'
        ? <Bracket v={v} rounds={ffRounds} through={roundAt - 5} scoresThrough={scoresAt - 5} abbr wide />
        : <Bracket v={v} rounds={regionRounds(tab)} through={roundAt - 1} scoresThrough={scoresAt - 1} abbr />}
      {tab !== 'Final Four' && ff.some(g => g.region === tab) && (
        <div className="col-ff">
          <span className="bap-eyebrow">First Four · Dayton</span>
          <div className="col-ff-games">
            {ff.filter(g => g.region === tab).map((g, i) => (
              <div key={i} className={`col-brk-game${g.hi === v.team.short || g.lo === v.team.short ? ' is-me' : ''}`}>
                <MatchRow v={v} abbr short={g.hi} seed={g.hiSeed} sc={scoresAt >= 0 ? g.hiSc : null} win={scoresAt >= 0 && g.winner === g.hi} />
                <MatchRow v={v} abbr short={g.lo} seed={g.loSeed} sc={scoresAt >= 0 ? g.loSc : null} win={scoresAt >= 0 && g.winner === g.lo} />
              </div>
            ))}
          </div>
        </div>
      )}
      {tab !== 'Final Four' && title}
    </>
  )
}

// ── a game live on the kit's score bug: two halves, each basket as it lands (College.jsx HoopsLive) ──
const lum = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? ''); if (!m) return 0.5; const x = parseInt(m[1], 16); return (0.2126 * (x >> 16) + 0.7152 * ((x >> 8) & 255) + 0.0722 * (x & 255)) / 255 }
const onDark = t => { const a = t.color ?? '#0a3d91', b = t.color2; return lum(a) < 0.22 && b && lum(b) > lum(a) && lum(b) < 0.95 ? b : lum(a) < 0.22 ? '#4f8fe8' : a }
function LiveGame({ v, g, onDone, speed, paused, onSpeed, onPause, next = null }) {
  const [tl] = useState(() => cbbTimeline(g.mySc, g.oppSc, g.ot ?? 0, `${g.event}|${g.round}|${g.oppShort}|${g.meta?.day ?? ''}`))
  const title = isNcaa(g) && g.round === 'National Championship'   // the title game: the gold title-game bug
  return (
    <HoopsLive g={g} tl={tl} title={title} onDone={onDone} nextLabel={next ? next.round : null} speed={speed} paused={paused} onSpeed={onSpeed} onPause={onPause}
      label={title ? 'National Championship' : roundName(g)} sub={title ? [g.site ?? 'Ford Field, Detroit', 'Apr 5'].join(' · ') : g.site ?? null}
      info={g.neutral ? 'Neutral site' : g.home ? 'Home' : 'Away'}
      me={{ short: v.team.short, logo: v.logo(v.team.short), color: onDark(v.team), seed: g.mySeed ?? null }}
      op={{ short: g.oppShort, logo: v.logo(g.oppShort), color: onDark(v.T(g.oppShort)), seed: g.oppSeed ?? null }} />
  )
}
function useSpeed() {
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  return { speed, paused, onSpeed: x => { setSpeed(x); setPaused(false) }, onPause: () => setPaused(p => !p) }
}

// ── the figure in school colours, the build as rows ──
function Figure({ build, team }) {
  if (!build || !team) return null
  // (the word across the chest is the school he plays for, whoever the chips came from)
  const worn = Object.fromEntries(Object.entries(build).map(([k, x]) => [k, x ? { ...x, jerseyWord: String(team.school ?? team.short).toUpperCase() } : x]))
  return <BucketModelFigure build={worn} team={{ color: team.color, color2: team.color2, short: logoKey(team.short) }} className="cbbp-figure" />
}
const rowsOf = (build, types, attrMap) => (build && types ? types.filter(t => build[t]).map(t => {
  const d = build[t]
  return { key: t, label: attrMap?.[t]?.label ?? t, name: d.qbFull, val: d.val, avatar: <QBAvatar who={d} league="nba" photo={d.photo} team={d.team} color={d.teamColor} size={44} /> }
}) : [])

// ── PRE-SEASON ──────────────────────────────────────────────────────────────
function PrePage({ r, pos, build, types, attrMap, archetype, team, onNext }) {
  const ovr = r.ovr   // (the OVR shows at its value from the first frame: no count-up, owner 11-30)
  return <CollegePre ovr={ovr || r.ovr} pos={CBB_POS[pos]?.name} title={archetype ?? r.archetype} onNext={onNext} figure={<Figure build={build} team={team} />} rows={rowsOf(build, types, attrMap)} />
}

// ── REGULAR SEASON ──────────────────────────────────────────────────────────
// (moments, a Career's college season: { hold, done, onHold }. hold: the number of the game his next moment is in; the
// season waits there and says so, and the Career's own moment screen plays it: components/cfb/CollegeMoment.jsx)
function RegPage({ r, v, userName, live, onNext, onGames, plate, moments = null }) {
  const total = v.reg.length
  const run = live && !reduced()
  const held = moments?.hold != null && moments.hold < total ? moments.hold : null
  const [k0, setK] = useState(run ? 0 : total)
  const k = held != null ? Math.min(k0, held) : k0
  useEffect(() => { if (held != null && k === held) moments.onHold?.(held) }, [held, k]) // eslint-disable-line react-hooks/exhaustive-deps
  const [loading, setLoading] = useState(false)   // (no Simulating season beat, owner 11-30)
  useEffect(() => { if (!run) return undefined; const t = setTimeout(() => setLoading(false), 600); return () => clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!run || loading || k >= total || k === held) return undefined
    const t = setTimeout(() => { setK(k + 1); sfx('tick') }, 230)
    return () => clearTimeout(t)
  }, [run, loading, k, total, held])
  useEffect(() => { onGames?.(k) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  const done = k >= total
  const shown = v.reg.slice(0, k)
  const w = shown.filter(g => g.won).length, l = shown.length - w
  const day = shown.length ? shown[shown.length - 1].meta?.day ?? 0 : -1
  const polls = (v.c.ap ?? []).filter(p => !/^final/i.test(p.label) && (done || p.day <= day)).map(p => ({ label: p.label, ap: p.myRank ?? null }))
  const wire = (v.c.wire ?? []).filter(x => x.at <= k), miles = (v.c.milestones ?? []).filter(x => x.at <= k).map((m, i) => ({ id: m.id ?? `${m.at}-${i}`, ...m }))
  const L = v.c.leaders
  if (loading) return <Working label="Simulating season" ms={600} />
  const line = <SeasonLine color={onDark(v.team)} lead={1} rowLabel="Per game" per={6} sub={`${userName} · Regular season`} line={statLine(v.c.totals?.regular)} more={statMore(v.c.totals?.regular)} />
  const leaders = L?.rows?.length > 0 ? <LeadersList title="National leaders" name={userName} board={{ label: L.label, rank: L.rank, rows: L.rows.slice(0, 6).map((x, i) => ({ rank: i + 1, me: x.isUser, name: x.isUser ? userName : x.name, team: x.team, value: f1(x.value) })) }} /> : null
  const table = <ConfTable v={v} title={`${v.conf?.short ?? 'Conference'} standings`} sub="Regular season" rows={confRows(v)} />
  return (
    <SimGrid rail={<>
      {done && <ActionBar><PrimaryButton onClick={onNext}>{v.conf?.short ?? 'Conference'} Tournament</PrimaryButton></ActionBar>}
      {!done && plate && <div className="bap-panel bap-panel--raised sk-desk">{plate}</div>}
      {done && <div className="sk-desk sk-sec">{line}{leaders}{table}</div>}
    </>}>
      <SectionHead>Regular season</SectionHead>
      <RecordHero w={w} l={l} label={k < total ? `Game ${k} of ${total}` : `Final · ${total} games`} />
      <PulseFrame><Pulse games={shown} all={v.reg} pace={230} total={total} playoffWins={20} /></PulseFrame>
      {run && <Ticker items={wire} />}
      <WeekStrip games={v.reg.map(g => ({ won: g.won }))} revealed={k} total={total} per={total > 24 ? Math.ceil(total / 2) : 0} />
      <MilestoneList items={miles} />
      <CollegeSchedule rows={v.reg.map((g, i) => (i < k ? gameRow(g, v, i) : upRow(g, v, i)))} shown={k} total={total} max={10} live={!done} />
      <PollChart ranks={polls} every={4} short={pollShort} />
      {done && <div className="sk-phone sk-sec">{line}{leaders}{table}</div>}
      {done && <KeyGames v={v} cards={keyCards(v.reg)} />}
      {done && <BoxLog games={v.reg} totals={v.c.totals?.regular} sub={userName} />}
    </SimGrid>
  )
}

// ── CONFERENCE TOURNAMENT ───────────────────────────────────────────────────
function ConfPage({ v, live, onNext, moments = null }) {
  const t = v.c.confTourney
  const games = v.confGames
  const n0 = v.reg.length
  // (a game's number in his season. A Career's moment, moments: { hold, done, onHold }: the run waits at the game it's
  // in and says so, the Career's own moment screen plays it (components/cfb/CollegeMoment.jsx), and a game a moment
  // decided isn't played live again. A run opened from a save, or with motion reduced, picks up at that game)
  const [from] = useState(() => { const k = moments?.hold != null ? moments.hold - n0 : -1; return k >= 0 && k < games.length && (!live || reduced()) ? k : null })
  const run = useRun(games, live, from)
  const sp = useSpeed()
  const nG = n0 + run.gameIdx, held = run.status === 'playing' && moments?.hold === nG, decided = run.status === 'playing' && !held && !!moments?.done?.[nG]
  useEffect(() => {
    if (!run.started || !moments) return
    if (held) moments.onHold?.(nG)
    else if (decided) run.done()
  }, [run.started, held, decided, nG]) // eslint-disable-line react-hooks/exhaustive-deps
  const me = v.team.short
  const title = t?.title ?? `${v.conf?.short ?? 'Conference'} Tournament`
  const place = (v.c.myStanding?.teams?.findIndex(x => x.short === me) ?? -1) + 1
  const cur = run.cur
  let inner
  if (!games.length) inner = <EndCard tone="miss" eyebrow={title} title={`${v.school(t?.champion)} wins the ${v.conf?.short}`} line={`${v.school(me)} finished ${ordinal(place || 1)} and did not make the bracket`} />
  else if (run.status === 'won') inner = <EndCard tone="champ" eyebrow={title} title={`${v.conf?.short} Tournament champions`} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${cur.opponent} · an automatic bid`} />
  else if (run.status === 'out') inner = <EndCard tone="out" eyebrow={title} title={`Out in the ${cur.round === 'Championship' ? 'title game' : String(cur.round).toLowerCase()}`} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${cur.opponent}`} />
  else inner = !run.started || held || decided ? <Working label="Championship week" ms={500} /> : <LiveGame key={run.gameIdx} v={v} g={cur} onDone={run.done} next={games[run.gameIdx + 1] ?? null} {...sp} />
  return (
    <SimGrid rail={<>
      {run.ended && <ActionBar><PrimaryButton onClick={onNext}>Selection Sunday</PrimaryButton></ActionBar>}
      {run.started && run.shown.length > 0 && <GameList title="Tournament games" rows={run.shown.map((g, i) => gameRow(g, v, i))} />}
      {!run.ended && <ConfTable v={v} title={`${v.conf?.short ?? ''} standings`} sub="Regular season" rows={confRows(v)} />}
    </>}>
      <SectionHead end={t?.seed ? <span className="col-sub">No. {t.seed} seed</span> : null}>{title}</SectionHead>
      {inner}
      {run.ended && t?.rounds?.length > 0 && (
        <section className="sk-sec">
          <SectionHead small end={<span className="col-sub">{t.site ?? v.conf?.name}</span>}>The bracket</SectionHead>
          <Bracket v={v} rounds={t.rounds} abbr />
        </section>
      )}
    </SimGrid>
  )
}

// ── SELECTION SUNDAY ────────────────────────────────────────────────────────
function SelPage({ v, onNext }) {
  const c = v.c, p = c.ncaa ?? {}
  const me = v.team.short
  const last = c.ap?.[c.ap.length - 1]
  const [tab, setTab] = useState(p.region ?? p.regions?.[0])
  const inField = !!p.seed
  const big = inField ? `No. ${p.seed} seed` : c.nit ? 'NIT' : 'Season over'
  const first = v.ncaaGames[0] ?? v.nitGames[0]
  const bubble = (p.firstFourOut ?? []).includes(me)
  const note = inField
    ? <><b>{v.school(me)} is in: the No. {p.seed} seed in the {p.region}</b>, {p.bid === 'auto' ? `with the ${v.conf?.short} automatic bid` : 'an at-large bid'}.{first ? ` ${first.round === 'First Four' ? 'The First Four in Dayton is first' : 'The first round is next'}, against ${first.oppSeed ? `No. ${first.oppSeed} ` : ''}${first.opponent}.` : ''}</>
    : <><b>{v.school(me)} is out of the NCAA Tournament</b> at {c.record?.selection}{bubble ? ', one of the first four left out' : ''}.{c.nit ? ` The NIT (National Invitation Tournament) called: the No. ${c.nit.seed} seed${c.nit.region ? ` in the ${c.nit.region}` : ''}${c.nit.bid === 'exempt' ? `, the ${v.conf?.short}'s exempt bid` : c.nit.bid === 'auto' ? ', an automatic bid as regular-season champions' : ''}.` : ' No postseason.'}</>
  return (
    <SimGrid rail={<>
      <ActionBar><PrimaryButton onClick={onNext}>{inField ? 'The NCAA Tournament' : c.nit ? 'Play the NIT' : 'The Tournament'}</PrimaryButton></ActionBar>
      <section className="sk-sec">
        <SectionHead small>The bubble</SectionHead>
        <div className="bap-panel col-bubble">
          <p className="col-note"><b>Last four in:</b> {(p.lastFourIn ?? []).map(v.school).join(', ')}</p>
          <p className="col-note"><b>First four out:</b> {(p.firstFourOut ?? []).map(v.school).join(', ')}</p>
        </div>
      </section>
      {last && (
        <section className="sk-sec">
          <SectionHead small end={<span className="col-sub">Final poll</span>}>AP Top 25</SectionHead>
          <Top25 v={v} list={last.top25} />
        </section>
      )}
    </>}>
      <SectionHead>Selection Sunday</SectionHead>
      <SelectionHero eyebrow={inField ? `NCAA Tournament · ${p.region}` : 'The tournament'} big={big} note={note} tone={inField ? 'in' : 'out'} />
      <section className="sk-sec">
        <SectionHead small count="68">The field</SectionHead>
        <RegionTabs tabs={p.regions ?? []} at={tab} mine={p.region} onPick={setTab} />
        <FieldList v={v} label={`${tab} region`} field={(p.field ?? []).filter(f => f.region === tab).map(f => ({ ...f, sub: `${f.rec} · ${f.conf}${f.firstFour ? ' · First Four' : ''}` }))} />
      </section>
    </SimGrid>
  )
}

// ── THE NCAA TOURNAMENT (or the NIT) ────────────────────────────────────────
const STRIP = [['First Round', '1st rd'], ['Second Round', '2nd rd'], ['Sweet 16', 'Sweet 16'], ['Elite Eight', 'Elite 8'], ['Final Four', 'Final 4'], ['National Championship', 'Title']]
const STRIP_STAGES = STRIP.map(([round, label]) => ({ id: round, label, test: r => r === round }))
function PostPage({ v, live, onNext, moments = null }) {
  const p = v.c.ncaa ?? {}
  const inField = !!p.seed
  const games = inField ? v.ncaaGames : v.nitGames
  const n0 = v.reg.length + v.confGames.length
  // (a game's number in his season. A Career's moment, moments: { hold, done, onHold }: the run waits at the game it's
  // in and says so, the Career's own moment screen plays it (components/cfb/CollegeMoment.jsx), and a game a moment
  // decided isn't played live again. A run opened from a save, or with motion reduced, picks up at that game)
  const [from] = useState(() => { const k = moments?.hold != null ? moments.hold - n0 : -1; return k >= 0 && k < games.length && (!live || reduced()) ? k : null })
  const run = useRun(games, live, from)
  const sp = useSpeed()
  const nG = n0 + run.gameIdx, held = run.status === 'playing' && moments?.hold === nG, decided = run.status === 'playing' && !held && !!moments?.done?.[nG]
  useEffect(() => {
    if (!run.started || !moments) return
    if (held) moments.onHold?.(nG)
    else if (decided) run.done()
  }, [run.started, held, decided, nG]) // eslint-disable-line react-hooks/exhaustive-deps
  const fin = p.games?.find(g => g.round === 'National Championship')
  const title = fin && (
    <MatchCard v={v} gold title="National Championship" site="Ford Field, Detroit · Apr 5" a={fin.hi} b={fin.lo} aSeed={fin.hiSeed} bSeed={fin.loSeed} aSc={fin.hiSc} bSc={fin.loSc} winner={fin.winner}
      foot={`${v.school(fin.winner)} · National champions`} />
  )
  const whole = <section className="sk-sec"><SectionHead small count="68">The bracket</SectionHead><NcaaBracket v={v} title={title} /></section>
  const cta = run.ended || !games.length ? <ActionBar><PrimaryButton onClick={onNext}>The Wooden Award</PrimaryButton></ActionBar> : null
  if (!games.length) {
    return (
      <SimGrid rail={cta}>
        <SectionHead>The tournament</SectionHead>
        <EndCard tone="miss" eyebrow="The tournament" title="No postseason" line={`${v.record}: left out of the NCAA Tournament and the NIT`} />
        {whole}
      </SimGrid>
    )
  }
  const cur = run.cur
  let inner
  // the title won: the net is his to cut down (CutTheNet: the 32-0 game's moment); the button on is there all along
  if (run.status === 'won') inner = <EndCard tone="champ" eyebrow={inField ? 'National Championship' : 'NIT'} title={inField ? 'National champions' : 'NIT champions'} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${cur.opponent}`}>{inField && <CutTheNet team={v.team} color={onDark(v.team)} who={v.userName} live={live} />}</EndCard>
  else if (run.status === 'out') inner = <EndCard tone="out" eyebrow="Season over" title={inField ? (cur.round === 'National Championship' ? 'Lost the title game' : `Out in the ${cur.round}`) : 'Out of the NIT'} line={`${cur.mySc}–${cur.oppSc}${otTag(cur)} vs ${cur.oppSeed ? `No. ${cur.oppSeed} ` : ''}${cur.opponent}`} />
  else inner = !run.started || held || decided ? <Working label={inField ? 'The Tournament tips off' : 'The NIT'} ms={500} /> : <LiveGame key={run.gameIdx} v={v} g={cur} onDone={run.done} next={games[run.gameIdx + 1] ?? null} {...sp} />
  const ri = NCAA_ROUNDS.indexOf(cur?.round)
  return (
    <SimGrid rail={<>
      {cta}
      {run.started && run.shown.length > 0 && <GameList title={inField ? 'Tournament games' : 'NIT games'} rows={run.shown.map((g, i) => gameRow(g, v, i))} />}
    </>}>
      <SectionHead end={<span className="col-sub">{inField ? `No. ${p.seed} seed · ${p.region}` : `NIT · No. ${v.c.nit?.seed} seed`}</span>}>{inField ? 'NCAA Tournament' : 'The NIT'}</SectionHead>
      {inField && <PlayoffPath steps={runSteps(STRIP_STAGES, games, run.gameIdx, run.status === 'won' ? 'won' : run.status, false, 'National Championship')} />}
      {inner}
      {run.ended ? whole : inField && run.started && (
        <section className="sk-sec"><SectionHead small count="68">The bracket</SectionHead><NcaaBracket v={v} roundAt={ri} scoresAt={ri - 1} /></section>
      )}
    </SimGrid>
  )
}

// ── THE WOODEN AWARD: the ceremony (College.jsx VoteCeremony), the awards, the All-America teams ──
const WOODEN = { title: 'The John R. Wooden Award', city: 'Los Angeles', sub: 'National player of the year', call: 'The five finalists, in Los Angeles for the presentation.', goesTo: 'The Wooden Award goes to', none: 'No Wooden Award vote this season.', missed: 'did not receive a Wooden vote.' }
function awardRows(v, userName, wooden = false) {
  const a = v.c.awards ?? {}
  const who = x => (x?.isUser ? userName : x ? `${x.name}, ${v.school(x.team)}` : '–')
  const rows = []
  const h = a.wooden
  if (wooden && h?.winner) rows.push({ name: 'Wooden Award', state: h.userWon ? 'WINNER' : h.userFinalist ? 'FINALIST' : h.userPlace ? `${ordinal(h.userPlace).toUpperCase()} IN THE VOTE` : null, won: !!h.userWon, sub: h.userWon ? null : `Won by ${who(h.winner)}` })
  for (const k of ['naismith', 'posAward', 'dpoy', 'freshman', 'mop']) {
    const x = a[k]
    if (!x?.winner) continue
    if (k === 'freshman' && v.c.user?.year !== 'FR') continue
    rows.push({ name: x.award, state: x.userWon ? 'WINNER' : x.userFinalist && k !== 'mop' ? 'FINALIST' : null, won: !!x.userWon, sub: x.userWon ? null : `Won by ${who(x.winner)}` })
  }
  rows.push({ name: 'All-American', state: a.allAmerica?.user ? `${a.allAmerica.user.toUpperCase()} TEAM` : null, won: a.allAmerica?.user === 'first' })
  const ac = a.allConference
  if (ac) rows.push({ name: `All-${ac.conf ?? v.conf?.short ?? 'Conference'}`, state: ac.user ? `${ac.user.toUpperCase()} TEAM` : null, won: ac.user === 'first' })
  if (a.confPOY?.winner) rows.push({ name: a.confPOY.award, state: a.confPOY.userWon ? 'WINNER' : null, won: !!a.confPOY.userWon, sub: a.confPOY.userWon ? null : `Won by ${who(a.confPOY.winner)}` })
  return rows
}
function AllAmerica({ v, userName }) {
  const aa = v.c.awards?.allAmerica
  if (!aa) return null
  return (
    <section className="sk-sec">
      <SectionHead small end={<span className="col-sub">Three teams of five</span>}>All-America</SectionHead>
      {[['First team', aa.first], ['Second team', aa.second], ['Third team', aa.third]].map(([label, list]) => (
        <div key={label} className="col-aa-team">
          <span className="bap-eyebrow">{label}</span>
          <div className="bap-list">
            {(list ?? []).map(x => (
              <div key={`${x.name}|${x.team}`} className={`bap-row bap-row--stripe col-aa-row${x.isUser ? ' is-me' : ''}`}>
                <Logo v={v} short={x.team} size={22} />
                <span className="bap-row-main"><span className="col-aa-name">{x.isUser ? <NameTag name={userName} self /> : x.name}</span><span className="bap-row-sub">{x.pos} · {v.school(x.team)}</span></span>
                <span className="col-aa-line">{x.line}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
function AwardsPage({ v, userName, userYear, photoOf, live, onNext }) {
  const [done, setDone] = useState(false)
  const rows = awardRows(v, userName)
  return (
    <SimGrid rail={<>
      {done && <ActionBar><PrimaryButton onClick={onNext}>Draft stock</PrimaryButton></ActionBar>}
      {done && <HonorList title="Awards" sub={userName} rows={rows} />}
    </>}>
      <SectionHead>The Wooden Award</SectionHead>
      <VoteCeremony h={v.c.awards?.wooden} v={v} head={WOODEN} userName={userName} userYear={userYear} live={live} onDone={() => setDone(true)}
        photoOf={f => photoOf?.(f.name, f.team) ?? noPhotoName(f.name, 'cbb', f.team)} />
      {done && <AllAmerica v={v} userName={userName} />}
    </SimGrid>
  )
}

// ── NBA DRAFT STOCK: the scouting report ────────────────────────────────────
const SCOUT = {
  jumpShot: ['Shoots it off the catch and off the dribble; defenses can\'t go under', 'Defenses will sag off him until the jumper falls'],
  finishing: ['Finishes through contact and with either hand at the rim', 'Has trouble finishing over length'],
  passing: ['Sees the weak side and delivers on time', 'Looks for his own shot first'],
  handles: ['Gets to his spots against pressure', 'A loose handle against ball pressure'],
  perimeterDefense: ['Guards the other team\'s best perimeter scorer', 'Gets beaten off the dribble'],
  interiorDefense: ['Protects the rim without fouling', 'Gives ground in the post and is late as the helper'],
  rebounding: ['Rebounds out of his area on both ends', 'Gets pushed off the glass'],
  playmaking: ['A hub at the elbow: the offense can run through him', 'The ball stops when it goes into him'],
  speed: ['Pushes the pace and beats his man down the floor', 'A step slow in transition'],
  bounce: ['An above-the-rim athlete', 'Plays below the rim'],
  size: ['Positional size and length the league looks for', 'Undersized for his position at the next level'],
  basketballIQ: ['Makes the right read; rarely forces one', 'Shot selection and decisions come and go'],
  clutch: ['Wants the last shot and has made it', 'Scouts want to see him take over late'],
}
function scouting(r, v, attrMap) {
  const u = v.c.user ?? {}
  const attrs = u.attrs ?? {}
  const rows = (u.types ?? Object.keys(attrs)).filter(t => attrs[t] != null && SCOUT[t]).map(t => ({ t, val: attrs[t] })).sort((a, b) => b.val - a.val)
  const lab = x => `${String(attrMap?.[x.t]?.label ?? x.t).toUpperCase()} · ${valToGrade(x.val)}`
  const like = [], ask = []
  const strong = rows.filter(x => x.val >= 8).slice(0, 3)
  for (const x of strong.length ? strong : rows.slice(0, 1)) like.push({ k: lab(x), text: SCOUT[x.t][0] })
  for (const x of rows.filter(x => x.val <= 6).reverse().slice(0, 2)) ask.push({ k: lab(x), text: SCOUT[x.t][1] })
  const t = v.c.totals?.full ?? {}
  if (r.role === 'bench') ask.push({ k: 'TAPE', text: 'A year off the bench: there is little tape to grade' })
  else {
    if ((t.ppg ?? 0) >= 18) like.push({ k: 'PRODUCTION', text: `${f1(t.ppg)} points a game on ${f1(t.fgPct)}% shooting` })
    else if ((t.rpg ?? 0) >= 9) like.push({ k: 'PRODUCTION', text: `${f1(t.rpg)} rebounds a game` })
    else if ((t.apg ?? 0) >= 6) like.push({ k: 'PRODUCTION', text: `${f1(t.apg)} assists a game` })
    if ((t.topg ?? 0) >= 3.2) ask.push({ k: 'TURNOVERS', text: `${f1(t.topg)} turnovers a game` })
    if ((t.tpPct ?? 100) < 31 && (t.tpa ?? 0) >= 80) ask.push({ k: 'SHOOTING', text: `${f1(t.tpPct)}% from three` })
    if ((t.ftPct ?? 100) < 65 && (t.fta ?? 0) >= 80) ask.push({ k: 'FREE THROWS', text: `${f1(t.ftPct)}% at the line` })
  }
  const ranked = [...v.reg, ...v.post].filter(g => g.meta?.oppRank)
  const rw = ranked.filter(g => g.won).length, rl = ranked.length - rw
  if (ranked.length >= 3 && rw > rl) like.push({ k: 'BIG GAMES', text: `${rw}-${rl} against ranked opponents` })
  if (ranked.length >= 4 && rw < rl) ask.push({ k: 'BIG GAMES', text: `${rw}-${rl} against ranked opponents` })
  const a = v.c.awards ?? {}
  if (a.wooden?.userWon) like.push({ k: 'HARDWARE', text: 'Wooden Award winner' })
  else if (a.wooden?.userFinalist) like.push({ k: 'HARDWARE', text: 'Wooden Award finalist' })
  else if (a.allAmerica?.user) like.push({ k: 'HARDWARE', text: `${a.allAmerica.user.charAt(0).toUpperCase() + a.allAmerica.user.slice(1)}-team All-American` })
  if (u.year === 'FR' && r.role !== 'bench') like.push({ k: 'AGE', text: 'A freshman: teams draft what he will be at 23' })
  if (u.year === 'SR') ask.push({ k: 'AGE', text: 'A senior: older than the players drafted around him' })
  if (v.team.tier && v.team.tier !== 'HIGH') ask.push({ k: 'COMPETITION', text: `Did it in the ${v.conf?.short ?? 'league'}, not against a power-conference schedule` })
  if (!ask.length) ask.push({ k: 'CLEAN REPORT', text: 'Scouts had to look hard for a hole in his game' })
  return { like: like.slice(0, 5), ask: ask.slice(0, 4) }
}
const TIER_SHORT = { top5: 'TOP 5', lottery: 'LOTTERY', r1: 'RD 1', r2: 'RD 2', udfa: 'UDFA' }
const TRACK = [['top5', 'TOP 5'], ['lottery', 'LOTTERY'], ['r1', 'RD 1'], ['r2', 'RD 2'], ['udfa', 'UDFA']]
function DraftPage({ r, v, pos, userName, userYear, attrMap, onNext }) {
  const d = v.c.draft
  const cta = <ActionBar><PrimaryButton onClick={onNext}>Final report</PrimaryButton></ActionBar>
  if (!d) return <SimGrid rail={cta}><SectionHead>NBA Draft stock</SectionHead><p className="col-note">No draft projection this season.</p></SimGrid>
  const pick = pickOf(d)
  const notes = scouting(r, v, attrMap)
  const big = pos === 'big'
  const row = (x, k, gap = false) => ({ key: `${k}${gap ? 'g' : ''}`, gap, rank: k, me: !!x.isUser, short: x.team, name: x.isUser ? <NameTag name={userName} self /> : x.name, sub: `${v.school(x.team)}${x.year ? ` · ${x.year}` : ''}`, c1: f1(x.ppg), c2: f1(big ? x.rpg : x.apg), proj: TIER_SHORT[x.tier] ?? '–' })
  const rows = (d.board ?? []).map((x, i) => row(x.isUser ? { ...x, name: userName, year: userYear ?? x.year } : x, i + 1))
  const mine = { name: userName, team: v.team.short, year: userYear ?? d.year, isUser: true, tier: d.tier, ppg: v.c.totals?.throughConf?.ppg, rpg: v.c.totals?.throughConf?.rpg, apg: v.c.totals?.throughConf?.apg }
  if (d.boardRank > rows.length) rows.push(row(mine, d.boardRank, true))
  return (
    <SimGrid rail={cta}>
      <DraftStock v={v} title="NBA Draft stock"
        who={`${userName} · ${CBB_POS[pos].name} · ${v.school(v.team.short)}${userYear ? ` · ${userYear}` : ''}`}
        headline={d.label}
        proj={`${pick ? projText(d) : 'Not projected to be drafted'}${d.note ? ` · ${d.note}` : ''}`}
        track={TRACK.map(([k, label]) => ({ label, on: d.tier === k }))}
        nums={[[d.boardRank ? `No. ${d.boardRank}` : '–', `${CBB_POS[pos].group}${d.boardOf ? ` · of ${d.boardOf}` : ''}`], [d.overall ? `No. ${d.overall}` : 'NR', 'Mock draft'], [r.ovr, 'College OVR']]}
        notes={notes}
        board={{ group: CBB_POS[pos].group, cols: ['PPG', big ? 'RPG' : 'APG'], rows }} />
    </SimGrid>
  )
}

// ── FINAL REPORT ────────────────────────────────────────────────────────────
function FinalPage({ r, v, pos, build, types, attrMap, archetype, userName, rewards, endActions, seasonNote, onDraft, onAgain, onReturn, onTransfer, nextNote = null }) {
  const c = v.c
  const full = c.totals?.full
  const rows = rowsOf(build, types, attrMap)
  const [sharing, setSharing] = useState(false)
  const deep = ['Sweet 16', 'Elite Eight', 'Final Four', 'National Championship'].includes(c.ncaa?.exit)
  const best = r.bestGame
  const honors = awardRows(v, userName, true).filter(x => x.state)
  const shareCard = useMemo(() => ({
    sport: 'bucket', name: userName || 'Guest',
    tag: [CBB_POS[pos].name.toUpperCase(), 'COLLEGE BASKETBALL'].join('  ·  '),
    hero: { value: r.ovr ?? '–', label: 'OVR' },
    sub: archetype && !/remaining$/.test(archetype) ? archetype : null,
    record: v.record, headline: v.headline.toUpperCase().replace(/ — /, ' · '),
    tier: v.champs ? 'champ' : c.ncaa?.seed ? 'playoffs' : 'miss',
    ribbons: [v.champs && 'NATIONAL CHAMPS', !v.champs && deep && finishOf(r).toUpperCase(), c.awards?.wooden?.userWon && 'WOODEN AWARD'].filter(Boolean),
    team: { name: v.team.school ?? v.team.name, short: v.team.short, color: v.team.color, color2: v.team.color2, logo: cbbLogo(v.team.short) },
    stats: [[f1(full?.ppg), 'PPG'], [f1(full?.rpg), 'RPG'], [f1(full?.apg), 'APG']].map(([x, k]) => ({ v: x, k })),
    chips: build && types ? types.filter(t => build[t]).map(t => ({ label: attrMap?.[t]?.label ?? t, name: build[t]?.qbFull || build[t]?.qb, photo: build[t]?.photo, val: build[t].val })) : [],
  }), [r, v, c, pos, userName, archetype, rows.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = c.draft
  const school = v.school(v.team.short)
  const lastPost = v.post[v.post.length - 1]
  const tone = v.champs || c.nit?.won ? 'champ' : c.ncaa?.seed || c.nit ? 'out' : 'miss'
  const ways = endActions ? [] : [
    onDraft && { key: 'draft', label: 'Enter the NBA Draft', onClick: () => { sfx('tap'); onDraft() }, main: true },
    onReturn && { key: 'return', label: 'Return', sub: school, onClick: () => { sfx('tap'); onReturn() }, main: !onDraft },
    onTransfer && { key: 'transfer', label: 'Transfer', onClick: () => { sfx('tap'); onTransfer() } },
    { key: 'again', label: 'New build', onClick: () => { sfx('tap'); onAgain?.() }, main: !onDraft && !onReturn },
  ].filter(Boolean)
  const note = [nextNote, d ? `Draft stock: ${projText(d)}.` : null].filter(Boolean).join(' ')
  return (
    <>
      <CollegeFinal tone={tone} eyebrow={[school, `${v.record} season`, seasonNote].filter(Boolean).join(' · ')} title={v.headline.replace(/ — /, ' · ')}
        line={[c.confChamp ? `${v.conf?.short ?? 'Conference'} Tournament champions` : c.confRegChamp ? `${v.conf?.short ?? 'Conference'} champions` : null, lastPost ? `${lastPost.won ? 'W' : 'L'} ${lastPost.mySc}–${lastPost.oppSc}${otTag(lastPost)} vs ${lastPost.opponent}` : null].filter(Boolean).join(' · ') || null}
        record={v.record} ovr={r.ovr} note={endActions ? null : note || null} ways={ways} endActions={endActions} onShare={() => { sfx('tap'); setSharing(true) }} promo={!IS_APP}
        rail={<>
          <HonorList title="Honors" sub={userName} rows={honors} />
          {rows.length > 0 && (
            <section className="sk-sec">
              <SectionHead small>The build</SectionHead>
              <OvrPlate size="md" ovr={r.ovr} pos={CBB_POS[pos]?.name} title={archetype} />
              <BuildRows rows={rows} />
            </section>
          )}
        </>}>
        {/* the result first, then what the season earned */}
        {rewards && <SeasonRewards result={r} />}
        <SeasonLine color={onDark(v.team)} lead={1} rowLabel="Per game" per={6} sub={`${userName} · ${v.post.length ? 'With the postseason' : 'Full season'}`} line={statLine(full)} more={statMore(full)} />
        {v.post.length > 0 && <GameList title="Postseason" rows={v.post.map((g, i) => gameRow(g, v, i))} />}
        <PollChart ranks={v.ranks} final every={4} short={pollShort} />
        <BoxLog games={[...v.reg, ...v.post]} totals={full} sub={`${userName} · Every game`} />
        {best && <GameList title="Best game" rows={[{ ...gameRow(best, v, 0), key: 'best', when: best.meta?.date ?? `GM ${best.g}` }]} />}
      </CollegeFinal>
      {sharing && <SeasonShareSheet card={shareCard} onClose={() => setSharing(false)} />}
    </>
  )
}

// ── the page ────────────────────────────────────────────────────────────────
const PAGES = ['pre', 'reg', 'conf', 'sel', 'post', 'awards', 'draft', 'final']
const STAGE_WORD = { pre: 'Start', reg: 'Season', conf: 'Conf tourney', sel: 'Selection', post: 'Tournament', awards: 'Wooden', draft: 'Draft', final: 'Report' }
export default function CBBSimPage({ result: r, pos, userName, teams, archetype, build = null, types = null, attrMap = null, nav = null, photoOf = null,
  stage: stageIn = 'pre', onStage, onAgain, onDraft = null, onReturn = null, onTransfer = null, nextNote = null, onHome, endActions = null, roleNote = null, seasonNote = null, userYear = null, season = null, rewards = true, moments = null }) {
  const v = useMemo(() => ({ ...view(r, teams), userName }), [r, teams, userName])
  const pages = useMemo(() => (build ? PAGES : PAGES.slice(1)), [build])
  const start = () => { const id = typeof stageIn === 'string' && pages.includes(stageIn) ? stageIn : pages[0]; return id }
  const [page, setPage] = useState(start)
  // (a page that came up from its button plays live; one opened from a save shows as played. A Career's first look
  // at a season starts on the regular season, live)
  const [fresh, setFresh] = useState(() => (typeof stageIn !== 'string' && pages[0] === 'reg' ? 'reg' : null))
  const [gamesShown, setGamesShown] = useState(page === 'reg' ? 0 : v.reg.length)
  const tapGuard = useTapGuard()
  const idx = pages.indexOf(page)
  useRailOn(page)
  const season_ = season ?? r.year ?? 2026
  const go = id => {
    tapGuard.mark()
    document.querySelector('.simp-page')?.scrollTo({ top: 0, behavior: 'instant' })
    window.scrollTo({ top: 0, behavior: 'instant' })
    sfx('tap')
    // (the regular season is saved as seen only once it has played out, below: a page left or reloaded part of the way
    // through plays it again from its button instead of opening on every game at once. Player report 2026-12-10)
    setFresh(id); setPage(id); if (id !== 'reg') onStage?.(id)
  }
  useEffect(() => { if (page === 'reg' && gamesShown >= v.reg.length) onStage?.('reg') }, [page, gamesShown]) // eslint-disable-line react-hooks/exhaustive-deps
  const late = page === 'awards' || page === 'draft' || page === 'final' || page === 'post' || page === 'sel'
  const apNow = page === 'pre' ? v.ranks[0]?.ap
    : page === 'reg' ? (() => { const sh = v.reg.slice(0, gamesShown); const day = sh.length ? sh[sh.length - 1].meta?.day ?? 0 : -1; const ps = (v.c.ap ?? []).filter(p => p.day <= day && !/^final/i.test(p.label)); return ps[ps.length - 1]?.myRank ?? null })()
    : late ? v.finalRank : v.ranks[v.ranks.length - 2]?.ap
  const apLine = apNow ? `${late ? 'Final AP' : 'AP'} No. ${apNow}` : null
  const confShort = v.conf?.short ?? ''
  const team = v.team
  const who = page === 'pre' ? [seasonNote, team.arena ? (CLEAN ? team.city : `${team.arena}${team.city ? `, ${team.city}` : ''}`) : null].filter(Boolean).join(' · ') : [userName, CBB_POS[pos].name, roleNote ?? archetype ?? r.archetype].filter(Boolean).join(' · ')
  const plate = <OvrPlate ovr={r.ovr} pos={CBB_POS[pos]?.name} title={archetype ?? r.archetype} />

  let el
  if (page === 'pre') el = <PrePage r={r} pos={pos} build={build} types={types} attrMap={attrMap} archetype={archetype} team={team} onNext={() => go('reg')} />
  else if (page === 'reg') el = <RegPage key="reg" r={r} v={v} userName={userName} live={fresh === 'reg'} onNext={() => go('conf')} onGames={setGamesShown} plate={plate} moments={moments} />
  else if (page === 'conf') el = <ConfPage key="conf" v={v} live={fresh === 'conf'} onNext={() => go('sel')} moments={moments} />
  else if (page === 'sel') el = <SelPage v={v} onNext={() => go('post')} />
  else if (page === 'post') el = <PostPage key="post" v={v} live={fresh === 'post'} onNext={() => go('awards')} moments={moments} />
  else if (page === 'awards') el = <AwardsPage key="awards" v={v} userName={userName} userYear={userYear} photoOf={photoOf} live={fresh === 'awards'} onNext={() => go('draft')} />
  else if (page === 'draft') el = <DraftPage r={r} v={v} pos={pos} userName={userName} userYear={userYear} attrMap={attrMap} onNext={() => go('final')} />
  else el = <FinalPage r={r} v={v} pos={pos} build={build} types={types} attrMap={attrMap} archetype={archetype ?? r.archetype} userName={userName} rewards={rewards} endActions={endActions} seasonNote={seasonNote} onDraft={onDraft} onAgain={onAgain} onReturn={onReturn} onTransfer={onTransfer} nextNote={nextNote} />

  const words = pages.map(p => (p === 'post' ? (v.c.ncaa?.seed ? 'NCAA' : v.c.nit ? 'NIT' : 'Tournament') : STAGE_WORD[p]))
  return (
    <CollegeFrame v={v} stage={page} brand={`College Basketball · ${season_}-${String(season_ + 1).slice(2)} season`} sandbox={!!r.sandbox} nav={nav} onHome={onHome}
      stages={words} at={idx} champ={v.champs && late} footer="cbb"
      onBack={page === 'awards' || page === 'draft' ? () => { const to = pages[idx - 1]; setFresh(null); setPage(to); onStage?.(to) } : null}
      eyebrow={[confShort, apLine].filter(Boolean).join(' · ')} role={who}
      grades={[['OFF', team.off], ['DEF', team.def]].filter(x => x[1] != null).map(([k, val]) => [k, offDefGrade(val)])}
      onClickCapture={tapGuard.onClickCapture}>
      {el}
    </CollegeFrame>
  )
}
