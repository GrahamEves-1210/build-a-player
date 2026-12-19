import { useEffect, useRef, useState } from 'react'
import { useProgress, dailyState, retryDaily, dailyScore, fetchWeeklyCup, weekOf, weekEnds, CUP_COINS, CUP_ITEM, claimMission, claimStreak, missionDef, STREAK_REWARDS, buyFreeze, FREEZE_PRICE, FREEZE_MAX, streakLost, restoreStreak, dayKey, dayIndex, walletOpen } from '../../../lib/progress'
import { sfx, haptic, claimFx } from '../../../lib/juice'
import { itemById } from '../../../lib/cosmetics'
import { getUsername } from '../../../lib/discord'
import { goSport } from '../../../lib/sportSwitch'
import { XpIco } from '../GainIcons'
import WatchVideo from '../WatchVideo'
import { NameTag, ItemPreview } from '../NameTag'
import { IconFlame, IconCheck, IconLock } from '../icons'
import { useCountdown, useDailyBoard, WHY } from '../AppDaily'
import { SkewButton, ChamferCard, Chev } from './kit'
import { Face, openRanksAt } from './RanksScreen'
import { APP_CLEAN } from '../../../lib/appClean'
import './daily.css'
import { SceneArt, PosterCard } from './AppArt'

// The app's Daily (UI2, owner 12-17): a game's daily hub on one scroll. The streak and its week up top, then the day's
// Daily Challenge (PLAY, the screen's one primary key) and Salary Cap, the three missions, the streak's rewards and the
// freeze, the Weekly Cup's prizes and its top five, and today's top builds; each board opens in full on Ranks.
// App only (AppDaily routes the app here; the website keeps its own).

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const ARENA = { bucket: '/bucketbackground.webp', nfl: '/footballbackground-soft.webp' }

// ── the streak: the count, the week's seven days, the next reward ───────────────────────────────────────────────
function StreakBand({ p, reset, onRewards }) {
  const st = p.streak
  const today = dayKey()
  const last = st.last ? dayIndex(st.last) : null
  const first = last != null ? last - Math.max(0, (st.count || 0) - 1) : null
  const days = Array.from({ length: 7 }, (_, k) => dayKey(k - 6))
  const ready = STREAK_REWARDS.filter(r => st.count >= r.days && !st.claimed?.[r.days]).length
  const next = STREAK_REWARDS.find(r => st.count < r.days)
  return (
    <section className="u2d-streak" aria-label="Login streak">
      <div className="u2d-streak-top">
        <span className={`u2d-flame${st.count > 0 ? ' is-lit' : ''}`}><IconFlame size={34} /></span>
        <span className="u2d-streak-n"><b>{st.count}</b><small>DAY STREAK</small></span>
        <span className="u2d-streak-side">
          <small>RESETS IN</small><b>{String(reset).toUpperCase()}</b>
        </span>
      </div>
      <div className="u2d-week" aria-label="The last seven days">
        {days.map(k => {
          const i = dayIndex(k), on = last != null && i >= first && i <= last
          const wd = new Date(`${k}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase()
          return (
            <span key={k} className={`u2d-day${on ? ' is-on' : ''}${k === today ? ' is-today' : ''}`}>
              <i className="u2d-day-plate">{on ? <IconFlame size={17} /> : null}</i>
              <small>{k === today ? 'TODAY' : wd}</small>
            </span>
          )
        })}
      </div>
      <button type="button" className={`u2d-streak-next${ready ? ' is-ready' : ''}`} onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); onRewards() }}>
        <span>{ready ? `${ready === 1 ? 'STREAK REWARD' : `${ready} STREAK REWARDS`} TO CLAIM`
          : next ? `DAY ${next.days} REWARD IN ${next.days - st.count} DAY${next.days - st.count === 1 ? '' : 'S'}`
          : 'EVERY REWARD CLAIMED'}</span>
        <Chev dir="right" />
      </button>
    </section>
  )
}

// ── the Daily Challenge: the day's position and pool, PLAY (or the score and the rank) ─────────────────────────────
function Challenge({ p, sport, dc, board }) {
  const mine = board?.rows?.findIndex(r => r.user_id === p.user?.id) ?? -1
  const daySport = dc.sport === 'bucket' ? 'bucket' : 'nfl'
  const play = () => { if (daySport === sport) nav('daily-challenge'); else goSport(daySport, { query: 'daily=1' }) }
  return (
    <section className={`u2d-chal${APP_CLEAN ? ' u3d-chal' : ''}`} aria-label="Daily Challenge">
      {APP_CLEAN
        ? <SceneArt name="daily" bg={ARENA[daySport]} pos="50% 52%" className="u3d-chal-scene" />
        : <span className="u2d-chal-art" style={{ backgroundImage: `url(${ARENA[daySport]})` }} aria-hidden="true" />}
      <span className="u2d-chal-rim" aria-hidden="true" />
      <div className="u2d-chal-body">
        <h2 className="u2d-chal-title">DAILY CHALLENGE</h2>
        <i className="u2-card-rule" aria-hidden="true" />
        <span className="u2d-chal-pos"><b>{APP_CLEAN ? <>{dc.pos.toUpperCase()}<i>{dc.mode === 'all-time' ? 'All-time' : 'Current'}</i></> : <>{dc.pos.toUpperCase()}, {dc.mode === 'all-time' ? 'ALL-TIME' : 'CURRENT'}</>}</b><small>{daySport === 'bucket' ? 'BASKETBALL' : 'FOOTBALL'}</small></span>
        {!APP_CLEAN && <span className="u2d-chal-rule">ONE RUN, THE SAME SPINS FOR EVERYONE</span>}
        {dc.done ? (
          <div className="u2d-chal-done">
            {dc.forfeit ? <span className="u2d-chal-score"><b>LEFT</b><small>NO SCORE TODAY</small></span>
              : <span className="u2d-chal-score"><b>{dailyScore({ ovr: dc.ovr, ovr_exact: dc.ovrExact })}</b><small>OVR</small></span>}
            {mine >= 0 && <span className="u2d-chal-rank"><small>TODAY</small><b>#{mine + 1}</b></span>}
            <SkewButton variant="secondary" size="sm" onClick={() => { sfx('tap'); openRanksAt('today', 'daily') }}>BOARD</SkewButton>
          </div>
        ) : (
          <SkewButton breathe className="u2d-chal-go" onClick={() => { sfx('tap'); play() }}>{dc.spins > 0 ? 'RESUME' : 'PLAY'}</SkewButton>
        )}
        {dc.done && !dc.forfeit && !p.signedIn && (
          <button type="button" className="u2d-chal-note" onClick={signIn}>SIGN IN TO POST THE SCORE</button>
        )}
        {dc.done && !dc.forfeit && p.signedIn && !dc.posted && WHY[dc.why] && (
          <span className="u2d-chal-why" role="status">
            {WHY[dc.why]}
            {dc.why === 'error' && dc.retry && <button type="button" onClick={() => { sfx('tap'); retryDaily() }}>TRY AGAIN</button>}
          </span>
        )}
      </div>
    </section>
  )
}

// ── a section's head: the name leaning, a true state at the right ─────────────────────────────────────────────────
const Head = ({ title, end = null, id }) => (
  <header className="u2d-head" id={id}><h2>{title}</h2>{end != null && <span>{end}</span>}</header>
)

// ── missions: three a day, a bar each, claim when done ───────────────────────────────────────────────────────────
function Missions({ p }) {
  const list = p.day?.missions ?? []
  const claim = (id, el) => { if (!p.signedIn) { signIn(); return } const xp = claimMission(id); if (xp) { sfx('coins'); haptic('success'); claimFx(el, `+${xp} XP`) } }
  return (
    <section className="u2d-sec">
      <Head title="MISSIONS" end={`${list.filter(m => m.claimed).length}/${list.length} DONE`} />
      <div className="u2d-missions">
        {list.map(m => {
          const def = missionDef(m.id)
          if (!def) return null
          const done = m.n >= def.goal
          return (
            <div key={m.id} className={`u2d-mis${done ? ' is-done' : ''}${m.claimed ? ' is-claimed' : ''}`}>
              <span className="u2d-mis-txt">
                <b>{def.text}</b>
                <span className="u2d-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (m.n / def.goal) * 100)}%` }} /></span>
              </span>
              {m.claimed ? <span className="u2d-mis-state is-check"><IconCheck size={20} /></span>
                : done ? <button type="button" className="u2d-claim" onClick={e => claim(m.id, e.currentTarget)}>{p.signedIn ? <span className="u2d-claim-in">CLAIM <XpIco /> {def.xp}</span> : <span className="u2d-claim-in">SIGN IN</span>}</button>
                : <span className="u2d-mis-state"><b>{m.n}/{def.goal}</b>{p.signedIn && <small><XpIco /> {def.xp}</small>}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ── the streak's rewards: a road through the milestones, the freeze under it ───────────────────────────────────────
function Rewards({ p, refEl }) {
  const st = p.streak
  const name = getUsername(p.user) || 'Guest'
  const claim = (days, el) => { if (!p.signedIn) { signIn(); return } const xp = claimStreak(days); if (xp) { sfx('coins'); haptic('success'); claimFx(el, `+${xp} XP`) } }
  // the road's fill: whole steps to each milestone reached, part of the way to the next
  // (the milestones sit evenly along it, the first at its start)
  const marks = STREAK_REWARDS.map(r => r.days), gaps = marks.length - 1
  let fill = 0
  for (let i = 1; i < marks.length; i++) {
    if (st.count >= marks[i]) fill = i / gaps
    else { if (st.count > marks[i - 1]) fill = (i - 1 + (st.count - marks[i - 1]) / (marks[i] - marks[i - 1])) / gaps; break }
  }
  const lost = p.signedIn && streakLost()
  return (
    <section className="u2d-sec" ref={refEl}>
      <Head title="STREAK REWARDS" end={`BEST ${st.best}`} />
      {lost && <WatchVideo className="u2d-restore" label={`SAVE THE ${lost.count}-DAY STREAK`} sub="Watch a short video to bring it back. Once a week." onReward={() => restoreStreak()} />}
      <div className="u2d-road">
        <span className="u2d-road-line" aria-hidden="true"><span style={{ width: `${fill * 100}%` }} /></span>
        {STREAK_REWARDS.map(r => {
          const reached = st.count >= r.days
          const claimed = !!st.claimed?.[r.days]
          const item = itemById(r.item)
          const ready = reached && !claimed
          return (
            <div key={r.days} className={`u2d-ms${reached ? ' is-reached' : ''}${claimed ? ' is-claimed' : ''}${ready ? ' is-ready' : ''}`}>
              <span className="u2d-ms-prize">{item ? <ItemPreview item={item} name={name} /> : <span className="u2d-ms-xp"><XpIco sm={false} /></span>}</span>
              <span className="u2d-ms-node" aria-hidden="true">{claimed ? <IconCheck size={14} /> : !reached ? <IconLock size={12} /> : null}</span>
              <b className="u2d-ms-day">DAY {r.days}</b>
              <small className="u2d-ms-name">{item?.name ?? 'XP Bonus'}</small>
              {ready
                ? <button type="button" className="u2d-claim u2d-claim--sm" onClick={e => claim(r.days, e.currentTarget)}><span className="u2d-claim-in">{p.signedIn ? 'CLAIM' : 'SIGN IN'}</span></button>
                : <small className="u2d-ms-xpn"><XpIco /> {r.xp}</small>}
            </div>
          )
        })}
      </div>
      <Freeze p={p} />
    </section>
  )
}

function Freeze({ p }) {
  const [err, setErr] = useState('')
  const [got, setGot] = useState(0)
  const n = p.streak.freezes ?? 0, full = n >= FREEZE_MAX
  const go = () => { if (!walletOpen()) { signIn(); return } const r = buyFreeze(); if (r.ok) { setErr(''); sfx('purchase'); haptic('success'); setGot(Date.now()) } else { setErr(r.reason); sfx('deny') } }
  return (
    <div className="u2d-freeze">
      <span key={got} className={`u2d-freeze-ico${n ? ' is-armed' : ''}`}><img src="/fx/freeze-shield.webp" alt="" draggable={false} /></span>
      <span className="u2d-freeze-txt">
        <b>STREAK FREEZE <i>{n}/{FREEZE_MAX}</i></b>
        <small>{err || (n ? `COVERS ${n === 1 ? 'A MISSED DAY' : 'TWO MISSED DAYS'}` : 'COVERS A MISSED DAY')}</small>
      </span>
      <SkewButton variant="secondary" size="sm" className="u2d-freeze-buy" disabled={full} onClick={go}>{full ? 'FULL' : <span className="u2d-price"><span className="coin-ico coin-ico--sm" />{FREEZE_PRICE}</span>}</SkewButton>
    </div>
  )
}

// ── a board's top five, the player's own line under them when he's further down ────────────────────────────────────
function Top5({ p, board, total = false, empty }) {
  const me = p.user?.id
  const mine = board?.rows ? board.rows.findIndex(r => r.user_id === me) : -1
  const val = r => (total ? r.total : dailyScore(r))
  const row = (r, i) => (
    <div key={r.user_id} className={`u2r-row u2d-row${r.user_id === me ? ' is-me' : ''}`}>
      <span className="u2r-rank">{i + 1}</span>
      <Face name={r.username} uid={r.user_id} size={40} />
      <span className="u2r-who"><span className="u2r-name"><NameTag name={r.username || 'Guest'} uid={r.user_id} /></span>{total && <small className="u2r-line">{r.days}/7 DAYS</small>}</span>
      <span className="u2r-val"><b>{val(r)}</b></span>
    </div>
  )
  if (board == null) return <div className="u2d-load" role="status" aria-label="Loading the board"><i className="u2r-sk" /><i className="u2r-sk" /><i className="u2r-sk" /></div>
  if (board.error) return <p className="u2d-empty">{total ? 'THE CUP BOARD OPENS SOON' : "COULDN'T LOAD THE BOARD"}</p>
  if (!board.rows.length) return <p className="u2d-empty">{empty}</p>
  return <div className="u2d-top5">{board.rows.slice(0, 5).map(row)}{mine >= 5 && row(board.rows[mine], mine)}</div>
}

function WeeklyCup({ p, posted }) {
  const week = weekOf()
  const [board, setBoard] = useState(null)
  useEffect(() => { let live = true; fetchWeeklyCup(week).then(b => { if (live) setBoard(b) }); return () => { live = false } }, [week, posted])
  const won = p.cupWon && p.cupWon.week === weekOf(new Date(Date.parse(`${week}T12:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10)) ? p.cupWon : null
  const cup = itemById(CUP_ITEM)
  const ends = new Date(`${weekEnds()}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase()
  return (
    <section className="u2d-sec">
      <Head title="WEEKLY CUP" end={`ENDS ${ends}`} />
      <div className="u2d-cup">
        <span className="u2d-cup-trophy" aria-hidden="true">{cup && <ItemPreview item={cup} name={getUsername(p.user) || 'Guest'} />}</span>
        <div className="u2d-prizes">
          {[['1ST', CUP_COINS[0], 'gold'], ['2ND', CUP_COINS[1], 'silver'], ['3RD', CUP_COINS[2], 'bronze'], ['4TH-10TH', CUP_COINS[3], '']].map(([place, n, m]) => (
            <span key={place} className={`u2d-prize${m ? ` is-${m}` : ''}`}><small>{place}</small><b><span className="coin-ico coin-ico--sm" />{n.toLocaleString()}</b></span>
          ))}
        </div>
      </div>
      <p className="u2d-cup-how">{APP_CLEAN ? 'Daily Challenge scores add up, Monday to Sunday' : 'DAILY CHALLENGE SCORES ADD UP, MONDAY TO SUNDAY'}</p>
      {won && <p className="u2d-cup-won">{APP_CLEAN ? `Last week: #${won.place}. The Cup Contender avatar is in the Locker` : `LAST WEEK: #${won.place}. THE CUP CONTENDER AVATAR IS IN THE LOCKER`}</p>}
      <Top5 p={p} board={board} total empty="NOBODY ON THE CUP YET" />
      <button type="button" className="u2d-more" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); openRanksAt('today', 'cup') }}><span>FULL STANDINGS</span><Chev dir="right" /></button>
    </section>
  )
}

export default function DailyScreen({ sport, onClose }) {
  const p = useProgress()
  const reset = useCountdown()
  const dc = dailyState()
  const board = useDailyBoard(dc)
  const isBucket = sport === 'bucket'
  const scrollRef = useRef(null)
  const rewardsRef = useRef(null)
  const toRewards = () => { const s = scrollRef.current, el = rewardsRef.current; if (s && el) s.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }) }
  return (
    <div className={`ag-screen hub-fit u2d ag-screen--${sport}`}>
      <div className="hub-scroll u2d-scroll" ref={scrollRef}>
        {/* the clean look (owner 12-19, "Under the Lights"): the day's two games first, as posters on their scenes; the
            streak under them */}
        {APP_CLEAN ? <>
          <h1 className="u3-screen-title">DAILY</h1>
          <Challenge p={p} sport={sport} dc={dc} board={board} />
          <div className="u3d-sal">
            <PosterCard title="SALARY CAP" line="DAILY GRID"
              scene={<SceneArt name="salary" bg={isBucket ? '/modes/bucket-salary.webp' : '/modes/nfl-salary.webp'} own className="u3-scene--salary" />}
              onClick={() => { sfx('tap'); onClose?.(); nav('salarycap') }} />
          </div>
          <StreakBand p={p} reset={reset} onRewards={toRewards} />
        </> : <>
          <StreakBand p={p} reset={reset} onRewards={toRewards} />
          <Challenge p={p} sport={sport} dc={dc} board={board} />
          <ChamferCard className="u2d-sal" title="SALARY CAP" line="DAILY GRID"
            art={<img src={isBucket ? '/modes/bucket-salary.webp' : '/modes/nfl-salary.webp'} alt="" loading="lazy" decoding="async" draggable={false} />}
            onClick={() => { sfx('tap'); onClose?.(); nav('salarycap') }} />
        </>}
        <Missions p={p} />
        <Rewards p={p} refEl={rewardsRef} />
        <WeeklyCup p={p} posted={dc.posted} />
        <section className="u2d-sec">
          <Head title="TODAY'S TOP BUILDS" end="OVR" />
          <Top5 p={p} board={board} empty="NO SCORES YET" />
          <button type="button" className="u2d-more" onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); openRanksAt('today', 'daily') }}><span>FULL BOARD</span><Chev dir="right" /></button>
        </section>
      </div>
    </div>
  )
}
