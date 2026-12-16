// SIXTY FEET lag check: the room's swing acceptance (resolve.js swingEl, the room's resolve deadline) across round trips
// of 30 to 400 ms with jitter, a device clock synced from pongs (its offset off by the line's own asymmetry).
//   bash scripts/franchise2/run.sh scripts/sixty/lag-check.mjs [--quick]
// Checks:
//   - an honest press under 200 ms RTT is always trusted as the device said it
//   - an honest press at any RTT up to 400 ms is never dropped as a take by the resolve deadline, and where it isn't
//     trusted the server's own view lands within a line's jitter of the truth
//   - a press claimed 300 ms early is always replaced by the server's view (it can't have been pressed then)
//   - a press that arrives after the deadline is a take
import { swingEl, idealEl } from '../../src/lib/sixty/resolve.js'
import { T, SWING_LAG_CAP_MS } from '../../src/lib/sixty/tune.js'
import { seeded } from '../../src/lib/rng.js'
import { gauss } from '../../src/lib/mg/baseballModel.js'

const N = process.argv.includes('--quick') ? 4000 : 20000
let fails = 0
const ok = (c, label, info = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${label}${info ? `  ${info}` : ''}`); if (!c) fails++ }
const r = seeded('lag-check')

// one swing on a line: rtt (ms), jitter sd (ms each way). The truth is the server-clock moment of the press
function trial(rtt, jit, claim = 0) {
  const goAt = 1e6, flight = 720 + r() * 240, plateMs = T.WINDUP + flight
  const sw = r() < 0.5 ? 'contact' : 'power'
  const elTrue = idealEl({ T: flight }, sw) + gauss(r) * 50                    // a real hitter's spread around square
  const up = Math.max(1, rtt / 2 + gauss(r) * jit), down = Math.max(1, rtt / 2 + gauss(r) * jit)
  // the device's offset estimate is off by half the difference between the legs of its last ping
  const offErr = (Math.max(1, rtt / 2 + gauss(r) * jit) - Math.max(1, rtt / 2 + gauss(r) * jit)) / 2
  void down
  const el = elTrue + offErr + claim
  const recvAt = goAt + elTrue + up
  const used = swingEl({ el, recvAt, goAt, rtt: rtt * (0.9 + 0.2 * r()), plateMs })   // the room's smoothed RTT, a little off
  // the room's resolve deadline (sixtyRoom.js pitchIt): the message must be in by then
  const deadline = goAt + plateMs + Math.min(rtt, SWING_LAG_CAP_MS) + T.RESOLVE_PAD
  return { used: recvAt > deadline ? null : used, el, elTrue }
}

console.log('── honest presses (trusted / replaced / dropped, and the error of what the room used)')
for (const rtt of [30, 60, 100, 150, 199, 250, 300, 400]) {
  const jit = Math.min(30, 5 + rtt * 0.08)
  let trusted = 0, dropped = 0, err = 0, worst = 0
  for (let i = 0; i < N; i++) {
    const t = trial(rtt, jit)
    if (t.used == null) { dropped++; continue }
    if (t.used === t.el) trusted++
    const e = Math.abs(t.used - t.elTrue); err += e; worst = Math.max(worst, e)
  }
  console.log(`     RTT ${String(rtt).padStart(3)}  jitter ${jit.toFixed(0).padStart(2)}  trusted ${((trusted / N) * 100).toFixed(1).padStart(5)}%  dropped ${dropped}  mean |err| ${(err / (N - dropped)).toFixed(1)} ms  worst ${worst.toFixed(0)}`)
  if (rtt < 200) ok(trusted === N, `RTT ${rtt}: an honest press is always trusted`)
  ok(dropped === 0, `RTT ${rtt}: no honest press is dropped as a take`)
  ok(err / (N - dropped) < Math.max(15, jit * 1.5), `RTT ${rtt}: what the room uses is within the line's jitter of the truth on average`)
}

console.log('\n── a press claimed early (the device says it swung sooner than it did)')
for (const rtt of [30, 100, 199, 300, 400]) {
  let caught = 0, c250 = 0
  for (let i = 0; i < N; i++) { const t = trial(rtt, 10, -300); if (t.used !== t.el) caught++ }
  for (let i = 0; i < N; i++) { const t = trial(rtt, 10, -250); if (t.used !== t.el) c250++ }
  // (inside min(rtt, 200) + 120 of slack a claim can't be told from a slow line: at 200 ms a 250 ms claim is the edge)
  ok(caught === N, `RTT ${rtt}: a claim 300 ms early is replaced by the server's view`, `${caught}/${N}; 250 ms early: ${((c250 / N) * 100).toFixed(1)}%`)
}

console.log('\n── after the deadline')
{
  const goAt = 0, plateMs = T.WINDUP + 800
  ok(swingEl({ el: plateMs - 100, recvAt: goAt + plateMs + 200 + T.RESOLVE_PAD + 1, goAt, rtt: 400, plateMs }) === null, 'a swing message in after the deadline is a take')
  ok(swingEl({ el: plateMs - 100, recvAt: goAt + plateMs + 60, goAt, rtt: 120, plateMs }) === plateMs - 100, 'one in before it counts')
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'}`)
process.exit(fails ? 1 : 0)
