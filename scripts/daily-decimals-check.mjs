// Daily Challenge decimals check (11-30: the board breaks whole-OVR ties by the OVR to one decimal, ovr_exact).
//  1. Every position's OVR with `exact` rounds to the whole OVR it gives without (src/utils/simulation.js,
//     bucketSimulation.js), on random builds from every pool, Current and All-Time.
//  2. The Daily's one-decimal score (lib/verifyCore.js dailyExact) rounds to the stored whole OVR and sits
//     within 0.05 of the unrounded one (or at the edge of its whole OVR), on random builds of every Daily position.
//  3. checkDaily, on builds the day's own spins deal, gives ovrExact alongside ovr, and it rounds to ovr:
//     a run of days that covers every Daily position (football QB/WR/RB/DB/TE, basketball guard/big, both modes).
// Run: node scripts/daily-decimals-check.mjs   (no network, no database)
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
let failed = 0
const check = async (name, fn) => {
  try { await fn(); console.log(`ok   ${name}`) } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.split('\n')[0]}`) }
}
try {
  const V = await vite.ssrLoadModule('/src/lib/verifyCore.js')
  const { dealTeam, dealPlayer } = await vite.ssrLoadModule('/src/lib/seatSpin.js')
  const { seeded } = await vite.ssrLoadModule('/src/lib/rng.js')
  const r = seeded('daily-decimals-check')
  const N = 400

  const randomBuild = kit => {
    const build = {}
    for (const t of kit.types) {
      const withIt = kit.pool.filter(p => typeof p.attrs?.[t] === 'number')
      const p = withIt[Math.floor(r() * withIt.length)]
      build[t] = { type: t, val: p.attrs[t], qbFull: p.name, team: p.team }
    }
    return build
  }

  const KITS = [
    ...['qb', 'rb', 'wr', 'te', 'db', 'dl', 'lb', 'ol', 'k'].map(pos => ['nfl', pos]),
    ['bucket', 'guard'], ['bucket', 'big'],
  ]
  for (const [sport, pos] of KITS) {
    for (const mode of ['classic', 'all-time']) {
      const kit = V.seasonKit(sport, pos, mode)
      await check(`${sport} ${pos} ${mode}: the exact OVR rounds to the whole one`, async () => {
        assert.ok(kit, 'no kit')
        for (let n = 0; n < N; n++) {
          const b = randomBuild(kit)
          const whole = kit.ovr(b), x = kit.ovr(b, true)
          assert.ok(Number.isInteger(whole), `whole OVR ${whole} isn't whole`)
          assert.equal(Math.round(x), whole, `exact ${x} vs whole ${whole}`)
        }
      })
    }
  }

  for (const [sport, pos] of [...V.DC_POS.map(p => ['nfl', p]), ...V.DC_BUCKET_POS.map(p => ['bucket', p])]) {
    for (const mode of ['classic', 'all-time']) {
      const kit = V.seasonKit(sport, pos, mode)
      await check(`Daily ${sport} ${pos} ${mode}: the one-decimal score rounds to the stored OVR`, async () => {
        for (let n = 0; n < N; n++) {
          const b = randomBuild(kit)
          const ovr = Math.max(0, Math.min(99, Math.round(kit.ovr(b) ?? 0)))
          const e = V.dailyExact(kit, b, ovr), x = kit.ovr(b, true)
          assert.equal(Math.round(e * 10) / 10, e, `${e} isn't one decimal`)
          assert.equal(Math.round(e), ovr, `one-decimal ${e} vs stored ${ovr}`)
          assert.ok(Math.abs(e - x) <= 0.05 + 1e-9 || e === ovr + 0.4 || e === ovr - 0.5, `one-decimal ${e} vs exact ${x}`)
        }
      })
    }
  }

  // honest runs on the day's own spins (as scripts/daily-resume-check.mjs deals them)
  function run(day) {
    const dc = V.dailyFor(day)
    const kit = V.seasonKit(dc.sport, dc.pos, dc.mode)
    const draftable = new Set(kit.pool.map(p => p.team))
    const wheel = kit.teams.filter(t => draftable.has(t.short)).sort((a, b) => a.short.localeCompare(b.short))
    const build = {}
    for (let i = 0; Object.keys(build).length < kit.types.length; i++) {
      const team = dealTeam({ seed: dc.seed, sorted: wheel, i })
      const roster = kit.pool.filter(q => q.team === team.short).sort((a, b) => a.name.localeCompare(b.name))
      const p = dealPlayer({ seed: dc.seed, roster, team, i, draw: 0 })
      const open = kit.types.filter(t => !build[t])
      const t = open[Math.floor(r() * open.length)]
      build[t] = { qb: p.name, team: p.team, val: p.attrs[t] }
    }
    return build
  }
  const day0 = V.dayIndex('2026-11-01')
  const seen = new Set()
  await check('checkDaily: ovrExact rounds to ovr, on every Daily position over 40 days', async () => {
    for (let d = 0; d < 40; d++) {
      const day = new Date((day0 + d) * 86400000).toISOString().slice(0, 10)
      const dc = V.dailyFor(day)
      for (let n = 0; n < 10; n++) {
        const v = V.checkDaily(day, run(day))
        assert.ok(!v.error, `${day}: turned away: ${v.error}`)
        assert.equal(typeof v.ovrExact, 'number', `${day}: no ovrExact`)
        assert.equal(Math.round(v.ovrExact), v.ovr, `${day}: ${v.ovrExact} vs ${v.ovr}`)
      }
      seen.add(`${dc.sport} ${dc.pos} ${dc.mode}`)
    }
    assert.equal(seen.size, (V.DC_POS.length + V.DC_BUCKET_POS.length) * 2, `only ${[...seen].join(', ')}`)
  })
} finally {
  await vite.close()
}
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
