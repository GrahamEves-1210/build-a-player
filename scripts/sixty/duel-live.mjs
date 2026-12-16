// SIXTY FEET, end to end against a real worker (wrangler dev, workerd): two scripted players take the lobby's spots,
// build both cards from their own seeded spins (core.js dealSpin, as the build screen deals), and play every pitch
// with cpu.js (RULES_V 2, the turn-based duel) on the state each `open` carries: one pick a side a turn, as a device
// sends it, with a simulated line (--rtt). The booking goes to a stand-in Supabase here, so the check reads what
// the room booked. It starts its own wrangler dev unless --server is given.
//   bash scripts/franchise2/run.sh scripts/sixty/duel-live.mjs [--watch] [--drop=15000|25000] [--quit] [--rtt=80]
//   (--server=ws://127.0.0.1:8831 to use a worker already running with
//    --var SUPABASE_URL:http://127.0.0.1:8832 --var SUPABASE_SERVICE_ROLE_KEY:svc --var SIXTY_LIVE:1 --var SIXTY_BEAT:0.1)
// Checks:
//   (every run) the two take QUICK MATCH: both are told who they drew (`found`, the other's name) before `match`
//   --lobby  the queue alone, no game: a cancel, a drop in the MATCH FOUND count (the other waits on), three devices
//            where the third waits, a drop while waiting cleaned up at once, and an older app's `seat` still matched
//   base     one game played to the end; one book_sixty_game; two vs_results 'sixty' (position 'duel'); two rating
//            bumps with mode 'sixty' (sixtyDelta); two streaks 'sixty'; each player told his rating and streak
//   --watch  a third socket watches from the first pitch: it never sees a call before `result`, nobody sees the roll
//            secret before `final`, and the secret in `final` replays every pitch to the same result
//   --drop=N one player's line goes for N ms mid-game: under T.AWAY_FORFEIT he's back in the same seat (the full
//            snapshot, the CPU played his calls meanwhile) and the game books as usual; over it he's a forfeit
//   --quit   one player quits three games running at the first pitch: each a forfeit (-20), and the third earns him
//            the shared leavers' cooldown (the lobby bumps him)
import http from 'node:http'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { cpuPitch, cpuBat } from '../../src/lib/sixty/cpu.js'
import { illegal, newMatch, openPA } from '../../src/lib/sixty/rules.js'
import { playTurn } from '../../src/lib/sixty/engine.js'
import { PROTO_V } from '../../src/lib/sixty/proto.js'
import { botCards, cleanSixty, cardOf } from '../../src/lib/sixty/core.js'
import { sixtyDelta } from '../../src/lib/rating.js'
import { seeded } from '../../src/lib/rng.js'

const args = process.argv.slice(2)
const arg = (k, d) => args.find(x => x.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d
const PORT = Number(arg('port', 8831)), STUB = Number(arg('stub', PORT + 1))
let SERVER = arg('server', null)
const WATCH = args.includes('--watch'), QUIT = args.includes('--quit'), DROP = Number(arg('drop', 0)) || 0
const RTT = Number(arg('rtt', 80)), BEAT = arg('beat', '0.1'), V = args.includes('--v')
const MAX_SECS = Number(arg('secs', 900))
const T0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s]`, ...a)
let fails = 0
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) fails++ }
const wait = ms => new Promise(r => setTimeout(r, ms))

// ── the stand-in Supabase ──
const booked = { vs: [], rating: [], streak: [], game: [], flags: [], pairs: 0 }
const users = {}
const stub = http.createServer((req, res) => {
  let body = ''
  req.on('data', c => { body += c })
  req.on('end', () => {
    const u = req.url, tok = (req.headers.authorization ?? '').replace('Bearer ', '')
    const json = (o, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    if (u.startsWith('/auth/v1/user')) return users[tok] ? json({ id: users[tok].id, user_metadata: {} }) : json({}, 401)
    if (u.startsWith('/rest/v1/accounts')) { const who = Object.values(users).find(x => u.includes(x.id)); return json(who ? [{ username: who.name }] : []) }
    if (u.startsWith('/rest/v1/online_streaks')) return json([])
    if (u.startsWith('/rest/v1/rpc/bump_rating')) { const b = JSON.parse(body); booked.rating.push({ ...b, fn: u.split('/').pop() }); return json([{ rating: 1000 + b.p_delta }]) }
    if (u.startsWith('/rest/v1/rpc/bump_streak')) { const b = JSON.parse(body); booked.streak.push(b); return json([{ streak: b.p_won ? 4 : 0, best: 4 }]) }
    if (u.startsWith('/rest/v1/rpc/book_sixty_game')) { booked.game.push(JSON.parse(body).p); return json(true) }
    if (u.startsWith('/rest/v1/sixty_games')) { booked.pairs++; return json([]) }
    if (u.startsWith('/rest/v1/sixty_flags')) { booked.flags.push(JSON.parse(body)); res.writeHead(201); return res.end() }
    if (u.startsWith('/rest/v1/vs_results')) { booked.vs.push({ ...JSON.parse(body), as: req.headers['x-bap-user'] }); res.writeHead(201); return res.end() }
    json({}, 404)
  })
})
await new Promise(r => stub.listen(STUB, '127.0.0.1', r))

// ── the worker: wrangler dev, its own state folder each run ──
let wr = null
const bail = code => { try { wr?.kill('SIGINT') } catch {} try { stub.close() } catch {} process.exit(code) }
if (!SERVER) {
  const root = process.cwd(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sixty-wr-'))
  const bin = path.join(root, 'live/node_modules/.bin/wrangler')
  wr = spawn(bin, ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', dir, '--show-interactive-dev-session=false',
    '--var', `SUPABASE_URL:http://127.0.0.1:${STUB}`, '--var', 'SUPABASE_SERVICE_ROLE_KEY:svc', '--var', 'SIXTY_LIVE:1', '--var', `SIXTY_BEAT:${BEAT}`],
  { cwd: path.join(root, 'live'), env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  const ready = new Promise((res, rej) => {
    const on = d => { out += d; if (V) process.stdout.write(d); if (/Ready on/.test(out)) res() }
    wr.stdout.on('data', on); wr.stderr.on('data', on)
    wr.on('exit', c => rej(new Error(`wrangler exited ${c}\n${out.slice(-2000)}`)))
    setTimeout(() => rej(new Error(`wrangler not ready\n${out.slice(-2000)}`)), 90000)
  })
  try { await ready } catch (e) { console.log('FAIL', e.message); bail(1) }
  wr.stdout.on('data', d => { if (V || /Error|error|Uncaught/.test(String(d))) process.stdout.write(`[wrangler] ${d}`) })
  wr.stderr.on('data', d => { if (V || /Error|Uncaught/.test(String(d))) process.stdout.write(`[wrangler] ${d}`) })
  SERVER = `ws://127.0.0.1:${PORT}`
  log('wrangler dev ready')
}
setTimeout(() => { console.log('FAIL timed out'); bail(1) }, MAX_SECS * 1000)

const sock = p => new WebSocket(`${SERVER}${p}`)
const SECRETS = []   // every message every socket saw before its game's final, to look for the secret in

// ── one player ──
function player(n, slot) {
  const vid = `sx${n}-${Math.random().toString(36).slice(2, 8)}`, key = `k-${vid}`, token = `tok-${vid}`
  users[token] = { id: `00000000-0000-4000-8000-00000000000${n}`, name: `Tester${n}` }
  const P = { n, vid, uid: users[token].id, slot, seen: [], results: 0, games: 0, quits: 0 }
  P.ready = new Promise(res => { P.end = res })
  // a line with RTT ms of round trip: half each way
  const up = (ws, m) => setTimeout(() => { if (ws.readyState === 1) ws.send(JSON.stringify(m)) }, RTT / 2)
  P.lobbyJoin = () => {
    const lobby = P.lobby = sock('/sixty/lobby')
    let asked = false
    lobby.onopen = () => up(lobby, { t: 'hello', vid, key, token, dev: `dev-${vid}` })
    lobby.onmessage = e => {
      const m = JSON.parse(e.data)
      if (m.t === 'err') { P.err = m; log(`P${n} lobby err ${m.code}`); return }
      if (m.t === 'bumped') { P.bumped = m; log(`P${n} bumped ${m.why ?? ''} ${m.mins ?? ''}`); if (P.onBumped) P.onBumped(m); return }
      // one tap: QUICK MATCH (the lobby seats him with whoever is waiting, or makes him the one waiting)
      if (m.t === 'lobby' && !asked) { asked = true; up(lobby, { t: 'quick' }) }
      if (m.t === 'found') { P.found = m; P.foundAt = Date.now() }
      if (m.t === 'match') { P.code = m.code; P.match = m; P.matchAt = Date.now(); lobby.close(); P.room(m.code) }
    }
  }
  P.room = (code, again = false) => {
    const ws = P.ws = sock(`/sixty/room/${code}`)
    P.dropped = false
    ws.onopen = () => {
      up(ws, { t: 'hello', v: PROTO_V, vid, key, token })
      P.ping = setInterval(() => up(ws, { t: 'ping', c: Date.now(), r: RTT, q: 'good' }), 1500)
    }
    ws.onclose = () => clearInterval(P.ping)
    ws.onmessage = e => setTimeout(() => onRoom(JSON.parse(e.data), e.data, ws), RTT / 2)
    if (!again) P.games++
  }
  function onRoom(m, raw, ws) {
    if (ws !== P.ws) return
    if (m.t !== 'final') SECRETS.push(raw)
    P.seen.push(m.t)
    if (m.t === 'pong') { P.off = m.now - (m.c + RTT / 2); return }
    if (m.t === 'sp') return up(ws, { t: 'spr', c: m.c })
    if (m.t === 'err') { P.err = m; log(`P${n} room err ${m.code}`); return }
    if (m.t === 'room') {
      P.seat = m.you; P.snap = m
      if (m.state) P.s = m.state
      if (V) log(`P${n} room ${m.phase} seat ${m.you}${m.open ? ` open ${m.open.pn}` : ''}`)
      if (m.phase === 'build' && !P.sent) {
        P.sent = true; P.buildEnds = m.buildEnds ?? m.clock?.buildEnds
        const cards = botCards(m.code, vid, 0.6)
        // the chips go up one by one, as the build screen places them, then the finished cards
        let k = 0
        for (const side of ['bat', 'pit']) {
          const chips = Object.entries(cards[side])
          for (let j = 1; j <= chips.length; j++) setTimeout(() => up(ws, { t: 'card', side, build: Object.fromEntries(chips.slice(0, j)), done: j === chips.length }), 40 * k++)
        }
        P.cards = cards
      }
      if (m.open && m.phase === 'game') onOpen({ pn: m.open.pn, role: m.open.role, win: m.open.win }, ws)
      // back after it was over (a drop past the window): the snapshot says how it ended
      if (m.phase === 'over' && !P.final && m.state) { P.final = { ended: m.state.ended, winner: m.state.winner, back: true }; log(`P${n} back to a game that's over: ${m.state.ended}`); setTimeout(() => P.end(), 1500) }
      P.reconnecting = false
      return
    }
    if (m.t === 'open') return onOpen(m, ws)
    if (m.t === 'pitch') { P.oldPitch = true; return }
    if (m.t === 'result') {
      P.s = m.state; P.results++
      P.log ??= []; P.log.push(m)
      if (V && n === 0) log(`pn ${m.pn} ${m.res.kind}${m.res.play ? ` ${m.res.play.kind}` : ''} ${m.state.score.join('-')} inn ${m.state.inning}${m.state.half ? 'b' : 't'} ${m.state.outs} out`)
      // --drop: P1's line goes away for DROP ms once the game is going
      if (DROP && n === 1 && P.results === 4 && !P.didDrop) {
        P.didDrop = true; P.dropped = true
        log(`P1 drops for ${DROP} ms`)
        clearInterval(P.ping); ws.close()
        setTimeout(() => { log('P1 dials back'); P.reconnecting = true; P.room(P.code, true) }, DROP)
      }
      return
    }
    if (m.t === 'final') { P.final = m; log(`P${n} final ${m.ended}, winner seat ${m.winner} (P${n} is seat ${P.seat})`); setTimeout(() => P.end(), 4000); return }
    if (m.t === 'rated') { P.rated = m; return }
    if (m.t === 'streaks') { P.streaks = m; return }
    if (m.t === 'away' || m.t === 'back') { (P.aways ??= []).push(m); return }
  }
  function onOpen(m, ws) {
    if (!P.s || P.called === m.pn) return
    P.called = m.pn
    // --quit: he quits at the first pitch
    if (QUIT && n === 1) { P.quits++; log(`P1 QUITS game ${P.games}`); up(ws, { t: 'quit' }); return }
    if (m.state) P.s = m.state
    P.opens = (P.opens ?? 0) + 1
    if (m.win?.qc) P.qcs = (P.qcs ?? 0) + 1
    const r = seeded(`${vid}:${m.pn}`), s = P.s
    if (m.role === 'pit') {
      const c = cpuPitch(s, r, { skill: 0.8 })
      P.mine = c
      setTimeout(() => up(ws, { t: 'call', pn: m.pn, pit: c }), 60 + r() * 140)
    } else if (m.role === 'bat') {
      const c = cpuBat(s, r, { skill: 0.8 })
      P.bc = c
      setTimeout(() => up(ws, { t: 'call', pn: m.pn, bat: c }), 60 + r() * 140)
    }
  }
  return P
}

// ── a watcher: what he sees, checked as it comes ──
function watcher(code) {
  const W = { msgs: [], leaks: [] }
  const ws = W.ws = sock(`/sixty/room/${code}`)
  ws.onopen = () => ws.send(JSON.stringify({ t: 'watch' }))
  ws.onmessage = e => {
    const m = JSON.parse(e.data), raw = e.data
    W.msgs.push(m)
    if (m.t !== 'final') SECRETS.push(raw)
    // a call before its result: the target, the sit, the look, the effort or the release, anywhere but `result`
    if (m.t !== 'result' && (/"(cell|sit|look)":/.test(raw) || /"swing":"/.test(raw) || (/"mine":/.test(raw) && !/"mine":null/.test(raw)))) W.leaks.push(m.t)
    if (m.t === 'open' && m.role !== 'watch') W.leaks.push('open role')
  }
  return W
}

// ── run ──
if (args.includes('--lobby')) { await lobbyRun(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); bail(fails ? 1 : 0) }
const ps = [player(0, 'a'), player(1, 'b')]
ps[0].lobbyJoin()
await wait(400)
ps[1].lobbyJoin()
let W = null
if (WATCH) {
  const t = setInterval(() => {
    if (ps[0].code && ps[0].s && ps[0].results >= 1 && !W) {
      clearInterval(t); W = watcher(ps[0].code); log('a watcher comes in')
      // the hub's LIVE NOW list (/games): this game, kind 'sixty'
      const g = sock('/games'); W.list = []
      g.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'games') W.list.push(...m.games) }
      setTimeout(() => g.close(), 8000)
    }
  }, 100)
}

if (QUIT) {
  // three games, P1 quitting each at the first pitch; then he tries for a spot again
  for (let g = 1; g <= 3; g++) {
    await Promise.all(ps.map(p => p.ready))
    ok(ps[0].final?.ended === 'forfeit' && ps[0].final.winner === ps[0].seat, `game ${g}: P1 quit, a forfeit, P0 wins`)
    if (g < 3) {
      for (const p of ps) { p.ready = new Promise(res => { p.end = res }); p.final = null; p.sent = false; p.called = null; p.s = null; try { p.ws.close() } catch {} }
      ps[0].lobbyJoin(); await wait(400); ps[1].lobbyJoin()
    }
  }
  for (const p of ps) try { p.ws.close() } catch {}
  await wait(1000)
  const bumped = new Promise(res => { ps[1].onBumped = res; setTimeout(() => res(null), 5000) })
  ps[1].lobbyJoin()
  const b = await bumped
  ok(b?.why === 'cooldown' && b.mins >= 1, `after three quits the lobby sits him out (${b ? `${b.why} ${b.mins} min` : 'no bump'})`)
  const f = booked.vs.filter(r => r.user_id === ps[1].uid)
  ok(f.length === 3 && f.every(r => r.result === 'forfeit' && r.match_type === 'sixty'), `three forfeits on his record (${f.map(r => r.result).join(', ')})`)
  const rq = booked.rating.filter(r => r.p_user === ps[1].uid)
  ok(rq.length === 3 && rq.every(r => r.p_delta === sixtyDelta({ forfeit: true }) && r.p_mode === 'sixty'), `each -20 (${rq.map(r => r.p_delta).join(', ')})`)
  console.log(fails ? `\n${fails} FAILED` : '\nall passed')
  bail(fails ? 1 : 0)
}

await Promise.all(ps.map(p => p.ready))
await wait(1000)
for (const p of ps) { clearInterval(p.ping); try { p.ws.close() } catch {} }
try { W?.ws.close() } catch {}

const [A, B] = ps
ok(ps.every((p, i) => p.found?.opp?.name === `Tester${1 - i}` && p.found.in > 0 && p.matchAt >= p.foundAt), `QUICK MATCH: each was told who he drew before the match (${ps.map(p => p.found?.opp?.name).join(', ')}, in ${A.found?.in} ms)`)
const fin = A.final
const s = A.s
ok(!!fin && !!B.final && fin.winner === B.final.winner && fin.ended === B.final.ended, `both saw the same final (${fin?.ended}, ${s?.score?.join('-')}, ${s?.inning} inn, ${A.results} pitches)`)
ok(ps.every(p => p.buildEnds > Date.now() - 3600e3), 'the build snapshot carried buildEnds')
ok(s && illegal(s).length === 0, `the final state is legal ${s ? illegal(s).join(', ') : ''}`)
const forfeitWanted = DROP > 20000
if (forfeitWanted) ok(fin?.ended === 'forfeit' && fin.winner === A.seat, `a ${DROP} ms drop is a forfeit: P0 wins (${fin?.ended})`)
else ok(['final', 'walkoff', 'cap'].includes(fin?.ended), `played to the end (${fin?.ended})`)
if (DROP && !forfeitWanted) {
  ok(A.aways?.some(m => m.t === 'away' && m.seat === B.seat) && A.aways?.some(m => m.t === 'back' && m.seat === B.seat), 'P0 saw P1 go AWAY and come back in his seat')
  ok(B.seat === 1 || B.seat === 0, `P1's snapshot on his return named his seat (${B.seat})`)
}
ok(booked.game.length === 1 && booked.game[0].code === A.code, `one book_sixty_game (${booked.game.length})`)
const g = booked.game[0]
if (g) {
  ok(g.ended === fin.ended && g.home_runs + g.away_runs === s.score[0] + s.score[1], `the game row matches the final (${g.ended} ${g.away_runs}-${g.home_runs})`)
  ok(g.lines.length === 2 && g.lines.every(l => Number.isInteger(l.bat.pa) && Number.isInteger(l.pit.outs)), 'both stat lines booked')
}
ok(booked.vs.length === 2 && booked.vs.every(r => r.match_type === 'sixty' && r.position === 'duel' && r.as === r.user_id), `two vs_results 'sixty' (${booked.vs.map(r => r.result).join(', ')})`)
ok(booked.rating.length === 2 && booked.rating.every(r => r.p_mode === 'sixty' && r.fn === 'bump_rating_mode'), `two rating bumps, mode 'sixty' (${booked.rating.map(r => r.p_delta).join(', ')})`)
for (const p of ps) {
  const won = fin.winner === p.seat, left = forfeitWanted && p.n === 1
  const want = sixtyDelta({ won, forfeit: left, shutout: won && s.score[1 - p.seat] === 0 && !left && fin.ended !== 'forfeit' })
  const r = booked.rating.find(x => x.p_user === p.uid), v = booked.vs.find(x => x.user_id === p.uid)
  ok(r?.p_delta === want && v?.result === (left ? 'forfeit' : won ? 'win' : 'loss'), `P${p.n}: ${v?.result} ${r?.p_delta} (wants ${want})`)
  if (!left) ok(p.rated?.[p.seat]?.delta === want && p.rated?.ratings?.[p.seat]?.delta === want && p.rated.ratings[p.seat].rating === 1000 + want, `P${p.n} was told his rating (${JSON.stringify(p.rated?.ratings?.[p.seat])})`)
}
// (a forfeit: the leaver's goes to 0; the winner's stands, a walkover, as Blacktop's)
ok(booked.streak.length === (forfeitWanted ? 1 : 2) && booked.streak.every(x => x.p_mode === 'sixty'), `${forfeitWanted ? "the leaver's streak" : 'two streaks'} 'sixty' (${booked.streak.map(x => x.p_won).join(', ')})`)
ok(ps.every(p => p.match?.seat === p.seat && p.match?.key === `k-${p.vid}`), `match named each one's seat and key back (${ps.map(p => p.match?.seat).join(', ')})`)
if (!forfeitWanted) ok(ps.every(p => p.streaks?.[p.seat] != null && p.streaks?.streaks?.[p.seat] != null), 'each was told his streak')
// the cards the room played are each seat's own spins, at real ratings
for (const p of ps) {
  const want = cardOf(cleanSixty(p.cards, p.code, p.vid), `Tester${p.n}`)
  ok(JSON.stringify(s.cards[p.seat].bat) === JSON.stringify(want.bat) && JSON.stringify(s.cards[p.seat].pit) === JSON.stringify(want.pit), `P${p.n} played his own spun cards`)
}
// nobody saw the secret before final, and with it the whole game replays the same (every call, as `result` revealed it)
// (numbers equal to 1e-9: the worker's engine and Node's may differ in a float's last digit)
const sameish = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a)) : a && b && typeof a === 'object' ? typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => sameish(a[k], b[k])) : a === b)
ok(!!fin.secret && SECRETS.every(raw => !raw.includes(fin.secret)), 'the roll secret went out only in final')
{
  // every turn, from the state before it, the revealed picks and the secret: the same new state (the quick count
  // included); a game the wall clock ended is the room's own call, so each turn starts from the room's state
  let x = newMatch({ seed: A.code, cards: s.cards, home: s.home }), same = 0, n = 0
  for (const m of A.log ?? []) {
    if (m.state.pn !== x.pn + 1) break
    n++
    const t = playTurn(openPA(x, fin.secret), m.call.pit, m.call.bat, fin.secret)
    if (sameish({ ...t.state, ms: 0 }, { ...m.state, ms: 0 }) || (m.state.ended === 'cap' && t.state.pn === m.state.pn)) same++
    else if (!A.diffShown) { A.diffShown = true; for (const k of Object.keys(m.state)) if (k !== 'ms' && JSON.stringify(t.state[k]) !== JSON.stringify(m.state[k])) console.log(`     turn ${m.pn} differs at ${k}: replay ${JSON.stringify(t.state[k]).slice(0, 160)} room ${JSON.stringify(m.state[k]).slice(0, 160)}`) }
    x = m.state
  }
  ok(n > 10 && same === n, `with the secret, every turn replays to the same new state (${same}/${n})`)
}
ok(ps.every(p => !p.oldPitch), 'no PROTO_V 1 pitch step: the result comes straight after the picks')
ok(A.qcs > 5, `the plate appearances opened at their quick counts (${A.qcs} opens carried one)`)
if (WATCH) {
  ok(!!W && W.msgs.some(m => m.t === 'room' && m.you === 'watch') && W.msgs.some(m => m.t === 'result'), `the watcher saw the game (${W?.msgs.length} messages)`)
  ok(W && W.leaks.length === 0, `the watcher never saw a call before its result (${W?.leaks.slice(0, 5).join(', ')})`)
  ok(W && W.msgs.some(m => m.t === 'final'), 'the watcher saw the final')
  ok(W?.list?.some(g => g.kind === 'sixty' && g.code === A.code && g.size == null && g.players?.length === 2), `the game was on /games as kind 'sixty' (${W?.list?.length} entries)`)
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed')
bail(fails ? 1 : 0)

// ── --lobby: the queue on its own ──
async function lobbyRun() {
  let k = 0
  const client = (label, { seat = null } = {}) => {
    const vid = `lq${k++}-${Math.random().toString(36).slice(2, 7)}`, key = `k-${vid}`, token = `tok-${vid}`
    users[token] = { id: `10000000-0000-4000-8000-0000000000${String(k).padStart(2, '0')}`, name: label }
    const C = { label, vid, msgs: [], has: t => C.msgs.some(m => m.t === t), last: t => [...C.msgs].reverse().find(m => m.t === t) }
    C.ws = sock('/sixty/lobby')
    C.ready = new Promise(res => { C.ws.onopen = () => { C.ws.send(JSON.stringify({ t: 'hello', vid, key, token, dev: `dev-${vid}` })); setTimeout(res, 300) } })
    C.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t !== 'lobby') C.msgs.push(m); else C.tables = m.tables }
    C.send = m => C.ws.send(JSON.stringify(m))
    C.quick = () => C.send({ t: 'quick' })
    C.close = () => { try { C.ws.close() } catch {} }
    return C
  }
  // (waits on the line, never a fixed sleep for a match: a slow first call to the cooldown can hold a seat a moment)
  const until = async (f, ms = 9000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(100); return f() }
  const O = client('Watcher')                 // a line on the menu, never queued: sees the counts
  await O.ready
  const n = () => O.last('looking')?.n
  // a cancel
  const c = client('Cee'); await c.ready
  c.quick(); await until(() => c.has("waiting") && n() === 1)
  ok(c.has('waiting') && n() === 1, `one tap: he's waiting, and the menu reads 1 looking (${n()})`)
  c.send({ t: 'quick', cancel: true }); await wait(600)
  ok(n() === 0, `a cancel takes him out of the queue (${n()} looking)`)
  // a drop in the count: the one left waits on
  c.msgs = []; c.quick(); await wait(500)
  const d = client('Dee'); await d.ready
  d.quick(); await until(() => c.has("found") && d.has("found"))
  ok(c.last('found')?.opp?.name === 'Dee' && d.last('found')?.opp?.name === 'Cee' && d.last('found').in > 2000, `a full table: both told who they drew, the match in ${d.last('found')?.in} ms`)
  d.close(); await wait(600)
  ok(c.has('lost') && n() === 1, `his opponent's line drops in the count: he's told and waits on (${n()} looking)`)
  await wait(3000)
  ok(!c.has('match'), 'nobody is matched with a line that\'s gone')
  // the next one in plays him
  const e = client('Eee'); await e.ready
  e.quick(); await until(() => c.last('match') && e.last('match'))
  ok(c.last('match') && e.last('match') && c.last('match').code === e.last('match').code && c.last('match').seat !== e.last('match').seat, `the next tap plays him: one room, two seats (${c.last('match')?.code})`)
  c.close(); e.close(); await wait(400)
  // three devices: two are matched, the third waits
  const [f, g, h] = [client('Eff'), client('Gee'), client('Aitch')]
  await Promise.all([f.ready, g.ready, h.ready])
  f.quick(); await wait(150); g.quick(); await wait(150); h.quick(); await until(() => f.last('match') && g.last('match')); await until(() => n() === 1, 3000)
  ok(f.last('match') && g.last('match') && f.last('match').code === g.last('match').code, 'three taps: the first two are matched')
  ok(!h.has('match') && !h.has('found') && h.has('waiting') && n() === 1, `...and the third waits (${n()} looking)`)
  if (n() !== 1) console.log('     tables', JSON.stringify(O.tables?.map(t => [t.id, Object.entries(t.spots).map(([k, v]) => `${k}:${v?.name ?? '-'}`).join(' '), t.go ?? ''])), 'f', JSON.stringify(f.msgs.map(m => m.t)), 'g', JSON.stringify(g.msgs.map(m => m.t)), 'h', JSON.stringify(h.msgs.map(m => m.t)))
  // a drop while waiting: out at once
  h.close(); await wait(500)
  ok(n() === 0, `his line drops while he waits: out of the queue at once (${n()} looking)`)
  f.close(); g.close()
  // the same account twice: never against himself
  const i1 = client('Same'); await i1.ready
  i1.quick(); await wait(300)
  // (a second device signed in to the same account: its session maps to the same uid)
  const i2 = client('Same'); users[`tok-${i2.vid}`].id = users[`tok-${i1.vid}`].id; await i2.ready
  i2.quick(); await wait(500)
  ok(i2.last('bumped')?.why === 'account' && !i1.has('found'), `the same account from a second device is turned away (${i2.last('bumped')?.why})`)
  i1.close(); i2.close(); await wait(300)
  // an older app's seat by hand still plays
  const j = client('Jay'), l = client('Ell'); await Promise.all([j.ready, l.ready])
  j.send({ t: 'seat', table: 1, spot: 'a' }); await wait(200); l.send({ t: 'seat', table: 1, spot: 'b' }); await until(() => j.last('match') && l.last('match'))
  ok(j.last('match') && l.last('match') && j.last('match').code === l.last('match').code, 'an older app\'s seat (table 1, A and B) is still matched')
  j.close(); l.close(); O.close()
}
