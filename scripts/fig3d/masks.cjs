// node masks.cjs <fig>: every named part of the figure's colour overlay as a white-on-black mask at 4x, in the
// SVG's own stacking order (figs/<fig>/masks/NN.png + order.json)
const { chromium } = require('playwright'); const fs = require('fs')
const REPO = '/home/user/build-a-player-logos/'
const fig = process.argv[2]; const cfg = require('./figs.json')[fig]; const S = 4
const dir = `${__dirname}/figs/${fig}`; fs.mkdirSync(dir + '/masks', { recursive: true })
let svg = fs.readFileSync(REPO + cfg.svg, 'utf8').replace(/<style>[\s\S]*?<\/style>/, '')
const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1] || `0 0 ${(svg.match(/width="(\d+)"/) || [])[1]} ${(svg.match(/height="(\d+)"/) || [])[1]}`
const ids = [...svg.matchAll(/<path[^>]*?\bid="([^"]+)"/g)].map(m => m[1]).filter(id => cfg.parts[id])
const missing = Object.keys(cfg.parts).filter(id => !ids.includes(id)); if (missing.length) console.log('NOT IN SVG', missing)
const unused = [...svg.matchAll(/<path[^>]*?\bid="([^"]+)"/g)].map(m => m[1]).filter(id => !cfg.parts[id]); if (unused.length) console.log('no class for', unused)
svg = svg.replace(/<svg[^>]*>/, `<svg id="fg" xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="none" style="width:${cfg.W * S}px;height:${cfg.H * S}px;display:block">`)
const order = []
;(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: cfg.W * S, height: cfg.H * S } })
  const shot = async (html, name) => { await p.setContent(`<body style="margin:0;background:#000">${html}</body>`); await p.screenshot({ path: `${dir}/masks/${String(order.length).padStart(2, '0')}.png` }); order.push(name) }
  for (const id of ids) await shot(`${svg}<style>#fg *{fill:none!important;stroke:none!important;opacity:1!important;transform:none}#fg [id="${id}"]{fill:#fff!important;fill-rule:nonzero}</style>`, id)
  if (cfg.extra) { const src = fs.readFileSync(REPO + cfg.extra_from, 'utf8')
    for (const k of Object.keys(cfg.extra)) { const d = src.match(new RegExp(`const ${k} = '([^']+)'`))[1]
      await shot(`<svg viewBox="${vb}" preserveAspectRatio="none" style="width:${cfg.W * S}px;height:${cfg.H * S}px;display:block"><path d="${d}" fill="#fff"/></svg>`, k) } }
  fs.writeFileSync(dir + '/order.json', JSON.stringify(order)); await b.close(); console.log(fig, 'masks', order.length, 'viewBox', vb)
})()
