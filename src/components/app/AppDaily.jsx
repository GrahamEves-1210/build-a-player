import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../lib/motion'
import './ovh-hub.css'
import { SkRows } from './Skeleton'
import { XpIco } from './GainIcons'
import { useProgress, dailyState, retryDaily, fetchDailyBoard, dailyScore, fetchWeeklyCup, weekOf, weekEnds, CUP_COINS, CUP_ITEM, msToReset, claimMission, claimStreak, missionDef, STREAK_REWARDS, buyFreeze, FREEZE_PRICE, FREEZE_MAX, streakLost, restoreStreak, dayKey, dayIndex, walletOpen } from '../../lib/progress'
import { sfx, haptic, claimFx } from '../../lib/juice'
import { IS_APP } from '../../lib/platform'
import WatchVideo from './WatchVideo'
import { NameTag, AvatarBadge, ItemPreview } from './NameTag'
import { itemById, RARITY } from '../../lib/cosmetics'
import { getUsername } from '../../lib/discord'
import { IconFlame, IconTarget, IconCheck, IconLock, IconClose, IconCoin, IconArrow } from './icons'
import EmptyState from './EmptyState'
import { goSport } from '../../lib/sportSwitch'
import './daily-v2.css'
import { ScreenFooter } from '../SiteFooter'

// Daily hub (dock → Daily): the login streak and its rewards up top, then today (the Daily Challenge beside
// Salary Cap, and the three missions), with the standings (today's board and the Weekly Cup) in one panel with a
// switch: beside the day on a computer, under it on a phone. daily-v2.css.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

function useCountdown() {
  const [ms, setMs] = useState(msToReset)
  useEffect(() => { const t = setInterval(() => setMs(msToReset()), 30000); return () => clearInterval(t) }, [])
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
  return `${h}h ${String(m).padStart(2, '0')}m`
}

// Streak freezes: hold up to two; each one covers a missed day
function Freeze({ p }) {
  const [err, setErr] = useState('')
  const [got, setGot] = useState(0)   // a freeze just bought: the shield frosts over
  const n = p.streak.freezes ?? 0, full = n >= FREEZE_MAX
  // (a guest: the sign-in sheet, as every other price in the app does; it used to swap the line under the name for "Sign in to buy one", which moved the page)
  const go = () => { if (!walletOpen()) { window.dispatchEvent(new CustomEvent('bap:auth')); return } const r = buyFreeze(); if (r.ok) { setErr(''); sfx('purchase'); haptic('success'); setGot(Date.now()) } else { setErr(r.reason); sfx('deny') } }
  return (
    <div className="ag-freeze">
      <span key={got} className={`ag-freeze-icon${n ? ' is-armed' : ''}${got ? ' is-got' : ''}`}><img src="/fx/freeze-shield.webp" alt="" draggable={false} /><i className="ag-freeze-frost" /></span>
      <span className="ag-freeze-txt">
        <b>STREAK FREEZE <i>{n}/{FREEZE_MAX}</i></b>
        <small>{err || (n ? `Miss a day and ${n === 1 ? 'it saves' : 'they save'} the streak.` : 'Covers a missed day so the streak lives.')}</small>
      </span>
      <button className="ag-freeze-buy" disabled={full} onClick={go}>{full ? 'FULL' : <><IconCoin size={14} /> {FREEZE_PRICE}</>}</button>
    </div>
  )
}

// The last seven days, today at the end: each day the streak covers is lit (a real game's login calendar)
function WeekStrip({ st }) {
  const today = dayKey()
  const last = st.last ? dayIndex(st.last) : null
  const first = last != null ? last - Math.max(0, (st.count || 0) - 1) : null
  const days = Array.from({ length: 7 }, (_, k) => dayKey(k - 6))
  return (
    <section className="dv3-week" aria-label="The last seven days">
      <header className="dv2-head"><h2>THIS WEEK</h2><span className="dv2-head-end">{st.count > 0 ? `${st.count} IN A ROW` : 'LOG IN TO START'}</span></header>
      <div className="dv3-week-row">
        {days.map(k => {
          const i = dayIndex(k), on = last != null && i >= first && i <= last
          const wd = new Date(`${k}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).toUpperCase()
          return (
            <span key={k} className={`dv3-day${on ? ' is-on' : ''}${k === today ? ' is-today' : ''}`}>
              <small>{k === today ? 'TODAY' : wd}</small>
              <span className="dv3-day-dot">{on ? <IconFlame size={16} /> : <i />}</span>
            </span>
          )
        })}
      </div>
    </section>
  )
}

function Streak({ p }) {
  const st = p.streak
  const next = STREAK_REWARDS.find(r => st.count < r.days)
  const waiting = STREAK_REWARDS.filter(r => st.count >= r.days && !st.claimed?.[r.days]).length
  const claim = (days, el) => { if (!p.signedIn) { window.dispatchEvent(new CustomEvent('bap:auth')); return } const xp = claimStreak(days); if (xp) { sfx('coins'); haptic('success'); claimFx(el, `+${xp} XP`) } }   // streak rewards pay coins
  return (
    <section className="ag-card ag-streak">
      <div className="ag-streak-head">
        <span className="ag-streak-flame"><IconFlame size={34} /></span>
        <span>
          <span className="ag-streak-num">{st.count}</span>
          <span className="ag-streak-lbl">DAY STREAK</span>
        </span>
        <span className="ag-streak-best">BEST {st.best}</span>
      </div>
      <p className="ag-streak-next">
        {waiting ? <b>{waiting === 1 ? 'A reward is' : `${waiting} rewards are`} ready to claim</b>
          : next ? <>Day {next.days} reward in <b>{next.days - st.count} day{next.days - st.count === 1 ? '' : 's'}</b></>
          : <b>Every reward claimed. Keep it alive.</b>}

      </p>
      {IS_APP && p.signedIn && streakLost() && (
        <WatchVideo className="ag-streak-restore" label={`SAVE THE ${streakLost().count}-DAY STREAK`} sub="Watch a short video to bring it back. Once a week."
          onReward={() => restoreStreak()} />
      )}
      <div className="ag-streak-track">
        {STREAK_REWARDS.map(r => {
          const reached = st.count >= r.days
          const claimed = !!st.claimed?.[r.days]
          const item = itemById(r.item)
          return (
            <button key={r.days} className={`ag-milestone${reached ? ' is-reached' : ''}${claimed ? ' is-claimed' : ''}`} style={item ? { '--rar': RARITY[item.rarity].color } : undefined}
              disabled={p.signedIn && (!reached || claimed)} onClick={e => claim(r.days, e.currentTarget)}>   {/* a guest's card says SIGN IN: it opens the sign-in sheet */}
              <span className="ag-milestone-day">DAY {r.days}</span>
              <span className="ag-milestone-prize">{item ? <ItemPreview item={item} name={getUsername(p.user) || 'Guest'} /> : <span className="ag-milestone-xpbig"><XpIco /></span>}</span>
              <span className="ag-milestone-name">{item?.name ?? 'XP Bonus'}</span>
              <span className="ag-milestone-xp">{p.signedIn ? <span className="gain"><XpIco /> +{r.xp}</span> : 'SIGN IN'}</span>
              <span className="ag-milestone-state">{claimed ? <IconCheck size={16} /> : reached ? <span className="ag-milestone-claim">CLAIM</span> : <IconLock size={14} />}</span>
            </button>
          )
        })}
      </div>
      <Freeze p={p} />
    </section>
  )
}

// why a finished Daily isn't on the board (lib/progress.js dailyWhy)
const WHY = {
  scouted: "Not on the board: today's Daily was already played here.",
  spins: "Not on the board: this build doesn't match today's spins.",
  ratings: "Not on the board: a rating in this build doesn't match today's ratings.",
  day: "Not on the board: the run finished after today's Daily closed.",
  check: "Not on the board: this run couldn't be checked.",
  error: "Not on the board yet. Couldn't connect.",
}

// Today's Daily Challenge board: the hero shows the player's rank from it, the standings list it
function useDailyBoard(dc) {
  const [board, setBoard] = useState(null)
  useEffect(() => { fetchDailyBoard(dc.key).then(setBoard) }, [dc.key, dc.done, dc.posted])
  return board
}

function Challenge({ p, sport, dc, board }) {
  const mine = board?.rows.findIndex(r => r.user_id === p.user?.id) ?? -1
  // the day's sport: the side that plays it (the other side sends the player over)
  const daySport = dc.sport === 'bucket' ? 'bucket' : 'nfl'
  const play = () => { if (daySport === sport) nav('daily-challenge'); else goSport(daySport, { query: 'daily=1' }) }
  const label = `${dc.pos.toUpperCase()}, ${dc.mode === 'all-time' ? 'ALL-TIME' : 'CURRENT'}`
  return (
    <section className={`ag-challenge dv2-challenge ag-challenge--${daySport}`}>
      <div className="ag-challenge-hero">
        <span className="ag-eyebrow">DAILY CHALLENGE, {daySport === 'bucket' ? 'BASKETBALL' : 'FOOTBALL'}</span>   {/* (one challenge a day: football and basketball days take turns) */}
        <span className="ag-challenge-title">{label}</span>
        <span className="ag-challenge-sub">Same spins for everyone. One run, no resets.</span>
        {dc.done ? (
          <div className="ag-challenge-result">
            {dc.forfeit ? <span><b>LEFT</b> no score today</span> : <span><b>{dailyScore({ ovr: dc.ovr, ovr_exact: dc.ovrExact })}</b> OVR</span>}
            {mine >= 0 && <span className="ag-challenge-rank">#{mine + 1} TODAY</span>}
          </div>
        ) : (
          <button className="ag-btn ag-challenge-go" onClick={play}>{dc.spins > 0 ? 'RESUME CHALLENGE' : 'PLAY CHALLENGE'} <IconArrow size={18} /></button>
        )}
        {dc.done && !dc.forfeit && !p.signedIn && <span className="ag-challenge-note">Sign in to post the score to the board.</span>}
        {/* finished, signed in, and the board didn't take it: why, instead of the score just never showing up (lib/progress.js dailyWhy) */}
        {dc.done && !dc.forfeit && p.signedIn && !dc.posted && WHY[dc.why] && (
          <span className="ag-challenge-why" role="status">
            {WHY[dc.why]}
            {dc.why === 'error' && dc.retry && <button className="ag-challenge-retry" onClick={() => { sfx('tap'); retryDaily() }}>TRY AGAIN</button>}
          </span>
        )}
      </div>
    </section>
  )
}

function BoardRows({ p, board, total = false }) {
  const mine = board?.rows.findIndex(r => r.user_id === p.user?.id) ?? -1
  // (a Daily score to one decimal, 97.4: the board's tie-breaker; the Weekly Cup's total stays whole)
  const val = r => (total ? r.total : dailyScore(r))
  // (the app says what the 2/7 counts: days played this week)
  const days = r => (total ? <small className="ag-cup-days">{r.days}/7{IS_APP ? ' DAYS' : ''}</small> : null)
  return (
    <>
      {board?.rows.slice(0, 10).map((r, i) => (
        <div key={r.user_id} className={`ag-board-row${r.user_id === p.user?.id ? ' is-me' : ''}`}>
          <span className={`ag-board-rank ag-board-rank--${i + 1}`}>{i + 1}</span>
          <span className="ag-board-name"><AvatarBadge name={r.username} uid={r.user_id} size={24} /><NameTag name={r.username || 'Guest'} uid={r.user_id} />{days(r)}</span>
          <span className="ag-board-ovr">{val(r)}</span>
        </div>
      ))}
      {mine >= 10 && (
        <div className="ag-board-row is-me">
          <span className="ag-board-rank">{mine + 1}</span>
          <span className="ag-board-name"><AvatarBadge name={board.rows[mine].username} self size={24} /><NameTag name={board.rows[mine].username} self />{days(board.rows[mine])}</span>
          <span className="ag-board-ovr">{val(board.rows[mine])}</span>
        </div>
      )}
    </>
  )
}

function DailyBoard({ p, board }) {
  return (
    <div className="ag-board">
      <div className="ag-board-head"><span>TODAY'S DAILY CHALLENGE, TOP BUILDS</span><span>OVR</span></div>
      {board == null && <SkRows n={8} label="Loading the board" />}
      {board?.error && <div className="ag-board-empty">Couldn't load the board.</div>}
      {board && !board.error && board.rows.length === 0 && <EmptyState kind="podium" title="No scores yet" />}
      <BoardRows p={p} board={board} />
    </div>
  )
}

// The Weekly Cup: this week's Daily scores added up; the top 10 win coins and an avatar
const fmtDay = k => new Date(`${k}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
function WeeklyCup({ p }) {
  const week = weekOf()
  const [board, setBoard] = useState(null)
  const dc = dailyState()
  useEffect(() => { let live = true; fetchWeeklyCup(week).then(b => { if (live) setBoard(b) }); return () => { live = false } }, [week, dc.posted])
  const won = p.cupWon && p.cupWon.week === weekOf(new Date(Date.parse(`${week}T12:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10)) ? p.cupWon : null
  const cup = itemById(CUP_ITEM)
  return (
    <div className="ag-cup dv2-cup">
      <div className="ag-cup-head">
        <span className="ag-cup-trophy" aria-hidden="true">{cup && <ItemPreview item={cup} name={getUsername(p.user) || 'Guest'} />}</span>
        <span className="ag-cup-titles">
          <span className="ag-eyebrow">ENDS {fmtDay(weekEnds()).toUpperCase()}</span>
          <b>Weekly Cup</b>
          <small>Daily OVRs add up, Monday to Sunday.</small>
        </span>
      </div>
      <div className="ag-cup-prizes">
        {[['1ST', CUP_COINS[0]], ['2ND', CUP_COINS[1]], ['3RD', CUP_COINS[2]], ['4TH–10TH', CUP_COINS[3]]].map(([place, n]) => (
          <span key={place}><small>{place}</small><b><span className="coin-ico coin-ico--sm" />{n.toLocaleString()}</b></span>
        ))}
      </div>
      {won && <p className="ag-cup-won">Last week: #{won.place}. The Cup Contender avatar is in the Locker.</p>}
      <div className="ag-board">
        <div className="ag-board-head"><span>THIS WEEK</span><span>TOTAL</span></div>
        {board == null && <SkRows n={8} label="Loading the board" />}
        {board?.error && <div className="ag-board-empty">The Cup board opens soon.</div>}
        {board && !board.error && board.rows.length === 0 && <EmptyState kind="podium" title="Nobody on the Cup yet">Today's Daily starts the week's count.</EmptyState>}
        <BoardRows p={p} board={board} total />
      </div>
    </div>
  )
}

// The standings: today's Daily and the Weekly Cup in one panel, with a switch
function Standings({ p, board }) {
  const [which, setWhich] = useState('today')
  return (
    <section className="dv2-boards" aria-label="Standings">
      {!IS_APP && <header className="dv2-head"><h2>LEADERBOARDS</h2></header>}
      <div className="dv2-panel">
        <div className="dv2-seg" role="tablist" aria-label="Board">
          {[['today', 'DAILY CHALLENGE'], ['cup', 'WEEKLY CUP']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={which === id} className={which === id ? 'is-on' : ''} onClick={() => { if (which !== id) { setWhich(id); sfx('tap') } }}>{label}</button>
          ))}
        </div>
        {which === 'today' ? <DailyBoard p={p} board={board} /> : <WeeklyCup p={p} />}
      </div>
    </section>
  )
}

function Missions({ p }) {
  const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
  const claim = (id, el) => { if (!p.signedIn) { signIn(); return } const xp = claimMission(id); if (xp) { sfx('coins'); haptic('success'); claimFx(el, `+${xp} XP`) } }   // missions pay coins
  const list = p.day?.missions ?? []
  return (
    <section className="dv2-missions">
      <header className="dv2-head"><h2>MISSIONS</h2><span className="dv2-head-end">{list.filter(m => m.claimed).length}/{list.length} DONE</span></header>
      <div className="dv2-panel ag-missions">
        {list.map(m => {
          const def = missionDef(m.id)
          if (!def) return null
          const done = m.n >= def.goal
          return (
            <div key={m.id} className={`ag-mission${done ? ' is-done' : ''}${m.claimed ? ' is-claimed' : ''}`}>
              <span className="ag-mission-icon">{m.claimed ? <IconCheck size={18} /> : <IconTarget size={18} />}</span>
              <span className="ag-mission-body">
                <span className="ag-mission-text">{def.text}</span>
                <span className="ag-mission-bar"><span style={{ width: `${(m.n / def.goal) * 100}%` }} /></span>
              </span>
              {done && !m.claimed
                ? <button className="ag-btn ag-mission-claim" onClick={e => claim(m.id, e.currentTarget)}>{p.signedIn ? <span className="gain"><XpIco /> +{def.xp}</span> : 'SIGN IN'}</button>
                : <span className="ag-mission-xp">{m.claimed ? 'DONE' : <>{m.n}/{def.goal}{p.signedIn ? <>, <span className="gain"><XpIco /> {def.xp}</span></> : ''}</>}</span>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// The day in one screen (app overhaul 12-02): three tabs under a fixed bar. TODAY is what to play (the Challenge,
// Salary Cap) and the missions; STREAK is the login streak and its rewards; BOARDS the day's board and the Cup.
// A tab with something to claim carries a red count; Daily opens on the streak when a reward is waiting there.
const TABS = [['today', 'TODAY'], ['streak', 'STREAK'], ['boards', 'BOARDS']]

// the app overhaul (12-02): the phone app only; the website keeps its own Daily (AppDailyWeb, below)
function AppDailyApp({ sport, onClose }) {
  const p = useProgress()
  const reset = useCountdown()
  const isBucket = sport === 'bucket'
  const dc = dailyState()
  const board = useDailyBoard(dc)
  const streakReady = STREAK_REWARDS.filter(r => p.streak.count >= r.days && !p.streak.claimed?.[r.days]).length
  const missionsReady = (p.day?.missions ?? []).filter(m => !m.claimed && m.n >= (missionDef(m.id)?.goal ?? Infinity)).length
  const [tab, setTab] = useState(() => (streakReady && !missionsReady ? 'streak' : 'today'))
  const bodyRef = useRef(null)
  const pick = id => { if (id === tab) return; setTab(id); sfx('tap'); haptic('light'); bodyRef.current?.scrollTo({ top: 0 }) }
  const count = { today: missionsReady, streak: streakReady, boards: 0 }
  return (
    <div className={`ag-screen ag-screen--${sport} dv2 hub-fit`}>
      <header className="dv2-top hub-top">
        <div className="hub-bar">
          <h1 className="hub-title">Daily</h1>
          <div className="hub-bar-end">
            <span className="dv2-reset"><small>RESETS IN</small><b>{String(reset).toUpperCase()}</b></span>   {/* (2H 57M, as the Shop's NEW IN 3H 11M) */}
            <button className="ag-round-btn ovh-root-x" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
        <nav className="hub-tabs hub-tabs--fill" role="tablist" aria-label="Daily">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => pick(id)}>
              {id === 'streak' && <IconFlame size={14} />}{label}{id === 'streak' && p.streak.count > 0 && !count.streak && <em className="dv3-tab-n">{p.streak.count}</em>}
              {count[id] > 0 && <span className="hub-dot">{count[id]}</span>}
              {tab === id && <motion.span layoutId="dv3-tab-line" className="hub-tab-line" transition={SPRING_LAYOUT} />}
            </button>
          ))}
        </nav>
      </header>
      <div className={`dv2-body dv3-body dv3-body--${tab} hub-scroll`} ref={bodyRef}>
        {tab === 'today' && (
          <>
            <section className="dv3-today" aria-label="Today">
              <Challenge p={p} sport={sport} dc={dc} board={board} />
              {/* Salary Cap: Home's own Salary Cap art, as a row under the Challenge */}
              <button className="dv3-sal hub-press" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'salarycap' })) }}>
                <span className="dv3-sal-txt"><small>DAILY GRID</small><b>SALARY CAP</b></span>
                <span className="dv3-sal-shot" aria-hidden="true"><img src={isBucket ? '/modes/bucket-salary.webp' : '/modes/nfl-salary.webp'} alt="" loading="lazy" decoding="async" draggable={false} /></span>
                <span className="dv3-sal-go">PLAY <IconArrow size={14} /></span>
              </button>
            </section>
            <Missions p={p} />
          </>
        )}
        {tab === 'streak' && <><Streak p={p} /><WeekStrip st={p.streak} /></>}
        {tab === 'boards' && <Standings p={p} board={board} />}
        <ScreenFooter sport={sport} />
      </div>
    </div>
  )
}

// The website's Daily, as it was before the app overhaul (the overhaul is the phone app's only)
function AppDailyWeb({ sport, onClose }) {
  const p = useProgress()
  const reset = useCountdown()
  const isBucket = sport === 'bucket'
  const dc = dailyState()
  const board = useDailyBoard(dc)
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase()
  return (
    <div className={`ag-screen ag-screen--${sport} dv2`}>
      <header className="dv2-top">
        <div className="dv2-bar">
          <h1 className="dv2-title">Daily</h1>
          <span className="dv2-reset"><small>RESETS IN</small><b>{reset}</b></span>
          <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
        </div>
      </header>
      <div className="dv2-body">
        <div className="dv2-main">
          <Streak p={p} />
          <section className="dv2-today" aria-label="Today">
            <header className="dv2-head"><h2>TODAY</h2><span className="dv2-head-end">{today}</span></header>
            <div className="dv2-events">
              <Challenge p={p} sport={sport} dc={dc} board={board} />
              {/* Salary Cap: Home's own Salary Cap card (owner 11-30), the same button, beside the Challenge */}
              <button className="ag-way ag-mc ag-mc--salary ag-way--quick ag-daily-sal dv2-sal" onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'salarycap' })) }}>
                <span className="ag-mc-head"><b>SALARY CAP</b><small>Daily grid</small></span>
                <span className="ag-mc-shot" aria-hidden="true"><img src={isBucket ? '/modes/bucket-salary.webp' : '/modes/nfl-salary.webp'} alt="" loading="lazy" decoding="async" draggable={false} /></span>
              </button>
            </div>
          </section>
          <Missions p={p} />
        </div>
        <aside className="dv2-side">
          <Standings p={p} board={board} />
        </aside>
      </div>
      <ScreenFooter sport={sport} />
    </div>
  )
}

export default function AppDaily(props) {
  return IS_APP ? <AppDailyApp {...props} /> : <AppDailyWeb {...props} />
}
