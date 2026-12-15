import { figureKit } from './jerseyArt'
// The jersey cards' sleeve stripes on a drawn figure (lib/kitData.js lists a kit's bands from the cuff up). Shared by
// the lit figures: the quarterback's shoulder caps, the lineman's short sleeves.
export const kitOf = chip => { if (!chip) return null; const col = String(chip.team ?? '').startsWith('cfb/'); return figureKit(col ? 'cfb' : 'nfl', String(chip.team ?? '').replace(/^cfb\//, ''), [chip.teamColor, chip.teamColor2]) }
// Each band is [from, to, colour] in figure units up the sleeve from its cuff (k: the figure's size against the QB's)
export const sleeveBands = (kit, k = 1) => {
  const [kind, ...cols] = kit?.sleeve ?? ['none']
  if (kind !== 'stripes' || !cols.length) return []
  const w = (cols.length >= 3 ? 4.5 : 5.5) * k, gap = (cols.length >= 3 ? 0 : 3.6) * k
  let o = 7 * k
  return cols.map(c => { const b = [o, o + w, c]; o += w + gap; return b })
}
// bands as strokes of the cuff's line, widest first, each followed by the jersey colour up to its near edge. A stroke
// paints both sides of its line: clip the result to the sleeve.
export const cuffStrokes = (bands, body, d) => [...bands].reverse().flatMap(([a, b, c], i) => [
  <path key={`o${i}`} d={d} fill="none" stroke={c} strokeWidth={b * 2} strokeLinejoin="round" />,
  <path key={`i${i}`} d={d} fill="none" stroke={body} strokeWidth={a * 2} strokeLinejoin="round" />,
])
