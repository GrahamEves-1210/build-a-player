// Win streak check (owner 12-02): the live server's streaks (live/src/streak.js) go up with a win, back to 0 with a
// loss or a forfeit, stand on a walkover; every seat's streak shows with his name in the lobbies and queues (an
// account's from the server, never what the phone says; a guest's as his phone keeps it); the auction, the Blacktop
// room and the Blacktop Live room book them at the end and tell the room. In-process, no network: the database is a
// fake one here (online_streaks and bump_streak), and the run without the table (the .sql not run yet) is checked too.
// Run: node scripts/win-streak-check.mjs
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
let failed = 0
let reset = () => {}
const check = async (name, fn) => {
  reset()
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.split('\n')[0]}`) }
}

// the fake database: sessions, accounts, the streaks table (null: not there yet), the RPCs
const ACCOUNTS = { 'tok-hot': { id: 'uid-hot', username: 'HOTHAND' }, 'tok-cold': { id: 'uid-cold', username: 'coldfront' }, 'tok-mid': { id: 'uid-mid', username: 'midrange' } }
let TABLE = {}            // `${uid}:${mode}` → streak
const realFetch = globalThis.fetch
globalThis.fetch = async (url, init = {}) => {
  const u = String(url)
  if (!u.startsWith('https://db.test/')) return realFetch(url, init)
  const tok = (init.headers?.Authorization ?? '').replace('Bearer ', '')
  const acc = ACCOUNTS[tok]
  if (u.includes('/auth/v1/user')) return acc ? Response.json({ id: acc.id, user_metadata: {} }) : new Response('no', { status: 401 })
  if (u.includes('/rest/v1/accounts')) return Response.json(acc ? [{ username: acc.username }] : [])
  if (u.includes('/rpc/bump_rating')) return Response.json([{ rating: 800, best: 800, played: 1 }])
  if (u.includes('/rest/v1/vs_results')) return new Response(null, { status: 201 })
  if (TABLE == null && (u.includes('online_streaks') || u.includes('bump_streak'))) return new Response('{"code":"42P01"}', { status: 404 })
  if (u.includes('/rest/v1/online_streaks')) {
    const uid = decodeURIComponent(u.match(/user_id=eq\.([^&]+)/)[1])
    return Response.json(Object.entries(TABLE).filter(([k]) => k.startsWith(`${uid}:`)).map(([k, v]) => ({ mode: k.split(':')[1], streak: v })))
  }
  if (u.includes('/rpc/bump_streak')) {
    const b = JSON.parse(init.body)
    const k = `${b.p_user}:${b.p_mode}`
    TABLE[k] = b.p_won ? (TABLE[k] ?? 0) + 1 : 0
    return Response.json([{ streak: TABLE[k], best: TABLE[k] }])
  }
  return new Response('not found', { status: 404 })
}
const env0 = () => ({ SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc' })
const phone = () => { const got = []; return { got, send: d => got.push(JSON.parse(d)), close() { this.closed = true }, last: t => [...got].reverse().find(m => m.t === t) } }

try {
  const S = await vite.ssrLoadModule('/live/src/streak.js')
  const { nextStreak, blacktopResults, bookStreaks, seatStreak, cleanStreak, resetStreakCache } = S
  reset = resetStreakCache
  const { auctionResults, AuctionQueue, AuctionRoom } = await vite.ssrLoadModule('/live/src/auction.js')
  const { Lobby, Room } = await vite.ssrLoadModule('/live/src/index.js')
  const { BtLiveRoom } = await vite.ssrLoadModule('/live/src/btlive.js')
  const { pub } = await vite.ssrLoadModule('/live/src/queue.js')
  Lobby.GO_MS = 0

  await check('the rule: a win +1, a loss or a forfeit back to 0, anything else stands', () => {
    assert.equal(nextStreak(0, 'win'), 1)
    assert.equal(nextStreak(4, 'win'), 5)
    assert.equal(nextStreak(4, 'loss'), 0)
    assert.equal(nextStreak(4, 'forfeit'), 0)
    assert.equal(nextStreak(4, 'walkover'), 4)
    assert.equal(nextStreak(4, undefined), 4)
    assert.equal(nextStreak(-3, 'win'), 1)
    assert.equal(nextStreak(999, 'win'), 999)
  })
  await check('a streak a phone says is cleaned (whole, 0 to 999)', () => {
    assert.equal(cleanStreak(5), 5); assert.equal(cleanStreak('9'), 0); assert.equal(cleanStreak(2.5), 0); assert.equal(cleanStreak(-1), 0); assert.equal(cleanStreak(1e6), 999)
    assert.equal(pub({ vid: 'a', streak: 7 }).streak, 7)
    assert.equal(pub({ vid: 'a', streak: 'lots' }).streak, 0)
  })
  await check('Blacktop results: winners win, losers lose, the man who left forfeits, a win over nobody is a walkover', () => {
    const r = blacktopResults([{ vid: 'a', team: 0 }, { vid: 'b', team: 0, out: true }, { vid: 'c', team: 1 }], 0)
    assert.deepEqual(r.map(x => x.result), ['win', 'forfeit', 'loss'])
    const w = blacktopResults([{ vid: 'a', team: 0 }, { vid: 'c', team: 1, out: true }], 0)
    assert.deepEqual(w.map(x => x.result), ['walkover', 'forfeit'])
    const gone = blacktopResults([{ vid: 'a', team: 0, out: true }, { vid: 'c', team: 1, out: true }], -1)
    assert.deepEqual(gone.map(x => x.result), ['forfeit', 'forfeit'])
    // King of the Hill: each man his own side
    const k = blacktopResults([{ vid: 'a', team: 0 }, { vid: 'b', team: 1 }, { vid: 'c', team: 2, out: true }], 1)
    assert.deepEqual(k.map(x => x.result), ['loss', 'win', 'forfeit'])
  })
  await check('auction results: first a win, the rest a loss, a quitter a forfeit; the last man left a walkover', () => {
    const r = auctionResults([{ vid: 'a', place: 1 }, { vid: 'b', place: 2 }, { vid: 'c', place: 3, forfeit: true }])
    assert.deepEqual(r.map(x => x.result), ['win', 'loss', 'forfeit'])
    const w = auctionResults([{ vid: 'a', place: 1 }, { vid: 'b', place: 2, forfeit: true }])
    assert.deepEqual(w.map(x => x.result), ['walkover', 'forfeit'])
  })
  await check('booking: three wins make three, a loss puts it back to 0, each mode its own', async () => {
    TABLE = {}
    const env = env0()
    for (let i = 0; i < 3; i++) await bookStreaks(env, 'auction', [{ vid: 'v1', uid: 'uid-hot', result: 'win' }])
    assert.equal(TABLE['uid-hot:auction'], 3)
    assert.equal((await seatStreak(env, 'auction', 'uid-hot', 0)), 3)
    const b = await bookStreaks(env, 'blacktop', [{ vid: 'v1', uid: 'uid-hot', result: 'win' }])
    assert.equal(b.v1, 1)
    assert.equal(TABLE['uid-hot:auction'], 3, 'Blacktop never touches the auction streak')
    const l = await bookStreaks(env, 'auction', [{ vid: 'v1', uid: 'uid-hot', result: 'loss' }])
    assert.equal(l.v1, 0)
    assert.equal(await seatStreak(env, 'auction', 'uid-hot', 0), 0, 'the cache takes the booked one')
    const w = await bookStreaks(env, 'auction', [{ vid: 'v1', uid: 'uid-hot', result: 'walkover' }])
    assert.equal(w.v1, undefined, 'a walkover books nothing')
    assert.equal(TABLE['uid-hot:auction'], 0)
  })
  await check('a guest: the server works his out from what he came in with, saves nothing', async () => {
    TABLE = {}
    const out = await bookStreaks(env0(), 'blacktop', [{ vid: 'g1', uid: null, had: 4, result: 'win' }, { vid: 'g2', uid: null, had: 6, result: 'loss' }])
    assert.deepEqual(out, { g1: 5, g2: 0 })
    assert.deepEqual(TABLE, {})
    assert.equal(await seatStreak(env0(), 'blacktop', null, 7), 7)
    assert.equal(await seatStreak(env0(), 'compete', null, 7), 0, 'no streak outside the two modes')
  })

  // the Blacktop lobby: the account's streak comes from the server, never from the phone; a guest's as said
  await check('Blacktop lobby: a seat shows the account streak from the server, a guest his own', async () => {
    TABLE = { 'uid-hot:blacktop': 5, 'uid-hot:auction': 2 }
    const env = env0()
    const L = new Lobby({}, env)
    await L.fetch(new Request('https://lobby/hold?size=1', { method: 'POST', body: JSON.stringify({ players: [] }) }))
    const a = phone(), g = phone()
    await L.onMessage(a, JSON.stringify({ t: 'hello', vid: 'va', key: 'ka', token: 'tok-hot', dev: 'd1', streak: 99 }))
    await L.onMessage(g, JSON.stringify({ t: 'hello', vid: 'vg', key: 'kg', token: null, dev: 'd2', streak: 4 }))
    await L.onMessage(a, JSON.stringify({ t: 'seat', slot: '0x', pos: 'guard' }))
    const st = L.state()
    assert.equal(st.spots['0x'].streak, 5, `the account's own (not the 99 the phone said): ${JSON.stringify(st.spots['0x'])}`)
    assert.equal(st.here.find(p => p.vid === 'vg').streak, 4)
    for (const t of Object.values(L.tables)) if (t.go?.timer) clearTimeout(t.go.timer)
  })
  await check('Blacktop lobby without the table (the .sql not run): every streak 0, the lobby works', async () => {
    TABLE = null
    const env = env0()
    const L = new Lobby({}, env)
    await L.fetch(new Request('https://lobby/hold?size=1', { method: 'POST', body: JSON.stringify({ players: [] }) }))
    const a = phone()
    await L.onMessage(a, JSON.stringify({ t: 'hello', vid: 'vq', key: 'kq', token: 'tok-cold', dev: 'd9' }))
    await L.onMessage(a, JSON.stringify({ t: 'seat', slot: '0x', pos: 'big' }))
    assert.equal(L.state().spots['0x'].name, 'coldfront')
    assert.equal(L.state().spots['0x'].streak, 0)
    const out = await bookStreaks(env, 'blacktop', [{ vid: 'vq', uid: 'uid-cold', result: 'win' }])
    assert.deepEqual(out, {})
  })

  // the auction: the queue's seats carry the streak; the room books it at the end and tells everyone
  await check('auction room: first place +1, second back to 0, the room is told', async () => {
    TABLE = { 'uid-hot:auction': 2, 'uid-cold:auction': 6 }
    const env = env0()
    const R = new AuctionRoom({}, env)
    R.m = { players: [{ vid: 'va', uid: 'uid-hot', name: 'HOTHAND', streak: 2 }, { vid: 'vb', uid: 'uid-cold', name: 'coldfront', streak: 6 }, { vid: 'vg', uid: null, name: 'Guest', streak: 3 }] }
    R.ranked = [{ ...R.m.players[0], place: 1 }, { ...R.m.players[1], place: 2 }, { ...R.m.players[2], place: 3 }]
    const ws = phone(); R.conns.set(ws, 'va')
    await R.rate()
    assert.equal(TABLE['uid-hot:auction'], 3)
    assert.equal(TABLE['uid-cold:auction'], 0)
    const m = ws.last('streaks')
    assert.deepEqual(m?.streaks, { va: 3, vb: 0, vg: 0 })
  })
  await check('Blacktop room (3v3, simulated): the winners +1, the losers 0, the man who was out 0', async () => {
    TABLE = { 'uid-hot:blacktop': 2, 'uid-cold:blacktop': 4, 'uid-mid:blacktop': 1 }
    const env = env0()
    const R = new Room({}, env)
    const players = [
      { vid: 'a', uid: 'uid-hot', team: 0, pos: 'guard', streak: 2 }, { vid: 'b', uid: null, team: 0, pos: 'guard', streak: 1 }, { vid: 'c', uid: 'uid-mid', team: 0, pos: 'big', streak: 1 },
      { vid: 'd', uid: 'uid-cold', team: 1, pos: 'guard', streak: 4 }, { vid: 'e', uid: null, team: 1, pos: 'guard', streak: 3 }, { vid: 'f', bot: true, team: 1, pos: 'big' },
    ]
    R.m = { players, practice: false, size: 3, final: { afk: ['c'] }, phase: 'result', locks: {}, votes: new Set() }
    const ws = phone(); R.conns.set(ws, 'a')
    // (the game's replay is lib/blacktopPlay's, Room.settle; this is the booking it ends with: team 0 won, c was out)
    await R.bookStreaksFor(0, new Set(['c']))
    assert.deepEqual(ws.last('streaks')?.streaks, { a: 3, b: 2, c: 0, d: 0, e: 0 })
    assert.equal(TABLE['uid-hot:blacktop'], 3); assert.equal(TABLE['uid-mid:blacktop'], 0); assert.equal(TABLE['uid-cold:blacktop'], 0)
    assert.equal(R.m.players.find(p => p.vid === 'a').streak, 3, 'a rematch\'s seats carry the new ones')
    assert.equal(R.snapshot('a').streaks.a, 3, 'a reconnect sees them')
  })
  await check('Blacktop Live (1v1): the winner +1 and told, the loser 0; the seats show the streak', async () => {
    TABLE = { 'uid-hot:blacktop': 2, 'uid-cold:blacktop': 5 }
    const env = env0()
    const R = new BtLiveRoom(null, env)
    R.setUp({ code: 'ABC123', mode: '1v1', keys: {}, at: Date.now(), players: [
      { vid: 'va', uid: 'uid-hot', name: 'HOTHAND', streak: 2, team: 0, pos: 'guard', build: { jumpShot: 80 } },
      { vid: 'vb', uid: 'uid-cold', name: 'coldfront', streak: 5, team: 1, pos: 'big', build: { jumpShot: 70 } },
    ] })
    clearTimeout(R.showTimer)
    assert.deepEqual(R.seats.map(x => x.streak), [2, 5])
    const ws = phone(), wb = phone()
    R.seats[0].ws = ws; R.seats[1].ws = wb; R.conns.set(ws, 'va'); R.conns.set(wb, 'vb')
    R.g = { phase: 'over', mode: '1v1', winner: 0, gone: [] }; R.seed = 's1'
    R.seats.forEach(x => { x.came = true })   // (both played it: btlive.js books nothing for a man never placed in it)
    await R.book()
    assert.equal(TABLE['uid-hot:blacktop'], 3)
    assert.equal(TABLE['uid-cold:blacktop'], 0)
    assert.deepEqual(ws.last('streaks')?.streaks, { va: 3, vb: 0 })
    assert.deepEqual(R.seats.map(x => x.streak), [3, 0], 'a rematch in the same room shows the new ones')
  })
  await check('Blacktop Live: a man who quits forfeits (0), the one left beat nobody (stands)', async () => {
    TABLE = { 'uid-hot:blacktop': 4, 'uid-cold:blacktop': 5 }
    const env = env0()
    const R = new BtLiveRoom(null, env)
    R.setUp({ code: 'ABC124', mode: '1v1', keys: {}, at: Date.now(), players: [
      { vid: 'va', uid: 'uid-hot', name: 'HOTHAND', streak: 4, team: 0, pos: 'guard', build: {} },
      { vid: 'vb', uid: 'uid-cold', name: 'coldfront', streak: 5, team: 1, pos: 'guard', build: {} },
    ] })
    clearTimeout(R.showTimer)
    R.seats[0].ws = phone(); R.conns.set(R.seats[0].ws, 'va')
    R.g = { phase: 'over', mode: '1v1', winner: 0, gone: [false, true] }; R.seed = 's2'
    R.seats.forEach(x => { x.came = true })
    await R.book()
    assert.equal(TABLE['uid-hot:blacktop'], 4)
    assert.equal(TABLE['uid-cold:blacktop'], 0)
  })
  await check('the auction queue hello: an account streak from the server, the phone\'s ignored', async () => {
    TABLE = { 'uid-hot:auction': 7 }
    const env = env0()
    const Q = new AuctionQueue({}, env)
    Q.sport = 'nfl'; Q.pos = 'any'; Q.count = () => {}
    const a = phone(), g = phone()
    await Q.onMessage(a, JSON.stringify({ t: 'hello', vid: 'qa', token: 'tok-hot', dev: 'x1', streak: 1 }))
    await Q.onMessage(g, JSON.stringify({ t: 'hello', vid: 'qg', token: null, dev: 'x2', streak: 3 }))
    const list = a.last('queue').list
    clearTimeout(Q.timer)
    assert.equal(list.find(p => p.vid === 'qa').streak, 7)
    assert.equal(list.find(p => p.vid === 'qg').streak, 3)
  })
} finally {
  await vite.close()
}
console.log(failed ? `\n${failed} failed` : '\nall ok')
process.exit(failed ? 1 : 0)
