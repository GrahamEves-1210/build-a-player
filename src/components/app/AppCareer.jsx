import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import { clubWord } from '../../lib/clubWord'
import { LegacyIco, withLegacy } from './GainIcons'
import AsgBox from './AsgBox'
import { noPhotoName, noPhoto, photoOr } from '../../lib/noPhoto'
import { seeded } from '../../lib/rng'
import { playoffWeather } from '../../utils/simulation'
import { createPortal } from 'react-dom'
import {
  POS_LABEL, POS_NAME, POS_ATTR, OFFENSE_POS, pastCareers, syncPastCareers, saveCareer, clearCareer, stockOf, answerInterview, setupInterviews, runDraft,
  startSeason, resumeSeason, advanceWeek, chooseMoment, resolveInjury, hotHand, canHotHand, hotHandOn, hotGames, finishRegular, playoffRound, bookSeason, recordCombine, skipCombine, spendDev, demandTrade, nextSeason,
  OFF_STEPS, backupShare, offStep, campDrill, CAMP_LEGACY, dbSpot, dlSpot, dlSpotLabel, olSpot, OL_SPOT_NAME, combinePos, lineup, depthChart, gradeOf, gradeOfOvr, ovrGradeVal, SPORT, sportOf,
  openTalks, ask, closeTalks, acceptTalks, ASKS, askOdds, leverageOf, canPushMoney,
  retire, canRetire, mustRetire, careerTotals, legacyOf, ALL_TIME, STAT_LABEL, HEADLINE_STATS, EXTRA_STATS, AWARD_NAME, awardWord, awardTitle, careerRecordsFor, seasonRecordsFor, retireReason, goalsFor, stockText, pickText, loadSlots, maxedTrait, trainWindow, ladderNote, specialtyNote, specialtyOf, GOAL_POINT_AT, canUpgrade, upgradeCost, trainable, vetWork, bodyWork, canBodyWork, bodyCost, bodyMaxed, BODY_MAX, upgradeBlock, legacyExtras,
  compsFor, seasonScore, unretire, canUnretire, comebackYear, COMEBACK_SEASONS, inTeamColors, captainOf, roundOdds, playoffGame, playoffPlan, gameCast,
  jerseyOf, numberRule, takenNumbers, numberClash, canChangeNumber, setNumber,
  GAMES_MODES, gamesMode, setGamesMode, legacyTiers, ensureSport, sportReady, careerBody, bodyText,
  byeNow, byeRest, byeTrain, byeDrill, byeHurt, byeTraits, byeTarget, stepCost, weekOfGame, seasonWeeks, BYE_REST, hoopSpot, hoopSpotOf, spotMove, answerSpotMove,
  breakNow, januaryNow, januaryOffers, attrOf, dbOvrOf, defCareer,
  canDeadlineTrade, deadlineTrade, deadlineGame, teamRecord, loadDraftClass, draftCall, SKIP_TALK, talkSkipped, raceNow, racePos, raceAward, pressFor, answerPress, pressSaid, ensureLore, loreReady, moneyText, earningsText, allTimeFor, eraHasFor, isEraClubName, eraWx, eraWords, clubCode, awardLabel, analyticsFor, bestsFor, seasonRecord, figureBuild } from '../../lib/career'
import { RACE_SHORT, RACE_NAME, RACE_AWARDS } from '../../lib/careerAwards'
import { HOOP_SPOTS, HOOP_SPOT_NAME, hoopGroupOf } from '../../lib/hoopSpot'
import { GAME_LINE } from '../../lib/seasonDirector'
import { GAMES, pickPlayoffGame } from '../../lib/minigames'
import { GamesSwitch as MomentsModes, LeadersBoard } from '../simFlow'
import MiniGame from './MiniGame'
import MiniGameSimple from './MiniGameSimple'
import { SIMPLE_GAMES } from '../../lib/minigamesSimple'
import PlayerComp from './PlayerComp'
import { valToGrade, nflHeadshot } from '../../utils/simulation'
import { sfx, haptic, victory } from '../../lib/juice'
import { SkCards } from './Skeleton'
import { useProgress, spendBoost } from '../../lib/progress'
import { MomentCard, NowCard, RecordOverlay, HonorOverlay } from './AppSeasonPlus'
import { GoatMoment, useGoatWin } from './GoatTrophy'
import { careerSnap } from '../../lib/goatSnap'
import Silhouette from '../Silhouette'
import { getUsername } from '../../lib/discord'
import { romanOf } from '../../lib/mg/kit'
import { sellsHere, onStorefront } from '../../lib/storefront'
import { IS_APP } from '../../lib/platform'
import { IconClose, IconArrow, IconFlame, IconTrophy, IconStar, IconCrown, IconMedal, IconRing, IconCheck, IconShield, IconHelmet, IconSpin, IconCaret, IconGear } from './icons'
import './career-legacy.css'
import './career-era-look.css'
import './ovh-modes.css'
import { usePhoneFit, scrollFitTop } from './ovh-modes/fit'
import { Foot, FootSlot, useFootSlot } from './ovh-modes/Foot'
import ModeSheet from './ovh-modes/ModeSheet'
import SubSeg from './ovh-modes/SubSeg'
import { runEnd } from '../../lib/careerPath'
import { CAREER_HUB_V2, MAP_ON } from '../../lib/careerPathLive'   // (Career's path: the map and its flow, and the hub's new pieces)
import { PathSeason, PathRoad, PathLead, WrapIf } from './CareerPath'
import { CFB_LIVE } from '../../lib/cfbLive'
import { CBB_LIVE } from '../../lib/cbbLive'
import { HS_LIVE } from '../../lib/hsLive'   // (HIGH SCHOOL, the third start: his school named on the new-career form)
import { newSchool, cleanSchoolName, schoolName, schoolTitle, typeSchoolName, cleanMascot, typeMascot, readLogoFile, logoColors } from '../../lib/hsSchool'
import HSLogo from '../hs/HSLogo'
import { hsLine } from '../../lib/hs/recruit'
import { hasEras, isCustomEra, eraMeta } from '../../lib/eraMeta'
import EraPick, { PoolSheet, poolChoices, RosterMenu } from './EraPick'   // (a new career's era, its roster files, and the build's pool)
import { careerEraReady, ensureCareerEra, eraMissing, eraLabel, eraSeasonOver, seriesLen, twoWide, oldEraSeason, hofLine, dealTotalText } from '../../lib/career'
import { eraInSeason, hasEraTimeline } from '../../lib/eraTimeline'
import { EraBriefing, EraYear, EraHistory } from './CareerEraLeague'   // (an old era's league around him: lib/eraTimeline.js)
import { loadRoster } from '../../lib/customRosters'
// A career in another era (lib/era.js): its league is its own download, so a screen that shows one waits for it the
// way soccer's waits for its sport. ready: it's in (or there's nothing to load); failed: it was asked for and didn't come
function useCareerEra(c) {
  const [, bump] = useState(0)
  const [failed, setFailed] = useState(false)
  const ready = !c || careerEraReady(c)
  useEffect(() => {
    if (ready) return
    let off = false
    setFailed(false)
    ensureCareerEra(c).then(() => { if (!off) { if (!careerEraReady(c)) setFailed(true); bump(x => x + 1) } }, () => { if (!off) setFailed(true) })
    return () => { off = true }
  }, [c?.era, c?.sport, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ready, failed: !ready && failed, retry: () => { setFailed(false); ensureCareerEra(c).then(() => { if (!careerEraReady(c)) setFailed(true); bump(x => x + 1) }, () => setFailed(true)) } }
}
// the era on a card's line: the decade, or the roster file's name
const eraWord = c => {
  if (!c?.era || c.era === 'now') return null
  if (!isCustomEra(c.era)) return `the ${c.era}`
  let E = null
  try { E = eraMissing(c) ? null : eraLabel(c) } catch {}
  return E?.name ?? 'custom roster'
}
// A career whose league can't be shown: a roster file this device doesn't have (a save from another device), or an
// era that didn't load. A plain card and the way on, never a crash.
function EraGate({ c, missing, onRetry, onExit, setCareer }) {
  const [imp, setImp] = useState(false)
  const [note, setNote] = useState(null)
  const S = SPORT[c.sport] ?? SPORT.nfl
  // the file brought in: it has to be the league he plays in (his club is in it), then the career runs on it
  const use = id => {
    if (!id) return
    const r = loadRoster(id)
    if (c.team && !r?.teams.some(t => t.id === c.team)) { setNote(`That file has no ${c.team}. Import the roster this career was started on.`); sfx('deny'); return }
    setCareer({ ...c, era: `custom:${id}` })
  }
  return (
    <div className={`ag-screen ${S.screen} cr`}>
      <div className="ag-screen-head">
        <div><h1 className="ag-h1">{c.name}</h1></div>
        <button className="ag-round-btn" onClick={onExit} aria-label="Home"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        <div className="cr-slot cr-slot--ask">
          <p>{missing ? 'This career\'s roster file isn\'t here. Import it to continue.' : 'Couldn\'t load this career\'s league. Try again.'}</p>
          {note && <p className="cr-era-note">{note}</p>}
          <div className="cr-slot-acts">
            <button className="ag-btn ag-btn--ghost" onClick={onExit}>BACK</button>
            {missing ? <button className="ag-btn ag-btn--gold" onClick={() => { setImp(true); setNote(null); sfx('tap') }}>IMPORT THE ROSTER</button> : <button className="ag-btn ag-btn--gold" onClick={onRetry}>TRY AGAIN</button>}
          </div>
        </div>
      </div>
      {imp && <RosterMenu S={S} view0="import" cur={c.era} builtIn={eraMeta(c.sport, 'now')} onPick={use} onChange={() => {}} onClose={() => setImp(false)} />}
    </div>
  )
}
import { aswOpen } from '../../lib/allStarBreak'
import { isTwoWay, TW_LABEL, TW_NAME, TW_DB_ONLY, defLine } from '../../lib/twoWay'
// ALL-STAR SATURDAY (basketball): the 3-Point and Slam Dunk Contests at the break, their own screens and their engines
const AllStarSaturday = lazy(() => import('./CareerAllStar'))
const HoopShelf = lazy(() => import('./CareerTrophies').then(m => ({ default: m.HoopShelf })))   // (basketball's trophy shelf)
const AllStarResult = lazy(() => import('./CareerAllStar').then(m => ({ default: m.AllStarResult })))
// START IN COLLEGE: the college phase and College Football's data load only for a career that's in it
const CareerCollege = lazy(() => import('../cfb/CareerCollege'))
const CareerCollegeHoops = lazy(() => import('../cbb/CareerCollegeHoops'))   // (basketball's: College Basketball's data, guard and big)
// HIGH SCHOOL (owner 12-18): his two seasons, the offers and Signing Day, both sports on one screen, loaded only for a career in it
const CareerHighSchool = lazy(() => import('../hs/CareerHighSchool'))
const COLLEGE_POS = ['qb', 'wr', 'rb', 'te', 'dl', 'lb', 'db']   // the positions College Football has rosters for
const CLASS_WORD = { FR: 'Freshman', SO: 'Sophomore' }
import { seasonAnalytics, careerBests, TIER_WORD } from '../../lib/careerStats'
import { Scramble } from './MotionText'
import { careerFace, careerFaceUrl, careerKit, careerColor, careerShirt, careerFacePos, careerMix, newCareerFace, soccerShirt } from '../../lib/careerFace'
// his face's creator (Franchise's): loaded only when a name step or the face editor opens
const FacePick = lazy(() => import('../franchise2/FacePick'))

// CAREER (football and basketball): the intro, the draft, the hub where a
// career is played (your model and traits, the season, the player, the team,
// the record so far) and the legacy screen. The engine is lib/career.js; what
// differs by sport comes from its SPORT table.

const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)   // rounded like the letter (valToGrade)
// the last name (a suffix rides along: Harrison Jr.)
const nick = name => { if (globalThis.__appSafe && isEraClubName(name)) return name; const w = (name || '').split(' '); return w.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w[w.length - 1]) ? w.slice(-2).join(' ') : w[w.length - 1] }
const money = n => `$${n}M`
// (a Career in another era prints its money in that year's dollars: lib/career.js moneyText; today's the same "$9.5M")
const cash = (c, n) => moneyText(c, n)
// soccer's helpers live in lib/careerSoccer.js (loaded only for soccer); these reach them once it's in
const sx = () => SPORT.soccer?.x ?? {}
const wageText = (n, short) => sx().wageText(n, short), soccerCur = short => sx().soccerCur(short), nationName = n => sx().nationName?.(n) ?? n, nationFlag = n => sx().nationFlag(n)
const theNation = n => sx().theNation?.(n) ?? nationName(n)
const signAcademy = (c, o) => sx().signAcademy(c, o), soccerRole = c => sx().role(c), rememberNation = n => sx().rememberNation?.(n), lastNation = () => sx().lastNation?.()
// a sport whose module loads on its own (soccer): the screen waits for it
// (and for the sport's team lore, its own small download: what each team's writers ask him, lib/careerPress.js)
function useSport(sport) {
  const [, bump] = useState(0)
  const ready = sportReady(sport) && loreReady(sport)
  useEffect(() => { if (!ready) (sportReady(sport) ? ensureLore(sport) : ensureSport(sport)).then(() => bump(n => n + 1)) }, [sport, ready])
  return ready
}
// a contract's pay in the sport's own words: football and basketball a year in dollars, soccer a week in pounds or euros
const pay = (c, n, short = c?.team) => (c?.sport === 'soccer' ? wageText(n, short) : `${cash(c, n)} a year`)
// (soccer's money is kept in euros and shown in his club's currency, pounds in the Premier League, at one rate:
// the weekly wage, a deal's total, a fee and what he's earned all go through lib/careerSoccer.js feeText / wageText)
const feeText = (n, short) => sx().feeText(n, short)
const earned = (c, n) => (c?.sport === 'soccer' ? feeText(n, c.team) : c?.era ? earningsText(c) : money(n))
// a season on a card: football's and basketball's year, soccer's 2026-27 (seasonOf, below)
const twoYear = S => !!S && (S.isSoccer || (S.isBucket && !!S.era && !S.era.custom))
// A career in the 60s or the 90s wears its decade on every Career screen (career-era-look.css): the root's class, and the
// season in the era's own type at the top of the hub. Today's careers and imported rosters: nothing.
const eraLook = c => (c?.era === '60s' || c?.era === '90s' ? ` cr-eralook cr-eralook--${c.era}` : '')
const seasonText = (c, y) => (c?.sport === 'soccer' || (c?.sport === 'bucket' && c?.era && !String(c.era).startsWith('custom')) ? seasonOf(y) : y)
// his frame in the sport's own units: feet, inches and pounds; a footballer's in centimetres and kilos
const cmOf = inches => Math.round(inches * 2.54), kgOf = lbs => Math.round(lbs * 0.45359)
const bodyLine = (c, sep = ', ') => { const b = careerBody(c); return !b ? null : c.sport === 'soccer' ? `${cmOf(b.height)} cm${sep}${kgOf(b.weight)} kg` : bodyText(b, sep) }
// a release clause's fee, € millions, where there is one (null: none). His deal's: the engine's releaseFee(c) when it
// has it (lib/careerSoccer.js), else the figure on the contract. The deal on the table's: talksRelease(c, t, asked)
// (with or without asking for the clause), else the figure on the talks
const clauseOf = x => x?.release ?? x?.releaseFee ?? x?.clause ?? null
const dealClause = c => sx().releaseFee?.(c) ?? clauseOf(c?.contract)
const talksClause = (c, t, asked = !!t?.noTrade) => sx().talksRelease?.(c, t, asked) ?? (asked ? clauseOf(t) : null)
// (a Spanish buy-out can run to a billion)
const clauseText = (fee, short) => (fee >= 1000 ? `${soccerCur(short)}${r1(fee / 1000)}bn` : feeText(fee, short))
const RUN_DATE = { month: 'short', day: 'numeric' }
// a roster photo: a full URL (or, in a football career saved before, the headshot id)
const photoSrc = p => (p ? (String(p).includes('/') ? p : nflHeadshot(p)) : null)
// (in the app a man with no photo wears his jersey, found by his name: lib/noPhoto.js; football and basketball)
const artLg = c => (c?.sport === 'bucket' ? 'nba' : c?.sport === 'nfl' || !c?.sport ? 'nfl' : null)
// (a man who came from another club, a signing or a trade: in the app's art he wears this club's jersey, by his name.
// His photo is his old team's, and Skattebo stood in New York blue among New Orleans' starters: audit 12-15)
const movedPic = (c, p, team) => (team == null && artLg(c) && !c?.era && p?.name && p.from && c?.team && p.from !== c.team ? noPhotoName(p.name, artLg(c), c.team) : null)
// (another era: the number the man wears that season, lib/era.js numberPool, in his club's colours of the day. By name
// alone the art finds no old-timer and draws a number from a hash: a 1967 left tackle in 18)
const eraPic = (c, p) => { if (!c?.era || !artLg(c) || !p?.name || p.you) return null; const S = sportOf(c), n = p.number ?? Object.values(S.pool ?? {}).flat().find(x => x.name === p.name)?.number; if (n == null) return null; const t = S.teamOf?.(p.team ?? c.team); return noPhoto({ number: n, team: null, position: p.pos ?? p.position, color: t?.color, color2: t?.color2 }, artLg(c)) }
const picOf = (c, p, team = null) => movedPic(c, p, team) ?? photoSrc(p?.photo) ?? eraPic(c, p) ?? (artLg(c) && p?.name ? noPhotoName(p.name, artLg(c), team === false || c?.era ? null : team ?? p.team ?? c?.team) : null)
const LEGACY_COLOR = { Starter: '#b9c4bd', Star: '#6FD23C', Superstar: '#b79bff', 'All-Time Great': '#f5dc8a', 'Squad Player': '#b9c4bd', 'World Class': '#b79bff', Legend: '#f5dc8a' }
export const legacyColor = c => LEGACY_COLOR[legacyOf(c).tier] ?? '#b9c4bd'
// his own drawn face (lib/careerFace.js), in his club's colour: never the account's avatar, never a real man's photo
// his team's mark behind his face (the logo's address: lib/appArt.js draws our badge in its place)
const teamMarkUrl = c => (c?.team ? (c.era ? sportOf(c).logo(c.team) : c.sport === 'bucket' ? `/logos/nba/${c.team}.png` : c.sport === 'soccer' ? `/logos/soccer/${c.team}.png` : c.sport === 'baseball' ? `/logos/mlb/${c.team}.png` : `/logos/${c.team}.png`) : null)
function CareerFace({ c, size = 34 }) {
  const url = careerFaceUrl(c, size <= 64)
  return (
    <span className="cr-me-face" style={{ width: size, height: size, borderColor: legacyColor(c), background: '#000' }}>
      {/* (owner 12-01: a black circle with his team's badge behind him) */}
      {teamMarkUrl(c) && <img className="cr-me-team" src={teamMarkUrl(c)} alt="" loading="lazy" aria-hidden="true" onError={e => { e.currentTarget.style.display = 'none' }} />}
      {url ? <img className="cr-me-pic" src={url} alt="" loading="lazy" /> : <span className="crl-init">{initials(c.name)}</span>}
    </span>
  )
}
// a trait's player: his photo (the chip's, else the league's headshot by his name), in the app his jersey; with none,
// or one that won't load, his initials (an empty circle read as broken: design wave 2)
function TraitFace({ c, ch }) {
  const [bad, setBad] = useState(false)
  if (!ch) return <span className="cr-trait-av" aria-hidden="true" />
  let src = null
  try { src = photoOr(ch.photo || sportOf(c)?.photo?.(ch.qbFull ?? ch.qb) || null, ch, artLg(c)) || null } catch { src = null }
  return (
    <span className="cr-trait-av" aria-hidden="true">
      {src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="cr-trait-init">{initials(ch.qbFull ?? ch.qb ?? '')}</span>}
    </span>
  )
}
// his face's editor: the creator in a sheet, his face saved when he's done
function FaceSheet({ c, onDone, onClose, setCareer = null }) {
  const [face, setFace] = useState(() => careerFace(c))
  const [numOpen, setNumOpen] = useState(false)
  const n = c.team ? jerseyOf(c) : null
  const canNum = !!setCareer && canChangeNumber(c)
  return createPortal(
    <div className="cr-face-sheet" role="dialog" aria-modal="true" aria-label="His face">
      <div className="cr-face-box">
        <div className="cr-face-top"><span className="ag-eyebrow">HIS FACE</span><button type="button" className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button></div>
        <Suspense fallback={<div className="cr-face-wait" />}>
          <FacePick face={face} pos={careerFacePos(c)} color={careerShirt(c)} kit={careerKit(c)} mix={careerMix(c)} shuffleKey={`career|${c.seed ?? c.name}-face`} onChange={setFace} />
        </Suspense>
        {/* (his number, here too: owner 11-18; the league's rule holds, a change after the signing or in an offseason) */}
        {n != null && (
          <div className="cr-contract cr-jersey cr-face-num">
            <span><span className="ag-eyebrow">{numWord(c)}</span><b>No. {n}</b></span>
            {canNum ? <button type="button" className="cr-jersey-go" onClick={() => { setNumOpen(true); sfx('tap') }}>CHANGE</button> : <small className="cr-face-num-note">Changes in the offseason</small>}
          </div>
        )}
        {numOpen && <NumberSheet c={c} cur={n} onPick={x => { setCareer(setNumber(c, x)); setNumOpen(false); sfx('tap') }} onClose={() => setNumOpen(false)} />}
        <button type="button" className="ag-btn ag-btn--gold cr-face-done" onClick={() => onDone(face)}>DONE</button>
      </div>
    </div>,
    document.body,
  )
}
// per-game averages keep one decimal; counts get commas
// (basketball's free agency board: his title odds on each team, lib/career.js titleOdds)
export const fmt = v => (typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : (v ?? 0).toLocaleString())

// ── Career home: what Career is, your save slots, past careers ────────
// a player's name: letters, spaces, apostrophes, hyphens, periods
const cleanName = v => v.replace(/[^A-Za-z\u00C0-\u017F' .-]/g, '').replace(/\s+/g, ' ').slice(0, 14)
// Random names for a new player: athlete-sounding, every combination plausible
import { FIRST_NAMES, LAST_NAMES, pickName } from '../../lib/playerNames'   // (the random-name button's names: College Football's name step uses them too)
import { spectrumColor } from '../../lib/gradeColors'
import TeamPickerModal from '../TeamPickerModal'
// the career's mini games mode, in a few words under the choice
const GAMES_WHAT = { advanced: 'Full-screen games', simple: 'Quick tap games', off: 'Simulated games' }
// A career mini game (combine drill, camp drill, playoff moment) in the career's own mode:
// SIMPLE plays the original quick games, ADVANCED the full-screen ones, OFF simulates it
// (empty: training camp, played in an empty stadium; the combine's drills are empty on their own, MgStage's EMPTY_GAMES)
export function CareerGame({ c, setCareer, skipAll = true, ...p0 }) {
  // (another era or an imported league: no club mark on the field by its code, which is another club's today, lib/mg/kit.js fieldFor)
  const p = c.era ? { ...p0, ...(p0.team ? { team: { ...p0.team, noLogo: true } } : null), ...(p0.opp ? { opp: { ...p0.opp, noLogo: true } } : null) } : p0
  const mode = gamesMode(c)
  const onSkipAll = skipAll ? () => setCareer(setGamesMode(c, 'off')) : null
  // (a game that isn't in yet, either kind: played from the grade, so the career never stalls on it)
  if (!GAMES[p.game] && !SIMPLE_GAMES[p.game]) return <MiniGame {...p} sim onSkipAll={onSkipAll} />
  // (an Advanced-only game, Hit Stick, plays as itself in Simple: Simple careers aren't dealt it, but a game picked before the switch can still come up)
  if (mode === 'simple' && SIMPLE_GAMES[p.game]) return <MiniGameSimple game={p.game} build={p.build} pos={c.pos} seed={p.seed} lock={p.lock} hard={p.hard} retry={p.retry} redo={p.redo} situation={p.situation} onDone={p.onDone} onSkipAll={onSkipAll} />
  return <MiniGame {...p} sim={mode === 'off'} onSkipAll={onSkipAll} />
}
export const gameTitle = (c, game) => (gamesMode(c) === 'simple' ? SIMPLE_GAMES[game]?.title : null) ?? GAMES[game]?.title
// his position on a card: a basketball career's spot (PG to C), everyone else's position
const posTag = c => (c.sport === 'bucket' ? (c.era ? eraWords(c, hoopSpot(c)) : hoopSpot(c)) : isTwoWay(c) ? TW_LABEL : POS_LABEL[c.pos])
// Soccer's nationality: all 211 of FIFA's countries, so a sheet in place of a long menu: a search box, then every country under
// its confederation, flag and name, two to a row on a phone (the one picked marked)
const CONF_ORDER = [['UEFA', 'EUROPE'], ['CONMEBOL', 'SOUTH AMERICA'], ['CAF', 'AFRICA'], ['AFC', 'ASIA'], ['CONCACAF', 'NORTH AND CENTRAL AMERICA'], ['OFC', 'OCEANIA']]
// (the jump row under the search: a long list, so each confederation a tap away)
const CONF_JUMP = { EUROPE: 'EUROPE', 'SOUTH AMERICA': 'S. AMERICA', AFRICA: 'AFRICA', ASIA: 'ASIA', 'NORTH AND CENTRAL AMERICA': 'N. AMERICA', OCEANIA: 'OCEANIA' }
const plainText = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// the other names a country is searched by
const NATION_ALIAS = { TPE: 'taiwan', CIV: "cote d'ivoire", TUR: 'turkey', CZE: 'czech republic', USA: 'usa america us', NED: 'holland',
  SWZ: 'swaziland', TLS: 'east timor', MYA: 'burma', MAC: 'macao', KOR: 'korea republic', PRK: 'korea dpr', COD: 'congo dr democratic republic',
  CGO: 'republic of the congo', IRL: 'ireland', UAE: 'emirates', KSA: 'saudi', CPV: 'cabo verde', MKD: 'macedonia', BIH: 'bosnia',
  TAH: 'french polynesia', ASA: 'samoa', VIR: 'virgin islands', VGB: 'virgin islands', STP: 'sao tome' }
function NationSheet({ value, onPick, onClose }) {
  const [q, setQ] = useState('')
  const boxRef = useRef(null), topRef = useRef(null)
  const all = sx().SOCCER_NATIONS ?? []
  const want = plainText(q.trim())
  const hits = want ? all.filter(n => plainText(n.name).includes(want) || n.short.toLowerCase() === want || (NATION_ALIAS[n.short] ?? '').includes(want)) : all
  const groups = [...CONF_ORDER, [null, 'OTHER']].map(([id, label]) => ({ label, list: hits.filter(n => (id ? n.conf === id : !CONF_ORDER.some(([k]) => k === n.conf))) })).filter(g => g.list.length)
  useEffect(() => { const esc = e => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="cr-face-sheet cr-nat-sheet" role="dialog" aria-modal="true" aria-label="Nationality" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cr-face-box cr-nat-box" ref={boxRef}>
        <div className="cr-nat-top" ref={topRef}>
          <div className="cr-face-top"><span className="ag-eyebrow">NATIONALITY, {all.length} COUNTRIES</span><button type="button" className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button></div>
          <input className="cr-name-in cr-nat-find" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a country" aria-label="Search a country" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
          {groups.length > 1 && (
            <div className="cr-nat-jump" role="group" aria-label="Jump to a confederation">
              {groups.map(g => <button key={g.label} type="button" onClick={() => {
                const box = boxRef.current, sec = box?.querySelector(`[data-conf="${g.label}"]`)
                if (sec) box.scrollTo({ top: box.scrollTop + sec.getBoundingClientRect().top - box.getBoundingClientRect().top - (topRef.current?.offsetHeight ?? 0) - 4 })
              }}>{CONF_JUMP[g.label] ?? g.label}</button>)}
            </div>
          )}
        </div>
        {groups.map(g => (
          <section key={g.label} className="cr-nat-group" data-conf={g.label}>
            <span className="ag-eyebrow">{g.label}, {g.list.length}</span>
            <div className="cr-nat-grid">
              {g.list.map(n => <button key={n.short} type="button" className={`cr-nat${n.short === value ? ' is-on' : ''}`} aria-pressed={n.short === value} onClick={() => onPick(n.short)}><img src={nationFlag(n.short)} alt="" loading="lazy" /><b>{n.name}</b></button>)}
            </div>
          </section>
        ))}
        {!groups.length && <p className="cr-note cr-nat-none">No country by that name.</p>}
      </div>
    </div>,
    document.body,
  )
}
function NewSlot({ S, onStart, onCancel }) {
  const [first, setFirst] = useState(''), [last, setLast] = useState('')
  // opens on the position last played; changing it here is all a new career needs
  const [pos, setPos] = useState(() => {
    let saved = null
    try { saved = localStorage.getItem(S.isBucket ? 'bucketPosition' : 'lastPosition') } catch {}
    return S.positions.includes(saved) || (saved === 'wrdb' && S.id === 'nfl') ? saved : S.positions[0]
  })
  // (football: the two-way WR/DB is a pick of its own, right after WR: built as a receiver, then the corner's own ratings)
  const posList = S.id === 'nfl' ? S.positions.flatMap(p => (p === 'wr' ? ['wr', 'wrdb'] : [p])) : S.positions
  // (owner 12-06: football's ten were jammed into one row on a phone, WR/DB running into TE: two rows there, the
  // offense's five over the line's and the defense's; one row where it fits. career-legacy.css .cr-pos--rows)
  const posRows = S.id === 'nfl' && posList.length > 6 ? Math.ceil(posList.length / 2) : 0
  // basketball: one of the five spots (a PG, SG or SF is built as a guard, a PF or C as a big), the last one picked
  const [spot, setSpot] = useState(() => {
    let saved = null
    try { saved = localStorage.getItem('bucketCareerSpot') } catch {}
    return HOOP_SPOTS.includes(saved) ? saved : pos === 'big' ? 'PF' : 'PG'
  })
  // a new name every tap (never the same one twice in a row)
  const randomize = () => {
    let f, l
    do { f = pickName(FIRST_NAMES); l = pickName(LAST_NAMES) } while (f === first && l === last)
    setFirst(f); setLast(l); sfx('tap')
  }
  const [games, setGames] = useState('advanced')
  const [start, setStart] = useState('draft')   // football QB, WR, RB, TE, DL, LB, DB: straight to the draft, or college first
  // the era the career starts in (football and basketball: lib/eraMeta.js): the 60s, the 90s, today, or a roster file brought in
  const eras = hasEras(S.id)
  const [era, setEra] = useState('now')
  // (college is today's only: no START IN COLLEGE in an old era or on a custom roster)
  const college = ((CFB_LIVE && S.id === 'nfl' && (COLLEGE_POS.includes(pos) || pos === 'wrdb')) || (CBB_LIVE && S.id === 'bucket')) && (!eras || era === 'now')
  // HIGH SCHOOL (owner 12-18): the start before college, wherever college is one. His school: a name he types, or a
  // random one off the dice like his own name; its mascot, logo and colours come with the dice (lib/hsSchool.js)
  const hsOn = HS_LIVE && college
  const starts = [...(hsOn ? [['hs', 'HIGH SCHOOL']] : []), ['college', 'COLLEGE'], ['draft', 'ENTER THE DRAFT']]
  const [hsSeed, setHsSeed] = useState(() => Math.random().toString(36).slice(2, 10))
  const [hsRaw, setHsRaw] = useState(() => schoolName(hsSeed))
  const hsName = cleanSchoolName(hsRaw)
  const hsLast = useRef(hsName)   // (a name that won't do, half typed or refused: the logo keeps the last good one's letters)
  if (hsName) hsLast.current = hsName
  // (owner 12-18: his own team name and his own logo too; the dice deal a new name and team name, his logo stays)
  const dealt = newSchool(hsSeed, hsLast.current)
  const [mascRaw, setMascRaw] = useState(() => dealt.mascot)
  const masc = cleanMascot(mascRaw)
  const [hsImg, setHsImg] = useState(null)
  const [hsCols, setHsCols] = useState(null)   // (his logo's own colours, owner 12-19: lib/hsSchool.js logoColors)
  const school = { ...dealt, mascot: masc ?? dealt.mascot, ...(hsImg ? { img: hsImg, ...(hsCols ? { colors: hsCols } : {}) } : {}) }
  const hsPick = hsOn && start === 'hs'
  const reSchool = () => { const k = Math.random().toString(36).slice(2, 10); setHsSeed(k); setHsRaw(schoolName(k, hsName)); setMascRaw(newSchool(k).mascot); sfx('tap') }
  const logoIn = useRef(null)
  const onLogo = async e => { const f = e.target.files?.[0]; e.target.value = ''; const d = await readLogoFile(f); if (d) { setHsImg(d); setHsCols(await logoColors(d)); sfx('tap') } }
  const [nation, setNation] = useState(() => (S.isSoccer ? lastNation() ?? 'ENG' : null))
  const [nationOpen, setNationOpen] = useState(false)
  // his face: a coherent random man to start, keyed by this name step (lib/careerFace.js)
  const [faceKey] = useState(() => Math.random().toString(36).slice(2, 10))
  const fc = { sport: S.id, pos: S.isBucket ? hoopGroupOf(spot) : pos === 'wrdb' ? 'wr' : pos, nation }
  // (soccer: keyed by his country too, so each country deals its own man rather than one man re-coloured)
  const keyOf = n => (S.isSoccer ? `${faceKey}-${n}` : faceKey)
  const [face, setFace] = useState(() => newCareerFace(keyOf(nation), fc))
  // (soccer: his random look is drawn from his country's people, so a new country deals a new one, until he has made the
  // face his own with a pick; RANDOM isn't one)
  const [made, setMade] = useState(false)
  const pickNation = n => { if (S.isSoccer && n !== nation && !made) setFace(newCareerFace(keyOf(n), { ...fc, nation: n })); setNation(n) }
  const nat = S.isSoccer ? sx().nationColors?.(nation) : null
  const shirt = nat ? soccerShirt(`nat-${nation}`, nat[0], nat[1]) : '#3a4048'
  const ok = first.trim().length >= 2 && last.trim().length >= 2 && (!hsPick || (!!hsName && !!masc))
  // (owner 12-02: the jersey number picked as he's made, not only once he's signed; null = the usual one for his spot)
  const [number, setNum] = useState(null)
  const [numOpen, setNumOpen] = useState(false)
  const numC = { sport: S.id, pos: S.isBucket ? hoopGroupOf(spot) : pos === 'wrdb' ? 'wr' : pos, build: {}, name: `${first} ${last}`.trim() || 'Guest', number }
  return (
    <form id="cr-new-form" className="cr-slot cr-slot--new" onSubmit={e => { e.preventDefault(); if (!ok) return; if (S.isSoccer) rememberNation(nation); if (S.isBucket) { try { localStorage.setItem('bucketCareerSpot', spot) } catch {} } onStart(`${first.trim()} ${last.trim()}`, S.isBucket ? hoopGroupOf(spot) : pos, games, nation, college ? start : 'draft', S.isBucket ? spot : null, face, number, eras ? era : 'now', hsPick ? school : null) }}>
      <span className="ag-eyebrow">POSITION</span>
      {S.isBucket ? <>
        <div className="cr-pos" role="radiogroup" aria-label="Position" style={{ '--n': HOOP_SPOTS.length }}>
          {HOOP_SPOTS.map(p => (
            <button key={p} type="button" role="radio" aria-checked={spot === p} aria-label={HOOP_SPOT_NAME[p]} className={spot === p ? 'is-on' : ''} onClick={() => { setSpot(p); sfx('tap') }}>{p}</button>
          ))}
        </div>
        <p className="cr-note">{HOOP_SPOT_NAME[spot]}: built as a {hoopGroupOf(spot)}, and he plays {spot} wherever he goes.</p>
      </> : <><div className={`cr-pos${posRows ? ' cr-pos--rows' : ''}`} role="radiogroup" aria-label="Position" style={{ '--n': posList.length + (S.soon?.length ?? 0), '--half': posRows }}>
        {posList.map((p, i) => (
          <button key={p} type="button" role="radio" aria-checked={pos === p} aria-label={p === 'wrdb' ? TW_NAME : undefined} className={`${pos === p ? 'is-on' : ''}${posRows && i >= posRows ? ' is-r2' : ''}${posRows && i === posRows ? ' is-r2s' : ''}`} onClick={() => { setPos(p); sfx('tap') }}>{p === 'wrdb' ? TW_LABEL : POS_LABEL[p]}</button>
        ))}
        {(S.soon ?? []).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={false} disabled className="is-soon">{label}<small>COMING SOON</small></button>)}
      </div>
      {pos === 'wrdb' && <p className="cr-note">Two-way: built as a receiver, then the corner. He plays both ways.</p>}
      </>}
      {S.isSoccer && (
        <>
          <span className="ag-eyebrow">NATIONALITY</span>
          <button type="button" className="cr-nation cr-name-in" onClick={() => { setNationOpen(true); sfx('tap') }} aria-label={`Nationality: ${nationName(nation)}. Change`} aria-haspopup="dialog">
            <img src={nationFlag(nation)} alt="" />
            <b>{nationName(nation)}</b>
            <span className="cr-nation-go">CHANGE</span>
          </button>
          {nationOpen && <NationSheet value={nation} onPick={n => { pickNation(n); setNationOpen(false); sfx('tap') }} onClose={() => setNationOpen(false)} />}
        </>
      )}
      <span className="ag-eyebrow">HIS NAME</span>
      <div className="cr-name-row">
        <input className="cr-name-in" value={first} onChange={e => setFirst(cleanName(e.target.value))} placeholder="First name" autoComplete="off" autoFocus aria-label="First name" />
        <input className="cr-name-in" value={last} onChange={e => setLast(cleanName(e.target.value))} placeholder="Last name" autoComplete="off" aria-label="Last name" />
        <button type="button" className="cr-name-rand" onClick={randomize} aria-label="Random name" title="Random name"><IconSpin size={18} /></button>
      </div>
      <span className="ag-eyebrow">HIS FACE</span>
      <div className="cr-face-new">
        <Suspense fallback={<div className="cr-face-wait" />}>
          <FacePick key={S.isSoccer ? nation : 'face'} face={face} pos={careerFacePos(fc)} color={shirt} kit={careerKit(fc)} mix={careerMix(fc)} shuffleKey={`career|${keyOf(nation)}`} onChange={(f, how) => { setFace(f); if (how !== 'random') setMade(true) }} />
        </Suspense>
      </div>
      <span className="ag-eyebrow">{numWord(numC)} NUMBER</span>
      <button type="button" className="cr-nation cr-name-in" onClick={() => { setNumOpen(true); sfx('tap') }} aria-haspopup="dialog" aria-label={`${numWord(numC)} number: ${number ?? 'pick'}. Change`}>
        <b>{number != null ? `No. ${number}` : 'Pick a number'}</b>
        <span className="cr-nation-go">{number != null ? 'CHANGE' : 'PICK'}</span>
      </button>
      {numOpen && <NumberSheet c={numC} cur={number ?? null} onPick={x => { setNum(x); setNumOpen(false); sfx('tap') }} onClose={() => setNumOpen(false)} />}
      {/* the career's mini games, for the whole career (it can still be changed on the career screen) */}
      {eras && (
        <>
          <span className="ag-eyebrow cr-games-label">ERA</span>
          <EraPick S={S} value={era} onChange={setEra} />
        </>
      )}
      {college && (
        <>
          <span className="ag-eyebrow cr-games-label">START</span>
          {/* (owner 12-18: the three starts in the order of his life, HIGH SCHOOL, COLLEGE, ENTER THE DRAFT; one set of
              keys, the lit one raised with the light on its top edge: app-game.css .cr-start-set) */}
          <div className={`cr-start-set${starts.length === 3 ? ' is-3' : ''}`} role="radiogroup" aria-label="Start">
            {starts.map(([m, label]) => (
              <button key={m} type="button" role="radio" aria-checked={start === m} className={`cr-start-key cr-start-key--${m}${start === m ? ' is-on' : ''}`} onClick={() => { if (start !== m) { setStart(m); sfx('tap') } }}><span>{label}</span></button>
            ))}
          </div>
          {/* his high school: the logo, the name (typed, or off the dice) and the team it makes, "Cedar Ridge Manatees" */}
          {hsPick && (
            <div className="cr-hs">
              <button type="button" className="cr-hs-logo-key" onClick={() => logoIn.current?.click()} aria-label="Upload a logo" title="Upload a logo">
                <HSLogo school={school} size={56} className="cr-hs-logo" />
                <span className="cr-hs-up">{hsImg ? 'CHANGE' : 'UPLOAD'}</span>
              </button>
              <input ref={logoIn} type="file" accept="image/*" hidden onChange={onLogo} />
              <input className="cr-name-in cr-hs-in" value={hsRaw} onChange={e => setHsRaw(typeSchoolName(e.target.value))} placeholder="High school" autoComplete="off" autoCapitalize="words" spellCheck={false} maxLength={24} aria-label="High school name" />
              <button type="button" className="cr-name-rand cr-hs-rand" onClick={reSchool} aria-label="Random high school" title="Random high school"><IconSpin size={18} /></button>
              <input className="cr-name-in cr-hs-masc" value={mascRaw} onChange={e => setMascRaw(typeMascot(e.target.value))} placeholder="Team name" autoComplete="off" autoCapitalize="words" spellCheck={false} maxLength={16} aria-label="Team name" />
              {hsImg && <button type="button" className="cr-hs-clear" aria-label="Remove the logo" onClick={() => { setHsImg(null); sfx('tap') }}>Remove</button>}
              <b className={`cr-hs-team${hsName && masc ? '' : ' is-off'}`} aria-live="polite">{hsName && masc ? schoolTitle({ ...school, name: hsName }) : 'Name the school and the team'}</b>
            </div>
          )}
        </>
      )}
      <span className="ag-eyebrow cr-games-label">MINI GAMES</span>
      <div className="cr-pos cr-games" role="radiogroup" aria-label="Mini games" style={{ '--n': GAMES_MODES.length }}>
        {GAMES_MODES.map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={games === m} className={games === m ? 'is-on' : ''} onClick={() => { setGames(m); sfx('tap') }}>{label}<small>{GAMES_WHAT[m]}</small></button>
        ))}
      </div>
      <Foot><div className="cr-slot-acts">
        <button type="button" className="ag-btn ag-btn--ghost" onClick={onCancel}>CANCEL</button>
        <button type="submit" form="cr-new-form" className="ag-btn ag-btn--gold cr-slot-go" disabled={!ok}>BUILD <IconArrow size={15} /></button>
      </div></Foot>
    </form>
  )
}
// A save slot, on Franchise's pattern (franchise2/Slots.jsx): the slot's number on a tab, the career on his team's
// colours (his name, where he is, his OVR and the club's mark), DELETE SAVE under it and asked twice; an empty slot a
// hairline outline that starts a career in it.
function SlotCard({ i, c, S, onOpen, onNew, onDelete }) {
  const [ask, setAsk] = useState(false)
  if (!c) return (
    <div className="cr-sv">
      <button type="button" className="cr-sv-slot is-empty" onClick={() => { sfx('tap'); onNew() }} aria-label={`Slot ${i + 1}: empty. Start a career`}>
        <span className="cr-sv-n">{i + 1}</span>
        <span className="cr-sv-txt"><small>SLOT {i + 1}</small><b>EMPTY</b><em>START A CAREER</em></span>
      </button>
    </div>
  )
  const L = legacyOf(c)
  const where = c.phase === 'hs' ? `In high school: ${schoolTitle(c.hs?.school) || 'his school'}, ${c.hs?.stage && c.hs.stage !== 'jr' ? 'senior' : 'junior'}` : c.phase === 'college' ? `In college: ${c.college?.seasons?.length ? `${c.college.seasons[c.college.seasons.length - 1].schoolName ?? c.college.seasons[c.college.seasons.length - 1].school}, ${CLASS_WORD[c.college.seasons[c.college.seasons.length - 1].cls] ?? ''}` : 'Recruiting'}` : c.phase === 'draft' ? (c.sport === 'soccer' ? 'Academy prospect' : 'Draft prospect') : c.phase === 'retired' ? `Retired, ${L.tier}` : `Year ${c.year + 1}, ${seasonText(c, c.season)}`
  const club = c.fit ? (c.sport === 'soccer' || (c.era && globalThis.__appSafe) ? c.fit.name : nick(c.fit.name)) : null
  // (his team's colour, the type in whichever of white or near-black reads on it; no team yet: the plain slab)
  const tv = c.team && c.fit ? teamVars(c.fit) : null
  const style = tv ? { ...tv, '--tct': lum(tv['--tc']) > 0.62 ? '#0b0c0e' : '#fff' } : undefined
  return (
    <div className="cr-sv">
      <button type="button" className={`cr-sv-slot${tv ? ' is-team' : ''}`} style={style} onClick={onOpen} aria-label={`Slot ${i + 1}: ${c.name}, ${posTag(c)}, ${c.ovr} overall. Continue`}>
        <span className="cr-sv-n">{i + 1}</span>
        <span className="cr-sv-txt">
          <small>{[posTag(c), club, eraWord(c)].filter(Boolean).join(', ').toUpperCase()}</small>
          <b>{String(c.name).toUpperCase()}</b>
          <em>{where.toUpperCase()}, AGE {c.age}</em>
        </span>
        {c.team ? <img src={(c.era ? sportOf(c) : S).logo(c.team)} alt="" className="cr-sv-logo" /> : null}
        <span className="cr-sv-ovr"><b>{c.ovr}</b><small>OVR</small></span>
      </button>
      {ask
        ? <div className="cr-sv-del is-sure" role="group" aria-label="Delete save">
            <span>Delete {c.name}'s career for good?</span>
            <button type="button" className="cr-sv-del-b" onClick={() => { setAsk(false); sfx('tap') }} autoFocus>KEEP</button>
            <button type="button" className="cr-sv-del-b is-danger" onClick={() => { onDelete(); sfx('deny') }}>DELETE</button>
          </div>
        : <div className="cr-sv-del"><button type="button" className="cr-sv-del-b" onClick={() => { setAsk(true); sfx('tap') }} aria-label={`Delete ${c.name}'s career`}>DELETE SAVE</button></div>}
    </div>
  )
}
export function CareerIntro({ sport = 'nfl', uid = null, onOpen, onNew, onClose }) {
  const ready = useSport(sport)
  const S = SPORT[sport] ?? SPORT.nfl
  // past careers: the device's at once, then the account's merged in (and archives backfilled from retired saves)
  const [runs, setRuns] = useState(() => pastCareers(sport))
  const [past, setPast] = useState(null)           // the past career open in full
  const [slots, setSlots] = useState(null)
  const [naming, setNaming] = useState(null)       // the empty slot being named
  // (phone: the saves and the past careers are two sections under the title; NEW CAREER held at the bottom)
  const F = useFootSlot('cr-foot')
  const [view, setView] = useState('saves')
  const [poolAsk, setPoolAsk] = useState(null)     // a new career waiting on its build's pool: today's players or the all-time ones
  // (a save in another era: its league asked for, the cards drawn again once it's in)
  const [, eraIn] = useState(0)
  useEffect(() => { let off = false; for (const c of slots ?? []) if (c?.era && !careerEraReady(c)) ensureCareerEra(c).then(() => { if (!off) eraIn(n => n + 1) }, () => {}); return () => { off = true } }, [slots])
  useEffect(() => { let off = false; loadSlots(sport, uid).then(l => { if (off) return; setSlots(l); syncPastCareers(sport, uid, l).then(r => { if (!off) setRuns(r) }, () => {}) }); return () => { off = true } }, [sport, uid])
  if (!ready) return null
  const free = slots ? slots.findIndex(c => !c) : -1   // the next open save
  const fit = F.fit, v = fit ? view : null, on = k => !v || v === k
  return (
    <FootSlot.Provider value={F.el}>
    <div className={`ag-screen ${S.screen} cr cr-intro${F.cls}`}>
      <div className="ag-screen-head">
        <div><h1 className="ag-h1">Career</h1></div>
        <button className="ag-round-btn" onClick={onClose} aria-label="Home"><IconClose size={16} /></button>
      </div>
      {fit && <div className="ovh-top cr-intro-top">
        <SubSeg on={view} onPick={setView} items={[['saves', 'SAVES', slots ? `${slots.filter(Boolean).length}/${slots.length}` : null], ['past', 'PAST CAREERS', runs.length || null]]} />
      </div>}
      <div className="ag-screen-body">
        {on('saves') && <section className="cr-slots cr-svs ag-pop">
          {/* the five slots listed out, Franchise's way: each save, or an empty slot to start one in */}
          {!fit && naming == null && <div className="ag-card-head"><span className="ag-eyebrow">SAVES{slots ? `, ${slots.filter(Boolean).length} OF ${slots.length}` : ''}</span>{runs.length > 0 && <button type="button" className="cr-past-link" onClick={() => { document.querySelector('.cr-past-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); sfx('tap') }}>PAST CAREERS, {runs.length}</button>}</div>}
          {!slots ? <SkCards n={3} label="Loading your saves" />
            : naming != null ? <NewSlot key={`n${naming}`} S={S} onStart={(name, pos, games, nation, start, spot, face, number, era = 'now', hs = null) => {
                // (football and basketball: the build's pool is asked first, where the position has an all-time pool to offer)
                // (hs: his high school, { name, mascot, logo, colors, abbr }, when he starts there: lib/hsSchool.js)
                const args = [naming, name, pos, games, S.isSoccer ? nation : start, spot, face, number], choices = hasEras(S.id) ? poolChoices(S, pos) : null
                if (choices) setPoolAsk({ args, era, name, choices, hs }); else if (hasEras(S.id)) onNew(...args, era, 'current', hs); else onNew(...args)
              }} onCancel={() => setNaming(null)} />
            : <>
              {slots.map((c, i) => <SlotCard key={`s${i}${c ? 'c' : 'e'}`} i={i} c={c} S={S} onOpen={() => onOpen(c)} onNew={() => { setNaming(i); haptic('light') }} onDelete={() => { clearCareer(sport, uid, i); setSlots(l => l.map((x, k) => (k === i ? null : x))) }} />)}
              {free < 0 && <p className="cr-note cr-svs-full">Every slot is in use. Delete a save to start a new career.</p>}
              {fit && free >= 0 && <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setNaming(free); sfx('tap'); haptic('light') }}>NEW CAREER <IconArrow size={16} /></button></Foot>}
            </>}
        </section>}
        {fit && v !== 'saves' && slots && free >= 0 && <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setNaming(free); setView('saves'); sfx('tap'); haptic('light') }}>NEW CAREER <IconArrow size={16} /></button></Foot>}
        {v === 'past' && runs.length === 0 && <p className="cr-note ovh-empty">No past careers yet</p>}
        {on('past') && runs.length > 0 && (
          <section className="tk-runs cr-past-list ag-pop">
            <div className="ag-card-head"><span className="ag-eyebrow">PAST CAREERS</span></div>
            {runs.map((r, i) => {
              // a finished career: who and what at a glance, three tidy rows; one with its archive opens in full
              const Row = r.archive ? 'button' : 'div'
              return (
              <Row key={r.at + '-' + i} {...(r.archive ? { type: 'button', onClick: () => { setPast(r); sfx('tap') }, 'aria-label': `Open ${r.name || 'this'} career` } : {})} className={`cr-run${r.hof ? ' is-hof' : ''}${r.archive ? ' is-open' : ''}`}>
                <span className="cr-run-logo">{r.team && !r.era ? <img src={S.logo(r.team)} alt="" loading="lazy" /> : r.team ? <b>{r.team}</b> : <b>{POS_LABEL[r.pos] ?? r.pos}</b>}</span>
                <span className="cr-run-name">{r.name || 'Unnamed'}</span>
                <span className="cr-run-pts"><b>{r.score}</b><small>LEGACY</small></span>
                <span className="cr-run-chips">
                  <i>{POS_LABEL[r.pos] ?? r.pos}</i>
                  {r.era && r.era !== 'now' && <i>{isCustomEra(r.era) ? 'CUSTOM ROSTER' : `THE ${String(r.era).toUpperCase()}`}</i>}
                  {r.hof ? <i className="is-hof"><IconCrown size={11} /> {S.isSoccer ? 'LEGEND' : 'HALL OF FAME'}</i> : <i>{String(r.tier).toUpperCase()}</i>}
                  {(r.ranked ?? r.rank <= 15) && <i className="is-rank">NO. {r.rank} ALL-TIME</i>}
                  {r.comeback && <i>COMEBACK</i>}
                  {r.sandbox && <i className="is-sb">SANDBOX</i>}
                </span>
                <span className="cr-run-meta">{r.seasons} {r.seasons === 1 ? 'season' : 'seasons'}, {r.rings} {r.rings === 1 ? (S.isSoccer ? 'title' : 'ring') : (S.isSoccer ? 'titles' : 'rings')}, {r.awards} {S.ui?.award ?? (r.awards === 1 ? 'award' : 'awards')}, {new Date(r.at).toLocaleDateString(undefined, RUN_DATE)}{r.archive ? <b className="cr-run-open">STATS <IconArrow size={11} /></b> : null}</span>
              </Row>
              )
            })}
          </section>
        )}
        {past && <PastCareer r={past} S={S} onClose={() => setPast(null)} />}
        {poolAsk && <PoolSheet name={poolAsk.name} choices={poolAsk.choices} onPick={pool => { const a = poolAsk; setPoolAsk(null); onNew(...a.args, a.era, pool, a.hs ?? null) }} onClose={() => setPoolAsk(null)} />}
      </div>
      {F.slot}
    </div>
    </FootSlot.Provider>
  )
}

// two-way (lib/twoWay.js): his corner's season, the line under the receiver's
const DEF_COLS = [['tackles', 'TKL'], ['ints', 'INT'], ['pbus', 'PD']]
function DefStats({ d, snaps }) {
  return (
    <div className="cr-tw-stats">
      <span className="ag-eyebrow">DEFENSE, CB{snaps ? `, ${Math.round(snaps.off * 100)}% OFF / ${Math.round(snaps.def * 100)}% DEF SNAPS` : ''}</span>
      <div className="cr-wrap-stats" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {[['tackles', 'TKL'], ['ints', 'INT'], ['pbus', 'PD'], ['rtgA', 'RTG ALLOWED']].map(([k, l]) => <span key={k}><b>{d[k] ?? '—'}</b><small>{l}</small></span>)}
      </div>
    </div>
  )
}
// ── Past careers (lib/career.js archiveOf): a finished career, read again in full after its save is gone ──────────
function PastCareer({ r, S, onClose }) {
  const a = r.archive, pos = a.pos, t = a.totals ?? {}
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  const keys = HEADLINE_STATS[pos] ?? []
  const cols = keys.filter(k => a.seasons.some(s => s.stats?.[k] != null))
  const dcols = a.twoWay ? DEF_COLS : []
  const label = a.twoWay ? TW_LABEL : a.spot ?? POS_LABEL[pos] ?? pos
  const award = AWARD_NAME[pos]
  const kv = [
    ['SEASONS', t.seasons], [S.isSoccer ? 'TITLES' : 'RINGS', t.rings], ...(award ? [[`${award}S`, t.awards]] : []),
    [S.honors ?? 'HONORS', t.proBowls], [`${String(S.first ?? 'ALL-PRO').toUpperCase()}S`, t.allPros],
    ...keys.map(k => [STAT_LABEL[k] ?? k.toUpperCase(), t.stats?.[k] != null ? fmtK(S, k, t.stats[k]) : '—']),
    ...(a.twoWay && a.def ? [['TKL', a.def.tackles], ['INT', a.def.ints], ['PD', a.def.pbus]] : []),
  ]
  return createPortal(
    <div className={`ag-screen ${S.screen} cr cr-past`} role="dialog" aria-modal="true" aria-label={`${a.name}'s career`}>
      <div className="ag-screen-head">
        <div><span className="ag-eyebrow">PAST CAREER, {label}{r.sandbox ? ', SANDBOX' : ''}</span><h1 className="ag-h1">{a.name || 'Unnamed'}</h1></div>
        <button className="ag-round-btn" onClick={onClose} aria-label="Back to the saves"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        <section className={`ag-card cr-past-head${a.hof?.in ? ' is-hof' : ''}`}>
          <span className="cr-past-score"><b>{a.legacy.score}</b><small>LEGACY</small></span>
          <span className="cr-past-tier">
            <b>{String(a.legacy.tier).toUpperCase()}</b>
            <small>{a.legacy.ranked ? `No. ${a.legacy.rank} ${S.isBucket ? '' : `${POS_LABEL[pos] ?? ''} `}career ever` : (a.legacy.of > 1 ? `Outside the top ${a.legacy.of}` : 'Not on the board yet')}</small>
            <small>{a.hof?.in ? (S.isSoccer ? `Legend, ${a.hof.ballot}` : (() => { const h = hofLine(S.isBucket ? 'bucket' : S.isBaseball ? 'baseball' : 'nfl', a.hof, a.seasons?.[a.seasons.length - 1]?.season); return !h ? `Hall of Fame, ${a.hof.ballot} (${a.hof.pct}%)` : `${h.head.replace('HALL OF FAME', 'Hall of Fame').replace('CLASS OF', 'class of')}, ${h.sub.split(' · ')[0]}` })()) : a.hof?.ballot ?? ''}</small>
            <small>Retired at {a.age}{a.college ? `, ${a.college}` : ''}</small>
          </span>
        </section>
        <div className="ag-card">
          <div className="ag-card-head"><span className="ag-eyebrow">CAREER TOTALS</span></div>
          <div className="cr-wrap-stats cr-past-kv">{kv.map(([k, v]) => <span key={k}><b>{v ?? 0}</b><small>{k}</small></span>)}</div>
        </div>
        <div className="ag-card cr-seasons">
          <div className="ag-card-head"><span className="ag-eyebrow">SEASON BY SEASON</span></div>
          <div className="cr-seasons-scroll" tabIndex={0} role="region" aria-label="Season by season stats">
            <table>
              <thead><tr><th scope="col">SEASON</th><th scope="col">TEAM</th><th scope="col">AGE</th><th scope="col">OVR</th><th scope="col">W-L</th>{cols.map(k => <th key={k} scope="col">{STAT_LABEL[k] ?? k.toUpperCase()}</th>)}{dcols.map(([k, l], i) => <th key={`d${k}`} scope="col" className={i ? undefined : 'cr-seasons-def'}>{l}</th>)}<th scope="col" aria-label="Honors" /></tr></thead>
              <tbody>
                {a.seasons.map(s => (
                  <tr key={s.year} className={`cr-seasons-row${s.champion ? ' is-ring' : ''}`}>
                    <th scope="row">{S.isSoccer ? seasonOf(s.season) : s.season}</th>
                    <td className="cr-seasons-team">{s.team && (a.era ? <b>{s.team}</b> : <img src={S.logo(s.team)} alt={s.team} loading="lazy" />)}{S.isSoccer && s.team ? clubWord(S.teamOf(s.team)?.name, true) : null}</td>
                    <td>{s.age}</td>
                    <td>{s.ovr}{s.dbOvr ? `/${s.dbOvr}` : ''}</td>
                    <td>{S.isSoccer && s.draws != null ? `${s.wins}-${s.draws}-${s.losses}` : `${seasonRecord(s).wins}-${seasonRecord(s).losses}`}</td>
                    {cols.map(k => <td key={k}>{s.stats?.[k] == null ? '—' : fmtK(S, k, s.stats[k])}</td>)}
                    {dcols.map(([k], i) => <td key={`d${k}`} className={i ? undefined : 'cr-seasons-def'}>{s.def ? fmt(s.def[k]) : '—'}</td>)}
                    <td className="cr-seasons-ico">{s.champion && <IconRing size={13} />}{s.award && <IconTrophy size={13} />}{s.allPro ? <IconMedal size={13} /> : s.proBowl ? <IconStar size={13} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {a.seasons.some(s => honorsOf(s, S, pos).length) && (
          <div className="ag-card">
            <div className="ag-card-head"><span className="ag-eyebrow">AWARDS AND HONORS</span></div>
            <ul className="cr-past-honors">
              {a.seasons.filter(s => honorsOf(s, S, pos).length).map(s => <li key={s.year}><b>{S.isSoccer ? seasonOf(s.season) : s.season}</b><span>{honorsOf(s, S, pos).join(', ')}</span></li>)}
            </ul>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
// ── The player: model + the traits around it ─────────────────────────────────

// The model wears the team's colors (the chips keep their players, grades and faces)
function Model({ c, devPick }) {
  const attr = attrOf(c)
  const tw = isTwoWay(c)
  // a trait that can't go up says why when it's tapped
  const [why, setWhy] = useState(null)
  const whyT = useRef(0)
  useEffect(() => () => clearTimeout(whyT.current), [])
  const tellWhy = t => { const w = upgradeBlock(c, t); if (!w) return; clearTimeout(whyT.current); setWhy({ text: w, k: Date.now() }); whyT.current = setTimeout(() => setWhy(null), 3200); sfx('tap') }
  const cap = captainOf(c)
  // (his figure in his face's skin, so the face and the body match: a career with a face of its own)
  const shown = useMemo(() => { const b = c.era ? figureBuild(c, jerseyOf(c), cap) : inTeamColors(c.build, c.fit, jerseyOf(c), cap); const sk = c.face?.skin; return sk && b ? Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v && typeof v === 'object' && 'skinColor' in v ? { ...v, skinColor: sk } : v])) : b }, [c.build, c.fit, c.number, c.team, c.roster, cap.on, cap.years, c.face?.skin]) // eslint-disable-line react-hooks/exhaustive-deps
  // (owner 12-16: the ratings are the cards they were, each with its player's jersey and name; the figure and the
  // overall stand on the page beside them)
  const Card = ({ t }) => {
    const ch = c.build[t]
    const maxed = !!ch && maxedTrait(ch.val, ch, t)
    const canUp = !!devPick && canUpgrade(c, t)
    const cost = upgradeCost(ch?.val, c, t)
    // (the price of the next grade shows whenever there are points to spend, short of it or not: A and up cost more,
    // and a trait that won't take the points has to say why before it's tapped)
    const price = !!devPick && cost > 1 && (canUp || trainable(c, t))
    // the trait's training window (the age ladder: the body first, then the technique), out
    // in the open: train it before it shuts (its own line under the player's name, so a phone
    // never cuts it off). Only while there's a point to spend: otherwise there's nothing to do
    // about it. A technique trait shows its window only as it nears the end
    const w0 = !maxed && (c.dev?.points ?? 0) > 0 ? trainWindow(c, t) : null
    const w = w0 && (w0.tier !== 'tech' || w0.left <= 4) ? w0 : null
    // a trait that ages (lib/careerAging.js): about to slip this offseason (a point holds it), a slipped grade
    // he can win back, or held already by this offseason's work
    const work = devPick ? vetWork(c, t) : null
    const heldNow = c.phase === 'offseason' && ch?.workY === c.year + 1
    const winTag = work ? <em className={`cr-trait-win${work.kind === 'hold' ? ' is-last' : ''}`}>{work.kind === 'hold' ? 'DROPS THIS YEAR' : 'WIN BACK'}</em> : heldNow ? <em className="cr-trait-win">HELD THIS YEAR</em> : !w ? null : !w.open ? <em className="cr-trait-win is-closed">CLOSED</em> : w.left <= 1 ? <em className="cr-trait-win is-last">LAST YEAR</em> : w.late ? <em className="cr-trait-win">2× COST</em> : <em className="cr-trait-win">TRAIN TO AGE {w.until}</em>
    return (
      <div className={`cr-trait${canUp ? ' can-up' : ''}`} onClick={canUp ? () => devPick(t) : () => tellWhy(t)} role="button">
        <TraitFace c={c} ch={ch} />
        <span className="cr-trait-txt"><b>{(attr[t]?.label ?? t).replace('/', '/\u200b')}</b><small>{(c.sport === 'soccer' ? ch?.qb : null) || nick(ch?.qbFull) || '—'}{ch?.upgraded ? ` +${ch.upgraded}` : ''}{ch?.faded ? ` −${ch.faded}` : ''}</small>{maxed && !work && !heldNow ? <em className="cr-trait-max">MAXED</em> : winTag ?? (specialtyOf(c)?.traits?.includes(t) ? <em className="cr-trait-win">SPECIALTY</em> : null)}</span>
        <span className="cr-trait-gc"><span className="cr-trait-g" style={{ background: gradeColor(ch?.val ?? 0) }}>{valToGrade(ch?.val ?? 0)}</span>{price && <span className="cr-trait-cost">{cost} PTS</span>}</span>
      </div>
    )
  }
  return (
    <div className="cr-ps ag-pop">
      <div className={`cr-model cr-ps-fig${c.sport === 'bucket' || c.sport === 'soccer' || c.sport === 'baseball' ? ' cr-model--bucket' : ''}`}>
        {tw ? <span className="cr-ps-ovr cr-ps-ovr--tw"><b>{c.ovr}</b><small>WR</small><b>{dbOvrOf(c)}</b><small>DB</small></span> : <span className="cr-ps-ovr"><b>{c.ovr}</b><small>OVR</small></span>}
        <div className="cr-ps-body"><Silhouette build={shown} types={tw ? c.types.filter(t => !TW_DB_ONLY.includes(t)) : c.types} attrMap={attr} isBucket={c.sport === 'bucket'} isSoccer={c.sport === 'soccer'} {...(c.sport === 'baseball' ? { isBaseball: true, baseballPos: c.pos, logoDir: '/logos/mlb/' } : {})} isRB={c.pos === 'rb'} isWR={c.pos === 'wr'} isTE={c.pos === 'te'} isDB={c.pos === 'db'} isDL={c.pos === 'dl'} isLB={c.pos === 'lb'} isOL={c.pos === 'ol'} isK={c.pos === 'k'} {...(c.sport === 'bucket' ? { headUrl: careerFaceUrl(c) } : {})} modelOnly /></div>
      </div>
      <div className="cr-ps-side">
        <div className={`cr-traits${tw || c.types.length % 2 ? ' is-list' : ''}`}>
          {devPick && (() => {
            const n = ladderNote(c)
            return n && <p className={`cr-train-note${n.last ? ' is-last' : ''}`}>{n.text}</p>
          })()}
          {tw && <span className="ag-eyebrow cr-tw-head">OFFENSE, WIDE RECEIVER</span>}
          {(tw ? c.types.filter(t => !TW_DB_ONLY.includes(t)) : c.types).map(t => <Card key={t} t={t} />)}
          {/* two-way: the corner's own five (his speed, size, hands and body control already play on both sides) */}
          {tw && <span className="ag-eyebrow cr-tw-head cr-tw-def">DEFENSE, CORNERBACK</span>}
          {tw && <p className="cr-tw-note">CARRIED OVER: SPEED, SIZE, HANDS TO BALL SKILLS, BODY CONTROL TO FLUIDITY</p>}
          {tw && TW_DB_ONLY.map(t => <Card key={t} t={t} />)}
        </div>
        {/* body work: a point into durability, fewer games missed. Always shown: tapped when it can't go up, it says why */}
        {c.pos !== 'k' && (() => {   // (a kicker is never hurt: no durability to work on)
          const maxed = bodyMaxed(c), can = !!devPick && canBodyWork(c), cost = bodyCost(c)
          return (
            <div className="cr-traits is-list cr-body">
              <div className={`cr-trait${can ? ' can-up' : ''}`} onClick={can ? () => devPick('__body') : () => tellWhy('__body')} role="button">
                <span className="cr-trait-av" aria-hidden="true"><IconShield size={16} /></span>
                <span className="cr-trait-txt"><b>DURABILITY</b><small>Body work: fewer injuries, a longer career{c.bodyWork ? ` +${c.bodyWork}` : ''}</small>{maxed && <em className="cr-trait-max">MAXED</em>}</span>
                <span className="cr-trait-gc"><span className="cr-trait-g" style={{ background: gradeColor((c.durability ?? 5) * 1.1) }}>{gradeOf((c.durability ?? 5) * 1.1)}</span>{can && cost > 1 && <span className="cr-trait-cost">{cost} PTS</span>}</span>
              </div>
            </div>
          )
        })()}
        {why && <p key={why.k} className="cr-why" role="status">{why.text}</p>}
      </div>
    </div>
  )
}
// the small extras on top of the resume: camp wins, shoe deals, All-Star Saturday titles, money earned
function Extras({ c }) {
  const x = legacyExtras(c)
  const fc = c.sport === 'soccer'
  const rows = [[fc ? 'Pre-season' : 'Camp', x.camp], [fc ? 'Boot deals' : 'Shoe deals', x.shoe], ['All-Star Saturday', x.allStar], ['Other awards', x.awards], ['Earnings', x.earnings]].filter(([, n]) => n > 0)
  if (!rows.length) return null
  return <p className="cr-legacy-extras">{rows.map(([k, n]) => <span key={k} className="gain">{k} +{n} <LegacyIco /></span>)}</p>
}

function LegacyMeter({ c, slim = false, onOpen = null }) {
  const L = legacyOf(c)
  const [how, setHow] = useState(false)
  const tierMin = [...legacyTiers(c)].reverse().find(([m]) => L.score >= m)[0]
  const pct = L.next ? Math.min(100, Math.round(((L.score - tierMin) / (L.next.at - tierMin)) * 100)) : 100
  // (soccer's hub: one thin strip over the tabs, the whole meter on the CAREER tab)
  // (the path: the strip over the tabs is the new strip in one line: the tier, the points and the next tier on the bar)
  if (slim && CAREER_HUB_V2) return (
    <button type="button" className="cr-lgs cr-lgs--top" onClick={onOpen} aria-label={`Legacy: ${L.tier}, ${L.score} points. Open the career tab`}>
      <span className="cr-lgs-row">
        <b className="cr-lgs-tier" style={{ color: legacyColor(c) }}>{L.tier.toUpperCase()}</b>
        <span className="cr-lgs-meter">
          <span className="cr-lgs-ends"><b>{L.score}<small> LEGACY PTS</small></b><em>{L.next ? <>{L.next.name.toUpperCase()} <b>{L.next.at}</b></> : 'THE TOP TIER'}</em></span>
          <span className="cr-legacy-bar"><span style={{ width: `${Math.max(3, pct)}%` }} /></span>
        </span>
      </span>
    </button>
  )
  if (slim) return (
    <button type="button" className="cr-legacy cr-legacy--slim" onClick={onOpen} aria-label={`Legacy: ${L.tier}, ${L.score} points. Open the career tab`}>
      <div className="cr-legacy-top"><span className="ag-eyebrow">LEGACY, {L.tier.toUpperCase()}</span><b><LegacyIco sm={false} /> {L.score}<small> PTS</small></b></div>
      <div className="cr-legacy-bar"><span style={{ width: `${Math.max(3, pct)}%` }} /></div>
    </button>
  )
  // (owner 12-16: one strip on the page, not a box of prose: the tier, the points on the bar with the next tier named
  // at its end, the place among the careers as one stat. How the points are scored is a sheet, a tap away)
  const who = c.sport === 'soccer' ? 'ATTACKER' : String(POS_LABEL[c.pos] ?? '').toUpperCase()
  const many = /S$/.test(who) ? who : `${who}S`   // (a label that is already a plural, as DBs, takes no second S)
  return (
    <div className="cr-lgs">
      <div className="cr-lgs-row">
        <b className="cr-lgs-tier" style={{ color: legacyColor(c) }}>{L.tier.toUpperCase()}</b>
        <div className="cr-lgs-meter">
          <span className="cr-lgs-ends"><b>{L.score}<small> LEGACY PTS</small></b><em>{L.next ? <>{L.next.name.toUpperCase()} <b>{L.next.at}</b></> : 'THE TOP TIER'}</em></span>
          <div className="cr-legacy-bar"><span style={{ width: `${Math.max(3, pct)}%` }} /></div>
        </div>
        <span className="cr-lgs-rank">{L.ranked ? <><b>NO. {L.rank}</b> {who}, ALL-TIME</> : L.of > 1 ? <>OUTSIDE THE TOP {L.of} {many}</> : 'UNRANKED'}</span>
        <button type="button" className="cr-lgs-how" onClick={() => { setHow(true); sfx('tap') }}>SCORING <IconCaret dir="right" size={12} /></button>
      </div>
      {c.sport === 'nfl' && <GoatBoard c={c} L={L} />}
      {how && <ModeSheet title="Legacy points" onClose={() => setHow(false)} className="cr-lgs-sheet">
        {sportOf(c).ui?.legacyHow ? <p className="cr-legacy-how">{sportOf(c).ui.legacyHow}</p> : <p className="cr-legacy-how">Points come from seasons played, {sportOf(c).honor}s, {sportOf(c).first} teams, {c.pos === 'k' ? '' : c.pos === 'ol' ? 'Protector of the Year awards, ' : `${AWARD_NAME[c.pos]}s, ${c.sport === 'bucket' ? `${eraHasFor(c, 'fmvp') ? 'Finals MVPs, ' : ''}${eraHasFor(c, 'DPOY') ? 'Defensive Player of the Year awards, ' : ''}scoring titles, ` : ''}`}rings, playoff runs, records and the career's numbers.</p>}
        <Extras c={c} />
      </ModeSheet>}
    </div>
  )
}

// soccer, the meetings done: the clubs that came away keen and are about to offer (the offers are worked out from the
// meetings and the trials, lib/careerSoccer.js soccerOffers: the same call the OFFERS button makes, so the line is true)
function keenLine(c, list, teamName) {
  const and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0])
  const fans = list.filter(x => x.a[x.answer]?.stock > 0).map(x => x.team)
  if (!fans.length) return '. No club came away sold, so it comes down to the trials.'
  let offering = null
  try { offering = (sx().offers?.(c)?.draft?.offers ?? []).map(o => o.team) } catch { offering = null }
  if (!offering) return `. The ${fans.length > 1 ? 'meetings' : 'meeting'} with ${and(fans.map(teamName))} went well.`
  const keen = fans.filter(t => offering.includes(t))
  return keen.length ? `. ${and(keen.map(teamName))} came away the keenest.` : `. The ${fans.length > 1 ? 'meetings' : 'meeting'} with ${and(fans.map(teamName))} went well, but ${fans.length === 1 ? 'no offer has followed' : fans.length === 2 ? 'neither has made an offer' : 'none of them has made an offer'}. The offers come from clubs that watched the trials.`
}

// ── Draft ───────────────────────────────────────────────────────────────────
function Draft({ c, setCareer }) {
  const S = sportOf(c), logoFor = S.logo, teamName = short => S.teamOf(short).name
  const soccer = !!S.isSoccer
  const [step, setStep] = useState(c.step === 'trivia' ? 'interview' : c.step ?? 'combine')   // eslint-disable-line
  const [shown, setShown] = useState(0)
  // Sandbox: the team that drafts him, picked before the draft (null: wherever the draft takes him, as always)
  const [draftTo, setDraftTo] = useState(null)
  const [teamPick, setTeamPick] = useState(false)
  const canPickTeam = !!c.sandbox && !soccer
  const pickTeams = useMemo(() => S.teams.map(t => ({ ...t, logo: t.logo ?? logoFor(t.short) })), [S]) // eslint-disable-line react-hooks/exhaustive-deps
  // an answer lands: that team's interest, up or down, for a moment
  const [flash, setFlash] = useState(null)
  const flashT = useRef(null)
  const F = useFootSlot('cr-foot')   // (phone: each pre-draft screen fits, its next step held at the bottom)
  const flashIt = (team, st) => { if (!st) return; clearTimeout(flashT.current); setFlash({ team, up: st > 0, k: Date.now() }); flashT.current = setTimeout(() => setFlash(null), 1300) }
  useEffect(() => () => clearTimeout(flashT.current), [])
  const range = stockText(c).toUpperCase()
  const go = s => { setStep(s); setCareer({ ...c, step: s }); sfx('tap') }
  const head = (kicker, title) => (
    <div className="ag-screen-head"><div><span className="ag-eyebrow">{kicker}</span><h1 className="ag-h1">{title}</h1></div><span className="cr-stock"><small>{soccer ? 'THE SCOUTS SAY' : 'PROJECTED'}</small><b>{range}</b></span></div>
  )
  // a career saved before the interviews had teams: set them up
  useEffect(() => { if (step === 'interview' && !c.draft.interviews?.[0]?.team) setCareer(setupInterviews({ ...c, step: 'interview' })) }, [step]) // eslint-disable-line
  // (football: the draft class, Franchise's, loads while he works out and sits with the teams)
  useEffect(() => { if (c.sport === 'nfl') loadDraftClass() }, [c.sport])
  // football and basketball: an interview can be skipped, and the combine sat out (soccer and baseball keep theirs)
  const canSkipTalk = c.sport === 'nfl' || c.sport === 'bucket'
  // draft day: the picks tick by until yours
  useEffect(() => {
    if (step !== 'day' || !c.draft.picks) return
    if (shown >= c.draft.picks.length) return
    const id = setTimeout(() => { setShown(n => n + 1); sfx(shown + 1 === c.draft.picks.length ? 'claim' : 'tick') }, shown === 0 ? 500 : 650)
    return () => clearTimeout(id)
  }, [step, shown, c.draft.picks])
  // soccer's academy: the offers from the clubs, in place of draft day
  if (soccer && step === 'offers') {
    const offers = c.draft.offers ?? []
    return (
      <div className={`ag-screen ${S.screen} cr${F.cls}`}>
        {head('THE ACADEMY, FIRST CONTRACT', `${offers.length} ${offers.length === 1 ? 'club wants' : 'clubs want'} ${nick(c.name)}`)}
        <div className="ag-screen-body">
          <div className="cr-offers ag-pop">
            <span className="ag-eyebrow">PICK ONE, A FIRST PROFESSIONAL CONTRACT</span>
            {offers.map(o => (
              <button key={o.team} className="cr-offer" onClick={() => { setCareer(signAcademy(c, o)); sfx('purchase'); haptic('success') }}>
                <img src={logoFor(o.team)} alt="" />
                <span className="cr-offer-txt"><b>{o.fit.name}</b><small>{o.pitch}</small><i>{o.fit.conf}, {o.fit.status}, {o.stand.role === 'Starter' ? 'First choice' : `${o.stand.role === 'Rotation' ? 'Rotation' : 'Bench'}, behind ${o.stand.behind}`}{o.met ? ', met with him' : ''}</i></span>
                <span className="cr-offer-money"><b>{wageText(o.perYear, o.team).replace(' a week', '')}</b><small>A WEEK, {o.years} YRS</small></span>
              </button>
            ))}
          </div>
          <Comp c={c} />
        </div>
        {F.slot}
      </div>
    )
  }
  if (step === 'combine') {
    const next = c.draft.combine.find(d => d.score == null)
    const allDone = !next
    return (
      <FootSlot.Provider value={F.el}>
      <div className={`ag-screen ${S.screen} cr${F.cls}`}>
        {head(`${S.ui?.combine ?? (soccer ? 'ACADEMY TRIALS' : eraWords(c, 'THE COMBINE'))}, ${posTag(c)}`, allDone ? (soccer ? `${nick(c.name)}'s trials` : `${nick(c.name)}'s numbers`) : next.label)}
        <div className="ag-screen-body">
          {c.college && <p className="cr-note cr-college">Out of {c.sport === 'bucket' ? 'College Basketball' : 'College Football'}: {c.college.seasons?.length ? c.college.line : <>{c.college.schoolName ?? c.college.school}{c.college.line ? `, ${c.college.line}` : ''}</>}</p>}
          {c.hs?.done && <p className="cr-note cr-college">High school: {hsLine(c.hs, schoolTitle)}</p>}
          {!allDone && <CareerGame c={c} setCareer={setCareer} skipAll={false} retry redo key={next.id} game={next.id} build={c.build} pos={combinePos(c)} seed={`${c.seed}-cb-${next.id}`} lock={`${c.seed}-cb-${next.id}`} onDone={res => setCareer(recordCombine(c, next.id, res.score, res.raw))} />}
          <div className="cr-drills ag-pop">
            {c.draft.combine.map((d, i) => (
              <div key={d.id} className={`cr-drill${d.score == null ? ' is-wait' : ''}`}>
                <span className="cr-drill-txt"><b>{d.label}</b><small>{attrOf(c)[d.trait]?.label ?? d.trait}</small></span>
                <span className="cr-drill-bar"><span style={{ width: `${d.pct == null ? 0 : Math.round(Math.max(6, Math.min(100, 50 + d.pct * 50)))}%`, background: (d.pct ?? 0) >= .35 ? '#22c55e' : (d.pct ?? 0) >= -.35 ? '#eab308' : '#f97316' }} /></span>
                <b className="cr-drill-n">{d.text ?? '—'}</b>
              </div>
            ))}
          </div>
          {allDone ? (
            <>
              <p className="cr-note ag-pop">{S.ui?.combineDone ? S.ui.combineDone(c) : canSkipTalk && c.draft.combine.some(d => d.dnp) ? eraWords(c, `${c.name} sat out ${c.draft.combine.every(d => d.dnp) ? 'the combine' : 'the rest of the combine'}. Teams go off his ${c.sport === 'bucket' ? 'film and private workouts' : 'tape and his pro day'}, and the projection moved with it. Next: four teams picking near his projected range want a sit-down.`) : soccer ? `The scouts saw every trial, and their report moved with it. Next: the coaches and scouts at four clubs want to sit down with ${c.name}.` : `Scouts saw the whole workout, and the projection moved with it. Next: four teams picking near ${c.name}'s projected range want a sit-down.`}</p>
              <Foot><button className={`ag-btn${IS_APP ? ' ag-btn--gold' : ''} tk-intro-go`} onClick={() => { setCareer(setupInterviews({ ...c, step: 'interview' })); setStep('interview'); sfx('tap') }}>{soccer ? 'MEET THE CLUBS' : 'THE INTERVIEWS'} <IconArrow size={16} /></button></Foot>
            </>
          ) : (
            <>
              <p className="cr-note">{soccer ? `${{ 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' }[c.draft.combine.length] ?? c.draft.combine.length} trials in front of the scouts. Each one can be taken again once.` : `${c.draft.combine.length === 2 ? 'Two' : 'Three'} drills, one go each.`}</p>
              {canSkipTalk && <p className="cr-note">{c.era ? eraWords(c, c.sport === 'bucket' ? 'Top prospects often skip the drills at the NBA combine. Teams go off his college film and his private workouts instead.' : 'Top prospects sometimes sit it out. Teams go off his college tape and his pro day instead.') : c.sport === 'bucket' ? 'Top prospects often skip the drills at the NBA combine. Teams go off his college film and his private workouts instead.' : 'Top prospects sometimes sit it out: Fernando Mendoza skipped the 2026 combine. Teams go off his college tape and his pro day instead.'}</p>}
              <button className="ag-btn ag-btn--ghost" onClick={() => { setCareer(skipCombine(c)); sfx('tap') }}>{S.ui?.combineSkip ?? (soccer ? 'SKIP THE TRIALS' : canSkipTalk ? (c.draft.combine.some(d => d.score != null) ? 'SKIP THE REST' : eraWords(c, 'SKIP THE COMBINE')) : 'SKIP COMBINE')}</button>
            </>
          )}
          {/* the comp, from the start of the pre-draft: who this build plays like */}
          <Comp c={c} />
        </div>
        {F.slot}
      </div>
      </FootSlot.Provider>
    )
  }
  if (step === 'interview') {
    const list = c.draft.interviews ?? []
    if (!list[0]?.team) return null
    const i = list.findIndex(x => x.answer == null)
    const done = i < 0
    const it = list[i]
    // (phone: the question first, above the fold; how it works and the comp under it, as soccer does)
    const qFirst = soccer || F.fit
    return (
      <FootSlot.Provider value={F.el}>
      <div className={`ag-screen ${S.screen} cr${F.cls}`}>
        {head(soccer ? 'THE SCOUTS AND COACHES' : 'THE INTERVIEWS', done ? (soccer ? 'Meetings done' : 'Interviews done') : `${soccer ? 'Meeting' : 'Interview'} ${i + 1} of ${list.length}`)}
        <div className="ag-screen-body">
          {flash && <div key={flash.k} className={`cr-flash${flash.up ? ' is-up' : ' is-down'}`} aria-live="polite"><img src={logoFor(flash.team)} alt="" /><span className="cr-flash-arrow"><IconCaret dir={flash.up ? 'up' : 'down'} size={14} /></span><small>INTEREST {flash.up ? 'UP' : 'DOWN'}</small></div>}
          {!qFirst && <Comp c={c} />}
          {i === 0 && !qFirst && (
            <div className="cr-howto ag-pop">
              <span className="ag-eyebrow">HOW INTERVIEWS WORK</span>
              <p>{canSkipTalk ? 'Four teams picking near his projected range sit him down, one question each. A good answer raises that team\'s interest and moves his stock up about two picks. A bad one can take him off that team\'s board. Skipping a meeting tells the team he isn\'t interested, and it cools on him a little.' : 'Four teams picking near his projected range sit him down, one question each. A good answer raises that team\'s interest and moves his stock up about two picks; a bad one does the opposite. On draft day, a team that liked him is likelier to take him when he\'s still on the board at its pick.'}</p>
            </div>
          )}
          {/* (Sandbox: who drafts him, from the first interview on, not only once they're done: a player didn't find it, 11-22) */}
          {canPickTeam && (
            <div className="cr-contract cr-jersey cr-draft-to">
              <span><span className="ag-eyebrow">SANDBOX, DRAFTED BY</span>{draftTo ? <b className="cr-draft-to-team"><img src={logoFor(draftTo)} alt="" />{teamName(draftTo)}</b> : <b>Wherever the draft takes him</b>}</span>
              <span className="cr-draft-to-acts">
                {draftTo && <button type="button" className="cr-jersey-go cr-draft-to-clear" onClick={() => { setDraftTo(null); sfx('tap') }}>CLEAR</button>}
                <button type="button" className="cr-jersey-go" onClick={() => { setTeamPick(true); sfx('tap') }}>{draftTo ? 'CHANGE' : 'PICK A TEAM'}</button>
              </span>
            </div>
          )}
          {teamPick && <TeamPickerModal anyTeam teams={pickTeams} eyebrow="Sandbox, The Draft" onCancel={() => setTeamPick(false)} onSelect={t => { setDraftTo(t.short); setTeamPick(false) }} />}
          {!done ? (
            <div className="cr-q ag-pop" key={i}>
              <div className="cr-q-team"><img src={logoFor(it.team)} alt="" /><span><b>{teamName(it.team)}</b><small>{it.who.toUpperCase()}</small></span></div>
              <p className="cr-q-text">"{it.q}"</p>
              <div className="cr-q-opts">{it.a.map((a, k) => <button key={k} className="cr-q-opt" onClick={() => { setCareer(answerInterview(c, i, k)); flashIt(it.team, a.stock); sfx(a.stock > 0 ? 'claim' : a.stock < 0 ? 'deny' : 'tap') }}>{a.t}</button>)}</div>
              {canSkipTalk && <button className="ag-btn ag-btn--ghost cr-q-skip" onClick={() => { setCareer(answerInterview(c, i, SKIP_TALK)); flashIt(it.team, -1); sfx('tap') }}>{`SKIP THE ${nick(teamName(it.team)).toUpperCase()} INTERVIEW`}</button>}
            </div>
          ) : (
            <div className="cr-q ag-pop">
              {soccer
                ? <p className="cr-q-text">The meetings are done. The scouts have {c.name} down as {/^[aeiou]/i.test(stockText(c)) ? 'an' : 'a'} <b>{stockText(c).toLowerCase()}</b>{keenLine(c, list, teamName)}</p>
                : <p className="cr-q-text">The interviews are done. {c.name} is projected to go <b>{stockText(c).toLowerCase()}</b>{(() => { const fans = list.filter(x => !talkSkipped(x) && x.a[x.answer]?.stock > 0).map(x => nick(teamName(x.team))), skipped = list.filter(talkSkipped).map(x => nick(teamName(x.team))), and = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l[0]); return `${fans.length ? `. The ${and(fans)} came away the most interested.` : '. No team came away sold, so it comes down to need.'}${skipped.length ? ` He skipped the ${and(skipped)}.` : ''}` })()}</p>}
              <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={async () => { if (c.sport === 'nfl') await loadDraftClass(); setCareer(runDraft({ ...c, step: 'day', ...(canPickTeam && draftTo ? { draftTeam: draftTo } : null) })); setStep(soccer ? 'offers' : 'day'); setShown(0); sfx('whistle') }}>{soccer ? 'THE OFFERS' : 'DRAFT DAY'} <IconArrow size={16} /></button></Foot>
            </div>
          )}
          {/* (soccer: the question first, above the fold; how the meetings work and the comp under it) */}
          {!soccer && qFirst && i === 0 && (
            <div className="cr-howto ag-pop">
              <span className="ag-eyebrow">HOW INTERVIEWS WORK</span>
              <p>{canSkipTalk ? 'Four teams picking near his projected range sit him down, one question each. A good answer raises that team\'s interest and moves his stock up about two picks. A bad one can take him off that team\'s board. Skipping a meeting tells the team he isn\'t interested, and it cools on him a little.' : 'Four teams picking near his projected range sit him down, one question each. A good answer raises that team\'s interest and moves his stock up about two picks; a bad one does the opposite. On draft day, a team that liked him is likelier to take him when he\'s still on the board at its pick.'}</p>
            </div>
          )}
          {soccer && i === 0 && (
            <div className="cr-howto ag-pop">
              <span className="ag-eyebrow">HOW THE MEETINGS WORK</span>
              <p>Four clubs at his level sit him down, one question each. A good answer raises that club’s interest and lifts what the scouts think of him; a bad one does the opposite. A club that liked him is likelier to offer him a contract.</p>
            </div>
          )}
          {qFirst && <Comp c={c} />}
        </div>
        {F.slot}
      </div>
      </FootSlot.Provider>
    )
  }
  // day: the ticker, then the landing spot
  const picks = c.draft.picks ?? []
  const mine = c.draft.pick
  const landed = shown >= picks.length
  return (
    <FootSlot.Provider value={F.el}>
    <div className={`ag-screen ${S.screen} cr cr--team${F.cls}${eraLook(c)}`} style={landed ? teamVars(c.fit) : undefined}>
      <div className="ag-screen-head"><div><span className="ag-eyebrow">DRAFT DAY</span><h1 className="ag-h1">{landed ? (mine?.udfa ? 'Signed' : 'Drafted') : 'On the clock'}</h1></div></div>
      <div className="ag-screen-body">
        <div className="cr-ticker ag-pop">
          {picks.slice(0, shown).map((p, pi) => (
            <div key={p.terr ? `t${pi}` : p.o} className={`cr-pick${p.you ? ' is-you' : ''}`}>
              {/* (a territorial pick, basketball through 1965: made before the first round, it has no number) */}
              <span className="cr-pick-n">{p.udfa ? <small>UNDRAFTED</small> : p.terr ? <small>{p.label ?? 'Territorial pick'}</small> : <><small>RD {p.round}</small>{p.slot}</>}</span>
              <img src={logoFor(p.team)} alt="" />
              <span className="cr-pick-txt">{p.you ? <b><Scramble text={`${c.name}, ${posTag(c)}`} ms={900} /></b> : <><b><Scramble text={p.player} ms={500} /></b><small>{p.pos}{p.col ? `, ${p.col}` : ''}</small></>}{p.trade && <small className="cr-pick-trade">TRADED UP</small>}</span>
            </div>
          ))}
          {!landed && <div className="cr-pick is-wait"><span className="bt-dots"><i /><i /><i /></span> {picks[shown] ? `The ${nick(teamName(picks[shown].team))} are on the clock…` : ''}</div>}
        </div>
        {landed && draftCall(c) && <p className="cr-call ag-pop">{draftCall(c)}</p>}
        {landed && mine && c.fit && (
          <>
            <div className="cr-land ag-pop" style={{ '--tc': c.fit.color }}>
              <img src={logoFor(c.team)} alt="" className="cr-land-logo" />
              <div className="cr-land-txt">
                <span className="ag-eyebrow">{mine.udfa ? 'UNDRAFTED FREE AGENT' : `${(c.era && mine.round ? `Round ${mine.round}, Pick ${mine.slot}` : pickText(mine.o, c.sport)).toUpperCase()}, NO. ${mine.o} OVERALL`}</span>
                <b>{c.fit.name}</b>
                <small>{S.x?.landText ? S.x.landText(c) : <>Rookie deal: {c.contract.years} {c.contract.years === 1 ? 'yr' : 'yrs'}, {cash(c, c.contract.perYear)} a year{c.contract.option ? (S.isBucket ? ', team options' : ', 5th-year option') : ''}</>}</small>
              </div>
            </div>
            <Lineup c={c} />
            <TeamFit c={c} />
            <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setCareer({ ...c, phase: 'preseason', step: null }); sfx('purchase'); haptic('success') }}>{S.ui?.signDraft ?? 'SIGN THE ROOKIE DEAL'} <IconArrow size={16} /></button></Foot>
          </>
        )}
      </div>
      {F.slot}
    </div>
    </FootSlot.Provider>
  )
}

// ── The player comp: who this build plays like (the build screen shows the same card) ──
const Comp = ({ c }) => <PlayerComp c={c} who={c.name.toUpperCase()} />

// ── The team around you ──────────────────────────────────────────────────────
const initials = n => (n || '?').split(' ').map(w => w[0]).slice(0, 2).join('')
const shortName = n => { const p = (n || '').split(' '); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(' ')}` : n }
// the screen wears the team's color (a near-black primary hands over to the second color)
const lum = hex => { const n = parseInt((hex || '#000').slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255 }
const teamVars = f => (f ? { '--tc': lum(f.color) < 0.12 ? f.color2 : f.color, '--tc2': lum(f.color) < 0.12 ? f.color : f.color2 } : undefined)
// the team's 1–10 ratings on the grade scale
const teamGrade = v => Math.min(11, v * 1.1)
function TeamFit({ c }) {
  const S = sportOf(c), f = c.fit
  // (a football career saved before the groups: rebuild them from the old fields)
  const groups = f.groups ?? [...(c.pos !== 'qb' ? [{ k: 'QB', v: f.qb, names: [f.qbName] }] : []), { k: 'O-LINE', v: f.ol, names: [] }, { k: 'WEAPONS', v: f.weapons, names: [] }]
  // the division from the team itself (a career saved before the NBA had divisions read "Western Conference")
  const div = S.teamOf(f.short)?.div ?? f.div
  const G = ({ k, v, sub }) => <span className="cr-fit-g"><b style={{ color: gradeColor(v) }}>{gradeOf(v)}</b><small>{k}</small>{sub && <i>{sub}</i>}</span>
  if (S.isSoccer) return (
    <div className="cr-fit ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">THE CLUB AROUND {c.name.toUpperCase()}</span><span className="cr-fit-status">{f.status}</span></div>
      <div className="cr-fit-grid">
        <G k="ATTACK" v={teamGrade(f.off)} /><G k="DEFENCE" v={teamGrade(f.def)} />
        {groups.map(g => <G key={g.k} k={g.k} v={g.v} sub={g.names?.length === 1 ? nick(g.names[0]) : null} />)}
      </div>
      <div className="cr-fit-meta"><span>{f.conf}</span></div>
    </div>
  )
  return (
    <div className="cr-fit ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">THE {S.isBucket ? 'TEAM' : S.isBaseball ? 'CLUB' : S.side?.[c.pos] === 'def' ? 'DEFENSE' : 'OFFENSE'} AROUND {c.name.toUpperCase()}</span><span className="cr-fit-status">{f.status}</span></div>
      <div className="cr-fit-grid">
        {groups.map(g => <G key={g.k} k={g.k} v={g.v} sub={g.names?.length === 1 ? nick(g.names[0]) : null} />)}
        {/* (football: offG / defG, the rating on the units' own scale; a save from before them: the 1-10 rating) */}
        {S.side?.[c.pos] === 'def' && <G k="OFFENSE" v={f.offG ?? teamGrade(f.off)} />}<G k="DEFENSE" v={f.defG ?? teamGrade(f.def)} />
      </div>
      {/* (football: the coaching staff's grade, the part of the offense and defense ratings the units don't explain) */}
      <div className="cr-fit-meta"><span>{f.conf}{div && div !== f.conf ? `, ${div}` : ''}{f.coach != null ? `, Coaching ${gradeOf(f.coach)}` : ''}</span></div>
    </div>
  )
}
// The starting offense on a field: you in your spot if you've won it
function Lineup({ c }) {
  const S = sportOf(c)
  const L = useMemo(() => lineup(c), [c.roster, c.ovr, c.name, c.lastRole, c.contract, c.pos, c.active?.k]) // eslint-disable-line
  if (S.isBaseball) return <Suspense fallback={null}><BaseballLineup c={c} /></Suspense>
  const dc = L.depth
  // (on the formation, the player's name as the teammates' are: his whole name when it fits a spot, else his last name,
  // the way a broadcast's graphic sets it: "COLE NORWO..." was cut off)
  const fieldName = p => (p.you ? (c.name.length <= 9 ? c.name : nick(c.name)) : nick(p.name))
  const Man = ({ p, slot, field }) => { if (!p) return <span className="crl-man is-empty" />; const age = p.you ? c.age : p.age; return (
    <span className={`crl-man${p.you ? ' is-you' : ''}`}>
      <span className="crl-face">
        {p.you ? <CareerFace c={c} size={S.isBucket || S.isSoccer ? 48 : 34} /> : picOf(c, p) ? <img src={picOf(c, p)} alt="" loading="lazy" /> : <span className="crl-init">{initials(p.name)}</span>}
        <i style={{ background: gradeColor(ovrGradeVal(p.ovr)) }}>{p.ovr}</i>
      </span>
      {p.you ? <b className={`cr-me-name${field && fieldName(p).length > 10 ? ' is-long' : ''}`} style={{ color: legacyColor(c) }}>{field ? fieldName(p) : c.name}</b> : <b className={field && nick(p.name).length > 10 ? 'is-long' : undefined}>{S.isBucket || S.isSoccer ? shortName(p.name) : nick(p.name)}</b>}
      {(!S.isBucket || slot) && <small>{slot}</small>}
      {/* the starters' ages, like the bench's */}
      {age != null && <small className="crl-age">{S.isSoccer ? (p.rookie && age <= 20 ? 'ACADEMY, AGE ' : 'AGE ') : p.rookie ? (S.isBucket ? 'ROOKIE, AGE ' : 'ROOKIE ') : 'AGE '}{age}</small>}
    </span>
  ) }
  // a man in the formation: his place on the field; `low` drops his name a line, so the names along a crowded line of scrimmage clear each other
  const At = ({ p, slot, col, row, low, edge }) => (p ? <span className={`crl-at${low ? ' is-low' : ''}${edge ? ` is-${edge}` : ''}`} style={{ gridColumn: col, gridRow: row }}><Man p={p} slot={slot} field /></span> : null)
  const last = dc.ahead[dc.ahead.length - 1]
  if (S.isSoccer) {
    const role = soccerRole(c)
    const supply = c.fit?.groups?.find(g => g.k === 'SUPPLY')?.names ?? []
    return (
      <div className="ag-card crl ag-pop">
        <div className="ag-card-head"><span className="ag-eyebrow">{c.fit?.name?.toUpperCase()}, THE FORWARDS</span><span className={`crl-role${dc.starter ? ' is-on' : ''}`}>{role === 'Starter' ? 'FIRST CHOICE' : role.toUpperCase()}</span></div>
        <div className="crl-field crl-field--court">
          <div className="crl-row">{dc.all.slice(0, 1).map(p => <Man key={p.name} p={p} slot="ST" />)}</div>
          <div className="crl-row">{dc.all.slice(1, 4).map(p => <Man key={p.name} p={p} slot="ST" />)}</div>
        </div>
        <div className="crl-bench">
          <span className="ag-eyebrow">THE NO. 9 SHIRT</span>
          {dc.all.map((p, i) => (
            <span key={p.name + i} className={`crl-depth${p.you ? ' is-you' : ''}`}><i>{i === 0 ? 'ST1' : `ST${i + 1}`}</i><b>{p.name}</b><small>{p.out ? <em className="crl-out">{p.out}</em> : `${p.ovr} OVR, age ${p.age}`}</small></span>
          ))}
          {supply.length > 0 && <><span className="ag-eyebrow">THE SUPPLY</span><p className="cr-note">{supply.join(', ')}</p></>}
        </div>
        {!dc.starter && last && <p className="cr-note">Behind {last.name} for now. Score when he gets his chances and the shirt is {c.name}'s: the manager picks on form.</p>}
      </div>
    )
  }
  return (
    <div className="ag-card crl ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">{c.fit?.name?.toUpperCase()}, {S.isBucket ? 'STARTING FIVE' : S.side?.[c.pos] === 'def' ? 'STARTING DEFENSE' : 'STARTING OFFENSE'}</span><span className={`crl-role${dc.starter ? ' is-on' : ''}`}>{`${dc.starter ? 'STARTER' : S.isBucket ? 'BENCH' : 'BACKUP'}, ${eraWords(c, dc.label)}`}</span></div>
      {S.side?.[c.pos] === 'def' ? (
        // the defense, seen from behind it: the four down linemen on the line, a corner
        // out wide on each side, the linebackers behind the line and the safeties deep
        <div className="crl-field crl-form crl-form--def">
          {(() => {
            const dl = L.dl ?? [], edges = dl.filter(p => p.slot === 'edge'), dts = dl.filter(p => p.slot === 'dt')
            const mySlot = dbSpot(c)
            const db = (L.db ?? []).map(p => ({ ...p, slot: p.you ? mySlot : p.slot === 's' ? 's' : 'cb' }))
            const cbs = db.filter(p => p.slot === 'cb'), ss = db.filter(p => p.slot === 's')
            while (cbs.length > 2) ss.push(cbs.pop()); while (ss.length > 2) cbs.push(ss.pop())
            const front = [cbs[0], edges[0], dts[0], dts[1], edges[1], cbs[1]]
            const lbs = L.lb ?? [], back = lbs.length ? 3 : 2
            const tight = front.some(p => p && fieldName(p).length > 8)
            return <>
              <i className="crl-los" />
              <At p={cbs[0]} slot="CB" col={1} row={1} edge="l" />
              <At p={edges[0]} slot={`L${eraWords(c, 'EDGE')}`} col={2} row={1} low={tight} />
              <At p={dts[0]} slot="DT1" col={3} row={1} />
              <At p={dts[1]} slot="DT2" col={4} row={1} low={tight} />
              <At p={edges[1]} slot={`R${eraWords(c, 'EDGE')}`} col={5} row={1} />
              <At p={cbs[1]} slot="CB" col={6} row={1} edge="r" low={tight} />
              {/* (before 1980 the box scores and the programs read left, middle and right linebacker) */}
              <At p={lbs[1]} slot={(oldEraSeason(c) ?? 9999) < 1980 ? 'LLB' : 'WILL'} col={2} row={2} />
              <At p={lbs[0]} slot={(oldEraSeason(c) ?? 9999) < 1980 ? 'MLB' : 'MIKE'} col="3 / 5" row={2} />
              <At p={lbs[2]} slot={(oldEraSeason(c) ?? 9999) < 1980 ? 'RLB' : 'SAM'} col={5} row={2} />
              <At p={ss[0]} slot="S" col={2} row={back} />
              <At p={ss[1]} slot="S" col={5} row={back} />
            </>
          })()}
        </div>
      ) : S.isBucket ? (
        <div className="crl-field crl-field--court">
          {/* PG, SG and SF on the first row, PF and C on the second, each under his spot (lib/career.js hoopLineup) */}
          <div className="crl-row">{L.guard.map(p => <Man key={p.name} p={p} slot={eraWords(c, p.slot ?? 'G')} />)}</div>
          <div className="crl-row">{L.big.map(p => <Man key={p.name} p={p} slot={eraWords(c, p.slot ?? 'F/C')} />)}</div>
        </div>
      ) : twoWide(c) ? (
        // the base offense of the day (before 1990), seen from behind it: the split end on the line to the left, the five
        // linemen and the tight end, the flanker off the line to the right, the quarterback under center and two backs.
        // Before 1978 the pro set's words (split end, flanker, halfback and fullback, side by side); then the I, the
        // fullback in front of the tailback, and the receivers called receivers
        <div className="crl-field crl-form crl-form--off">
          {(() => {
            const pro = (oldEraSeason(c) ?? 9999) < 1978
            return <>
              <i className="crl-los" />
              <At p={L.wr[0]} slot={pro ? 'SE' : 'WR'} col={1} row={1} edge="l" />
              {L.ol.map((p, i) => <At key={p.name} p={p} slot={p.slot ?? ['LT', 'LG', 'C', 'RG', 'RT'][i]} col={i + 2} row={1} low={i % 2 === 0} />)}
              <At p={L.te[0]} slot="TE" col={7} row={1} />
              <At p={L.wr[1]} slot={pro ? 'FL' : 'WR'} col={8} row={2} edge="r" />
              <At p={L.qb[0]} slot="QB" col={4} row={2} />
              {pro ? <>
                <At p={L.rb[0]} slot="HB" col={3} row={3} />
                <At p={L.fb?.[0]} slot="FB" col={5} row={3} />
              </> : <>
                <At p={L.fb?.[0]} slot="FB" col={4} row={3} />
                <At p={L.rb[0]} slot="RB" col={4} row={4} />
              </>}
              {c.pos === 'k' && L.k?.[0] && <At p={L.k[0]} slot="K" col={6} row={pro ? 4 : 5} />}
            </>
          })()}
        </div>
      ) : (
        // 11 personnel, seen from behind the offense: a receiver split wide on each side, the
        // five linemen with the tight end on the right, the slot off the line, the quarterback
        // under center and the back behind him
        <div className="crl-field crl-form crl-form--off">
          <i className="crl-los" />
          <At p={L.wr[0]} slot="WR" col={1} row={1} edge="l" />
          {L.ol.map((p, i) => <At key={p.name} p={p} slot={p.slot ?? ['LT', 'LG', 'C', 'RG', 'RT'][i]} col={i + 2} row={1} low={i % 2 === 0} />)}
          <At p={L.te[0]} slot="TE" col={7} row={1} />
          <At p={L.wr[1]} slot="WR" col={8} row={1} edge="r" low />
          <At p={L.wr[2]} slot="SLOT" col="1 / 3" row={2} />
          <At p={L.qb[0]} slot="QB" col={4} row={2} />
          <At p={L.rb[0]} slot="RB" col={4} row={3} />
          {/* (a kicker's career: he's on the card too, behind the offense) */}
          {c.pos === 'k' && L.k?.[0] && <At p={L.k[0]} slot="K" col={6} row={3} />}
        </div>
      )}
      {S.isBucket ? (
      <div className="crl-bench">
        <span className="ag-eyebrow">BENCH</span>
        {L.reserves.map((p, i) => (
          <span key={p.name + i} className={`crl-depth crl-depth--bench${p.you ? ' is-you' : ''}`}><b>{p.you ? c.name : p.name}</b><small>{eraWords(c, hoopSpotOf(p))}, age {p.you ? c.age : p.age}</small><em style={{ background: gradeColor(ovrGradeVal(p.ovr)) }}>{p.ovr}</em></span>
        ))}
      </div>
      ) : (
      <div className="crl-bench">
        <span className="ag-eyebrow">DEPTH CHART, {c.pos === 'ol' ? OL_SPOT_NAME[olSpot(c)] : c.pos === 'dl' ? (dlSpot(c) === 'dt' ? 'DEFENSIVE TACKLE' : eraWords(c, 'EDGE') === 'DE' ? 'DEFENSIVE END' : 'EDGE') : c.pos === 'db' ? (dbSpot(c) === 's' ? 'SAFETY' : 'CORNERBACK') : POS_NAME[c.pos].toUpperCase()}</span>
        {dc.all.map((p, i) => (
          <span key={p.name + i} className={`crl-depth${p.you ? ' is-you' : ''}`}><i>{S.isBucket ? i + 1 : `${c.pos === 'ol' ? olSpot(c) : c.pos === 'dl' ? eraWords(c, dlSpotLabel(dlSpot(c))) : c.pos === 'db' ? (dbSpot(c) === 's' ? 'S' : 'CB') : POS_LABEL[c.pos]}${i + 1}`}</i><b>{p.name}</b><small>{p.out ? <em className="crl-out">{p.out}</em> : `${p.ovr} OVR, age ${p.age}`}</small></span>
        ))}
      </div>
      )}
      {!dc.starter && last && <p className="cr-note">Behind {last.name} for now. Outplay him and the job comes to {c.name}: the {S.isBucket ? 'minutes open' : 'starter\'s spot opens'} with injuries, slumps and trades.</p>}
    </div>
  )
}

// The coach asks him to move over a spot (basketball, in camp): he'd start there, he's coming off the bench at his
// own. The look of the season's moment cards; a yes moves him for good, a no keeps him where he is
const SPOT_WORD = { PG: 'point', SG: 'two', SF: 'three', PF: 'four', C: 'five' }
// (before the five positions, 1980: a guard, a forward, a center, as the box scores had them)
const OLD_SPOT_WORD = { G: 'in the backcourt', F: 'forward', C: 'center' }
function SpotMove({ c, m: m0, onAnswer }) {
  const old = eraWords(c, 'PF') !== 'PF', m = old ? { ...m0, from: eraWords(c, m0.from), to: eraWords(c, m0.to) } : m0
  return (
    <div className="sm-moment cr-spotmove ag-pop">
      <span className="ag-eyebrow">{c.sport === 'soccer' ? 'PRE-SEASON' : 'TRAINING CAMP'}, {m.from} TO {m.to}</span>
      <h3 className="sm-moment-title">A move to {m.to}</h3>
      <p className="sm-moment-body">{m.starter ? `${m.starter.name} has the ${m.from} job. ` : ''}The coach calls {c.name} into his office before camp: "I want you in the starting five. {old ? `Play ${OLD_SPOT_WORD[m.to] ?? m.to} for us` : `Play the ${SPOT_WORD[m.to]} for us`} and the job is yours."</p>
      <div className="sm-options">
        <button className="sm-option" onClick={() => onAnswer(true)}><b>Move to {m.to}</b><small>{m.over ? `Starts at ${m.to}, ahead of ${m.over.name} (${m.over.ovr}).` : `Starts at ${m.to}.`} Same build, same traits.</small></button>
        <button className="sm-option" onClick={() => onAnswer(false)}><b>Stay at {m.from}</b><small>{m.behind ? `Off the bench behind ${m.behind.name} (${m.behind.ovr}).` : 'Off the bench.'} He keeps working for the {m.from} job.</small></button>
      </div>
    </div>
  )
}

// his country's continental titles in a word: 2 EUROS, 1 COPA AMÉRICA (all the same tournament), else CONTINENTAL TITLES
const contWord = t => { const l = t.contTitles ?? [], one = l.length && l.every(x => x.short === l[0].short) ? String(l[0].short ?? l[0].name).toUpperCase() : null; return !one ? (l.length === 1 ? 'CONTINENTAL TITLE' : 'CONTINENTAL TITLES') : l.length === 1 || /S$/.test(one) ? one : one === 'COPA AMÉRICA' ? 'COPAS AMÉRICA' : `${one}S` }
// the league done: the tournament the summer holds, when there is one
const summerLine = c => { let sum = null; try { sum = sx().summer?.(c) ?? null } catch { sum = null } return sum?.wc ? ` Then the ${sum.wc} World Cup.` : sum?.cont ? ` Then the ${sum.cont.year} ${sum.cont.name}.` : '' }
// soccer, before a ball is kicked: what the season holds. The second tier (how a club gets out of it), Europe this
// season, and the tournament the summer ends with (the World Cup, the Euros, the Copa América: S.x.summer)
const EURO_COMP = { ucl: 'Champions League', uel: 'Europa League', uecl: 'Conference League' }
// the way up from each country's second tier, after the top two
const T2_WAY = { 'eng.1': 'the next four play off for the last place', 'esp.1': 'the next four play off for the last place', 'ita.1': 'third to eighth play off for the last place', 'ger.1': 'third plays the side sixteenth in the Bundesliga for the last place', 'fra.1': 'third to fifth play off for a tie with the side sixteenth in Ligue 1' }
// a continental title, the way it's said (the trophy overlay)
const CONT_TITLE = { euro: 'EUROPEAN CHAMPIONS', copa: 'COPA AMÉRICA WINNERS', afcon: 'CHAMPIONS OF AFRICA', asian: 'ASIAN CUP WINNERS', gold: 'GOLD CUP WINNERS' }
function soccerAhead(c) {
  const x = sx(), out = []
  if (x.isDown?.(c)) out.push(`${c.fit.name} are in ${x.tier2Name(c.team)} this season. The top two go up, and ${T2_WAY[sportOf(c).teamOf(c.team)?.league] ?? 'the play-offs settle the last place'}.`)
  if (c.europe && c.europeFor === c.team && EURO_COMP[c.europe]) out.push(`${EURO_COMP[c.europe]} football this season.`)
  let sum = null
  try { sum = x.summer?.(c) ?? null } catch { sum = null }
  if (sum?.wc) out.push(`The season ends with the ${sum.wc} World Cup: a place in the ${nationName(c.nation)} squad is there to be won.`)
  if (sum?.cont) out.push(`The season ends with the ${sum.cont.year} ${sum.cont.name}: a place in the ${nationName(c.nation)} squad is there to be won.`)
  return out
}

// The press conference before a season (lib/career.js pressFor, lib/careerPress.js): his first one with a team, or
// media day when there is something to ask him. The team's own question, three answers and a no comment; the look of
// the pre-draft interviews (cr-q)
function PressCard({ c, q, onAnswer }) {
  const S = sportOf(c)
  return (
    <div className="cr-q cr-press ag-pop">
      <span className="ag-eyebrow">{q.kicker}</span>
      <div className="cr-q-team"><img src={S.logo(c.team)} alt="" /><span><b>{c.fit?.name}</b><small>{q.who.toUpperCase()}</small></span></div>
      <p className="cr-q-text">"{q.q}"</p>
      <div className="cr-q-opts">{q.a.map((a, k) => <button key={k} className="cr-q-opt" onClick={() => onAnswer(k, a)}>{a.t}</button>)}</div>
      <button className="ag-btn ag-btn--ghost cr-q-skip" onClick={() => onAnswer(-1, null)}>NO COMMENT</button>
    </div>
  )
}

// ── Hub ─────────────────────────────────────────────────────────────────────
// an old era's season feed with the league's own news in it, at the week it happened (lib/eraTimeline.js eraInSeason:
// shown only, never saved on the career; today's careers get their feed as it is)
function leagueFeed(c, a, total) {
  if (!c.era) return a.feed
  const L = eraInSeason(c, a.k, total)
  if (!L.length) return a.feed
  const out = [...a.feed]
  for (const n of L) { let i = out.length; while (i > 0 && (out[i - 1].k ?? 0) > n.k) i--; out.splice(i, 0, n) }
  return out
}
export default function AppCareer({ career: c, setCareer, user, onNewBuild, onExit }) {
  const [tab, setTab] = useState('season')
  const [faceOpen, setFaceOpen] = useState(false)   // his face's editor
  const [recHit, setRecHit] = useState(null)       // an all-time record just fell
  const [honor, setHonor] = useState(null)         // an award or a title, just won
  // app overhaul (owner 12-02): on a phone the hub is one screen: the title, the legacy strip and the tabs on top, the
  // tab's content in one inner scroll, the primary action held in the bar at the bottom (ovh-modes/Foot.jsx)
  const fit = usePhoneFit()
  const [footEl, setFootEl] = useState(null)
  const [gamesOpen, setGamesOpen] = useState(false)   // the Key Moments mini games switch, a sheet off the title bar
  const [sub, setSub] = useState({ player: 'traits', team: 'lineup', career: 'legacy' })   // (phone) each tab's own sections
  // Development points are only spent in the offseason. They keep, but the banner goes with the first game, so a
  // start with points unspent says so once and offers the way to them (audit 12-15: START THE SEASON took them off
  // the screen with no word). (Up here with the other state: the screen returns early for a career in college, the
  // draft or retirement, and a hook below those returns breaks the order.)
  const [devAsk, setDevAsk] = useState(false)
  useEffect(() => { setDevAsk(false) }, [c?.year, c?.phase])
  const pickSub = (t, v) => setSub(o => ({ ...o, [t]: v }))
  const D = useRef(null)
  const boosts = useProgress().boosts ?? {}
  // (a career in another era waits for its league; one on a roster file this device doesn't have says so: EraGate)
  const sportIn = useSport(c?.sport ?? 'nfl'), eraSt = useCareerEra(c), eraGone = !!c?.era && sportIn && eraMissing(c)
  const ready = sportIn && eraSt.ready && !eraGone
  // the player's own name (picked when the career began); never "You"
  // every change is saved as it lands. A save this device can't keep (its storage full, lib/career.js saveCareer):
  // the screen says so and keeps trying, every few seconds and on every change, until one goes in
  const [saveBad, setSaveBad] = useState(false)
  const cRef = useRef(c); cRef.current = c
  useEffect(() => { if (c && ready) setSaveBad(!saveCareer(c)) }, [c, ready])
  const retrySave = () => { if (cRef.current) setSaveBad(!saveCareer(cRef.current)) }
  useEffect(() => { if (!saveBad) return; const t = setInterval(retrySave, 8000); return () => clearInterval(t) }, [saveBad]) // eslint-disable-line
  useEffect(() => { if (ready && c?.phase === 'season' && c.active && !D.current) D.current = resumeSeason(c) }, [c?.phase, ready]) // eslint-disable-line
  // The GOAT counter (owner 12-17): the first time this career stands No. 1 on the all-time legacy board, one GOAT
  // (lib/progress.js earnGoat, keyed by the career: once a career, however long he stays there). A Sandbox career
  // doesn't count, as it earns no coins. Its moment waits for the season's own (a record, an award) to close.
  const goatTop = useMemo(() => {
    if (!c || !ready || c.sandbox || c.phase === 'hs' || c.phase === 'college' || c.phase === 'draft') return null
    try { const L = legacyOf(c); return L.ranked && L.rank === 1 ? L : null } catch { return null }
  }, [c, ready])
  const goatLine = goatTop ? (goatTop.below ? `Passes ${goatTop.below.name} for No. 1 on the all-time board` : 'No. 1 on the all-time board') : null
  // (the snapshot: what the GOAT was won with, for the Profile showcase's list, lib/goatSnap.js; worked out once it counts)
  const goatInfo = useMemo(() => {
    if (!goatTop) return null
    let t = null
    try { t = careerTotals(c) } catch { t = null }
    return { from: 'career', sport: c.sport, pos: c.pos, s: careerSnap({ c, totals: t, legacy: goatTop.score, line: goatLine, teamName: c.fit?.name ?? null }) }
  }, [!!goatTop]) // eslint-disable-line react-hooks/exhaustive-deps
  const [goat, closeGoat] = useGoatWin(!!goatTop, c?.seed ? `career:${c.sport}:${c.seed}` : null, goatInfo ?? { from: 'career', sport: c?.sport, pos: c?.pos }, !recHit && !honor)
  const goatEl = goat && goatTop ? <GoatMoment goat={goat} name={c.name || 'Guest'} eyebrow="All-time board" whoSub={`${goatTop.score} legacy pts`}
    deck={goatLine} onClose={closeGoat} /> : null
  if (c && sportIn && (eraGone || eraSt.failed)) return <EraGate c={c} missing={eraGone} onRetry={eraSt.retry} onExit={onExit} setCareer={setCareer} />
  if (c && sportIn && !eraSt.ready) return <div className="ag-screen ag-screen--wait" />
  if (!c || !ready) return null
  const S = sportOf(c), logoFor = S.logo
  const bad = <>{saveBad && <SaveBad signedIn={!!c.uid} onRetry={retrySave} />}{goatEl}</>
  if (c.phase === 'hs') return <>{bad}<Suspense fallback={<div className="ag-screen ag-screen--wait" />}><CareerHighSchool c={c} setCareer={setCareer} onExit={onExit} /></Suspense></>
  if (c.phase === 'college') return <>{bad}<Suspense fallback={<div className="ag-screen ag-screen--wait" />}>{c.sport === 'bucket' ? <CareerCollegeHoops c={c} setCareer={setCareer} onExit={onExit} /> : <CareerCollege c={c} setCareer={setCareer} onExit={onExit} />}</Suspense></>
  if (c.phase === 'draft') return <>{bad}<Draft c={c} setCareer={setCareer} /></>
  // the comeback (BAP Pro): back into the offseason he retired in, on the season tab
  if (c.phase === 'retired') return <>{bad}<Legacy c={c} setCareer={setCareer} user={user} onUnretire={() => { setCareer(unretire(c)); setTab('season'); sfx('whistle'); haptic('success') }} onNewBuild={onNewBuild} onExit={onExit} /></>

  const L = legacyOf(c)
  const begin = () => {
    if (c.dev.points > 0 && !devAsk) { setDevAsk(true); sfx('tap'); haptic('light'); return }
    const [n, d] = startSeason(c); D.current = d; setCareer(n); sfx('whistle'); haptic('medium')
  }
  const advance = () => {
    if (!D.current) D.current = resumeSeason(c)
    const [n, ev] = advanceWeek(c, D.current)
    setCareer(n)
    if (fit) requestAnimationFrame(() => document.querySelector('.cr-fit .ovh-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }))   // (phone: the week just played, at the top of the feed)
    if (ev?.injury) { sfx('deny'); haptic('heavy'); return }
    if (ev?.game) { sfx(ev.game.won ? 'pop' : 'lock'); if (ev.hits?.some(h => h.big)) sfx('chime') }
    if (ev?.hits?.some(h => h.record)) setRecHit(D.current.records[D.current.records.length - 1])
    if (ev?.moment) haptic('medium')
  }
  const pick = o => { const [n, out] = chooseMoment(c, D.current, o); setCareer(n); return out }
  const injury = (play, heal = false) => {
    if (heal && !spendBoost('heal')) return
    const [n] = resolveInjury(c, D.current, play, heal); setCareer(n); sfx(heal ? 'claim' : 'tap')
  }
  // Hot Hand: spend one, then the next few games run a grade up
  const goHot = () => {
    if (!D.current) D.current = resumeSeason(c)
    if (!canHotHand(c, D.current) || !spendBoost('hot')) return
    setCareer(hotHand(c, D.current)); sfx('claim'); haptic('success')
  }
  // the regular season's over: straight to the offseason, or into the bracket
  const wrap = () => {
    if (!D.current) D.current = resumeSeason(c)
    const n = finishRegular(c, D.current); D.current = null
    if (n.phase === 'offseason') { afterBook(n) } else { setCareer(n); sfx('whistle') }
  }
  const book = () => afterBook(bookSeason(c))
  const afterBook = n => {
    const s = n.seasons[n.seasons.length - 1]
    window.dispatchEvent(new CustomEvent('bap:season', { detail: { sport: c.sport, pos: c.pos, mode: 'career', localOnly: true, sandbox: !!c.sandbox, wins: s.wins, losses: s.losses, playoffs: s.playoffs, champion: s.champion, award: s.award, awardName: s.awardName, ovr: c.ovr, ref: c.active?.final ?? null } }))
    setCareer(n); setTab('season')
    if (fit) requestAnimationFrame(() => scrollFitTop())   // (the recap opens at its top, not where the season's log was scrolled to: audit 12-15)
    if (S.isSoccer && (s.trophies?.length || s.award || s.wc?.champion || s.cont?.champion)) setHonor({
      colors: s.trophies?.length || s.wc?.champion || s.cont?.champion ? [c.fit?.color, c.fit?.color2, '#ffffff'] : null,
      season: seasonOf(s.season), team: (s.teamName ?? '').toUpperCase(),
      title: s.award ? s.awardName : s.wc?.champion ? 'WORLD CHAMPIONS' : s.uclWon ? 'CHAMPIONS OF EUROPE' : s.cont?.champion ? CONT_TITLE[s.cont.id] ?? `${String(s.cont.name).toUpperCase()} WINNERS` : s.champion ? `${String(s.league ?? 'LEAGUE').toUpperCase()} CHAMPIONS` : `${String(s.trophies[0]).toUpperCase()} WINNERS`,
      sub: [s.award ? 'The best player in the world' : null, ...(s.trophies ?? []), s.wc?.champion ? `The World Cup with ${theNation(c.nation)}` : null, s.cont?.champion ? `The ${s.cont.year} ${s.cont.name} with ${theNation(c.nation)}` : null].filter(Boolean).join(', '),
      line: `${s.stats.goals} goals, ${s.stats.assists} assists, ${s.stats.apps} apps`,
    })
    else if (s.champion || s.award) setHonor({
      colors: s.champion ? [c.fit?.color, c.fit?.color2, '#ffffff'] : null,
      season: seasonText(c, s.season), team: (s.teamName ?? '').toUpperCase(),
      title: s.award && s.champion ? `${awardTitle(s)} + ${S.ui?.champ ?? (S.isBucket ? 'CHAMPION' : 'SUPER BOWL')}` : s.award ? awardTitle(s) : S.ui?.champs ? S.ui.champs : S.isBucket ? 'NBA CHAMPIONS' : 'SUPER BOWL CHAMPIONS',
      sub: s.award ? `${{ MVP: 'Most Valuable Player', OPOY: 'Offensive Player of the Year', DPOY: 'Defensive Player of the Year', PROTECTOR: 'Protector of the Year', 'CY YOUNG': 'The Cy Young Award', 'MVP + CY YOUNG': 'The MVP and the Cy Young', 'MVP + OPOY': 'Most Valuable Player and Offensive Player of the Year', 'MVP + DPOY': 'Most Valuable Player and Defensive Player of the Year' }[s.awardName] ?? s.awardName}${s.shared?.length ? ' (shared)' : ''}${s.champion ? ', and a ring' : ''}` : `${s.wins}–${s.losses}, then all the way`,
      line: [...HEADLINE_STATS[c.pos], ...(c.pos === 'qb' ? EXTRA_STATS.qb.filter(k => s.stats[k]) : [])].map(k => `${fmtK(S, k, s.stats[k])} ${STAT_LABEL[k]}`).join(', '),
    })
    else sfx('complete')
  }
  const a = c.active
  const total = a?.base?.games?.length ?? 17
  const unitOne = S.isSoccer ? 'match' : 'game', unitMany = S.isSoccer ? 'matches' : 'games'
  // the record from the feed: single games (football) and runs of games (basketball)
  const played = a ? a.feed.flatMap(e => (e.g ? [e.g] : e.chunk ? e.games : [])) : []
  const wins = played.filter(g => g.won).length, draws = S.isSoccer ? played.filter(g => g.drawn).length : 0, losses = played.length - wins - draws
  const recText = S.isSoccer ? `${wins}–${draws}–${losses}` : `${wins}–${losses}`
  // traded at the deadline: the new team's record (its games before he got there, then his), the one the playoffs go by
  const teamRec = a ? teamRecord(c, played) : null
  // soccer: the club's own line, from the table (S.x.table: after a January move his matches aren't all its matches)
  let row = null
  if (S.isSoccer && a && c.phase === 'season') { try { row = S.x.table?.(c)?.find(r => r.isUs) ?? null } catch { row = null } }
  const clubRec = row && row.played ? `${row.wins}–${row.draws}–${row.losses}` : recText, clubPts = row && row.played ? row.points : wins * 3 + draws
  // soccer's two stops: the international break (a choice when he isn't called up) and the January window (offers on the table)
  const brkOn = S.isSoccer && breakNow(c), janOn = S.isSoccer && januaryNow(c) && (januaryOffers(c).length > 0 || !!c.talks)
  const soccerStop = (brkOn && !a.brk.called) || janOn
  const getD = () => { if (!D.current) D.current = resumeSeason(c); return D.current }
  const teamNick = c.era && globalThis.__appSafe ? c.fit?.name ?? '' : (c.fit?.name ?? '').split(' ').pop()
  const seasonOver = a && a.k >= total && !a.moment && !a.injury && !a.po
  const last = c.seasons[c.seasons.length - 1]
  // soccer, the league done: the season as it's booked (the director's final: the table, the cup, Europe), so the card
  // says what's left: a cup final, the European knockouts, or nothing but the wrap
  let fin = null
  if (S.isSoccer && seasonOver) { try { if (!D.current) D.current = resumeSeason(c); fin = D.current.finalize() } catch { fin = null } }
  // (and the summer's tournament: his country through the group, its knockouts to play, S.x.tourNights)
  let tour = null
  if (fin && !a?.out) { try { tour = S.x?.tourNights?.(c, fin) ?? null } catch { tour = null } }
  // (the league's play-offs: the relegation play-off, the second tier's promotion play-offs, S.x.promoNights)
  let promo = null
  if (fin) { try { promo = S.x?.promoNights?.(c, fin) ?? null } catch { promo = null } }
  const nights = fin && (S.made(fin) || tour || promo) ? (() => {
    const cup = ['Winners', 'Runners-up'].includes(fin.cup?.result), euro = !!fin.europe && S.made({ europe: fin.europe })
    const what = [euro ? `the ${fin.europe.name} knockouts` : null, cup ? `the ${fin.cup.name} final` : null, promo?.what, tour?.what].filter(Boolean)
    return { what: (what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what[what.length - 1]}` : what[0]).replace(/^t/, 'T'), go: cup && euro ? 'THE CUPS AND EUROPE' : cup ? `THE ${String(fin.cup.name).toUpperCase()} FINAL` : euro ? 'THE EUROPEAN NIGHTS' : promo ? promo.go : tour.go, tour: !!tour }
  })() : null
  const cb = comebackYear(c)
  // basketball, in camp: the coach's question about a new spot, until it's answered (lib/career.js spotMove)
  const move = c.phase === 'preseason' ? spotMove(c) : null

  // the pre-season card's two parts that move: his place in the team, and the kick-off
  // (football: last year's starter now behind the men at his spot, on the same club: lost the job, said at the top in red)
  const lostJob = c.phase === 'preseason' && !S.isSoccer && !S.isBucket && !S.x && c.lastRole === 'Starter' && !depthChart(c).starter
  const preDepth = c.phase === 'preseason' ? (() => { const dc = depthChart(c); if (S.x?.depthLine) return <p className={`cr-depthline${dc.starter ? ' is-on' : ''}`}>{S.x.depthLine(c, dc)}</p>; if (S.isSoccer) { const role = soccerRole(c); return <p className={`cr-depthline${dc.starter ? ' is-on' : ''}`}>{role === 'Starter' ? 'FIRST CHOICE, leads the line' : `${role.toUpperCase()}, behind ${dc.ahead[dc.ahead.length - 1].name}`}</p> } if (lostJob) { const u = backupShare(c.pos, dc.idx - dc.starters); return <div className="cr-lostjob"><b>LOST THE STARTING JOB</b><p>{dc.label}, behind {dc.ahead[dc.ahead.length - 1].name}. {u > 0 ? `In for about ${[[0.5, 'half'], [0.45, 'under half'], [0.33, 'a third'], [0.25, 'a quarter'], [0.18, 'a fifth'], [0.15, 'a sixth'], [0.1, 'a tenth']].reduce((b, x) => (Math.abs(x[0] - u) < Math.abs(b[0] - u) ? x : b))[1]} of a starter's snaps until he wins it back.` : 'He doesn\'t play until he wins it back.'}</p></div> } return <p className={`cr-depthline${dc.starter ? ' is-on' : ''}`}>{dc.starter ? `${dc.label}, the starter` : `${dc.label}, backup behind ${dc.ahead[dc.ahead.length - 1].name}`}</p> })() : null
  // the press conference comes first (his first with the team, or media day), then the camp's question, then the season
  const press = c.phase === 'preseason' ? pressFor(c) : null, said = c.phase === 'preseason' ? pressSaid(c) : null
  const preGo = c.phase !== 'preseason' ? null
    : press ? <PressCard c={c} q={press} onAnswer={(k, a) => { setCareer(answerPress(c, k)); sfx(!a ? 'tap' : a.tone === 'brash' ? 'deny' : a.tone === 'bold' ? 'tap' : 'claim'); haptic('light') }} />
    : move ? <SpotMove c={c} m={move} onAnswer={yes => { setCareer(answerSpotMove(c, yes)); sfx(yes ? 'claim' : 'tap'); haptic(yes ? 'success' : 'light') }} />
    : <>{said && <div className="cr-howto cr-press-said ag-pop"><span className="ag-eyebrow">{said.tag}</span><p>"{said.t}" {said.line}</p></div>}
      {devAsk && c.dev.points > 0 && <div className="cr-devnote cr-devask ag-pop" role="status"><IconStar size={14} /> <span><b>{c.dev.points}</b> development {c.dev.points === 1 ? 'point is' : 'points are'} not spent. {c.dev.points === 1 ? 'It keeps' : 'They keep'}, but traits are only trained in the offseason.</span></div>}
      <Foot>{devAsk && c.dev.points > 0 && <button className="ag-btn ag-btn--ghost cr-devask-go" onClick={() => { pickSub('player', 'traits'); pickTab('player') }}>SPEND {c.dev.points === 1 ? 'IT' : 'THEM'}</button>}<button className="ag-btn ag-btn--gold tk-intro-go" onClick={begin}>START THE SEASON <IconArrow size={16} /></button></Foot></>
  // soccer's hub leads with the season: the tabs and the primary action first (START THE SEASON above the fold on a
  // phone); the model and the traits are the PLAYER tab, the legacy meter the CAREER tab. Football and basketball keep
  // the original order (owner 11-30: back from design wave 2): the legacy, the model and the traits, key moments, then the tabs
  const lead = MAP_ON || !!S.isSoccer || fit   // (the path: every sport leads with it; the model is the PLAYER tab's)
  const canSpend = c.phase !== 'season' && c.dev.points > 0
  const model = <>
    <Model c={c} devPick={canSpend ? t => { setCareer(t === '__body' ? bodyWork(c) : spendDev(c, t)); sfx('claim'); haptic('success') } : null} />
    {canSpend && <div className="cr-devnote"><IconStar size={14} /> <span><b>{c.dev.points}</b> development {c.dev.points === 1 ? 'point' : 'points'}: tap a trait to raise it. Grades above A cost more.</span></div>}
  </>

  const pickTab = id => { setTab(id); sfx('tap'); haptic('light'); if (fit) scrollFitTop() }
  // (the path: the award race, the table and the schedule leave the season's screen for the LEAGUE tab)
  const leagueNow = MAP_ON && c.phase === 'season' && a ? <>{!a.po && <AwardRace c={c} games={played} />}{S.isSoccer && <Suspense fallback={null}><SoccerTable c={c} games={played} /></Suspense>}{a.bye && <Schedule c={c} />}{c.era && (() => { const news = eraInSeason(c, a.k, total); return news.length > 0 && <div className="cr-feed cr-feed--league">{[...news].reverse().map((e, i) => <div key={`${e.k}-${i}`} className="cr-feed-moment is-note"><span className="ag-eyebrow">{e.k ? `${S.gameWord} ${weekOfGame(c, e.k)}, ` : ''}{e.noteKind}</span><b>{e.note}</b></div>)}</div> })()}</> : null
  const legacyTop = lead ? <LegacyMeter c={c} slim onOpen={() => pickTab('career')} /> : <>
    <LegacyMeter c={c} />
    {model}
    <GamesSwitch c={c} setCareer={setCareer} />
  </>
  const clash = canChangeNumber(c) && numberClash(c) && <NumberClash c={c} setCareer={setCareer} />
  // (owner 12-16: his team leads the line under his name and SANDBOX closes it, as plain type: no chip, nothing over the name)
  const headTeam = c.fit?.name ? <><b className="cr-head-club">{c.fit.name.toUpperCase()}</b>, </> : null
  const headSb = c.sandbox ? <>, <span className="cr-head-sb">SANDBOX</span></> : null
  // the screen's sections: SEASON is its own key, set apart from the other three (owner 11-30: "season button
  // different, just the button"); PLAYER, TEAM and CAREER stay the sliding-pill tab row
  const tabbar = (
    <div className="cr-tabbar" role="tablist">
      <button role="tab" aria-selected={tab === 'season'} className={`cr-tab-season${tab === 'season' ? ' is-on' : ''}`} onClick={() => pickTab('season')}>{MAP_ON ? 'PATH' : c.phase === 'offseason' ? 'OFFSEASON' : 'SEASON'}</button>
      <div className={`ag-seg cr-tabs${tab === 'season' ? ' is-off' : ''}`} role="presentation">
        <span className="ag-seg-pill cr-tabs-pill" style={{ '--i': Math.max(0, (MAP_ON ? ['player', 'career', 'team'] : ['player', 'team', 'career']).indexOf(tab)) }} aria-hidden="true" />
        {(MAP_ON ? [['player', 'PLAYER'], ['career', 'CAREER'], ['team', 'LEAGUE']] : [['player', 'PLAYER'], ['team', 'TEAM'], ['career', 'CAREER']]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => pickTab(id)}>{label}{lead && id === 'player' && canSpend && <i className="cr-tab-n" aria-label={`${c.dev.points} development points to spend`}>{c.dev.points}</i>}</button>
        ))}
      </div>
    </div>
  )

  return (
    <>{bad}
    <FootSlot.Provider value={fit ? footEl : null}>
    <div className={`ag-screen ${S.screen} cr cr-hub cr--team${lead ? ' cr-hub--lead' : ''}${fit ? ' ovh-fit cr-fit' : ''}${eraLook(c)}`} style={teamVars(c.fit)}>
      {recHit && <RecordOverlay record={recHit} name={c.name || 'Guest'} onClose={() => setRecHit(null)} />}
      {faceOpen && <FaceSheet c={c} setCareer={setCareer} onClose={() => setFaceOpen(false)} onDone={face => { setCareer({ ...c, face }); setFaceOpen(false); sfx('claim') }} />}
      {honor && !recHit && <HonorOverlay honor={honor} name={c.name || 'Guest'} onClose={() => setHonor(null)} look={eraLook(c)} />}
      {gamesOpen && <ModeSheet eyebrow="CAREER SETTINGS" title="Key moments" onClose={() => setGamesOpen(false)} className="cr-games-sheet"><GamesSwitch c={c} setCareer={setCareer} /></ModeSheet>}
      <div className="ag-screen-head">
        <div className="cr-head">
          {/* his face (tap: change it), his club's logo on its corner */}
          <button type="button" className="cr-head-face" onClick={() => { setFaceOpen(true); sfx('tap') }} aria-label="Edit his face and number">
            <CareerFace c={c} size={fit ? 54 : 72} />
            {/* (no second badge on the corner: his team's badge is already behind his face, owner 12-01) */}
            <span className="cr-head-edit">EDIT</span>
          </button>
          {/* the team, the player (his name, not the account's look), then where he is in it */}
          <div className={`cr-head-txt${CAREER_HUB_V2 ? ' cr-head-txt--go' : ''}`} onClick={CAREER_HUB_V2 ? () => pickTab('player') : undefined}>
            {eraLook(c) && <span className="cr-era-mark">{seasonText(c, c.season)}</span>}
            <h1 className="ag-h1 cr-head-name" style={{ fontSize: fit ? ((c.name ?? '').length > 17 ? 18 : (c.name ?? '').length > 13 ? 21 : (c.name ?? '').length > 11 ? 24 : 28) : (c.name ?? '').length > 14 ? 26 : (c.name ?? '').length > 10 ? 31 : 36 }}>{c.name}{!fit && <> <small>{posTag(c)}</small></>}</h1>
            {/* the build's body (the Size chip's player), where a roster card puts it: after the age */}
            {S.isSoccer
              ? <><span className="cr-head-meta">{headTeam}{fit ? `${posTag(c)}, ` : ''}YEAR{NB}{c.year + 1}, AGE{NB}{c.age}, {seasonOf(c.season)}{headSb}</span>{careerBody(c) && !fit && <span className="cr-head-meta">{bodyLine(c)}</span>}</>
              : <span className="cr-head-meta">{headTeam}{fit ? `${posTag(c)}, ` : ''}YEAR{NB}{c.year + 1}, AGE{NB}{c.age}{[careerBody(c) && !fit ? bodyText(careerBody(c), ' ') : null, eraLook(c) ? null : seasonText(c, c.season)].filter(Boolean).map(t => `, ${t}`).join('')}{headSb}</span>}
            {cb && <span className="cr-head-cb">{cb.done ? 'COMEBACK, ALL SEASONS PLAYED' : `COMEBACK, YEAR ${cb.n} OF ${cb.of}`}</span>}
            {/* (the path: his number and his deal in a few words; the line, like his name, opens PLAYER) */}
            {CAREER_HUB_V2 && c.contract && <span className="cr-head-deal">{jerseyOf(c) != null ? `NO.${NB}${jerseyOf(c)}, ` : ''}{(S.isSoccer ? pay(c, c.contract.perYear).replace(/ a week$/i, '/wk') : cash(c, c.contract.perYear)).toUpperCase()}, {c.contract.left}{NB}{c.contract.left === 1 ? 'YR' : 'YRS'}{NB}LEFT</span>}
          </div>
          {CAREER_HUB_V2 && lead && <button type="button" className="cr-head-ovr" onClick={() => pickTab('player')} aria-label={`${c.ovr} overall, the player page`}><b>{c.ovr}</b><small>OVR</small></button>}
        </div>
        {/* (the path, on a phone: the overall has its own place under the keys, clear of his face and his name. Only where the
            model isn't on the hub's top: the website's football and basketball hub already shows the overall big over the figure) */}
        <WrapIf on={CAREER_HUB_V2 && lead} className="cr-head-side" tail={<button type="button" className="cr-head-ovr2" onClick={() => pickTab('player')} aria-label={`${c.ovr} overall, the player page`}><b>{c.ovr}</b><small>OVR</small></button>}>
        {IS_APP ? <div className="cr-head-keys">
          {fit && <button className="ag-round-btn" onClick={() => { setGamesOpen(true); sfx('tap') }} aria-label="Key moments settings"><IconGear size={16} /></button>}
          <button className="ag-round-btn" onClick={onExit} aria-label="Home"><IconClose size={16} /></button>
        </div> : <button className="ag-round-btn" onClick={onExit} aria-label="Home"><IconClose size={16} /></button>}
        </WrapIf>
      </div>
      {fit && <div className="ovh-top cr-top">{tab !== 'career' && legacyTop}{clash}{tabbar}</div>}
      <div className={`ag-screen-body${fit ? ' ovh-scroll' : ''}`}>
        {!fit && <>{legacyTop}{clash}{tabbar}</>}
        {lead && !CAREER_HUB_V2 && tab === 'season' && canSpend && <button type="button" className="cr-devnote cr-devnote--go ag-pop" onClick={() => { pickSub('player', 'traits'); pickTab('player') }}><IconStar size={14} /> <span><b>{c.dev.points}</b> development {c.dev.points === 1 ? 'point' : 'points'} to spend on the traits</span><em>PLAYER <IconArrow size={12} /></em></button>}

        <PathLead on={MAP_ON && tab === 'season' && c.phase === 'preseason'} c={c} face={<CareerFace c={c} size={36} />}>
        {tab === 'season' && c.phase === 'preseason' && (
          <section className="ag-card cr-sec ag-pop">
            <div className="ag-card-head"><span className="ag-eyebrow">SEASON {twoYear(S) ? seasonOf(c.season) : c.season}, {(S.x?.isDown?.(c) ? S.x.tier2Name(c.team) : c.fit.status).toUpperCase()}</span></div>
            {/* (soccer: his place and the kick-off first, above the fold; the goals, the ageing and the deal under them) */}
            {(lead || lostJob) && preDepth}
            {lead && preGo}
            {c.aging?.length > 0 && <ul className="cr-bul">{c.aging.map((t, i) => <li key={i}>{/^(Still growing|A step forward|Experience)/.test(t) ? <IconFlame size={13} /> : /^(Offseason work|Body work|Hasn.t lost a step|The leg is still there)/.test(t) ? <IconShield size={13} /> : <IconArrow size={13} className="cr-down" />} {t.replace(/^A step slower/, 'Father Time')}</li>)}</ul>}
            <div className="cr-goals"><span className="ag-eyebrow">THIS YEAR'S GOALS{S.isBaseball ? '' : `, MEET ${GOAL_POINT_AT} FOR A DEV POINT`}</span>{goalsFor(c).map(g => <span key={g.k} className="cr-goal">{g.label}</span>)}</div>
            {!lead && !lostJob && preDepth}
            <p className="cr-note">{c.loan ? `On loan from ${S.teamOf(c.loan.from).name} for the season. ` : ''}{c.contract.left} {c.contract.left === 1 ? 'year' : 'years'} left on the deal ({pay(c, c.contract.perYear)}{S.isSoccer && !c.loan && (c.contract.noTrade || dealClause(c) != null) ? `, release clause${dealClause(c) != null ? ` ${clauseText(dealClause(c), c.team)}` : ''}` : ''}). {c.contract.left === 1 && !c.loan ? (S.isSoccer ? 'The last year of the deal: play for the next one.' : 'Contract year: play for the next one.') : ''}</p>
            {S.isSoccer && soccerAhead(c).map((t, i) => <p key={i} className="cr-note">{t}</p>)}
            {!lead && preGo}
          </section>
        )}
        {tab === 'season' && c.phase === 'preseason' && c.era && <EraBriefing c={c} />}
        </PathLead>

        {tab === 'season' && c.phase === 'season' && a && (() => {
          // (the stop that's waiting on him, the Hot Hand, the one button and the season's end: the same screens under
          // the old feed and on the path, lib/careerPathLive.js)
          const stopCards = <>
            {a.injury && (
              <div className="sm-moment cr-injury ag-pop">
                <span className="ag-eyebrow">INJURY, {S.gameWord} {weekOfGame(c, a.k)}</span>
                <h3 className="sm-moment-title">{a.injury.kind}</h3>
                <p className="sm-moment-body">{a.injury.serious ? `The ${S.isSoccer ? 'medical staff' : 'trainers'} don't need a second look. ${c.name}'s season is over.` : `The doctors say ${a.injury.games} ${a.injury.games === 1 ? unitOne : unitMany}. ${c.name} could play through it: not at his best for longer, and it can get worse.`}</p>
                <div className="sm-options">
                  <button className="sm-option" onClick={() => injury(false)}><b>{a.injury.serious ? 'Shut it down' : `Sit out ${a.injury.games} ${a.injury.games === 1 ? unitOne : unitMany}`}</b><small>Heal up. The {S.isSoccer ? 'club' : 'team'} plays on without him.</small></button>
                  {!a.injury.serious && <button className="sm-option" onClick={() => injury(true)}><b>Play through it</b><small>Two traits down for {a.injury.games + 2} {unitMany}. 35% it gets worse. Costs durability.</small></button>}
                  {!a.injury.serious && boosts.heal > 0 && <button className="sm-option cr-boost-opt" onClick={() => injury(false, true)}><b>Quick Heal: out {Math.max(1, Math.ceil(a.injury.games / 2))} {Math.ceil(a.injury.games / 2) <= 1 ? unitOne : unitMany}</b><small>Uses 1 of your {boosts.heal} Quick Heal{boosts.heal === 1 ? '' : 's'}. Back twice as fast.</small></button>}
                </div>
              </div>
            )}
            {a.moment && <MomentCard key={`${a.k}-${a.moment.id}`} moment={a.moment} onPick={pick} />}
            {(canDeadlineTrade(c) || (a.deadline && a.deadline.k === a.k)) && <Deadline c={c} setCareer={setCareer} getD={() => { if (!D.current) D.current = resumeSeason(c); return D.current }} setD={d => { D.current = d }} />}
            {brkOn && <Suspense fallback={null}><SoccerBreak key={`brk-${c.year}`} c={c} setCareer={setCareer} getD={getD} /></Suspense>}
            {S.isSoccer && a.brk?.done && a.k === a.brk.k && !a.moment && !a.injury && <Suspense fallback={null}><SoccerBreakDone c={c} /></Suspense>}
            {janOn && <Suspense fallback={null}><SoccerJanuary key={`jan-${c.year}`} c={c} setCareer={setCareer} getD={getD} setD={d => { D.current = d }} /></Suspense>}
            {byeNow(c) && <ByeWeek key={`bye-${c.year}`} c={c} setCareer={setCareer} getD={() => { if (!D.current) D.current = resumeSeason(c); return D.current }} />}
            {a.bye?.done && a.k === a.bye.wk - 1 && !a.moment && !a.injury && <ByeResult c={c} done={a.bye.done} />}
            {aswOpen(c) && !a.moment && !a.injury && <Suspense fallback={null}><AllStarSaturday key={`asw-${c.year}`} c={c} setCareer={setCareer} getD={() => { if (!D.current) D.current = resumeSeason(c); return D.current }} face={<CareerFace c={c} size={34} />} /></Suspense>}
            {a.asw?.done && !a.asw.skipped && a.k === a.asw.at && (a.asw.res?.three || a.asw.res?.dunk) && !a.moment && !a.injury && <Suspense fallback={null}><AllStarResult c={c} /></Suspense>}
          </>
          const hotUI = <>
            {hotHandOn(c) &&<div className="cr-hot ag-pop"><IconFlame size={15} /> HOT HAND, two grades up through {S.isSoccer ? 'match' : S.gameWord.toLowerCase()} {a.hot.to}</div>}
            {!hotHandOn(c) && boosts.hot > 0 && !byeNow(c) && !aswOpen(c) && canHotHand(c, D.current) && (
              <button className="cr-hot cr-hot--go ag-pop" onClick={goHot}><IconFlame size={15} /> USE HOT HAND <small>+2 every trait, next {Math.min(hotGames(c), total - a.k)} {S.isSoccer ? 'matches' : `${S.gameWord.toLowerCase()}s`}, {boosts.hot} left</small></button>
            )}
          </>
          const advanceUI = <>
            {!a.moment && !a.injury && !seasonOver && !a.po && !byeNow(c) && !aswOpen(c) && !soccerStop && <Foot><button className="ag-btn ag-btn--gold tk-intro-go cr-advance" onClick={advance}>{S.isSoccer ? (Math.min(total, a.k + S.step) > a.k + 1 ? `PLAY MATCHES ${a.k + 1}–${Math.min(total, a.k + S.step)}` : `PLAY MATCH ${a.k + 1}`) : S.step > 1 ? `PLAY GAMES ${a.k + 1}–${CAREER_HUB_V2 ? runEnd(c) : Math.min(total, a.k + S.step)}` : `ADVANCE WEEK ${weekOfGame(c, a.k + 1)}`} <IconArrow size={16} /></button></Foot>}
          </>
          const endUI = <>
            {a.po && <Playoffs c={c} setCareer={setCareer} onBook={book} />}
            {seasonOver && (
              <div className="ag-card cr-over ag-pop">
                <span className="ag-eyebrow">{S.isSoccer ? <>THE LEAGUE IS DONE, <span className="cr-nb">{clubRec}</span>, <span className="cr-nb">{clubPts} PTS</span></> : `REGULAR SEASON OVER, ${wins}–${losses}`}</span>
                {S.isSoccer ? <>
                  <p className="cr-note">{fin ? `${c.fit.name} finish ${ordinalOf(fin.seed)} in ${inLeague(fin.league?.name)}${fin.league?.tier === 2 ? (fin.promoted ? (fin.seed === 1 ? ' and go up as champions' : ' and go up') : promo ? ' and go into the play-offs' : ': no promotion this year') : fin.champion ? ': champions' : fin.relegated ? ` and go down to ${S.x?.tier2Name?.(c.team) ?? 'the second tier'}` : promo && !promo.up ? ': the relegation play-off to come' : ''}. ` : 'The league is in. '}{!nights ? 'No cup final and no European knockouts this year.' : a.out ? `${c.name} is out for the season: the club plays ${nights.what.replace(/^T/, 't')} without him.` : `Still to play: ${nights.what.replace(/^T/, 't')}.`}{nights?.tour ? '' : summerLine(c)}</p>
                  <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={wrap}>{nights && !a.out ? nights.go : 'WRAP THE SEASON'} <IconArrow size={16} /></button></Foot>
                </> : (() => { const pct = teamRec ? teamRec.wins / Math.max(1, teamRec.wins + teamRec.losses) : wins / Math.max(1, wins + losses); const sport = S.ui?.sportWord ?? (S.isBucket ? 'basketball' : 'football'); const eo = eraSeasonOver(c, teamRec?.wins ?? wins); return <>
                  <p className="cr-note">{teamRec ? `The ${teamNick} finish ${teamRec.wins}–${teamRec.losses}. ` : ''}{eo ? eo.text : pct >= 0.58 ? `Playoff ${sport}.` : pct >= 0.45 ? (S.ui?.bubble ?? (S.isBucket && !S.era ? 'On the bubble. The play-in might decide it.' : 'On the bubble. The tiebreakers decide it.')) : 'No postseason this year.'}</p>
                  <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={wrap}>{(eo ? eo.made : pct >= 0.45) ? 'INTO THE PLAYOFFS' : 'WRAP THE SEASON'} <IconArrow size={16} /></button></Foot>
                </> })()}
              </div>
            )}
          </>
          if (MAP_ON) {
            // he's at a stop (its screen sits with the map) when anything but the next game is waiting on him
            const busy = !!(a.injury || a.moment || canDeadlineTrade(c) || (a.deadline && a.deadline.k === a.k) || brkOn || (S.isSoccer && a.brk?.done && a.k === a.brk.k) || janOn || byeNow(c) || (a.bye?.done && a.k === a.bye.wk - 1) || aswOpen(c) || (a.asw?.done && !a.asw.skipped && a.k === a.asw.at && (a.asw.res?.three || a.asw.res?.dunk)) || a.po || seasonOver)
            return <PathSeason c={c} fit={fit} face={<CareerFace c={c} size={36} />} busy={busy} cards={<>{stopCards}{endUI}</>} extra={hotUI} action={advanceUI}
              note={<><i className={`cp-zoom-club${String(c.fit?.name ?? '').length > 13 ? ' is-long' : ''}`}>{String(c.fit?.name ?? '').toUpperCase()} </i><b>{teamRec ? `${teamRec.wins}–${teamRec.losses}` : clubRec}</b>{S.isSoccer ? `, ${clubPts} PTS` : ''}</>}
              goals={c.goals?.length > 0 ? <div className="cr-goals cr-goals--inline cp-goals">{c.goals.map(g => <span key={g.k} className="cr-goal">{g.label}</span>)}</div> : null} />
          }
          return (
          <section className="cr-sec">
            <div className="cr-season-bar ag-pop">
              <span className="cr-rec"><b>{clubRec}</b>{teamRec && <em className="cr-rec-team">{teamNick.toUpperCase()} {teamRec.wins}–{teamRec.losses}</em>}{S.isSoccer && a.moved && <em className="cr-rec-team">{String(c.fit?.name ?? '').toUpperCase()}</em>}<small>{S.isSoccer ? `${clubPts} PTS, MATCH ${Math.min(a.k + 1, total)} OF ${total}` : a.bye ? (byeNow(c) ? `BYE, WEEK ${a.bye.wk} OF ${seasonWeeks(c)}` : `WEEK ${!a.bye.done && a.k === a.bye.wk - 1 ? a.bye.wk : weekOfGame(c, Math.min(a.k + 1, total))} OF ${seasonWeeks(c)}`) : `${S.gameWord} ${Math.min(a.k + 1, total)} OF ${total}`}</small></span>
              <div className="cr-goals cr-goals--inline">{c.goals.map(g => <span key={g.k} className="cr-goal">{g.label}</span>)}</div>
            </div>
            {/* (the award race: a thin bar that opens, above the schedule; owner 11-18) */}
            {!a.po && <AwardRace c={c} games={played} />}
            {S.isSoccer && <Suspense fallback={null}><SoccerTable c={c} games={played} /></Suspense>}
            {a.bye && <Schedule c={c} />}
            {stopCards}{hotUI}{advanceUI}{endUI}
            <div className="cr-feed">
              {[...leagueFeed(c, a, total)].reverse().map((e, i) => e.chunk ? (
                <Chunk key={`c${e.k}`} c={c} e={e} />
              ) : e.g ? (
                <div key={`g${e.k}`} className="cr-feed-game">
                  <NowCard game={e.g} pos={c.pos} sport={c.sport} team={c.era ? { short: e.g.tm ?? c.team, name: S.teamOf(e.g.tm ?? c.team).name } : { short: e.g.tm ?? c.team }} logoFor={x => logoFor(S.teams.find(t => t.short === x || t.name === x)?.short ?? x)} idx={e.k - 1} total={total} />
                  {(e.hits?.filter(h => h.big).length > 0 || e.headline?.length > 0) && (
                    <div className="cr-feed-lines">{e.hits?.filter(h => h.big).map(h => <span key={h.id} className="cr-ms"><IconStar size={12} /> {h.label}</span>)}{e.headline?.slice(0, 1).map((t, k) => <span key={k} className="cr-hl">{t}</span>)}</div>
                  )}
                </div>
              ) : e.bye ? (
                <div key={`b${e.k}-${i}`} className="cr-feed-moment is-note"><span className="ag-eyebrow">WEEK {e.bye.wk}, BYE</span><b>{byeLine(c, e.bye)}</b></div>
              ) : e.note ? (
                e.asg && a.asg?.box ? <AsgNote key={`n${e.k}-${i}`} c={c} e={e} box={a.asg.box} head={`${e.k ? `${S.gameWord} ${weekOfGame(c, e.k)}, ` : ''}${e.noteKind}`} />
                  : <div key={`n${e.k}-${i}`} className="cr-feed-moment is-note"><span className="ag-eyebrow">{e.k ? `${S.gameWord} ${weekOfGame(c, e.k)}, ` : ''}{e.noteKind}</span><b>{e.note}</b></div>
              ) : e.moment ? (
                <div key={`m${e.k}-${i}`} className="cr-feed-moment"><span className="ag-eyebrow">{S.isSoccer ? `MATCH ${e.k + 1}` : S.isBaseball ? `GAME ${e.k + 1}` : `${S.gameWord} ${weekOfGame(c, e.k + (e.moment.inGame && a.bye ? 1 : 0))}`}, {e.moment.title}</span><b>{e.option.label}</b>{e.outcome?.line && <small>{e.outcome.line}</small>}</div>
              ) : (
                <div key={`i${e.k}-${i}`} className="cr-feed-moment is-injury"><span className="ag-eyebrow">{S.gameWord} {weekOfGame(c, e.k)}, INJURY</span><b>{e.injuryText}</b></div>
              ))}
            </div>
          </section>
        ) })()}

        {tab === 'season' && c.phase === 'offseason' && last && <Offseason c={c} setCareer={setCareer} last={last} setTab={setTab} user={user} />}
        {lead && !fit && tab === 'season' && <GamesSwitch c={c} setCareer={setCareer} />}
        {fit && tab !== 'season' && <SubSeg on={sub[tab]} onPick={v => pickSub(tab, v)} items={{
          player: [['traits', 'TRAITS', canSpend ? c.dev.points : null], ['profile', 'PROFILE'], ['comp', 'COMPS']],
          team: [['lineup', S.isSoccer ? 'THE XI' : 'DEPTH CHART'], ['fit', 'TEAM FIT'], ...(leagueNow && (S.isSoccer || !a.po || c.era) ? [['league', S.isSoccer ? 'TABLE' : c.era && a.po ? 'LEAGUE NEWS' : 'AWARD RACE']] : [])],
          career: [['legacy', 'LEGACY'], ['seasons', 'SEASONS'], ['story', 'THE STORY'], ...(c.era && hasEraTimeline(c) ? [['history', 'LEAGUE']] : [])],
        }[tab]} />}
        {tab === 'player' && (fit ? <>{sub.player === 'traits' && model}{sub.player === 'profile' && <Player c={c} setCareer={setCareer} />}{sub.player === 'comp' && <Comp c={c} />}</> : <>{lead && model}<Player c={c} setCareer={setCareer} /><Comp c={c} /></>)}
        {tab === 'team' && (fit ? (sub.team === 'league' && leagueNow ? leagueNow : sub.team === 'fit' ? <TeamFit c={c} /> : <Lineup c={c} />) : <>{leagueNow}<Lineup c={c} /><TeamFit c={c} /></>)}
        {tab === 'career' && <>{lead && (!fit || sub.career === 'legacy') && <LegacyMeter c={c} />}<CareerTab c={c} L={L} part={fit ? sub.career : null} onDelete={() => { clearCareer(c.sport, c.uid, c.slot ?? 0); setCareer(null); onExit() }} /></>}
      </div>
      {fit && <div className="ovh-foot cr-foot" ref={setFootEl} onPointerDown={e => { const b = e.target.closest?.('button'); if (b && !b.disabled) haptic('light') }} />}
    </div>
    </FootSlot.Provider>
    </>
  )
}

// ── The bye week (football, seasons from 2026-11-10 on): the schedule strip, the week off, how it went ──
const BYE_COACH = { qb: 'quarterbacks coach', rb: 'running backs coach', wr: 'receivers coach', te: 'tight ends coach', db: 'secondary coach', dl: 'defensive line coach', lb: 'linebackers coach', ol: 'offensive line coach', k: 'special teams coordinator' }
const listOf = a => (a.length > 1 ? `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}` : a[0] ?? '')
const durGrade = d => gradeOf((d ?? 5) * 1.1)
function byeLine(c, b) {
  if (b.pick === 'rest') {
    if (c.pos === 'k') return 'Rested the leg.'
    const g0 = durGrade(b.from), g1 = durGrade(b.to)
    const dur = b.to > b.from ? (g0 === g1 ? `durability +${Math.round((b.to - b.from) * 10) / 10} (${g1})` : `durability ${g0} → ${g1}`) : 'durability already maxed'
    return `Rested: ${dur}${b.healed ? `, and back from the ${b.healed.kind} for Week ${b.healed.back}` : ''}.`
  }
  const what = gameTitle(c, b.game) ?? 'the drill'
  return `Extra work, ${what.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase())}: ${b.gain ? `${b.gain.label} ${b.gain.from} → ${b.gain.to}.` : 'no gain this week.'}`
}
// the eighteen weeks: the results so far, the bye where it falls
function Schedule({ c }) {
  const a = c.active, games = a.snap?.games ?? a.base?.games ?? [], n = seasonWeeks(c)
  const weeks = Array.from({ length: n }, (_, i) => i + 1)
  return (
    <div className="ag-weeks cr-sched" style={{ gridTemplateColumns: `repeat(${Math.ceil(n / 2)}, 1fr)` }} aria-label="Schedule">
      {weeks.map(w => {
        if (w === a.bye.wk) return <span key={w} className={`ag-week is-bye${byeNow(c) ? ' is-on' : ''}`}><span className="ag-week-n">{w}</span><span className="ag-week-r">BYE</span></span>
        const i = w < a.bye.wk ? w - 1 : w - 2, g = games[i], done = i < a.k && !!g
        return <span key={w} className={`ag-week${done ? (g.won ? ' is-w' : ' is-l') : ''}`} title={g ? `Week ${w} ${g.home ? 'vs' : 'at'} ${g.opponent}${done ? `, ${g.won ? 'W' : 'L'} ${g.mySc}–${g.oppSc}` : ''}` : undefined}><span className="ag-week-n">{w}</span><span className="ag-week-r">{done ? (g.won ? 'W' : 'L') : ''}</span></span>
      })}
    </div>
  )
}
// the save didn't go in on this device (Franchise's note, nb-savebad): what happened, and a way to try again
function SaveBad({ signedIn, onRetry }) {
  return (
    <div className="cr-savebad" role="alert">
      <span><b>This career isn't saving</b>{signedIn ? 'Out of space here. Progress still goes to the account. Delete a save to make room.' : 'Out of space, so recent progress isn\'t kept. Delete a save to make room.'}</span>
      <button type="button" onClick={onRetry}>TRY AGAIN</button>
    </div>
  )
}
// the week off: extra work with his position coach (a drill, a shot at a grade) or rest (durability, guaranteed)
function ByeWeek({ c, setCareer, getD }) {
  const a = c.active, wk = a.bye.wk, mode = gamesMode(c)
  const D = getD()
  const hurt = byeHurt(c, D)
  const game = useMemo(() => byeDrill(c, mode === 'simple' ? g => !!SIMPLE_GAMES[g] : null), [c.seed, c.year, c.pos, mode]) // eslint-disable-line
  const playing = a.bye.training && !hurt ? a.bye.training : null
  const traits = game ? byeTraits(c, game).map(t => attrOf(c)?.[t]?.label ?? t) : []
  // (the grade a good rep would go to is A+ or S: it comes one rep in its cost, lib/career.js byeTrain)
  const tgt = game ? byeTarget(c, game) : null, topWk = !!tgt && !(c.build[tgt].faded > 0) && stepCost(c.build[tgt].val, c) > 1
  const nick = c.era && globalThis.__appSafe ? c.fit?.name ?? 'team' : c.fit?.name?.split(' ').pop() ?? 'team'
  const coach = BYE_COACH[c.pos] ?? 'position coach'
  const maxed = bodyMaxed(c)
  const train = () => { if (!game || hurt) return; setCareer({ ...c, active: { ...a, bye: { ...a.bye, training: game } } }); sfx('tap') }
  const rest = () => { setCareer(byeRest(c, getD())); sfx('claim'); haptic('success') }
  const done = (g, res) => {
    const n = byeTrain(c, getD(), g, res.score, res.hit, mode === 'off')
    setCareer(n); if (n.active.bye?.done?.gain) { sfx('claim'); haptic('success') } else sfx('tap')
  }
  if (playing) return (
    <div className="ag-card cr-camp cr-bye ag-pop">
      <span className="ag-eyebrow">WEEK {wk}, BYE, {gameTitle(c, playing)}</span>
      <p className="cr-note">Extra work with the {coach}. A good rep can raise {listOf(byeTraits(c, playing).map(t => attrOf(c)?.[t]?.label ?? t))} a grade.</p>
      <CareerGame c={c} setCareer={setCareer} empty team={c.fit} opp={c.fit} pos={combinePos(c)} cast={gameCast(c)} key={playing} game={playing} build={c.build} seed={`${c.seed}-bye-${c.year}`} lock={`${c.seed}-bye-${c.year}`} onDone={res => done(playing, res)} />
    </div>
  )
  return (
    <div className="sm-moment cr-bye ag-pop">
      <span className="ag-eyebrow">WEEK {wk}, BYE WEEK</span>
      <h3 className="sm-moment-title">No game this week</h3>
      <p className="sm-moment-body">{`The ${nick} are off in Week ${wk}. ${c.name} can stay after it with the ${coach}, or get his body right for the ${wk >= 10 ? 'stretch run' : 'rest of the season'}.`}</p>
      <div className="sm-options">
        <button className="sm-option" disabled={hurt || !game} onClick={train}>
          <b>Extra work{game ? `: ${(gameTitle(c, game) ?? '').toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase())}` : ''}</b>
          <small>{hurt ? 'Not this week: he is in the training room.' : !game ? `Nothing left to train at ${c.age}.` : `One drill with the ${coach}. A good rep can raise ${listOf(traits)} a grade: the cleaner the rep, the better the chance.${topWk ? ' This close to the top, a week rarely moves a grade.' : ''}${mode === 'off' ? ' Simulated from his ratings.' : ''}`}</small>
        </button>
        <button className="sm-option" onClick={rest}>
          <b>Rest and recover</b>
          <small>{c.pos === 'k' ? 'A week off the leg. Nothing gained, nothing risked.' : maxed ? 'Durability is already maxed out.' : `Durability +${BYE_REST}, guaranteed.`}{hurt && !a.out ? ' He is back from the injury a week sooner.' : ''}</small>
        </button>
      </div>
    </div>
  )
}
// The trade deadline (football: the Tuesday after Week 9; basketball: early February). Open the stop or two before
// it: DEMAND A TRADE, the same two asks as the summer's (lib/career.js deadlineTrade). Once he's asked, the answer.
function Deadline({ c, setCareer, getD, setD }) {
  const [ask, setAsk] = useState(false)
  const [res, setRes] = useState(null)
  const S = sportOf(c), a = c.active
  const nick = c.era && globalThis.__appSafe ? c.fit?.name ?? '' : (c.fit?.name ?? '').split(' ').pop()
  const go = aim => {
    setAsk(false)
    const from = c.team
    const [n, d] = deadlineTrade(c, getD(), aim)
    setD(d); setCareer(n)
    setRes({ granted: n.team !== from, from, c: n, deadline: true })
  }
  const last = !S.isBucket && a.k < deadlineGame(c) ? 'a week from Tuesday' : S.isBucket ? 'Thursday' : 'Tuesday'
  // (an old era: the deadline's day, not today's hour on the clock)
  const when = c.era === '60s' || c.era === '90s' ? (S.isBucket ? 'this week' : last) : S.isBucket ? `${last} at 3 p.m. Eastern` : `${last} at 4 p.m. Eastern`
  return (
    <>
      {ask && <TradeAsk onPick={go} onNo={() => setAsk(false)} body={`The deadline is ${when}. Shipped, he finishes the season with the new team. Reputation takes a hit either way.`} />}
      {res && <TradeOverlay res={res} onClose={() => setRes(null)} />}
      {!a.deadline && (
        <div className="ag-card cr-depthnote cr-deadline ag-pop">
          <span className="ag-eyebrow">{S.isBucket ? `GAME ${a.k}` : `WEEK ${weekOfGame(c, a.k)}`}, TRADE DEADLINE</span>
          <p>{c.tradeAsked ? `${c.name} already asked for a trade this year. He rides out the deadline with the ${nick}.` : `The trade deadline is ${when}. After that, ${c.name} finishes the season with the ${nick}.`}</p>
          {!c.tradeAsked && <button className="ag-btn ag-btn--ghost cr-trade-btn" onClick={() => { setAsk(true); sfx('tap') }}>DEMAND A TRADE</button>}
        </div>
      )}
    </>
  )
}
// how the week off went, until the next game
function ByeResult({ c, done }) {
  const wk = c.active.bye.wk
  const gain = done.gain
  const head = done.pick === 'rest' && c.pos === 'k' ? 'Rested the leg' : done.pick === 'rest'
    ? (done.to > done.from ? (durGrade(done.from) === durGrade(done.to) ? `Durability +${Math.round((done.to - done.from) * 10) / 10}` : `Durability ${durGrade(done.from)} → ${durGrade(done.to)}`) : 'Rested')
    : gain ? `${gain.label} ${gain.from} → ${gain.to}` : 'No gain this week'
  const sub = done.pick === 'rest' && c.pos === 'k' ? 'A week away from the tee. Back at it Wednesday.' : done.pick === 'rest'
    ? (done.healed ? `A week off his feet. The ${done.healed.kind} heals up over the bye: back for Week ${done.healed.back}.` : `A week off his feet. Durability ${durGrade(done.to)}${done.to < BODY_MAX ? '' : ', maxed out'}.`)
    : `${(gameTitle(c, done.game) ?? 'The drill').toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase())}: ${done.hit ? 'passed' : 'missed'}${done.sim ? ' (simulated)' : ''}. ${gain ? `He plays the rest of the season at ${gain.to}.` : done.hit ? (done.top ? 'Good work. This close to the top, a week rarely moves a grade.' : 'Good work, no new grade.') : 'Back to it next week.'}`
  return (
    <div className="ag-card cr-bye-done ag-pop">
      <span className="ag-eyebrow">WEEK {wk}, BYE, {done.pick === 'rest' ? 'REST' : 'EXTRA WORK'}</span>
      <b className={`cr-bye-head${gain || (done.pick === 'rest' && done.to > done.from) ? ' is-up' : ''}`}>{head}</b>
      <p className="cr-note">{sub}</p>
    </div>
  )
}

// ── A run of games (basketball): the results strip, the best night, the averages ──
function Chunk({ c, e }) {
  const S = sportOf(c)
  const games = e.games ?? []
  const w = games.filter(g => g.won).length
  const on = games.filter(g => !g.sat)
  const avg = k => (on.length ? (on.reduce((s, g) => s + (g[k] ?? 0), 0) / on.length).toFixed(1) : '0')
  const best = [...on].sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0))[0]
  // a hot or cold stretch (or Hot Hand) in this run of games: which games, and his scoring over them
  const runs = [...new Set(on.flatMap(g => g.tags ?? []))].map(t => {
    const gs = on.filter(g => g.tags?.includes(t))
    return { t, from: gs[0].g, to: gs[gs.length - 1].g, ppg: (gs.reduce((s, g) => s + (g.pts ?? 0), 0) / gs.length).toFixed(1) }
  })
  if (S.isBaseball) return <Suspense fallback={null}><BaseballChunk c={c} e={e} /></Suspense>
  if (S.isSoccer) {
    const played = games.filter(g => !g.sat && g.app)
    const sum = k => played.reduce((t, g) => t + (g[k] ?? 0), 0)
    const top = [...played].sort((a, b) => ((b.goals ?? 0) * 3 + (b.assists ?? 0) + (b.rating ?? 0) / 10) - ((a.goals ?? 0) * 3 + (a.assists ?? 0) + (a.rating ?? 0) / 10))[0]
    const d = games.filter(g => g.drawn).length
    return (
      <div className="ag-card cr-chunk">
        <div className="cr-chunk-head"><span className="ag-eyebrow">{e.k0 === e.k1 ? `MATCH ${e.k0}` : `MATCHES ${e.k0}–${e.k1}`}</span><b>{w}–{d}–{games.length - w - d}</b></div>
        <div className="cr-chunk-strip">{games.map(g => <span key={g.g} className={`${g.won ? 'is-w' : g.drawn ? 'is-d' : 'is-l'}${g.sat || !g.app ? ' is-sat' : ''}`} title={`${g.won ? 'W' : g.drawn ? 'D' : 'L'} ${g.mySc}–${g.oppSc} ${g.home ? 'vs' : 'at'} ${g.oppName ?? g.opponent}`}>{g.won ? 'W' : g.drawn ? 'D' : 'L'}</span>)}</div>
        {played.length > 0
          ? <p className="cr-chunk-line"><b>{sum('goals')}</b> {sum('goals') === 1 ? 'goal' : 'goals'}, <b>{sum('assists')}</b> {sum('assists') === 1 ? 'assist' : 'assists'}, <b>{played.length}</b> {played.length === 1 ? 'app' : 'apps'}{top && (top.goals || top.assists) ? <small>Best match: {GAME_LINE.st(top)} {top.home ? 'vs' : 'at'} {top.oppName ?? top.opponent}, {top.mySc}–{top.oppSc}</small> : null}</p>
          : <p className="cr-chunk-line"><small>Didn't play: {games.some(g => g.sat) ? 'out injured' : 'an unused sub'}.</small></p>}
        {(e.hits?.some(h => h.big) || e.headline?.length > 0) && (
          <div className="cr-feed-lines">{e.hits?.filter(h => h.big).map(h => <span key={h.id} className="cr-ms"><IconStar size={12} /> {h.label}</span>)}{e.headline?.slice(-1).map((t, k) => <span key={k} className="cr-hl">{t}</span>)}</div>
        )}
      </div>
    )
  }
  return (
    <div className="ag-card cr-chunk">
      <div className="cr-chunk-head"><span className="ag-eyebrow">{e.k0 === e.k1 ? `GAME ${e.k0}` : `GAMES ${e.k0}–${e.k1}`}</span><b>{w}–{games.length - w}</b></div>
      <div className="cr-chunk-strip">{games.map(g => <span key={g.g} className={`${g.won ? 'is-w' : 'is-l'}${g.sat ? ' is-sat' : ''}`} title={`${g.won ? 'W' : 'L'} ${g.mySc}–${g.oppSc} vs ${clubCode(c, g.opponent)}`}>{g.won ? 'W' : 'L'}</span>)}</div>
      {runs.length > 0 && <div className="cr-chunk-tags">{runs.map(x => <span key={x.t} className="sm-tag">{x.t}, {x.from === x.to ? `GAME ${x.from}` : `GAMES ${x.from}–${x.to}`}, {x.ppg} PPG</span>)}</div>}
      {on.length > 0
        ? <p className="cr-chunk-line"><b>{avg('pts')}</b> pts, <b>{avg('reb')}</b> reb, <b>{avg('ast')}</b> ast{best && <small>Best night: {GAME_LINE[c.pos]?.(best)} vs {clubCode(c, best.opponent)}</small>}</p>
        : <p className="cr-chunk-line"><small>{/* (a stretch missed hurt is not a benching: a player's report, 12-06) */}{games.length > 0 && (games.every(g => (g.tags ?? []).some(t => !/^(BENCHED|REST|RESTED|RESTING|LOAD MANAGEMENT|SUSPENDED)$/.test(t))) || (c.injuries ?? []).some(i => i.year === c.year + 1 && !i.played && e.k0 > i.at && e.k0 <= i.at + (i.games ?? 0))) ? 'Didn\'t play: out injured.' : `Didn't play: ${S.isBucket ? 'out of the rotation' : 'on the bench'}.`}</small></p>}
      {(e.hits?.some(h => h.big) || e.headline?.length > 0) && (
        <div className="cr-feed-lines">{e.hits?.filter(h => h.big).map(h => <span key={h.id} className="cr-ms"><IconStar size={12} /> {h.label}</span>)}{e.headline?.slice(-1).map((t, k) => <span key={k} className="cr-hl">{t}</span>)}</div>
      )}
    </div>
  )
}

// ── The offseason, step by step: recap → contract → roster moves → camp ─────
const MOVE_TAG = { sign: 'SIGNED', draft: 'DRAFTED', retire: 'RETIRED', leave: 'GONE', rival: 'RIVAL' }
function Offseason({ c, setCareer, last, setTab, user }) {
  const step = c.off?.step ?? 'recap'
  const forced = mustRetire(c)
  // (soccer: a summer when his club turned a bid down has a window to read, even with no offer to answer)
  const steps = OFF_STEPS.filter(([id]) => id !== 'contract' || c.off?.contract || Array.isArray(c.offers) || (c.sport === 'soccer' && c.off?.rejected?.length > 0 && (c.contract?.left ?? 0) > 0))
  const idx = Math.max(0, steps.findIndex(([id]) => id === step))
  const isLast = idx === steps.length - 1
  // (to the start of the next step, not all the way back up the page)
  const go = id => { setCareer(offStep(c, id)); sfx('tap'); requestAnimationFrame(() => { const box = document.querySelector('.cr-fit .ovh-scroll'); if (box) box.scrollTo({ top: 0, behavior: 'smooth' }); else document.querySelector('.cr-steps')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }) }
  const nextStep = steps[idx + 1]
  // the contract comes first: no moving on until it's signed (or nobody calls)
  const unsigned = steps[idx][0] === 'contract' && (c.offers?.length > 0 || c.talks || forced)
  const showActions = isLast || (steps[idx][0] === 'contract' && forced)
  // (the step's one key; the path's recap holds it under the road, lib/careerPathLive.js)
  const nextKey = !isLast && !unsigned ? <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => go(nextStep[0])}>NEXT: {c.sport === 'soccer' ? ({ contract: 'THE WINDOW', moves: 'THE SQUAD', camp: 'PRE-SEASON' })[nextStep[0]] ?? nextStep[1] : nextStep[1]} <IconArrow size={16} /></button></Foot> : null
  const onRoad = MAP_ON && steps[idx][0] === 'recap'
  return (
    <section className="cr-sec">
      <div className="cr-steps ag-pop" role="tablist" aria-label="Offseason">
        {steps.map(([id, label0], i) => { const label = c.sport === 'soccer' ? ({ contract: 'WINDOW', moves: 'SQUAD', camp: 'PRE-SEASON' })[id] ?? label0 : label0; return <button key={id} role="tab" aria-selected={i === idx} className={`cr-step${i === idx ? ' is-on' : i < idx ? ' is-done' : ''}`} disabled={i > idx} onClick={() => go(id)}>{label}</button> })}
      </div>
      <PathLead on={onRoad} c={c} face={<CareerFace c={c} size={36} />} celebrate={`${c.sport}_${c.uid ?? 'guest'}_${c.slot ?? 0}_${c.name}_${last.year}`} action={nextKey}>
      {steps[idx][0] === 'recap' && <Recap c={c} last={last} user={user} />}
      {steps[idx][0] === 'recap' && c.era && <EraYear c={c} s={last} />}
      </PathLead>
      {steps[idx][0] === 'moves' && <Moves c={c} setCareer={setCareer} forced={forced} />}
      {steps[idx][0] === 'camp' && <Camp c={c} setCareer={setCareer} />}
      {steps[idx][0] === 'contract' && <Contract c={c} setCareer={setCareer} />}
      {!onRoad && nextKey}
      {showActions && forced && retireReason(c) !== 'nocalls' && (
        <p className="cr-note ag-pop">{retireReason(c) === 'comeback' ? `${COMEBACK_SEASONS} more seasons, as promised. ${c.name} hangs it up for good.` : retireReason(c) === 'age' ? (c.sport === 'soccer' ? `${c.name} is ${c.age}. The legs have made the call: time to hang up the boots.` : `${c.name} is ${c.age}. The body has made the call: this is the end of the road.`) : `${c.seasons.length} seasons: as long as a career runs here. Time to hang it up.`}</p>
      )}
      {showActions && (
        <Foot><div className="cr-actions ag-pop">
          {!forced && !(c.offers?.length) && <button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setCareer(nextSeason(c)); setTab('season'); sfx('tap'); document.querySelector('.cr-hub')?.scrollTo({ top: 0, behavior: 'smooth' }); document.querySelector('.cr-hub .ovh-scroll')?.scrollTo({ top: 0 }) }}>ON TO {c.sport === 'soccer' ? seasonOf(c.season + 1) : c.season + 1} <IconArrow size={16} /></button>}
          {(canRetire(c) || forced) && <RetireButton c={c} setCareer={setCareer} forced={forced} />}
        </div></Foot>
      )}
    </section>
  )
}
// The numbers behind a season, all of them, each rated against the real league (lib/careerStats.js).
function Analytic({ a, best }) {
  const isBest = best != null && a.value === best
  return (
    <div className={`crs-row${a.tier ? ` is-${a.tier}` : ''}`}>
      <span className="crs-top">
        <span className="crs-name">{a.label}{isBest && <em>CAREER BEST</em>}</span>
        <b>{a.text}</b>
      </span>
      {a.mark != null && (
        <span className="crs-line">
          <span className="crs-bar" aria-hidden="true"><i style={{ width: `${a.mark}%` }} /><u /></span>
          <span className="crs-tier">{TIER_WORD[a.tier]}</span>
        </span>
      )}
    </div>
  )
}
export function Analytics({ c, s }) {
  const all = c.era ? analyticsFor(c, s) : seasonAnalytics(c.pos, s)
  if (!all.length) return null
  const best = c.seasons.length > 1 ? (c.era ? bestsFor(c) : careerBests(c.pos, c.seasons)) : {}
  return (
    <div className="crs">
      <span className="ag-eyebrow">THE NUMBERS BEHIND IT</span>
      {all.map(a => <Analytic key={a.key} a={a} best={best[a.key]} />)}
    </div>
  )
}
// the top three by year (a season from before these existed has none)
function AnalyticsByYear({ c }) {
  const rows = c.seasons.map(s => ({ s, a: c.era ? analyticsFor(c, s) : seasonAnalytics(c.pos, s) })).filter(r => r.a.length)
  if (!rows.length) return null
  // (another era: a stat nobody kept yet has no row that season, so each year's cells are found by the heads' keys)
  const heads = (c.era ? rows[rows.length - 1] : rows[0]).a.slice(0, 3)
  const best = c.era ? bestsFor(c) : careerBests(c.pos, c.seasons)
  return (
    <div className="ag-card cr-table crs-table ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">THE NUMBERS BY YEAR</span></div>
      <div className={`crs-yr crs-yr--head${c.sport === 'soccer' ? ' crs-yr--wide' : ''}`}><span>{c.sport === 'soccer' ? 'SEASON' : 'YR'}</span>{heads.map(h => <span key={h.key}>{h.label}</span>)}</div>
      {[...rows].reverse().map(({ s, a }) => (
        <div key={s.year} className={`crs-yr${c.sport === 'soccer' ? ' crs-yr--wide' : ''}`}>
          <span>{seasonText(c, s.season)}</span>
          {(c.era ? heads.map(h => a.find(x => x.key === h.key) ?? { key: h.key, text: '—' }) : a.slice(0, 3)).map(x => <span key={x.key} className={`${x.tier ? `is-${x.tier}` : ''}${c.seasons.length > 1 && x.value != null && x.value === best[x.key] ? ' is-best' : ''}`}>{x.text}</span>)}
        </div>
      ))}
    </div>
  )
}

// ── The award races (football): his award's race and the MVP's, the top ten on the pace each man is on, then the vote
// (lib/careerAwards.js). The College Football season page's leaders board (simFlow.jsx LeadersBoard), the same rows
// the Heisman's: the place, the man, his school or team and his line. ──
const RACE_TAB = { MVP: 'MVP', OPOY: 'OPOY', DPOY: 'DPOY', CPOY: 'COMEBACK', SMOY: 'SIXTH MAN', MIP: 'MOST IMPROVED', CLUTCH: 'CLUTCH' }
function RaceTabs({ keys, on, onPick, label = null }) {
  if (keys.length < 2) return null
  return <div className="cr-race-tabs" role="tablist">{keys.map(k => <button key={k} role="tab" aria-selected={k === on} className={k === on ? 'is-on' : ''} onClick={() => { onPick(k); sfx('tap') }}>{label?.(k) ?? RACE_TAB[k]}</button>)}</div>
}
const raceRow = (c, x, i, value = '') => ({ rank: i + 1, me: !!x.me, name: x.me ? c.name : x.name, team: `${clubCode(c, x.team)}, ${x.line}`, value })
function AwardRace({ c, games }) {
  const [pick, setPick] = useState(null)
  const [open, setOpen] = useState(false)
  const R = useMemo(() => raceNow(c, games), [c.seed, c.year, c.team, c.ovr, games.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!R || R.k < 2) return null
  // (every race, his own first: a two-way man's two, then the MVP's, then the rest; 2026-12-03, a player: all of them
  // through the season, not just his own and the MVP's)
  const own = R.awards ?? [R.award]
  // (another era: only the awards that were given that season have a race, lib/career.js raceNow)
  const keys = [...own, ...RACE_AWARDS.filter(k => !own.includes(k))].filter(k => R.races[k])
  if (!keys.length) return null
  const tabOf = k => awardLabel(c, k) ?? RACE_TAB[k]
  const A = keys.includes(pick) ? pick : keys[0]
  const list = R.races[A], at = list.findIndex(x => x.me)
  const rows = list.slice(0, 10).map((x, i) => raceRow(c, x, i))
  // (outside the top ten: his own row under it, at his place)
  if (at >= 10) rows.push(raceRow(c, list[at], at))
  // (closed: one thin line, his place in each race he's on the ballot for; open: the tabs and the board)
  const mine = keys.filter(k => R.races[k].some(x => x.me))
  const placeIn = k => ordinalOf(R.races[k].findIndex(x => x.me) + 1)
  const bar = mine.map(k => <span key={k}><small>{tabOf(k)}{mine.length > 2 ? '' : ' RACE'}</small><b>{placeIn(k)}</b></span>)
  const word = A === 'MVP' ? ({ 'NFL MVP': 'NFL MVP', 'AFL PLAYER OF THE YEAR': 'AFL Player of the Year' }[awardLabel(c, 'MVP')] ?? 'MVP') : RACE_NAME[A].toLowerCase()
  const lead = list[0] ? (list[0].me ? c.name : list[0].name) : null
  if (!open) return (
    <button type="button" className="cr-race-bar" onClick={() => { setOpen(true); sfx('tap') }} aria-expanded="false" aria-label="Open the award races">
      {bar}
      <IconCaret dir="down" size={14} />
    </button>
  )
  return (
    <div className="cr-race ag-pop">
      <button type="button" className="cr-race-bar is-open" onClick={() => { setOpen(false); sfx('tap') }} aria-expanded="true" aria-label="Close the award races">
        {bar}
        <IconCaret dir="up" size={14} />
      </button>
      <RaceTabs keys={keys} on={A} onPick={setPick} label={tabOf} />
      <LeadersBoard title={awardLabel(c, A) ?? RACE_SHORT[A]} label={`${c.sport === 'bucket' ? 'GAME' : 'WEEK'} ${weekOfGame(c, R.k)}`} rank={at >= 0 ? at + 1 : null} who={c.name} rows={rows} />
      <p className="cr-race-note">{at === 0 ? `${c.name} leads the ${word} race.` : at < 0 ? `${lead} leads the ${word} race.` : at < 5 ? `${c.name} is ${ordinalOf(at + 1)} in the ${word} race.` : `${c.name} is ${ordinalOf(at + 1)}. The voters go by the whole season.`}</p>
    </div>
  )
}
function RaceVote({ c, s }) {
  // (his own award's ballot first (a two-way man's two), then the MVP's, the other side's, then the Comeback's when he
  // was on it; basketball's Sixth Man and the rest)
  const own = c.sport === 'nfl' && racePos(c) ? (c.twoWay ? ['OPOY', 'DPOY'] : [raceAward(c)]) : []
  const keys = [...own, ...['OPOY', 'DPOY', 'SMOY', 'MVP', 'CPOY', 'MIP', 'CLUTCH'].filter(k => !own.includes(k))].filter(k => s.race[k]?.rows?.length)
  // (a ballot he can't be on: a receiver on the defensive one)
  const onIt = k => !(c.sport === 'nfl' && (k === 'OPOY' || k === 'DPOY') && !own.includes(k))
  const [pick, setPick] = useState(null)
  const A = keys.includes(pick) ? pick : keys[0]
  const v = s.race[A]
  if (!A) return null
  if (!v?.rows?.length) return null
  // (level on points, level in place: a tie at the top is shared, both men co-winners)
  const rows = v.rows.map(x => { const r = raceRow(c, x, v.rows.filter(y => y.pts > x.pts).length, `${x.pts}`); return x.co ? { ...r, team: `CO-WINNER, ${r.team}` } : r })
  if (v.place > v.rows.length) rows.push({ rank: v.place, me: true, name: c.name, team: `${clubCode(c, c.team)}, ${v.pts} PTS`, value: `${v.pts}` })
  const w = v.rows[0], co = v.rows.filter(x => x.co), nm = x => (x.me ? c.name : x.name)
  const him = onIt(A) ? ` ${c.name} ${v.place ? `finishes ${ordinalOf(v.place)}${v.pts ? `, ${v.pts} points` : ''}` : 'gets no votes'}.` : ''
  const note = co.length > 1
    ? `${co.map(nm).join(' and ')} share it, ${w.pts} points each.${v.place === 1 ? '' : him}`
    : v.place === 1 ? `${c.name} wins it, with ${w.first} of 50 first-place votes.` : `${nm(w)} wins it.${him}`
  return (
    <div className="cr-race cr-race--vote">
      <RaceTabs keys={keys} on={A} onPick={setPick} label={k => awardLabel(c, k, s)} />
      <LeadersBoard title={awardLabel(c, A, s) ?? RACE_TAB[A]} label="THE VOTE" rank={v.place} who={c.name} rows={rows} />
      <p className="cr-race-note">{note}</p>
    </div>
  )
}
function Recap({ c, last, user }) {
  const S = sportOf(c)
  const met = last.goals.filter(g => g.met).length
  const card = useCardShare()
  const shareSeason = () => card.run(m => m.seasonShareCanvas(c, last, { username: getUsername(user) || c.owner || 'Guest' }), { title: `${c.name}'s ${seasonText(c, last.season)} season`, filename: `season-${seasonText(c, last.season)}-${String(c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png` })
  if (S.isSoccer) return <Suspense fallback={null}><SoccerRecap c={c} last={last} card={card} shareSeason={shareSeason} /></Suspense>
  if (S.isBaseball) return <Suspense fallback={null}><BaseballRecap c={c} last={last} card={card} shareSeason={shareSeason} /></Suspense>
  return (
    <div className={`ag-card cr-wrap ag-pop${last.champion ? ' is-ring' : ''}`}>
      <div className="ag-card-head"><span className="ag-eyebrow">{seasonText(c, last.season)}, {seasonRecord(last).wins}–{seasonRecord(last).losses}{last.playoffs ? ', PLAYOFFS' : ''}</span>{last.champion && <span className="cr-ring"><IconRing size={13} /> CHAMPIONS</span>}</div>
      <div className="cr-wrap-stats" style={EXTRA_STATS[c.pos] ? { gridTemplateColumns: 'repeat(3, 1fr)' } : undefined}>{[...HEADLINE_STATS[c.pos], ...(EXTRA_STATS[c.pos] ?? []).filter(k => last.stats[k] != null)].map(k => <span key={k}><b>{fmt(last.stats[k])}</b><small>{STAT_LABEL[k]}</small></span>)}<span><b>{last.missed}</b><small>GAMES MISSED</small></span></div>
      {last.def && <DefStats d={last.def} snaps={last.snaps} />}
      <div className="cr-badges">
        {last.award && <span className="cr-badge is-gold"><IconTrophy size={12} /> {last.awardName === 'PROTECTOR' ? 'PROTECTOR OF THE YEAR' : awardTitle(last)}</span>}
        {last.fmvp && <span className="cr-badge is-gold"><IconTrophy size={12} /> {S.finalsAward}</span>}
        {last.scoring && <span className="cr-badge is-gold"><IconCrown size={12} /> SCORING TITLE</span>}
        {last.roy && <span className="cr-badge is-gold"><IconStar size={12} /> ROOKIE OF THE YEAR</span>}
        {last.cpoy && <span className="cr-badge is-gold"><IconTrophy size={12} /> {last.shared?.includes('CPOY') ? 'CO-' : ''}COMEBACK PLAYER OF THE YEAR</span>}
        {last.smoy && <span className="cr-badge is-gold"><IconTrophy size={12} /> {last.shared?.includes('SMOY') ? 'CO-' : ''}SIXTH MAN OF THE YEAR</span>}
        <HoopBadges s={last} />
        {last.allPro && <span className="cr-badge is-gold"><IconMedal size={12} /> {firstWord(last, S)}</span>}
        {last.proBowl && !last.allPro && <span className="cr-badge"><IconStar size={12} /> {S.honor.toUpperCase()}</span>}
        {last.asw?.three?.won && <span className="cr-badge"><IconTrophy size={12} /> 3-POINT CONTEST CHAMPION</span>}
        {last.asw?.dunk?.won && <span className="cr-badge"><IconTrophy size={12} /> SLAM DUNK CHAMPION</span>}
        {last.benched > 0 && <span className="cr-badge">{c.sport === 'bucket' ? 'OFF THE BENCH' : last.benched >= last.wins + last.losses ? 'BACKUP ALL YEAR' : `${last.benched} GAMES AS THE BACKUP`}</span>}
        {last.records.map((r, i) => <span key={i} className="cr-badge is-rec"><IconFlame size={12} /> {r}</span>)}
      </div>
      {last.race && <RaceVote c={c} s={last} />}
      {last.sb && <p className="cr-note">{last.sb.won ? `${S.final} champions${last.sb.series ? `, ${last.sb.mySc}–${last.sb.oppSc} in the series` : `: ${last.sb.mySc ?? ''}${last.sb.oppSc != null ? `–${last.sb.oppSc}` : ''}`}.` : `Lost the ${S.final}${last.sb.series ? ` ${last.sb.mySc}–${last.sb.oppSc}` : ''}. Close.`}</p>}
      <Analytics c={c} s={last} />
      {!last.sb && last.rounds?.length > 0 && <p className="cr-note">Playoffs: {last.rounds.map(r => `${r.won ? 'W' : 'L'} ${r.mySc}–${r.oppSc} ${nick(r.opponent)}`).join(', ')}</p>}
      {last.goals.length > 0 && <div className="cr-goals"><span className="ag-eyebrow">GOALS, {met}/{last.goals.length}{last.goodYear ? ', +1 DEV POINT' : ''}</span>{last.goals.map(g => <span key={g.k} className={`cr-goal${g.met ? ' is-met' : ' is-miss'}`}>{g.met ? <IconCheck size={11} /> : null} {g.label}</span>)}</div>}
      <button className="ag-btn ag-btn--ghost cl-season-share" onClick={shareSeason} disabled={card.busy}>{card.busy ? 'MAKING THE CARD…' : `SHARE THE ${seasonText(c, last.season)} SEASON`}</button>
      {card.img && <img src={card.img} alt={`${c.name}'s ${last.season} season card`} className="cl-preview" />}
      {card.img && <a className="ag-btn ag-btn--ghost cl-season-share" href={card.img} download={`season-${last.season}.png`}>SAVE THE IMAGE</a>}
      {card.failed && <p className="cr-note">{card.img ? "Couldn't open sharing here. Save the image instead." : "Couldn't make the card. Try again."}</p>}
    </div>
  )
}
// The jersey number: a quiet row on the PLAYER tab, changed after the signing and in any offseason; a sheet of the
// numbers the league allows at his spot, a teammate's crossed out (lib/career.js jerseyOf, numberRule)
const numWord = c => (c.sport === 'soccer' ? 'SHIRT' : 'JERSEY')
function Jersey({ c, setCareer }) {
  const [open, setOpen] = useState(false)
  const n = useMemo(() => jerseyOf(c), [c.number, c.team, c.roster, c.pos, c.sport]) // eslint-disable-line react-hooks/exhaustive-deps
  const can = !!setCareer && canChangeNumber(c)
  return (
    <div className="cr-contract cr-jersey">
      <span><span className="ag-eyebrow">{numWord(c)}</span><b>No. {n}</b></span>
      {can && <button type="button" className="cr-jersey-go" onClick={() => { setOpen(true); sfx('tap') }}>CHANGE</button>}
      {open && <NumberSheet c={c} cur={n} onPick={x => { setCareer(setNumber(c, x)); setOpen(false); sfx('tap') }} onClose={() => setOpen(false)} />}
    </div>
  )
}
// his pick is a new teammate's: one line, and the sheet
function NumberClash({ c, setCareer }) {
  const [open, setOpen] = useState(false)
  const who = numberClash(c), n = jerseyOf(c)
  return (
    <p className="cr-note cr-num-clash">
      No. {c.number} is taken here ({who}). No. {n} for now.<button type="button" className="cr-jersey-go" onClick={() => { setOpen(true); sfx('tap') }}>PICK A NUMBER</button>
      {open && <NumberSheet c={c} cur={n} onPick={x => { setCareer(setNumber(c, x)); setOpen(false); sfx('tap') }} onClose={() => setOpen(false)} />}
    </p>
  )
}
function NumberSheet({ c, cur, onPick, onClose }) {
  const rule = useMemo(() => numberRule(c), [c.pos, c.sport, c.build]) // eslint-disable-line react-hooks/exhaustive-deps
  const taken = useMemo(() => takenNumbers(c), [c.team, c.roster]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => { const k = e => { if (e.key === 'Escape') close.current() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const spot = c.pos === 'dl' ? eraWords(c, dlSpotLabel(dlSpot(c))) : POS_LABEL[c.pos] ?? ''
  return createPortal(
    <div className="ll-overlay cr-num-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="ll-sheet cr-num-sheet" role="dialog" aria-modal="true" aria-labelledby="cr-num-title">
        <div className="ll-head"><span className="ag-eyebrow">{numWord(c)} NUMBER{spot ? `, ${spot}` : ''}</span><button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={15} /></button></div>
        <h2 className="ll-title" id="cr-num-title">{cur == null ? 'Pick a number' : `No. ${cur}`}</h2>
        <p className="ll-body">{spot ? `${spot}: ` : ''}{rule.text}.{taken.size ? ' A crossed-out number is a teammate\'s.' : ''}</p>
        <div className="cr-num-grid">
          {rule.nums.map(x => {
            const who = taken.get(String(x)), on = cur != null && String(x) === String(cur)   // (nothing is marked before a pick: the setup's sheet opened on a number he hadn't chosen, and a tap on it only closed the sheet, audit 12-15)
            return <button key={x} type="button" className={`cr-num${on ? ' is-on' : ''}${who ? ' is-taken' : ''}`} disabled={!!who} aria-pressed={on} aria-label={who ? `${x}, ${who}` : String(x)} onClick={() => (on ? onClose() : onPick(x))}>{x}</button>
          })}
        </div>
      </div>
    </div>,
    document.body,
  )
}
// Demand a trade: where to (ANY TEAM, always granted; A CONTENDER, 70%, and a no keeps him), or stay put
function TradeAsk({ onPick, onNo, body = 'Reputation takes a hit either way.' }) {
  return createPortal(
    <div className="ll-overlay" onClick={e => e.target === e.currentTarget && onNo()}>
      <div className="ll-sheet" role="alertdialog" aria-modal="true" aria-labelledby="cr-trade-title">
        <div className="ll-head"><span className="ag-eyebrow">TRADE REQUEST</span><button className="ag-round-btn" onClick={onNo} aria-label="Close"><IconClose size={15} /></button></div>
        <h2 className="ll-title" id="cr-trade-title">Demand a trade?</h2>
        <p className="ll-body">{body}</p>
        <div className="cr-trade-pick">
          <button className="cr-trade-opt" onClick={() => onPick('contender')}><b>TO A CONTENDER</b><small>The club can still keep him</small></button>
          <button className="cr-trade-opt" onClick={() => onPick('any')}><b>TO ANY TEAM</b><small>He's gone</small></button>
        </div>
        <div className="ll-actions"><button className="ag-btn ag-cta" onClick={onNo} autoFocus>STAY PUT</button></div>
      </div>
    </div>,
    document.body,
  )
}
// A yes or no in the app's own look (never the browser's box)
function AskSheet({ eyebrow, title, body, yes, no = 'NOT NOW', danger = false, onYes, onNo }) {
  return createPortal(
    <div className="ll-overlay" onClick={e => e.target === e.currentTarget && onNo()}>
      <div className="ll-sheet" role="alertdialog" aria-modal="true" aria-labelledby="cr-ask-title">
        <div className="ll-head"><span className="ag-eyebrow">{eyebrow}</span><button className="ag-round-btn" onClick={onNo} aria-label="Close"><IconClose size={15} /></button></div>
        <h2 className="ll-title" id="cr-ask-title">{title}</h2>
        <p className="ll-body">{body}</p>
        <div className="ll-actions">
          <button className="ag-btn ag-cta" onClick={onNo} autoFocus>{no}</button>
          <button className={`ag-btn ${danger ? 'll-leave' : 'ag-btn--ghost'}`} onClick={onYes}>{yes}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
function RetireButton({ c, setCareer, forced }) {
  const [ask, setAsk] = useState(false)
  const go = () => { setAsk(false); setCareer(retire(c)); victory({ big: true }) }
  return <>
    <button className={`ag-btn${forced ? ' ag-btn--gold tk-intro-go' : ' ag-btn--ghost'}`} onClick={() => { if (forced) go(); else { setAsk(true); sfx('tap') } }}>{forced ? 'HANG IT UP' : 'RETIRE'}</button>
    {ask && <AskSheet title={`Retire ${c.name}?`} body={c.unretired ? `This time it's for good: there's no second comeback. The legacy${c.sport === 'soccer' ? ' is' : ' and the Hall of Fame vote are'} final.` : 'The career is booked and the legacy is final.'} yes="RETIRE" no="KEEP PLAYING" onYes={go} onNo={() => setAsk(false)} />}
  </>
}
// The answer to a trade demand, right away: the new team, or a no
function TradeOverlay({ res, onClose }) {
  const S = sportOf(res.c)
  useEffect(() => { if (res.granted) victory({ big: false }); else sfx('deny'); const t = setTimeout(onClose, 6500); return () => clearTimeout(t) }, []) // eslint-disable-line
  const t = S.teamOf(res.granted ? res.c.team : res.from)
  if (S.isSoccer) return createPortal(
    <div className={`ag-ring sm-record cr-trade-res${res.granted ? ' is-yes' : ' is-no'}`} onClick={onClose} style={{ '--tc': lum(t.color) < 0.12 ? t.color2 : t.color }}>
      {res.granted && <div className="ag-ring-rays" />}
      <div className="ag-ring-inner">
        <span className="ag-eyebrow">TRANSFER REQUEST</span>
        <img className="cr-trade-logo" src={S.logo(t.short)} alt="" />
        <h2 className="ag-ring-title">{res.granted ? `SOLD TO ${t.name.toUpperCase()}` : 'REQUEST TURNED DOWN'}</h2>
        <span className="ag-ring-score">{res.granted ? `${res.c.name} signs for ${t.name}.` : `${t.name} won't sell, and the dressing room heard about it.`}</span>
        <span className="sm-honor-line">Reputation −2</span>
        <span className="ag-ring-count">TAP TO CONTINUE</span>
      </div>
    </div>,
    document.body,
  )
  return createPortal(
    <div className={`ag-ring sm-record cr-trade-res${res.granted ? ' is-yes' : ' is-no'}`} onClick={onClose} style={{ '--tc': t.color2 && t.color === '#000000' ? t.color2 : t.color }}>
      {res.granted && <div className="ag-ring-rays" />}
      <div className="ag-ring-inner">
        <span className="ag-eyebrow">{res.deadline ? 'TRADE DEADLINE' : 'TRADE REQUEST'}</span>
        <img className="cr-trade-logo" src={S.logo(t.short)} alt="" />
        <h2 className="ag-ring-title">{res.granted ? `TRADED TO THE ${t.name.toUpperCase()}` : 'REQUEST DENIED'}</h2>
        <span className="ag-ring-score">{res.granted ? (res.deadline ? `${res.c.name} finishes the season with the ${res.c?.era ? nick(t.name) : t.nick ?? nick(t.name)}.` : `${res.c.name} reports to the ${res.c?.era ? nick(t.name) : t.nick ?? nick(t.name)} for camp.`) : `The ${res.c?.era ? nick(t.name) : t.nick ?? nick(t.name)} said no, and the locker room heard about it.`}</span>
        <span className="sm-honor-line">Reputation −2</span>
        <span className="ag-ring-count">TAP TO CONTINUE</span>
      </div>
    </div>,
    document.body,
  )
}
function Moves({ c, setCareer, forced }) {
  const ev = c.events.filter(e => e.year === c.year + 1 && !e.season)
  const moves = c.off?.moves ?? []
  const dc = depthChart(c)
  const [askTrade, setAskTrade] = useState(false)
  const [tradeRes, setTradeRes] = useState(null)
  const doTrade = (aim = 'contender') => {
    setAskTrade(false)
    const from = c.team
    const next = demandTrade(c, aim)
    setCareer(next)
    setTradeRes({ granted: next.team !== from, from, c: next })
  }
  return (
    <>
      {askTrade && (c.sport === 'soccer'
        ? <AskSheet title="Hand in a transfer request?" body={`${c.contract.noTrade ? 'His release clause means the club has to let him go. His reputation takes a hit.' : 'His reputation takes a hit, and the club can say no.'}${c.off?.rejected?.[0] ? ` ${c.off.rejected[0].name} had a ${feeText(c.off.rejected[0].fee, c.team)} bid turned down this summer: granted, that is where he goes.` : ''}`} yes="HAND IT IN" no="STAY PUT" danger onYes={() => doTrade()} onNo={() => setAskTrade(false)} />
        : <TradeAsk onPick={doTrade} onNo={() => setAskTrade(false)} />)}
      {tradeRes && <TradeOverlay res={tradeRes} onClose={() => setTradeRes(null)} />}
      {ev.map((e, i) => <div key={i} className="ag-card cr-event ag-pop"><span className="ag-eyebrow">{c.fit?.name?.toUpperCase()}</span><p>{withLegacy(e.text)}</p></div>)}
      {moves.length > 0 && (
        <div className="ag-card cr-moves ag-pop">
          <span className="ag-eyebrow">{c.sport === 'soccer' ? 'COMINGS AND GOINGS' : 'ROSTER MOVES'}</span>
          {moves.map((m, i) => (
            <div key={i} className={`cr-move is-${m.kind}`}>
              <span className="crl-face crl-face--sm">{picOf(c, m.p) ? <img src={picOf(c, m.p)} alt="" loading="lazy" /> : <span className="crl-init">{initials(m.p?.name)}</span>}</span>
              <span className="cr-move-txt"><b>{m.text}</b><small>{m.pos === 'dl' || m.pos === 'ol' || c.sport === 'baseball' || c.sport === 'bucket' ? m.label : m.pos.toUpperCase()}, {m.p?.ovr ?? 70} OVR, age {m.p?.age}</small></span>
              <span className="cr-move-tag">{c.sport === 'soccer' ? ({ draft: 'ACADEMY', leave: 'SOLD' })[m.kind] ?? MOVE_TAG[m.kind] : MOVE_TAG[m.kind]}</span>
            </div>
          ))}
        </div>
      )}
      <div className={`ag-card cr-depthnote ag-pop${dc.starter ? ' is-on' : ''}`}>
        <span className="ag-eyebrow">{c.sport === 'soccer' ? 'SQUAD ROLE' : c.sport === 'bucket' ? `ROLE, ${eraWords(c, hoopSpot(c))}` : c.sport === 'baseball' ? 'ROLE' : `DEPTH CHART, ${c.pos === 'ol' ? olSpot(c) : c.pos === 'dl' ? eraWords(c, dlSpotLabel(dlSpot(c))) : c.pos === 'db' ? (dbSpot(c) === 's' ? 'S' : 'CB') : POS_LABEL[c.pos]}`}</span>
        {c.sport === 'soccer'
          ? <p>{dc.starter ? `${c.name} goes into pre-season as the first-choice No. 9.` : `${c.name} goes into pre-season ${soccerRole(c) === 'Rotation' ? 'in the rotation' : 'on the bench'}, behind ${dc.ahead[dc.ahead.length - 1].name}.`}</p>
          : sportOf(c).x?.campLine ? <p>{sportOf(c).x.campLine(c, dc)}</p>
          : <p>{dc.starter ? `${c.name} goes into camp as a starter.` : `${c.name} goes into camp ${c.sport === 'bucket' ? 'coming off the bench' : `as ${dc.label}`}, behind ${dc.ahead[dc.ahead.length - 1].name}.`}</p>}
        {!forced && !c.tradeAsked && c.contract.left > 0 && !c.loan && (c.sport === 'soccer' || !c.contract.noTrade) && <button className="ag-btn ag-btn--ghost cr-trade-btn" onClick={() => { setAskTrade(true); sfx('tap') }}>{c.sport === 'soccer' ? 'HAND IN A TRANSFER REQUEST' : 'DEMAND A TRADE'}</button>}
      </div>
      {c.off?.news?.length > 0 && <div className="ag-card cr-news ag-pop"><span className="ag-eyebrow">{c.sport === 'soccer' ? 'AROUND EUROPE' : 'AROUND THE LEAGUE'}</span><ul className="cr-bul">{c.off.news.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
      <Lineup c={c} />
    </>
  )
}
const NB = '\u00A0'   // (a line that has to wrap breaks at its commas, never between YEAR and its number)
function Camp({ c, setCareer }) {
  const tabbed = usePhoneFit()   // (a phone: the traits are on the PLAYER tab, not above this card)
  const game = useMemo(() => pickPlayoffGame(c.pos, `${c.seed}-camp-${c.year}`, [], gamesMode(c) === 'simple' ? g => !!SIMPLE_GAMES[g] : null), [c.seed, c.year, c.pos]) // eslint-disable-line
  const done = c.off?.camp
  return (
    <div className="ag-card cr-camp ag-pop">
      <span className="ag-eyebrow">{c.sport === 'soccer' ? 'PRE-SEASON' : 'TRAINING CAMP'}, {gameTitle(c, game)}</span>
      {done
        ? <p className="cr-note">{(done.won ?? done.bonus) ? <>Won the drill in front of the coaches: <span className="gain">+{done.legacy ?? 0} <LegacyIco /> legacy</span>{done.bonus ? ', and +1 development point.' : '. No development point this time.'}</> : c.sport === 'soccer' ? 'The drill got away from him in front of the coaches. Nothing extra this year.' : 'Lost the drill. Nothing this year.'}</p>
        : <>
            <p className="cr-note">One hard drill in front of the coaching staff. Win it for <span className="gain">+{CAMP_LEGACY} <LegacyIco /> legacy</span> and {sportOf(c).isSoccer || sportOf(c).isBaseball ? 'a shot at a development point (the cleaner the win, the better the shot)' : 'a development point'}.</p>
            <CareerGame c={c} setCareer={setCareer} retry empty team={c.fit} opp={c.fit} pos={combinePos(c)} cast={gameCast(c)} key={game} game={game} build={c.build} hard seed={`${c.seed}-camp-${c.year}`} lock={`${c.seed}-camp-${c.year}`} onDone={res => setCareer(campDrill(c, res.score, game, res.hit))} />
          </>}
      {c.dev.points > 0 && <div className="cr-devnote"><IconStar size={14} /> <span><b>{c.dev.points}</b> development {c.dev.points === 1 ? 'point' : 'points'}: {c.sport === 'soccer' || tabbed ? 'raise a trait on the PLAYER tab' : 'tap a trait on the player above to raise it'}. Grades above A cost more.</span></div>}
    </div>
  )
}
function Contract({ c, setCareer }) {
  const logoFor = sportOf(c).logo
  const noCalls = Array.isArray(c.offers) && c.offers.length === 0
  if (c.talks) return <Talks c={c} setCareer={setCareer} />
  if (c.sport === 'soccer') return <Suspense fallback={null}><SoccerWindow c={c} setCareer={setCareer} noCalls={noCalls} /></Suspense>
  if (c.sport === 'baseball') return <Suspense fallback={null}><BaseballContract c={c} setCareer={setCareer} noCalls={noCalls} /></Suspense>
  if (noCalls) return <div className="ag-card cr-offer-wrap ag-pop"><span className="ag-eyebrow">FREE AGENCY</span><p className="cr-note">The phone didn't ring. At {c.age}, with last season on tape, nobody's calling. That's a career.</p></div>
  if (!c.offers?.length) return <div className="ag-card cr-offer-wrap ag-pop"><span className="ag-eyebrow">SIGNED</span><p className="cr-note">{c.decisions[c.decisions.length - 1]?.text}</p></div>
  return (
    <div className="cr-offers ag-pop">
      <span className="ag-eyebrow">CONTRACT'S UP, {c.offers.length} {c.offers.length === 1 ? 'OFFER' : 'OFFERS'}</span>
      {c.offers.map(o => (
        <button key={o.team} className={`cr-offer${o.kind === 'contender' ? ' is-contender' : ''}`} onClick={() => { setCareer(openTalks(c, o)); sfx('tap') }}>
          <img src={logoFor(o.team)} alt="" />
          <span className="cr-offer-txt"><b>{o.fit.name}</b><small>{o.pitch}</small>{o.title != null && <em className="cr-offer-odds">{o.fit.status}</em>}<i>{o.stand ? (o.stand.starter ? 'Would start' : `Backup behind ${o.stand.behind}`) : o.fit.status}, {(o.fit.groups ?? [{ k: 'O-LINE', v: o.fit.ol }, { k: c.pos === 'qb' ? 'WEAPONS' : 'QB', v: c.pos === 'qb' ? o.fit.weapons : o.fit.qb }]).slice(0, 2).map(g => `${g.k.toLowerCase()} ${gradeOf(g.v)}`).join(', ')}</i></span>
          <span className="cr-offer-money"><b>{cash(c, o.perYear)}</b><small>× {o.years} {o.years === 1 ? 'YR' : 'YRS'}</small></span>
        </button>
      ))}
    </div>
  )
}

// The dashboard's Mini Games choice (the one made on the New Career screen, still changeable):
// SIMPLE, ADVANCED or OFF for the key moments, camp drills and the combine. PRACTICE opens the lab
// (the switch itself is the one Franchise uses too: simFlow.jsx GamesSwitch)
function GamesSwitch({ c, setCareer }) {
  return (
    <MomentsModes mode={gamesMode(c)} modes={GAMES_MODES} what={GAMES_WHAT} title="KEY MOMENTS MINI GAMES" onPick={m => setCareer(setGamesMode(c, m))}
      cls={{ root: 'cr-gamesw cr-gamesw--3', top: 'cr-gamesw-top', group: 'cr-pos cr-games' }}
      extra={<button className="cr-gamesw-practice" onClick={() => { sfx('tap'); window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'mglab' })) }}>PRACTICE <IconArrow size={12} /></button>} />
  )
}
// soccer: his deal in a line: what kind it is, the release clause (and its fee, where the deal sets one), a first-team promise
const soccerDeal = c => {
  const k = c.contract
  const kind = ({ rookie: 'First professional contract', ext: 'New deal', transfer: 'Transfer', fa: 'Free transfer', loan: `On loan from ${c.loan ? sportOf(c).teamOf(c.loan.from).name : 'his club'}` })[k.kind] ?? 'Contract'
  const fee = k.kind === 'loan' ? null : dealClause(c)
  return `${kind}${k.noTrade || fee != null ? `, release clause${fee != null ? ` ${clauseText(fee, c.team)}` : ''}` : ''}${k.relClause ? ', relegation clause' : ''}${k.starter ? ', first-team promise' : ''}`
}
function Player({ c, setCareer }) {
  const t = careerTotals(c)
  return (
    <section className="cr-sec">
      <div className="ag-card cr-player ag-pop">
        {careerBody(c) && <span className="ag-eyebrow cr-body">{(POS_NAME[c.pos] ?? '').toUpperCase()}, {c.sport === 'soccer' ? bodyLine(c).toUpperCase() : `${bodyText(careerBody(c), ', ')} LBS`}</span>}
        <div className="cr-kv"><span><b>{c.age}</b><small>AGE</small></span>{c.pos !== 'k' && <span><b>{gradeOf(c.durability * 1.1)}</b><small>DURABILITY</small></span>}<span><b>{gradeOf(c.rep * 1.1)}</b><small>REPUTATION</small></span><span><b>{c.types.reduce((n, t) => n + (c.build[t]?.upgraded ?? 0), 0)}</b><small>UPGRADES</small></span>{c.sport === 'soccer' && <><span><b>{t.caps ?? 0}</b><small>CAPS</small></span><span><b>{t.intlGoals ?? 0}</b><small>{(nationName(c.nation) ?? '').toUpperCase()} GOALS</small></span></>}</div>
        <div className="cr-contract">
          <span className="ag-eyebrow">CONTRACT</span>
          <b>{pay(c, c.contract.perYear)}, {c.contract.left} of {c.contract.years} {c.contract.years === 1 ? 'year' : 'years'} left</b>
          <small>{sportOf(c).x?.contractWord ? sportOf(c).x.contractWord(c) : c.sport === 'soccer' ? soccerDeal(c) : c.contract.kind === 'rookie' ? 'Rookie deal' : c.contract.kind === 'ext' ? 'Extension' : 'Free-agent deal'}, career earnings {earned(c, Math.round(t.earnings))}</small>
        </div>
        <Jersey c={c} setCareer={setCareer} />
        {(() => { const s = specialtyNote(c); return s && <div className="cr-contract cr-spec"><span className="ag-eyebrow">SPECIALTY</span><b>{s.label}</b><p className="cr-note">{s.text}</p></div> })()}
        {c.injuries.length > 0 && <div className="cr-goals"><span className="ag-eyebrow">INJURY HISTORY</span>{c.injuries.map((i, k) => <span key={k} className="cr-goal is-miss">{c.sport === 'soccer' ? seasonOf(c.season - c.year + i.year - 1) : i.year}: {i.kind}, {i.games} {c.sport === 'soccer' ? (i.games === 1 ? 'match' : 'matches') : i.games === 1 ? 'game' : 'games'}{i.played ? ' (played through)' : ''}</span>)}</div>}
        <p className="cr-note">{sportOf(c).primeNote(c.pos)} {sportOf(c).ui?.devNote ?? `Development points come every season while he’s young (two early on, then one), and one more each for an award, an ${sportOf(c).first} season, meeting ${GOAL_POINT_AT} of the season’s goals and winning the camp drill.`}</p>
      </div>
    </section>
  )
}

// The whole all-time list, the player slotted in where the legacy puts them
function RankList({ c, L }) {
  const box = useRef(null), me = useRef(null)
  const list = allTimeFor(c)
  const rows = [...list.slice(0, L.rank - 1).map(x => ({ ...x })), { you: true }, ...list.slice(L.rank - 1).map(x => ({ ...x, rank: x.rank + 1 }))]
  useEffect(() => { const b = box.current, m = me.current; if (b && m) b.scrollTop = m.offsetTop - b.clientHeight / 2 + m.clientHeight / 2 }, [L.rank])
  return (
    <div className="cr-rank-list" ref={box}>
      {rows.map((x, i) => x.you
        ? <span key="you" ref={me} className="cr-rank-row is-you"><i>{L.ranked ? L.rank : '—'}</i><b>{c.name}</b><em>{L.score}</em></span>
        : <span key={x.name} className="cr-rank-row"><i>{x.rank}</i><b>{x.name}</b><em>{x.score}</em></span>)}
    </div>
  )
}
// The all-time board as the career goes (2026-12-03, a player: his legacy score with nobody else's beside it): the great
// just ahead of him and the one just behind, each with his legacy points off his real resume, and the whole list a tap away
function GoatBoard({ c, L }) {
  const [open, setOpen] = useState(false)
  const list = allTimeFor(c)
  if (!list.length) return null
  const above = L.above, below = L.below
  const meRow = <span key="you" className="cr-rank-row is-you"><i>{L.ranked ? L.rank : '—'}</i><b>{c.name}</b><em>{L.score}</em></span>
  const row = (x, rank) => <span key={x.name} className="cr-rank-row"><i>{rank}</i><b>{x.name}</b><em>{x.score}</em></span>
  return (
    <div className="cr-rank cr-goat">
      <div className="cr-rank-head"><span className="ag-eyebrow">ALL-TIME BOARD</span><small>LEGACY PTS</small></div>
      {open ? <RankList c={c} L={L} /> : (
        <div className="cr-goat-rows">
          {above && row(above, above.rank)}
          {meRow}
          {below && L.ranked && row(below, below.rank + 1)}
        </div>
      )}
      <button type="button" className="cr-goat-more" onClick={() => { setOpen(!open); sfx('tap') }} aria-expanded={open}>{open ? 'SHOW LESS' : (L.of > 1 ? `THE FULL TOP ${L.of}` : 'THE BOARD')} <IconCaret dir={open ? 'up' : 'down'} size={13} /></button>
    </div>
  )
}
// The records at his position and spot: a defender's season marks first (his best year against the league's mark
// and his spot's own: a DT's sacks, a safety's interceptions), then the career marks, his total against each. One he
// has passed is his.
const recRow = (x, label) => (
  <span key={x.id} className={`cr-rank-row cr-rec-row${x.broke ? ' is-you' : ''}`}>
    <b>{label}<small>{x.broke ? `Was ${x.holder.split(',')[0]}'s` : x.holder}</small></b>
    <em>{fmt(x.mine)}</em>
    <em className="cr-rec-mark">{fmt(x.value)}</em>
  </span>
)
function RecordChase({ c }) {
  const recs = careerRecordsFor(c), seas = seasonRecordsFor(c)
  if (!recs.length && !seas.length) return null
  return (
    <>
      {seas.length > 0 && (
        <div className="cr-rank cr-recs">
          <div className="cr-rank-head"><span className="ag-eyebrow">SEASON RECORDS</span><small>{c.name.toUpperCase()}'S BEST, THE RECORD</small></div>
          <div className="cr-rank-list">{seas.map(x => recRow(x, x.label))}</div>
        </div>
      )}
      {recs.length > 0 && (
        <div className="cr-rank cr-recs">
          <div className="cr-rank-head"><span className="ag-eyebrow">CAREER RECORDS</span><small>{c.name.toUpperCase()}, THE RECORD</small></div>
          <div className="cr-rank-list">{recs.map(x => recRow(x, x.label.replace(/^Career /, '').replace(/^./, ch => ch.toUpperCase())))}</div>
        </div>
      )}
    </>
  )
}
// Every season, one row each and the career under them, like a player page on ESPN
const SEASON_COLS = {
  qb: ['compPct', 'passYds', 'tds', 'ints', 'rating', 'rushYds', 'rushTDs'],
  rb: ['rushYds', 'ypc', 'tds', 'recYds', 'fumbles'],
  wr: ['recs', 'recYds', 'ypr', 'tds', 'drops'], te: ['recs', 'recYds', 'ypr', 'tds', 'drops'],
  db: ['tackles', 'tfl', 'ints', 'pbus', 'ff', 'pickSixes', 'rtgA'],
  dl: ['sacks', 'tfl', 'tackles', 'qbHits', 'ff', 'fr', 'pbus', 'safeties'],
  lb: ['tackles', 'tfl', 'sacks', 'qbHits', 'pds', 'ints', 'ff', 'fr'],
  ol: ['grade', 'sacksA', 'prs', 'pancakes', 'pen', 'starts'],
  k: ['fgm', 'fga', 'fgPct', 'long', 'm50', 'xpm', 'points', 'gw'],
  guard: ['ppg', 'rpg', 'apg', 'spg', 'bpg'], big: ['ppg', 'rpg', 'apg', 'spg', 'bpg'],
}
const COL_LABEL = { tfl: 'TFL', ff: 'FF' }
const gamesIn = s => s.stats.gp ?? (s.wins + s.losses - (s.missed ?? 0))
// All-Star Saturday, a season's line (lib/allStar.js finishAllStar)
const placeWord = n => (n === 1 ? 'champion' : n === 2 ? 'runner-up' : `${ordinalOf(n)}`)
const aswText = a => [a.three && `3-Point Contest, ${placeWord(a.three.place)} (${a.three.final != null ? `${a.three.final} in the final` : `${a.three.r1} in the first round`})`, a.dunk && `Slam Dunk Contest, ${placeWord(a.dunk.place)}${a.dunk.best ? ` (best dunk ${a.dunk.best.total})` : ''}`].filter(Boolean).join(', ')
// basketball's other hardware, a season's (lib/career.js bookSeason): [words, icon, gold]
const TEAM_WORD = { 1: 'First', 2: 'Second', 3: 'Third' }
const hoopHonors = s => [
  s.cfmvp && ['Conference Finals MVP', IconTrophy, true],
  s.dpoy && [`${s.shared?.includes('DPOY') ? 'Co-' : ''}Defensive Player of the Year`, IconShield, true],
  s.mip && [`${s.shared?.includes('MIP') ? 'Co-' : ''}Most Improved Player`, IconTrophy, true],
  s.clutch && [`${s.shared?.includes('CLUTCH') ? 'Co-' : ''}Clutch Player of the Year`, IconTrophy, true],
  s.allDef && [`All-Defensive ${TEAM_WORD[s.allDef]} Team`, IconShield, s.allDef === 1],
  s.asgMvp && ['All-Star Game MVP', IconStar, true],
  s.bestRecord && ["The league's best record", IconCrown, false],
].filter(Boolean)
function HoopBadges({ s }) {
  return hoopHonors(s).map(([w, Ico, gold]) => <span key={w} className={`cr-badge${gold ? ' is-gold' : ''}`}><Ico size={12} /> {w.toUpperCase()}</span>)
}
// the All-NBA badge: the team he made (an older season's, before the tiers: just All-NBA)
const firstWord = (s, S) => (S.isBucket && s.allNbaTier ? `ALL-NBA ${TEAM_WORD[s.allNbaTier].toUpperCase()} TEAM` : S.first.toUpperCase())
// a season's hardware, in words
export const honorsOf = (s, S, pos) => (S.honorsOf ? S.honorsOf(s, pos) : S.isSoccer ? [
  ...(s.trophies ?? []),
  s.wc?.champion && 'World Cup',
  s.cont?.champion && (s.cont.name ?? 'Continental title'),
  s.award && S.ui.award,
  !s.award && s.bdo?.rank <= 10 && `${S.ui.award}: ${ordinalOf(s.bdo.rank)}`,
  s.allPro && (s.bootName ?? 'Golden Boot'),
  s.poty && (s.potyName ?? 'Player of the Season'),
  s.proBowl && !s.poty && 'Team of the Season',
  s.shoe && 'European Golden Shoe',
  s.roy && 'Kopa Trophy',
  s.fmvp && 'Man of the match in the final',
].filter(Boolean) : [
  s.champion && `${S.final} champion`,
  s.award && (AWARD_NAME[pos] === 'PROTECTOR' ? 'Protector of the Year' : `${s.shared?.includes(AWARD_NAME[pos]) ? 'Co-' : ''}${AWARD_NAME[pos] ?? 'Season award'}`),
  s.fmvp && `${S.final} MVP`,
  s.scoring && 'Scoring title',
  s.roy && 'Rookie of the Year',
  s.cpoy && `${s.shared?.includes('CPOY') ? 'Co-' : ''}Comeback Player of the Year`,
  s.smoy && `${s.shared?.includes('SMOY') ? 'Co-' : ''}Sixth Man of the Year`,
  ...hoopHonors(s).map(([w]) => w),
  // (both, when he made both: an MVP season showed only "All-Pro" and read as no Pro Bowl. The owner, 2026-11-12)
  (s.proBowl || s.award || s.allPro) && (S.isBucket ? 'All-Star' : 'Pro Bowl'),
  s.allPro && (S.isBucket ? (s.allNbaTier ? `All-NBA ${TEAM_WORD[s.allNbaTier]} Team` : 'All-NBA') : 'All-Pro'),
  s.asw?.three?.won && '3-Point Contest champion',
  s.asw?.dunk?.won && 'Slam Dunk champion',
].filter(Boolean))
function SeasonTable({ c, t }) {
  const S = sportOf(c)
  // tap a year to open its numbers
  const [open, setOpen] = useState(null)
  const flip = y => { setOpen(o => (o === y ? null : y)); sfx('tap') }
  const cols = (SEASON_COLS[c.pos] ?? HEADLINE_STATS[c.pos]).filter(k => c.seasons.some(s => s.stats[k] != null))
  // (two-way: his corner's numbers after the receiver's, off s.def)
  const dcols = isTwoWay(c) ? DEF_COLS : [], dt = dcols.length ? defCareer(c) : null
  // a rate over the career: weighted by games, as the seasons carry no attempts to divide by
  const career = k => {
    if (t.stats[k] != null && (!S.rateKeys.includes(k) || S.averages?.[k])) return t.stats[k]
    // (another era: a rate nobody kept in his early seasons is averaged over the seasons that kept it)
    const Ss = c.era ? c.seasons.filter(s => s.stats[k] != null) : c.seasons
    const g = Ss.reduce((a, s) => a + gamesIn(s), 0)
    return g ? Math.round((Ss.reduce((a, s) => a + (s.stats[k] ?? 0) * gamesIn(s), 0) / g) * 10) / 10 : 0
  }
  return (
    <div className="ag-card cr-seasons ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">SEASON BY SEASON</span></div>
      <div className="cr-seasons-scroll" tabIndex={0} role="region" aria-label="Season by season stats">
        <table>
          <thead>
            <tr><th scope="col">SEASON</th><th scope="col">TEAM</th><th scope="col">GP</th><th scope="col">W-L</th>{cols.map(k => <th key={k} scope="col">{STAT_LABEL[k] ?? COL_LABEL[k] ?? k.toUpperCase()}</th>)}{dcols.map(([k, l], i) => <th key={`d${k}`} scope="col" className={i ? undefined : 'cr-seasons-def'}>{l}</th>)}<th scope="col" aria-label="Honors" /></tr>
          </thead>
          <tbody>
            {c.seasons.map(s => [
              <tr key={s.year} className={`cr-seasons-row${s.champion ? ' is-ring' : ''}${open === s.year ? ' is-open' : ''}`}
                tabIndex={0} aria-expanded={open === s.year} onClick={() => flip(s.year)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(s.year) } }}>
                <th scope="row"><IconArrow size={10} className="cr-seasons-chev" />{s.season}</th>
                <td className="cr-seasons-team">{s.from && <img src={S.logo(s.from.team)} alt={s.from.team} loading="lazy" />}<img src={S.logo(s.team)} alt={s.team} loading="lazy" /></td>
                <td>{gamesIn(s)}</td>
                <td>{seasonRecord(s).wins}-{seasonRecord(s).losses}</td>
                {cols.map(k => <td key={k}>{(k === 'grade' || k === 'drops' || c.era) && s.stats[k] == null ? '—' : fmt(s.stats[k])}</td>)}
                {dcols.map(([k], i) => <td key={`d${k}`} className={i ? undefined : 'cr-seasons-def'}>{s.def ? fmt(s.def[k]) : '—'}</td>)}
                <td className="cr-seasons-ico">{s.champion && <IconRing size={13} />}{s.award && <IconTrophy size={13} />}{s.allPro ? <IconMedal size={13} /> : s.proBowl ? <IconStar size={13} /> : null}</td>
              </tr>,
              open === s.year && (
                <tr key={`${s.year}-more`} className="cr-seasons-more">
                  <td colSpan={cols.length + dcols.length + 5}>
                    <div className="cr-seasons-detail">
                      {honorsOf(s, S, c.pos).length > 0 && <p className="cr-seasons-honors" style={{ whiteSpace: 'normal' }}>{honorsOf(s, S, c.pos).join(', ')}</p>}
                      <Analytics c={c} s={s} />
                    </div>
                  </td>
                </tr>
              ),
            ])}
          </tbody>
          <tfoot>
            <tr><th scope="row">CAREER</th><td /><td>{t.games}</td><td>{t.wins}-{t.losses}</td>{cols.map(k => <td key={k}>{fmt(career(k))}</td>)}{dcols.map(([k], i) => <td key={`d${k}`} className={i ? undefined : 'cr-seasons-def'}>{fmt(dt[k])}</td>)}<td /></tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
function CareerTab({ c, L, onDelete, part = null }) {
  // (phone: one section at a time, picked under the tabs; part null shows them all)
  const on = k => !part || part === k
  const [ask, setAsk] = useState(false)
  const S = sportOf(c)
  const t = careerTotals(c)
  const keys = HEADLINE_STATS[c.pos]
  return (
    <section className="cr-sec">
      {on('seasons') && c.seasons.length > 0 && (S.isSoccer ? <Suspense fallback={null}><SoccerSeasonTable c={c} t={t} /></Suspense> : S.isBaseball ? <Suspense fallback={null}><BaseballSeasonTable c={c} t={t} /></Suspense> : <SeasonTable c={c} t={t} />)}
      {part === 'seasons' && c.seasons.length === 0 && <p className="cr-note ovh-empty">No seasons yet</p>}
      {on('legacy') && <div className="ag-card cr-totals ag-pop">
        <div className="ag-card-head"><span className="ag-eyebrow">CAREER, {t.seasons} {t.seasons === 1 ? 'SEASON' : 'SEASONS'}</span></div>
        {S.isBaseball ? <Suspense fallback={null}><BaseballTotals c={c} t={t} /></Suspense> : S.isSoccer ? <div className="cr-kv">{[[t.stats.goals, 'GOALS'], [t.stats.assists, 'ASSISTS'], [t.stats.apps, 'APPS'], [t.trophies, 'TROPHIES'], [t.leagueTitles, 'LEAGUE TITLES'], [t.ucl, 'CHAMPIONS LEAGUES'], ...(t.uel ? [[t.uel, 'EUROPA LEAGUES']] : []), ...(t.uecl ? [[t.uecl, 'CONFERENCE LEAGUES']] : []), ...(t.wc ? [[t.wc, 'WORLD CUPS']] : []), ...(t.contTitles?.length ? [[t.contTitles.length, contWord(t)]] : []), [t.awards, `${S.awardName.st}S`], [t.allPros, 'GOLDEN BOOTS'], [t.proBowls, 'TEAM OF THE SEASON'], [t.caps, 'CAPS'], [t.intlGoals, 'INTERNATIONAL GOALS']].map(([v, k]) => <span key={k}><b>{fmt(v ?? 0)}</b><small>{k}</small></span>)}</div>
        : <div className="cr-kv">{[...keys, ...(EXTRA_STATS[c.pos] ?? []).filter(k => t.stats[k] != null)].map(k => <span key={k}><b>{fmt(t.stats[k])}</b><small>{STAT_LABEL[k]}</small></span>)}<span><b>{t.rings}</b><small>RINGS</small></span>{c.pos !== 'k' && <span><b>{t.awards}</b><small>{awardWord(c.pos, t.awards)}</small></span>}<span><b>{t.proBowls}</b><small>{S.honors}</small></span><span><b>{t.allPros}</b><small>{S.first.toUpperCase()}</small></span>{t.threeTitles > 0 && <span><b>{t.threeTitles}</b><small>3-POINT CONTESTS</small></span>}{t.dunkTitles > 0 && <span><b>{t.dunkTitles}</b><small>DUNK CONTESTS</small></span>}</div>}
        <div className="cr-rank">
          <div className="cr-rank-head"><span className="ag-eyebrow">{S.isSoccer ? `GREATEST ATTACKERS, TOP ${L.of}` : `GREATEST ${S.isBucket ? '' : `${POS_LABEL[c.pos]} `}CAREERS, TOP ${L.of}`}</span><small>LEGACY PTS</small></div>
          <RankList c={c} L={L} />
          {!L.ranked && <small className="cr-rank-note">{L.above.score - L.score + 1} more legacy points to {L.of > 1 ? `crack the top ${L.of}` : 'get on the board'}.</small>}
        </div>
        <RecordChase c={c} />
      </div>}
      {on('legacy') && S.isBucket && c.seasons.length > 0 && <TrophyCard t={t} />}
      {on('seasons') && <AnalyticsByYear c={c} />}
      {on('story') && part === 'story' && !(c.decisions.length > 0 || c.events.length > 0) && <p className="cr-note ovh-empty">Nothing in the story yet</p>}
      {on('story') && (c.decisions.length > 0 || c.events.length > 0) && (
        <div className="ag-card cr-log ag-pop">
          <div className="ag-card-head"><span className="ag-eyebrow">THE STORY</span></div>
          <ul className="cr-bul">{[...c.decisions.map(d => ({ ...d, kind: 'd' })), ...c.events.map(e => ({ ...e, kind: 'e' }))].sort((a, b) => b.year - a.year).map((x, i) => <li key={i}>{x.kind === 'd' ? <IconShield size={12} /> : <IconHelmet size={12} />} <small>Y{x.year}</small> {withLegacy(x.text)}</li>)}</ul>
        </div>
      )}
      {on('history') && c.era && hasEraTimeline(c) && <EraHistory c={c} />}
      {on('story') && <div className="cr-delete ag-pop">
        {ask ? (
          <><p>Delete <b>{c.name}</b>'s career? This can't be undone, and the slot opens up for a new one.</p>
          <div className="cr-slot-acts"><button className="ag-btn" onClick={() => setAsk(false)}>KEEP IT</button><button className="ag-btn cr-del" onClick={onDelete}>DELETE CAREER</button></div></>
        ) : <button className="cr-delete-btn" onClick={() => setAsk(true)}>Delete this career</button>}
      </div>}
    </section>
  )
}

// basketball's trophy shelf on the Career tab (CareerTrophies.jsx), once there's something on it
function TrophyCard({ t }) {
  const any = t.rings || t.awards || t.proBowls || t.fmvps || t.roy || t.smoys || t.scoring || t.dpoys || t.mips || t.clutches || t.allDef1 || t.allDef2 || t.asgMvps || t.cfmvps || t.threeTitles || t.dunkTitles || t.bestRecords || t.wins60
  if (!any) return null
  return (
    <div className="ag-card ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">TROPHY CASE</span></div>
      <Suspense fallback={null}><HoopShelf t={t} /></Suspense>
    </div>
  )
}
// ── Share cards (lib/careerShare.js): make the image, then the share sheet ──
function useCardShare() {
  const [img, setImg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const run = async (make, opts) => {
    if (busy) return
    setBusy(true); setFailed(false); sfx('tap')
    try {
      const m = await import('../../lib/careerShare')
      const canvas = await make(m)
      setImg(canvas.toDataURL('image/png'))
      const res = await m.shareCanvas(canvas, opts)
      if (res === 'shared' || res === 'downloaded') sfx('claim')
      else if (res === 'error') setFailed(true)
    } catch { setFailed(true) } finally { setBusy(false) }
  }
  return { img, busy, failed, run }
}
// the store can sell Pro here (the app outside the US App Store can't: lib/storefront.js)
function useSells() {
  const [sells, setSells] = useState(sellsHere)
  useEffect(() => onStorefront(() => setSells(sellsHere())), [])
  return sells
}
const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

// ── Legacy: the career, booked ───────────────────────────────────────────────
// One page, top to bottom: the tier and the Hall of Fame call, the big numbers,
// the trophy case, every season as a tile, the best one, where the career sits
// among the real greats; then the card to share, the comeback (BAP Pro), what's next.
const tcOf = (S, short) => { const t = S.teamOf(short); return lum(t.color) < 0.12 ? t.color2 : t.color }
const MARKS = { ring: IconRing, award: IconTrophy, first: IconMedal, honor: IconStar }
// a season's marks, the biggest first (a tile has room for two)
// One season of a finished career, in full: every number it has, the playoffs, the honors, what it cost
function SeasonOpen({ c, s, isBest, keys, S, logoFor, st }) {
  const rest = Object.keys(s.stats).filter(k => !keys.includes(k) && STAT_LABEL[k] && s.stats[k] != null && !(c.pos === 'db' && (k === 'tfl' || k === 'ff')))
  const hurt = c.injuries.filter(i => i.year === s.year)
  const met = (s.goals ?? []).filter(g => g.met).length
  return (
    <section key={s.year} className="ag-card cl-best cl-in" style={{ ...st, '--yc': tcOf(S, s.team) }}>
      <div className="cl-best-head">
        <img src={logoFor(s.team)} alt="" />
        <span><small>{isBest ? 'BEST SEASON' : 'SEASON'}, {twoYear(S) ? seasonOf(s.season) : s.season}</small><b>{s.teamName ?? S.teamOf(s.team).name}</b><em>Age {s.age}, {s.ovr} OVR, {S.isSoccer ? (s.trophies?.length ? s.trophies.join(', ') : `${ordinalOf(s.pos)} in ${inLeague(s.league)}`) : s.champion ? `${S.final} champions` : s.playoffs ? 'Playoffs' : 'No playoffs'}</em></span>
        <span className="cl-best-rec"><b>{S.isSoccer ? `${s.wins}–${s.draws}–${s.losses}` : `${seasonRecord(s).wins}–${seasonRecord(s).losses}`}</b><small>RECORD</small></span>
      </div>
      <div className="cl-big cl-big--sm">{keys.map(k => <span key={k}><b>{fmtK(S, k, s.stats[k])}</b><small>{STAT_LABEL[k]}</small></span>)}</div>
      {rest.length > 0 && <div className="cl-small cl-small--season">{rest.map(k => <span key={k}><b>{fmtK(S, k, s.stats[k])}</b><small>{STAT_LABEL[k]}</small></span>)}</div>}
      {s.def && <DefStats d={s.def} snaps={s.snaps} />}
      {(S.isSoccer || S.isBaseball) && honorsOf(s, S, c.pos).length > 0 && <div className="cr-badges">{honorsOf(s, S, c.pos).map(h => <span key={h} className="cr-badge is-gold"><IconTrophy size={12} /> {h.toUpperCase()}</span>)}</div>}
      {!S.isSoccer && !S.isBaseball && (s.award || s.allPro || s.proBowl || s.champion || s.cpoy || s.smoy || s.scoring || s.roy || s.fmvp || hoopHonors(s).length > 0 || s.asw?.three?.won || s.asw?.dunk?.won) && (
        <div className="cr-badges">
          {s.champion && <span className="cr-badge is-gold"><IconRing size={12} /> CHAMPIONS</span>}
          {s.award && <span className="cr-badge is-gold"><IconTrophy size={12} /> {s.awardName === 'PROTECTOR' ? 'PROTECTOR OF THE YEAR' : awardTitle(s)}</span>}
          {s.fmvp && <span className="cr-badge is-gold"><IconTrophy size={12} /> {S.finalsAward}</span>}
          {s.scoring && <span className="cr-badge is-gold"><IconCrown size={12} /> SCORING TITLE</span>}
          {s.roy && <span className="cr-badge is-gold"><IconStar size={12} /> ROOKIE OF THE YEAR</span>}
          {s.cpoy && <span className="cr-badge is-gold"><IconTrophy size={12} /> {s.shared?.includes('CPOY') ? 'CO-' : ''}COMEBACK PLAYER OF THE YEAR</span>}
          {s.smoy && <span className="cr-badge is-gold"><IconTrophy size={12} /> {s.shared?.includes('SMOY') ? 'CO-' : ''}SIXTH MAN OF THE YEAR</span>}
          <HoopBadges s={s} />
          {s.allPro && <span className="cr-badge is-gold"><IconMedal size={12} /> {firstWord(s, S)}</span>}
          {s.proBowl && !s.allPro && <span className="cr-badge"><IconStar size={12} /> {S.honor.toUpperCase()}</span>}
          {s.asw?.three?.won && <span className="cr-badge"><IconTrophy size={12} /> 3-POINT CONTEST</span>}
          {s.asw?.dunk?.won && <span className="cr-badge"><IconTrophy size={12} /> SLAM DUNK CONTEST</span>}
        </div>
      )}
      <Analytics key={s.year} c={c} s={s} />
      <div className="cl-season-notes">
        {s.from && <p><b>Traded</b> {`At the deadline, from the ${s.from.teamName}: ${s.from.wins}–${s.from.losses} there, ${s.wins - s.from.wins}–${s.losses - s.from.losses} with the ${c.era ? nick(s.teamName ?? '') : (s.teamName ?? '').split(' ').pop()}, who went ${s.from.teamWins}–${s.from.teamLosses}`}</p>}
        {s.rounds?.length > 0 && <p><b>{S.isSoccer ? 'The big nights' : 'Playoffs'}</b> {s.rounds.map(r => (S.isSoccer ? `${r.won ? 'W' : 'L'} ${tieText(r)} ${r.opponent}` : `${r.won ? 'W' : 'L'} ${r.mySc}–${r.oppSc} ${nick(String(r.opponent ?? ''))}`)).join(', ')}</p>}
        {S.isSoccer && s.wc?.called && <p><b>World Cup {s.wc.year}</b> {s.wc.champion ? 'Winners' : s.wc.finish}, {s.wc.goals} {s.wc.goals === 1 ? 'goal' : 'goals'}</p>}
        {S.isSoccer && s.cont?.called && <p><b>{s.cont.short ?? s.cont.name} {s.cont.year}</b> {s.cont.champion ? 'Winners' : s.cont.finish}, {s.cont.goals} {s.cont.goals === 1 ? 'goal' : 'goals'}</p>}
        {S.isSoccer && s.moved && <p><b>January</b> {s.moved.loan ? `On loan at ${s.moved.toName} from ${s.moved.fromName}` : `Signed for ${s.moved.toName} from ${s.moved.fromName}`}</p>}
        {S.isSoccer && s.tier === 2 && <p><b>{s.league}</b> {s.promoted ? `Promoted${s.promotedHow === 'playoff' ? ' through the play-offs' : s.pos === 1 ? ' as champions' : ''}` : 'Not promoted'}</p>}
        {(s.goals ?? []).length > 0 && <p><b>Goals</b> {met} of {s.goals.length} met</p>}
        {s.records?.length > 0 && <p><b>Records</b> {s.records.join(', ')}</p>}
        {hurt.length > 0 && <p><b>Injuries</b> {hurt.map(i => `${i.kind}, ${i.games} ${i.games === 1 ? 'game' : 'games'}${i.played ? ' (played through)' : ''}`).join(', ')}</p>}
        {s.asw && <p><b>All-Star Saturday</b> {aswText(s.asw)}</p>}
        {s.bye?.pick && <p><b>Bye</b> Week {s.bye.wk}: {s.bye.pick === 'rest' ? 'rested' : s.bye.gain ? `extra work, ${s.bye.gain.label} ${s.bye.gain.from} → ${s.bye.gain.to}` : 'extra work, no gain'}</p>}
        {s.missed > 0 && !hurt.length && <p><b>Missed</b> {s.missed} {S.isSoccer ? (s.missed === 1 ? 'match' : 'matches') : s.missed === 1 ? 'game' : 'games'}</p>}
      </div>
    </section>
  )
}

const marksOf = s => [s.champion && 'ring', s.award && 'award', s.allPro && 'first', s.proBowl && !s.allPro && 'honor'].filter(Boolean)
function Legacy({ c, setCareer, user, onUnretire, onNewBuild, onExit }) {
  const S = sportOf(c), logoFor = S.logo
  const L = legacyOf(c), t = careerTotals(c)
  const keys = HEADLINE_STATS[c.pos]
  const pro = useProgress().pro
  const sells = useSells()
  const card = useCardShare()
  const [askBack, setAskBack] = useState(false)
  const [allOpen, setAllOpen] = useState(false)
  const cb = comebackYear(c)
  const username = getUsername(user) || c.owner || 'Guest'
  const best = useMemo(() => (c.seasons.length > 1 ? c.seasons.reduce((b, s) => (seasonScore(c.pos, s) > seasonScore(c.pos, b) ? s : b)) : null), [c.seasons, c.pos])
  // the season open under the strip: tap one to read it; it opens on the best
  const [pickedYear, setPickedYear] = useState(null)
  const open = c.seasons.find(s => s.year === pickedYear) ?? best ?? c.seasons[0] ?? null
  // who the build plays like: an all-time great first, else the closest today
  const comp = useMemo(() => { const l = compsFor(c, 6, true); return l.find(x => x.era === 'all-time') ?? l[0] ?? null }, [c.build, c.pos, c.sport]) // eslint-disable-line react-hooks/exhaustive-deps
  // the all-time list around him: two above, two below
  const greats = allTimeFor(c)
  const at = L.rank - 1
  const rows = [...greats.slice(Math.max(0, at - 2), at), { me: true }, ...greats.slice(at, at + 2).map(x => ({ ...x, rank: x.rank + 1 }))]
  // (an era's basketball career by its seasons, 1995-96 TO 2013-14, as the league writes them)
  const years = !c.seasons.length ? '' : S.isSoccer || (c.sport === 'bucket' && c.era && !String(c.era).startsWith('custom')) ? (c.seasons.length === 1 ? seasonOf(c.seasons[0].season) : `${seasonOf(c.seasons[0].season)} TO ${seasonOf(c.seasons[c.seasons.length - 1].season)}`) : `${c.seasons[0].season}–${c.seasons[c.seasons.length - 1].season}`
  const teams0 = t.teams.map(s => ({ s, n: c.seasons.filter(x => x.team === s).length }))
  // (an old era: a club that moved or took a new name is one team, said by each of its names: the Warriors of San
  // Francisco, then Golden State)
  const heir = sh => { let x = sh; for (const [a, b] of c.relocations ?? []) if (a === x) x = b; return x }
  const teams = c.relocations?.length ? [...new Set(teams0.map(x => heir(x.s)))].map(h => ({ s: h, names: teams0.filter(x => heir(x.s) === h).map(x => c.seasons.find(y => y.team === x.s)?.teamName ?? S.teamOf(x.s).name) })) : teams0
  const pick = c.draft?.pick
  const story = [
    S.isSoccer ? (pick?.team ? `Signed his first contract at ${S.teamOf(pick.team).name}, aged ${c.seasons[0]?.age ?? 17}.` : null) : pick ? `Drafted No. ${pick.o} overall in ${c.seasons[0]?.season ?? c.season}.` : null,
    S.isSoccer ? (teams.length === 1 ? `One club, start to finish: ${S.teamOf(teams[0].s).name}.` : `${teams.length} clubs.`) : teams.length === 1 ? `One team, start to finish: the ${teams[0].names?.length > 1 ? teams[0].names.join(', then the ') : S.teamOf(teams[0].s).name}.` : `${teams.length} teams.`,
    S.isSoccer && t.caps ? `${t.caps} caps and ${t.intlGoals} goals for ${theNation(c.nation)}.` : null,
    c.unretired && cb ? `Came out of retirement at ${c.unretired.age} for ${cb.played} more ${cb.played === 1 ? 'season' : 'seasons'}.` : null,
    `Retired${c.unretired ? ' for good' : ''} at ${c.age}.`,
  ].filter(Boolean).join(' ')
  const hardware = S.hardware ? S.hardware(t).map(([n, k, ico, gold]) => [n, k, ICONS[ico] ?? IconTrophy, gold]) : S.isSoccer ? [
    [t.awards, t.awards === 1 ? S.awardName.st : `${S.awardName.st}S`, IconCrown, true],
    [t.wc, t.wc === 1 ? 'WORLD CUP' : 'WORLD CUPS', IconTrophy, true],
    [t.ucl, t.ucl === 1 ? 'CHAMPIONS LEAGUE' : 'CHAMPIONS LEAGUES', IconTrophy, true],
    [t.leagueTitles, t.leagueTitles === 1 ? 'LEAGUE TITLE' : 'LEAGUE TITLES', IconTrophy, true],
    [t.cups, t.cups === 1 ? 'CUP' : 'CUPS', IconTrophy, false],
    [t.uel, 'EUROPA LEAGUE', IconTrophy, false],
    [t.uecl ?? 0, 'CONFERENCE LEAGUE', IconTrophy, false],
    [t.contTitles?.length ?? 0, contWord(t), IconTrophy, true],
    [t.allPros, t.allPros === 1 ? 'GOLDEN BOOT' : 'GOLDEN BOOTS', IconMedal, false],
    [t.shoes, t.shoes === 1 ? 'GOLDEN SHOE' : 'GOLDEN SHOES', IconMedal, false],
    [t.poty, 'PLAYER OF THE SEASON', IconStar, false],
    [t.proBowls, 'TEAM OF THE SEASON', IconStar, false],
    [t.kopa, 'KOPA TROPHY', IconStar, false],
    [t.records, t.records === 1 ? 'RECORD' : 'RECORDS', IconFlame, false],
  ].filter(([n]) => n > 0) : [
    [t.rings, t.rings === 1 ? 'RING' : 'RINGS', IconRing, true],
    [t.awards, awardWord(c.pos, t.awards), IconTrophy, true],
    [t.fmvps, S.finalsAward, IconTrophy, false],
    [t.roy ? 1 : 0, 'ROOKIE OF THE YEAR', IconStar, false],
    [t.cpoys ?? 0, 'COMEBACK PLAYER OF THE YEAR', IconTrophy, false],
    [t.smoys ?? 0, 'SIXTH MAN OF THE YEAR', IconTrophy, false],
    [t.allPros, S.first.toUpperCase(), IconMedal, false],
    [t.proBowls, t.proBowls === 1 ? S.honor.toUpperCase() : S.honors, IconStar, false],
    [t.threeTitles ?? 0, t.threeTitles === 1 ? '3-POINT CONTEST' : '3-POINT CONTESTS', IconTrophy, false],
    [t.dunkTitles ?? 0, t.dunkTitles === 1 ? 'SLAM DUNK TITLE' : 'SLAM DUNK TITLES', IconTrophy, false],
    [t.records, t.records === 1 ? 'RECORD' : 'RECORDS', IconFlame, false],
  ].filter(([n]) => n > 0)
  const marks = [...new Set(c.seasons.flatMap(s => marksOf(s).slice(0, 2)))]
  const markName = { ring: S.ui?.champ ?? (S.isSoccer ? 'TROPHY' : S.isBucket ? 'TITLE' : 'SUPER BOWL'), award: AWARD_NAME[c.pos], first: S.first.toUpperCase(), honor: S.honor.toUpperCase() }
  const share = () => card.run(m => m.careerShareCanvas(c, { username }), { title: `${c.name}'s career`, filename: `career-${String(c.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png` })
  // the staged entrance: each section in turn, 100ms apart
  let n = 0
  const st = () => ({ '--i': n++ })
  return (
    <div className={`ag-screen ${S.screen} cr cr-legacy-screen cr--team cl${eraLook(c)}`} style={teamVars(c.fit)}>
      {askBack && <AskSheet eyebrow="BAP PRO" title={`Bring ${c.name} back?`} body={`Out of retirement for up to ${COMEBACK_SEASONS} more seasons, a year older. Once per career: the legacy and the Hall of Fame vote are redone when he retires for good.`} yes="UNRETIRE" no="STAY RETIRED" onYes={() => { setAskBack(false); onUnretire() }} onNo={() => setAskBack(false)} />}
      <div className="ag-screen-head cl-in" style={st()}>
        <div className="cl-head">
          <span className="ag-eyebrow">{c.unretired ? 'RETIRED FOR GOOD' : 'CAREER OVER'}, {years}</span>
          <h1 className="ag-h1" style={{ fontSize: (c.name ?? '').length > 14 ? 30 : (c.name ?? '').length > 10 ? 36 : 42 }}>{c.name}</h1>
          <span className="cl-tags"><i>{POS_NAME[c.pos].toUpperCase()}</i>{c.sport === 'soccer' && <i>{nationName(c.nation).toUpperCase()}</i>}<i>{t.seasons} {t.seasons === 1 ? 'SEASON' : 'SEASONS'}</i>{c.unretired && <i className="is-cb">COMEBACK</i>}{c.sandbox && <i>SANDBOX</i>}</span>
        </div>
        <button className="ag-round-btn" onClick={onExit} aria-label="Home"><IconClose size={16} /></button>
      </div>
      <div className="ag-screen-body">
        <section className={`ag-card cl-hero cl-in${c.hof?.in ? ' is-hof' : ''}`} style={st()}>
          <div className="cl-tier-row">
            <span className="cl-tier"><small>LEGACY TIER</small><b>{L.tier}</b></span>
            <span className="cl-score"><b>{L.score}</b><small>LEGACY PTS</small></span>
          </div>
          <div className="cl-ladder" role="img" aria-label={`Legacy tier: ${L.tier}`}>
            {legacyTiers(c).map(([min, name]) => <span key={name} className={`${L.score >= min ? 'is-on' : ''}${L.tier === name ? ' is-cur' : ''}`}><i /><small>{name}</small></span>)}
          </div>
          {c.hof && (
            <div className={`cl-hof${c.hof.in ? ' is-in' : ''}`}>
              <IconCrown size={17} />
              {(() => { const h = hofLine(c.sport, c.hof, c.seasons[c.seasons.length - 1]?.season); return h ? <b>{h.head}<small className="cl-hof-sub">{String(h.sub ?? '').replaceAll(' · ', ', ')}</small></b> : <b>{c.hof.in && !S.isSoccer ? `HALL OF FAME, ${c.hof.ballot.toUpperCase()}` : c.hof.ballot.toUpperCase()}</b> })()}
              {/* (baseball's writers publish their vote; Canton's and Springfield's committees never have) */}
              {S.isBaseball && (c.hof.in || L.score >= 140) && <em>{c.hof.pct}%<small>OF THE VOTE</small></em>}
            </div>
          )}
          <p className="cl-story">{story}</p>
        </section>

        <section className="ag-card cl-in" style={st()}>
          <span className="ag-eyebrow cl-label">THE CAREER IN NUMBERS</span>
          <div className="cl-big">{keys.map(k => <span key={k}><b>{fmtK(S, k, t.stats[k])}</b><small>{STAT_LABEL[k]}{S.averages?.[k] ? ', CAREER' : ''}</small></span>)}</div>
          <div className="cl-small">
            <span><b>{t.seasons}</b><small>SEASONS</small></span>
            <span><b>{S.isSoccer ? `${t.wins}–${t.draws ?? 0}–${t.losses}` : `${t.wins}–${t.losses}`}</b><small>RECORD</small></span>
            <span><b>{S.isSoccer ? t.caps ?? 0 : t.playoffs}</b><small>{S.isSoccer ? 'CAPS' : t.playoffs === 1 ? 'PLAYOFF YEAR' : 'PLAYOFF YEARS'}</small></span>
            <span><b>{earned(c, Math.round(t.earnings))}</b><small>EARNED</small></span>
          </div>
        </section>

        {S.isBaseball && c.seasons.some(s => s.champion || s.mvp || s.cy) && (
          <section className="ag-card cl-in" style={st()}>
            <span className="ag-eyebrow cl-label">THE BANNERS</span>
            <Suspense fallback={null}><BaseballBanners c={c} /></Suspense>
          </section>
        )}
        {S.isSoccer && c.seasons.some(s => (s.bdo?.rank ?? 99) <= 3) && (
          <section className="ag-card cl-in" style={st()}>
            <span className="ag-eyebrow cl-label">THE {S.awardName.st}</span>
            <Suspense fallback={null}><AwardBanners c={c} /></Suspense>
          </section>
        )}
        {S.isBucket && !S.hardware ? (
          <section className="ag-card cl-in" style={st()}>
            <span className="ag-eyebrow cl-label">THE TROPHY CASE</span>
            <Suspense fallback={null}><HoopShelf t={t} /></Suspense>
            {t.records > 0 && <div className="cl-case ct-after"><span className="cl-trophy"><IconFlame size={18} /><b>{t.records}</b><small>{t.records === 1 ? 'RECORD' : 'RECORDS'}</small></span></div>}
          </section>
        ) : hardware.length > 0 && (
          <section className="ag-card cl-in" style={st()}>
            <span className="ag-eyebrow cl-label">THE TROPHY CASE</span>
            <div className="cl-case">{hardware.map(([v, k, Ico, gold]) => <span key={k} className={`cl-trophy${gold ? ' is-gold' : ''}`}><Ico size={18} /><b>{v}</b><small>{k}</small></span>)}</div>
          </section>
        )}

        {MAP_ON && <section className="ag-card cl-in cl-road" style={st()}>
          <span className="ag-eyebrow cl-label">THE ROAD</span>
          <PathRoad c={c} face={null} className="cp-box--short" />
        </section>}
        <section className="ag-card cl-in" style={st()}>
          <span className="ag-eyebrow cl-label">SEASON BY SEASON, TAP A YEAR</span>
          <div className="cl-strip">
            {c.seasons.map(s => {
              const ms = marksOf(s).slice(0, 2)
              const back = c.unretired && s.year >= c.unretired.year
              return (
                <button key={s.year} type="button" aria-pressed={s === open} onClick={() => { setPickedYear(s.year); sfx('tap') }} className={`cl-yr${s === best ? ' is-best' : ''}${s === open ? ' is-open' : ''}${s.champion || (S.isSoccer && s.trophies?.length) ? ' is-ring' : ''}${back ? ' is-cb' : ''}`} style={{ '--yc': tcOf(S, s.team) }} title={`${seasonText(c, s.season)}, ${s.teamName ?? s.team}, ${S.isSoccer ? `${s.wins}–${s.draws ?? 0}–${s.losses}` : `${seasonRecord(s).wins}–${seasonRecord(s).losses}`}${s.champion ? ', champions' : ''}${s.award ? `, ${s.awardName}` : ''}`}>
                  <small>{seasonText(c, s.season)}</small>
                  <img src={logoFor(s.team)} alt={s.team} loading="lazy" />
                  <b>{S.isSoccer ? `${s.stats.goals}G` : `${seasonRecord(s).wins}–${seasonRecord(s).losses}`}</b>
                  <i>{ms.length ? ms.map(k => { const Ico = MARKS[k]; return <Ico key={k} size={13} className={`is-${k}`} /> }) : <em />}</i>
                </button>
              )
            })}
          </div>
          {(marks.length > 0 || best || c.unretired) && (
            <div className="cl-legend">
              {['ring', 'award', 'first', 'honor'].filter(k => marks.includes(k)).map(k => { const Ico = MARKS[k]; return <span key={k}><Ico size={12} className={`is-${k}`} /> {markName[k]}</span> })}
              {best && <span><i className="is-best" /> BEST SEASON</span>}
              {c.unretired && <span><i className="is-cb" /> COMEBACK</span>}
            </div>
          )}
        </section>

        {open && <SeasonOpen c={c} s={open} isBest={open === best} keys={keys} S={S} logoFor={logoFor} st={st()} />}
        <AnalyticsByYear c={c} />

        <section className="ag-card cl-greats cl-in" style={st()}>
          <div className="cl-greats-head">
            <span className="ag-eyebrow cl-label">AMONG THE GREATS</span>
            <span className="cl-rank">{L.ranked ? <>NO. <b>{L.rank}</b> {S.isSoccer ? 'ATTACKER' : S.isBucket ? 'CAREER' : `${POS_LABEL[c.pos]} CAREER`} EVER</> : <>OUTSIDE THE TOP {L.of}</>}</span>
          </div>
          <div className="cl-rows">
            {rows.map(x => x.me ? (
              <span key="me" className="cl-row is-me"><i>{L.ranked ? L.rank : '—'}</i><span className="cl-face"><CareerFace c={c} size={34} /></span><b>{c.name}</b><em>{L.score}</em></span>
            ) : (
              <span key={x.name} className="cl-row"><i>{x.rank}</i><span className="cl-face">{picOf(c, { name: x.name, photo: S.photo(x.name) }, false) ? <img src={picOf(c, { name: x.name, photo: S.photo(x.name) }, false)} alt="" loading="lazy" /> : <span className="crl-init">{initials(x.name)}</span>}</span><b>{x.name}</b><em>{x.score}</em></span>
            ))}
          </div>
          <p className="cl-note">{L.ranked ? (L.above ? `${L.above.score - L.score + 1} legacy points from passing ${L.above.name}.` : 'Ahead of every real career at the position.') : `${L.above.score - L.score + 1} legacy points short of the list.`}</p>
          {allOpen && c.sport === 'nfl' ? <div className="cr-rank cl-board"><RankList c={c} L={L} /></div> : null}
          {c.sport === 'nfl' && <button type="button" className="cr-goat-more" onClick={() => { setAllOpen(!allOpen); sfx('tap') }} aria-expanded={allOpen}>{allOpen ? 'SHOW LESS' : (L.of > 1 ? `THE FULL TOP ${L.of}` : 'THE BOARD')} <IconCaret dir={allOpen ? 'up' : 'down'} size={13} /></button>}
          {comp && (
            <div className="cl-comp">
              <span className="cl-face">{picOf(c, comp, comp.team ?? false) ? <img src={picOf(c, comp, comp.team ?? false)} alt="" loading="lazy" /> : <span className="crl-init">{initials(comp.name)}</span>}</span>
              <span><small>BUILT LIKE</small><b>{comp.name}</b></span>
              <em>{comp.match}%<small>MATCH</small></em>
            </div>
          )}
        </section>

        <section className="cl-acts cl-in" style={st()}>
          <button className="ag-btn ag-btn--gold tk-intro-go" onClick={share} disabled={card.busy}>{card.busy ? 'MAKING THE CARD…' : 'SHARE THE CAREER CARD'}</button>
          {card.img && <img src={card.img} alt={`${c.name}'s career card`} className="cl-preview" />}
        </section>

        {canUnretire(c) && (pro || sells) && (
          <section className="ag-card cl-back cl-in" style={st()}>
            <span className="cl-back-txt">
              <span className="ag-eyebrow"><IconCrown size={13} /> BAP PRO, THE COMEBACK</span>
              <b>One more run?</b>
              <small>{c.name} comes out of retirement for up to {COMEBACK_SEASONS} more seasons, a year older. Once per career.{pro ? '' : ' A BAP Pro feature.'}</small>
            </span>
            {pro
              ? <button className="ag-btn ag-btn--gold" onClick={() => { setAskBack(true); sfx('tap') }}>UNRETIRE</button>
              : <button className="ag-btn ag-btn--ghost cl-back-pro" onClick={() => { nav('pro'); sfx('tap') }}><IconCrown size={15} /> SEE PRO</button>}
          </section>
        )}

        <section className="cl-nav cl-in" style={st()}>
          <button className="ag-btn ag-btn--ghost" onClick={() => { clearCareer(c.sport, c.uid, c.slot ?? 0); setCareer(null); onNewBuild() }}>NEW CAREER</button>
          <button className="ag-btn ag-btn--ghost" onClick={onExit}>HOME</button>
        </section>
      </div>
    </div>
  )
}

// ── Playoffs: a round, its moment, the result ────────────────────────────────
// a series that went long, said the way it's said ("won it in seven"): the last two games of a best of five or seven,
// the third of a best of three; the winner's count says how long it was
const GAMES_WORD = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven']
const seriesWent = x => { const need = Math.max(x.mySc, x.oppSc), n = x.mySc + x.oppSc, full = 2 * need - 1; return (need >= 3 && n >= full - 1) || (need === 2 && n === 3) ? GAMES_WORD[n] ?? null : null }
function Playoffs({ c, setCareer, onBook }) {
  const S = sportOf(c), logoFor = S.logo
  const po = c.active.po
  const rd = po.rounds[po.idx]
  const last = po.line[po.line.length - 1]
  const [step, setStep] = useState(po.stage === 'done' ? 'result' : last && !rd?.played && po.line.length ? 'result' : 'card')
  // (Simple mode only deals the games with a quick version)
  // (football: a game that isn't close at the end deals a regular moment, not a last play)
  const game = useMemo(() => playoffGame(c, po, gamesMode(c) === 'simple' ? g => !!SIMPLE_GAMES[g] : null), [c.seed, c.year, po.idx]) // eslint-disable-line
  // (a sport can set the moment inside its game: baseball's inning, half and score agree with the series game it's in)
  // (the game to his moment, played: the score, the clock, the inning, the minute it comes up at: lib/inGame.js)
  const sit = useMemo(() => (rd && game ? playoffPlan(c, po, gamesMode(c) === 'simple' ? g => !!SIMPLE_GAMES[g] : null, game).sit : null), [c.seed, c.year, po.idx, game]) // eslint-disable-line
  // the round's odds as it will be played (with Mini Games on None, no moment: the matchup's own)
  const noGames = gamesMode(c) === 'off'
  const odds = rd ? roundOdds(c, rd, game, noGames, po.idx) : null
  const word = rd?.series ? 'series' : 'game'
  // (a last play in a series decides game 4: the score going in, and the series after it)
  const ss = odds?.state
  const serStakes = ss && `${ss.a === ss.b ? 'Tied' : ss.a > ss.b ? 'Up' : 'Down'} ${ss.a}–${ss.b} in the series.${ss.hit >= 0.995 ? ' Land it and they take the series.' : ''}${ss.miss <= 0.005 ? ' Miss it and they’re out.' : ''}`
  // (which kind it is: the last play decides it, or a big play with the rest of the game still to come)
  // (the chances from the state it comes up in: a last play is all or nothing, a play earlier leaves the rest of the game)
  const stakes = !odds ? '' : serStakes ? serStakes : `${odds.hit >= 0.995 ? `Land it and they win the ${word}.` : 'A big play with the game still going.'}${odds.miss <= 0.005 ? ' Miss it and they’re out.' : ''}`
  if (S.isBaseball) return <Suspense fallback={null}><BaseballPostseason c={c} setCareer={setCareer} onBook={onBook} step={step} setStep={setStep} game={game} sit={sit} odds={odds} noGames={noGames} /></Suspense>
  if (S.isSoccer) return <Suspense fallback={null}><SoccerNights c={c} setCareer={setCareer} onBook={onBook} step={step} setStep={setStep} game={game} sit={sit} /></Suspense>
  if (po.stage === 'done' || step === 'result') {
    const x = last
    return (
      <div className="cr-po">
        {x && (
          <div className={`ag-card cr-po-result ag-pop${x.won ? ' is-w' : ' is-l'}`}>
            {/* (a series' board is games won, not points: it says so. 2026-11-20: "FINAL 4 2" read as the game's score) */}
            <span className="ag-eyebrow">{x.series ? 'SERIES' : 'FINAL'}, {x.name.toUpperCase()}</span>
            <div className="cr-po-board">
              {[[c.team, x.mySc, x.won], [x.opp, x.oppSc, !x.won]].map(([t, sc, up]) => (
                <div key={t} className={`cr-po-side${up ? ' is-up' : ''}`} style={{ '--tc': S.teamOf(t)?.color ?? '#26302c' }}>
                  <img src={logoFor(t)} alt={t} />
                  <b>{sc}</b>
                </div>
              ))}
            </div>
            <b>{x.won ? (x.name === S.final ? 'Champions.' : `Through to the ${po.rounds[po.rounds.findIndex(r => r.name === x.name) + 1]?.name ?? 'next round'}.`) : `Season over in the ${x.name}.`}</b>
            <small>{GAME_LINE[c.pos]?.(x) ?? ''}{x.perGame ? ' a game' : ''}, {x.auto ? (x.series && seriesWent(x) ? `${x.won ? 'won it' : 'lost it'} in ${seriesWent(x)}` : x.won ? 'won it' : 'lost it') : (!(x.hit ?? x.score >= 0.5) ? 'came up short on the big play' : x.score >= 0.85 ? 'made the play of the game' : 'made the big play')   /* (said the way a recap says it, not "the moment went wrong": audit 12-15) */}{x.swing ? <>, {x.swing}</> : null}</small>
          </div>
        )}
        {po.stage === 'done'
          ? <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={onBook}>WRAP THE SEASON <IconArrow size={16} /></button></Foot>
          : <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setStep('card'); sfx('tap') }}>NEXT ROUND <IconArrow size={16} /></button></Foot>}
      </div>
    )
  }
  if (step === 'game') return (
    <div className="cr-po">
      <div className="cr-po-head"><span className="ag-eyebrow">{rd.name.toUpperCase()}, vs {rd.oppName.toUpperCase()}</span><small className="cr-po-stakes">{sit.line}{sit.tail ? ` ${sit.tail}` : ''} {stakes}</small></div>
      <CareerGame weather={c.sport !== 'bucket' ? playoffWeather(rd.home === false ? rd.opp : c.team, rd.name === 'Super Bowl', seeded(`${c.seed}-${c.year}-${po.idx}-wx`), eraWx(c)) : null} home={rd.home === false ? 'opp' : 'team'} superBowl={c.sport !== 'bucket' && rd.name === 'Super Bowl' ? romanOf((c.season ?? 2026) - 1965) : null} c={c} setCareer={setCareer} team={c.fit} pos={combinePos(c)} opp={sportOf(c).teamOf(rd.opp)} cast={gameCast(c, rd.opp)} situation={sit} key={`${po.idx}-${game}`} game={game} build={c.build} seed={`${c.seed}-${c.year}-${po.idx}`} lock={`${c.seed}-${c.year}-${po.idx}`} onDone={res => { setCareer(playoffRound(c, res.score, game, res.hit, res.raw ?? null)); setStep('result') }} />
    </div>
  )
  return (
    <div className="cr-po">
      <div className="ag-card cr-po-card ag-pop">
        <span className="ag-eyebrow">PLAYOFFS, {rd.name.toUpperCase()}{rd.series ? `, BEST OF ${seriesLen(rd)}` : ''}</span>
        <div className="cr-po-match"><img src={logoFor(c.team)} alt={c.team} /><i>vs</i><img src={logoFor(rd.opp)} alt={rd.opp} /></div>
        <small>{rd.home === null ? 'Neutral site' : rd.home ? 'At home' : 'On the road'}</small>
        <Foot><button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { sfx('whistle'); if (noGames) { setCareer(playoffRound(c, null)); setStep('result') } else setStep('game') }}>PLAY THE {rd.series ? 'SERIES' : 'GAME'} <IconArrow size={16} /></button></Foot>
      </div>
      {po.line.length > 0 && <div className="cr-goals">{po.line.map(x => <span key={x.name} className={`cr-goal${x.won ? ' is-met' : ' is-miss'}`}>{x.name}: {x.won ? 'W' : 'L'} {x.mySc}–{x.oppSc}</span>)}</div>}
    </div>
  )
}

// ── Talks: one offer on the table; push, sign, or walk ───────────────────────
export function Talks({ c, setCareer, onSign = null, onClose = null }) {
  const t = c.talks
  const close = () => { if (onClose) onClose(); else setCareer(closeTalks(c)); sfx('tap') }
  const lev = leverageOf(c)
  const moneyPushes = t.asked.filter(k => k === 'money').length
  const soccer = c.sport === 'soccer'
  // (football's words for the same asks: the clause that lets him leave, a place in the team in writing)
  const SOCCER_ASK = { money: ['HIGHER WAGES', '+8% a week'], years: ['ANOTHER YEAR', '+1 year, same wages'], notrade: ['RELEASE CLAUSE', 'A set fee lets him leave'], starter: ['FIRST-TEAM PROMISE', 'Regular starts in writing'] }
  return (
    <div className="ag-card cr-talks ag-pop">
      <div className="ag-card-head"><span className="ag-eyebrow">AT THE TABLE, {t.fit.name.toUpperCase()}</span><span className="cr-fit-status">{t.fit.status}</span></div>
      <div className="cr-talks-terms">
        {soccer
          ? <><span className="cr-offer-money"><b>{wageText(t.perYear, t.team).replace(' a week', '')}</b><small>A WEEK</small></span><span className="cr-offer-money"><b>{t.years}</b><small>{t.years === 1 ? 'YEAR' : 'YEARS'}</small></span><span className="cr-offer-money"><b>{dealTotal(t)}</b><small>TOTAL</small></span></>
          : <><span className="cr-offer-money"><b>{cash(c, t.perYear)}</b><small>A YEAR</small></span><span className="cr-offer-money"><b>{t.years}</b><small>{t.years === 1 ? 'YEAR' : 'YEARS'}</small></span><span className="cr-offer-money"><b>{dealTotalText(c, t.perYear, t.years)}</b><small>TOTAL</small></span></>}
      </div>
      {soccer && t.kind === 'bid' && t.fee != null && <p className="cr-note cr-talks-fee">{t.clause === 'release' ? `${t.fit.name} have met his release clause, ${feeText(t.fee, c.team)}. ${c.fit?.name ?? 'His club'} cannot turn it down: the move is his call.` : t.clause === 'relegation' ? `${t.fit.name} have triggered his relegation clause: ${feeText(t.fee, c.team)}. The move is his call.` : `A ${feeText(t.fee, c.team)} fee is agreed with ${c.fit?.name ?? 'his club'}. The terms are his to settle.`}</p>}
      <div className="cr-badges">{(t.noTrade || (soccer && talksClause(c, t) != null)) && <span className="cr-badge is-gold"><IconShield size={12} /> {soccer ? `RELEASE CLAUSE${talksClause(c, t) != null ? `, ${clauseText(talksClause(c, t), t.team)}` : ''}` : 'NO-TRADE'}</span>}{t.starter && <span className="cr-badge is-gold"><IconStar size={12} /> {soccer ? 'FIRST-TEAM PROMISE' : 'STARTER'}</span>}</div>
      <div className="cr-patience"><span className="ag-eyebrow">THEIR PATIENCE, LEVERAGE {['NONE', 'LOW', 'SOME', 'REAL', 'ALL OF IT'][lev]}</span><span className="cr-patience-dots">{Array.from({ length: t.max }, (_, i) => <i key={i} className={i < t.patience ? 'is-on' : ''} />)}</span></div>
      {t.lines.length > 0 && <p className="cr-talks-line">{t.lines[t.lines.length - 1]}</p>}
      {t.walked ? (
        <>
          <p className="cr-note">They pulled the offer. {c.offers?.length ? (soccer ? 'The other clubs are still waiting.' : 'The other teams are still waiting.') : soccer && !c.offers ? `He stays at ${c.fit?.name ?? 'his club'}.` : 'What\'s left is whatever the market has late.'}</p>
          <button className="ag-btn ag-btn--ghost" onClick={close}>{c.offers?.length ? 'BACK TO THE OFFERS' : 'BACK'}</button>
        </>
      ) : (
        <>
          <div className="cr-asks">
            {Object.entries(ASKS).map(([k, a]) => {
              const capped = k === 'money' && !canPushMoney(c)
              const used = k === 'money' ? moneyPushes >= 3 || capped : t.asked.includes(k)
              const o = askOdds(c, k)
              return <button key={k} className="cr-ask" disabled={used} onClick={() => { const n = ask(c, k); setCareer(n); sfx(n.talks?.walked ? 'deny' : 'tap') }}><b>{soccer ? SOCCER_ASK[k][0] : a.label}</b><small>{capped ? 'At the top of his market' : soccer ? (k === 'notrade' && talksClause(c, t, true) != null ? `${clauseText(talksClause(c, t, true), t.team)} lets him leave` : SOCCER_ASK[k][1]) : a.sub}</small><small className="cr-ask-cost">costs {o.lo}, {Math.round(o.p * 100)}% it's {o.hi}</small></button>
            })}
          </div>
          <div className="cr-actions">
            <button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { if (onSign) onSign(); else setCareer(acceptTalks(c)); sfx('purchase'); haptic('success') }}>SIGN, {soccer ? wageText(t.perYear, t.team).replace(' a week', ' A WEEK') : cash(c, t.perYear)} × {t.years} {t.years === 1 ? 'YR' : 'YRS'}</button>
            <button className="ag-btn ag-btn--ghost" onClick={close}>WALK AWAY</button>
          </div>
        </>
      )}
    </div>
  )
}
const r1 = v => Math.round(v * 10) / 10
// soccer: a deal's total, from the weekly wage as it's shown (the same currency, the same rounding), so the week
// times the years is the total on the screen: £400k a week for five years is £104M
const dealTotal = t => {
  const wk = wageText(t.perYear, t.team), m = /([\d.]+)(k|M)/.exec(wk)
  const v = (m ? +m[1] * (m[2] === 'M' ? 1000 : 1) : 0) * 52 * t.years / 1000
  return `${soccerCur(t.team)}${v >= 10 ? Math.round(v) : r1(v)}M`
}

// ═════════════════════════════════════════════════════════════════════════════
// SOCCER's own screens: the season recap, the transfer window, the season-by-season table
// ═════════════════════════════════════════════════════════════════════════════
// (the Premier League and the Bundesliga take 'the'; La Liga, Serie A and Ligue 1 don't)
export const inLeague = n => (/^(Premier League|Bundesliga|Championship|Segunda División|2\. Bundesliga)$/.test(n ?? '') ? `the ${n}` : n ?? 'the league')
export const ordinalOf = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
// a season the way football writes it: 2026-27
export const seasonOf = y => `${y}-${String((y + 1) % 100).padStart(2, '0')}`
// a club's crest (a side outside the data has none: its initials)
export function ClubLogo({ S, short, extra, className = '' }) {
  // (a crest that isn't on file falls back to the initials, never a broken image. A club outside the data, extra,
  // has its ESPN crest on file too since 2026-11-25: Basel, Benfica, the lower divisions' cup sides)
  const [bad, setBad] = useState(null)
  if (bad === short) return <span className={`cr-club-init ${className}`}>{String(short ?? '?').slice(0, 3)}</span>
  return <img src={S.logo(short)} alt="" className={className} onError={() => setBad(short)} />
}
// a tie's score: one match, or both legs and the aggregate, and penalties when it went that far
export const tieText = x => {
  const legs = x.legs ?? [[x.mySc, x.oppSc]]
  const agg = legs.length > 1 ? ` (${legs.map(l => `${l[0]}–${l[1]}`).join(', ')})` : ''
  return `${x.mySc}–${x.oppSc}${agg}${x.pens ? (x.pens === 'won' ? ', won on penalties' : ', lost on penalties') : ''}`
}
// soccer's own screens (components/app/CareerSoccer.jsx): loaded only for a soccer career
const soccerScreen = name => lazy(() => import('./CareerSoccer').then(m => ({ default: m[name] })))
const SoccerRecap = soccerScreen('SoccerRecap'), SoccerWindow = soccerScreen('SoccerWindow'), SoccerSeasonTable = soccerScreen('SoccerSeasonTable'), AwardBanners = soccerScreen('AwardBanners'), SoccerNights = soccerScreen('SoccerNights'), SoccerTable = soccerScreen('SoccerTable'), SoccerBreak = soccerScreen('SoccerBreak'), SoccerBreakDone = soccerScreen('SoccerBreakDone'), SoccerJanuary = soccerScreen('SoccerJanuary')
// baseball's own screens (components/app/CareerBaseball.jsx): loaded only for a baseball career
const bbScreen = name => lazy(() => import('./CareerBaseball').then(m => ({ default: m[name] })))
const BaseballRecap = bbScreen('BaseballRecap'), BaseballContract = bbScreen('BaseballContract'), BaseballSeasonTable = bbScreen('BaseballSeasonTable'), BaseballTotals = bbScreen('BaseballTotals'), BaseballBanners = bbScreen('BaseballBanners'), BaseballPostseason = bbScreen('BaseballPostseason'), BaseballLineup = bbScreen('BaseballLineup'), BaseballChunk = bbScreen('BaseballChunk')
// a stat as its sport prints it (baseball's .312 and 2.45: S.fmtStat), else a count or a one-decimal rate
const fmtK = (S, k, v) => (S?.fmtStat ? S.fmtStat(k, v) : fmt(v))
const ICONS = { ring: IconRing, trophy: IconTrophy, crown: IconCrown, medal: IconMedal, star: IconStar, flame: IconFlame }

// the All-Star Game in the feed (lib/allStarGame.js): the line, and its box score a tap away
function AsgNote({ c, e, box, head }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="cr-feed-moment is-note">
      <span className="ag-eyebrow">{head}</span><b>{e.note}</b>
      <button type="button" className="cr-asg-box" onClick={() => { setOpen(true); sfx('tap') }}>Box score</button>
      {open && <AsgBox box={box} year={c.season != null ? c.season + 1 : null} onClose={() => setOpen(false)} look={eraLook(c)} />}
    </div>
  )
}
