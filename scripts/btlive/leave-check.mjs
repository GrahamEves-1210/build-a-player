// BLACKTOP LIVE online, fair play (12-15, the owner: auto-forfeit protection and leaver penalties, in the worker so it
// can't be dodged). Through the real room (live/src/btlive.js) and the leavers' book (live/src/games.js):
//   - a line that stalls and comes back inside the reconnect window, however often, is never leaving: no forfeit, and
//     a line only down at the final is no leaver either
//   - one gone the whole window has left: his loss (a forfeit), the other side's win, and the leaver is booked
//   - 2v2: the man whose own teammate left loses no rating if his side then loses
//   - the lobby's cooldown: two early exits in a day are free, the third sits him out 5 min, more add 5 (max 30)
//   - (12-18, a player: "it doesn't put me in the game, now I have to wait 30 minutes") a match that never started for
//     him is never leaving: a 1v1 the other man never dialled into (no game, nothing booked, a late call told nostart),
//     a 2v2 seat whose device never came (the CPU has him, he can still take him over; called out, no penalty), a
//     device in the room that never played a moment (a hidden tab), a match that never reached him (never in the
//     build), the build clock running out on him (his forfeit, no cooldown). LEAVE in the build and QUIT still count
// Bundle and run from the repo root:
//   node_modules/.bin/esbuild scripts/btlive/leave-check.mjs --bundle --platform=node --format=esm --outfile=/tmp/lv.mjs \
//     --define:import.meta.env='{"DEV":false}' --loader:.json=json && node /tmp/lv.mjs
import { BtLiveRoom } from '../../live/src/btlive.js'
import { Games } from '../../live/src/games.js'
import { HZ } from '../../src/lib/btlive/index.js'

let fails = 0
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) fails++ }
const fakeWs = () => { const w = { got: [], send(d) { w.got.push(d) }, close() {} }; return w }
const leaves = []
// the leavers' book: a stand-in for the GAMES binding (one Games object, storage in a Map)
const store = new Map()
const games = new Games({ blockConcurrencyWhile: f => f(), storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, v) }, list: async () => new Map() }, acceptWebSocket() {}, getWebSockets: () => [] })
const env = { SUPABASE_URL: 'http://sb', SUPABASE_SERVICE_ROLE_KEY: 'k', GAMES: { idFromName: n => n, get: () => ({ fetch: async (u, o) => { if (u.endsWith('/leave')) leaves.push(JSON.parse(o.body).keys); return games.fetch(new Request(u, o)) } }) } }
const calls = []
globalThis.fetch = async (url, o) => { const b = JSON.parse(o.body); calls.push([url.split('/').pop(), b]); return { ok: true, status: 200, json: async () => [{ rating: 800 + (b.p_delta ?? 0) }] } }

// a queue's 1v1 or 2v2 (index.js goLive), everyone in (absent: the seats whose devices don't dial in; extra: each
// seat's flags from the build room, seen / quit / out)
function made(mode = '1v1', { absent = [], extra = {} } = {}) {
  const n = mode === '2v2' ? 4 : 2
  const r = new BtLiveRoom(null, env)
  r.setUp({ code: 'TEST01', mode, at: Date.now(), keys: {}, players: [...Array(n).keys()].map(i => ({ vid: `v${i}`, uid: `u${i}`, name: `P${i}`, team: i % 2, pos: 'guard', build: {}, ...(extra[`v${i}`] ?? {}) })) })
  clearTimeout(r.showTimer)
  const ws = [...Array(n).keys()].map(() => fakeWs())
  for (let i = 0; i < n; i++) if (!absent.includes(`v${i}`) && !extra[`v${i}`]?.out) r.onMessage(ws[i], JSON.stringify({ t: 'hello', vid: `v${i}` }))
  if (!r.g) r.begin()
  r.stop()
  return { r, ws }
}
// a device's input, as the game screen sends it every tick it's up
const input = (r, x) => r.onMessage(x.ws, JSON.stringify({ t: 'in', k: (x.seat.k ?? -1) + 1 }))
const idx = (r, vid) => r.seats.findIndex(x => x.vid === vid)
// play n ticks; the seats in down are quiet (their lines gone), the rest send their input every tick (a seat with no
// device in the room sends nothing)
function play(r, ticks, down = []) {
  for (let t = 0; t < ticks && r.g.phase !== 'over'; t++) {
    const now = Date.now()
    r.seats.forEach(x => { if (!down.includes(x.vid) && x.ws && !x.out) input(r, x); else if (down.includes(x.vid)) x.seat.heard = 0 })
    r.tickOnce(now)
  }
}
// play until the seat is out (or the game's over), its line quiet: ticks it took
function awayOut(r, vid, cap = 30 * HZ) { let n = 0; while (!r.seats[idx(r, vid)].out && r.g.phase !== 'over' && n++ < cap) play(r, 1, [vid]); return n }
const booked = async r => { calls.length = 0; await r.book(); return { delta: Object.fromEntries(calls.filter(c => /^bump_rating/.test(c[0])).map(([, b]) => [b.p_user, b.p_delta])), res: Object.fromEntries(calls.filter(c => c[0] === 'vs_results').map(([, b]) => [b.user_id, b.result])) } }

{ // stalls inside the window, again and again: never leaving
  const { r } = made()
  for (let k = 0; k < 4; k++) { play(r, 12 * HZ, ['v1']); play(r, 2 * HZ) }
  ok(!r.seats[idx(r, 'v1')].out && r.g.phase !== 'over', 'his line down 12 s four times over (48 s in all), back each time inside the 20 s window: still in the game')
  // his line down at the very end, a stall inside the window: no leaver at the final
  r.g.phase = 'over'; r.g.winner = r.seats[idx(r, 'v1')].team
  r.seats[idx(r, 'v1')].ws = null; r.seats[idx(r, 'v1')].awayT = 3 * HZ
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(res.u1 === 'win' && delta.u1 === 20 && !leaves.length, `a line stalled at the final (3 s) is no leaver: he wins it as he played it (${JSON.stringify(res)}, nobody booked as leaving)`)
}
{ // gone the whole window: he has left it
  const { r } = made()
  play(r, 2 * HZ)
  const n = awayOut(r, 'v1')
  r.seats[idx(r, 'v1')].ws = null
  ok(r.seats[idx(r, 'v1')].out && r.g.phase === 'over' && r.g.winner === r.seats[idx(r, 'v0')].team && n > 19 * HZ, `gone 20 s straight: he has left it, the other man has the win (after ${(n / HZ).toFixed(1)} s)`)
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(res.u1 === 'forfeit' && delta.u1 === -20 && res.u0 === 'win' && delta.u0 === 20, `booked: his forfeit (-20), the other man's win (+20) (${JSON.stringify(delta)})`)
  ok(leaves.length === 1 && leaves[0].includes('u:u1') && leaves[0].includes('v:v1') && !leaves[0].some(k => /u0|v0/.test(k)), 'the leaver (and only he) goes in the leavers\' book')
}
{ // 2v2: his teammate leaves, his side then loses: no rating lost for him
  const { r } = made('2v2')
  const quitter = r.seats.find(x => x.vid === 'v2'), mate = r.seats.find(x => x !== quitter && x.team === quitter.team)
  play(r, HZ)
  r.onMessage(r.seats[idx(r, 'v2')].ws, JSON.stringify({ t: 'quit' })); r.stop()
  r.g.phase = 'over'; r.g.winner = 1 - quitter.team
  const { delta, res } = await booked(r)
  ok(delta[quitter.uid] === -20 && res[quitter.uid] === 'forfeit', 'QUIT in 2v2: his forfeit (-20)')
  ok(!delta[mate.uid] && res[mate.uid] === 'loss', `his teammate, left to play it out with the CPU, loses it on the record but no rating (${JSON.stringify(delta)})`)
  ok(r.seats.filter(x => x.team !== quitter.team).every(x => delta[x.uid] === 20), 'the other side: +20 each')
}
{ // the cooldown
  store.clear()
  const cd = async keys => (await (await games.fetch(new Request('https://games/cooldown', { method: 'POST', body: JSON.stringify({ keys }) }))).json()).until
  const leave = keys => games.fetch(new Request('https://games/leave', { method: 'POST', body: JSON.stringify({ keys }) }))
  await leave(['u:a', 'v:a']); await leave(['u:a', 'v:a'])
  ok(!(await cd(['u:a'])), 'two early exits in a day: no wait')
  await leave(['u:a', 'v:a'])
  const t3 = await cd(['u:a']) - Date.now()
  ok(t3 > 4.9 * 60000 && t3 <= 5 * 60000, `the third: a ${(t3 / 60000).toFixed(1)} min wait`)
  await leave(['v:a'])
  const t4 = await cd(['u:x', 'v:a']) - Date.now()
  ok(t4 > 9.9 * 60000 && t4 <= 10 * 60000, `the fourth (on the same device, signed out): ${(t4 / 60000).toFixed(1)} min`)
  ok(!(await cd(['u:b', 'v:b'])), 'someone else: no wait')
  const old = (store.get('lv:u:a') || []).map(t => t - 25 * 60 * 60 * 1000); store.set('lv:u:a', old); store.delete('lv:v:a')
  ok(!(await cd(['u:a', 'v:a'])), 'a day later: no wait')
}
// ── 12-18: a match that never started for him is never leaving ──
const keysOf = () => leaves.flat()
{ // 2v2: his device never dials in by the tip. The CPU has his man; he's called out after the window; no penalty
  const { r } = made('2v2', { absent: ['v2'] })
  ok(!!r.g && !r.seats[idx(r, 'v2')].out, '2v2 a man short at the tip: the game goes on, the CPU has his man, he is not out yet')
  play(r, 2 * HZ, ['v2'])
  const n = awayOut(r, 'v2')
  ok(r.seats[idx(r, 'v2')].out && n > 15 * HZ, `never came: out after the window (${(n / HZ + 2).toFixed(1)} s in)`)
  r.g.phase = 'over'; r.g.winner = 0
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(!keysOf().some(k => /v2|u2/.test(k)), 'never placed in it: not booked as leaving (no cooldown)')
  ok(!('u2' in delta) && !('u2' in res), `and nothing on his record or rating (${JSON.stringify(res)})`)
}
{ // 2v2: his device dials in late, inside the window: he takes his man over and plays
  const { r } = made('2v2', { absent: ['v2'] })
  play(r, 5 * HZ, ['v2'])
  const w = fakeWs(); r.onMessage(w, JSON.stringify({ t: 'hello', vid: 'v2' })); r.stop()
  ok(w.got.some(d => { const m = JSON.parse(d); return m.t === 'seat' && m.seats[m.i] && !m.seats[m.i].cpu }), 'late, inside the window: he gets his own man, not a CPU')
  play(r, 30 * HZ)
  ok(!r.seats[idx(r, 'v2')].out, 'and plays on (30 s), never called out')
}
{ // a device in the room that never sends a thing (a hidden tab at the tip): called out, no penalty, no result
  const { r } = made()
  const n = awayOut(r, 'v1')
  ok(r.seats[idx(r, 'v1')].out && r.g.phase === 'over' && n > 19 * HZ, '1v1, his screen never played a moment: called out after the window, the other man wins')
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(!leaves.length, 'never played a moment of it: nobody booked as leaving')
  ok(res.u0 === 'win' && delta.u0 === 20 && !('u1' in res) && !('u1' in delta), `the other man has his win; nothing for him (${JSON.stringify(res)})`)
}
{ // the match never reached him (his device never in the build: seen false): the other man plays the CPU; no penalty
  const { r } = made('1v1', { extra: { v1: { out: true, seen: false } } })
  ok(!!r.g && r.seats[idx(r, 'v1')].out, 'never in the build: the CPU has his seat from the tip')
  play(r, 3 * HZ)
  r.g.phase = 'over'; r.g.winner = r.seats[idx(r, 'v0')].team
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(!leaves.length && !('u1' in res) && !('u1' in delta) && res.u0 === 'win', `nothing booked for him, not as leaving either (${JSON.stringify(res)})`)
}
{ // the build clock ran out on him (in the build, not done): his forfeit, but no cooldown
  const { r } = made('1v1', { extra: { v1: { out: true, seen: true } } })
  r.g.phase = 'over'; r.g.winner = r.seats[idx(r, 'v0')].team
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(res.u1 === 'forfeit' && delta.u1 === -20 && !leaves.length, `build clock ran out: a forfeit (-20), not booked as leaving (${JSON.stringify(res)})`)
}
{ // LEAVE in the build (he left it himself): his forfeit, and booked as leaving
  const { r } = made('1v1', { extra: { v1: { out: true, seen: true, quit: true } } })
  r.g.phase = 'over'; r.g.winner = r.seats[idx(r, 'v0')].team
  leaves.length = 0
  const { delta, res } = await booked(r)
  ok(res.u1 === 'forfeit' && delta.u1 === -20 && leaves.length === 1 && leaves[0].includes('v:v1') && !leaves[0].some(k => /0/.test(k)), 'LEAVE in the build: a forfeit, and booked as leaving')
}
{ // a real QUIT mid-game: still a forfeit and still booked as leaving
  const { r } = made()
  play(r, 3 * HZ)
  leaves.length = 0; calls.length = 0
  r.onMessage(r.seats[idx(r, 'v1')].ws, JSON.stringify({ t: 'quit' })); r.stop()
  await new Promise(res => setTimeout(res, 50))   // (a 1v1 quit ends it: the room books it there and then)
  const delta = Object.fromEntries(calls.filter(c => /^bump_rating/.test(c[0])).map(([, b]) => [b.p_user, b.p_delta])), res = Object.fromEntries(calls.filter(c => c[0] === 'vs_results').map(([, b]) => [b.user_id, b.result]))
  ok(r.g.phase === 'over' && res.u1 === 'forfeit' && delta.u1 === -20 && leaves.length === 1 && leaves[0].includes('u:u1') && leaves[0].includes('v:v1'), 'QUIT mid-game: a forfeit, and booked as leaving')
}
{ // 1v1: the other man never dials in. No game, nothing booked; he's told it didn't start, and so is a late call
  const was = Date.now
  const r = new BtLiveRoom(null, env)
  r.setUp({ code: 'TEST02', mode: '1v1', at: Date.now() - 19500, keys: {}, players: [0, 1].map(i => ({ vid: `n${i}`, uid: `nu${i}`, name: `N${i}`, team: i, pos: 'guard', build: {} })) })
  const w0 = fakeWs(); r.onMessage(w0, JSON.stringify({ t: 'hello', vid: 'n0' }))
  leaves.length = 0; calls.length = 0
  await new Promise(res => setTimeout(res, 1100))
  const got = w0.got.map(d => JSON.parse(d))
  ok(!r.g && got.some(m => m.t === 'requeue' && m.why === 'nostart'), '1v1, the other man never dialled in: no game, he\'s told it didn\'t start')
  const w1 = fakeWs(); r.onMessage(w1, JSON.stringify({ t: 'hello', vid: 'n1' }))
  ok(!r.g && w1.got.map(d => JSON.parse(d)).some(m => m.t === 'gone' && m.why === 'nostart'), 'the late man\'s call: it didn\'t start (never left on TIPPING OFF)')
  ok(!leaves.length && !calls.length, 'nothing booked, nobody booked as leaving')
  Date.now = was
}
console.log(fails ? `${fails} FAILED` : 'all ok')
process.exitCode = fails ? 1 : 0
