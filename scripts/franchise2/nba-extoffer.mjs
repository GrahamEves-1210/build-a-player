// NBA Franchise, headless: the GM's extension offer (market.js extensionLook / offerExtension). The chance he signs
// rises with the money, the league's rules turn down what they don't allow, a signed extension books on the payroll
// of the seasons it adds, a turned-down offer raises his price and uses one of his three chances, the league's
// teams extend as before, and a save from before the offers loads.
//   FR_TMP=/tmp/fr2-ext bash scripts/franchise2/run.sh scripts/franchise2/nba-extoffer.mjs
import * as N from '../../src/lib/franchise2/nba/index'
import { payroll, capYear } from '../../src/lib/franchise2/nba/cap'
import { extensionOk, extensionAsk, talksOf, schedOf, EXT_TRIES } from '../../src/lib/franchise2/nba/contracts'
import { extensionLook, offerExtension } from '../../src/lib/franchise2/nba/market'
const bad = []
const r1 = v => Math.round(v * 10) / 10
// (eligible, and inside ownership's payroll line at his ask)
const elig = F => F.teams[F.team].r.filter(p => extensionOk(F, F.team, p).ok && extensionLook(F, F.team, p, extensionAsk(F, F.team, p)).ok)
const byAsk = F => elig(F).sort((a, b) => extensionAsk(F, F.team, b).$ - extensionAsk(F, F.team, a).$)
let F = null, men = []
for (const s of ['SAS', 'HOU', 'ORL', 'DET', 'CHA', 'MEM', 'ATL', 'UTA', 'POR', 'BKN', 'WAS', 'TOR', 'IND', 'SAC', 'CHI', 'NOP']) {
  F = N.createNbaFranchise({ seed: `xo-${s}`, team: s, owner: 'Graham' })
  men = elig(F)
  if (men.filter(p => extensionAsk(F, F.team, p).$ > extensionLook(F, F.team, p).min + 4).length >= 2 && men.some(p => p.rs) && men.some(p => !p.rs)) break
}
console.log(`${F.team}: ${men.length} men eligible on opening night: ${men.map(p => `${p.n} ${p.rs ? 'rs' : 'vet'} ask $${extensionAsk(F, F.team, p).$}x${extensionAsk(F, F.team, p).y}`).join(', ')}`)
if (!men.length) bad.push('no eligible men to test')

// 1. the chance by the money: never falls as the offer rises, 100 at his ask, 0 well under it
for (const p of men) {
  const L = extensionLook(F, F.team, p)
  const a = L.ask
  let last = -1, mono = true, zero = false
  const row = []
  for (let $ = L.min; $ <= L.max + 0.001; $ = r1($ + 0.1)) {
    const x = extensionLook(F, F.team, p, { $, y: a.y })
    if (x.pct < last) mono = false
    last = x.pct
    if (x.pct === 0) zero = true
    if ($ <= a.$ + 0.01 && $ >= a.$ * 0.8) row.push(`$${$}:${x.pct}`)
  }
  const at = extensionLook(F, F.team, p, a)
  const short = a.y > 1 ? extensionLook(F, F.team, p, { $: a.$, y: a.y - 1 }).pct : 100
  console.log(`  ${p.n} (min $${L.min}, max $${L.max}, room ${extensionLook(F, F.team, p, { $: a.$ * 0.99, y: a.y }).room?.toFixed(3)}): ${row.filter((_, k) => k % 5 === 0 || k === row.length - 1).join(' ')}; at his ask ${at.pct}%, a year short ${short}%`)
  if (!mono) bad.push(`${p.n}: the chance falls as the money rises`)
  if (at.pct !== 100) bad.push(`${p.n}: ${at.pct}% at his ask`)
  if (a.$ > L.min * 1.35 && !zero) bad.push(`${p.n}: no offer he'd never take`)
}

// 2. the rules: under his minimum, over his max, too many years, ownership's ceiling
{
  const p = men[0], L = extensionLook(F, F.team, p)
  const lo = offerExtension(F, F.team, p, { $: r1(L.min - 0.5), y: L.ask.y })
  const hi = offerExtension(F, F.team, p, { $: r1(L.max + 1), y: L.ask.y })
  const yy = offerExtension(F, F.team, p, { $: L.ask.$, y: L.ymax + 1 })
  console.log(`rules: "${lo.why}"; "${hi.why}"; "${yy.why}"`)
  if (lo.ok || hi.ok || yy.ok) bad.push('an offer the rules don\'t allow went through')
  if (talksOf(F, p).n !== 0) bad.push('a refused-by-rule offer used one of his chances')
  const G = structuredClone(F), q = G.teams[G.team].r.find(x => x.i === p.i)
  const big = G.teams[G.team].r.find(x => x.i !== p.i && !x.tw)
  big.y = 6; big.sc = Array(5).fill(400)
  const ow = extensionLook(G, G.team, q, L.ask)
  console.log(`ownership: "${ow.why}"`)
  if (ow.ok || !ow.why) bad.push('ownership\'s ceiling not applied to an extension offer')
}

// 3. the league's teams: their asks don't read the GM's talks
{
  const s = N.SHORTS.find(x => x !== F.team && F.teams[x].r.some(p => extensionOk(F, x, p).ok))
  const p = F.teams[s].r.find(x => extensionOk(F, s, x).ok)
  const before = extensionAsk(F, s, p).$
  p.exo = { yr: capYear(F), n: 2, up: 0.1 }
  if (extensionAsk(F, s, p).$ !== before) bad.push('a league team\'s ask moved with the GM\'s talks')
  delete p.exo
}

// 4. a signed extension: on the books for the seasons it adds, nothing this season
for (const rook of [true, false]) {
  const G = structuredClone(F)
  const p = byAsk(G).find(x => !!x.rs === rook)
  if (!p) continue
  const L = extensionLook(G, G.team, p), a = L.ask
  const now = payroll(G, G.team), then = payroll(G, G.team, L.start), y0 = p.y, sc0 = [...(p.sc ?? [])]
  const r = offerExtension(G, G.team, p, { $: a.$, y: a.y })
  const add = schedOf({ $: a.$, y: Math.min(a.y, L.ymax), r: a.r })
  console.log(`${rook ? 'rookie scale' : 'veteran'} signed at his ask: ${r.yes ? 'yes' : 'no'} (${r.text}); payroll now ${now.toFixed(1)} -> ${payroll(G, G.team).toFixed(1)}, ${L.start} ${then.toFixed(1)} -> ${payroll(G, G.team, L.start).toFixed(1)}; deal $${p.$} ${p.sc.join('/')}`)
  if (!r.ok || !r.yes) bad.push('an offer at his ask turned down')
  if (Math.abs(payroll(G, G.team) - now) > 0.05) bad.push('an extension moved this season\'s payroll')
  if (Math.abs(payroll(G, G.team, L.start) - then - add[0]) > 0.15) bad.push(`the extension's first season not on the ${L.start} payroll`)
  if (p.y !== y0 + add.length || p.sc.slice(sc0.length).join() !== add.join()) bad.push('the extension\'s seasons not on his deal')
  if (extensionOk(G, G.team, p).ok) bad.push('a second extension the same league year')
  if (p.rs) bad.push('still on the rookie scale after an extension')
  const R = JSON.parse(JSON.stringify(G))
  if (R.teams[R.team].r.find(x => x.i === p.i).sc.join() !== p.sc.join()) bad.push('the extension lost in a save')
}

// 5. turned down: his price up 5%, a chance gone; after three, no more talks this league year
{
  const G = structuredClone(F)
  // (a man whose ask is under his max: a turn-down has room to raise it)
  const p = byAsk(G).find(x => extensionAsk(G, G.team, x).$ < extensionLook(G, G.team, x).max * 0.9) ?? byAsk(G)[0]
  const a0 = extensionAsk(G, G.team, p)
  const L0 = extensionLook(G, G.team, p)
  const lowball = { $: Math.max(L0.min, r1(a0.$ * 0.6)), y: a0.y }
  const mid = { $: r1(a0.$ * 0.97), y: a0.y }
  const p0 = extensionLook(G, G.team, p, mid).pct
  console.log(`${p.n}: lowball $${lowball.$} at ${extensionLook(G, G.team, p, lowball).pct}%; $${mid.$} at ${p0}%`)
  const r = offerExtension(G, G.team, p, lowball)
  const a1 = extensionAsk(G, G.team, p)
  const p1 = extensionLook(G, G.team, p, mid).pct
  console.log(`  turned down: ${!r.yes}; ask $${a0.$} -> $${a1.$}; ${r.left} chances left; the $${mid.$} offer now ${p1}%`)
  if (r.yes) bad.push('a lowball (0%) offer signed')
  if (Math.abs(a1.$ - Math.min(L0.max, r1(a0.$ * 1.05))) > 0.15) bad.push(`his price went to ${a1.$}, not up 5%`)
  if (p1 > p0) bad.push('the same offer reads better after a turn-down')
  if (r.left !== EXT_TRIES - 1) bad.push('a turn-down didn\'t use a chance')
  offerExtension(G, G.team, p, lowball); const r3 = offerExtension(G, G.team, p, lowball)
  const done = extensionLook(G, G.team, p, a1)
  const r4 = offerExtension(G, G.team, p, { $: L0.max, y: a0.y })
  console.log(`  after three: left ${r3.left}; "${done.why}"; even the max: ${r4.ok ? 'went through' : r4.why}`)
  if (r3.left !== 0 || done.ok || r4.ok) bad.push('talks still open after three turn-downs')
  const H = structuredClone(G); H.year++
  if (talksOf(H, H.teams[H.team].r.find(x => x.i === p.i)).n !== 0) bad.push('the turn-downs carried into the next league year')
  // the quick path, at his raised ask, still signs
  const K = structuredClone(F), q = K.teams[K.team].r.find(x => x.i === p.i)
  offerExtension(K, K.team, q, lowball)
  const ax = extensionAsk(K, K.team, q), rx = N.CAP_SIM.extendMan(K, K.team, q, ax)
  if (!rx.ok) bad.push('his raised ask can\'t be signed')
  // the same save answers the same way
  const A = structuredClone(F), B = structuredClone(F)
  const ya = offerExtension(A, A.team, A.teams[A.team].r.find(x => x.i === p.i), mid).yes
  const yb = offerExtension(B, B.team, B.teams[B.team].r.find(x => x.i === p.i), mid).yes
  if (ya !== yb) bad.push('the same offer answered two ways')
}

// 6. the chance shown is the chance: offers near even sign about as often as they say (other seeds)
{
  let n = 0, yes = 0, exp = 0
  for (let k = 0; k < 60; k++) {
    const G = structuredClone(F); G.seed = `odds-${k}`
    for (const p of elig(G)) {
      const L = extensionLook(G, G.team, p)
      let lo = L.min, hi = L.ask.$
      for (let j = 0; j < 14; j++) { const m = (lo + hi) / 2; if (extensionLook(G, G.team, p, { $: m, y: L.ask.y }).pct < 50) lo = m; else hi = m }
      const d = { $: r1(hi), y: L.ask.y }, x = extensionLook(G, G.team, p, d)
      if (!x.ok || x.pct === 100 || x.pct === 0) continue
      n++; exp += x.pct / 100
      if (offerExtension(G, G.team, p, d).yes) yes++
    }
  }
  console.log(`offers near even: ${n}, signed ${yes}, the chances shown add up to ${exp.toFixed(1)}`)
  if (n >= 20 && Math.abs(yes - exp) > Math.max(6, n * 0.15)) bad.push('the shown chance doesn\'t match how often he signs')
}

// 7. the windows: a rookie-scale extension closes on opening night; a veteran's stays open in the season
{
  const G = structuredClone(F)
  G.day = 3; G.sched.find(g => g.d === 0).hs = 100; G.sched.find(g => g.d === 0).as = 90
  const rs = elig(F).filter(p => p.rs), vet = elig(F).filter(p => !p.rs)
  const rsNow = rs.map(p => extensionOk(G, G.team, G.teams[G.team].r.find(x => x.i === p.i)))
  const vetNow = vet.map(p => extensionOk(G, G.team, G.teams[G.team].r.find(x => x.i === p.i)))
  console.log(`after opening night: rookie scale ${rsNow.filter(x => x.ok).length}/${rs.length} open ("${rsNow[0]?.why ?? '-'}"), veterans ${vetNow.filter(x => x.ok).length}/${vet.length}`)
  if (rsNow.some(x => x.ok)) bad.push('a rookie-scale extension after opening night')
  if (vetNow.some(x => !x.ok)) bad.push('a veteran\'s extension closed in the season')
}

// 8. an old save (no talks on anyone) reads clean
{
  const O = JSON.parse(JSON.stringify(F))
  for (const s of N.SHORTS) for (const p of O.teams[s].r) delete p.exo
  const p = elig(O)[0]
  const t = talksOf(O, p)
  if (t.n !== 0 || t.left !== EXT_TRIES || !extensionLook(O, O.team, p, extensionAsk(O, O.team, p)).ok) bad.push('an old save\'s man can\'t be offered an extension')
}
console.log(bad.length ? 'PROBLEMS: ' + bad.join('; ') : 'no problems')
if (bad.length) process.exitCode = 1
