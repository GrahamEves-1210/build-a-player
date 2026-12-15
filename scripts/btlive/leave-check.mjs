// BLACKTOP LIVE online, fair play (12-15, the owner: auto-forfeit protection and leaver penalties, in the worker so it
// can't be dodged). Through the real room (live/src/btlive.js) and the leavers' book (live/src/games.js):
//   - a line that stalls and comes back inside the reconnect window, however often, is never leaving: no forfeit, and
//     a line only down at the final is no leaver either
//   - one gone the whole window has left: his loss (a forfeit), the other side's win, and the leaver is booked
//   - 2v2: the man whose own teammate left loses no rating if his side then loses
//   - the lobby's cooldown: two early exits in a day are free, the third sits him out 5 min, more add 5 (max 30)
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

// a queue's 1v1 or 2v2 (index.js goLive), everyone in
function made(mode = '1v1') {
  const n = mode === '2v2' ? 4 : 2
  const r = new BtLiveRoom(null, env)
  r.setUp({ code: 'TEST01', mode, at: Date.now(), keys: {}, players: [...Array(n).keys()].map(i => ({ vid: `v${i}`, uid: `u${i}`, name: `P${i}`, team: i % 2, pos: 'guard', build: {} })) })
  clearTimeout(r.showTimer)
  const ws = [...Array(n).keys()].map(() => fakeWs())
  for (let i = 0; i < n; i++) r.onMessage(ws[i], JSON.stringify({ t: 'hello', vid: `v${i}` }))
  r.stop()
  return { r, ws }
}
const idx = (r, vid) => r.seats.findIndex(x => x.vid === vid)
// play n ticks; the seats in down are quiet (their lines gone), the rest heard every tick
function play(r, ticks, down = []) {
  for (let t = 0; t < ticks && r.g.phase !== 'over'; t++) {
    const now = Date.now()
    r.seats.forEach(x => { if (!down.includes(x.vid)) x.seat.heard = now; else x.seat.heard = 0 })
    r.tickOnce(now)
  }
}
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
  let n = 0
  while (!r.seats[idx(r, 'v1')].out && n++ < 30 * HZ) play(r, 1, ['v1'])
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
console.log(fails ? `${fails} FAILED` : 'all ok')
process.exitCode = fails ? 1 : 0
