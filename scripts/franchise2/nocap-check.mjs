// Franchise, both sports: NO SALARY CAP really is no cap (owner 12-03: "make sure turn off salary cap actually turns it
// off like you can have infinite cap"). The GM's payroll pushed far past every line (the cap, the tax, both aprons, a
// hard cap he triggered before the switch, the owner's ceiling), then every move a cap can block: a free agent's offer,
// an offer sheet, a re-signing, an extension, a trade that takes back far more salary than it sends, a late signing.
// None may be turned down for money; the sheets read no cap.
//   bash scripts/franchise2/run.sh scripts/franchise2/nocap-check.mjs
import * as N from '../../src/lib/franchise2/nba/index'
import * as K from '../../src/lib/franchise2/nba/contracts'
import * as MK from '../../src/lib/franchise2/nba/market'
import * as FR from '../../src/lib/franchise2/index'
const C = N.CAP_SIM
let bad = 0
const t = (name, ok, why = '') => { console.log(`${ok ? 'ok  ' : 'BAD '} ${name}${ok ? '' : '  ' + why}`); if (!ok) bad++ }
const CAPWORD = /cap|apron|tax|room|exception|owner|payroll|afford|match|hard/i

// ── NBA ──────────────────────────────────────────────────────────────────────
{
  const F = N.createNbaFranchise({ seed: 'nocap', team: 'GSW', owner: 'G', rules: { cap: false } })
  t('NBA: the setup switch sets the rule', F.noCap === 1)
  // the season: pile the league's biggest deals onto the GM's books
  const big = N.SHORTS.filter(s => s !== 'GSW').flatMap(s => F.teams[s].r.filter(p => !p.tw).map(p => [s, p])).sort((a, b) => b[1].$ - a[1].$)
  const T = F.teams.GSW
  // a hard cap triggered before the switch was thrown
  T.exc = { ...(T.exc ?? {}), yr: C.capYear(F), hc: 'a1' }
  for (const [s, p] of big.slice(0, 6)) { F.teams[s].r = F.teams[s].r.filter(x => x !== p); T.r.push(p) }
  while (T.r.filter(p => !p.tw).length > 15) T.r = T.r.filter(x => x !== T.r.filter(p => !p.tw && !big.some(b => b[1] === p)).sort((a, b) => a.o - b.o)[0])
  const cs = C.capSheet(F, 'GSW')
  console.log(`  GSW payroll $${cs.pay}M (cap ${cs.cap}, second apron ${cs.a2})`)
  t('NBA: the sheet reads no cap at any payroll', cs.free && cs.over === 'under' && cs.bill === 0 && cs.room >= 999, JSON.stringify({ over: cs.over, bill: cs.bill, room: cs.room }))
  t('NBA: the roster is legal (no hard cap)', K.legalRoster(F, 'GSW').ok, JSON.stringify(K.legalRoster(F, 'GSW')))
  // a trade: one minimum man out, two big deals in
  const out = T.r.filter(p => !p.tw).sort((a, b) => a.$ - b.$).slice(0, 2)
  const them = N.SHORTS.filter(s => s !== 'GSW').map(s => [s, F.teams[s].r.filter(p => !p.tw).sort((a, b) => b.$ - a.$)]).sort((a, b) => b[1][0].$ - a[1][0].$)[0]
  const deal = { a: 'GSW', b: them[0], am: out.map(p => p.i), bm: them[1].slice(0, 2).map(p => p.i), pa: [], pb: [] }
  const ck = C.checkTrade(F, deal)
  t(`NBA: a trade taking back $${Math.round(them[1][0].$ + them[1][1].$)}M for $${Math.round(out[0].$ + out[1].$)}M passes the rules`, ck.ok || !CAPWORD.test(ck.why ?? ''), ck.why)
  // an extension past the owner's line
  const ex = T.r.find(p => !p.tw && C.extensionOk?.(F, 'GSW', p)?.ok)
  if (ex) { const l = MK.extensionLook(F, 'GSW', ex, { $: K.extensionAsk(F, 'GSW', ex).$, y: 2 }); t(`NBA: an extension for ${ex.n}`, l.ok || !CAPWORD.test(l.why ?? ''), l.why) }
  // the summer: free agency, re-signing
  N.simTo(F, F.days); N.startPostseason(F); N.simPostseason(F); N.closeSeason(F)
  while (F.off.step !== 'resign') { if (F.off.step === 'draft') N.draftTo(F, { stopMine: false }); N.nextStep(F) }
  for (const id of [...(F.off.mine ?? [])]) { const r = N.resignMine(F, id, true); if (!r.ok) t(`NBA: re-signing ${K.findMan(F, id)?.n}`, !CAPWORD.test(r.why ?? ''), r.why) }
  N.nextStep(F)
  const fa = [...F.fa].filter(p => p.fr !== 'GSW' && !p.wvb).sort((a, b) => b.o - a.o).slice(0, 12)
  let offers = 0, refused = []
  for (const p of fa) {
    const room = MK.offerRoom(F, p.i)
    const r = N.signFA(F, p.i, { $: Math.max(MK.askOf(F, p).$, room?.$ ?? 0), y: 3 })
    if (r.ok) offers++; else refused.push(`${p.n}: ${r.why}`)
  }
  console.log(`  NBA: ${offers} offers placed of ${fa.length}`)
  t('NBA: every free agent can be offered his ask or more', refused.every(w => !CAPWORD.test(w)), refused.join(' | '))
  t('NBA: offerRoom is his max for every free agent (no cap in the way)', fa.every(p => !F.fa.includes(p) || MK.offerRoom(F, p.i)?.max), fa.filter(p => F.fa.includes(p) && !MK.offerRoom(F, p.i)?.max).map(p => p.n).join(', '))
  for (let d = 0; d < 6 && F.off.step === 'fa'; d++) N.faNext(F)
  console.log(`  GSW payroll after the summer $${C.payroll(F, 'GSW')}M, ${T.r.filter(p => !p.tw).length} standard`)
}

// ── Football ─────────────────────────────────────────────────────────────────
{
  const F = FR.createFranchise({ seed: 'nocap-fb', team: 'NYJ', owner: 'G' })
  FR.setRules(F, { cap: false })
  const T = F.teams.NYJ
  // pile the league's biggest deals on the books
  const big = FR.SHORTS.filter(s => s !== 'NYJ').flatMap(s => F.teams[s].r.map(p => [s, p])).sort((a, b) => (b[1].$ ?? 0) - (a[1].$ ?? 0)).slice(0, 30)
  for (const [s, p] of big) { F.teams[s].r = F.teams[s].r.filter(x => x !== p); T.r.push(p) }
  const c = FR.capSheet(F)
  console.log(`  NYJ payroll $${c.pay}M (cap ${FR.capOf(c.year)})`)
  t('NFL: the sheet reads no cap', !!c.nocap, JSON.stringify(c))
  t('NFL: canSign any amount', FR.canSign(F, 5000), '')
  t('NFL: an extension fits at any amount', FR.extFits(F, T.r.find(p => p.b == null), { $: 900 }), '')
  // a trade taking on the biggest deal left (the GM's side, and the other team's answer)
  const other = FR.SHORTS.filter(s => s !== 'NYJ').map(s => [s, F.teams[s].r.slice().sort((a, b) => (b.$ ?? 0) - (a.$ ?? 0))[0]]).sort((a, b) => b[1].$ - a[1].$)[0]
  const give = T.r.filter(p => p.b == null && p.p === other[1].p).sort((a, b) => (a.$ ?? 0) - (b.$ ?? 0))[0]
  const r = FR.checkTrade(F, other[0], { pl: [give.i], pk: [] }, { pl: [other[1].i], pk: [] })
  t(`NFL: the GM's side of a trade for ${other[1].n} ($${other[1].$}M) clears`, r.ok || (r.why !== 'ucap' && !/cap/i.test(r.text ?? '')), `${r.why} ${r.text ?? ''}`)
  const d = FR.decide(F, other[0], { pl: [give.i], pk: [] }, { pl: [other[1].i], pk: [] })
  t('NFL: the other team never answers with the cap', d.why !== 'cap', `${d.why}`)
  // free agency: offers past any amount of room
  // (a market of twenty good men, taken off the league's rosters for the check)
  F.fad = 1
  F.fa = [...(F.fa ?? []), ...FR.SHORTS.filter(s => s !== 'NYJ' && s !== other[0]).slice(0, 20).map(s => { const p = F.teams[s].r.slice().sort((a, b) => b.o - a.o)[0]; F.teams[s].r = F.teams[s].r.filter(x => x !== p); return p })]
  const fa = F.fa.slice().sort((a, b) => b.o - a.o).slice(0, 20)
  let n = 0
  for (const p of fa) if (FR.setOffer(F, p.i, { $: 80, y: 3 })) n++
  t(`NFL: ${fa.length} offers of $80M each all stand (${n})`, n === fa.length && fa.length > 0, `${n}`)
  t('NFL: the room left still reads no cap', FR.roomLeft(F) >= FR.NO_CAP_ROOM, `${FR.roomLeft(F)}`)
  // Light's summer: every offer out at once
  const L = FR.lightRoom(F, {}, Object.fromEntries(fa.map(p => [p.i, { $: 80, y: 3 }])))
  t('NFL Light: the room left after the offers never runs out', L.left >= FR.NO_CAP_ROOM, JSON.stringify(L))
}
console.log(bad ? `${bad} BAD` : 'all ok')
process.exit(bad ? 1 : 0)
