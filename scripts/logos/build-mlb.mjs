// Writes baseball's letter marks to public/logos/letters/mlb/<CODE>.svg (lib/letterMarkMlb.js draws them): node scripts/logos/build-mlb.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { MLB_LETTER_TEAMS, mlbLetterMarkSvg } from '../../src/lib/letterMarkMlb.js'
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'logos', 'letters', 'mlb')
fs.mkdirSync(OUT, { recursive: true })
for (const code of Object.keys(MLB_LETTER_TEAMS)) fs.writeFileSync(path.join(OUT, `${code}.svg`), mlbLetterMarkSvg(code) + '\n')
console.log(Object.keys(MLB_LETTER_TEAMS).length, 'marks')
