// 2M Drill: the eye-check set. Every play type against soft / load / blitz at phone size, one strip of frames a
// snap, four snaps to a page (and each snap's own full-size sheet beside it).
//   node scripts/final-drive/review.mjs <outDir>      (vite on :5351, headless Chrome on :9791)
import { writeFileSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { openTab } from './cdp.mjs'
const out = process.argv[2]
mkdirSync(out + '/full', { recursive: true })
const tab = await openTab(`http://localhost:${process.env.VITE_PORT ?? 5351}/scripts/final-drive/watch.html`, { w: 1280, h: 800, dpr: 1, mobile: false })
await tab.until('window.__fdReady === true')
const D3 = ['soft', 'load', 'blitz']
// [label, call, { tid, yl, oob, want: result to look for (the seed is walked until the snap shows it) }]
const TYPES = [
  ['inside run', 'rb_inside_strong', {}], ['dive', 'rb_middle', {}], ['off tackle', 'rb_tackle_weak', {}], ['outside run (toss)', 'rb_out_strong', {}], ['QB keeper', 'qb_run', {}],
  ['screen', 'screen', {}], ['quick game', 'quick_strong', { pick: 'quick' }], ['intermediate', 'pa_short', { pick: 'mid' }], ['deep shot', 'deep_weak', { pick: 'deep' }],
  ['play action deep', 'pa_deep', { pick: 'deep' }], ['bootleg', 'roll_strong', { pick: 'mid' }],
  ['scramble', 'deep_middle', { want: 'scramble' }], ['sack', 'deep_strong', { want: 'sack' }], ['interception', 'deep_middle', { want: 'int', pick: 'deep' }],
  ['sideline, clock to stop', 'quick_weak', { pick: 'quick', oob: true, yl: 45 }], ['hail mary', 'hail_mary', { yl: 45 }], ['end-around', 'trick_reverse', {}], ['RPO', 'rpo_strong', {}],
  ['QB sneak', 'qb_sneak', { yl: 40, ytg: 1 }], ['spike', 'spike', { defs: ['soft', 'blitz'] }], ['kneel', 'kneel', { defs: ['soft', 'load'] }], ['field goal', 'fg', { yl: 24, defs: ['soft', 'load', 'blitz'] }],
]
const strips = []
let n = 0
for (const [label, call, o] of TYPES) for (const def of (o.defs ?? D3)) {
  let seed = 400 + n * 7, info = null
  for (let k = 0; k < (o.want ? 160 : 1); k++, seed++) {
    info = JSON.parse(await tab.eval(`(() => { const a = ${JSON.stringify({ call, seed, def, yl: o.yl ?? 60, ytg: o.ytg ?? 10, oob: !!o.oob })}; let r = __fd.play(a); const pick = ${JSON.stringify(o.pick ?? null)}; if (pick) { const m = r.routes.split(' ').map(x => x.split(':')).find(([id, rt]) => __fd.PL.ROUTES[rt]?.cls === pick && id !== 'rb'); if (m) r = __fd.play({ ...a, tid: m[0] }) } return JSON.stringify(r) })()`))
    if (!o.want || info.res.kind === o.want) break
  }
  n++
  const head = `${n}. ${label} vs ${def}/${info.cov ?? ''} · ${info.tag ?? ''} · ${info.res.kind}${info.res.comp ? ' caught' : ''} ${info.res.y ?? 0} yd${info.res.to ? ' to ' + info.res.to + ' (' + (info.res.rt ?? '') + ')' : ''}${info.res.by ? ' · by ' + info.res.by : ''}${o.want && info.res.kind !== o.want ? ' · (no ' + o.want + ' found)' : ''}`
  const full = await tab.eval(`__fd.sheet(${JSON.stringify({ n: 8, w: 390, h: 456, cols: 4, label: head })})`)
  writeFileSync(`${out}/full/${String(n).padStart(2, '0')}-${label.replace(/[^a-z]+/gi, '-')}-${def}.png`, Buffer.from(full.split(',')[1], 'base64'))
  const small = await tab.eval(`__fd.sheet(${JSON.stringify({ n: 7, w: 390, h: 456, cols: 7, label: head, scale: 0.5 })})`)
  strips.push(Buffer.from(small.split(',')[1], 'base64'))
  console.log(head)
}
// four strips to a page
for (let p = 0; p * 4 < strips.length; p++) {
  const part = strips.slice(p * 4, p * 4 + 4)
  const metas = await Promise.all(part.map(b => sharp(b).metadata()))
  const W = Math.max(...metas.map(m => m.width)), H = metas.reduce((a, m) => a + m.height + 4, 0)
  let y = 0
  const comp = part.map((b, i) => { const c = { input: b, left: 0, top: y }; y += metas[i].height + 4; return c })
  await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0f0c' } }).composite(comp).png().toFile(`${out}/page-${String(p + 1).padStart(2, '0')}.png`)
}
console.log(strips.length, 'snaps,', Math.ceil(strips.length / 4), 'pages')
if (tab.logs.length) console.log(tab.logs.slice(0, 5).join('\n'))
await tab.close()
