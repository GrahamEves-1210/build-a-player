// Writes the NBA's letter marks to public/logos/letters/nba/<CODE>.svg (lib/letterMarkNba.js draws them): node scripts/logos/build-nba.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { NBA_LETTER_TEAMS, nbaLetterMarkSvg } from '../../src/lib/letterMarkNba.js'
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'logos', 'letters', 'nba')
fs.mkdirSync(OUT, { recursive: true })
for (const code of Object.keys(NBA_LETTER_TEAMS)) fs.writeFileSync(path.join(OUT, `${code}.svg`), nbaLetterMarkSvg(code) + '\n')
console.log(Object.keys(NBA_LETTER_TEAMS).length, 'marks')
