// Dumps the game's own football ratings (today's players + the legends files + the franchise list) to JSON so the
// era pipeline can calibrate on them. Usage: node scripts/eras/nfl/export_game.mjs <work dir>
import { build } from 'esbuild'
import { writeFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL, fileURLToPath } from 'node:url'
import path from 'node:path'
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..')
const work = path.resolve(process.argv[2] || path.join(here, 'work')); mkdirSync(work, { recursive: true })
const entry = `
import { QBS, TYPES, QB_PHYSICALS } from '${root}/src/data/qbs.js'
import { RBS, RB_TYPES } from '${root}/src/data/rbs.js'
import { WRS, WR_TYPES } from '${root}/src/data/wrs.js'
import { TES, TE_TYPES } from '${root}/src/data/tes.js'
import { OLS, OL_TYPES } from '${root}/src/data/ols.js'
import { DLS, DL_TYPES } from '${root}/src/data/dls.js'
import { LBS, LB_TYPES } from '${root}/src/data/lbs.js'
import { DBS, DB_TYPES } from '${root}/src/data/dbs.js'
import { KS, K_TYPES } from '${root}/src/data/ks.js'
import * as QL from '${root}/src/data/qb-legends.js'
import * as RL from '${root}/src/data/rb-legends.js'
import * as WL from '${root}/src/data/wr-legends.js'
import * as TL from '${root}/src/data/te-legends.js'
import * as OL from '${root}/src/data/ol-legends.js'
import * as DL from '${root}/src/data/dl-legends.js'
import * as LL from '${root}/src/data/lb-legends.js'
import * as BL from '${root}/src/data/db-legends.js'
import * as KL from '${root}/src/data/k-legends.js'
import * as T from '${root}/src/data/nfl-teams.js'
const pick = (m, k) => m[k]
export default {
  types: { qb: TYPES, rb: RB_TYPES, wr: WR_TYPES, te: TE_TYPES, ol: OL_TYPES, dl: DL_TYPES, lb: LB_TYPES, db: DB_TYPES, k: K_TYPES },
  now: { qb: QBS, rb: RBS, wr: WRS, te: TES, ol: OLS, dl: DLS, lb: LBS, db: DBS, k: KS },
  legends: { qb: QL.LEGENDS, rb: RL.RB_LEGENDS, wr: WL.WR_LEGENDS, te: TL.TE_LEGENDS, ol: OL.OL_LEGENDS, dl: DL.DL_LEGENDS, lb: LL.LB_LEGENDS, db: BL.DB_LEGENDS, k: KL.K_LEGENDS },
  teams: T.TEAMS ?? T.NFL_TEAMS,
  phys: { ...(RL.RB_LEGEND_PHYSICALS ?? {}), ...(QL.QB_LEGEND_PHYSICALS ?? {}), ...QB_PHYSICALS },
}`
const out = path.join(work, '_game.mjs')
await build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error', loader: { '.json': 'json', '.webp': 'empty', '.png': 'empty' }, define: { 'import.meta.env.DEV': 'false', 'import.meta.env': '{}' } })
const g = (await import(pathToFileURL(out).href)).default
const slim = (p) => ({ name: p.name, team: p.team, years: p.years, pos: p.pos, subpos: p.subpos, spot: p.spot, height: p.height ?? g.phys[p.name]?.height, weight: p.weight ?? g.phys[p.name]?.weight, starter: p.starter, number: p.number, ovr: p.ovr, attrs: p.attrs })
const res = { types: g.types, now: {}, legends: {}, teams: g.teams.map(t => ({ short: t.short, name: t.name, city: t.city, conf: t.conf, div: t.div, color: t.color, color2: t.color2 })) }
for (const k of Object.keys(g.now)) { res.now[k] = g.now[k].map(slim); res.legends[k] = (g.legends[k] || []).map(slim) }
writeFileSync(path.join(work, 'game.json'), JSON.stringify(res))
console.log(Object.keys(res.now).map(k => `${k}: ${res.now[k].length} now, ${res.legends[k].length} legends`).join('\n'))
