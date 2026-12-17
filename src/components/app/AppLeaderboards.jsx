import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useProgress, tierFor, nextTier, dayKey, dayIndex, weekEnds } from '../../lib/progress'
import { onlineBoards, todayBoards, recordBoards, blacktopModes, sixtyModes, positionsFor, positionLabel, boardSports, hasGrid, loadBoard, peekBoard, peekStale, prefetchBoards, lastWeekChampion } from '../../lib/boards'
import { loadFriends, useFriendsOnly } from '../../lib/friends'
import { getUsername } from '../../lib/discord'
import { rampAdd } from '../../lib/ads'
import { sfx, haptic } from '../../lib/juice'
import './ovh-hub.css'
import './ovh-ranks.css'
import { SPRING_LAYOUT } from '../../lib/motion'
import { NameTag, AvatarBadge } from './NameTag'
import { IconArrow, IconCoin, IconClose } from './icons'
import { Empty } from '../ui/Bap'
import GoatBadge from './GoatBadge'
import { goSport } from '../../lib/sportSwitch'
import { ScreenFooter } from '../SiteFooter'
import { IS_APP } from '../../lib/platform'

// Ranks (the dock's tab). Three questions, one tab each: where do I stand online,
// who's winning today, and who holds the records. Every board is the same list; the
// player's own standing sits above it. Data: lib/boards.js.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))
const TABS = [['online', 'ONLINE'], ['today', 'TODAY'], ['records', 'RECORDS']]
const TIER_COLOR = { Rookie: '#9aa7a0', Starter: '#6FD23C', Pro: '#60a5fa', 'All-Star': '#a78bfa', MVP: '#fb923c', Legend: '#f5dc8a' }
// what gets a player onto a board they aren't on yet
// the Cup's days left, today counted: it ends with Sunday
const cupLeft = () => { const n = dayIndex(weekEnds()) - dayIndex(dayKey()) + 1; return n <= 1 ? 'LAST DAY' : `${n} DAYS LEFT` }
const PLAY = { rating: ['PLAY ONLINE', 'online'], played: ['PLAY ONLINE', 'online'], bt: ['PLAY ONLINE', 'online'], bt1: ['PLAY ONLINE', 'online'], bt2: ['PLAY ONLINE', 'online'], bt3: ['PLAY ONLINE', 'online'], btk: ['PLAY ONLINE', 'online'], daily: ['PLAY DAILY PUZZLE', 'daily'], cup: ['PLAY DAILY PUZZLE', 'daily'], grid: ['PLAY DAILY GRID', 'salarycap'], ballonDor: ['PLAY CAREER', 'career'] }
// Football and Basketball, and Soccer once it's live (SOCCER_LIVE): the records' sports. The Daily Grid's are the ones with one
const SPORTS = boardSports()
const GRID_SPORTS = SPORTS.filter(s => hasGrid(s.id))
// (a small gap keeps its decimals: an ERA or an OPS apart by .02; a board where low is best, ERA, counts it the other way)
const gapText = x => { const a = Math.abs(x); return a.toLocaleString(undefined, { maximumFractionDigits: a > 0 && a < 0.1 ? 3 : a > 0 && a < 1 ? 2 : 1 }) }
const AD_AFTER = 10
const AD_ID = 'ramp-cntr1-lbd-mob-1'

// kept for the visit, so going back to a tab picks up where it was
let friendIdsOf = { uid: null, ids: null }

// A board, stale-while-revalidate: a board seen before paints at once from what it last held (busy while it asks
// again: the list's head says UPDATING); one never seen is null (the skeleton) until it lands. A failed refresh keeps
// the old rows (failed: the head offers a retry); a failed first load is { error } (the board's own retry).
// `wait`: what the read needs isn't known yet (the friends list), so it's loading, not empty.
const boardKey = (id, opts, wait) => `${id}|${opts.sport}|${opts.position ?? ''}|${opts.uid ?? ''}|${opts.friendIds ? opts.friendIds.join() : ''}|${wait ? 'w' : ''}`
const boardState = (id, opts, wait, key) => {
  if (!id || wait) return { key, res: null, busy: !!id, failed: false }
  const fresh = peekBoard(id, opts)
  return { key, res: fresh ?? peekStale(id, opts), busy: !fresh, failed: false }
}
function useBoard(id, opts, wait = false) {
  const key = boardKey(id, opts, wait)
  const [st, setSt] = useState(() => boardState(id, opts, wait, key))
  const [tries, setTries] = useState(0)
  // (a new board is worked out in the render that asks for it, never a frame of the last board's rows under its tab)
  let cur = st
  if (st.key !== key) { cur = boardState(id, opts, wait, key); setSt(cur) }
  useEffect(() => {
    if (!id || wait || !cur.busy) return
    let live = true
    const had = cur.res
    loadBoard(id, opts).then(r => {
      if (!live) return
      setSt(r.error && had && !had.error ? { key, res: had, busy: false, failed: true } : { key, res: r, busy: false, failed: false })
    })
    return () => { live = false }
  }, [key, tries])
  const retry = () => { setSt({ key, res: cur.res?.error ? null : cur.res, busy: true, failed: false }); setTries(n => n + 1); sfx('tap') }
  return { ...cur, retry }
}

// chips: a second picker under the first (game size, sport, position) as small pills, so two rows of words don't
// read as one
function SubTabs({ items, value, onPick, label, chips = false }) {
  const ref = useRef(null)
  // the lit one stays in view (a position far along the row)
  useEffect(() => {
    if (!IS_APP) return
    const row = ref.current, on = row?.querySelector('.is-on')
    if (row && on && (on.offsetLeft < row.scrollLeft || on.offsetLeft + on.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = on.offsetLeft - 16
  }, [value])
  return (
    <div className={`lbd-sub${chips ? ' lbd-chips' : ''}`} role="tablist" aria-label={label} ref={ref}>
      {items.map(b => (
        <button key={b.id} role="tab" aria-selected={b.id === value} className={b.id === value ? 'is-on' : ''} onClick={() => { if (IS_APP && b.id === value) return; onPick(b.id); sfx('tap') }}>{b.label}</button>
      ))}
    </div>
  )
}

// The top three on a podium: first in the middle and highest, the medal colours on the blocks; No. 1 has the gold
// GOAT trophy by the name (owner 12-17), as on the list
function Podium({ rows, me, unit, prizes, tierSub }) {
  const order = [1, 0, 2]
  return (
    <div className="lbd-pod" aria-label="Top three">
      {order.map(i => {
        const r = rows[i]
        return (
          <div key={r.uid ?? `${r.name}-${i}`} className={`lbd-pod-spot lbd-pod-spot--${i + 1}${r.uid && r.uid === me ? ' is-me' : ''}`}>
            <AvatarBadge name={r.name} uid={r.uid} size={i === 0 ? 58 : 46} className="lbd-pod-av" />
            <span className="lbd-pod-name"><NameTag name={r.name || 'Guest'} uid={r.uid} />{i === 0 && <GoatBadge title="No. 1" />}</span>
            <span className="lbd-pod-block">
              <b className="lbd-pod-rank">{i + 1}</b>
              <span className="lbd-pod-val">{r.display}<i>{prizes && r.coins ? <><IconCoin size={12} />{r.coins.toLocaleString()}</> : tierSub && r.sub ? <span style={{ color: TIER_COLOR[r.sub] }}>{r.sub.toUpperCase()}</span> : unit.length <= 8 ? unit : r.sub ?? ""}</i></span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

// Go play it. The Daily Grid belongs to a sport: the other sport's opens in its place (lib/sportSwitch.js)
function goPlay(to, sport, boardSport) {
  const here = sport === 'bucket' || sport === 'soccer' || sport === 'baseball' ? sport : 'nfl'
  if (to === 'career' && boardSport !== here) goSport(boardSport, { path: `/${boardSport}/career` })
  else if (to === 'salarycap' && boardSport !== here) goSport(boardSport === 'bucket' || boardSport === 'soccer' ? boardSport : 'nfl', { path: boardSport === 'bucket' ? '/bucket/salary' : boardSport === 'soccer' ? '/soccer/salary' : '/salary' })
  else nav(to)
}

// The player's own line: the one thing on the page that's about them
// (the strip is always there and always one height, loading or not, so the board under it never moves)
function Standing({ boardId, board, unit, p, sport, boardSport }) {
  const name = p.signedIn ? getUsername(p.user) || 'Guest' : 'Guest'
  const play = PLAY[boardId]
  if (!p.signedIn) return (
    <section className="lbd-me lbd-me--out">
      <span className="lbd-me-who"><AvatarBadge name={name} size={40} /><span className="lbd-me-name">{name}</span></span>
      <button className="ag-btn lbd-me-go" onClick={() => nav('profile')}>SIGN IN TO RANK</button>
    </section>
  )
  // loading: the player's own name and the board's unit, the rank and the number held as blocks
  if (!board) return (
    <section className="lbd-me lbd-me--sk sk-piece-row" aria-hidden="true">
      <i className="lbd-sk lbd-sk-me-rank" />
      <span className="lbd-me-mid">
        <span className="lbd-me-who"><AvatarBadge self name={name} size={26} /><NameTag name={name} self link={false} /></span>
        <i className="lbd-sk lbd-sk-chase" />
      </span>
      <span className="lbd-me-val"><i className="lbd-sk lbd-sk-me-val" /><i>{unit}</i></span>
    </section>
  )
  // (a board that didn't load keeps the strip: the player's name and the way onto it, nothing it would have to make up)
  const mine = board.error ? null : board.mine
  if (!mine) return (
    <section className="lbd-me lbd-me--out">
      <span className="lbd-me-who"><AvatarBadge self name={name} size={40} /><NameTag name={name} self /></span>
      {play
        ? <button className="ag-btn lbd-me-go" onClick={() => goPlay(play[1], sport, boardSport)}>{play[0]} <IconArrow size={16} /></button>
        : !board.error && <span className="lbd-me-off">NOT RANKED</span>}
    </section>
  )
  // the next thing to chase: the next tier online, the player ahead everywhere else
  const ahead = mine.rank > 1 ? board.rows[mine.rank - 2] : null
  const tier = boardId === 'rating' ? tierFor(mine.value)[1] : null
  const next = boardId === 'rating' ? nextTier(mine.value) : null
  const chase = mine.rank === 1 ? 'FIRST PLACE'
    : next ? `${gapText(next[0] - mine.value)} TO ${next[1].toUpperCase()}`
    : ahead ? `${gapText(ahead.value - mine.value)} BEHIND ${(ahead.name || 'Guest').toUpperCase()}`
    : null
  return (
    <section className="lbd-me">
      <span className="lbd-me-rank"><i>#</i>{mine.rank.toLocaleString()}</span>
      <span className="lbd-me-mid">
        <span className="lbd-me-who"><AvatarBadge self name={name} size={26} /><NameTag name={name} self /></span>
        {chase && <span className="lbd-me-chase">{tier && <b style={{ color: TIER_COLOR[tier] }}>{tier.toUpperCase()}</b>}{tier && ', '}{chase}</span>}
      </span>
      <span className="lbd-me-val">{mine.display}<i>{unit}</i></span>
    </section>
  )
}

// No. 1 has the gold GOAT trophy by the name (owner 12-17: every board, whoever is No. 1)
// line: the board's second line (a season's stat line) sits under the name, not beside it (the app, where it cut the name)
function Row({ r, i, me, style, tierSub, prizes, line }) {
  return (
    <div className={`lbd-row lbd-row--${Math.min(i + 1, 4)}${r.uid && r.uid === me ? ' is-me' : ''}${line ? ' has-line' : ''}`} style={style}>
      {/* (No. 1: the trophy stands in the rank's spot, so it never takes the name's room, owner 12-17) */}
      <span className="lbd-rank">{i === 0 ? <GoatBadge title="No. 1" /> : i + 1}</span>
      <AvatarBadge name={r.name} uid={r.uid} size={32} className="lbd-av" />
      <span className="lbd-name">
        <NameTag name={r.name || 'Guest'} uid={r.uid} />
        {r.pro && <span className="lb-plus-badge" title="BAP Pro">PRO</span>}
      </span>
      {prizes
        ? <>
            {r.coins ? <span className="lbd-coins"><IconCoin size={14} />{r.coins.toLocaleString()}</span> : <span />}
            <span className="lbd-stack"><span className="lbd-val">{r.display}</span>{r.sub && <small>{r.sub}</small>}</span>
          </>
        : <>
            <span className="lbd-sub-val" style={tierSub ? { color: TIER_COLOR[r.sub] } : undefined}>{r.sub ? (tierSub ? r.sub.toUpperCase() : r.sub) : ''}</span>
            <span className="lbd-val">{r.display}</span>
          </>}
    </div>
  )
}

// A board: a list with one ad slot that never remounts (it stays put in the DOM; rows take
// their places around it with `order`), so switching boards doesn't throw the ad away
// The board while it loads: the real head, the real rows' plates and heights (the top three's too), the rank numbers
// themselves, and blocks where the face, the name and the number go. Each block shines on its own, a beat later per
// row and per piece, a few passes and then still (skeleton.css); it's gone the moment the rows land, which take exactly its place.
const SK_W = [58, 46, 66, 52, 40, 62, 49, 56, 44, 60]
function BoardSkeleton({ unit, prizes }) {
  return (
    <>
      <div className="lbd-head" style={{ order: -1 }}><span>PLAYER</span><span>{unit}</span></div>
      <div className="lbd-skel" role="status" aria-label="Loading the board" style={{ order: 0 }}>
        {SK_W.map((w, i) => (
          <div key={i} className={`lbd-row lbd-row--${Math.min(i + 1, 4)} sk-piece-row`} aria-hidden="true" style={{ '--sk-d': `${i * 90}ms` }}>
            <span className="lbd-rank">{i + 1}</span>
            <i className="lbd-sk lbd-sk-av" />
            <span className="lbd-name"><i className="lbd-sk lbd-sk-name" style={{ width: `${w}%` }} /></span>
            <span>{prizes && <i className="lbd-sk lbd-sk-sub" />}</span>
            <span className="lbd-val"><i className="lbd-sk lbd-sk-val" /></span>
          </div>
        ))}
      </div>
    </>
  )
}

function BoardList({ boardId, board, busy, failed, retry, unit, me, friends, onEveryone, skip = 0 }) {
  const prizes = boardId === 'potd' || boardId === 'cup' || boardId === 'btw'
  if (board == null) return <BoardSkeleton unit={unit} prizes={prizes} />
  if (board.error) return (
    <Empty center className="lbd-empty" title="Board didn't load" line="Check your connection, then try again.">
      <button className="bap-btn bap-btn--sm" onClick={retry}>TRY AGAIN</button>
    </Empty>
  )
  // (a refresh: a small word in the head, never the skeleton over rows already read)
  const head = (
    <div className="lbd-head" style={{ order: -1 }}>
      <span>PLAYER{busy && <em className="lbd-upd" role="status">LOADING</em>}{failed && <button className="lbd-upd is-err" onClick={retry}>COULDN'T LOAD. RETRY</button>}</span>
      <span>{unit}</span>
    </div>
  )
  if (!board.rows.length) return (
    <>
      {head}
      <Empty center className="lbd-empty" title={friends ? 'No friends on this board' : 'Nobody on this board yet'} line={friends ? 'Add friends from any name on a board.' : 'The first score takes #1.'}>
        {friends && <button className="bap-btn bap-btn--sm" onClick={onEveryone}>SHOW EVERYONE</button>}
      </Empty>
    </>
  )
  const tierSub = boardId === 'rating' || boardId === 'played'
  // (one call for the whole board, so its rows match: any line too long to sit beside a name puts them all under it)
  const line = IS_APP && !prizes && !tierSub && board.rows.some(r => r.sub && r.sub.length > 12)
  return (
    <>
      {head}
      {board.rows.map((r, i) => i < skip ? null : <Row key={r.uid ?? `${r.name}-${i}`} r={r} i={i} me={me} tierSub={tierSub} prizes={prizes} line={line} style={{ order: i < AD_AFTER ? i : i + 2 }} />)}
    </>
  )
}

// One record: its holder and the number. Opens the full board.
// (loading: blocks the holder's and the number's size, the unit already in place, so the row keeps its height;
// a record that didn't load still opens, to its board's retry)
function RecordRow({ b, opts, wait, onOpen, style }) {
  const { res: board } = useBoard(b.id, opts, wait)
  const top = board?.rows?.[0]
  return (
    <button className={`lbd-rec${board == null ? ' is-loading sk-piece-row' : ''}`} style={style} onClick={() => { onOpen(b); sfx('tap') }}>
      <span className="lbd-rec-label">{b.label}</span>
      <span className="lbd-rec-holder">
        {board == null ? <><i className="lbd-sk lbd-sk-rec-av" /><i className="lbd-sk lbd-sk-rec-name" /></>
          : top ? <><AvatarBadge name={top.name} uid={top.uid} size={22} /><NameTag name={top.name || 'Guest'} uid={top.uid} link={false} />{top.pro && <span className="lb-plus-badge" title="BAP Pro">PRO</span>}</>
          : <span className="lbd-rec-none">{board.error ? "Couldn't load. Tap to retry" : 'Open'}</span>}
      </span>
      <span className="lbd-rec-val">{board == null ? <i className="lbd-sk lbd-sk-rec-val" /> : top ? top.display : <b className="lbd-rec-dash">–</b>}<i>{b.unit}</i></span>
    </button>
  )
}

// the app overhaul (12-02): the phone app only; the website keeps its own Ranks (AppLeaderboardsWeb, below)
function AppLeaderboardsApp({ sport, adsDisabled = false }) {
  const p = useProgress()
  const uid = p.user?.id ?? null
  const [tab, setTab] = useState('online')
  const [friendsPick, setFriendsPick] = useFriendsOnly()
  const friendsOn = friendsPick && !!uid   // (signing out with Friends on must not leave empty boards)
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

  // Records and the Daily Grid belong to a sport: starts on the one being played, either can be read
  const [boardSport, setBoardSport] = useState(SPORTS.some(s => s.id === sport) ? sport : 'nfl')
  const positions = useMemo(() => positionsFor(boardSport), [boardSport])
  const [footballPos, setPosition] = useState(() => {
    const all = positionsFor('nfl')
    let last = ''
    try { last = (localStorage.getItem('lastPosition') || '').toUpperCase() } catch {}
    return all.includes(last) ? last : all[0]
  })
  // (baseball: batter or pitcher, its own pick; it starts on the one being played)
  const [baseballPos, setBaseballPos] = useState(() => { try { return localStorage.getItem('baseballPosition') === 'pit' ? 'pit' : 'bat' } catch { return 'bat' } })
  const position = boardSport === 'bucket' ? null : boardSport === 'baseball' ? baseballPos : footballPos
  const [pick, setPick] = useState({ online: 'rating', today: 'daily' })
  const [btMode, setBtMode] = useState('bt')
  const [sxMode, setSxMode] = useState('sx')   // SIXTY FEET's own choice (baseball): wins, this week, HR, K
  const [open, setOpen] = useState(null)   // a record's full board

  const boards = tab === 'online' ? onlineBoards(sport) : tab === 'today' ? todayBoards(sport) : null
  // (the Cup is a cached top 50 that a friend is rarely on: it can't be narrowed to friends)
  // (baseball with no Grid of its own has no Grid tab: it never shows another sport's)
  const shown = boards ? boards.filter(b => !(friendsOn && b.id === 'cup') && !(b.id === 'grid' && boardSport === 'baseball' && !hasGrid('baseball'))) : boards
  const picked = tab === 'records' ? open : shown.find(b => b.id === pick[tab]) ?? shown[0]
  // (soccer has no Daily Grid: on the grid it reads football's)
  const onGrid = picked?.id === 'grid'
  const dataSport = onGrid && !hasGrid(boardSport) ? 'nfl' : boardSport
  const opts = { sport: dataSport, position, uid, friendIds: friendsOn ? friendIds ?? [] : undefined }
  const isBlacktop = picked?.id === 'bt'
  const isSixty = picked?.id === 'sx'
  const current = isBlacktop ? { ...picked, id: btMode, unit: blacktopModes().find(m => m.id === btMode)?.unit ?? picked.unit }
    : isSixty ? { ...picked, id: sxMode, unit: sixtyModes().find(m => m.id === sxMode)?.unit ?? picked.unit } : picked
  // (Friends on before the friends list is in: loading, not an empty board)
  const waitFriends = friendsOn && friendIds == null
  const { res: board, busy, failed, retry } = useBoard(current?.id, opts, waitFriends)
  // the board on screen first; then, when the browser is idle, the boards beside it, so a tap on one paints at once
  const siblings = boards && !board?.error && board && !busy ? shown.map(b => b.id).filter(id => id !== current.id).join() : ''
  useEffect(() => { if (siblings && !waitFriends) prefetchBoards(siblings.split(','), opts) }, [siblings, opts.sport, opts.position, uid, friendsOn && friendIds ? friendIds.join() : ''])

  const records = useMemo(() => recordBoards(boardSport, position), [boardSport, position])
  const groups = useMemo(() => [...new Set(records.map(r => r.group))], [records])

  // (undefined while it loads: its line holds its place)
  const [champ, setChamp] = useState(undefined)
  useEffect(() => { if (tab === 'today' && current?.id === 'cup') lastWeekChampion().then(setChamp, () => setChamp(null)) }, [tab, current?.id])

  // the mobile in-feed ad: one slot, asked for once
  useEffect(() => {
    if (adsDisabled || window.innerWidth > 768) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: AD_ID }])
  }, [adsDisabled])

  const overview = tab === 'records' && !open
  const scrollRef = useRef(null)
  const pickTab = id => { if (id === tab && !open) return; setTab(id); setOpen(null); sfx('tap'); haptic('light'); scrollRef.current?.scrollTo({ top: 0 }) }
  // the top three on a podium over the list (a board with at least three, not the records' overview)
  const podium = !overview && board && !board.error && board.rows.length >= 3
  const prizes = current?.id === 'potd' || current?.id === 'cup' || current?.id === 'btw'

  return (
    <div className="ag-screen lbd-screen hub-fit">
      {/* the bar, the tabs and the pickers stay put; the board scrolls under them; the player's own line is pinned
          over the dock (app overhaul 12-02: a real game's leaderboard) */}
      <header className="hub-top lbd-top2">
        <div className="hub-bar">
          <h1 className="hub-title">Ranks</h1>
          <div className="hub-bar-end">
            {!!uid && (
              <div className="lbd-scope2" role="group" aria-label="Whose scores">
                <button className={friendsOn ? '' : 'is-on'} aria-pressed={!friendsOn} onClick={() => { setFriendsPick(false); sfx('tap') }}>ALL</button>
                <button className={friendsOn ? 'is-on' : ''} aria-pressed={friendsOn} onClick={() => { setFriendsPick(true); sfx('tap') }}>FRIENDS</button>
              </div>
            )}
            <button className="ag-round-btn ovh-root-x" onClick={() => nav('home')} aria-label="Close"><IconClose size={16} /></button>
          </div>
        </div>
        <nav className="hub-tabs hub-tabs--fill" role="tablist" aria-label="Ranks">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => pickTab(id)}>
              {label}
              {tab === id && <motion.span layoutId="lbd-tab" className="hub-tab-line" transition={SPRING_LAYOUT} />}
            </button>
          ))}
        </nav>
        <div className="lbd-pickers">
          {boards && <SubTabs items={shown} value={picked.id} onPick={id => { setPick(s => ({ ...s, [tab]: id })); scrollRef.current?.scrollTo({ top: 0 }) }} label="Boards" />}
          {isBlacktop && <SubTabs items={blacktopModes()} value={btMode} onPick={setBtMode} label="Game size" chips />}
          {isSixty && <SubTabs items={sixtyModes()} value={sxMode} onPick={setSxMode} label="Sixty Feet board" chips />}
          {(overview || current?.id === 'grid') && <SubTabs items={onGrid ? GRID_SPORTS : SPORTS} value={dataSport} onPick={id => { setBoardSport(id); setOpen(null) }} label="Sport" chips />}
          {overview && positions.length > 0 && (/* (baseball's Grid is batters only: no picker there) */
            <SubTabs items={positions.map(x => ({ id: x, label: positionLabel(boardSport, x) }))} value={position} onPick={boardSport === 'baseball' ? setBaseballPos : setPosition} label="Position" chips />
          )}
          {open && (
            <div className="lbd-open">
              <button className="lbd-back" onClick={() => { setOpen(null); sfx('tap') }} aria-label="Back to the records"><IconArrow size={16} style={{ transform: 'rotate(180deg)' }} /></button>
              <h2 className="lbd-title">{open.label}<i>{(boardSport === 'soccer' ? ['SOCCER', open.group] : boardSport === 'baseball' ? [positionLabel('baseball', position), open.group] : [open.group === 'MODES' ? null : position ?? 'BASKETBALL', open.group === 'ALL-TIME' ? 'ALL-TIME' : null]).filter(Boolean).join(', ')}</i></h2>
            </div>
          )}
        </div>
      </header>

      <div className={`hub-scroll lbd-scroll${current && !overview ? ' has-pin' : ''}`} ref={scrollRef}>
        {open?.note && <p className="lbd-note">{open.note}</p>}
        {tab === 'today' && current?.id === 'cup' && (
          <div className="lbd-cupline">
            <span className="lbd-left">{cupLeft()}</span>
            {champ
              ? <span className="lbd-champ2"><small>LAST WEEK</small><NameTag name={champ.name} uid={champ.uid} /><em>{champ.display}</em></span>
              : champ === undefined && <span className="lbd-champ2" aria-hidden="true"><small>LAST WEEK</small><i className="lbd-sk lbd-sk-champ" /></span>}
          </div>
        )}
        {podium && <Podium rows={board.rows.slice(0, 3)} me={uid} unit={current.short ?? current.unit} prizes={prizes} tierSub={current.id === "rating"} />}
        <div className="lbd-list">
          {overview
            ? groups.flatMap((g, gi) => [
                <div key={g} className="lbd-group" style={{ order: gi * 40 }}>{g}</div>,
                ...records.filter(r => r.group === g).map((r, i) => <RecordRow key={`${r.id}${position}`} b={r} opts={opts} wait={waitFriends} onOpen={b => { setOpen(b); scrollRef.current?.scrollTo({ top: 0 }) }} style={{ order: gi * 40 + i + 1 }} />),
              ])
            : <BoardList boardId={current.id} board={board} busy={busy} failed={failed} retry={retry} unit={current.unit} me={uid} friends={friendsOn} onEveryone={() => setFriendsPick(false)} skip={podium ? 3 : 0} />}
          {!adsDisabled && <div id={AD_ID} className="ad-cntr1-mobile lb-list-ad" style={{ order: overview ? 1000 : AD_AFTER }} />}
        </div>
        <ScreenFooter sport={sport} />
      </div>
      {current && !overview && (
        <div className="lbd-pin">
          <Standing boardId={current.id} board={board} unit={current.unit} p={p} sport={sport} boardSport={dataSport} />
        </div>
      )}
    </div>
  )
}

// The website's Ranks, as it was before the app overhaul (the overhaul is the phone app's only)
function AppLeaderboardsWeb({ sport, adsDisabled = false }) {
  const p = useProgress()
  const uid = p.user?.id ?? null
  const [tab, setTab] = useState('online')
  const [friendsPick, setFriendsPick] = useFriendsOnly()
  const friendsOn = friendsPick && !!uid   // (signing out with Friends on must not leave empty boards)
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

  // Records and the Daily Grid belong to a sport: starts on the one being played, either can be read
  const [boardSport, setBoardSport] = useState(SPORTS.some(s => s.id === sport) ? sport : 'nfl')
  const positions = useMemo(() => positionsFor(boardSport), [boardSport])
  const [footballPos, setPosition] = useState(() => {
    const all = positionsFor('nfl')
    let last = ''
    try { last = (localStorage.getItem('lastPosition') || '').toUpperCase() } catch {}
    return all.includes(last) ? last : all[0]
  })
  // (baseball: batter or pitcher, its own pick; it starts on the one being played)
  const [baseballPos, setBaseballPos] = useState(() => { try { return localStorage.getItem('baseballPosition') === 'pit' ? 'pit' : 'bat' } catch { return 'bat' } })
  const position = boardSport === 'bucket' ? null : boardSport === 'baseball' ? baseballPos : footballPos
  const [pick, setPick] = useState({ online: 'rating', today: 'daily' })
  const [btMode, setBtMode] = useState('bt')
  const [sxMode, setSxMode] = useState('sx')   // SIXTY FEET's own choice (baseball): wins, this week, HR, K
  const [open, setOpen] = useState(null)   // a record's full board

  const boards = tab === 'online' ? onlineBoards(sport) : tab === 'today' ? todayBoards(sport) : null
  // (the Cup is a cached top 50 that a friend is rarely on: it can't be narrowed to friends)
  // (baseball with no Grid of its own has no Grid tab: it never shows another sport's)
  const shown = boards ? boards.filter(b => !(friendsOn && b.id === 'cup') && !(b.id === 'grid' && boardSport === 'baseball' && !hasGrid('baseball'))) : boards
  const picked = tab === 'records' ? open : shown.find(b => b.id === pick[tab]) ?? shown[0]
  // (soccer has no Daily Grid: on the grid it reads football's)
  const onGrid = picked?.id === 'grid'
  const dataSport = onGrid && !hasGrid(boardSport) ? 'nfl' : boardSport
  const opts = { sport: dataSport, position, uid, friendIds: friendsOn ? friendIds ?? [] : undefined }
  const isBlacktop = picked?.id === 'bt'
  const isSixty = picked?.id === 'sx'
  const current = isBlacktop ? { ...picked, id: btMode, unit: blacktopModes().find(m => m.id === btMode)?.unit ?? picked.unit }
    : isSixty ? { ...picked, id: sxMode, unit: sixtyModes().find(m => m.id === sxMode)?.unit ?? picked.unit } : picked
  // (Friends on before the friends list is in: loading, not an empty board)
  const waitFriends = friendsOn && friendIds == null
  const { res: board, busy, failed, retry } = useBoard(current?.id, opts, waitFriends)
  // the board on screen first; then, when the browser is idle, the boards beside it, so a tap on one paints at once
  const siblings = boards && !board?.error && board && !busy ? shown.map(b => b.id).filter(id => id !== current.id).join() : ''
  useEffect(() => { if (siblings && !waitFriends) prefetchBoards(siblings.split(','), opts) }, [siblings, opts.sport, opts.position, uid, friendsOn && friendIds ? friendIds.join() : ''])

  const records = useMemo(() => recordBoards(boardSport, position), [boardSport, position])
  const groups = useMemo(() => [...new Set(records.map(r => r.group))], [records])

  // (undefined while it loads: its line holds its place)
  const [champ, setChamp] = useState(undefined)
  useEffect(() => { if (tab === 'today' && current?.id === 'cup') lastWeekChampion().then(setChamp, () => setChamp(null)) }, [tab, current?.id])

  // the mobile in-feed ad: one slot, asked for once
  useEffect(() => {
    if (adsDisabled || window.innerWidth > 768) return
    rampAdd([{ type: 'standard_iab_cntr1', selectorId: AD_ID }])
  }, [adsDisabled])

  const overview = tab === 'records' && !open
  const pickTab = id => { setTab(id); setOpen(null); sfx('tap'); document.querySelector('.lbd-screen')?.scrollTo({ top: 0 }) }

  return (
    <div className="ag-screen lbd-screen">
      <div className="lbd-wrap">
        {/* the page's title bar, the dock's other screens' (eyebrow, title, close to Home) */}
        <header className="ag-screen-head lbd-top">
          <div>
            <h1 className="ag-h1">Ranks</h1>
          </div>
          <button className="ag-round-btn" onClick={() => nav('home')} aria-label="Close"><IconClose size={16} /></button>
        </header>

        <div className="lbd-cols">
        <div className="lbd-side">
        {!!uid && (
          <div className="lbd-scope" role="group" aria-label="Whose scores">
            <button className={friendsOn ? '' : 'is-on'} aria-pressed={!friendsOn} onClick={() => setFriendsPick(false)}>EVERYONE</button>
            <button className={friendsOn ? 'is-on' : ''} aria-pressed={friendsOn} onClick={() => setFriendsPick(true)}>FRIENDS</button>
          </div>
        )}

        <div className="ag-seg lbd-tabs" role="tablist" aria-label="Ranks">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => pickTab(id)}>
              {tab === id && <motion.span layoutId="lbd-tab" className="ag-seg-pill" transition={SPRING_LAYOUT} />}
              {label}
            </button>
          ))}
        </div>

        {boards && <SubTabs items={shown} value={picked.id} onPick={id => setPick(s => ({ ...s, [tab]: id }))} label="Boards" />}
        {isBlacktop && <SubTabs items={blacktopModes()} value={btMode} onPick={setBtMode} label="Game size" />}
        {isSixty && <SubTabs items={sixtyModes()} value={sxMode} onPick={setSxMode} label="Sixty Feet board" />}
        {(overview || current?.id === 'grid') && <SubTabs items={onGrid ? GRID_SPORTS : SPORTS} value={dataSport} onPick={id => { setBoardSport(id); setOpen(null) }} label="Sport" />}
        {overview && positions.length > 0 && (/* (baseball's Grid is batters only: no picker there) */
          <SubTabs items={positions.map(x => ({ id: x, label: positionLabel(boardSport, x) }))} value={position} onPick={boardSport === 'baseball' ? setBaseballPos : setPosition} label="Position" />
        )}
        {open && (
          <button className="lbd-back" onClick={() => { setOpen(null); sfx('tap') }}><IconArrow size={16} style={{ transform: 'rotate(180deg)' }} /> RECORDS</button>
        )}
        {open && <h2 className="lbd-title">{open.label}<i>{(boardSport === 'soccer' ? ['SOCCER', open.group] : boardSport === 'baseball' ? [positionLabel('baseball', position), open.group] : [open.group === 'MODES' ? null : position ?? 'BASKETBALL', open.group === 'ALL-TIME' ? 'ALL-TIME' : null]).filter(Boolean).join(', ')}</i>{open.note && <em>{open.note}</em>}</h2>}

        {tab === 'today' && current?.id === 'cup' && <div className="lbd-left">{cupLeft()}</div>}
        {current && <Standing boardId={current.id} board={board} unit={current.unit} p={p} sport={sport} boardSport={dataSport} />}
        {tab === 'today' && current?.id === 'cup' && (champ
          ? <div className="lbd-champ"><span>LAST WEEK'S CHAMPION</span><b><NameTag name={champ.name} uid={champ.uid} /></b><em>{champ.display}</em></div>
          : champ === undefined && <div className="lbd-champ" aria-hidden="true"><span>LAST WEEK'S CHAMPION</span><b><i className="lbd-sk lbd-sk-champ" /></b><em><i className="lbd-sk lbd-sk-champ-val" /></em></div>)}

        </div>

        <div className="lbd-list">
          {overview
            ? groups.flatMap((g, gi) => [
                <div key={g} className="lbd-group" style={{ order: gi * 40 }}>{g}</div>,
                ...records.filter(r => r.group === g).map((r, i) => <RecordRow key={`${r.id}${position}`} b={r} opts={opts} wait={waitFriends} onOpen={setOpen} style={{ order: gi * 40 + i + 1 }} />),
              ])
            : <BoardList boardId={current.id} board={board} busy={busy} failed={failed} retry={retry} unit={current.unit} me={uid} friends={friendsOn} onEveryone={() => setFriendsPick(false)} />}
          {!adsDisabled && <div id={AD_ID} className="ad-cntr1-mobile lb-list-ad" style={{ order: overview ? 1000 : AD_AFTER }} />}
        </div>
        </div>
      </div>
      <ScreenFooter sport={sport} />
    </div>
  )
}

export default function AppLeaderboards(props) {
  return IS_APP ? <AppLeaderboardsApp {...props} /> : <AppLeaderboardsWeb {...props} />
}
