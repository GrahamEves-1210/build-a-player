// QA: draft night over many seeds: which clubs take him (1966: can an AFL club?), his slot against his overall, the
// ticker rows against the file, the real man whose pick he took, the interview rooms, the draft call text.
//   node scripts/eras/qa/draft-probe.mjs <sport> <era> [seeds=40]
import { boot, buildFor, POS, ME } from './drive.mjs'
const [sport, era, n = '40'] = process.argv.slice(2)
const B = await boot(), { C, E, seeded } = B
await C.ensureEra(sport, era)
const D = E.eraData(sport, era)
const clubs = {}, leagues = {}, calls = new Set(), texts = new Set(), samples = []
let udfa = 0, tot = 0
for (const pos of POS[sport]) for (let i = 0; i < Number(n); i++) {
  const r = seeded(`dp-${pos}-${i}`), real = Math.random; Math.random = seeded(`dpr-${pos}-${i}`)
  try {
    let c = C.newCareer({ sport, pos, build: buildFor(C.SPORT[sport], pos, r, i % 4 === 0 ? 9 : i % 4 === 1 ? 7 : i % 4 === 2 ? 4 : 0), name: ME, owner: 'Guest', games: 'off', era, start: 'draft' })
    const stock0 = C.stockText(c), so = C.stockOf(c)
    c = C.setupInterviews(C.skipCombine(c))
    const rooms = c.draft.interviews.map(x => x.team)
    c.draft.interviews.forEach((x, k) => { c = C.answerInterview(c, k, k % 3) })
    c = C.runDraft(c)
    const S = C.sportOf(c), p = c.draft.pick
    tot++; if (p.udfa) udfa++
    clubs[c.team] = (clubs[c.team] ?? 0) + 1
    const lg = E.leagueOf(S, c.team) ?? '-'; leagues[lg] = (leagues[lg] ?? 0) + 1
    const call = C.draftCall(c); if (call) calls.add(call.replace(/\d+/g, '#'))
    texts.add(c.decisions[c.decisions.length - 1].text.replace(/\d+/g, '#').replace(/by the .*?(\(|$)/, 'by the <club>$1'))
    // the real pick at his slot
    const I = S.draft.info(), board = I.boards[p.league ?? ''] ?? I.main, realAt = board.find(x => x.o === p.o)
    const onRoster = realAt ? ['', ...S.groups].some(g => (c.roster?.[g] ?? []).some(m => m.name === realAt.player)) : null
    if (samples.length < 14 && i < 2) samples.push(`${pos}#${i} ovr ${c.ovr} stock "${stock0}" [${so.lo}-${so.hi}] -> ${p.udfa ? 'UDFA' : `r${p.round} p${p.slot} #${p.o}`} ${c.team} (${lg}) | real pick there: ${realAt?.player} (${realAt?.team}) still on his roster: ${onRoster} | rooms ${rooms.join(',')} | ticker: ${c.draft.picks.filter(x => !x.you).map(x => `${x.o}.${x.team} ${x.player}${x.pos ? ' ' + x.pos : ''}${x.col ? ' (' + x.col + ')' : ''}`).join('; ')}\n     pay ${C.moneyText(c, c.contract.perYear)} x${c.contract.years}${c.contract.option ? ' +option' : ''} | call: ${call}`)
  } catch (e) { console.log('CRASH', pos, i, e.stack.split('\n').slice(0, 3).join(' | ')) }
  Math.random = real
}
console.log(`${sport} ${era} first season ${D.first}: ${tot} drafts, undrafted ${udfa}`)
console.log('leagues', JSON.stringify(leagues))
console.log('clubs', JSON.stringify(Object.fromEntries(Object.entries(clubs).sort((a, b) => b[1] - a[1]))))
console.log('clubs never drafting him:', C.sportOf({ sport, era, season: E.eraFirstSeason(sport, era) }).teams.map(t => t.short).filter(s => !clubs[s]).join(' '))
console.log('decision texts:'); for (const t of texts) console.log('  ', t)
console.log('draft calls:'); for (const t of [...calls].slice(0, 30)) console.log('  ', t)
console.log(samples.join('\n'))
await B.server.close(); process.exit(0)
