import { useEffect, useMemo, useRef, useState } from 'react'
import { useProgress, tierFor, nextTier } from '../../../lib/progress'
import { onlineBoards, todayBoards, recordBoards, blacktopModes, sixtyModes, positionsFor, positionLabel, boardSports, hasGrid, prefetchBoards, lastWeekChampion } from '../../../lib/boards'
import { loadFriends, useFriendsOnly } from '../../../lib/friends'
import { getUsername } from '../../../lib/discord'
import { rampAdd } from '../../../lib/ads'
import { sfx, haptic } from '../../../lib/juice'
import { NameTag, AvatarBadge } from '../NameTag'
import { IconCheck, IconProfile } from '../icons'
import GoatBadge from '../GoatBadge'
import { useBoard, goPlay, PLAY, cupLeft, gapText, TIER_COLOR } from '../AppLeaderboards'
import { LabeledSelect, DrawerSheet, SkewButton, Chev } from './kit'
import './ranks.css'

// The app's Ranks (UI2, owner 12-17; his reference: labelled selects over a 2-1-3 podium, ringed rows, the player's own
// line pinned over the dock). Every board lib/boards.js has, the same as before: ONLINE (rating, games, Blacktop and its
// game sizes, Sixty Feet), TODAY (the Daily Challenge, Players of the Day, the Weekly Cup, the Daily Grid by sport) and
// RECORDS (by sport and position, each opening its full board), for everyone or friends. App only (AppLeaderboards
// routes the app here; the website keeps its own).

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const signIn = () => window.dispatchEvent(new CustomEvent('bap:auth'))
const SPORTS = boardSports()
const GRID_SPORTS = SPORTS.filter(s => hasGrid(s.id))
const AD_AFTER = 10
const AD_ID = 'ramp-cntr1-lbd-mob-1'
const PRIZES = new Set(['potd', 'cup', 'btw'])
const TIER_SUB = new Set(['rating', 'played'])
let friendIdsOf = { uid: null, ids: null }   // kept for the visit

// Daily (or anything else) can open a board here: sessionStorage 'u2-ranks' = { tab, pick }
// (read in the first render, cleared after it: StrictMode runs a state's initializer twice)
const peekOpen = () => { try { return JSON.parse(sessionStorage.getItem('u2-ranks') || 'null') } catch { return null } }
const clearOpen = () => { try { sessionStorage.removeItem('u2-ranks') } catch {} }
export function openRanksAt(tab, pick) {
  try { sessionStorage.setItem('u2-ranks', JSON.stringify({ tab, pick })) } catch {}
  window.dispatchEvent(new CustomEvent('u2:ranks-open', { detail: { tab, pick } }))   // (Ranks already under the screen)
  nav('leaderboard')
}

// ── a face in a thick ring: the player's avatar when he has one, else two initials ──────────────────────────────
const initials = name => { const s = String(name || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim(); const w = s.split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : s.slice(0, 2)).toUpperCase() || '?' }
export function Face({ name, uid = null, self = false, size = 44, ring = 4, metal = null, guest = false }) {
  return (
    <span className={`u2-ring u2r-face${metal ? ` u2-ring--${metal}` : ''}`} style={{ '--rs': `${size}px`, '--rw': `${ring}px` }} aria-hidden="true">
      {guest ? <IconProfile size={Math.round(size * 0.5)} /> : <>
        <AvatarBadge name={name} uid={uid} self={self} size={size - ring * 2 - 2} />
        <i className="u2r-init">{initials(name)}</i>
      </>}
    </span>
  )
}

// ── the picker: a select opens the notched drawer with its choices, grouped when they have groups ────────────────
function Picker({ pick, onClose }) {
  const open = !!pick
  const last = useRef(pick)
  if (pick) last.current = pick
  const p = pick ?? last.current
  const groups = p ? [...new Set(p.options.map(o => o.group ?? ''))] : []
  return (
    <DrawerSheet open={open} onClose={onClose} title={p?.title ?? ''} className="u2r-drawer">
      {p && groups.map(g => (
        <div key={g || 'all'} className="u2r-pick-group">
          {g && <h3 className="u2r-pick-head">{g}</h3>}
          {p.options.filter(o => (o.group ?? '') === g).map(o => {
            const on = o.id === p.value
            return (
              <button key={o.id} type="button" className={`u2r-pick${on ? ' is-on' : ''}`} aria-pressed={on}
                onPointerDown={() => haptic('light')} onClick={() => { sfx('tap'); if (!on) p.onPick(o.id); onClose() }}>
                <b>{o.label}</b>
                {on ? <IconCheck size={20} /> : <Chev dir="right" />}
              </button>
            )
          })}
        </div>
      ))}
    </DrawerSheet>
  )
}

// ── the top three: 2 - 1 - 3 on metal blocks; No. 1 carries the gold GOAT trophy ───────────────────────────────
function Podium({ rows, me, unit, prizes, tierSub }) {
  const order = [1, 0, 2]
  const metal = ['gold', 'silver', 'bronze']
  return (
    <div className="u2-podium u2r-podium" aria-label="Top three">
      {order.map(i => {
        const r = rows[i]
        const under = prizes && r.coins ? <span className="u2r-pod-coins"><span className="coin-ico coin-ico--sm" />{r.coins.toLocaleString()}</span>
          : tierSub && r.sub ? <span className="u2r-pod-tier" style={{ color: TIER_COLOR[r.sub] }}>{r.sub.toUpperCase()}</span>
          : null
        return (
          <div key={r.uid ?? `${r.name}-${i}`} className={`u2-pod u2-pod--${i + 1}${r.uid && r.uid === me ? ' is-me' : ''}`}>
            <span className="u2r-pod-face">
              <Face name={r.name} uid={r.uid} size={i === 0 ? 88 : 70} ring={i === 0 ? 6 : 5} metal={metal[i]} />
            </span>
            <span className="u2-pod-name"><NameTag name={r.name || 'Guest'} uid={r.uid} />{i === 0 && <GoatBadge title="No. 1" className="u2r-goat" />}</span>
            <span className="u2-pod-pts">{r.display}{unit.length <= 8 && <small> {unit.toLowerCase()}</small>}</span>
            {under}
            <span className="u2-pod-block" aria-hidden="true"><span>{i + 1}</span></span>
          </div>
        )
      })}
    </div>
  )
}

// ── a row: rank (No. 1's trophy), the ringed face, the name with its cosmetics, the number ─────────────────────
function Row({ r, i, me, tierSub, prizes, line }) {
  return (
    <div className={`u2r-row${r.uid && r.uid === me ? ' is-me' : ''}`}>
      <span className="u2r-rank">{i === 0 ? <GoatBadge title="No. 1" /> : i + 1}</span>
      <Face name={r.name} uid={r.uid} size={44} />
      <span className="u2r-who">
        <span className="u2r-name"><NameTag name={r.name || 'Guest'} uid={r.uid} />{r.pro && <span className="u2r-pro" title="BAP Pro">PRO</span>}</span>
        {line && r.sub && <small className="u2r-line">{r.sub}</small>}
      </span>
      <span className="u2r-val">
        {prizes && r.coins ? <span className="u2r-coins"><span className="coin-ico coin-ico--sm" />{r.coins.toLocaleString()}</span> : null}
        <b>{r.display}</b>
        {!line && r.sub && (!prizes || !r.coins) && <small style={tierSub ? { color: TIER_COLOR[r.sub] } : undefined}>{tierSub ? r.sub.toUpperCase() : r.sub}</small>}
      </span>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="u2r-skel" role="status" aria-label="Loading the board">
      {[58, 46, 66, 52, 40, 62, 49].map((w, i) => (
        <div key={i} className="u2r-row is-sk" aria-hidden="true">
          <span className="u2r-rank">{i + 1}</span>
          <span className="u2-ring u2r-face" style={{ '--rs': '44px', '--rw': '4px' }} />
          <span className="u2r-who"><i className="u2r-sk" style={{ width: `${w}%` }} /></span>
          <span className="u2r-val"><i className="u2r-sk u2r-sk--val" /></span>
        </div>
      ))}
    </div>
  )
}

// ── the player's own line, pinned over the dock ─────────────────────────────────────────────────────────────────
function Standing({ boardId, board, unit, p, sport, boardSport }) {
  const name = p.signedIn ? getUsername(p.user) || 'Guest' : 'Guest'
  const play = PLAY[boardId]
  if (!p.signedIn) return (
    <div className="u2-pinned u2r-pin">
      <Face guest size={48} />
      <span className="u2r-pin-who"><b className="u2r-pin-name">Guest</b><small>NOT RANKED</small></span>
      <SkewButton size="sm" onClick={() => { sfx('tap'); signIn() }}>SIGN IN TO RANK</SkewButton>
    </div>
  )
  if (!board) return (
    <div className="u2-pinned u2r-pin" aria-hidden="true">
      <Face self name={name} size={48} />
      <span className="u2r-pin-who"><b className="u2r-pin-name"><NameTag name={name} self link={false} /></b><i className="u2r-sk" style={{ width: '60%' }} /></span>
      <span className="u2r-pin-val"><i className="u2r-sk u2r-sk--val" /></span>
    </div>
  )
  const mine = board.error ? null : board.mine
  if (!mine) return (
    <div className="u2-pinned u2r-pin">
      <Face self name={name} size={48} />
      <span className="u2r-pin-who"><b className="u2r-pin-name"><NameTag name={name} self /></b><small>NOT RANKED</small></span>
      {play && <SkewButton size="sm" onClick={() => { sfx('tap'); goPlay(play[1], sport, boardSport) }}>{play[0]}</SkewButton>}
    </div>
  )
  const ahead = mine.rank > 1 ? board.rows[mine.rank - 2] : null
  const tier = boardId === 'rating' ? tierFor(mine.value)[1] : null
  const next = boardId === 'rating' ? nextTier(mine.value) : null
  const chase = mine.rank === 1 ? 'FIRST PLACE'
    : next ? `${gapText(next[0] - mine.value)} TO ${next[1].toUpperCase()}`
    : ahead ? `${gapText(ahead.value - mine.value)} BEHIND ${(ahead.name || 'Guest').toUpperCase()}`
    : null
  return (
    <div className="u2-pinned u2r-pin is-ranked">
      <span className="u2r-pin-rank">{mine.rank === 1 ? <GoatBadge title="No. 1" /> : <><i>#</i>{mine.rank.toLocaleString()}</>}</span>
      <Face self name={name} size={48} />
      <span className="u2r-pin-who">
        <b className="u2r-pin-name"><NameTag name={name} self /></b>
        {chase && <small>{tier && <em style={{ color: TIER_COLOR[tier] }}>{tier.toUpperCase()}, </em>}{chase}</small>}
      </span>
      <span className="u2r-pin-val"><b>{mine.display}</b><small>{unit}</small></span>
    </div>
  )
}

// ── one record: its holder and the number; opens the full board ────────────────────────────────────────────────
function RecordRow({ b, opts, wait, onOpen }) {
  const { res: board } = useBoard(b.id, opts, wait)
  const top = board?.rows?.[0]
  return (
    <button type="button" className={`u2r-rec${board == null ? ' is-loading' : ''}`} onPointerDown={() => haptic('light')} onClick={() => { onOpen(b); sfx('tap') }}>
      <span className="u2r-rec-txt">
        <b className="u2r-rec-label">{b.label}</b>
        <span className="u2r-rec-holder">
          {board == null ? <i className="u2r-sk" style={{ width: '55%' }} />
            : top ? <><Face name={top.name} uid={top.uid} size={30} ring={3} /><NameTag name={top.name || 'Guest'} uid={top.uid} link={false} />{top.pro && <span className="u2r-pro">PRO</span>}</>
            : <span className="u2r-rec-none">{board.error ? "COULDN'T LOAD. TAP TO RETRY" : 'NO HOLDER YET'}</span>}
        </span>
      </span>
      <span className="u2r-rec-val">{board == null ? <i className="u2r-sk u2r-sk--val" /> : <b>{top ? top.display : '–'}</b>}<small>{b.unit}</small></span>
      <Chev dir="right" className="u2r-rec-go" />
    </button>
  )
}

export default function RanksScreen({ sport, adsDisabled = false }) {
  const p = useProgress()
  const uid = p.user?.id ?? null
  const [start] = useState(peekOpen)
  useEffect(clearOpen, [])
  const [tab, setTab] = useState(start?.tab ?? 'online')
  const [friendsPick, setFriendsPick] = useFriendsOnly()
  const friendsOn = friendsPick && !!uid
  const [friendIds, setFriendIds] = useState(() => (friendIdsOf.uid === uid ? friendIdsOf.ids : null))
  useEffect(() => {
    if (!friendsOn || (friendIdsOf.uid === uid && friendIdsOf.ids)) return
    let live = true
    loadFriends(uid).then(r => {
      const ids = (r.friends ?? []).map(f => f.id)
      friendIdsOf = { uid, ids }
      if (live) setFriendIds(ids)
    }, () => {})
    return () => { live = false }
  }, [friendsOn, uid])

  const [boardSport, setBoardSport] = useState(SPORTS.some(s => s.id === sport) ? sport : 'nfl')
  const positions = useMemo(() => positionsFor(boardSport), [boardSport])
  const [footballPos, setPosition] = useState(() => {
    const all = positionsFor('nfl')
    let last = ''
    try { last = (localStorage.getItem('lastPosition') || '').toUpperCase() } catch {}
    return all.includes(last) ? last : all[0]
  })
  const [baseballPos, setBaseballPos] = useState(() => { try { return localStorage.getItem('baseballPosition') === 'pit' ? 'pit' : 'bat' } catch { return 'bat' } })
  const position = boardSport === 'bucket' ? null : boardSport === 'baseball' ? baseballPos : footballPos
  const [pick, setPick] = useState(() => ({ online: 'rating', today: 'daily', ...(start?.pick && start.tab ? { [start.tab]: start.pick } : {}) }))
  const [btMode, setBtMode] = useState('bt')
  const [sxMode, setSxMode] = useState('sx')
  const [open, setOpen] = useState(null)       // a record's full board
  const [picker, setPicker] = useState(null)   // the drawer's choices

  const boards = tab === 'online' ? onlineBoards(sport) : tab === 'today' ? todayBoards(sport) : null
  const shown = boards ? boards.filter(b => !(friendsOn && b.id === 'cup') && !(b.id === 'grid' && boardSport === 'baseball' && !hasGrid('baseball'))) : boards
  const picked = tab === 'records' ? open : shown.find(b => b.id === pick[tab]) ?? shown[0]
  const onGrid = picked?.id === 'grid'
  const dataSport = onGrid && !hasGrid(boardSport) ? 'nfl' : boardSport
  const opts = { sport: dataSport, position, uid, friendIds: friendsOn ? friendIds ?? [] : undefined }
  const isBlacktop = picked?.id === 'bt'
  const isSixty = picked?.id === 'sx'
  const current = isBlacktop ? { ...picked, id: btMode, unit: blacktopModes().find(m => m.id === btMode)?.unit ?? picked.unit }
    : isSixty ? { ...picked, id: sxMode, unit: sixtyModes().find(m => m.id === sxMode)?.unit ?? picked.unit } : picked
  const waitFriends = friendsOn && friendIds == null
  const { res: board, busy, failed, retry } = useBoard(current?.id, opts, waitFriends)
  const siblings = boards && !board?.error && board && !busy ? shown.map(b => b.id).filter(id => id !== current.id).join() : ''
  useEffect(() => { if (siblings && !waitFriends) prefetchBoards(siblings.split(','), opts) }, [siblings, opts.sport, opts.position, uid, friendsOn && friendIds ? friendIds.join() : '']) // eslint-disable-line react-hooks/exhaustive-deps

  const records = useMemo(() => recordBoards(boardSport, position), [boardSport, position])
  const groups = useMemo(() => [...new Set(records.map(r => r.group))], [records])

  const [champ, setChamp] = useState(undefined)
  useEffect(() => { if (tab === 'today' && current?.id === 'cup') lastWeekChampion().then(setChamp, () => setChamp(null)) }, [tab, current?.id])

  useEffect(() => {
    if (adsDisabled || window.innerWidth > 768) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: AD_ID }])
  }, [adsDisabled])

  const scrollRef = useRef(null)
  const top = () => scrollRef.current?.scrollTo({ top: 0 })
  useEffect(() => {
    const on = e => { const { tab: t, pick: id } = e.detail ?? {}; if (!t) return; clearOpen(); setTab(t); setOpen(null); if (id) setPick(s => ({ ...s, [t]: id })); top() }
    window.addEventListener('u2:ranks-open', on)
    return () => window.removeEventListener('u2:ranks-open', on)
  }, [])
  const overview = tab === 'records' && !open
  const prizes = PRIZES.has(current?.id)
  const tierSub = TIER_SUB.has(current?.id)
  const podium = !overview && board && !board.error && board.rows.length >= 3

  // ── the selects ──
  const boardValue = tab === 'records' ? 'RECORDS' : picked.label
  const allBoards = [
    ...onlineBoards(sport).map(b => ({ id: `online:${b.id}`, label: b.label, group: 'ONLINE' })),
    ...todayBoards(sport).filter(b => !(friendsOn && b.id === 'cup')).map(b => ({ id: `today:${b.id}`, label: b.label, group: 'TODAY' })),
    { id: 'records:', label: 'Records', group: 'RECORDS' },
  ]
  const pickBoard = v => {
    const [t, id] = v.split(':')
    setTab(t); setOpen(null); haptic('light')
    if (id) setPick(s => ({ ...s, [t]: id }))
    top()
  }
  const sel = (title, value, options, onPick) => ({ title, value, options, onPick })
  const extra = []
  if (isBlacktop) extra.push(['GAME', blacktopModes().find(m => m.id === btMode)?.label, () => sel('Blacktop', btMode, blacktopModes(), v => { setBtMode(v); top() })])
  if (isSixty) extra.push(['BOARD', sixtyModes().find(m => m.id === sxMode)?.label, () => sel('Sixty Feet', sxMode, sixtyModes(), v => { setSxMode(v); top() })])
  if (overview || onGrid) {
    const list = onGrid ? GRID_SPORTS : SPORTS
    extra.push(['SPORT', list.find(s => s.id === dataSport)?.label, () => sel('Sport', dataSport, list, v => { setBoardSport(v); setOpen(null); top() })])
  }
  if (overview && positions.length > 0) {
    extra.push(['POSITION', positionLabel(boardSport, position), () => sel('Position', position, positions.map(x => ({ id: x, label: positionLabel(boardSport, x) })), v => { (boardSport === 'baseball' ? setBaseballPos : setPosition)(v); top() })])
  }
  if (uid) extra.push(['PLAYERS', friendsOn ? 'FRIENDS' : 'EVERYONE', () => sel('Players', friendsOn ? 'f' : 'e', [{ id: 'e', label: 'Everyone' }, { id: 'f', label: 'Friends' }], v => { setFriendsPick(v === 'f'); top() })])

  const openTitle = open ? (boardSport === 'soccer' ? ['SOCCER', open.group] : boardSport === 'baseball' ? [positionLabel('baseball', position), open.group] : [open.group === 'MODES' ? null : position ?? 'BASKETBALL', open.group === 'ALL-TIME' ? 'ALL-TIME' : null]).filter(Boolean).join(', ') : ''
  const line = !prizes && !tierSub && !!board?.rows?.some(r => r.sub && r.sub.length > 12)

  // the list: the rows (from 4th, under the podium), the ad slot keyed so it never remounts between boards
  const items = []
  if (overview) {
    groups.forEach(g => {
      items.push(<h3 key={`g-${g}`} className="u2r-group">{g}</h3>)
      records.filter(r => r.group === g).forEach(r => items.push(<RecordRow key={`${r.id}${position}`} b={r} opts={opts} wait={waitFriends} onOpen={b => { setOpen(b); top() }} />))
    })
  } else if (board == null) items.push(<Skeleton key="sk" />)
  else if (board.error) items.push(
    <div key="err" className="u2r-empty"><b>BOARD DIDN'T LOAD</b><SkewButton variant="secondary" size="sm" onClick={retry}>TRY AGAIN</SkewButton></div>,
  )
  else if (!board.rows.length) items.push(
    <div key="none" className="u2r-empty">
      <b>{friendsOn ? 'NO FRIENDS ON THIS BOARD' : 'NOBODY ON THIS BOARD YET'}</b>
      {friendsOn && <SkewButton variant="secondary" size="sm" onClick={() => setFriendsPick(false)}>SHOW EVERYONE</SkewButton>}
    </div>,
  )
  else board.rows.forEach((r, i) => { if (!podium || i >= 3) items.push(<Row key={r.uid ?? `${r.name}-${i}`} r={r} i={i} me={uid} tierSub={tierSub} prizes={prizes} line={line} />) })
  const adAt = overview ? items.length : Math.min(items.length, podium ? AD_AFTER - 3 : AD_AFTER)
  if (!adsDisabled) items.splice(adAt, 0, <div key="ad" id={AD_ID} className="ad-cntr1-mobile lb-list-ad" />)

  return (
    <div className="ag-screen hub-fit u2r">
      <header className="hub-top u2r-top">
        <LabeledSelect className="u2-select--wide" label="LEADERBOARD" value={boardValue} on
          onClick={() => { sfx('tap'); setPicker(sel('Leaderboards', tab === 'records' ? 'records:' : `${tab}:${picked.id}`, allBoards, pickBoard)) }} />
        {extra.length > 0 && (
          <div className={`u2r-sels${extra.length % 2 ? ' is-odd' : ''}`}>
            {extra.map(([label, value, make]) => <LabeledSelect key={label} label={label} value={value ?? ''} onClick={() => { sfx('tap'); setPicker(make()) }} />)}
          </div>
        )}
        {open && (
          <button type="button" className="u2r-open" onPointerDown={() => haptic('light')} onClick={() => { setOpen(null); sfx('tap'); top() }} aria-label="Back to the records">
            <Chev dir="left" />
            <span className="u2r-open-txt"><b>{open.label}</b><small>{[openTitle, open.note].filter(Boolean).join(', ')}</small></span>
          </button>
        )}
      </header>

      <div className={`hub-scroll u2r-scroll${current && !overview ? ' has-pin' : ''}`} ref={scrollRef}>
        {tab === 'today' && current?.id === 'cup' && (
          <div className="u2r-cup">
            <span className="u2r-cup-left">{cupLeft()}</span>
            {champ
              ? <span className="u2r-cup-champ"><small>LAST WEEK</small><NameTag name={champ.name} uid={champ.uid} /><b>{champ.display}</b></span>
              : champ === undefined && <span className="u2r-cup-champ" aria-hidden="true"><small>LAST WEEK</small><i className="u2r-sk" style={{ width: 90 }} /></span>}
          </div>
        )}
        {podium && <Podium rows={board.rows.slice(0, 3)} me={uid} unit={current.short ?? current.unit} prizes={prizes} tierSub={tierSub} />}
        {!overview && board && !board.error && board.rows.length > 0 && (
          <div className="u2r-head">
            <span>PLAYER{busy && <em role="status">UPDATING</em>}{failed && <button type="button" className="is-err" onClick={retry}>COULDN'T LOAD. RETRY</button>}</span>
            <span>{current.unit}</span>
          </div>
        )}
        <div className="u2r-list">{items}</div>
        {current && !overview && <Standing boardId={current.id} board={board} unit={current.unit} p={p} sport={sport} boardSport={dataSport} />}
      </div>
      <Picker pick={picker} onClose={() => setPicker(null)} />
    </div>
  )
}
