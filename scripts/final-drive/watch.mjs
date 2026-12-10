// Contact sheets of live 2M Drill snaps through the real field renderer (headless Chrome on :9791, vite on :5351).
//   node scripts/final-drive/watch.mjs <outDir> <w> <h> <n frames> call[:seed[:def[:tid[:yl[:oob[:drive[:look[:mine[:ytg[:down[:ballX]]]]]]]]]]] ...
import { writeFileSync, mkdirSync } from 'node:fs'
import { openTab } from './cdp.mjs'
const [out, w = "390", h = "460", n = "8", ...plays] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const tab = await openTab(`http://localhost:${process.env.VITE_PORT ?? 5351}/scripts/final-drive/${process.env.PAGE ?? "watch"}.html`, { w: 1280, h: 800, dpr: 1, mobile: false })
await tab.until('window.__fdReady === true')
for (const p of plays) {
  const [call, seed = '1', def = 'soft', tid = '', yl = '60', oob = '', drive = '', look = '', mine = '', ytg = '', down = '', bx = ''] = p.split(':')
  const info = await tab.eval(`JSON.stringify(__fd.play(${JSON.stringify({ call, seed: +seed, def, tid: tid || null, yl: +yl, oob: !!oob, ...(drive !== '' ? { drive: drive === 'S' ? +seed : +drive } : {}), ...(look ? { look } : {}), ...(mine ? { mine: mine === '1' } : {}), ...(ytg ? { ytg: +ytg } : {}), ...(down ? { down: +down } : {}), ...(bx ? { ballX: +bx } : {}) })}))`)
  const I = JSON.parse(info)
  const label = `${process.env.LABEL ?? ''} ${call} seed ${seed} vs ${def}/${I.cov} · ${I.tag ?? ''} · ${JSON.stringify(I.res).slice(0, 150)}`
  const url = await tab.eval(`__fd.sheet(${JSON.stringify({ n: +n, w: +w, h: +h, label, cols: +(process.env.COLS ?? n) })})`)
  const file = `${out}/${call}-${seed}-${def}${tid ? '-' + tid : ''}.png`
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
  console.log(file, I.tag, 'T', I.T.toFixed(2), I.routes, JSON.stringify(I.res))
}
if (tab.logs.length) console.log(tab.logs.slice(0, 10).join('\n'))
await tab.close()
