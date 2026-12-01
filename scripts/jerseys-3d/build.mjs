// Turns the Blender passes (scripts/jerseys-3d/jersey.py) into the two layers the app lays over its flat jersey
// (lib/jersey3d.js): the shade (black, its alpha how much the light darkens the team's colour there: the folds, the
// sides turning away, the inside of the neck) and the light (white, its alpha the satin sheen). Compositing them in
// sRGB over any colour gives that colour lit as the white cloth was, so one render serves every team. The ao pass
// (<cut>-ao.png) deepens the shade in the hollows: the armpits, under the collar, inside the neck.
//
//   node scripts/jerseys-3d/build.mjs <render dir> [--preview <outdir>]
//
// Writes src/assets/jersey3d/<cut>-shade.webp and <cut>-light.webp (lossy colour, alpha carries the layer), 320 px,
// and with --preview a sheet of sample kits so the look can be checked without the app.
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const [dir, flag, prevDir] = process.argv.slice(2)
const CUTS = ['tee', 'tankv', 'tankr', 'soc']
const SIZE = 320
const OUT = join(ROOT, 'src/assets/jersey3d')
mkdirSync(OUT, { recursive: true })

const read16 = async f => {
  const { data, info } = await sharp(f).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true })
  const a = new Float32Array(info.width * info.height * 4)
  const u = new Uint16Array(data.buffer, data.byteOffset, data.length / 2)
  for (let i = 0; i < a.length; i++) a[i] = u[i] / 65535
  return { a, w: info.width, h: info.height }
}
// the light's strength (owner 12-01: "bring back the extra 3d thing and lighting and depth"): how far the shade can
// darken (SHADE_GAMMA, held under SHADE_MAX so a far side never goes flat black; a touch under the product shot's 0.8,
// since he asked for them brighter too), how much the hollows add (AO), how strong the sheen is, how much the key's hot
// spot lifts the cloth over the lit chest (OVER, above the REF percentile's light)
const env = (k, v) => +(process.env[k] ?? v)
const SHADE_GAMMA0 = env('SG', 0.55), SHADE_MAX0 = env('SMAX', 0.74), AO = env('AO', 1.0), GLOSS0 = env('GL', 0.95), OVER0 = env('OV', 0.3), GLOSS_FLOOR = 0.02, REF = env('REF', 0.8)
// (the NBA tanks are near-flat cloth now, owner 12-01: "the jersey doesnt need to be inflated to look 3D": a soft
// shade at the sides, a faint sheen, the team's colour kept true over the chest)
const FLAT = { tankv: { SMAX: 0.55, GL: 0.4, OV: 0.04 }, tankr: { SMAX: 0.55, GL: 0.4, OV: 0.04 } }

async function layers(cut) {
  const F = FLAT[cut] ?? {}, pick = (k, v) => (process.env[k] != null ? v : F[k] ?? v)
  const SHADE_GAMMA = SHADE_GAMMA0, SHADE_MAX = pick('SMAX', SHADE_MAX0), GLOSS = pick('GL', GLOSS0), OVER = pick('OV', OVER0)
  const D = await read16(join(dir, `${cut}-diffuse.png`)), G = await read16(join(dir, `${cut}-gloss.png`)), O = await read16(join(dir, `${cut}-ao.png`))
  const n = D.w * D.h
  // (film is transparent: colour is premultiplied by Blender? Raw PNG stores straight alpha)
  const lumD = new Float32Array(n), lumG = new Float32Array(n), lumO = new Float32Array(n), A = new Float32Array(n)
  const vals = []
  for (let i = 0; i < n; i++) {
    const a = D.a[i * 4 + 3]
    A[i] = a
    lumD[i] = (0.2126 * D.a[i * 4] + 0.7152 * D.a[i * 4 + 1] + 0.0722 * D.a[i * 4 + 2]) / 0.8
    lumG[i] = 0.2126 * G.a[i * 4] + 0.7152 * G.a[i * 4 + 1] + 0.0722 * G.a[i * 4 + 2]
    lumO[i] = O.a[i * 4 + 1]
    if (a > 0.99) vals.push(lumD[i])
  }
  // (the ao pass's open cloth reads 1)
  const ov = []; for (let i = 0; i < n; i++) if (A[i] > 0.99) ov.push(lumO[i])
  ov.sort((x, y) => x - y)
  const oref = ov[Math.floor(ov.length * 0.6)]
  vals.sort((x, y) => x - y)
  const ref = vals[Math.floor(vals.length * REF)]
  const shade = Buffer.alloc(n * 4), light = Buffer.alloc(n * 4)
  for (let i = 0; i < n; i++) {
    const s = lumD[i] / ref, o = Math.min(1, lumO[i] / oref) ** AO
    const a1 = Math.min(SHADE_MAX, 1 - Math.min(1, s * o) ** SHADE_GAMMA) * A[i]
    const L = Math.max(0, (lumG[i] - GLOSS_FLOOR) * GLOSS + Math.max(0, s - 1) * OVER)
    const a2 = Math.min(1, L) ** (1 / 2.2) * A[i]
    shade[i * 4 + 3] = Math.round(a1 * 255)
    light.fill(255, i * 4, i * 4 + 3); light[i * 4 + 3] = Math.round(a2 * 255)
  }
  const mk = buf => sharp(buf, { raw: { width: D.w, height: D.h, channels: 4 } })
  const sizes = {}
  for (const [name, buf] of [['shade', shade], ['light', light]]) {
    const f = join(OUT, `${cut}-${name}.webp`)
    await mk(buf).resize(SIZE, SIZE, { kernel: 'lanczos3' }).webp({ quality: 82, alphaQuality: 85, effort: 6 }).toFile(f)
    sizes[name] = (await sharp(f).toBuffer()).length
  }
  return { shade, light, A, w: D.w, h: D.h, sizes }
}

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255)
async function preview(cut, L, kits) {
  const tiles = []
  for (const [body, trim] of kits) {
    const b = hex(body), t = hex(trim)
    const px = Buffer.alloc(L.w * L.h * 4)
    for (let i = 0; i < L.w * L.h; i++) {
      const y = Math.floor(i / L.w)
      const c = (y < L.h * 0.12 ? t : b)
      const a1 = L.shade[i * 4 + 3] / 255, a2 = L.light[i * 4 + 3] / 255, A = L.A[i]
      for (let k = 0; k < 3; k++) {
        let v = c[k] * (1 - a1 / Math.max(A, 1e-3))
        v = v + (a2 / Math.max(A, 1e-3)) * (1 - v)
        const bg = 0.07
        px[i * 4 + k] = Math.round(255 * (v * A + bg * (1 - A)))
      }
      px[i * 4 + 3] = 255
    }
    tiles.push(await sharp(px, { raw: { width: L.w, height: L.h, channels: 4 } }).png().toBuffer())
  }
  const W = L.w * tiles.length
  await sharp({ create: { width: W, height: L.h, channels: 4, background: '#121212' } })
    .composite(tiles.map((t, i) => ({ input: t, left: i * L.w, top: 0 }))).png().toFile(join(prevDir, `${cut}-preview.png`))
}

const KITS = [['#E31837', '#FFFFFF'], ['#0B162A', '#C83803'], ['#F4F5F6', '#003594'], ['#16181B', '#A5ACAF'], ['#FFB612', '#101820']]
let total = 0
for (const cut of CUTS) {
  let L
  try { L = await layers(cut) } catch (e) { console.log(cut, 'skipped:', e.message); continue }
  total += L.sizes.shade + L.sizes.light
  console.log(cut, L.sizes)
  if (flag === '--preview') { mkdirSync(prevDir, { recursive: true }); await preview(cut, L, KITS) }
}
console.log('total bytes', total)

// lib/jersey3dData.js: the layers as data addresses, so an SVG picture can carry them (an <img>'s SVG loads nothing)
const { readFileSync } = await import('node:fs')
let js = '// Generated by scripts/jerseys-3d/build.mjs from src/assets/jersey3d (renders of scripts/jerseys-3d/jersey.py): the 3D\n' +
  "// jersey's shade and light, one pair per cut, as data addresses. Loaded by lib/appArt.js in the app only.\nexport default {\n"
for (const cut of CUTS) {
  const uri = name => 'data:image/webp;base64,' + readFileSync(join(OUT, `${cut}-${name}.webp`)).toString('base64')
  js += `  ${cut}: {\n    shade: '${uri('shade')}',\n    light: '${uri('light')}',\n  },\n`
}
writeFileSync(join(ROOT, 'src/lib/jersey3dData.js'), js + '}\n')
