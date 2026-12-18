import { useCallback, useEffect, useRef, useState } from 'react'
import { SkRows } from './Skeleton'
import { noPhotoName } from '../../lib/noPhoto'
import { createPortal } from 'react-dom'
import { useProgress, tierFor, tierIndex } from '../../lib/progress'
import { loadHardware, loadBestBuilds, loadTrophySeasons, seasonPos, modeName, seasonAwards, seasonDate, seasonRecord } from '../../lib/trophies'
import { sfx, haptic } from '../../lib/juice'
import { TrophyArt, TrophyDefs } from './TrophyArt'
import { GoatShowcase } from './GoatTrophy'
import GoatBadge from './GoatBadge'
import { IconClose, IconFootball, IconBasketball, IconSoccer, IconBaseball, IconRing, IconCaret } from './icons'
import { HEADSHOT_BASE, nflHeadshot, valToGrade } from '../../utils/simulation'
import HEADSHOTS from '../../data/headshots.json'
import NBA_HEADSHOTS from '../../data/nba-headshots.json'
import { ATTR } from '../../data/qbs'
import { RB_ATTR } from '../../data/rbs'
import { WR_ATTR } from '../../data/wrs'
import { TE_ATTR } from '../../data/tes'
import { DB_ATTR } from '../../data/dbs'
import { DL_ATTR } from '../../data/dls'
import { LB_ATTR, LB_LIVE } from '../../data/lbs'
import { OL_ATTR, OL_LIVE } from '../../data/ols'
import { K_ATTR, K_LIVE } from '../../data/ks'
import { BUCKET_ATTR } from '../../data/nba-attrs'
import { SOCCER_ATTR } from '../../data/soccer-attrs'
import { SOCCER_LIVE } from '../../lib/soccerLive'
import { BASEBALL_LIVE } from '../../lib/baseballLive'
import { MLB_ATTR } from '../../data/mlb-attrs'
import { loadBaseballFaces, baseballFace } from '../../lib/baseballFaces'
import './trophy-case.css'
import { spectrumColor } from '../../lib/gradeColors'

// Profile → Trophy Case: the player's real hardware on lit shelves (seasons: rings,
// perfect seasons, the 90+ club; awards: MVP, OPOY, DPOY, All-Pro; live: online tier,
// Compete, Squad Builder, Blacktop), and the top-OVR saved season at each position.
// Tap a trophy or a build for the stats behind it.
// Saved seasons and award counters: lib/trophies.js. Live modes: lib/progress.js stats.

const TIER_GEM = { Rookie: '#9aa7a0', Starter: '#6FD23C', Pro: '#60a5fa', 'All-Star': '#a78bfa', MVP: '#fb923c', Legend: '#f5dc8a' }
const ACCENT = 'var(--ag-a1, #00C28A)'
const ATTRS = { qb: ATTR, rb: RB_ATTR, wr: WR_ATTR, te: TE_ATTR, db: DB_ATTR, dl: DL_ATTR, lb: LB_ATTR, ol: OL_ATTR, k: K_ATTR, guard: BUCKET_ATTR, big: BUCKET_ATTR, st: SOCCER_ATTR, bat: MLB_ATTR, pit: MLB_ATTR }
const SPORT_TINT = { nfl: 'var(--fb-green)', bucket: '#fb923c', soccer: '#e6e6e6', baseball: '#ef5a6c' }   // (baseball: its stitch red, lightened to read as words)

const n0 = v => (Number.isFinite(v) ? v : 0)
const fmt = v => n0(v).toLocaleString()

// The online tier lights at Starter: every rating starts in Rookie
const TIER_LIT = 900

// (a soccer award the account counted with no saved season behind it)
const SOCCER_OFF_FILE = 'Counted on your account. The season itself wasn\'t kept on file.'

// The three shelves. Each trophy: its count (n), one line on how it's won, and the
// stat rows behind it (facts: [label, value]; live ones show even before it's won).
// Seasons and awards: lib/trophies.js. Live: this device's progress stats.
function shelves(h, st, ach) {
  const on = st.online || {}
  const best = n0(on.best) || 800
  const tier = tierFor(best)[1]
  const cp = st.compete || {}
  const b2 = st.bt2 || {}, b1 = st.bt1 || {}
  const bt = { w: n0(st.btWins) + n0(b2.wins) + n0(b1.wins), g: n0(st.btGames) + n0(b2.games) + n0(b1.games), mvp: n0(st.btMvp) + n0(b2.mvp) + n0(b1.mvp) }
  const first = id => (ach?.[id] ? [['First', seasonDate(new Date(ach[id]).toISOString())]] : [])
  const bySport = a => [['Football', a.football], ['Basketball', a.bucket], ['Soccer', a.soccer], ['Baseball', a.baseball]].filter(([, v]) => v > 0).map(([k, v]) => [k, fmt(v)])
  const boot = h.boot || { total: 0, current: 0, alltime: 0 }, ballon = h.ballon || { total: 0, bdor: 0, gball: 0 }
  // soccer's: the saved seasons, or the account's own count of them when it holds more (progress.js stats
  // soccerBoots / soccerBallons follow the account; a season the database didn't take is still counted there)
  const sBoot = Math.max(boot.total, n0(st.soccerBoots)), sBallon = Math.max(ballon.total, n0(st.soccerBallons))
  const offFile = (n, ach1) => (n > 0 ? [['Not on file', fmt(n)], ...first(ach1)] : [])
  // (soccer's titles the same way: World Cups since launch, Champions League titles since 11-28)
  const sRingsOff = Math.max(0, n0(st.worldCups) + n0(st.soccerUcl) - n0(h.rings.soccer))
  const rings = { ...h.rings, soccer: n0(h.rings.soccer) + sRingsOff, total: h.rings.total + sRingsOff }
  const bb = h.baseball || { ws: 0, wsAt: 0, mvp: 0, cy: 0, ss: 0, gg: 0 }
  const sports = ['football', 'basketball', ...(SOCCER_LIVE ? ['soccer'] : []), ...(BASEBALL_LIVE ? ['baseball'] : [])]
  const ringLine = `Win the title. ${sports.slice(0, -1).join(', ')} or ${sports[sports.length - 1]}.`.replace('. f', '. F')
  return [
    { id: 'seasons', label: 'SEASONS', items: [
      { id: 'rings', art: 'rings', gem: ACCENT, label: 'RINGS', title: 'Rings', n: rings.total, rows: true,
        unlisted: sRingsOff, unlistedNote: SOCCER_OFF_FILE, line: ringLine, facts: bySport(rings) },
      { id: 'perfect', art: 'perfect', gem: ACCENT, label: 'PERFECT', title: 'Perfect Seasons', n: h.perfect, rows: true,
        line: 'Go unbeaten in the regular season.' },
      { id: 'ovr90', art: h.ovr95 > 0 ? 'ovr95' : 'ovr90', gem: ACCENT, label: '90+ CLUB', title: '90+ Club', n: h.ovr90, rows: true,
        line: 'Play a season with a 90+ OVR build.',
        facts: [['90 to 94', fmt(h.ovr90 - h.ovr95)], ['95+', fmt(h.ovr95)]] },
    ] },
    { id: 'awards', label: 'AWARDS', items: [
      { id: 'mvp', art: 'mvp', label: 'MVP', title: 'MVP', n: h.mvp.total, rows: true, unlisted: h.mvp.unlisted,
        line: 'League MVP. QB in football, any build in basketball.', facts: bySport(h.mvp) },
      { id: 'opoy', art: 'opoy', label: 'OPOY', title: 'Offensive POY', n: h.opoy.total, rows: true, unlisted: h.opoy.unlisted,
        line: 'Top offensive season at RB, WR or TE.' },
      { id: 'dpoy', art: 'dpoy', label: 'DPOY', title: 'Defensive POY', n: h.dpoy.total, rows: true, unlisted: h.dpoy.unlisted,
        line: LB_LIVE ? 'Top defender. DB, DL or LB in football, any build in basketball.' : 'Top defender. DB or DL in football, any build in basketball.', facts: bySport(h.dpoy) },
      // (OL is hidden until OL_LIVE: the shelf shows only to someone who made All-Pro in the old OL mode)
      ...(OL_LIVE || h.allpro > 0 ? [{ id: 'allpro', art: 'allpro', label: 'ALL-PRO', title: 'All-Pro', n: h.allpro, rows: true,
        line: K_LIVE ? 'Make First-Team All-Pro at OL or K.' : 'Make First-Team All-Pro at OL.' }] : []),
      // soccer's (SOCCER_LIVE: lib/soccerLive.js)
      ...(SOCCER_LIVE || sBoot > 0 ? [{ id: 'boot', art: 'boot', label: 'GOLDEN BOOT', title: 'Golden Boot', n: sBoot, rows: true,
        unlisted: sBoot - boot.total, unlistedNote: SOCCER_OFF_FILE,
        line: 'Finish as top scorer in your league, or at the World Cup.',
        facts: [...[['Champions League', fmt(boot.current)], ['World Cup', fmt(boot.alltime)]].filter(([, v]) => v !== '0'), ...offFile(sBoot - boot.total, 'boot1')] }] : []),
      ...(SOCCER_LIVE || sBallon > 0 ? [{ id: 'ballon', art: 'ballon', label: 'BALLON D\'OR', title: 'Ballon d\'Or', n: sBallon, rows: true,
        unlisted: sBallon - ballon.total, unlistedNote: SOCCER_OFF_FILE,
        line: 'Win the Ballon d\'Or with a club season, or the Golden Ball at the World Cup.',
        facts: [...[['Ballon d\'Or', fmt(ballon.bdor)], ['Golden Ball', fmt(ballon.gball)]].filter(([, v]) => v !== '0'), ...offFile(sBallon - ballon.total, 'ballon1')] }] : []),
    ] },
    // baseball's own shelf (BASEBALL_LIVE: lib/baseballLive.js; shown to anyone who has won one either way)
    ...(BASEBALL_LIVE || bb.ws + bb.mvp + bb.cy + bb.ss + bb.gg > 0 ? [{ id: 'baseball', label: 'BASEBALL', items: [
      { id: 'ws', art: 'ws', label: 'WS TITLES', title: 'World Series', n: bb.ws, rows: true,
        line: 'Win the World Series, as a batter or a pitcher.',
        facts: [['Current', fmt(bb.ws - bb.wsAt)], ['All-Time', fmt(bb.wsAt)]].filter(([, v]) => v !== '0') },
      { id: 'bbmvp', art: 'bbmvp', label: 'MVP', title: 'MVP', n: bb.mvp, rows: true,
        line: 'Win the league MVP. Usually a hitter, now and then an ace.' },
      { id: 'cy', art: 'cy', label: 'CY YOUNG', title: 'Cy Young Award', n: bb.cy, rows: true,
        line: 'Win it as the best pitcher in the league.' },
      { id: 'ss', art: 'slugger', label: 'SLUGGER', title: 'Silver Slugger', n: bb.ss, rows: true,
        line: 'Win it as the best hitter at the position in the league.' },
      { id: 'gg', art: 'glove', label: 'GOLD GLOVE', title: 'Gold Glove', n: bb.gg, rows: true,
        line: 'Win it as the best fielder at the position in the league.' },
    ] }] : []),
    { id: 'live', label: 'LIVE', live: true, items: [
      { id: 'tier', art: 'tier', gem: TIER_GEM[tier], tier: tierIndex(best), label: 'TIER', title: 'Online Tier', n: best >= TIER_LIT ? 1 : 0, word: tier.toUpperCase(),
        line: 'Best online tier. Starter starts at 900.',
        facts: [['Best rating', fmt(best)], ['Rating now', fmt(on.rating ?? 800)], ['Games', fmt(on.played)]] },
      { id: 'compete', art: 'compete', label: 'AUCTION WINS', title: 'Trait Auction Wins', n: n0(cp.wins),
        line: 'Finish first in a Trait Auction.',
        facts: [['Pools', fmt(cp.played)], ['Top 3', fmt(cp.podiums)], ['Best streak', fmt(cp.bestStreak)], ...first('cpwin1')] },
      { id: 'squad', art: 'squad', gem: ACCENT, label: 'SQUAD TITLES', title: 'Squad Builder Titles', n: n0(st.sqTitles),
        line: 'Win a title with a Squad Builder team.',
        facts: [['Squad seasons', fmt(st.sqSeasons)], ...first('sqtitle')] },
      { id: 'blacktop', art: 'blacktop', label: 'BLACKTOP', title: 'Blacktop Wins', n: bt.w,
        line: 'Win on the Blacktop. 3v3, 2v2 or 1v1.',
        facts: [['Record', `${fmt(bt.w)}-${fmt(Math.max(0, bt.g - bt.w))}`],
          ...[['3v3 wins', st.btWins], ['2v2 wins', b2.wins], ['1v1 wins', b1.wins]].filter(([, v]) => n0(v) > 0 && n0(v) < bt.w).map(([k, v]) => [k, fmt(v)]),
          ['Game MVPs', fmt(bt.mvp)]] },
    ] },
  ]
}

// Sticky "has been seen" for the shelves (one observer; shelves that come into view
// together light up as a wave, top-left to bottom-right)
function useWave(count, ready) {
  const refs = useRef([])
  const [on, setOn] = useState({})
  useEffect(() => {
    if (!ready) return
    const els = refs.current.slice(0, count)
    if (typeof IntersectionObserver === 'undefined') { setOn(Object.fromEntries(els.map((_, i) => [i, i]))); return }
    const io = new IntersectionObserver(entries => {
      const hit = entries.filter(e => e.isIntersecting).map(e => +e.target.dataset.wave).sort((a, b) => a - b)
      if (!hit.length) return
      hit.forEach(i => els[i] && io.unobserve(els[i]))
      setOn(prev => { const next = { ...prev }; hit.forEach((s, k) => { if (next[s] == null) next[s] = k }); return next })
    }, { threshold: 0.3 })
    els.forEach(el => el && io.observe(el))
    return () => io.disconnect()
  }, [count, ready])
  return [refs, on]
}

// A face for a trait: the game's headshot, initials when there isn't one
// (baseball: a saved build keeps names, not ids; lib/baseballFaces.js maps them, in its own lazy chunk, the first
// time a baseball face shows. Shared by every baseball face on the page)
let bbFaces = null
function useBaseballFaces(on) {
  const [faces, setFaces] = useState(bbFaces)
  useEffect(() => {
    if (!on || faces) return
    let live = true
    loadBaseballFaces().then(m => { bbFaces = m; if (live) setFaces(m) })
    return () => { live = false }
  }, [on, faces])
  return faces
}
function Face({ name, team, sport, size = 26 }) {
  const [bad, setBad] = useState(false)
  const bb = sport === 'baseball'
  const faces = useBaseballFaces(bb)
  const id = sport === 'soccer' || bb ? null : sport === 'bucket' ? NBA_HEADSHOTS[name] : HEADSHOTS[name]
  const src = bad ? null : bb ? baseballFace(faces, name, team) : !id ? (sport === 'soccer' ? null : noPhotoName(name, sport === 'bucket' ? 'nba' : 'nfl', team)) : sport === 'bucket' ? `${HEADSHOT_BASE}/nba/${id}.webp` : nflHeadshot(id)
  const init = String(name || '?').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <span className="tc-face" style={{ width: size, height: size }} title={name}>
      {src ? <img src={src} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} /> : <i>{init}</i>}
    </span>
  )
}

// a trait's grade colour, like every build screen (rounded like the letter, valToGrade)
const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)

// The traits of a saved build, best first
const traitsOf = row => Object.entries(row?.build || {})
  .filter(([, d]) => d?.qb)
  .map(([type, d]) => ({ type, name: d.qb, team: d.team, val: Number.isFinite(d.val) ? d.val : null }))
const lastName = n => { const w = String(n).split(' '); return /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w[w.length - 1]) && w.length > 2 ? w[w.length - 2] : w[w.length - 1] }
const traitLabel = (pos, type) => ATTRS[pos]?.[type]?.label || type.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/-/g, ' ')

const isWorldCup = row => String(row?.game_mode || '') === 'soccer-all-time'
function Marks({ row }) {
  const awards = seasonAwards(row)
  // (soccer: an unbeaten league season; a World Cup's three-game group doesn't count)
  const perfect = row.losses === 0 && row.wins > 0 && !isWorldCup(row)
  if (!row.champion && !awards.length && !perfect) return null
  return (
    <span className="tc-marks">
      {row.champion && <i className="tc-mark tc-mark--ring" title="Champions"><IconRing size={12} /><span className="sr-only">Champions</span></i>}
      {awards.map(a => <i key={a} className="tc-mark tc-mark--award">{a}</i>)}
      {perfect && <i className="tc-mark">{String(row.game_mode || '').startsWith('soccer-') ? 'UNBEATEN' : 'PERFECT'}</i>}
    </span>
  )
}

const SportIcon = ({ sport, size = 13, tint = false }) => {
  const style = tint ? { color: SPORT_TINT[sport] } : undefined
  return sport === 'bucket' ? <IconBasketball size={size} style={style} /> : sport === 'soccer' ? <IconSoccer size={size} style={style} /> : sport === 'baseball' ? <IconBaseball size={size} style={style} /> : <IconFootball size={size} style={style} />
}

export default function TrophyCase({ user }) {
  const uid = user?.id ?? null
  const p = useProgress()
  const [hw, setHw] = useState(undefined)       // undefined: loading · null: couldn't load
  const [best, setBest] = useState(undefined)
  const [open, setOpen] = useState(null)        // { trophy } | { build }

  const load = useCallback(() => {
    if (!uid) return () => {}
    let live = true
    setHw(undefined); setBest(undefined)
    loadHardware(uid).then(d => { if (live) setHw(d) }, () => { if (live) setHw(null) })
    loadBestBuilds(uid).then(d => { if (live) setBest(d) }, () => { if (live) setBest(null) })
    return () => { live = false }
  }, [uid])
  useEffect(() => load(), [load])

  const ready = hw !== undefined
  const none = { football: 0, bucket: 0, soccer: 0, total: 0, unlisted: 0 }
  const list = shelves(hw || { rings: none, perfect: 0, ovr90: 0, ovr95: 0, allpro: 0, mvp: none, opoy: none, dpoy: none }, hw ? p.stats || {} : {}, hw ? p.ach : null)
  const all = list.flatMap(s => s.items)
  const won = hw ? all.filter(t => t.n > 0).length : 0

  const [shelfRefs, shelfOn] = useWave(list.length, !!hw)
  const eras = best ? [['CURRENT', best.current], ['ALL-TIME', best.alltime]].filter(([, rows]) => rows.length) : []
  const [railRefs, railOn] = useWave(2, eras.length > 0)

  const tap = item => { sfx('tap'); haptic('light'); setOpen(item) }

  if (!uid) return null
  return (
    <section className="tc" aria-labelledby="tc-title">
      <TrophyDefs />
      {/* the GOAT counter heads the showcase (owner 12-17): every No. 1 all-time finish, the gold statue */}
      <GoatShowcase goats={p.goats} onOpen={() => tap({ goats: true })} />
      <div className="tc-head">
        <h2 className="tc-title" id="tc-title">TROPHY CASE</h2>
        {hw && <span className="tc-count" aria-label={`${won} of ${all.length} trophies`}><b>{won}</b>/{all.length}</span>}
      </div>

      <div className={`tc-cab${ready ? '' : ' is-wait'}`}>
        {list.map((shelf, si) => (
          <div key={shelf.id} className={`tc-shelf${shelfOn[si] != null ? ' is-on' : ''}`} data-wave={si} ref={el => { shelfRefs.current[si] = el }}>
            <div className="tc-row" style={{ '--cols': shelf.items.length }}>
              {shelf.items.map((t, i) => {
                const lit = t.n > 0
                const delay = (shelfOn[si] ?? 0) * 100
                return (
                  <button key={t.id} type="button" className={`tc-item ${lit ? 'is-lit' : 'is-dim'}`} disabled={!hw}
                    style={{ '--d': `${delay}ms`, '--sd': `${delay + 320}ms` }}
                    onClick={() => tap({ trophy: { ...t, shelf: shelf.label, live: !!shelf.live } })}
                    aria-label={`${t.title}: ${lit ? (t.word || fmt(t.n)) : 'none yet'}`}>
                    <span className="tc-stage">
                      <span className="tc-beam" aria-hidden="true" />
                      <TrophyArt kind={t.art} gem={t.gem} tier={t.tier} shine={lit && shelfOn[si] != null ? 1 : 0} />
                    </span>
                    <span className="tc-tag">
                      <b>{ready ? (lit ? (t.word || fmt(t.n)) : '–') : <i className="sk-b tc-sk-n" style={{ '--sk-d': `${(si * 3 + i) * 70}ms` }} />}</b>
                      <small>{t.label}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {!ready && <span className="sk" role="status" aria-label="Loading trophies" />}
        {hw === null && (
          <div className="tc-wait tc-wait--err" role="status">
            <p>Couldn't load trophies.</p>
            <button type="button" className="tc-retry" onClick={load}>RETRY</button>
          </div>
        )}
      </div>

      <div className="tc-sub-head">
        <span className="ag-eyebrow">BEST BUILDS</span>
        <small>TOP OVR AT EACH POSITION</small>
      </div>
      {best === undefined && <div className="tc-rail" role="status" aria-label="Loading best builds">{[0, 1, 2].map(i => <span key={i} className="tc-card-ghost sk-shine" style={{ '--sk-d': `${i * 110}ms` }} />)}</div>}
      {best === null && <p className="tc-note">Couldn't load builds. <button type="button" className="tc-link" onClick={load}>Retry</button></p>}
      {best && eras.length === 0 && <p className="tc-note">No saved seasons yet.</p>}
      {eras.map(([label, rows], w) => (
        <div key={label}>
        <div className="tc-era">{label}</div>
        <div className={`tc-rail${railOn[w] != null ? ' is-on' : ''}`} data-wave={w} ref={el => { railRefs.current[w] = el }}>
          {rows.map((row, i) => {
            const traits = traitsOf(row).sort((a, b) => n0(b.val) - n0(a.val))
            const sport = row.pos.sport
            return (
              <button key={row.pos.key} type="button" className={`tc-card${i === 0 ? ' is-top' : ''}`}
                style={{ '--bc': i === 0 ? 'var(--ag-gold-hi, #f2d675)' : SPORT_TINT[sport] }}
                onClick={() => tap({ build: row })}
                aria-label={`Best ${row.pos.label} build: ${row.ovr} OVR, ${seasonRecord(row) ?? '0-0'}, ${modeName(row).toLowerCase()}`}>
                <span className="tc-card-top">
                  <span className="tc-card-pos"><SportIcon sport={sport} size={12} />{row.pos.label}</span>
                </span>
                <span className="tc-card-ovr"><b>{row.ovr}</b><small>OVR</small></span>
                {row.archetype && <span className="tc-card-arch">{row.archetype}</span>}
                <span className="tc-card-rec">
                  {row.wins != null && <b>{seasonRecord(row)}</b>}
                  <Marks row={row} />
                </span>
                <span className="tc-card-faces">
                  {traits.slice(0, 3).map(t => <Face key={t.type} name={t.name} team={t.team} sport={sport} size={24} />)}
                  {traits.length > 3 && <em>+{traits.length - 3}</em>}
                </span>
                <span className="tc-card-names">{traits.slice(0, 3).map(t => lastName(t.name)).join(', ')}</span>
                <span className="tc-card-date">{seasonDate(row.created_at)}</span>
              </button>
            )
          })}
        </div>
        </div>
      ))}

      {open?.trophy && <TrophySheet uid={uid} t={open.trophy} onClose={() => setOpen(null)} />}
      {open?.build && <BuildSheet row={open.build} onClose={() => setOpen(null)} />}
      {open?.goats && <GoatListSheet goats={p.goats} onPick={g => tap({ goat: g })} onClose={() => setOpen(null)} />}
      {open?.goat && <GoatBuildSheet g={open.goat} onBack={() => tap({ goats: true })} onClose={() => setOpen(null)} />}
    </section>
  )
}

// A bottom sheet (a centred card on wide screens): Escape and the backdrop close it,
// focus goes to Close and comes back after
function Sheet({ label, eyebrow, onClose, children }) {
  const closeRef = useRef(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose
  useEffect(() => {
    const back = document.activeElement
    closeRef.current?.focus()
    const onKey = e => { if (e.key === 'Escape') closeFn.current() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus()
    }
  }, [])
  return createPortal(
    <div className="tc-overlay" onClick={onClose}>
      <div className="tc-sheet" role="dialog" aria-modal="true" aria-label={label} onClick={e => e.stopPropagation()}>
        <TrophyDefs />
        <div className="tc-grab" aria-hidden="true" />
        <div className="tc-sheet-head">
          <span className="ag-eyebrow">{eyebrow}</span>
          <button ref={closeRef} type="button" className="tc-close" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>
        <div className="tc-sheet-body">{children}</div>
      </div>
    </div>,
    document.body
  )
}

function SeasonRow({ row }) {
  const pos = seasonPos(row)
  return (
    <div className="tc-srow">
      <span className="tc-srow-ovr"><b>{row.ovr ?? '–'}</b><small>OVR</small></span>
      <span className="tc-srow-main">
        <span className="tc-srow-pos"><SportIcon sport={pos.sport} size={12} tint />{pos.label}, {modeName(row)}</span>
        <small>{[row.archetype, seasonDate(row.created_at)].filter(Boolean).join(', ')}</small>
      </span>
      <span className="tc-srow-rec">
        {row.wins != null && <b>{seasonRecord(row)}</b>}
        <Marks row={row} />
      </span>
    </div>
  )
}

// Stat rows: label left, value right
function Stats({ rows }) {
  if (!rows.length) return null
  return (
    <dl className="tc-stats">
      {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}

function TrophySheet({ uid, t, onClose }) {
  const lit = t.n > 0
  const [seasons, setSeasons] = useState(t.rows && lit ? undefined : false)
  useEffect(() => {
    if (!t.rows || !lit) return
    let live = true
    loadTrophySeasons(uid, t.id).then(d => { if (live) setSeasons(d) }, () => { if (live) setSeasons(null) })
    return () => { live = false }
  }, [uid, t.id, t.rows, lit])
  const byOvr = t.id === 'ovr90'
  const listed = seasons?.list ?? []
  const unlisted = n0(t.unlisted)
  // the first season on file is the first one won only when every one of them is on file
  const first = seasons?.first && !unlisted ? [['First', `${seasonDate(seasons.first.created_at)}, ${seasonPos(seasons.first).label}`]] : []
  const rows = lit || t.live ? [...(t.facts ?? []), ...first] : []
  return (
    <Sheet label={t.title} eyebrow={t.shelf} onClose={onClose}>
      <div className={`tc-hero${lit ? ' is-lit' : ' is-dim'}`}>
        <span className="tc-hero-beam" aria-hidden="true" />
        <TrophyArt kind={t.art} gem={t.gem} tier={t.tier} shine={lit ? 1 : 0} className="tc-hero-art" />
      </div>
      <div className="tc-hero-n">
        {lit ? <b>{t.word || fmt(t.n)}</b> : <b className="is-none">NOT YET</b>}
        <h3>{t.title}</h3>
      </div>
      <p className="tc-desc">{t.line}</p>
      <Stats rows={rows} />

      {t.rows && lit && (
        <>
          {seasons === undefined && <SkRows n={4} rank={false} avatar={false} label="Loading seasons" />}
          {seasons === null && <p className="tc-note">Couldn't load seasons.</p>}
          {listed.length > 0 && (
            <div className="tc-sub-head tc-sub-head--sheet">
              <span className="ag-eyebrow">{byOvr ? 'TOP OVR' : 'LATEST'}</span>
              {unlisted > 0 && <small>+{fmt(unlisted)} NOT LISTED</small>}
            </div>
          )}
          {listed.length > 0 && <div className="tc-srows">{listed.map((r, i) => <SeasonRow key={i} row={r} />)}</div>}
          {seasons && !listed.length && unlisted > 0 && <p className="tc-note">{t.unlistedNote || 'All-Time awards aren\'t kept by season.'}</p>}
        </>
      )}
    </Sheet>
  )
}

function BuildSheet({ row, onClose }) {
  const pos = row.pos || seasonPos(row)
  const traits = traitsOf(row)
  const top = Math.max(...traits.map(t => n0(t.val)))
  return (
    <Sheet label={`Best ${pos.label} build`} eyebrow={`BEST ${pos.label} BUILD`} onClose={onClose}>
      <div className="tc-bhero" style={{ '--bc': SPORT_TINT[pos.sport] }}>
        <span className="tc-bhero-ovr"><b>{row.ovr}</b><small>OVR</small></span>
        <span className="tc-bhero-id">
          <span className="tc-bhero-pos"><SportIcon sport={pos.sport} size={14} tint />{pos.label}, {modeName(row)}</span>
          {row.archetype && <span className="tc-bhero-arch">{row.archetype}</span>}
          <span className="tc-bhero-rec">
            {row.wins != null && <b>{seasonRecord(row)}</b>}
            {row.playoffs && !row.champion && <i className="tc-mark">{pos.sport === 'soccer' ? (isWorldCup(row) ? 'KNOCKOUTS' : 'UCL') : pos.sport === 'baseball' ? 'POSTSEASON' : 'PLAYOFFS'}</i>}
            <Marks row={row} />
          </span>
          <small>{seasonDate(row.created_at)}</small>
        </span>
      </div>
      <div className="tc-sub-head tc-sub-head--sheet"><span className="ag-eyebrow">BUILD</span><small>{traits.length} TRAITS</small></div>
      <TraitList traits={traits} pos={pos} top={top} />
    </Sheet>
  )
}

// a build, trait by trait: the face, the trait, who it came from, his team, the grade
function TraitList({ traits, pos, top }) {
  return (
    <div className="tc-traits">
      {traits.map(t => (
        <div key={t.type} className="tc-trait">
          <Face name={t.name} team={t.team} sport={pos.sport} size={34} />
          <span className="tc-trait-main">
            <small>{traitLabel(pos.key, t.type)}</small>
            <b>{t.name}</b>
          </span>
          {t.team && <span className="tc-trait-team">{t.team}</span>}
          {t.val != null && <span className={`tc-trait-val${t.val === top ? ' is-top' : ''}`} style={{ color: gradeColor(t.val) }} aria-label={`Grade ${valToGrade(t.val)}`}>{valToGrade(t.val)}</span>}
        </div>
      ))}
    </div>
  )
}

// ── The GOATs (owner 12-17: "allow you to click and view the goat builds that you have") ──────────────────────────
// Each one as it was won (lib/goatSnap.js snapshot on the GOAT, lib/progress.js goats), newest first. A GOAT from
// before the snapshots shows its row with what is known.
const GOAT_POS = { qb: 'QB', rb: 'RB', wr: 'WR', te: 'TE', db: 'DB', dl: 'DL', lb: 'LB', ol: 'OL', k: 'K', guard: 'GUARD', big: 'BIG', st: 'ATTACKER', bat: 'BATTER', pit: 'PITCHER' }
const goatPos = g => ({ key: g.pos ?? 'qb', label: GOAT_POS[g.pos] ?? String(g.pos ?? '').toUpperCase(), sport: g.sport ?? 'nfl' })
const goatList = goats => Object.entries(goats || {}).map(([key, v]) => ({ key, ...(v || {}) }))
  .sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).map((g, i) => ({ ...g, no: i + 1 })).reverse()
const goatDate = g => (g.at > 1000 ? seasonDate(new Date(g.at).toISOString()) : null)
const goatKind = g => (g.from === 'career' ? 'CAREER' : 'SEASON')
// the snapshot's build in the shape the build pieces read (traitsOf)
const goatTraits = g => traitsOf({ build: Object.fromEntries(Object.entries(g.s?.build || {}).map(([t, [name, team, val]]) => [t, { qb: name, team, val }])) }).sort((a, b) => n0(b.val) - n0(a.val))

function GoatListSheet({ goats, onPick, onClose }) {
  const list = goatList(goats)
  return (
    <Sheet label="GOAT trophies" eyebrow={`${list.length} ${list.length === 1 ? 'GOAT' : 'GOATS'}, NEWEST FIRST`} onClose={onClose}>
      <div className="gt-list">
        {list.map(g => {
          const pos = goatPos(g), s = g.s
          return (
            <button key={g.key} type="button" className="gt-row" onClick={() => onPick(g)}
              aria-label={`GOAT No. ${g.no}: ${goatKind(g).toLowerCase()}, ${pos.label}${s?.name ? `, ${s.name}` : ''}`}>
              <span className="gt-row-no"><GoatBadge title={`GOAT No. ${g.no}`} /><small>NO.</small><b>{g.no}</b></span>
              <span className="gt-row-main">
                <span className="gt-row-top"><SportIcon sport={pos.sport} size={13} tint />{pos.label}, {goatKind(g)}</span>
                <span className="gt-row-who">{[s?.name, s?.team].filter(Boolean).join(', ') || 'No build on file'}</span>
                {s?.line && <span className="gt-row-line">{s.line}</span>}
              </span>
              <span className="gt-row-end">
                {s?.ovr != null && <span className="gt-row-ovr"><b>{s.ovr}</b><small>OVR</small></span>}
                {goatDate(g) && <small>{goatDate(g)}</small>}
              </span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

function GoatBuildSheet({ g, onBack, onClose }) {
  const pos = goatPos(g), s = g.s
  const traits = s ? goatTraits(g) : []
  const top = Math.max(0, ...traits.map(t => n0(t.val)))
  const career = g.from === 'career'
  const facts = !s ? [] : career
    ? [['Seasons', s.seasons], ['Legacy points', s.legacy], ['Titles', s.rings], ['Awards', s.awards], ['Height', s.ht], ['Weight', s.wt]]
    : [['Record', s.rec], ['Title', s.champ ? 'Champions' : 'No'], ['Award', s.award], ['Height', s.ht], ['Weight', s.wt]]
  return (
    <Sheet label={`GOAT No. ${g.no}`} eyebrow={`GOAT NO. ${g.no}, ${goatKind(g)}`} onClose={onClose}>
      <button type="button" className="gt-back" onClick={onBack}><IconCaret dir="left" size={14} /> ALL GOATS</button>
      <div className="tc-bhero gt-bhero" style={{ '--bc': SPORT_TINT[pos.sport] }}>
        {s?.ovr != null && <span className="tc-bhero-ovr"><b>{s.ovr}</b><small>OVR</small></span>}
        <span className="tc-bhero-id">
          <span className="tc-bhero-pos"><SportIcon sport={pos.sport} size={14} tint />{pos.label}, {goatKind(g)}</span>
          <span className="gt-sheet-who">{[s?.name, s?.team].filter(Boolean).join(', ')}</span>
          {goatDate(g) && <span className="gt-sheet-date">{goatDate(g)}</span>}
        </span>
      </div>
      {s?.line && <p className="gt-sheet-line">{s.line}</p>}
      {!s && <p className="tc-note">Won before each GOAT kept its build, so the build is not on file.</p>}
      {s && <Stats rows={facts.filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, typeof v === 'number' ? fmt(v) : v])} />}
      {s?.stats?.length > 0 && <div className="gt-sheet-stats">{s.stats.map(([v, l]) => <span key={l}><b>{typeof v === 'number' ? fmt(v) : v}</b><small>{l}</small></span>)}</div>}
      {traits.length > 0 && <>
        <div className="tc-sub-head tc-sub-head--sheet"><span className="ag-eyebrow">{career ? 'BUILD WHEN HE TOOK NO. 1' : 'BUILD'}</span><small>{traits.length} TRAITS</small></div>
        <TraitList traits={traits} pos={pos} top={top} />
      </>}
    </Sheet>
  )
}
