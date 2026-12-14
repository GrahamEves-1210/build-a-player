// Writes soccer's letter marks to public/logos/letters/soccer/<CODE>.svg (lib/soccerLetterMark.js draws them), one per
// club in data/jersey-index.json (teams.soc: every club the game draws a badge for): node scripts/logos/build-soccer.mjs
// Look at them: node scripts/logos/sheet-soccer.cjs <out.png>
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { soccerMarkSvg } from '../../src/lib/soccerLetterMark.js'
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'public', 'logos', 'letters', 'soccer')
const clubs = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'jersey-index.json'), 'utf8')).teams.soc
fs.mkdirSync(OUT, { recursive: true })
let n = 0
for (const [code, colors] of Object.entries(clubs)) { fs.writeFileSync(path.join(OUT, `${code}.svg`), soccerMarkSvg(code, colors) + '\n'); n++ }
console.log(n, 'marks')
