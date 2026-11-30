import { useState, useEffect, useRef } from 'react'
import { photoOr } from '../lib/noPhoto'
import { loadFriends, useFriendsOnly } from '../lib/friends'
import { supabase } from '../lib/supabase'
import { BUCKET_ATTR } from '../data/nba-attrs'
import { GUARD_TYPES } from '../data/nba-guards'
import { BIG_TYPES } from '../data/nba-bigs'
import { NBA_TEAMS } from '../data/nba-teams'
import { valToGrade, HEADSHOT_BASE } from '../utils/simulation'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
import { rampAdd } from '../lib/ads'
import { NameTag } from './app/NameTag'
import { IS_APP as _LB_APP, APP_LOOK as _LB_LOOK } from '../lib/platform'
import { IconTrophy } from './app/icons'
// App look: every name on the board wears that player's look (looked up by account id)
const LbName = ({ name, uid }) => ((_LB_APP || _LB_LOOK) ? <NameTag name={name} uid={uid} className="lb-ntag" /> : <>{name}</>)

const TEAM_COLOR = Object.fromEntries(NBA_TEAMS.map(t => [t.short, t.color]))
const SLOTS = 20

// Supabase queries against `simulations` occasionally hit a cold-start statement
// timeout (Postgres 57014) on the first request after a quiet period — retrying
// almost always succeeds within a second, so one silent retry avoids a
// transient timeout permanently blanking the leaderboard for that visitor.
async function queryWithRetry(buildQuery, retries = 2, delayMs = 700) {
  let lastError = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    const { data, error } = await buildQuery()
    if (!error && data) return { data, error: null }
    lastError = error
    if (attempt < retries) await new Promise(r => setTimeout(r, delayMs))
  }
  return { data: null, error: lastError }
}

// Pre-aggregated per-(game_mode, user_id) snapshot of `simulations`, refreshed
// hourly by a Postgres cron job — reading this instead of paginating/summing
// the full (100k+ row) simulations table client-side turns a ~45s leaderboard
// load into a near-instant one. See leaderboard_user_stats in the DB.
async function fetchLeaderboardStats(gameMode, isCancelled = () => false) {
  const { data, error } = await queryWithRetry(() => supabase
    .from('leaderboard_user_stats')
    .select('user_id, username, wins, losses, rings, sims_count, total_ovr, total_ppg')
    .eq('game_mode', gameMode))
  if (isCancelled()) return []
  if (error) { console.error('[bucket leaderboard] stats fetch failed:', error); return [] }
  return data ?? []
}

// Approximate GOAT rank from stored simulation columns (no mvp/dpoy stored, so approximation)
function approxGoatRank({ ovr, champion, ppg = 0 }) {
  if (ovr < 92) return null
  const baseRank  = Math.round(75 - ((ovr - 92) / 7) * 68)
  const champBoost = champion ? 4 : 0
  const statBoost  = Math.min(3, Math.round(Math.max(0, ppg - 28) * 0.5))
  let rank = baseRank - statBoost - champBoost
  if (!champion) rank = Math.max(rank, 11)
  return Math.max(1, Math.min(75, rank))
}

function goatTierLabel(rank) {
  if (rank <= 5)  return 'LEGEND'
  if (rank <= 15) return 'ELITE'
  if (rank <= 35) return 'GREAT'
  return 'QUALIFIED'
}

// ─── Metric configs ───────────────────────────────────────────────────────────
const PROFILE_METRICS = [
  { key: 'rings',     label: 'Rings',   fmt: v => v },
  { key: 'winPct',    label: 'Win %',   fmt: v => `${v}%` },
  { key: 'totalWins', label: 'Wins',    fmt: v => v.toLocaleString() },
  { key: 'totalPts',  label: 'Tot Pts', fmt: v => v.toLocaleString() },
  { key: 'avgOvr',    label: 'Avg OVR', fmt: v => v },
  { key: 'avgPpg',    label: 'Avg PPG', fmt: v => `${v}` },
  { key: 'count',     label: 'Seasons', fmt: v => v },
]
const BUILD_METRICS = [
  { key: 'ovr',    label: 'OVR',        fmt: v => v },
  { key: 'lowOvr', label: 'Lowest OVR', fmt: v => v },
  { key: 'ppg',    label: 'PPG',        fmt: v => `${v}` },
  { key: 'goat',   label: 'GOAT',       fmt: v => `#${v}` },
]
const DAILY_METRICS = [
  { key: 'rings', label: 'Rings', fmt: v => v },
  { key: 'wins',  label: 'Wins',  fmt: v => v },
  { key: 'ppg',   label: 'PPG',   fmt: v => `${v}` },
]

// ─── Small helpers ────────────────────────────────────────────────────────────
function RankBadge({ rank }) {
  return <div className={`lb-rank-badge lb-rank-${rank <= 3 ? rank : 'n'}`}>{rank}</div>
}

function LBSpinner() {
  return (
    <div className="lb-spinner-wrap">
      <svg className="lb-spinner" viewBox="0 0 36 36">
        <circle className="lb-spinner-track" cx="18" cy="18" r="14" fill="none" strokeWidth="3" />
        <circle className="lb-spinner-arc"   cx="18" cy="18" r="14" fill="none" strokeWidth="3" />
      </svg>
    </div>
  )
}

function ChevronIcon({ open }) {
  return (
    <svg
      className={`lb-chevron ${open ? 'lb-chevron-open' : ''}`}
      width="15" height="15" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function PosBadge({ position }) {
  return (
    <span className="lb-bucket-pos-badge" data-pos={position ?? 'guard'}>
      {position === 'big' ? 'C' : 'G'}
    </span>
  )
}

// ─── Build expand ─────────────────────────────────────────────────────────────
function BucketBuildExpand({ build, position, row }) {
  const types = position === 'big' ? BIG_TYPES : GUARD_TYPES
  const slots = types.filter(k => build?.[k])
  if (!slots.length) return <div className="lb-expand-empty">Build data unavailable</div>

  const { ppg, rpg, apg, fg_pct, three_pct, wins, losses, champion, archetype, team_short } = row
  const teamColor = TEAM_COLOR[team_short] ?? '#888'

  return (
    <div className="lb-bucket-expand">
      <div className="lb-bucket-expand-meta">
        {archetype && <span className="lb-bucket-archetype">{archetype}</span>}
        <span className="lb-bucket-team" style={{ color: teamColor }}>{team_short}</span>
        {champion && <span className="lb-bucket-champ"><IconTrophy size="1em" className="ico-inline ico-gold" /></span>}
      </div>
      <div className="lb-bucket-stat-line">
        <span>{ppg} PPG</span>
        <span className="lb-stat-dot">·</span>
        <span>{rpg} RPG</span>
        <span className="lb-stat-dot">·</span>
        <span>{apg} APG</span>
        <span className="lb-stat-dot">·</span>
        <span>{fg_pct}% FG</span>
        <span className="lb-stat-dot">·</span>
        <span>{three_pct}% 3P</span>
        <span className="lb-stat-dot">·</span>
        <span>{wins}W {losses}L</span>
      </div>
      <div className="simp-attr-table lb-attr-table">
        {slots.map(k => {
          const slot  = build[k]
          const meta  = BUCKET_ATTR[k]
          const photo = photoOr(NBA_HEADSHOTS[slot.qb] ? `${HEADSHOT_BASE}/nba/${NBA_HEADSHOTS[slot.qb]}.webp` : null, slot, 'nba')
          const tc    = TEAM_COLOR[slot.team] ?? '#555'
          return (
            <div key={k} className="simp-attr-row simp-row-visible">
              <div className="simp-qb-avatar" style={{ background: tc, overflow: 'hidden', borderRadius: '50%', width: 42, height: 42, flexShrink: 0 }}>
                {photo && <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }} />}
              </div>
              <div className="simp-attr-info">
                <span className="simp-attr-name">{meta?.label ?? k}</span>
                <span className="simp-attr-qb">{slot.qb}</span>
              </div>
              <span className="simp-grade-circle" style={{ background: meta?.hex ?? '#888', color: '#111' }}>
                {valToGrade(slot.val)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function BucketLeaderboardPage({ onBack, currentUser, adsDisabled = false }) {
  // Everyone or Friends: the same boards, only friends and the player (app look)
  const [friendsOnly, setFriendsOnly] = useFriendsOnly()
  const [friendIds, setFriendIds] = useState(null)
  useEffect(() => {
    if (!friendsOnly || friendIds || !currentUser?.id) return
    loadFriends(currentUser.id).then(l => setFriendIds(new Set([currentUser.id, ...l.friends.map(f => f.id)])), () => setFriendIds(new Set([currentUser.id])))
  }, [friendsOnly, friendIds, currentUser?.id])
  // Friends: only friends and the player; nothing until the friends list is in (not everyone, for a moment)
  const fo = list => (!friendsOnly ? list : friendIds ? (list ?? []).filter(r => friendIds.has(r?.uid ?? r?.user_id)) : [])
  const [view,      setView]      = useState('profiles')
  const [lbMode,    setLbMode]    = useState('classic')
  const [posFilter, setPosFilter] = useState('guard')
  const [sortKey,       setSortKey]      = useState('rings')
  const [rows,          setRows]         = useState([])
  const [loading,       setLoading]      = useState(true)
  const [expanded,      setExpanded]     = useState(null)
  const [plusSet,       setPlusSet]      = useState(new Set())

  const isGoatView = view === 'builds' && sortKey === 'goat'

  const metrics = view === 'profiles' ? PROFILE_METRICS
                : view === 'daily'    ? DAILY_METRICS
                :                       BUILD_METRICS

  function switchView(v) {
    setView(v)
    setSortKey(v === 'builds' ? 'ovr' : 'rings')
    setRows([])
    setExpanded(null)
  }


  useEffect(() => {
    if (adsDisabled || window.innerWidth > 768 || loading || !rows.length) return
    const count = isGoatView ? rows.length : SLOTS
    const ads = []
    for (let i = 10; i <= count; i += 10) {
      ads.push({ type: 'standard_iab_cntr1', selectorId: `ramp-cntr1-lb-mob-${i}` })
    }
    if (ads.length) rampAdd(ads)
  }, [loading])

  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let cancelled = false
    const isCancelled = () => cancelled
    setLoading(true)
    setRows([])
    setExpanded(null)

    if (view === 'profiles')   fetchProfiles(isCancelled)
    else if (isGoatView)       fetchGoat(isCancelled)
    else if (view === 'builds') fetchBuilds(false, isCancelled)
    else                       fetchDaily(isCancelled)

    return () => { cancelled = true }
  }, [view, posFilter, sortKey, lbMode])

  async function fetchProfiles(isCancelled = () => false) {
    const gameMode = lbMode === 'alltime' ? 'bucket-all-time' : 'bucket-classic'
    const data = await fetchLeaderboardStats(gameMode, isCancelled)
    if (isCancelled()) return

    let processed = data.map(u => {
      const count  = u.sims_count || 0
      const avgPpg = count ? Math.round((u.total_ppg / count) * 10) / 10 : 0
      return {
        uid:       u.user_id,
        username:  u.username,
        wins:      u.wins,
        losses:    u.losses,
        rings:     u.rings,
        count,
        avgOvr:    count ? Math.round(u.total_ovr / count) : 0,
        avgPpg,
        totalWins: u.wins,
        totalPts:  Math.round(avgPpg * count * 82),
        winPct:    u.wins + u.losses > 0 ? Math.round((u.wins / (u.wins + u.losses)) * 100) : 0,
      }
    })

    const eligible = sortKey === 'winPct' ? processed.filter(r => r.count >= 5) : processed
    eligible.sort((a, b) => {
      if (sortKey === 'winPct')    return b.winPct    - a.winPct
      if (sortKey === 'avgOvr')    return b.avgOvr    - a.avgOvr
      if (sortKey === 'avgPpg')    return b.avgPpg    - a.avgPpg
      if (sortKey === 'count')     return b.count     - a.count
      if (sortKey === 'totalWins') return b.totalWins - a.totalWins
      if (sortKey === 'totalPts')  return b.totalPts  - a.totalPts
      return b.rings - a.rings
    })

    setRows(eligible)
    setLoading(false)

    const uids = eligible.map(r => r.uid).filter(Boolean)
    if (uids.length) {
      // A single `.in('id', uids)` with hundreds+ of UUIDs blows past Supabase's
      // URL length limit and 400s — chunk into batches that stay safely under it.
      const chunks = []
      for (let i = 0; i < uids.length; i += 150) chunks.push(uids.slice(i, i + 150))
      Promise.all(chunks.map(chunk => supabase
        .from('accounts')
        .select('id, ads_disabled, subscription_status')
        .in('id', chunk)))
        .then(results => {
          if (isCancelled()) return
          const accs = results.flatMap(r => r.data ?? [])
          setPlusSet(new Set(accs
            .filter(a => a.ads_disabled || a.subscription_status === 'active')
            .map(a => a.id)))
        })
    }
  }

  async function fetchBuilds(isDaily = false, isCancelled = () => false) {
    // lowOvr sorts ovr ascending (worst OVR that still wins); rings maps to champion bool
    const colMap = { rings: 'champion', lowOvr: 'ovr' }
    const col = colMap[sortKey] ?? sortKey
    const asc = sortKey === 'lowOvr'
    const mode = isDaily ? (lbMode === 'alltime' ? 'bucket-all-time' : 'bucket-classic') : 'bucket-classic'

    let q = supabase
      .from('simulations')
      .select('id, user_id, username, ovr, archetype, position, wins, losses, champion, ppg, rpg, apg, fg_pct, three_pct, team_short, build, created_at')
      .eq('game_mode', mode)
      .not('build', 'is', null)
      .order(col, { ascending: asc })
      .limit(100)

    if (!isDaily) q = q.eq('position', posFilter)

    if (isDaily) {
      const now     = new Date()
      const estOff  = now.toLocaleString('en-US', { timeZone: 'America/New_York' })
      const estDate = new Date(estOff)
      estDate.setHours(0, 0, 0, 0)
      const midnight = new Date(estDate.getTime() + (now.getTime() - new Date(estOff).getTime()))
      q = q.gte('created_at', midnight.toISOString())
    }

    const { data, error } = await queryWithRetry(() => q)
    if (isCancelled()) return
    if (error || !data) { setLoading(false); return }

    // normalize: expose champion as rings (0/1) for display
    setRows(data.map(r => ({ ...r, rings: r.champion ? 1 : 0 })))
    setLoading(false)
  }

  async function fetchDaily(isCancelled = () => false) { fetchBuilds(true, isCancelled) }

  async function fetchGoat(isCancelled = () => false) {
    const { data, error } = await queryWithRetry(() => supabase
      .from('simulations')
      .select('id, user_id, username, ovr, archetype, position, wins, losses, champion, ppg, rpg, apg, fg_pct, three_pct, team_short, build, created_at')
      .eq('game_mode', 'bucket-classic')
      .gte('ovr', 92)
      .not('build', 'is', null)
      .order('ovr', { ascending: false })
      .limit(300))
    if (isCancelled()) return
    if (error || !data) { setLoading(false); return }
    const ranked = data
      .map(r => ({ ...r, goatRank: approxGoatRank(r) }))
      .filter(r => r.goatRank !== null)
      .sort((a, b) => a.goatRank - b.goatRank)
      .slice(0, 50)
    setRows(ranked)
    setLoading(false)
  }

  function toggleExpand(id) {
    setExpanded(prev => prev === id ? null : id)
  }

  const meId    = currentUser?.id
  const shown   = fo(rows)
  const display = isGoatView || friendsOnly   // Friends: just the friends, no empty places
    ? shown
    : Array.from({ length: SLOTS }, (_, i) => shown[i] ?? null)

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="lb-page" data-sport="bucket">
      <div className="lb-col">

        {/* Header */}
        <div className="lb-hd">
          <button className="lb-back-btn" onClick={onBack}>← Back</button>
          <h2 className="lb-title">Leaderboard</h2>
        </div>


        {(_LB_APP || _LB_LOOK) && currentUser && (
          <div className="lb-main-seg lb-friends-seg" role="tablist" aria-label="Whose scores">
            <button role="tab" aria-selected={!friendsOnly} className={`lb-main-seg-btn ${!friendsOnly ? 'lb-main-seg-active' : ''}`} onClick={() => setFriendsOnly(false)}>Everyone</button>
            <button role="tab" aria-selected={friendsOnly} className={`lb-main-seg-btn ${friendsOnly ? 'lb-main-seg-active' : ''}`} onClick={() => setFriendsOnly(true)}>Friends</button>
          </div>
        )}
        {friendsOnly && friendIds && friendIds.size <= 1 && <p className="lb-friends-empty">No friends yet: add some from Profile → Friends, or tap a name on any board.</p>}

        {/* View tabs */}
        <div className="lb-view-tabs">
          {['profiles', 'daily', 'builds'].map(v => (
            <button
              key={v}
              className={`lb-view-tab ${view === v ? 'lb-view-tab-active' : ''}`}
              onClick={() => switchView(v)}
            >
              {v === 'profiles' ? 'Profiles' : v === 'daily' ? 'Daily' : 'Builds'}
            </button>
          ))}
        </div>

        {/* Classic / All-Time mode toggle — profiles and daily only */}
        {(view === 'profiles' || view === 'daily') && (
          <div className="lb-pos-filter">
            <button
              className={`lb-pos-btn${lbMode === 'classic' ? ' lb-pos-btn-active' : ''}`}
              onClick={() => { setLbMode('classic'); setRows([]); setLoading(true) }}
            >
              Current
            </button>
            <button
              className={`lb-pos-btn${lbMode === 'alltime' ? ' lb-pos-btn-active' : ''}`}
              onClick={() => { setLbMode('alltime'); setRows([]); setLoading(true) }}
            >
              All-Time ★
            </button>
          </div>
        )}

        {/* Position filter — builds only (not GOAT) */}
        {(view === 'builds' && !isGoatView) && (
          <div className="lb-pos-filter">
            {['guard', 'big'].map(p => (
              <button
                key={p}
                className={`lb-pos-btn ${posFilter === p ? 'lb-pos-btn-active' : ''}`}
                onClick={() => { setPosFilter(p); setRows([]); setLoading(true) }}
              >
                {p === 'guard' ? 'Guards' : 'Bigs'}
              </button>
            ))}
          </div>
        )}

        {/* Sort metric tabs */}
        {<div className="lb-metrics-row">
          {metrics.map(m => (
            <button
              key={m.key}
              className={`lb-metric-tab ${sortKey === m.key ? 'lb-metric-tab-active' : ''}`}
              onClick={() => { setSortKey(m.key); setRows([]); setLoading(true) }}
            >
              {m.label}
            </button>
          ))}
        </div>}

        {/* Win% qualifier note */}
        {view === 'profiles' && sortKey === 'winPct' && (
          <div className="lb-winpct-note">* Min. 5 seasons to qualify</div>
        )}

        {/* GOAT view description */}
        {isGoatView && (
          <div className="lb-winpct-note" style={{ marginBottom: 4 }}>
            Best GOAT rankings ever achieved
          </div>
        )}

        {/* List */}
        {loading ? <LBSpinner /> : (
          <div className="lb-list">
            {display.flatMap((row, i) => {
              const delay  = { animationDelay: `${i * 30}ms` }
              const topCls = i < 3 ? ` lb-row-top${i + 1}` : ''
              const metric = metrics.find(m => m.key === sortKey)
              const adAfter = !adsDisabled && (i + 1) % 10 === 0
              const adEl = adAfter
                ? <div key={`lb-mob-ad-${i+1}`} id={`ramp-cntr1-lb-mob-${i+1}`} className="ad-cntr1-mobile lb-list-ad" />
                : null

              let rowEl

              // ── Empty slot ──────────────────────────────────────────────────
              if (!row) {
                rowEl = (
                  <div key={`empty-${i}`} className={`lb-row lb-row-empty${topCls}`} style={delay}>
                    <div className="lb-rank-badge lb-rank-n">{i + 1}</div>
                    <div className="lb-row-info">
                      <div className="lb-row-name-line">
                        <span className="lb-username lb-empty-name">——</span>
                      </div>
                    </div>
                    <span className="lb-row-val lb-empty-val">—</span>
                  </div>
                )

              // ── Profiles ────────────────────────────────────────────────────
              } else if (view === 'profiles') {
                const val    = metric?.fmt(row[sortKey] ?? 0) ?? row[sortKey]
                const isYou  = row.uid === meId
                const isPlus = plusSet.has(row.uid)
                rowEl = (
                  <div key={row.uid} className={`lb-row${topCls}${isYou ? ' lb-row-you' : ''}`} style={delay}>
                    <RankBadge rank={i + 1} />
                    <div className="lb-row-info">
                      <div className="lb-row-name-line">
                        <span className="lb-username">{<LbName name={row.username ?? 'Anonymous'} uid={row.uid ?? row.user_id} />}</span>
                        {isPlus && <span className="lb-plus-badge" title="BAP Pro">PRO</span>}
                        {isYou  && <span className="lb-you">you</span>}
                      </div>
                      <div className="lb-row-sub">
                        {/* (basketball seasons don't record playoff trips: no playoffs count here) */}
                        {row.wins}W · {row.losses}L · {row.rings} ring{row.rings !== 1 ? 's' : ''}
                        · {row.count} season{row.count !== 1 ? 's' : ''}
                      </div>
                    </div>
                    <span className="lb-row-val">{val}</span>
                  </div>
                )

              // ── GOAT ────────────────────────────────────────────────────────
              } else if (isGoatView) {
                const isYou     = row.user_id === meId
                const tc        = TEAM_COLOR[row.team_short] ?? '#888'
                const tier      = goatTierLabel(row.goatRank)
                const tierColor = row.goatRank <= 5 ? '#f59e0b' : row.goatRank <= 15 ? '#a855f7' : row.goatRank <= 35 ? '#3b82f6' : '#22c55e'
                const isExpanded = expanded === row.id
                rowEl = (
                  <div key={row.id} className={`lb-row lb-row-expandable${topCls}${isYou ? ' lb-row-you' : ''}`} style={delay}>
                    <div className="lb-row-main" onClick={() => row.build && toggleExpand(row.id)}>
                      <div className="lb-rank-badge lb-rank-n" style={{ background: tierColor, color: '#111', fontWeight: 900, fontSize: 13 }}>
                        #{row.goatRank}
                      </div>
                      <div className="lb-row-info">
                        <div className="lb-row-name-line">
                          <span className="lb-username">{<LbName name={row.username ?? 'Anonymous'} uid={row.uid ?? row.user_id} />}</span>
                          <PosBadge position={row.position} />
                          {row.champion && <span className="lb-champ-icon"><IconTrophy size="1em" className="ico-inline ico-gold" /></span>}
                          {isYou && <span className="lb-you">you</span>}
                        </div>
                        <div className="lb-row-sub">
                          <span style={{ color: tc, fontWeight: 700 }}>{row.team_short}</span>
                          {row.archetype && <> · <span>{row.archetype}</span></>}
                          {' · OVR '}{row.ovr}
                        </div>
                      </div>
                      <div className="lb-row-right">
                        <span style={{ fontSize: 11, fontWeight: 700, color: tierColor, letterSpacing: '0.05em' }}>{tier}</span>
                        {row.build && <ChevronIcon open={isExpanded} />}
                      </div>
                    </div>
                    {isExpanded && row.build && (
                      <BucketBuildExpand build={row.build} position={row.position} row={row} />
                    )}
                  </div>
                )

              // ── Builds + Daily (expandable) ─────────────────────────────────
              } else {
                const dataVal    = sortKey === 'lowOvr' ? row.ovr : row[sortKey]
                const val        = metric?.fmt(dataVal ?? 0) ?? dataVal
                const isYou      = row.user_id === meId
                const tc         = TEAM_COLOR[row.team_short] ?? '#888'
                const isExpanded = expanded === row.id
                rowEl = (
                  <div key={row.id} className={`lb-row lb-row-expandable${topCls}${isYou ? ' lb-row-you' : ''}`} style={delay}>
                    <div className="lb-row-main" onClick={() => row.build && toggleExpand(row.id)}>
                      <RankBadge rank={i + 1} />
                      <div className="lb-row-info">
                        <div className="lb-row-name-line">
                          <span className="lb-username">{<LbName name={row.username ?? 'Anonymous'} uid={row.uid ?? row.user_id} />}</span>
                          <PosBadge position={row.position} />
                          {row.champion && <span className="lb-champ-icon"><IconTrophy size="1em" className="ico-inline ico-gold" /></span>}
                          {isYou && <span className="lb-you">you</span>}
                        </div>
                        <div className="lb-row-sub">
                          <span style={{ color: tc, fontWeight: 700 }}>{row.team_short}</span>
                          {row.archetype && <> · <span>{row.archetype}</span></>}
                          {' · '}{row.wins}W {row.losses}L
                        </div>
                      </div>
                      <div className="lb-row-right">
                        <span className="lb-row-val">{val}</span>
                        {row.build && <ChevronIcon open={isExpanded} />}
                      </div>
                    </div>
                    {isExpanded && row.build && (
                      <BucketBuildExpand build={row.build} position={row.position} row={row} />
                    )}
                  </div>
                )
              }

              return adEl ? [rowEl, adEl] : [rowEl]
            })}
          </div>
        )}

      </div>
    </div>
  )
}
