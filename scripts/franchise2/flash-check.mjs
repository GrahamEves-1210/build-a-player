// The flash on tape (owner 12-19): with both film looks and a visit on every man, how often a man our scouts still
// flag is a real late bloomer, across many classes.
//   bash scripts/franchise2/run.sh scripts/franchise2/flash-check.mjs [classes=40]
import * as FR from '../../src/lib/franchise2/index'
const N = Number(process.argv[2] ?? 40)
let real = 0, fake = 0, caught = 0, flags0 = 0, real0 = 0
for (let y = 0; y < N; y++) {
  const F = FR.createFranchise({ seed: `flash-${y}`, team: 'DEN', owner: 'Guest', builds: [], coach: { name: 'Coach', scheme: 'balanced', style: 'developer' } })
  FR.makeClass(F)
  for (const x of F.dc) {
    if (FR.flashOf(x)) { flags0++; if (x.hb) real0++ }
    const y2 = { ...x, sv: x.sv | 3, kc: 1 }
    if (FR.seenThrough(y2)) caught++
    if (FR.foundGem(y2)) { if (y2.hb) real++; else fake++ }
  }
}
console.log(`${N} classes: flagged on tape ${flags0} (${Math.round(real0 / flags0 * 100)}% real); after film + visit still flagged ${real + fake}, ${Math.round(real / (real + fake) * 100)}% real; ${caught} decoys caught by the visit`)
