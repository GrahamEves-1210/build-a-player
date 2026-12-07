// QA: play whole careers and keep EVERY string the career state (and the season director, and the text helpers the
// screens call) holds at every stop, with the seasons it showed in. Then the anachronism greps run over the file.
//   node scripts/eras/qa/harvest.mjs <sport> <era> [seeds=3] [pos] [out dir]
import fs from 'node:fs'
import { boot, play, strings, POS, ME } from './drive.mjs'
const [sport, era, seedsArg, posArg, outArg] = process.argv.slice(2)
const SEEDS = Number(seedsArg ?? 3), OUT = outArg ?? 'scripts/eras/qa/out'
fs.mkdirSync(OUT, { recursive: true })
const B = await boot(), { C, E } = B
await C.ensureEra(sport, era)
const SKIP = /^(data:|#|https?:|\/|[a-z0-9]{8}$)|^[\d.\-]+$/
const SKIP_PATH = /\.(photo|logo|headshot|color2?|seed|uid|id|key|type|kind|pos|slot|subpos|team|opp|short|conf|sport|era|trait|tone|persona|phase|step|qb|qbFull|v)$|\.build\.|\.base\.|\.types\[\]|\.face\./
const bag = new Map()   // text -> { n, lo, hi, path, tag }
let crashes = 0
const note = (text, path, season, tag) => {
  if (text.length < 3 || SKIP.test(text) || SKIP_PATH.test(path)) return
  // (keyed by the text AND where it sits: "EDGE" on a roster row in 1995 is not "EDGE" on a card a player reads in 2005)
  const t = text.split(ME).join('<ME>'), k = `${t}\u0001${path}`
  const b = bag.get(k)
  if (b) { b.n++; b.lo = Math.min(b.lo, season); b.hi = Math.max(b.hi, season) } else bag.set(k, { text: t, n: 1, lo: season, hi: season, path, tag })
}
const helpers = (c, where) => {
  const o = {}
  const t = (k, f) => { try { o[k] = f() } catch (e) { o[k] = `QA-HELPER-THREW ${k}: ${e.message}` } }
  if (c.phase === 'draft') { t('stock', () => C.stockText(c)); t('call', () => C.draftCall(c)); t('stockOf', () => C.stockOf(c)) }
  if (c.team) {
    t('goals', () => C.goalsFor(c)); t('crec', () => C.careerRecordsFor(c)); t('srec', () => C.seasonRecordsFor(c))
    t('ladder', () => C.ladderNote(c)); t('spec', () => C.specialtyNote(c)); t('retireReason', () => C.retireReason(c))
    t('legacy', () => C.legacyOf(c)); t('extras', () => C.legacyExtras?.(c)); t('captain', () => C.captainOf(c))
    t('money', () => C.moneyText(c, c.contract?.perYear ?? 0)); t('earn', () => C.earningsText(c))
    t('numberRule', () => C.numberRule(c)); t('teamName', () => C.sportOf(c).teamOf(c.team))
    if (where === 'preseason') { t('press', () => C.pressFor(c)); t('depth', () => C.depthChart(c)) }
    if (where === 'press') t('said', () => C.pressSaid(c))
    if (where === 'booked' || where === 'signed') { t('offers', () => c.offers); if (c.offers?.length) t('talks', () => { let x = C.openTalks(c, c.offers[0]); for (const k of Object.keys(C.ASKS ?? {})) x = C.ask(x, k); return x.talks }) }
    if (where === 'regular-done' || where === 'playoff') t('plan', () => (c.active?.po ? C.playoffPlan(c, c.active.po) : null))
    if (where === 'retired') { t('archive', () => C.archiveOf(c)); t('totals', () => C.careerTotals(c)); t('comps', () => C.compsFor?.(c, 6, true)) }
  }
  return o
}
for (const pos of POS[sport]) {
  if (posArg && posArg !== 'all' && posArg !== pos) continue
  for (let i = 0; i < SEEDS; i++) {
    const res = play(B, sport, era, pos, i, { wild: i % 2 === 1, floor: i % 3 === 0 ? 8 : i % 3 === 1 ? 5 : 0, saves: false }, {
      stop: (c, where, D) => {
        const season = c.season ?? 0, tag = `${pos}#${i}@${where}`
        strings(c, 'c', (s, p) => note(s, p, season, tag))
        if (D && (where === 'start' || where === 'regular-done' || where === 'week')) strings({ headlines: D.headlines, beats: D.beats, feed: D.feed, notes: D.notes, story: D.story }, 'D', (s, p) => note(s, p, season, tag))
        if (where !== 'week' || c.active?.k % 6 === 0) strings(helpers(c, where), 'H', (s, p) => note(s, p, season, tag))
      },
      crash: (e, c, w) => { crashes++; console.log('CRASH', `${sport}/${era}/${pos}#${i}`, w, c?.season, e.stack.split('\n').slice(0, 4).join(' | ')) },
    })
    console.log(`${res.tag}: ${res.seasons} seasons, ended ${res.ended ?? 'by contract/age'}${res.c ? `, ${res.c.seasons[0]?.season}-${res.c.seasons[res.c.seasons.length - 1]?.season}, clubs ${[...new Set(res.c.seasons.map(s => s.team))].join(' ')}` : ''}`)
  }
}
const rows = [...bag.values()].sort((a, b) => a.path.localeCompare(b.path) || a.text.localeCompare(b.text))
const file = `${OUT}/strings-${sport}-${era}${posArg && posArg !== 'all' ? `-${posArg}` : ''}.json`
fs.writeFileSync(file, JSON.stringify(rows))
console.log(`${rows.length} distinct strings -> ${file}; crashes ${crashes}`)
await B.server.close()
process.exit(0)
