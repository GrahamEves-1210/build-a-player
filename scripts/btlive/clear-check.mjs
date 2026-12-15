// BLACKTOP LIVE online: taking it back where the man's own screen had him (12-15, the owner: "it doesn't register
// clearing the ball fast enough"). The device's word (in.cl: [possession, x, y], proto.js seatMsg) against the
// referee's step (sim.js clearClaim): it counts the tick it lands, before anything he does that tick (a shot right
// after it); never for a spot inside the arc, another possession, or a spot farther than T.clearTol from where the
// referee has him (the line's allowance, and no more); a practice game (no word) is as it was.
// Run: node scripts/btlive/clear-check.mjs [--lib=src/lib/btlive]
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const lib = path.resolve(arg('lib') || 'src/lib/btlive')
const L = await import(pathToFileURL(path.join(lib, 'index.js')).href)
const P = await import(pathToFileURL(path.join(lib, 'proto.js')).href)
const { createGame, step, flatBuild, COURT, T, HZ } = L
let fails = 0
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'}  ${what}`); if (!c) fails++ }
const man = (id, pos) => ({ id, name: id, pos, build: flatBuild(pos, 7) })

// a live game, man 0 with the ball at (x, y), his side owing the clear
function setUp(x, y) {
  const s = createGame({ teams: [[man('a', 'guard')], [man('b', 'guard')]], seed: 'clr' })
  for (let i = 0; i < 400 && s.phase !== 'live'; i++) step(s, [{}, {}])
  const h = s.players[0], d = s.players[1]
  s.poss = 0; s.mustClear = 0; s.ball.st = 'held'; s.ball.holder = 0
  h.x = x; h.y = y; h.vx = h.vy = 0; h.act = 'free'; h.noAct = 0; d.x = COURT.rim.x; d.y = COURT.rim.y + 3
  return s
}
const R = COURT.arcR, C = COURT.arcC
const at = r => ({ x: C.x, y: C.y + r })                        // straight up the middle, r from the rim
const pos = p => ({ x: p.x, y: p.y, vx: 0, vy: 0 })
const inp = (s, p, cl) => [{ mx: 0, my: 0, pos: pos(p), cl }, {}]

{ // the arc touched between two of the referee's ticks: his word carries it, and it counts on the next tick
  const s = setUp(at(R - 1.5).x, at(R - 1.5).y)
  const out = at(R + T.clearPast + 0.3)
  step(s, inp(s, at(R - 1.5), { pn: s.possN, ...out }))
  ok(s.mustClear == null && s.events.some(e => e.e === 'cleared'), 'a touch of the arc his device saw (the referee had him 1.5 ft inside it) counts')
}
{ // a spot behind the arc, but farther from where the referee has him than the allowance: no
  const s = setUp(at(R - T.clearTol - 1).x, at(R - T.clearTol - 1).y)
  const out = at(R + T.clearPast + 0.3)
  step(s, inp(s, at(R - T.clearTol - 1), { pn: s.possN, ...out }))
  ok(s.mustClear === 0, `a spot over ${T.clearTol} ft from where the referee has him doesn't count`)
}
{ // inside the arc: no
  const s = setUp(at(R - 1).x, at(R - 1).y)
  step(s, inp(s, at(R - 1), { pn: s.possN, ...at(R - 0.2) }))
  ok(s.mustClear === 0, 'a spot inside the arc (or on it, short of clearPast) doesn\'t count')
}
{ // another possession's word: no
  const s = setUp(at(R - 1).x, at(R - 1).y)
  step(s, inp(s, at(R - 1), { pn: s.possN - 1, ...at(R + 2) }))
  ok(s.mustClear === 0, 'a word from another possession doesn\'t count')
}
{ // the word and SHOOT on the same tick: the clear counts first, so the shot is a good one
  const s = setUp(at(R - 1).x, at(R - 1).y)
  const i0 = inp(s, at(R - 1), { pn: s.possN, ...at(R + 1.2) }); i0[0].shoot = true
  step(s, i0)
  ok(s.mustClear == null && s.players[0].act === 'gather', 'taken back and up for the shot on the same tick: the clear counts first')
}
{ // no word (practice, the CPU, an old device): only the referee's own spot
  const s = setUp(at(R - 1).x, at(R - 1).y)
  step(s, [{ mx: 0, my: 0, pos: pos(at(R - 1)) }, {}])
  ok(s.mustClear === 0, 'no word: inside the arc stays owed')
  const s2 = setUp(at(R + 2).x, at(R + 2).y)
  step(s2, [{ mx: 0, my: 0, pos: pos(at(R + 2)) }, {}])
  ok(s2.mustClear == null, 'no word: behind the arc at the referee counts as always')
}
{ // the wire: a word only for a spot near where that same message has him
  const seat = P.seatNew()
  P.seatMsg(seat, { k: 1, x: 28, y: 20, vx: 0, vy: 0, cl: [3, 28, 20 + T.clearTol + 2] }, 0)
  ok(seat.cl == null, 'the wire drops a word for a spot far from where the message has him')
  P.seatMsg(seat, { k: 2, x: 28, y: 29.5, vx: 0, vy: 0, cl: [3, 28, 29.6] }, 0)
  ok(seat.cl?.pn === 3, 'the wire keeps a word for where the message has him')
  P.seatMsg(seat, { k: 2, x: 28, y: 29.5, vx: 0, vy: 0, cl: [4, 28, 29.6] }, 0)
  ok(seat.cl?.pn === 3, 'a repeated message (the same k) changes nothing')
  const g = setUp(28, 20)
  ok(P.seatInput(seat, g, 0).cl?.pn === 3, 'the step gets it with his input')
}
void HZ
console.log(fails ? `${fails} FAILED` : 'all ok')
process.exitCode = fails ? 1 : 0
