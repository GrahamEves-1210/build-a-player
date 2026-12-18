// Phone copies of the lit figures' full-size layers (lib/figRes.js): base, shade, lift, shine and hard at half size,
// next to each original as <name>-m.webp. A phone draws the figure about 600 device pixels wide, so the 1100-1250px
// originals only cost memory there: five of them decoded are ~42MB, enough for iPhone Safari to reload the tab when
// the first trait lands (owner 12-18). The dims are already about phone size. The originals are not touched.
//   node scripts/fig3d/phone-cuts.mjs
import sharp from 'sharp'
import { readdirSync, existsSync } from 'node:fs'
const dirs = ['public/qb3d', ...readdirSync('public/fig3d', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => `public/fig3d/${d.name}`)]
for (const dir of dirs) for (const name of ['base', 'shade', 'lift', 'shine', 'hard']) {
  const src = `${dir}/${name}.webp`
  if (!existsSync(src)) continue
  const { width, height } = await sharp(src).metadata()
  if (width <= 700) continue
  const out = `${dir}/${name}-m.webp`
  await sharp(src).resize(Math.round(width / 2), Math.round(height / 2), { kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }).toFile(out)
  console.log(out, Math.round(width / 2), Math.round(height / 2))
}
