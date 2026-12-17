// The brand goat from the icon designer's vector mascot (owner 12-17: "his goat is gonna be a bit cleaner drawn but I
// need to keep my shading and don't want more lag"): his drawing, every fill mapped to the tone the site's goat had
// (read off public/brand/goat/goat-brown.webp: the head's two browns and its warm-grey highlights, the beard's two tans,
// the ball's browns and its light patch, the jersey's three greys), framed and cut like the site's goat so every slot
// that drew it keeps its layout. mascot.svg is only read (scripts/brand/designer.mjs). Writes, at new names:
//   public/brand/goat/goat-gd.webp (765x665) + -384, -192          the figure (Home's lockup, the tutorial, 404, crash)
//   public/brand/goat/goat-gd-talk.webp + -384, -192                the same, mouth open (the tutorial's talking frame)
//   public/brand/goat/goat-head-gd.webp (471x387) + -236, and -talk  his head and horns alone (the tutorial's portrait)
// The talking frame is made in the vector, not the pixels: the head's own shapes below the mouth line (jaw, chin and
// beard) turned open about the corner of the mouth, the head above it left exactly as drawn, the gap they leave the
// outline's dark with one flat tongue in it (as goat-talk.mjs did for the raster goat).
// Every picture is drawn straight from the vector at its own size (no resampling) and saved lossless.
// Run from the repo root: node scripts/brand/goat-designer.mjs   (`--try <dir>` writes into <dir> instead)
import fs from 'fs'
import { createRequire } from 'module'
import { ROOT, readSvg } from './designer.mjs'
const sharp = createRequire(ROOT + 'package.json')('sharp')
const TRY = process.argv[2] === '--try' ? process.argv[3] : null
const OUT = TRY || ROOT + 'public/brand/goat'

const src = readSvg('mascot.svg')
const paths = [...src.matchAll(/<path [^>]*\/>/g)].map(m => m[0])
if (paths.length !== 290) throw new Error(`mascot.svg: expected 290 paths, found ${paths.length}`)
// ── the tones ─────────────────────────────────────────────────────────────────────────────────────────────────────
// (his fill -> the site goat's). A few of his fills do two jobs, told apart by the path: his light tan is the brow, ear
// and snout highlights (the site's warm grey) and the beard's lit strands; his darker tan is the beard's shaded
// strands and the ball's light patch.
const TONE = { '#392316': '#29190F', '#734A2E': '#533521', '#C69C6D': '#82756C', '#A67C52': '#71573C', '#64361F': '#6C3319',
  '#42210B': '#481E05', '#412417': '#462215', '#0D0E0F': '#0D0C0F', '#1D1D20': '#1D1D1F', '#343438': '#343436', '#F2F2F2': '#F3F3F3' }
const BY_PATH = { 232: '#8F714F', 234: '#8F714F', 205: '#AE7B4A' }   // beard lit strands; the ball's patch
const fills = paths.map((p, i) => p.replace(/fill="(#[0-9A-Fa-f]{6})"/, (m, c) => `fill="${BY_PATH[i] ?? TONE[c.toUpperCase()] ?? c}"`))
// the elbow behind the ball (owner 12-17: "remove the glow from this back one, it'll look like the elbow it's intended to
// be"): his lit grey on the back shape (path 208, which also lights the knuckle below it) laid over in the jersey's dark,
// over that shape only
fills[208] += `<clipPath id="elb"><rect x="92" y="400" width="70" height="43"/></clipPath>` + paths[208].replace(/fill="#[0-9A-Fa-f]{6}"/, `fill="${TONE['#0D0E0F']}" clip-path="url(#elb)"`)
// his head and horns: the outline layer under the jersey (85-133) and the fills over it (229-277)
const isHead = i => (i >= 85 && i <= 133) || (i >= 229 && i <= 277)

// ── the mouth (his units) ──────────────────────────────────────────────────────────────────────────────────────────
const PIVOT = [543.7, 266]          // the corner of the mouth
const OPEN = 9                     // degrees the jaw turns
// the mouth line, back to front, along the middle of the dark band between the lips, to where it meets the front
// of the face
const LIP = [[544, 266.5], [556, 264], [566, 264.5], [578, 269.5], [592, 274.5], [606, 275.5], [616, 271], [628, 269]]
// what turns: from the mouth line out past the face, down the front of the chin and the beard, back along the
// beard's foot, and up the dark of the neck behind it to the corner
const JAW = [...LIP, [642, 269], [652, 300], [648, 400], [556, 400], [531, 345], [530, 300], [537, 281]]
const rot = ([x, y], a = OPEN * Math.PI / 180) => { const dx = x - PIVOT[0], dy = y - PIVOT[1]; return [PIVOT[0] + dx * Math.cos(a) - dy * Math.sin(a), PIVOT[1] + dx * Math.sin(a) + dy * Math.cos(a)] }
const pts = a => a.map(p => p.map(v => +v.toFixed(2)).join(' ')).join(' L')
const TALK_DEFS = `<clipPath id="jaw"><path d="M${pts(JAW)}Z"/></clipPath>
<clipPath id="nojaw"><path clip-rule="evenodd" d="M-10 -10H900V1000H-10Z M${pts(JAW)}Z"/></clipPath>`
// the gap: from the upper lip's line to where the jaw's line has turned to (the front end left open to the air: the
// turned chin closes it)
const lipOpen = LIP.map(p => rot(p))
const GAP = `M${pts(LIP)} L${pts(lipOpen.slice().reverse())}Z`
const TONGUE = (() => { const a = rot([598, 272]), b = rot([624, 270]); const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3.5]
  return `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="12" ry="4.2" transform="rotate(${(OPEN * .55).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)})" fill="#96483C" stroke="#29190F" stroke-width="1.6"/>` })()

// the figure's paths, closed or talking, in his order
function body(talk) {
  if (!talk) return fills.join('')
  const base = fills.map((p, i) => isHead(i) ? p.replace('<path ', '<path clip-path="url(#nojaw)" ') : p).join('')
  const mouth = `<path d="${GAP}" fill="#1A0F09"/><g clip-path="url(#gapc)">${TONGUE}</g>`
  const jaw = `<g transform="rotate(${OPEN} ${PIVOT[0]} ${PIVOT[1]})"><g clip-path="url(#jaw)">${fills.filter((p, i) => isHead(i)).join('')}</g></g>`
  return base + mouth + jaw
}
const defs = talk => talk ? `<defs>${TALK_DEFS}<clipPath id="gapc"><path d="${GAP}"/></clipPath></defs>` : ''
const head = talk => {
  if (!talk) return fills.filter((p, i) => isHead(i)).join('')
  const hs = fills.map((p, i) => [p, i]).filter(([, i]) => isHead(i))
  return hs.map(([p]) => p.replace('<path ', '<path clip-path="url(#nojaw)" ')).join('') + `<path d="${GAP}" fill="#1A0F09"/><g clip-path="url(#gapc)">${TONGUE}</g>` +
    `<g transform="rotate(${OPEN} ${PIVOT[0]} ${PIVOT[1]})"><g clip-path="url(#jaw)">${hs.map(([p]) => p).join('')}</g></g>`
}

// ── the frames ─────────────────────────────────────────────────────────────────────────────────────────────────────
// The figure on the site goat's 765x665 frame: his drawing at .9 (the head the size the site's was, the ball at the
// left edge and the arm at the right), cut along the bottom in the same shallow arc under the chest; the ball, which
// hangs below it, is kept whole.
const FIG = { s: 0.88, x: 18, y: 8 }   // (.88, owner 12-17: at .9 the ball's foot ran past the frame's bottom and was cut)
const ARC = 'M0 0H765V556Q440 624 0 556Z'
const BALL = `<ellipse cx="${18 + 108.6 * .88}" cy="${8 + 559.8 * .88}" rx="${170 * .88}" ry="${104 * .88}" transform="rotate(-57.2 ${18 + 108.6 * .88} ${8 + 559.8 * .88})"/>`   // (the ball's own oval, fitted to its outline in his units and put on this frame: the old one leant the wrong way and cut the ball's foot, owner 12-17)
const figSvg = talk => `<svg xmlns="http://www.w3.org/2000/svg" width="765" height="665" viewBox="0 0 765 665">${defs(talk)}<defs><clipPath id="cut"><path d="${ARC}"/>${BALL}</clipPath></defs><g clip-path="url(#cut)"><g transform="translate(${FIG.x} ${FIG.y}) scale(${FIG.s})">${body(talk)}</g></g></svg>`
// His head and horns on the head cut's 471x387 frame: as large as fits, standing on the frame's foot (his units: the
// head spans x 143..636, y 0..397)
const HK = Math.min(471 / 493, 387 / 397), HX = (471 - 493 * HK) / 2 - 143 * HK, HY = 387 - 397 * HK
const headSvg = talk => `<svg xmlns="http://www.w3.org/2000/svg" width="471" height="387" viewBox="0 0 471 387">${defs(talk)}<g transform="translate(${HX.toFixed(2)} ${HY.toFixed(2)}) scale(${HK.toFixed(4)})">${head(talk)}</g></svg>`

const save = async (svg, w, full, name) => {
  await sharp(Buffer.from(svg), { density: 72 * w / full }).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${name}.webp`)
  return fs.statSync(`${OUT}/${name}.webp`).size
}
for (const talk of [false, true]) {
  const t = talk ? '-talk' : ''
  const f = figSvg(talk), h = headSvg(talk)
  if (TRY) { fs.writeFileSync(`${OUT}/goat-gd${t}.svg`, f); fs.writeFileSync(`${OUT}/goat-head-gd${t}.svg`, h) }
  console.log(`goat-gd${t}`, await save(f, 765, 765, `goat-gd${t}`), await save(f, 384, 765, `goat-gd${t}-384`), await save(f, 192, 765, `goat-gd${t}-192`))
  console.log(`goat-head-gd${t}`, await save(h, 471, 471, `goat-head-gd${t}`), await save(h, 236, 471, `goat-head-gd${t}-236`))
}
