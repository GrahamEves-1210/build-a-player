import { useState, useEffect, useRef, forwardRef, lazy, Suspense } from 'react'
import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../lib/motion'
import { sfx, haptic } from '../lib/juice'
import './app/ovh-hub.css'
import { SkRows } from './app/Skeleton'

// (loading: the career's rows held as blocks, so the card doesn't jump when they land)
function PrfSpinner() {
  return <SkRows n={4} rank={false} avatar={false} label="Loading career" className="prf-sk" />
}

function FootballIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="12" rx="5" ry="9.5" transform="rotate(-45 12 12)" />
      <line x1="9.2" y1="14.8" x2="14.8" y2="9.2" />
      <line x1="9" y1="12" x2="10.8" y2="10.2" />
      <line x1="13.2" y1="13.8" x2="15" y2="12" />
    </svg>
  )
}
function BballIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9h17M3.5 15h17M12 3a11 11 0 0 1 0 18M12 3a11 11 0 0 0 0 18" />
    </svg>
  )
}
function HoopU() {
  return (
    <svg className="prf-hoop-u" viewBox="0 0 68 90" fill="none" aria-hidden="true">
      <circle cx="34" cy="14" r="14.4" fill="#f97316"/>
      <path d="M8 24 L18 88 L50 88 L60 24" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
    </svg>
  )
}
function MiniPlayerLogo() {
  return (
    <span className="prf-mini-logo logo-text">
      <Wordmark />
    </span>
  )
}
function MiniBucketLogo() {
  return (
    <span className="prf-mini-logo logo-text">
      <Wordmark emStyle={{ color: '#f97316', WebkitTextFillColor: '#f97316' }} tail={<>B<HoopU />CKET</>} />
    </span>
  )
}
import { ATTR, TYPES } from '../data/qbs'
import { BUCKET_ATTR } from '../data/nba-attrs'
import { NBA_TEAMS } from '../data/nba-teams'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
import { NBA_GUARD_PLAYERS } from '../data/nba-guards'
import { NBA_BIG_PLAYERS } from '../data/nba-bigs'
import BucketFigureOverlay from './BucketFigureOverlay'
import { BucketModelFigure } from './BucketSimPage'
import Wordmark from './Wordmark'

const NBA_TEAM_MAP = Object.fromEntries(NBA_TEAMS.map(t => [t.short, t]))

function enrichBucketBuild(savedBuild) {
  if (!savedBuild) return {}
  return Object.fromEntries(
    Object.entries(savedBuild).map(([slot, d]) => {
      const teamInfo   = NBA_TEAM_MAP[d.team] ?? {}
      const hsId       = NBA_HEADSHOTS[d.qb]
      return [slot, {
        ...d,
        teamColor:   teamInfo.color  ?? '#ffffff',
        teamColor2:  teamInfo.color2 ?? '#888888',
        skinColor:   d.skin ?? '#c8956c',
        number:      d.number ?? null,
        photo:       hsId ? `${HEADSHOT_BASE}/nba/${hsId}.webp` : null,
        faceCenter:  d.faceCenter ?? null,
      }]
    })
  )
}
function computeBucketGoatRank(s) {
  const { ovr = 0, ppg = 0, rpg = 0, apg = 0, spg = 0, bpg = 0, champion = false, mvp = false, dpoy = false } = s
  if (ovr < 92) return null
  const baseRank  = Math.round(75 - ((ovr - 92) / 7) * 63)
  const statScore = Math.max(0, ppg - 28) * 0.5 + Math.max(0, rpg - 10) * 0.4 + Math.max(0, apg - 8) * 0.4 + Math.max(0, spg - 2.2) * 0.8 + Math.max(0, bpg - 2.2) * 0.8
  const statBoost = Math.min(4, Math.round(statScore))
  let rank = baseRank - statBoost - (champion ? 3 : 0) - (mvp ? 3 : 0) - (dpoy ? 2 : 0)
  if (!champion) rank = Math.max(rank, 11)
  if (!mvp || !champion) rank = Math.max(rank, 8)
  if (rank <= 3 && !(mvp && champion && ovr >= 97)) rank = 4
  if (rank <= 1 && !(mvp && dpoy && champion && ovr >= 99 && ppg >= 28 && (rpg >= 9 || apg >= 8))) rank = 2
  return Math.max(1, Math.min(75, rank))
}

import { calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDB, calcOVRDL, calcOVROL, getArchetype, getArchetypeRB, getArchetypeWR, getArchetypeTE, getArchetypeDB, getArchetypeDL, getArchetypeOL, valToGrade, HEADSHOT_BASE } from '../utils/simulation'
import QBAvatar from './QBAvatar'
import { supabase, apiHeaders } from '../lib/supabase'
import { RB_TYPES, RB_ATTR } from '../data/rbs'
import { WR_TYPES, WR_ATTR } from '../data/wrs'
import { TE_ATTR } from '../data/tes'
import { DB_ATTR } from '../data/dbs'
import { DL_ATTR } from '../data/dls'
import { OL_ATTR } from '../data/ols'
import { CAN_SELL_PLUS, IS_APP, APP_LOOK } from '../lib/platform'
import AppCareerCard from './app/AppCareerCard'
import FriendsSection from './app/FriendsSection'
import InviteCoins from './app/InviteCoins'
import PassStrip from './app/PassStrip'
import { contactEmailOf, saveContactEmail } from '../lib/contactEmail'
import { AdConsentToggle } from './AdConsentPrompt'
import TrophyCase from './app/TrophyCase'
import './app/profile-v2.css'
import DeleteAccount from './DeleteAccount'
import ChangeUsername from './ChangeUsername'
import ConnectDiscord from './ConnectDiscord'
import { getUsername } from '../lib/discord'
import { IconGear, IconTrophy, IconCrown, IconFootball, IconBasketball, IconSoccer, IconBaseball } from './app/icons'
import { SOCCER_LIVE } from '../lib/soccerLive'
import SoccerCareer from './app/SoccerCareer'
import { BASEBALL_LIVE } from '../lib/baseballLive'
import BaseballCareer from './app/BaseballCareer'
import { useCountUp as countUp } from '../lib/useCountUp'
import { spectrumColor } from '../lib/gradeColors'
import { openBillingPortal, BILLING_DUE } from '../lib/webCheckout'
import { ScreenFooter } from './SiteFooter'

// a trait's player by name: an older save kept only the short name (a last name, or for a few
// players just their suffix: 'Jr.' for Michael Porter Jr.): the full name from that team's roster
const BUCKET_POOL = [...NBA_GUARD_PLAYERS, ...NBA_BIG_PLAYERS]
const slotName = d => {
  if (d.qbFull || !d.qb || !d.team) return d.qbFull || d.qb
  const q = d.qb.toLowerCase()
  return BUCKET_POOL.find(p => p.team === d.team && (p.short?.toLowerCase() === q || p.name.toLowerCase().endsWith(` ${q}`)))?.name ?? d.qb
}

// DL rows: season_pass_yds = tackles, season_tds = sacks, season_ints = TFL, season_comp_pct = QB
// hits. DPOYs are counted off each row's season_award tag: classic_dpoys and alltime_dpoys are DB's.
function dlCareerOf(data) {
  const sum = k => data.reduce((s, r) => s + (Number(r[k]) || 0), 0)
  const totalWins = sum('wins'), totalLosses = sum('losses'), totalOvr = sum('ovr'), totalGames = totalWins + totalLosses
  const withBuilds = data.filter(r => r.build && r.ovr)
  return {
    count: data.length, totalWins, totalLosses, totalOvr,
    totalTackles: sum('season_pass_yds'), totalSacks: sum('season_tds'), totalTfl: sum('season_ints'), totalQbHits: sum('season_comp_pct'),
    dpoys: data.filter(r => r.season_award === 'dpoy').length,
    rings: data.filter(r => r.champion).length,
    playoffApps: data.filter(r => r.playoffs).length,
    winPct: totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0',
    avgOVR: (totalOvr / data.length).toFixed(1),
    best: data.reduce((b, r) => ((r.wins ?? 0) > (b.wins ?? 0) ? r : b), data[0]),
    bestBuild: withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr > b.ovr ? r : b), withBuilds[0]) : null,
    worstBuild: withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr < b.ovr ? r : b), withBuilds[0]) : null,
  }
}

// a grade's colour, like every build screen (rounded like the letter, valToGrade)
const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)

// the shared count-up (lib/useCountUp.js); runs once there's a number to count to
const useCountUp = (target, duration = 900, enabled = true) => countUp(target, { run: enabled && !!target, ms: duration })

// The app look's scroll region for the tab's content (the website's old look has none: its parts just follow)
const ScrollWrap = forwardRef(function ScrollWrap({ on, onScroll, children }, ref) {
  if (!on) return children
  return <div className="pf2-scroll" ref={ref} onScroll={onScroll}>{children}</div>
})

// the app's UI2 profile (owner 12-17): its player card, tabs and the Showcase's cards strip (app only, loaded only there)
const U2Card = IS_APP ? lazy(() => import('./app/ui2/ProfileCard')) : null
const U2Tabs = IS_APP ? lazy(() => import('./app/ui2/ProfileCard').then(m => ({ default: m.ProfileTabs }))) : null
const U2Cards = IS_APP ? lazy(() => import('./app/ui2/ProfileCard').then(m => ({ default: m.ShowcaseCards }))) : null

function getInitials(user) {
  const name = getUsername(user) || ''
  const parts = name.split(/[\s@_.-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

function formatDate(dateStr) {
  if (!dateStr) return null
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function StatBar({ label, value, grade, max, color }) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setWidth((value / max) * 100), 100)
    return () => clearTimeout(t)
  }, [value, max])
  return (
    <div className="prf-stat-bar-row">
      <span className="prf-stat-bar-lbl">{label}</span>
      <div className="prf-stat-bar-track">
        <div className="prf-stat-bar-fill" style={{ width: `${width}%`, background: color, transition: 'width 0.9s cubic-bezier(0.22,1,0.36,1)' }} />
      </div>
      <span className="prf-stat-bar-val">{grade}</span>
    </div>
  )
}

const THEMES = [
  { id: 'default', label: 'Green',  dots: ['#74C69D','#52B788','#2D6A4F'] },
  { id: 'blue',    label: 'Blue',   dots: ['#93c5fd','#3b82f6','#1d4ed8'] },
  { id: 'purple',  label: 'Purple', dots: ['#e9d5ff','#c084fc','#9333ea'] },
  { id: 'orange',  label: 'Orange', dots: ['#fed7aa','#fb923c','#ea580c'] },
  { id: 'red',     label: 'Red',    dots: ['#ffbbbb','#f45252','#cc1010'] },
  { id: 'teal',    label: 'Teal',   dots: ['#a5f3fc','#22d3ee','#0891b2'] },
  { id: 'gold',    label: 'Gold',   dots: ['#fde68a','#fbbf24','#d97706'] },
  { id: 'rose',    label: 'Rose',   dots: ['#fbcfe8','#f472b6','#db2777'] },
]

const PROFILE_ICONS = [
  { id: 'trophy',   e: '🏆' }, { id: 'star',   e: '⭐' }, { id: 'football', e: '🏈' },
  { id: 'bolt',     e: '⚡' }, { id: 'crown',  e: '👑' }, { id: 'fire',     e: '🔥' },
  { id: 'gem',      e: '💎' }, { id: 'rocket', e: '🚀' }, { id: 'muscle',   e: '💪' },
  { id: 'skull',    e: '💀' }, { id: 'goat',   e: '🐐' },
]

export default function ProfilePage({ user, build, simResult, types = TYPES, isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isOL = false, isPlus = false, isBucket = false, currentPool = [], isCustomMode = false, onCustomModeChange, onCustomRatingsChange, onThemeChange, onBack, onSignOut, onAdsDisabled, onOpenCustomModal, isBucketCustomMode = false, onBucketCustomModeChange, onOpenBucketCustomModal, isSoccer = false, isBaseball = false }) {
  const [show, setShow]           = useState(false)
  const [career, setCareer]       = useState(null)
  const [careerLoad, setCareerLoad] = useState(true)
  const [rbCareer, setRbCareer]   = useState(null)
  const [rbCareerLoad, setRbCareerLoad] = useState(true)
  const [wrCareer, setWrCareer]   = useState(null)
  const [wrCareerLoad, setWrCareerLoad] = useState(true)
  const [teCareer, setTeCareer]   = useState(null)
  const [teCareerLoad, setTeCareerLoad] = useState(true)
  const [dbCareer, setDbCareer]   = useState(null)
  const [dbCareerLoad, setDbCareerLoad] = useState(true)
  const [dlCareer, setDlCareer]   = useState(null)
  const [dlCareerLoad, setDlCareerLoad] = useState(true)
  const [olCareer, setOlCareer]   = useState(null)
  const [olCareerLoad, setOlCareerLoad] = useState(true)
  const [legendCareer, setLegendCareer] = useState(null)
  const [legendCareerLoad, setLegendCareerLoad] = useState(true)
  const [rbLegendCareer, setRbLegendCareer] = useState(null)
  const [rbLegendCareerLoad, setRbLegendCareerLoad] = useState(true)
  const [wrLegendCareer, setWrLegendCareer] = useState(null)
  const [wrLegendCareerLoad, setWrLegendCareerLoad] = useState(true)
  const [teLegendCareer, setTeLegendCareer] = useState(null)
  const [teLegendCareerLoad, setTeLegendCareerLoad] = useState(true)
  const [dbLegendCareer, setDbLegendCareer] = useState(null)
  const [dbLegendCareerLoad, setDbLegendCareerLoad] = useState(true)
  const [dlLegendCareer, setDlLegendCareer] = useState(null)
  const [dlLegendCareerLoad, setDlLegendCareerLoad] = useState(true)
  const [bucketCareer, setBucketCareer] = useState(null)
  const [bucketCareerLoad, setBucketCareerLoad] = useState(true)
  const [bucketRingSeasons, setBucketRingSeasons] = useState([])
  const [bucketAlltimeCareer, setBucketAlltimeCareer] = useState(null)
  const [bucketAlltimeCareerLoad, setBucketAlltimeCareerLoad] = useState(true)
  const [bucketAlltimeRingSeasons, setBucketAlltimeRingSeasons] = useState([])
  const [bucketCareerMode, setBucketCareerMode] = useState('classic')
  const [showRings, setShowRings] = useState(false)
  const [salaryCareer, setSalaryCareer] = useState(null)
  const [salaryCareerLoad, setSalaryCareerLoad] = useState(true)
  const [gameSection, setGameSection] = useState(isBaseball && BASEBALL_LIVE ? 'baseball' : isSoccer && SOCCER_LIVE ? 'soccer' : (IS_APP || APP_LOOK) && isBucket ? 'bucket' : 'nfl')
  const [careerGame, setCareerGame] = useState(isOL ? 'ol' : isDL ? 'dl' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb')
  const [adsDisabled, setAdsDisabled] = useState(false)
  const [adsLifetime, setAdsLifetime] = useState(false)
  const [billingDue, setBillingDue] = useState(false)   // a Pro renewal that didn't go through
  const [adFreeLoading, setAdFreeLoading] = useState(false)
  const [activeTheme, setActiveTheme] = useState(() => {
    try { return localStorage.getItem('bap_theme') || 'default' } catch { return 'default' }
  })
  const [profileIcon, setProfileIcon] = useState(() => {
    try { return localStorage.getItem('bap_profile_icon') || null } catch { return null }
  })
  const [plusOpen, setPlusOpen] = useState(false)
  // app look: the page's sections behind a tab bar under the player card (profile-v2.css)
  const [pfTab, setPfTabRaw] = useState(() => { try { return sessionStorage.getItem('bap_pf_tab') || 'showcase' } catch { return 'showcase' } })
  const setPfTab = t => { setPfTabRaw(t); try { sessionStorage.setItem('bap_pf_tab', t) } catch {} }
  const V2 = IS_APP || APP_LOOK
  const part = k => !V2 || pfTab === k   // the website's old look shows every part, in order
  const APP_FIT = false   // (owner 12-19: the app scrolls like the website, the card and tabs with it; was IS_APP && V2)
  // the tab's content scrolls in its own region; scrolled down, the card folds to its name row (back at the top it opens)
  const scrollRef = useRef(null)
  const [folded, setFolded] = useState(false)
  // (it folds only when the tab would still scroll with the card gone: a short tab, Account, used to fold, grow its
  // region past its content, snap back to the top and open again, so its last keys could never be reached; 12-18)
  const onSectionScroll = e => {
    const el = e.currentTarget, y = el.scrollTop
    const card = el.closest('.prf-page')?.querySelector('.u2p-card')?.offsetHeight ?? 0
    setFolded(f => (f ? y > 8 : y > 56 && el.scrollHeight - el.clientHeight > card + 24))
  }
  useEffect(() => { setFolded(false) }, [pfTab])
  const plusRef = useRef(null)
  const [showPwForm, setShowPwForm] = useState(false)
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwError, setPwError] = useState(null)
  const [pwSuccess, setPwSuccess] = useState(false)
  const [pwLoading, setPwLoading] = useState(false)

  const [showEmailForm, setShowEmailForm] = useState(false)
  const [contactEmail, setContactEmail] = useState('')
  const [emailOnFile, setEmailOnFile] = useState(null)
  const [emailError, setEmailError] = useState(null)
  const [emailSuccess, setEmailSuccess] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)

  // the reset email: private sign-in data (lib/contactEmail.js); older accounts may still
  // have it on the accounts row until supabase/private_email.sql moves it
  useEffect(() => {
    if (!user) return
    const own = contactEmailOf(user)
    if (own) { setEmailOnFile(own); setContactEmail(own); return }
    supabase?.from('accounts').select('email').eq('id', user.id).maybeSingle()
      .then(({ data }) => { if (data?.email) { setEmailOnFile(data.email); setContactEmail(data.email) } }, () => {})
  }, [user])

  useEffect(() => {
    if (!plusOpen) return
    const close = (e) => { if (plusRef.current && !plusRef.current.contains(e.target)) setPlusOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [plusOpen])

  useEffect(() => { const t = setTimeout(() => setShow(true), 120); return () => clearTimeout(t) }, [])

  const [mvpCounts, setMvpCounts] = useState({ classic: 0, alltime: 0, classicOpoy: 0, alltimeOpoy: 0, classicDpoy: 0, alltimeDpoy: 0 })

  useEffect(() => {
    if (!supabase || !user) return
    supabase.from('accounts').select('ads_disabled,subscription_status,classic_mvps,alltime_mvps,classic_opoys,alltime_opoys,classic_dpoys,alltime_dpoys').eq('id', user.id).single()
      .then(({ data }) => {
        if (data?.ads_disabled) { setAdsDisabled(true); setAdsLifetime(true) }
        else if (data?.subscription_status === 'active') setAdsDisabled(true)
        setBillingDue(BILLING_DUE.includes(data?.subscription_status))
        setMvpCounts({
          classic:     data?.classic_mvps  ?? 0,
          alltime:     data?.alltime_mvps  ?? 0,
          classicOpoy: data?.classic_opoys ?? 0,
          alltimeOpoy: data?.alltime_opoys ?? 0,
          classicDpoy: data?.classic_dpoys ?? 0,
          alltimeDpoy: data?.alltime_dpoys ?? 0,
        })
      })
  }, [user])

  // Check for successful Stripe return
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    // the app confirms the purchase with the account row (App / BucketApp); the address alone proves nothing
    if (params.get('ad_free') === '1') window.history.replaceState({}, '', window.location.pathname)
  }, [])

  // Stripe's billing page: plan, card, cancel (lib/webCheckout.js)
  const handleManageSubscription = () => openBillingPortal()

  const handleAdFree = async () => {
    if (adFreeLoading || adsDisabled || !user) return
    setAdFreeLoading(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/create-checkout`, {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({ userId: user.id, email: user.email }),
      })
      const { url } = await res.json()
      if (url) window.location.href = url
    } catch {
      setAdFreeLoading(false)
    }
  }

  useEffect(() => {
    if (!supabase || !user) { setCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_rating,playoffs,champion,ovr,archetype,build,created_at,game_mode')
      .eq('user_id', user.id)
      .not('game_mode', 'in', '("all-time","legends")')
      .not('game_mode', 'ilike', 'rb-%')
      .not('game_mode', 'ilike', 'wr-%')
      .not('game_mode', 'ilike', 'te-%')
      .not('game_mode', 'ilike', 'db-%')
      .not('game_mode', 'ilike', 'dl-%')
      .not('game_mode', 'ilike', 'lb-%')
      .not('game_mode', 'ilike', 'ol-%')
      .not('game_mode', 'ilike', 'bucket-%')
      .not('game_mode', 'ilike', 'soccer-%')
      .not('game_mode', 'ilike', 'baseball-%')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setCareer(null); setCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds ?? 0), 0)
        const totalYds    = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalINTs   = data.reduce((s, r) => s + (r.season_ints ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr    = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR      = (totalOvr / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds  = data.filter(r => r.build && r.ovr)
        const bestBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild  = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalYds, totalINTs, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setWrCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_comp_pct,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .ilike('game_mode', 'wr-%')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setWrCareer(null); setWrCareerLoad(false); return }
        const totalWins    = data.reduce((s, r) => s + (r.wins     ?? 0), 0)
        const totalLosses  = data.reduce((s, r) => s + (r.losses   ?? 0), 0)
        const totalTDs     = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalRecYds  = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalRecs    = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const totalTargets = data.reduce((s, r) => s + (r.season_comp_pct ?? 0), 0)
        const rings        = data.filter(r => r.champion).length
        const playoffApps  = data.filter(r => r.playoffs).length
        const totalGames   = totalWins + totalLosses
        const winPct       = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr     = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR       = (totalOvr / data.length).toFixed(1)
        const best         = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds   = data.filter(r => r.build && r.ovr)
        const bestBuild    = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setWrCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRecYds, totalRecs, totalTargets, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setWrCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setTeCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_comp_pct,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .ilike('game_mode', 'te-%')
      .neq('game_mode', 'te-all-time')   // All-Time TE seasons aren't current-TE career stats
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setTeCareer(null); setTeCareerLoad(false); return }
        const totalWins    = data.reduce((s, r) => s + (r.wins     ?? 0), 0)
        const totalLosses  = data.reduce((s, r) => s + (r.losses   ?? 0), 0)
        const totalTDs     = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalRecYds  = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalRecs    = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const totalTargets = data.reduce((s, r) => s + (r.season_comp_pct ?? 0), 0)
        const rings        = data.filter(r => r.champion).length
        const playoffApps  = data.filter(r => r.playoffs).length
        const totalGames   = totalWins + totalLosses
        const winPct       = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr     = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR       = (totalOvr / data.length).toFixed(1)
        const best         = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds   = data.filter(r => r.build && r.ovr)
        const bestBuild    = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setTeCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRecYds, totalRecs, totalTargets, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setTeCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setDbCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'db-classic')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setDbCareer(null); setDbCareerLoad(false); return }
        const totalWins    = data.reduce((s, r) => s + (r.wins     ?? 0), 0)
        const totalLosses  = data.reduce((s, r) => s + (r.losses   ?? 0), 0)
        const totalTackles = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalInts    = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalPbus    = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const rings        = data.filter(r => r.champion).length
        const playoffApps  = data.filter(r => r.playoffs).length
        const totalGames   = totalWins + totalLosses
        const winPct       = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr     = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR       = (totalOvr / data.length).toFixed(1)
        const best         = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds   = data.filter(r => r.build && r.ovr)
        const bestBuild    = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setDbCareer({ count: data.length, totalWins, totalLosses, totalTackles, totalInts, totalPbus, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setDbCareerLoad(false)
      })
  }, [user])

  // DL rows: see dlCareerOf
  useEffect(() => {
    if (!supabase || !user) { setDlCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_comp_pct,season_award,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'dl-classic')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setDlCareer(data?.length ? dlCareerOf(data) : null)
        setDlCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setDlLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_comp_pct,season_award,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'dl-all-time')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setDlLegendCareer(data?.length ? dlCareerOf(data) : null)
        setDlLegendCareerLoad(false)
      })
  }, [user])

  // OL rows: season_pass_yds = pancakes, season_tds = sacks allowed,
  // season_ints = pressures allowed. All-Pros are counted straight off the
  // season_award tag on each row.
  useEffect(() => {
    if (!supabase || !user) { setOlCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_award,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'ol-classic')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setOlCareer(null); setOlCareerLoad(false); return }
        const totalWins      = data.reduce((s, r) => s + (r.wins     ?? 0), 0)
        const totalLosses    = data.reduce((s, r) => s + (r.losses   ?? 0), 0)
        const totalPancakes  = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalSacks     = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalPressures = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const allPros        = data.filter(r => r.season_award === 'allpro').length
        const rings          = data.filter(r => r.champion).length
        const playoffApps    = data.filter(r => r.playoffs).length
        const totalGames     = totalWins + totalLosses
        const winPct         = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr       = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR         = (totalOvr / data.length).toFixed(1)
        const best           = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds     = data.filter(r => r.build && r.ovr)
        const bestBuild      = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild     = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setOlCareer({ count: data.length, totalWins, totalLosses, totalPancakes, totalSacks, totalPressures, allPros, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setOlCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setRbCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,playoffs,champion,ovr,archetype,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'rb-classic')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setRbCareer(null); setRbCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins   ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds     ?? 0), 0)
        const totalRushYds= data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const totalOvr    = data.reduce((s, r) => s + (r.ovr ?? 0), 0)
        const avgOVR      = (totalOvr / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds  = data.filter(r => r.build && r.ovr)
        const bestBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild  = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        setRbCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRushYds, totalOvr, rings, playoffApps, winPct, avgOVR, best, bestBuild, worstBuild })
        setRbCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,season_rating,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .in('game_mode', ['all-time', 'legends'])
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setLegendCareer(null); setLegendCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds ?? 0), 0)
        const totalYds    = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        setLegendCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalYds, rings, playoffApps, winPct, avgOVR, best })
        setLegendCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setRbLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .in('game_mode', ['rb-all-time', 'rb-legends'])
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setRbLegendCareer(null); setRbLegendCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds ?? 0), 0)
        const totalRushYds= data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        setRbLegendCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRushYds, rings, playoffApps, winPct, avgOVR, best })
        setRbLegendCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setWrLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'wr-all-time')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setWrLegendCareer(null); setWrLegendCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalRecYds = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalRecs   = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        setWrLegendCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRecYds, totalRecs, rings, playoffApps, winPct, avgOVR, best })
        setWrLegendCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setTeLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'te-all-time')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setTeLegendCareer(null); setTeLegendCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const totalTDs    = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalRecYds = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalRecs   = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const playoffApps = data.filter(r => r.playoffs).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        setTeLegendCareer({ count: data.length, totalWins, totalLosses, totalTDs, totalRecYds, totalRecs, rings, playoffApps, winPct, avgOVR, best })
        setTeLegendCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setDbLegendCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,season_pass_yds,season_tds,season_ints,playoffs,champion,ovr,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'db-all-time')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setDbLegendCareer(null); setDbLegendCareerLoad(false); return }
        const totalWins    = data.reduce((s, r) => s + (r.wins     ?? 0), 0)
        const totalLosses  = data.reduce((s, r) => s + (r.losses   ?? 0), 0)
        const totalTackles = data.reduce((s, r) => s + (r.season_pass_yds ?? 0), 0)
        const totalInts    = data.reduce((s, r) => s + (r.season_tds      ?? 0), 0)
        const totalPbus    = data.reduce((s, r) => s + (r.season_ints     ?? 0), 0)
        const rings        = data.filter(r => r.champion).length
        const playoffApps  = data.filter(r => r.playoffs).length
        const totalGames   = totalWins + totalLosses
        const winPct       = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR        = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const best          = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        setDbLegendCareer({ count: data.length, totalWins, totalLosses, totalTackles, totalInts, totalPbus, rings, playoffApps, winPct, avgOVR, best })
        setDbLegendCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setBucketCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,champion,mvp,dpoy,ovr,ppg,rpg,apg,spg,bpg,archetype,team_short,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'bucket-classic')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setBucketCareer(null); setBucketCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const mvps        = data.filter(r => r.mvp).length
        const dpoys       = data.filter(r => r.dpoy).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const avgPPG      = (data.reduce((s, r) => s + (r.ppg ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds  = data.filter(r => r.build && r.ovr)
        const bestBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild  = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const ringSeasons  = data.filter(r => r.champion)
        const goatEntries  = data.map(r => ({ rank: computeBucketGoatRank(r), season: r })).filter(e => e.rank !== null)
        const bestGoatEntry = goatEntries.length ? goatEntries.reduce((a, b) => a.rank <= b.rank ? a : b) : null
        setBucketRingSeasons(ringSeasons)
        setBucketCareer({ count: data.length, totalWins, totalLosses, rings, mvps, dpoys, winPct, avgOVR, avgPPG, best, bestBuild, worstBuild, bestGoatRank: bestGoatEntry?.rank ?? null, bestGoatSeason: bestGoatEntry?.season ?? null })
        setBucketCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setBucketAlltimeCareerLoad(false); return }
    supabase
      .from('simulations')
      .select('wins,losses,champion,mvp,dpoy,ovr,ppg,rpg,apg,spg,bpg,archetype,team_short,build,created_at')
      .eq('user_id', user.id)
      .eq('game_mode', 'bucket-all-time')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setBucketAlltimeCareer(null); setBucketAlltimeCareerLoad(false); return }
        const totalWins   = data.reduce((s, r) => s + (r.wins  ?? 0), 0)
        const totalLosses = data.reduce((s, r) => s + (r.losses ?? 0), 0)
        const rings       = data.filter(r => r.champion).length
        const mvps        = data.filter(r => r.mvp).length
        const dpoys       = data.filter(r => r.dpoy).length
        const totalGames  = totalWins + totalLosses
        const winPct      = totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0'
        const avgOVR      = (data.reduce((s, r) => s + (r.ovr ?? 0), 0) / data.length).toFixed(1)
        const avgPPG      = (data.reduce((s, r) => s + (r.ppg ?? 0), 0) / data.length).toFixed(1)
        const best        = data.reduce((b, r) => (r.wins ?? 0) > (b.wins ?? 0) ? r : b, data[0])
        const withBuilds  = data.filter(r => r.build && r.ovr)
        const bestBuild   = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) > (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const worstBuild  = withBuilds.length ? withBuilds.reduce((b, r) => (r.ovr ?? 0) < (b.ovr ?? 0) ? r : b, withBuilds[0]) : null
        const ringSeasons = data.filter(r => r.champion)
        const goatEntries = data.map(r => ({ rank: computeBucketGoatRank(r), season: r })).filter(e => e.rank !== null)
        const bestGoatEntry = goatEntries.length ? goatEntries.reduce((a, b) => a.rank <= b.rank ? a : b) : null
        setBucketAlltimeRingSeasons(ringSeasons)
        setBucketAlltimeCareer({ count: data.length, totalWins, totalLosses, rings, mvps, dpoys, winPct, avgOVR, avgPPG, best, bestBuild, worstBuild, bestGoatRank: bestGoatEntry?.rank ?? null, bestGoatSeason: bestGoatEntry?.season ?? null })
        setBucketAlltimeCareerLoad(false)
      })
  }, [user])

  useEffect(() => {
    if (!supabase || !user) { setSalaryCareerLoad(false); return }
    supabase
      .from('salary_cap_plays')
      .select('date_str,overall_score,ppg,apg,rpg,budget_used,picks')
      .eq('user_id', user.id)
      .order('date_str', { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) { setSalaryCareer(null); setSalaryCareerLoad(false); return }
        const count    = data.length
        const best     = data.reduce((b, r) => (r.overall_score ?? 0) > (b.overall_score ?? 0) ? r : b, data[0])
        const avgScore = (data.reduce((s, r) => s + (r.overall_score ?? 0), 0) / count).toFixed(1)
        const avgPPG   = (data.reduce((s, r) => s + (r.ppg ?? 0), 0) / count).toFixed(1)
        const avgAPG   = (data.reduce((s, r) => s + (r.apg ?? 0), 0) / count).toFixed(1)
        const avgRPG   = (data.reduce((s, r) => s + (r.rpg ?? 0), 0) / count).toFixed(1)
        setSalaryCareer({ count, best, avgScore, avgPPG, avgAPG, avgRPG })
        setSalaryCareerLoad(false)
      })
  }, [user])

  const filled   = types.filter(t => build?.[t])
  const ovr      = isOL ? calcOVROL(build || {}, types) : isDL ? calcOVRDL(build || {}, types) : isDB ? calcOVRDB(build || {}, types) : isTE ? calcOVRTE(build || {}, types) : isWR ? calcOVRWR(build || {}, types) : isRB ? calcOVRRB(build || {}, types) : calcOVR(build || {}, types)
  const arch     = (ovr && filled.length === types.length) ? (isOL ? getArchetypeOL(ovr, build, types) : isDL ? getArchetypeDL(ovr, build, types) : isDB ? getArchetypeDB(ovr, build, types) : isTE ? getArchetypeTE(ovr, build, types) : isWR ? getArchetypeWR(ovr, build, types) : isRB ? getArchetypeRB(ovr, build, types) : getArchetype(ovr, build, types)) : null
  const complete = filled.length === types.length

  const ovrDisplay  = useCountUp(ovr, 1000, show && !!ovr)
  const winsDisplay = useCountUp(simResult?.wins, 800, show && !!simResult)
  const ydsDisplay  = useCountUp(simResult?.seasonPassYds, 1200, show && !!simResult)
  const tdsDisplay  = useCountUp(simResult?.seasonTDs, 900, show && !!simResult)
  const careerYds       = useCountUp(career?.totalYds, 1400, show && !!career)
  const careerTDs       = useCountUp(career?.totalTDs, 1000, show && !!career)
  const rbCareerYds     = useCountUp(rbCareer?.totalRushYds, 1400, show && !!rbCareer)
  const rbCareerTDs     = useCountUp(rbCareer?.totalTDs, 1000, show && !!rbCareer)
  const legendCareerYds     = useCountUp(legendCareer?.totalYds, 1400, show && !!legendCareer)
  const legendCareerTDs     = useCountUp(legendCareer?.totalTDs, 1000, show && !!legendCareer)
  const rbLegendCareerYds   = useCountUp(rbLegendCareer?.totalRushYds, 1400, show && !!rbLegendCareer)
  const rbLegendCareerTDs   = useCountUp(rbLegendCareer?.totalTDs, 1000, show && !!rbLegendCareer)
  const wrCareerRecYds          = useCountUp(wrCareer?.totalRecYds, 1400, show && !!wrCareer)
  const wrCareerTDs             = useCountUp(wrCareer?.totalTDs, 1000, show && !!wrCareer)
  const wrCareerRecs            = useCountUp(wrCareer?.totalRecs, 1200, show && !!wrCareer)
  const wrLegendCareerRecYds    = useCountUp(wrLegendCareer?.totalRecYds, 1400, show && !!wrLegendCareer)
  const wrLegendCareerTDs       = useCountUp(wrLegendCareer?.totalTDs, 1000, show && !!wrLegendCareer)
  const wrLegendCareerRecs      = useCountUp(wrLegendCareer?.totalRecs, 1200, show && !!wrLegendCareer)
  const teCareerRecYds      = useCountUp(teCareer?.totalRecYds, 1400, show && !!teCareer)
  const teCareerTDs         = useCountUp(teCareer?.totalTDs, 1000, show && !!teCareer)
  const teCareerRecs        = useCountUp(teCareer?.totalRecs, 1200, show && !!teCareer)
  const teLegendCareerRecYds    = useCountUp(teLegendCareer?.totalRecYds, 1400, show && !!teLegendCareer)
  const teLegendCareerTDs       = useCountUp(teLegendCareer?.totalTDs, 1000, show && !!teLegendCareer)
  const teLegendCareerRecs      = useCountUp(teLegendCareer?.totalRecs, 1200, show && !!teLegendCareer)
  const dbCareerTackles     = useCountUp(dbCareer?.totalTackles, 1400, show && !!dbCareer)
  const dbCareerInts        = useCountUp(dbCareer?.totalInts, 1000, show && !!dbCareer)
  const dbCareerPbus        = useCountUp(dbCareer?.totalPbus, 1200, show && !!dbCareer)
  const dlCareerSacks       = useCountUp(dlCareer?.totalSacks, 1000, show && !!dlCareer)
  const dlCareerTfl         = useCountUp(dlCareer?.totalTfl, 1000, show && !!dlCareer)
  const dlCareerTackles     = useCountUp(dlCareer?.totalTackles, 1400, show && !!dlCareer)
  const dlCareerQbHits      = useCountUp(dlCareer?.totalQbHits, 1200, show && !!dlCareer)
  const dlLegendCareerSacks   = useCountUp(dlLegendCareer?.totalSacks, 1000, show && !!dlLegendCareer)
  const dlLegendCareerTfl     = useCountUp(dlLegendCareer?.totalTfl, 1000, show && !!dlLegendCareer)
  const dlLegendCareerTackles = useCountUp(dlLegendCareer?.totalTackles, 1400, show && !!dlLegendCareer)
  const dlLegendCareerQbHits  = useCountUp(dlLegendCareer?.totalQbHits, 1200, show && !!dlLegendCareer)
  const olCareerPancakes    = useCountUp(olCareer?.totalPancakes, 1400, show && !!olCareer)
  const olCareerSacks       = useCountUp(olCareer?.totalSacks, 1000, show && !!olCareer)
  const dbLegendCareerTackles = useCountUp(dbLegendCareer?.totalTackles, 1400, show && !!dbLegendCareer)
  const dbLegendCareerInts    = useCountUp(dbLegendCareer?.totalInts, 1000, show && !!dbLegendCareer)
  const dbLegendCareerPbus    = useCountUp(dbLegendCareer?.totalPbus, 1200, show && !!dbLegendCareer)

  const displayName = getUsername(user) || 'Guest'
  const initials    = getInitials(user)
  const since       = formatDate(user.created_at)

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut()
    onSignOut?.()
  }

  const handleSaveEmail = async (e) => {
    e.preventDefault()
    setEmailError(null)
    setEmailLoading(true)
    const error = await saveContactEmail(contactEmail)
    setEmailLoading(false)
    if (error) { setEmailError(error); return }
    setEmailOnFile(contactEmail.trim())
    setEmailSuccess(true)
    setShowEmailForm(false)
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwError(null)
    if (newPw.length < 6) { setPwError('Password must be at least 6 characters.'); return }
    if (newPw !== confirmPw) { setPwError('Passwords do not match.'); return }
    setPwLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPw })
    setPwLoading(false)
    if (error) { setPwError(/different from the old/i.test(error.message) ? 'Pick a password different from the old one.' : 'Couldn\'t change the password. Try again.'); return }
    setPwSuccess(true)
    setNewPw('')
    setConfirmPw('')
    setTimeout(() => { setPwSuccess(false); setShowPwForm(false) }, 2500)
  }

  return (
    <div className={`prf-page${APP_FIT ? ' pf2-fit' : ''}${folded ? ' pf2-folded' : ''}${IS_APP ? ' u2p' : ''}`}>
      {/* the old site's stadium backdrop; the new look keeps the app's own background, like every screen */}
      {!isBucket && !(IS_APP || APP_LOOK) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: '-20px', backgroundImage: "url('/footballbackground.webp')", backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(4px) brightness(0.12)' }} />
        </div>
      )}
      <div className="prf-col" style={!isBucket ? { position: 'relative', zIndex: 1 } : undefined}>

        {/* ── Top nav ── */}
        <div className="prf-top-nav">
          <button className="prf-top-back" onClick={onBack}>← Back to Build</button>
          <div className="prf-plus-wrap" ref={plusRef}>
            {(isPlus || CAN_SELL_PLUS) && (
              <button
                className={`prf-top-adfree${isPlus ? ' prf-top-adfree--on' : ''}`}
                onClick={isPlus ? undefined : (IS_APP || APP_LOOK) ? () => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'pro' })) : () => setPlusOpen(o => !o)}
                style={isPlus ? { cursor: 'default' } : undefined}
              >
                {isPlus ? 'Pro Active' : 'BAP Pro'}
              </button>
            )}
            {!isPlus && CAN_SELL_PLUS && plusOpen && (
              <div className="prf-plus-dropdown">
                <div className="wm-plus-body">
                  <div className="wm-plus-perks">+50% coins from every game, the Pro Vault, no ads, double daily coins, Pro badge on leaderboards</div>
                  {!isPlus ? (
                    <button
                      className="plus-subscribe-btn wm-plus-subscribe"
                      disabled={adFreeLoading}
                      onClick={() => { setPlusOpen(false); handleAdFree() }}
                    >
                      {adFreeLoading ? 'Redirecting…' : 'Subscribe — $4.99/mo'}
                    </button>
                  ) : (
                    <button
                      className="wm-plus-edit-btn"
                      onClick={() => { setPlusOpen(false); onOpenCustomModal?.() }}
                    >
                      <span><IconGear size="1em" className="ico-inline" /></span>
                      <span>Edit Custom Ratings</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* App look: player card with level, XP and spotlights (replaces the hero below) */}
        {/* the page's title bar (the dock's other screens' look): the eyebrow, the title, close to Home */}
        {/* (the app: the HUD holds the player, the coins and the menu key, so no title bar) */}
        {!IS_APP && APP_LOOK && (
          <header className="ag-screen-head prf-head">
            <div>
              <h1 className="ag-h1">Profile</h1>
            </div>
            {/* the app: settings and sound live here now (Home v2 has no gear, owner 12-15) */}
            {IS_APP && (
              <button className="ag-round-btn prf-settings-btn" onClick={() => window.dispatchEvent(new CustomEvent('bap:menu'))} aria-label="Settings and more">
                <IconGear size={20} />
              </button>
            )}
            <button className="ag-round-btn ovh-root-x" onClick={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'home' }))} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>
        )}
        {/* the card, and on a computer the sections as a side menu under it (owner 11-30: the card alone left the
            column far shorter than the sections beside it) */}
        {(IS_APP || APP_LOOK) && (
          <aside className="pf2-side">
            {IS_APP ? <Suspense fallback={<div className="u2p-card is-wait" />}><U2Card user={user} /></Suspense> : <AppCareerCard user={user} />}
            {V2 && (
              <nav className="pf2-sidenav" aria-label="Profile sections">
                {[['showcase', 'SHOWCASE'], ['career', 'CAREER'], ['pass', 'PASS'], ['friends', 'FRIENDS'], ['account', 'ACCOUNT']].map(([id, label]) => (
                  <button key={id} aria-current={pfTab === id ? 'page' : undefined} className={pfTab === id ? 'is-on' : ''} onClick={() => setPfTab(id)}><b>{label}</b></button>
                ))}
              </nav>
            )}
          </aside>
        )}

        {/* App look: the sections, a tab each (a real game's profile: the card up top, then tabs) */}
        {IS_APP && (
          <Suspense fallback={<div className="u2-tabs u2p-tabs" />}>
            <U2Tabs tabs={[['showcase', 'SHOWCASE'], ['career', 'CAREER'], ['pass', 'PASS'], ['friends', 'FRIENDS'], ['account', 'ACCOUNT']]} value={pfTab}
              onChange={id => { setPfTab(id); scrollRef.current?.scrollTo({ top: 0 }) }} />
          </Suspense>
        )}
        {V2 && !IS_APP && (
          <nav className="pf2-tabs" role="tablist" aria-label="Profile sections">
            {[['showcase', 'SHOWCASE'], ['career', 'CAREER'], ['pass', 'PASS'], ['friends', 'FRIENDS'], ['account', 'ACCOUNT']].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={pfTab === id} className={pfTab === id ? 'is-on' : ''} onClick={() => { if (!IS_APP) { setPfTab(id); return } if (pfTab === id) return; setPfTab(id); sfx('tap'); haptic('light'); scrollRef.current?.scrollTo({ top: 0 }) }}>
                {label}
                {IS_APP && pfTab === id && <motion.span layoutId="pf2-tab-line" className="hub-tab-line" transition={SPRING_LAYOUT} />}
              </button>
            ))}
          </nav>
        )}

        {/* app overhaul 12-02: on a phone the tab's content is the one region that scrolls under the card and tabs
            (profile-v2.css .pf2-scroll); scrolled down, the card folds to its name row */}
        <ScrollWrap on={APP_FIT} ref={scrollRef} onScroll={onSectionScroll}>
        {/* App look: the Builder Pass, a strip of tiers to scroll through */}
        {V2 && part('pass') && <PassStrip />}
        {/* App look: trophy case (hardware won, best build at each position) */}
        {IS_APP && part('showcase') && <Suspense fallback={null}><U2Cards /></Suspense>}
        {V2 && part('showcase') && <TrophyCase user={user} />}

        {/* App look: friends (tap one for their profile) */}
        {V2 && part('friends') && <FriendsSection user={user} isBucket={isBucket} />}
        {/* App look: the invite link (lib/referral.js; hidden until supabase/referrals.sql is run) */}
        {V2 && part('friends') && <InviteCoins name={getUsername(user) || 'Guest'} panel />}

        {/* ── Hero header ── */}
        <div className={`prf-hero ${show ? 'prf-hero-in' : ''}`}>
          <div className="prf-avatar-wrap">
            <div className="prf-avatar">
              {initials}
            </div>
            <div className="prf-avatar-ring" />
          </div>
          <div className="prf-identity">
            <div className="prf-name">{displayName}</div>
            {since && <div className="prf-since">Joined {since}</div>}
          </div>
        </div>

        {/* ── BAP Pro: what it gives, and Manage Subscription (billing is Stripe's portal) ── */}
        {isPlus && part('pass') && (
          <div className={`prf-card ag-pro-card ${show ? 'prf-card-in' : ''}`}>
            <div className="ag-pro-card-top">
              <span className="ag-pro-crown"><IconCrown size={24} /></span>
              <span className="ag-pro-card-id"><b>BAP PRO</b><small>Active</small></span>
            </div>
            <div className="ag-pro-card-body">+50% coins from every game, the Pro Vault, no ads, double daily coins, and the Pro role in Discord (with Discord linked).</div>
            <div className="ag-pro-card-btns">
              <button className="ag-btn ag-pro-cta" onClick={() => window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'shop:vault' }))}>PRO VAULT</button>
              <button className="ag-btn ag-btn--ghost" onClick={handleManageSubscription}>MANAGE SUBSCRIPTION</button>
            </div>
          </div>
        )}
        {/* a renewal that didn't go through: Pro is paused, the subscription is still there to fix or cancel */}
        {!isPlus && billingDue && part('pass') && (
          <div className={`prf-card ag-pro-card ${show ? 'prf-card-in' : ''}`}>
            <div className="ag-pro-card-top">
              <span className="ag-pro-crown"><IconCrown size={24} /></span>
              <span className="ag-pro-card-id"><b>BAP PRO</b><small>Paused, last payment declined</small></span>
            </div>
            <div className="ag-pro-card-body">Update the card to turn Pro back on, or cancel.</div>
            <div className="ag-pro-card-btns" style={{ gridTemplateColumns: '1fr' }}>
              <button className="ag-btn ag-pro-cta" onClick={handleManageSubscription}>MANAGE SUBSCRIPTION</button>
            </div>
          </div>
        )}

        {/* ── Career ── */}
        {part('career') && (() => {
          const allReady = !careerLoad && !rbCareerLoad && !wrCareerLoad && !teCareerLoad && !dbCareerLoad && !dlCareerLoad && !olCareerLoad && !rbLegendCareerLoad && !wrLegendCareerLoad && !teLegendCareerLoad && !dbLegendCareerLoad && !dlLegendCareerLoad && !bucketCareerLoad && !bucketAlltimeCareerLoad && !legendCareerLoad && !salaryCareerLoad
          const hasNFL    = career || rbCareer || wrCareer || teCareer || dbCareer || dlCareer || olCareer || legendCareer || rbLegendCareer || wrLegendCareer || teLegendCareer || dbLegendCareer || dlLegendCareer
          const hasBucket = !!bucketCareer || !!bucketAlltimeCareer
          const hasSalary = !!salaryCareer

          if (!allReady) return (
            <div className={`prf-card ${show ? 'prf-card-in' : ''}`}>
              <div className="prf-card-hd"><span className="prf-card-title">Career</span></div>
              <PrfSpinner />
            </div>
          )

          // (soccer, once it's live: its section loads its own seasons, so the switch always shows)
          if (!hasNFL && !hasBucket && !hasSalary && !SOCCER_LIVE && !BASEBALL_LIVE) return null

          // Show toggle whenever there's NFL data (bucket section shows empty state if no data yet)
          const showToggle = !!hasNFL || SOCCER_LIVE || BASEBALL_LIVE
          // the sport switch's buttons (soccer and baseball once they're live)
          const sportIds = ['nfl', 'bucket', ...(SOCCER_LIVE ? ['soccer'] : []), ...(BASEBALL_LIVE ? ['baseball'] : [])]
          const section = showToggle ? gameSection : (hasBucket ? 'bucket' : hasSalary ? 'salary' : 'nfl')

          // Combined across QB/RB/WR/TE/DB/DL classic (build-a-player only — bucket is
          // tracked entirely separately). Doesn't include best/worst build (the
          // attribute shapes don't combine) — same limitation the All-Time tabs
          // already have.
          const allParts = [career, rbCareer, wrCareer, teCareer, dbCareer, dlCareer, olCareer].filter(Boolean)
          const allCareer = allParts.length ? (() => {
            const totalWins    = allParts.reduce((s, c) => s + (c.totalWins ?? 0), 0)
            const totalLosses  = allParts.reduce((s, c) => s + (c.totalLosses ?? 0), 0)
            const count        = allParts.reduce((s, c) => s + (c.count ?? 0), 0)
            const totalOvr     = allParts.reduce((s, c) => s + (c.totalOvr ?? 0), 0)
            const rings        = allParts.reduce((s, c) => s + (c.rings ?? 0), 0)
            const playoffApps  = allParts.reduce((s, c) => s + (c.playoffApps ?? 0), 0)
            const totalGames   = totalWins + totalLosses
            return {
              count, totalWins, totalLosses, rings, playoffApps,
              winPct: totalGames > 0 ? ((totalWins / totalGames) * 100).toFixed(1) : '0.0',
              avgOVR: count > 0 ? (totalOvr / count).toFixed(1) : '0.0',
              mvps: mvpCounts.classic + mvpCounts.classicOpoy + mvpCounts.classicDpoy + (dlCareer?.dpoys ?? 0),
            }
          })() : null

          // NFL sub-tabs
          const NFL_TABS = [
            allCareer      ? { id: 'all',        label: 'All',         star: false } : null,
            career         ? { id: 'qb',         label: 'QB',          star: false } : null,
            rbCareer       ? { id: 'rb',         label: 'RB',          star: false } : null,
            wrCareer       ? { id: 'wr',         label: 'WR',          star: false } : null,
            teCareer       ? { id: 'te',         label: 'TE',          star: false } : null,
            dbCareer       ? { id: 'db',         label: 'DB',          star: false } : null,
            dlCareer       ? { id: 'dl',         label: 'DL',          star: false } : null,
            olCareer       ? { id: 'ol',         label: 'OL',          star: false } : null,
            legendCareer   ? { id: 'alltime-qb', label: 'All-Time QB', star: true  } : null,
            rbLegendCareer ? { id: 'alltime-rb', label: 'All-Time RB', star: true  } : null,
            wrLegendCareer ? { id: 'alltime-wr', label: 'All-Time WR', star: true  } : null,
            teLegendCareer ? { id: 'alltime-te', label: 'All-Time TE', star: true  } : null,
            dbLegendCareer ? { id: 'alltime-db', label: 'All-Time DB', star: true  } : null,
            dlLegendCareer ? { id: 'alltime-dl', label: 'All-Time DL', star: true  } : null,
          ].filter(Boolean)

          const activeNFL  = NFL_TABS.find(t => t.id === careerGame)?.id ?? NFL_TABS[0]?.id
          const dataMap    = { all: allCareer, qb: career, rb: rbCareer, wr: wrCareer, te: teCareer, db: dbCareer, dl: dlCareer, ol: olCareer, 'alltime-qb': legendCareer, 'alltime-rb': rbLegendCareer, 'alltime-wr': wrLegendCareer, 'alltime-te': teLegendCareer, 'alltime-db': dbLegendCareer, 'alltime-dl': dlLegendCareer }
          const nflData    = dataMap[activeNFL]
          const isAllView      = activeNFL === 'all'
          const isAlltimeView = activeNFL === 'alltime-qb' || activeNFL === 'alltime-rb' || activeNFL === 'alltime-wr' || activeNFL === 'alltime-te' || activeNFL === 'alltime-db' || activeNFL === 'alltime-dl'
          const isRBView      = activeNFL === 'rb' || activeNFL === 'alltime-rb'
          const isWRView      = activeNFL === 'wr' || activeNFL === 'alltime-wr'
          const isTEView      = activeNFL === 'te' || activeNFL === 'alltime-te'
          const isDBView      = activeNFL === 'db' || activeNFL === 'alltime-db'
          const isDLView      = activeNFL === 'dl' || activeNFL === 'alltime-dl'
          const isOLView      = activeNFL === 'ol'
          const positionAttrMap = isOLView ? OL_ATTR : isDLView ? DL_ATTR : isDBView ? DB_ATTR : isTEView ? TE_ATTR : isWRView ? WR_ATTR : isRBView ? RB_ATTR : ATTR

          return (
            <>
              {/* Top-level game switch */}
              {/* new look: the home screen's FOOTBALL / BASKETBALL switch */}
              {showToggle && (IS_APP || APP_LOOK) && (() => {
                // the sport switch (owner 11-30: remade): the sliding pill, one key a sport
                const tabs = [['nfl', 'FOOTBALL', IconFootball], ['bucket', 'BASKETBALL', IconBasketball], ...(SOCCER_LIVE ? [['soccer', 'SOCCER', IconSoccer]] : []), ...(BASEBALL_LIVE ? [['baseball', 'BASEBALL', IconBaseball]] : [])]
                const at = Math.max(0, tabs.findIndex(t => t[0] === section))
                return (
                  <div className="ag-seg prf-sw" role="tablist" aria-label="Sport" style={{ '--n': tabs.length, '--i': at }}>
                    <span className="ag-seg-pill prf-sw-pill" aria-hidden="true" />
                    {tabs.map(([id, label, Ico]) => (
                      <button key={id} role="tab" aria-selected={section === id} className={section === id ? 'is-on' : ''} onClick={() => setGameSection(id)}>
                        <Ico size={16} /><span>{label}</span>
                      </button>
                    ))}
                  </div>
                )
              })()}
              {showToggle && !(IS_APP || APP_LOOK) && (
                <div className={`prf-game-switch ${show ? 'prf-card-in' : ''}`}>
                  <button className={`prf-game-switch-btn${section === 'nfl' ? ' active' : ''}`} onClick={() => setGameSection('nfl')}>
                    <MiniPlayerLogo />
                  </button>
                  <button className={`prf-game-switch-btn${section === 'bucket' ? ' active' : ''}`} onClick={() => setGameSection('bucket')}>
                    <MiniBucketLogo />
                  </button>
                  {SOCCER_LIVE && (
                    <button className={`prf-game-switch-btn${section === 'soccer' ? ' active' : ''}`} onClick={() => setGameSection('soccer')} aria-label="Soccer">
                      <IconSoccer size={22} />
                    </button>
                  )}
                  {BASEBALL_LIVE && (
                    <button className={`prf-game-switch-btn${section === 'baseball' ? ' active' : ''}`} onClick={() => setGameSection('baseball')} aria-label="Baseball">
                      <IconBaseball size={22} />
                    </button>
                  )}
                </div>
              )}

              {/* (the app: football with no seasons yet showed nothing under the switch; basketball's own empty card, 12-18) */}
              {IS_APP && section === 'nfl' && !nflData && (
                <div className={`prf-card prf-card-empty ${show ? 'prf-card-in' : ''}`}>
                  <div className="prf-card-hd"><span className="prf-card-title">Career</span></div>
                  <div className="prf-empty-msg">No football seasons yet.</div>
                </div>
              )}

              {section === 'nfl' && nflData && (
                <>
                  {NFL_TABS.length > 1 && (
                    <div className={`prf-cgame-toggle ${show ? 'prf-card-in' : ''}`}>
                      {NFL_TABS.map(({ id, label, star }) => (
                        <button
                          key={id}
                          className={`prf-cgame-btn${activeNFL === id ? ' active' : ''}`}
                          onClick={() => setCareerGame(id)}
                        >
                          <div className="prf-cgame-icon-wrap">
                            <FootballIcon />
                            {star && <span className="prf-cgame-star">★</span>}
                          </div>
                          <span className="prf-cgame-label">{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={`prf-card${isAlltimeView ? ' prf-card-legend' : ''} ${show ? 'prf-card-in' : ''}`}>
                    <div className="prf-card-hd">
                      <span className={`prf-card-title${isAlltimeView ? ' prf-card-title-legend' : ''}`}>{isAlltimeView ? '★ ' : ''}Career</span>
                      <span className="prf-career-count">{nflData.count} season{nflData.count !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="prf-career-record">
                      <span className="pcr-w">{nflData.totalWins}</span>
                      <span className="pcr-sep">–</span>
                      <span className="pcr-l">{nflData.totalLosses}</span>
                      <span className="pcr-label">{isAlltimeView ? 'All-Time Record' : 'Career Record'}</span>
                    </div>
                    <div className="prf-career-grid">
                      {isAllView ? (
                        <>
                          <div className="pcg-cell pcg-cell-rings">
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.mvps}</div>
                            <div className="pcg-lbl">MVPs/POYs</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.count >= 20 ? nflData.avgOVR : '–'}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.count}</div>
                            <div className="pcg-lbl">Seasons Played</div>
                          </div>
                        </>
                      ) : isWRView ? (
                        <>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? wrLegendCareerRecs.toLocaleString() : '–') : (show ? wrCareerRecs.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Career Recs</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? wrLegendCareerRecYds.toLocaleString() : '–') : (show ? wrCareerRecYds.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Rec Yards</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? wrLegendCareerTDs : '–') : (show ? wrCareerTDs : '–')}</div>
                            <div className="pcg-lbl">Rec TDs</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className={`pcg-cell pcg-cell-rings${isAlltimeView ? ' pcg-cell-rings--legend' : ''}`}>
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      ) : isTEView ? (
                        <>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? teLegendCareerRecs.toLocaleString() : '–') : (show ? teCareerRecs.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Career Recs</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? teLegendCareerRecYds.toLocaleString() : '–') : (show ? teCareerRecYds.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Rec Yards</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? (show ? teLegendCareerTDs : '–') : (show ? teCareerTDs : '–')}</div>
                            <div className="pcg-lbl">Rec TDs</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className={`pcg-cell pcg-cell-rings${isAlltimeView ? ' pcg-cell-rings--legend' : ''}`}>
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      ) : isOLView ? (
                        <>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.allPros}</div>
                            <div className="pcg-lbl">All-Pros</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{show ? olCareerPancakes.toLocaleString() : '–'}</div>
                            <div className="pcg-lbl">Career Pancakes</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{show ? olCareerSacks.toLocaleString() : '–'}</div>
                            <div className="pcg-lbl">Sacks Allowed</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.count > 0 ? (nflData.totalSacks / nflData.count).toFixed(1) : '–'}</div>
                            <div className="pcg-lbl">Sacks / Season</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className="pcg-cell pcg-cell-rings">
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      ) : isDLView ? (
                        <>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.dpoys}</div>
                            <div className="pcg-lbl">DPOYs</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dlLegendCareerSacks.toLocaleString() : '–') : (show ? dlCareerSacks.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Career Sacks</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dlLegendCareerTfl.toLocaleString() : '–') : (show ? dlCareerTfl.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">TFL</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dlLegendCareerTackles.toLocaleString() : '–') : (show ? dlCareerTackles.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Tackles</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dlLegendCareerQbHits.toLocaleString() : '–') : (show ? dlCareerQbHits.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">QB Hits</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.count > 0 ? (nflData.totalSacks / nflData.count).toFixed(1) : '–'}</div>
                            <div className="pcg-lbl">Sacks / Season</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className="pcg-cell pcg-cell-rings">
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      ) : isDBView ? (
                        <>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isAlltimeView ? mvpCounts.alltimeDpoy : mvpCounts.classicDpoy}</div>
                            <div className="pcg-lbl">DPOYs</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dbLegendCareerTackles.toLocaleString() : '–') : (show ? dbCareerTackles.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">Career Tackles</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dbLegendCareerInts.toLocaleString() : '–') : (show ? dbCareerInts.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">INTs</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{isAlltimeView ? (show ? dbLegendCareerPbus.toLocaleString() : '–') : (show ? dbCareerPbus.toLocaleString() : '–')}</div>
                            <div className="pcg-lbl">PBUs</div>
                          </div>
                          <div className="pcg-cell">
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className="pcg-cell pcg-cell-rings">
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{isRBView ? (isAlltimeView ? mvpCounts.alltimeOpoy : mvpCounts.classicOpoy) : isAlltimeView ? mvpCounts.alltime : mvpCounts.classic}</div>
                            <div className="pcg-lbl">{isRBView ? 'OPOYs' : 'MVPs'}</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.playoffApps}</div>
                            <div className="pcg-lbl">Playoff Apps</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.winPct}%</div>
                            <div className="pcg-lbl">Win %</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">
                              {show ? (activeNFL === 'rb' ? rbCareerYds.toLocaleString() : activeNFL === 'alltime-qb' ? legendCareerYds.toLocaleString() : activeNFL === 'alltime-rb' ? rbLegendCareerYds.toLocaleString() : careerYds.toLocaleString()) : '–'}
                            </div>
                            <div className="pcg-lbl">{isRBView ? 'Rush Yards' : 'Career Yards'}</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{show ? (activeNFL === 'rb' ? rbCareerTDs : activeNFL === 'alltime-qb' ? legendCareerTDs : activeNFL === 'alltime-rb' ? rbLegendCareerTDs : careerTDs) : '–'}</div>
                            <div className="pcg-lbl">Career TDs</div>
                          </div>
                          <div className={`pcg-cell${isAlltimeView ? ' pcg-cell-legend' : ''}`}>
                            <div className="pcg-val">{nflData.avgOVR}</div>
                            <div className="pcg-lbl">Avg OVR</div>
                          </div>
                          <div className={`pcg-cell pcg-cell-rings${isAlltimeView ? ' pcg-cell-rings--legend' : ''}`}>
                            <div className="pcg-val pcg-val-rings">{nflData.rings}</div>
                            <div className="pcg-lbl pcg-lbl-rings">Rings</div>
                          </div>
                        </>
                      )}
                    </div>
                    {nflData.best && (
                      <div className="prf-best-season">
                        <span className="pbs-lbl">{isAlltimeView ? 'Best All-Time Season' : 'Best Season'}</span>
                        <span className="pbs-val">
                          {nflData.best.wins}–{nflData.best.losses} ·{' '}
                          {isOLView
                            ? `${nflData.best.season_pass_yds ?? 0} pancakes, ${nflData.best.season_tds ?? 0} sack${nflData.best.season_tds === 1 ? '' : 's'} allowed`
                            : isDLView
                            ? `${nflData.best.season_tds ?? 0} sack${nflData.best.season_tds === 1 ? '' : 's'}, ${nflData.best.season_ints ?? 0} TFL, ${nflData.best.season_pass_yds ?? 0} tackles`
                            : isDBView
                            ? `${(nflData.best.season_pass_yds ?? 0).toLocaleString()} tackles${nflData.best.season_tds ? `, ${nflData.best.season_tds} INT` : ''}${nflData.best.season_ints ? `, ${nflData.best.season_ints} PBU` : ''}`
                            : (isWRView || isTEView)
                              ? `${nflData.best.season_tds} TD, ${(nflData.best.season_pass_yds ?? 0).toLocaleString()} rec yds${nflData.best.season_ints ? `, ${nflData.best.season_ints} rec` : ''}`
                              : `${nflData.best.season_tds} TD, ${(nflData.best.season_pass_yds ?? 0).toLocaleString()} ${isRBView ? 'rush yds' : 'yds'}`
                          }
                        </span>
                      </div>
                    )}
                    {!isAlltimeView && (nflData.bestBuild || nflData.worstBuild) && (
                      <div className="prf-build-extremes">
                        {[
                          nflData.bestBuild && { data: nflData.bestBuild, type: 'best', label: 'Best Build' },
                          nflData.worstBuild && nflData.worstBuild.ovr !== nflData.bestBuild?.ovr && { data: nflData.worstBuild, type: 'worst', label: 'Worst Build' },
                        ].filter(Boolean).map(({ data: bd, type, label }) => (
                          <div key={type} className={`prf-build-extreme prf-build-extreme--${type}`}>
                            <div className="pbe-header">
                              <span className="pbe-label">{label}</span>
                              <span className="pbe-ovr">{bd.ovr} OVR</span>
                              {bd.archetype && <span className="pbe-arch">{bd.archetype}</span>}
                            </div>
                            <div className="pbe-slots">
                              {Object.entries(bd.build).map(([slot, d]) => (
                                <div key={slot} className="pbe-slot-row">
                                  <span className="pbe-slot-attr">{(isWRView || isTEView) && slot === 'size' ? 'SIZE' : positionAttrMap[slot]?.shortLabel ?? slot}</span>
                                  <span className="pbe-slot-qb">{slotName(d)}</span>
                                  <span className="pbe-slot-grade" style={{ background: gradeColor(d.val), color: '#111111' }}>{valToGrade(d.val)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {section === 'soccer' && SOCCER_LIVE && <SoccerCareer user={user} show={show} />}
              {section === 'baseball' && BASEBALL_LIVE && <BaseballCareer user={user} show={show} />}

              {section === 'bucket' && (() => {
                const isAlltimeBucket   = bucketCareerMode === 'alltime'
                const activeBucketCareer = isAlltimeBucket ? bucketAlltimeCareer : bucketCareer
                const activeRingSeasons  = isAlltimeBucket ? bucketAlltimeRingSeasons : bucketRingSeasons
                return (
                  <>
                    {/* Classic / All-Time sub-toggle */}
                    {(bucketCareer || bucketAlltimeCareer) && (
                      <div className={`prf-cgame-toggle ${show ? 'prf-card-in' : ''}`}>
                        <button
                          className={`prf-cgame-btn${!isAlltimeBucket ? ' active' : ''}`}
                          onClick={() => { setBucketCareerMode('classic'); setShowRings(false) }}
                        >
                          <div className="prf-cgame-icon-wrap"><BballIcon /></div>
                          <span className="prf-cgame-label">Current</span>
                        </button>
                        <button
                          className={`prf-cgame-btn${isAlltimeBucket ? ' active' : ''}`}
                          onClick={() => { setBucketCareerMode('alltime'); setShowRings(false) }}
                        >
                          <div className="prf-cgame-icon-wrap">
                            <BballIcon />
                            <span className="prf-cgame-star">★</span>
                          </div>
                          <span className="prf-cgame-label">All-Time</span>
                        </button>
                      </div>
                    )}

                    {/* Empty state */}
                    {!activeBucketCareer && (
                      <div className={`prf-card prf-card-empty ${show ? 'prf-card-in' : ''}`}>
                        <div className="prf-card-hd"><span className="prf-card-title">Career</span></div>
                        <div className="prf-empty-msg">No {isAlltimeBucket ? 'All-Time' : 'Current'} Build-A-Bucket seasons yet.</div>
                      </div>
                    )}

                    {/* Career card */}
                    {activeBucketCareer && (
                      <div className={`prf-card${isAlltimeBucket ? ' prf-card-legend' : ''} ${show ? 'prf-card-in' : ''}`}>
                        <div className="prf-card-hd">
                          <span className={`prf-card-title${isAlltimeBucket ? ' prf-card-title-legend' : ''}`}>{isAlltimeBucket ? '★ ' : ''}Career</span>
                          <span className="prf-career-count">{activeBucketCareer.count} season{activeBucketCareer.count !== 1 ? 's' : ''}</span>
                        </div>
                        <div className="prf-career-record">
                          <span className="pcr-w">{activeBucketCareer.totalWins}</span>
                          <span className="pcr-sep">–</span>
                          <span className="pcr-l">{activeBucketCareer.totalLosses}</span>
                          <span className="pcr-label">{isAlltimeBucket ? 'All-Time Record' : 'Career Record'}</span>
                        </div>
                        <div className="prf-career-grid">
                          <div className={`pcg-cell pcg-cell-rings${showRings ? ' open' : ''}`}>
                            <button
                              className={`pcg-cell-rings-btn${showRings ? ' open' : ''}`}
                              onClick={() => setShowRings(v => !v)}
                              disabled={activeBucketCareer.rings === 0}
                            >
                              <div className="pcg-val pcg-val-rings">{activeBucketCareer.rings}</div>
                              <div className="pcg-lbl pcg-lbl-rings">
                                Rings
                                {activeBucketCareer.rings > 0 && (
                                  <span className="pcg-rings-view-row">
                                    <span className="pcg-rings-view-lbl">VIEW</span>
                                    <svg className="pcg-rings-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="6 9 12 15 18 9"/>
                                    </svg>
                                  </span>
                                )}
                              </div>
                            </button>
                            {showRings && activeRingSeasons.length > 0 && (
                              <div className="prf-ring-dropdown">
                                {activeRingSeasons.map((s, i) => {
                                  const enriched = enrichBucketBuild(s.build)
                                  const ringTeam = NBA_TEAM_MAP[s.team_short] ?? null
                                  return (
                                    <div key={i} className="prf-ring-season">
                                      <BucketModelFigure build={enriched} team={ringTeam} className="prs-figure-model" headYOffset={5} />
                                      <div className="prs-info">
                                        <div className="prs-header">
                                          <span className="prs-ring"><IconTrophy size="1em" className="ico-inline ico-gold" /></span>
                                          {ringTeam && <img src={`/logos/nba/${ringTeam.short}.png`} alt={ringTeam.short} className="prs-team-logo" />}
                                          <span className="prs-arch">{s.archetype ?? 'Champion'}</span>
                                          <span className="prs-ovr">{s.ovr} OVR</span>
                                        </div>
                                        {s.finals_opp && s.finals_series ? (
                                          <div className="prs-finals-row">
                                            <img src={`/logos/nba/${s.finals_opp}.png`} alt={s.finals_opp} className="prs-finals-logo" />
                                            <span className="prs-finals-score">{s.finals_series}</span>
                                            <img src={`/logos/nba/${s.team_short}.png`} alt={s.team_short} className="prs-finals-logo" />
                                          </div>
                                        ) : (
                                          <div className="prs-record">{s.wins}–{s.losses}</div>
                                        )}
                                        <div className="prs-stats">
                                          {s.ppg != null && <span>{(+s.ppg).toFixed(1)} PPG</span>}
                                          {s.rpg != null && <span>{(+s.rpg).toFixed(1)} RPG</span>}
                                          {s.apg != null && <span>{(+s.apg).toFixed(1)} APG</span>}
                                          {s.spg != null && <span>{(+s.spg).toFixed(1)} SPG</span>}
                                          {s.bpg != null && <span>{(+s.bpg).toFixed(1)} BPG</span>}
                                        </div>
                                        {(s.mvp === true || s.dpoy === true) && (
                                          <div className="prs-awards">
                                            {s.mvp  === true && <span className="prs-award prs-award--mvp">MVP</span>}
                                            {s.dpoy === true && <span className="prs-award prs-award--dpoy">DPOY</span>}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.mvps}</div><div className="pcg-lbl">MVPs</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.dpoys}</div><div className="pcg-lbl">DPOYs</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.winPct}%</div><div className="pcg-lbl">Win %</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.avgPPG}</div><div className="pcg-lbl">Avg PPG</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.avgOVR}</div><div className="pcg-lbl">Avg OVR</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{activeBucketCareer.count}</div><div className="pcg-lbl">Seasons</div></div>
                        </div>

                        {activeBucketCareer.bestGoatRank && activeBucketCareer.bestGoatSeason && (() => {
                          const s = activeBucketCareer.bestGoatSeason
                          const rank = activeBucketCareer.bestGoatRank
                          return (
                            <div className={`prf-goat-entry${rank <= 10 ? ' pge--elite' : rank <= 25 ? ' pge--great' : ''}`}>
                              <div className="pge-left">
                                <div className="pge-rank">#{rank}</div>
                                <div className="pge-sublbl">Best GOAT Rank</div>
                              </div>
                              <div className="pge-right">
                                <div className="pge-season-line">
                                  <span className="pge-record">{s.wins}–{s.losses}</span>
                                  {s.ovr && <span className="pge-ovr">{s.ovr} OVR</span>}
                                </div>
                                <div className="pge-accolades">
                                  {s.champion && <span className="pge-badge pge-badge--ring"><IconTrophy size="1em" className="ico-inline ico-gold" /> Champion</span>}
                                  {s.mvp === true && <span className="pge-badge pge-badge--mvp">MVP</span>}
                                  {s.dpoy === true && <span className="pge-badge pge-badge--dpoy">DPOY</span>}
                                </div>
                              </div>
                            </div>
                          )
                        })()}

                        {activeBucketCareer.best && (
                          <div className="prf-best-season">
                            <span className="pbs-lbl">{isAlltimeBucket ? 'Best All-Time Season' : 'Best Season'}</span>
                            <span className="pbs-val">{activeBucketCareer.best.wins}–{activeBucketCareer.best.losses}{activeBucketCareer.best.ppg ? `, ${activeBucketCareer.best.ppg.toFixed(1)} PPG` : ''}</span>
                          </div>
                        )}
                        {(activeBucketCareer.bestBuild || activeBucketCareer.worstBuild) && (
                          <div className="prf-build-extremes">
                            {[
                              activeBucketCareer.bestBuild  && { data: activeBucketCareer.bestBuild,  type: 'best',  label: 'Best Build' },
                              activeBucketCareer.worstBuild && activeBucketCareer.worstBuild.ovr !== activeBucketCareer.bestBuild?.ovr && { data: activeBucketCareer.worstBuild, type: 'worst', label: 'Worst Build' },
                            ].filter(Boolean).map(({ data: bd, type, label }) => (
                              <div key={type} className={`prf-build-extreme prf-build-extreme--${type}`}>
                                <div className="pbe-header">
                                  <span className="pbe-label">{label}</span>
                                  <span className="pbe-ovr">{bd.ovr} OVR</span>
                                  {bd.archetype && <span className="pbe-arch">{bd.archetype}</span>}
                                </div>
                                <div className="pbe-slots">
                                  {Object.entries(bd.build).map(([slot, d]) => {
                                    const meta = BUCKET_ATTR[slot]
                                    return (
                                      <div key={slot} className="pbe-slot-row">
                                        <span className="pbe-slot-attr">{meta?.shortLabel ?? slot}</span>
                                        <span className="pbe-slot-qb">{slotName(d)}</span>
                                        <span className="pbe-slot-grade" style={{ background: gradeColor(d.val), color: '#111111' }}>{valToGrade(d.val)}</span>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Salary career — classic only */}
                    {!isAlltimeBucket && !salaryCareer && hasSalary && (
                      <div className={`prf-card prf-card-empty ${show ? 'prf-card-in' : ''}`}>
                        <div className="prf-card-hd"><span className="prf-card-title">Salary Career</span></div>
                        <div className="prf-empty-msg">No Salary Cap plays yet</div>
                      </div>
                    )}
                    {!isAlltimeBucket && salaryCareer && (
                      <div className={`prf-card ${show ? 'prf-card-in' : ''}`}>
                        <div className="prf-card-hd">
                          <span className="prf-card-title">Salary Career</span>
                          <span className="prf-career-count">{salaryCareer.count} play{salaryCareer.count !== 1 ? 's' : ''}</span>
                        </div>
                        <div className="prf-career-grid">
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.best.overall_score ?? '–'}</div><div className="pcg-lbl">Best Score</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.avgScore}</div><div className="pcg-lbl">Avg Score</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.avgPPG}</div><div className="pcg-lbl">Avg PPG</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.avgRPG}</div><div className="pcg-lbl">Avg RPG</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.avgAPG}</div><div className="pcg-lbl">Avg APG</div></div>
                          <div className="pcg-cell"><div className="pcg-val">{salaryCareer.count}</div><div className="pcg-lbl">Days Played</div></div>
                        </div>
                        {salaryCareer.best && (
                          <div className="prf-best-season">
                            <span className="pbs-lbl">Best Day</span>
                            <span className="pbs-val">
                              {/^\d{4}-\d{2}-\d{2}$/.test(salaryCareer.best.date_str ?? '') ? new Date(`${salaryCareer.best.date_str}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : salaryCareer.best.date_str}
                              {salaryCareer.best.overall_score != null && `, ${salaryCareer.best.overall_score} pts`}
                              {salaryCareer.best.ppg != null && `, ${(+salaryCareer.best.ppg).toFixed(1)} PPG`}
                              {salaryCareer.best.budget_used != null && `, $${salaryCareer.best.budget_used}M used`}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )
              })()}
            </>
          )
        })()}

        {/* ── Actions ── */}
        {part('account') && <div className={`prf-actions ${show ? 'prf-card-in' : ''}`}>
          <ChangeUsername user={user} />
          {!showEmailForm ? (
            <>
              {!emailOnFile && (
                <div className="prf-email-hint">Used to reset a forgotten password. Kept private.</div>
              )}
              <button className="prf-changepw-btn" onClick={() => { setShowEmailForm(true); setEmailError(null); setEmailSuccess(false) }}>
                {emailOnFile ? 'Update Email' : 'Add Email'}
              </button>
            </>
          ) : (
            <form className="prf-changepw-form" onSubmit={handleSaveEmail}>
              {!emailOnFile && (
                <div className="prf-email-hint">Used for password resets and occasional game updates.</div>
              )}
              <input
                className="auth-input"
                type="email"
                placeholder="you@example.com"
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                required
                autoComplete="email"
              />
              {emailError && <div className="auth-error">{emailError}</div>}
              <div className="prf-changepw-btns">
                <button type="submit" className="prf-changepw-btn" disabled={emailLoading}>{emailLoading ? 'Saving…' : 'Save Email'}</button>
                <button type="button" className="prf-changepw-cancel" onClick={() => { setShowEmailForm(false); setEmailError(null) }}>Cancel</button>
              </div>
            </form>
          )}
          {emailSuccess && <div className="prf-pw-success">Email saved.</div>}
          {!IS_APP && <AdConsentToggle user={user} />}
          {!showPwForm ? (
            <button className="prf-changepw-btn" onClick={() => { setShowPwForm(true); setPwError(null); setPwSuccess(false) }}>Change Password</button>
          ) : (
            <form className="prf-changepw-form" onSubmit={handleChangePassword}>
              <input
                className="auth-input"
                type="password"
                placeholder="New password"
                value={newPw}
                onChange={e => setNewPw(e.target.value)}
                minLength={6}
                required
                autoComplete="new-password"
              />
              <input
                className="auth-input"
                type="password"
                placeholder="Confirm new password"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                minLength={6}
                required
                autoComplete="new-password"
              />
              {pwError && <div className="auth-error">{pwError}</div>}
              {pwSuccess && <div className="prf-pw-success">Password updated.</div>}
              <div className="prf-changepw-btns">
                <button type="submit" className="prf-changepw-btn" disabled={pwLoading}>{pwLoading ? 'Saving…' : 'Save Password'}</button>
                <button type="button" className="prf-changepw-cancel" onClick={() => { setShowPwForm(false); setPwError(null); setNewPw(''); setConfirmPw('') }}>Cancel</button>
              </div>
            </form>
          )}
          <ConnectDiscord user={user} />
          <button className="prf-signout-btn" onClick={handleSignOut}>Sign Out</button>
          <DeleteAccount onDeleted={() => onSignOut?.()} />
        </div>}
        {APP_FIT && <ScreenFooter sport={isBucket ? 'bucket' : isSoccer ? 'soccer' : 'nfl'} />}
        </ScrollWrap>

      </div>

      {!APP_FIT && <ScreenFooter sport={isBucket ? 'bucket' : isSoccer ? 'soccer' : 'nfl'} />}
    </div>
  )
}
