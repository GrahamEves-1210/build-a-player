// BLACKTOP 1V1 / 2V2 played live: the hand-off from the lobby's room (live/src/index.js Room) to Blacktop Live's
// referee (live/src/btlive.js BtLiveRoom), in-process, no network. Checks:
//   - every phone in it says bl: the room goes live, and the live room gets each seat's build as the server checked it
//     against his seeded spins (a pick never dealt plays as a free agent), his team, his seat key and his look
//   - a phone without bl in it (an older app): the old game, as before (no final.live), and the old room books it
//   - a seat that never finished building is the CPU's from the tip (out: a forfeit) and nobody waits on it
//   - 2v2: one man quits, the CPU takes his man and it goes on; his partner quits too, that side has lost. Booked:
//     the two still in win, the two who left forfeit, on the 2v2 record
// Run: node scripts/btlive/lobby-live-check.mjs
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
let fails = 0
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) fails++ }

const booked = []
const realFetch = globalThis.fetch
globalThis.fetch = async (url, init = {}) => {
  const u = String(url)
  if (!u.startsWith('https://db.test/')) return realFetch(url, init)
  if (u.includes('/rpc/bump_rating')) { const b = JSON.parse(init.body); booked.push({ rating: b }); return Response.json([{ rating: 1000 + b.p_delta }]) }
  if (u.includes('/rest/v1/vs_results')) { booked.push({ vs: JSON.parse(init.body) }); return new Response(null, { status: 201 }) }
  return new Response('no', { status: 404 })
}

try {
  const { Room, Lobby, liveGrades } = await vite.ssrLoadModule('/live/src/index.js')
  Lobby.GO_MS = 0   // (a full table tips off at once here: the three-second MATCH FOUND is lobby-tables-check's)
  const { BtLiveRoom } = await vite.ssrLoadModule('/live/src/btlive.js')
  const core = await vite.ssrLoadModule('/src/lib/blacktopCore.js')
  const { dealTeam, dealPlayer } = await vite.ssrLoadModule('/src/lib/seatSpin.js')

  function buildSeat(code, vid, pos) {
    const { types, teams, pool } = core.seatKit(pos)
    const plan = { seed: core.seatSeed(code, vid), respinSeed: core.seatRespinSeed(code, vid) }
    const draftable = new Set(pool.map(q => q.team))
    const wheel = (teams.some(t => draftable.has(t.short)) ? teams.filter(t => draftable.has(t.short)) : [...teams]).sort((a, b) => a.short.localeCompare(b.short))
    const rosterOf = team => pool.filter(q => q.team === team.short).sort((a, b) => a.name.localeCompare(b.name))
    const build = Object.fromEntries(types.map(t => [t, null]))
    for (let i = 0; types.some(t => !build[t]); i++) {
      const team = dealTeam({ ...plan, sorted: wheel, i, free: false })
      const p = dealPlayer({ ...plan, roster: rosterOf(team), team, i, draw: 0, own: false, free: false })
      const t = types.filter(k => !build[k])[0]
      build[t] = { type: t, val: p.attrs[t], qb: p.short, qbFull: p.name, team: p.team, number: p.number ?? null, spin: { i, how: 'spin', d: 0 } }
    }
    return build
  }
  const fakeWs = () => { const w = { got: [], send(d) { w.got.push(JSON.parse(d)) }, close() {} }; return w }
  const env = () => {
    const inits = []
    return { inits, SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc', BTLIVE_ROOM: { idFromName: n => n, get: (id, o) => ({ fetch: async (u, init) => { inits.push({ id, hint: o?.locationHint ?? null, body: JSON.parse(init.body) }); return new Response('ok') } }) } }
  }
  const stopRoom = room => { for (const id of room.timers) clearTimeout(id); room.timers.clear() }
  // a device's input, as its game screen sends it (a man whose screen never played a moment of it was never placed in
  // it: btlive.js book books nothing for him)
  let inK = 0
  const inp = (r, ...ws) => { for (const w of ws) r.onMessage(w, JSON.stringify({ t: 'in', k: ++inK })) }

  // ── a 1v1 lobby room: both phones live; one sends a pick he was never dealt ──
  {
    const E = env(), code = 'LIVE01'
    const room = new Room({}, E)
    const players = [{ vid: 'a', name: 'Alpha', uid: 'ua', pos: 'guard', team: 0, slot: '0x', bot: false }, { vid: 'b', name: 'Bravo', uid: 'ub', pos: 'big', team: 1, slot: '1x', bot: false }]
    await room.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ code, players, practice: false, size: 1, keys: { a: 'ka', b: 'kb' } }) }))
    const wa = fakeWs(), wb = fakeWs()
    await room.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a', key: 'ka', bl: 1 }))
    await room.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b', key: 'kb', bl: 1 }))
    const ba = buildSeat(code, 'a', 'guard'), bb = buildSeat(code, 'b', 'big')
    const cheat = { ...bb, size: { ...bb.size, qbFull: 'Victor Wembanyama', team: 'SAS', val: 11 } }
    const legitSize = bb.size.qbFull === 'Victor Wembanyama'
    await room.onMessage(wa, JSON.stringify({ t: 'build', build: ba, filled: 8, done: true }))
    await room.onMessage(wb, JSON.stringify({ t: 'build', build: cheat, filled: 8, done: true }))
    await new Promise(r => setTimeout(r, 20))
    const fin = wa.got.find(m => m.t === 'final')?.final
    ok(fin?.live === code, 'both phones can play live: the final says final.live (the live room\'s code)')
    const init = E.inits[0]?.body
    ok(init?.mode === '1v1' && init.players.length === 2 && init.keys.a === 'ka' && init.keys.b === 'kb', 'the live room is made 1v1 with both seats and their seat keys')
    const pa = init?.players.find(p => p.vid === 'a'), pb = init?.players.find(p => p.vid === 'b')
    ok(core.seatKit('guard').types.every(t => pa.build[t].val === Math.min(11, ba[t].val)), 'the guard plays the grades his own spins dealt')
    ok(legitSize || pb.build.size.val === core.FREE_AGENT_VAL, `a pick never dealt plays as a free agent (size ${pb?.build.size.val})`)
    ok(pa.team === 0 && pb.team === 1 && pa.pos === 'guard' && pb.pos === 'big', 'each on the side and at the position the lobby gave him')
    ok(pa.look?.player === ba.basketballIQ.qbFull, 'his man wears the face of the player his Basketball IQ came from')
    // the old room books nothing for a live game
    booked.length = 0
    room.m.phase = 'result'; await room.settle()
    ok(booked.length === 0, 'the lobby room books nothing for a live game (the live room does)')
    stopRoom(room)
  }

  // ── 12-18: the match never reached one of them (his device never in the build); another LEAVEs the build ──
  {
    const E = env(), code = 'LIVE08'
    const room = new Room({}, E)
    const players = [{ vid: 'a', name: 'A', uid: 'ua', pos: 'guard', team: 0, slot: '0g0', bot: false }, { vid: 'b', name: 'B', uid: 'ub', pos: 'big', team: 0, slot: '0b', bot: false },
      { vid: 'c', name: 'C', uid: 'uc', pos: 'guard', team: 1, slot: '1g0', bot: false }, { vid: 'd', name: 'D', uid: 'ud', pos: 'big', team: 1, slot: '1b', bot: false }]
    await room.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ code, players, practice: false, size: 2, keys: {} }) }))
    const w = { a: fakeWs(), b: fakeWs(), c: fakeWs() }
    for (const v of 'abc') await room.onMessage(w[v], JSON.stringify({ t: 'hello', vid: v, bl: 1 }))
    // b leaves the build himself (LEAVE on the lock sheet): the room is told, then his line goes
    await room.onMessage(w.b, JSON.stringify({ t: 'quit' })); room.onClose(w.b)
    await room.onMessage(w.a, JSON.stringify({ t: 'build', build: buildSeat(code, 'a', 'guard'), filled: 8, done: true }))
    await room.onMessage(w.c, JSON.stringify({ t: 'build', build: buildSeat(code, 'c', 'guard'), filled: 8, done: true }))
    ok(room.m.phase === 'build', 'the two still in are done; b left a moment ago and d was never here: it waits a little')
    room.m.created -= 21000; room.m.goneAt.b -= 21000
    await room.onMessage(w.a, JSON.stringify({ t: 'build', build: buildSeat(code, 'a', 'guard'), filled: 8, done: true }))
    await new Promise(r => setTimeout(r, 20))
    const init = E.inits[0]?.body, of = v => init?.players.find(p => p.vid === v)
    ok(!!init && room.m.final?.live === code, 'a man the match never reached holds nobody up past 20 s: it tips off')
    ok(of('d')?.out && of('d').seen === false && !of('d').quit, 'd, never in the build: out, seen false (never booked as leaving)')
    ok(of('b')?.out && of('b').seen === true && of('b').quit === true, 'b, LEAVE in the build: out, quit (booked as leaving)')
    ok(!of('a')?.out && of('a').seen && !of('a').quit, 'a, in it and done: plays')
    stopRoom(room)
  }

  // ── an older app in it: the old game ──
  {
    const E = env(), code = 'LIVE02'
    const room = new Room({}, E)
    const players = [{ vid: 'a', name: 'Alpha', uid: null, pos: 'guard', team: 0, slot: '0x', bot: false }, { vid: 'b', name: 'Bravo', uid: null, pos: 'guard', team: 1, slot: '1x', bot: false }]
    await room.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ code, players, practice: false, size: 1, keys: {} }) }))
    const wa = fakeWs(), wb = fakeWs()
    await room.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a', bl: 1 }))
    await room.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    await room.onMessage(wa, JSON.stringify({ t: 'build', build: buildSeat(code, 'a', 'guard'), filled: 8, done: true }))
    await room.onMessage(wb, JSON.stringify({ t: 'build', build: buildSeat(code, 'b', 'guard'), filled: 8, done: true }))
    await new Promise(r => setTimeout(r, 20))
    const fin = wa.got.find(m => m.t === 'final')?.final
    ok(!!fin && !fin.live && E.inits.length === 0, 'an older app in the game: the old game, no live room')
    stopRoom(room)
  }

  // ── the live room: a seat that never finished, and a 2v2 with two quits ──
  {
    const r = new BtLiveRoom({ storage: { put: async () => {}, get: async () => null }, blockConcurrencyWhile: f => f(), waitUntil: () => {} }, { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' })
    const g = (pos, seed) => liveGrades(null, pos, seed)
    const players = [
      { vid: 'a', uid: 'ua', name: 'A', team: 0, pos: 'guard', build: g('guard', 'x1') },
      { vid: 'b', uid: 'ub', name: 'B', team: 0, pos: 'big', build: g('big', 'x2') },
      { vid: 'c', uid: 'uc', name: 'C', team: 1, pos: 'guard', build: g('guard', 'x3') },
      { vid: 'd', uid: 'ud', name: 'D', team: 1, pos: 'big', build: g('big', 'x4'), out: true },
    ]
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'LIVE03', mode: '2v2', players, keys: { a: 'ka', b: 'kb', c: 'kc', d: 'kd' } }) }))
    ok(r.need === 3, 'a seat out from the start (never finished his build) isn\'t waited on: 3 to tip off')
    const ws = { a: fakeWs(), b: fakeWs(), c: fakeWs() }
    r.onMessage(ws.a, JSON.stringify({ t: 'hello', vid: 'a', key: 'ka' }))
    r.onMessage(ws.b, JSON.stringify({ t: 'hello', vid: 'b', key: 'kb' }))
    const bad = fakeWs(); r.onMessage(bad, JSON.stringify({ t: 'hello', vid: 'c', key: 'wrong' }))
    ok(bad.got.some(m => m.t === 'taken') && !r.g, 'a hello for a seat without its key is turned away')
    r.onMessage(ws.c, JSON.stringify({ t: 'hello', vid: 'c', key: 'kc' }))
    ok(!!r.g && r.g.mode === '2v2', 'the third one in: tip-off, 2v2')
    const seat = ws.a.got.find(m => m.t === 'seat')
    ok(seat?.seats.map(x => x.team).join('') === '0011' && seat.seats[3].cpu, 'teams as the lobby made them; the seat that\'s out is the CPU\'s')
    r.stop()
    inp(r, ws.a, ws.b, ws.c)
    booked.length = 0
    r.onMessage(ws.a, JSON.stringify({ t: 'quit' }))
    ok(r.g.phase !== 'over' && r.seats.find(x => x.vid === 'a').out, '2v2: one man quits, the CPU takes his man and it goes on')
    r.onMessage(ws.b, JSON.stringify({ t: 'quit' }))
    ok(r.g.phase === 'over' && r.g.winner === 1, 'his partner quits too: that side has lost')
    await new Promise(res => setTimeout(res, 50))
    const vs = Object.fromEntries(booked.filter(x => x.vs).map(x => [x.vs.user_id, x.vs]))
    ok(vs.ua?.result === 'forfeit' && vs.ub?.result === 'forfeit' && vs.uc?.result === 'win' && vs.ud?.result === 'forfeit', `booked: ${Object.values(vs).map(v => `${v.user_id}:${v.result}`).join(', ')}`)
    ok(Object.values(vs).every(v => v.match_type === '2v2'), 'on the 2v2 record')
    ok(booked.filter(x => x.rating).length === 4, 'four ratings booked')
    r.stop(); clearTimeout(r.showTimer)
  }
  // ── a 1v1: a quit ends it ──
  {
    const r = new BtLiveRoom({ storage: { put: async () => {}, get: async () => null }, blockConcurrencyWhile: f => f(), waitUntil: () => {} }, { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' })
    const players = [{ vid: 'a', uid: 'ua', name: 'A', team: 0, pos: 'guard', build: liveGrades(null, 'guard', 'y1') }, { vid: 'b', uid: 'ub', name: 'B', team: 1, pos: 'big', build: liveGrades(null, 'big', 'y2') }]
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'LIVE04', mode: '1v1', players, keys: {} }) }))
    const wa = fakeWs(), wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    r.stop()
    inp(r, wa, wb)
    booked.length = 0
    r.onMessage(wb, JSON.stringify({ t: 'quit' }))
    ok(r.g.phase === 'over' && r.g.winner === 0, '1v1: a quit ends it, the other man wins')
    const fin = wa.got.filter(m => m.t === 's').pop()
    ok(fin?.ph === 'over', 'the final reaches the screen still in')
    await new Promise(res => setTimeout(res, 50))
    const vs = Object.fromEntries(booked.filter(x => x.vs).map(x => [x.vs.user_id, x.vs.result]))
    ok(vs.ua === 'win' && vs.ub === 'forfeit', `booked: ${JSON.stringify(vs)}`)
    clearTimeout(r.showTimer)
  }

  // ── a game that's been booked is never played again. The loop of Nov 27 to Dec 5 2026: a tab left open (in the background)
  //    on a finished 1v1 dials the room again every two minutes; the room, put to sleep in between, woke with only its
  //    setup, tipped off a new game for him, and booked a forfeit each time, the man who never showed taking one too ──
  {
    const kept = new Map()
    const state = () => ({ storage: { put: async (k, v) => { kept.set(k, structuredClone(v)) }, get: async k => kept.get(k) ?? null, delete: async k => { kept.delete(k) } }, blockConcurrencyWhile: f => f(), waitUntil: () => {} })
    const E = { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' }
    const wake = async () => { const r = new BtLiveRoom(state(), E); await new Promise(res => setTimeout(res, 5)); return r }
    // (his line says nothing: the CPU has his man, and 20 s of that in all is a forfeit)
    const away = r => { r.stop(); for (let i = 0; i < 3000 && r.g.phase !== 'over'; i++) r.tickOnce(Date.now() + 60000); r.frame() }
    const players = [{ vid: 'a', uid: 'ua', name: 'A', team: 0, pos: 'guard', build: liveGrades(null, 'guard', 'z1') }, { vid: 'b', uid: 'ub', name: 'B', team: 1, pos: 'big', build: liveGrades(null, 'big', 'z2'), out: true }]
    let r = await wake()
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'LIVE05', mode: '1v1', players, keys: { a: 'ka' } }) }))
    let w = fakeWs()
    r.onMessage(w, JSON.stringify({ t: 'hello', vid: 'a', key: 'ka' }))
    inp(r, w)
    ok(!!r.g && r.need === 1, 'the other man never built: he plays the CPU, on his own')
    booked.length = 0
    away(r)
    await new Promise(res => setTimeout(res, 50))
    const first = booked.filter(x => x.vs).map(x => `${x.vs.user_id}:${x.vs.result}`).sort().join()
    ok(first === 'ua:forfeit,ub:forfeit', `he goes quiet for 20 s: a forfeit, and the one who never showed has his (${first})`)
    r.onClose(w)
    for (let k = 0; k < 3; k++) {
      // (the room has been put to sleep; his tab dials it again)
      r = await wake()
      w = fakeWs()
      r.onMessage(w, JSON.stringify({ t: 'hello', vid: 'a', key: 'ka' }))
      if (r.g) { away(r); await new Promise(res => setTimeout(res, 50)); r.onClose(w) }
      else if (k === 0) ok(w.got.some(m => m.t === 'gone') && !w.got.some(m => m.t === 'seat'), 'the room wakes for his tab\'s next call: no new game, he\'s told it\'s over')
      clearTimeout(r.showTimer)
    }
    await new Promise(res => setTimeout(res, 50))
    ok(booked.filter(x => x.vs).length === 2 && booked.filter(x => x.rating).length === 2, `three more calls from that tab: nothing more booked (${booked.filter(x => x.vs).length} results, ${booked.filter(x => x.rating).length} ratings)`)
  }
  // ── everyone's line drops at once: the room waits before calling it a walkout, and calls it once ──
  {
    const kept = new Map()
    const state = () => ({ storage: { put: async (k, v) => { kept.set(k, structuredClone(v)) }, get: async k => kept.get(k) ?? null, delete: async k => { kept.delete(k) } }, blockConcurrencyWhile: f => f(), waitUntil: () => {} })
    const E = { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' }
    const players = [{ vid: 'a', uid: 'ua', name: 'A', team: 0, pos: 'guard', build: liveGrades(null, 'guard', 'w1') }, { vid: 'b', uid: 'ub', name: 'B', team: 1, pos: 'big', build: liveGrades(null, 'big', 'w2') }]
    const was = BtLiveRoom.WALK_MS
    BtLiveRoom.WALK_MS = 60
    let r = new BtLiveRoom(state(), E)
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'LIVE06', mode: '1v1', players, keys: {} }) }))
    let wa = fakeWs(), wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    inp(r, wa, wb)
    const seed = r.seed
    booked.length = 0
    r.onClose(wa); r.onClose(wb)
    await new Promise(res => setTimeout(res, 20))
    ok(!booked.length && !r.loop, 'both lines drop: the clock stops, nothing is booked yet')
    wa = fakeWs(); r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' }))
    await new Promise(res => setTimeout(res, 100))
    ok(!booked.length && r.seed === seed && !!r.loop && r.g.phase !== 'over', 'one is back in time: the same game goes on, nothing booked')
    r.onClose(wa)
    await new Promise(res => setTimeout(res, 150))
    const vs = booked.filter(x => x.vs).map(x => `${x.vs.user_id}:${x.vs.result}`).sort().join()
    ok(vs === 'ua:forfeit,ub:forfeit' && booked.filter(x => x.rating).length === 2, `nobody comes back: it's a walkout, a forfeit each, once (${vs})`)
    wa = fakeWs(); r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' }))
    ok(wa.got.some(m => m.t === 'gone') && !r.loop, 'back after that: it\'s over, the game isn\'t picked up again')
    r = new BtLiveRoom(state(), E); await new Promise(res => setTimeout(res, 5))
    wa = fakeWs(); wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    await new Promise(res => setTimeout(res, 150))
    ok(!r.g && wa.got.some(m => m.t === 'gone') && wb.got.some(m => m.t === 'gone') && booked.filter(x => x.vs).length === 2, 'and after a sleep, both back at once: still over, nothing more booked')
    if (r.g) r.stop()
    clearTimeout(r.showTimer)
    BtLiveRoom.WALK_MS = was
  }
  // ── a room that lost its game before it was booked (the server restarted under it) still tips off again ──
  {
    const kept = new Map()
    const state = () => ({ storage: { put: async (k, v) => { kept.set(k, structuredClone(v)) }, get: async k => kept.get(k) ?? null, delete: async k => { kept.delete(k) } }, blockConcurrencyWhile: f => f(), waitUntil: () => {} })
    const E = { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' }
    const players = [{ vid: 'a', uid: 'ua', name: 'A', team: 0, pos: 'guard', build: liveGrades(null, 'guard', 'v1') }, { vid: 'b', uid: 'ub', name: 'B', team: 1, pos: 'big', build: liveGrades(null, 'big', 'v2') }]
    let r = new BtLiveRoom(state(), E)
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'LIVE07', mode: '1v1', players, keys: {} }) }))
    let wa = fakeWs(), wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    r.stop(); clearTimeout(r.showTimer)
    booked.length = 0
    r = new BtLiveRoom(state(), E); await new Promise(res => setTimeout(res, 5))
    wa = fakeWs(); wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    ok(!!r.g && wa.got.some(m => m.t === 'seat') && !booked.length, 'both dial back in: a game, as before')
    r.stop(); clearTimeout(r.showTimer)
    // (a room woken long after it was made: whatever became of its game, there's none to play now)
    kept.set('made', { ...kept.get('made'), at: Date.now() - 31 * 60 * 1000 })
    r = new BtLiveRoom(state(), E); await new Promise(res => setTimeout(res, 5))
    wa = fakeWs(); wb = fakeWs()
    r.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a' })); r.onMessage(wb, JSON.stringify({ t: 'hello', vid: 'b' }))
    ok(!r.g && wa.got.some(m => m.t === 'gone') && wb.got.some(m => m.t === 'gone'), 'the same room half an hour on: no game, it\'s over')
    clearTimeout(r.showTimer)
  }

  // ── King of the Hill: its own lobby (three spots, live only), the same build, then a live room in mode koth ──
  {
    const E = env()
    const made = []
    E.ROOM = { idFromName: n => n, get: id => ({ fetch: async (u, init) => { made.push(JSON.parse(init.body)); return new Response('ok') } }) }
    const lobby = new Lobby({}, E)
    lobby.size = 'koth'   // (what /lobbyk sets: index.js routes it to the blacktopk lobby)
    const ws = [fakeWs(), fakeWs(), fakeWs(), fakeWs()]
    for (let i = 0; i < 4; i++) await lobby.onMessage(ws[i], JSON.stringify({ t: 'hello', vid: `v${i}`, dev: `d${i}`, key: `k${i}`, ...(i < 3 ? { bl: 1 } : {}) }))
    await lobby.onMessage(ws[3], JSON.stringify({ t: 'seat', slot: 'k0', pos: 'guard' }))
    ok(ws[3].got.some(m => m.t === 'bumped' && m.why === 'update') && !lobby.spots.k0, 'an app too old to play it live is told to update, and gets no spot')
    await lobby.onMessage(ws[0], JSON.stringify({ t: 'seat', slot: 'k0', pos: 'guard' }))
    await lobby.onMessage(ws[1], JSON.stringify({ t: 'seat', slot: 'k1', pos: 'big' }))
    ok(lobby.state().size === 'koth' && Object.keys(lobby.state().spots).join() === 'k0,k1,k2' && !made.length, 'three spots; two in, no game yet')
    await lobby.onMessage(ws[2], JSON.stringify({ t: 'seat', slot: 'k2', pos: 'guard' }))
    const init = made[0]
    ok(init?.size === 'koth' && init.players.length === 3 && init.players.map(p => `${p.team}${p.pos[0]}`).join() === '0g,1b,2g', `the third man in: a build room, a side each, his own position (${init?.players.map(p => `${p.team}${p.pos[0]}`).join()})`)
    ok(ws[0].got.some(m => m.t === 'match' && m.players.length === 3), 'each one is sent to it')
  }
  {
    const E = env(), code = 'KOTH01'
    const room = new Room({}, E)
    const players = [{ vid: 'a', name: 'Guest', uid: null, pos: 'guard', team: 0, slot: 'k0' }, { vid: 'b', name: 'Hooper', uid: 'ub', pos: 'big', team: 1, slot: 'k1' }, { vid: 'c', name: 'Guest', uid: null, pos: 'guard', team: 2, slot: 'k2' }]
    await room.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ code, players, practice: false, size: 'koth', keys: { a: 'ka', b: 'kb', c: 'kc' } }) }))
    const w = { a: fakeWs(), b: fakeWs(), c: fakeWs() }
    for (const v of 'abc') await room.onMessage(w[v], JSON.stringify({ t: 'hello', vid: v, key: `k${v}`, bl: 1 }))
    const bs = Object.fromEntries(players.map(p => [p.vid, buildSeat(code, p.vid, p.pos)]))
    for (const p of players) await room.onMessage(w[p.vid], JSON.stringify({ t: 'build', build: bs[p.vid], filled: 8, done: true }))
    await new Promise(r => setTimeout(r, 20))
    const init = E.inits[0]?.body
    ok(init?.mode === 'koth' && w.a.got.find(m => m.t === 'final')?.final.live === code, 'tip-off: a live room in mode koth, final.live')
    ok(init?.players.map(p => p.name).join() === 'Guest 1,Hooper,Guest 3', `guests named by their spot (${init?.players.map(p => p.name).join()})`)
    ok(init?.players.every(p => core.seatKit(p.pos).types.every(t => p.build[t].val === Math.min(11, bs[p.vid][t].val))) && init.keys.c === 'kc', 'each plays the build his own spins dealt, with his seat key')
    stopRoom(room)
  }
  {
    // only one of the three finished: no game, he goes back to the lobby, nothing is made
    const E = env(), code = 'KOTH02'
    const room = new Room({}, E)
    const players = [{ vid: 'a', name: 'A', pos: 'guard', team: 0, slot: 'k0' }, { vid: 'b', name: 'B', pos: 'big', team: 1, slot: 'k1' }, { vid: 'c', name: 'C', pos: 'guard', team: 2, slot: 'k2' }]
    await room.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ code, players, practice: false, size: 'koth', keys: {} }) }))
    const wa = fakeWs()
    await room.onMessage(wa, JSON.stringify({ t: 'hello', vid: 'a', bl: 1 }))
    room.m.goneAt = { b: 0, c: 0 }
    await room.onMessage(wa, JSON.stringify({ t: 'build', build: buildSeat(code, 'a', 'guard'), filled: 8, done: true }))
    await room.start()
    ok(wa.got.some(m => m.t === 'requeue') && !E.inits.length, 'one man left of the three: back to the lobby, no game')
    stopRoom(room)
  }
  {
    // the live room, King of the Hill from a lobby: a man out from the start sits it out; a quit; the booking
    const r = new BtLiveRoom({ storage: { put: async () => {}, get: async () => null }, blockConcurrencyWhile: f => f(), waitUntil: () => {} }, { SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'svc' })
    const players = ['guard', 'big', 'guard'].map((pos, i) => ({ vid: `p${i}`, uid: `u${i}`, name: `P${i}`, team: i, pos, build: liveGrades(null, pos, `z${i}`) }))
    await r.fetch(new Request('https://btlive/init', { method: 'POST', body: JSON.stringify({ code: 'KOTH03', mode: 'koth', players, keys: {} }) }))
    const w = players.map(() => fakeWs())
    players.forEach((p, i) => r.onMessage(w[i], JSON.stringify({ t: 'hello', vid: p.vid })))
    inp(r, ...w)
    ok(r.g?.mode === 'koth' && r.seats.map(x => x.team).join('') === '012', 'tip-off: King of the Hill, three seats, every man for himself')
    r.stop()
    booked.length = 0
    r.onMessage(w[2], JSON.stringify({ t: 'quit' }))
    ok(r.g.gone?.[2] && r.g.phase !== 'over', 'one quits: out of the rotation, the other two play on')
    r.onMessage(w[1], JSON.stringify({ t: 'quit' }))
    ok(r.g.phase === 'over' && r.g.winner === 0, 'the second quits: the last man in wins it')
    await new Promise(res => setTimeout(res, 50))
    const vs = Object.fromEntries(booked.filter(x => x.vs).map(x => [x.vs.user_id, x.vs]))
    const rt = Object.fromEntries(booked.filter(x => x.rating).map(x => [x.rating.p_user, x.rating.p_delta]))
    ok(vs.u0?.result === 'win' && vs.u1?.result === 'forfeit' && vs.u2?.result === 'forfeit' && Object.values(vs).every(v => v.match_type === 'koth'), `booked on the King of the Hill record: ${Object.values(vs).map(v => `${v.user_id}:${v.result}`).join(', ')}`)
    ok(rt.u0 === 20 && rt.u1 === -20 && rt.u2 === -20, `ratings ${JSON.stringify(rt)}`)
    clearTimeout(r.showTimer)
  }
} catch (e) { fails++; console.log('FAIL', e.stack) }
await vite.close()
console.log(fails ? `\n${fails} failed` : '\nall good')
process.exit(fails ? 1 : 0)
