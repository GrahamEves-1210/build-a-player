import { figureMarks } from '../lib/jerseyArt'

// A football figure's chest in the cards' lettering (owner 12-01: "closer to the new jersey assets"): the city over the
// number exactly as the jersey cards lay them (lib/jerseyArt.js figureMarks), in the chip's card kit colours. Placed from
// the figure's old chest number (x, its baseline y and its font size, a Bebas cap height being 0.7 of the size), so the
// number keeps its place and size and the city sits over it the way it does on the card. A college chip (cfb/...) wears
// its school's colours.
export default function FigureChestMarks({ chip, place = '', x, y, size, transform, id = 'fcm', city = true, style }) {
  if (!chip) return null
  const cap = size * 0.7, yc = y - size * 0.35, s = cap / 54
  const college = String(chip.team ?? '').startsWith('cfb/')
  const m = figureMarks({
    league: college ? 'cfb' : 'nfl', team: String(chip.team ?? '').replace(/^cfb\//, ''), colors: [chip.teamColor, chip.teamColor2],
    number: chip.number ?? '', place, cx: x, neckY: yc - 62 * s, chestW: 102 * s, id, city,
  })
  return m.svg ? <g transform={transform} style={{ userSelect: 'none', pointerEvents: 'none', ...style }} dangerouslySetInnerHTML={{ __html: m.svg }} /> : null
}
