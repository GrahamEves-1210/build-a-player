// The receiver's paint SVG moved with the tight end's thicker build: every path walked point by point through the
// same field that made te-src.png. Writes src/assets/te-figure-color.svg.
const { chromium } = require('playwright'); const fs = require('fs')
const REPO = '/home/user/build-a-player-logos/'; const W = 568, H = 975
const fld = new Float32Array(fs.readFileSync(__dirname + '/figs/te/field.f32').buffer.slice(0))
const at = (x, y) => { x = Math.max(0, Math.min(W - 1.001, x - 0.5)); y = Math.max(0, Math.min(H - 1.001, y - 0.5)); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0
  const g = (xx, yy, k) => fld[(yy * W + xx) * 2 + k]; const m = k => (g(x0, y0, k) * (1 - fx) + g(x0 + 1, y0, k) * fx) * (1 - fy) + (g(x0, y0 + 1, k) * (1 - fx) + g(x0 + 1, y0 + 1, k) * fx) * fy
  return [m(0) + 0.5, m(1) + 0.5] }
;(async () => {
  let svg = fs.readFileSync(REPO + 'src/assets/wr-figure-color.svg', 'utf8')
  const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(`<svg id="s" viewBox="0 0 ${W} ${H}"></svg>`)
  const ds = [...svg.matchAll(/ d="([^"]+)"/g)].map(m => m[1])
  const polys = await p.evaluate(ds => ds.map(d => (d.match(/[Mm][^Mm]*/g) || []).reduce((acc, sub) => {
    // each subpath on its own (relative moves need the path so far: keep what came before it, sample only the tail)
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); const before = acc.d; acc.d += sub
    el.setAttribute('d', before); const l0 = before ? el.getTotalLength() : 0; el.setAttribute('d', acc.d); const l1 = el.getTotalLength()
    const n = Math.max(3, Math.ceil((l1 - l0) / 2)); const pts = []
    for (let i = 0; i <= n; i++) { const q = el.getPointAtLength(l0 + (l1 - l0) * i / n + (i === 0 ? 0.01 : 0)); pts.push([q.x, q.y]) }
    acc.out.push({ pts, closed: /[Zz]\s*$/.test(sub) }); return acc }, { d: '', out: [] }).out), ds)
  await b.close(); let i = 0
  svg = svg.replace(/ d="([^"]+)"/g, () => ' d="' + polys[i++].map(s => 'M' + s.pts.map(q => at(q[0], q[1]).map(v => v.toFixed(1)).join(' ')).join('L') + (s.closed ? 'Z' : '')).join('') + '"')
  fs.writeFileSync(REPO + 'src/assets/te-figure-color.svg', svg); console.log('te svg', ds.length, 'paths', (svg.length / 1024 | 0) + 'KB')
})()
