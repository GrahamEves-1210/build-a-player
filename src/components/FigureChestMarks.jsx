import { figureMarks } from '../lib/jerseyArt'

// A football figure's chest in the cards' lettering (owner 12-01: "closer to the new jersey assets"): the city over the
// number exactly as the jersey cards lay them (lib/jerseyArt.js figureMarks), in the chip's card kit colours. Placed from
// the figure's old chest number (x, its baseline y and its font size, a Bebas cap height being 0.7 of the size), so the
// number keeps its place and size and the city sits over it the way it does on the card. A college chip (cfb/...) wears
// its school's colours.
// cover: the figure's own shapes (svg markup in the same drawing units) that stand in front of the chest, an arm across
// it: cut out of the lettering so the arm stays in front (owner 12-01: "the team name is in front of the right arm")
export const shapesOf = (svg, ids) => {
  let out = ''
  for (const id of ids) {
    const i = svg.indexOf(`id="${id}"`)
    if (i < 0) continue
    const st = svg.lastIndexOf('<', i), tag = /^<(\w+)/.exec(svg.slice(st))?.[1]
    const en = tag === 'g' ? svg.indexOf('</g>', i) + 4 : svg.indexOf('>', i) + 1
    out += svg.slice(st, en)
  }
  return out.replace(/\s(id|class|style|stroke|stroke-width)="[^"]*"/g, '').replace(/\sfill="[^"]*"/g, '')
}
export default function FigureChestMarks({ chip, place = '', x, y, size, transform, id = 'fcm', city = true, style, cover = '', bold = 0 }) {   // bold: the jersey cards' number weight (2.2), asked for by the 3D figures
  if (!chip) return null
  const cap = size * 0.7, yc = y - size * 0.35, s = cap / 54
  const college = String(chip.team ?? '').startsWith('cfb/')
  const m = figureMarks({
    league: college ? 'cfb' : 'nfl', team: String(chip.team ?? '').replace(/^cfb\//, ''), colors: [chip.teamColor, chip.teamColor2],
    number: chip.number ?? '', place, cx: x, neckY: yc - 62 * s, chestW: 102 * s, id, city, bold,
  })
  if (!m.svg) return null
  const g = <g transform={transform} style={{ userSelect: 'none', pointerEvents: 'none', ...style }} dangerouslySetInnerHTML={{ __html: m.svg }} />
  if (!cover) return g
  return <>
    <defs><mask id={`${id}-cover`} maskUnits="userSpaceOnUse" x="-2000" y="-2000" width="5000" height="5000">
      <rect x="-2000" y="-2000" width="5000" height="5000" fill="#fff" /><g fill="#000" dangerouslySetInnerHTML={{ __html: cover }} />
    </mask></defs>
    <g mask={`url(#${id}-cover)`}>{g}</g>
  </>
}
