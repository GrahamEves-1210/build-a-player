// QA: the same-city names: today's text the same before and after an era file loads; an era's second club by its own place
//   node scripts/eras/qa/same-city.mjs
import { createServer } from 'vite'
globalThis.localStorage ??= { _m: new Map(), getItem(k) { return this._m.get(k) ?? null }, setItem(k, v) { this._m.set(k, String(v)) }, removeItem(k) { this._m.delete(k) } }
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const T = await server.ssrLoadModule('/src/lib/appTerms.js')
const TODAY = ['The New York Jets beat the New York Giants.', 'the Jets are 9-5', 'the Los Angeles Chargers host the Los Angeles Rams', 'the Chargers win', 'the LA Clippers host the Los Angeles Lakers', 'The Brooklyn Nets and the New York Knicks']
const run = () => TODAY.map(t => T.appSafe(t, /Clippers|Nets/.test(t) ? 'basketball' : 'football'))
const before = run()
const C = await server.ssrLoadModule('/src/lib/career.js'), E = await server.ssrLoadModule('/src/lib/era.js')
for (const sp of ['nfl', 'bucket']) for (const er of ['60s', '90s']) await C.ensureEra(sp, er)
const after = run()
console.log(JSON.stringify(before)); console.log('today same after era load:', JSON.stringify(before) === JSON.stringify(after))
const S = E.eraTable('nfl', '60s', 1966), jets = E.eraClubName(S, S.teams.find(t => t.nick === 'Jets').short), gi = E.eraClubName(S, S.teams.find(t => t.nick === 'Giants').short)
console.log('era 1966:', T.appSafe(`The ${jets} beat the ${gi}.`, 'football'), '| web text visible chars:', JSON.stringify(jets.replace('⁠', '<WJ>')))
const B = E.eraTable('bucket', '90s', 1997), cl = E.eraClubName(B, B.teams.find(t => t.nick === 'Clippers').short)
console.log('era 1996-97:', T.appSafe(`the ${cl} host the ${E.eraClubName(B, B.teams.find(t => t.nick === 'Lakers').short)}`, 'basketball'))
await server.close(); process.exit(0)
