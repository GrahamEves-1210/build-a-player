// Writes the letter marks to public/logos/letters/<CODE>.svg (lib/letterMark.js draws them): node scripts/logos/build.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { LETTER_TEAMS, letterMarkSvg } from '../../src/lib/letterMark.js'
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'logos', 'letters')
for (const code of Object.keys(LETTER_TEAMS)) fs.writeFileSync(path.join(OUT, `${code}.svg`), letterMarkSvg(code) + '\n')
console.log(Object.keys(LETTER_TEAMS).length, 'marks')
