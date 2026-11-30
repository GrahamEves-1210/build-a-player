// a save for the browser check of the extension offer: the Grizzlies on opening night, men in their window
//   FR_TMP=/tmp/fr2-ext bash scripts/franchise2/run.sh scripts/franchise2/nba/ext-save.mjs out.json
import { writeFileSync } from 'node:fs'
import * as N from '../../../src/lib/franchise2/nba/index'
const F = N.createNbaFranchise({ seed: 'xo-MEM', team: 'MEM', owner: 'Graham' })
writeFileSync(process.argv[2], N.packNba(F))
console.log(F.teams.MEM.r.filter(p => N.CAP_SIM.extensionOk(F, 'MEM', p).ok).map(p => p.n).join(', '))
