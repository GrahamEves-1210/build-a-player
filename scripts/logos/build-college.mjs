// Writes the college letter marks (lib/collegeMark.js) to public/logos/letters/college/<CODE>.svg: every school in
// data/jersey-index.json's cfb and cbb tables, in the game's own colours.   node scripts/logos/build-college.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { collegeMarkSvg } from '../../src/lib/collegeMark.js'
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'public', 'logos', 'letters', 'college')
const { teams } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'jersey-index.json'), 'utf8'))
const schools = { ...teams.cbb, ...teams.cfb }
fs.mkdirSync(OUT, { recursive: true })
let n = 0
for (const [code, colors] of Object.entries(schools)) {
  const svg = collegeMarkSvg(code, colors)
  if (!svg) { console.log('no mark:', code, colors); continue }
  fs.writeFileSync(path.join(OUT, `${code}.svg`), svg + '\n'); n++
}
console.log(n, 'college marks')
