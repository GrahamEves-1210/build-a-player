// HIGH SCHOOL: the made-up schools (owner 12-18). His own is named on the new-career form (typed, or a random one
// like his name); the rest of his league is made here from a seed. Real high school rosters are minors: every
// school, coach and teammate is made up.
// A school: { name: 'Cedar Ridge', mascot: 'Manatees', logo: an index into LOGO_ART (components/hs/HSLogo.jsx), colors: [main, second], abbr: 'CR' }
import { seeded } from './rng.js'
import { cleanWords } from './customRosters.js'

// the town or place a school is named for, the way most public and parish schools are. None is a famous football or
// basketball power by name, none is a pro or college club's name, and each passes cleanSchoolName.
const TOWNS = [
  'Cedar Ridge', 'Lakeview', 'North Harbor', 'Pine Bluff', 'West Fairmont', 'Stone Creek', 'Maple Grove', 'Red Oak',
  'Clearwater', 'Granite Falls', 'Southport', 'Elm Park', 'Bay Shore', 'Iron Valley', 'Willow Bend', 'Riverside',
  'Fox Run', 'Brookfield', 'Glen Ellis', 'Harbor View', 'Kingsbridge', 'Marshfield', 'New Haven Central', 'Oak Lawn',
  'Pleasant Valley', 'Quarry Hill', 'Rock Springs', 'Sandy Point', 'Timber Lake', 'Union Grove', 'Valley Forge',
  'Westbrook', 'Ashland', 'Bellwood', 'Cypress Bay', 'Deer Park', 'East Haddon', 'Fairview', 'Grandview',
  'Hartwell', 'Pine Creek', 'Juniper Hills', 'Kettle Falls', 'Lone Pine', 'Millbrook', 'North Point', 'Orchard Park',
  'Prairie View', 'Rolling Hills', 'Silver Lake', 'Three Rivers', 'Twin Oaks', 'Walnut Grove', 'Cold Spring',
  'Bridgeport', 'Canyon Lake', 'Dover Heights', 'Eastlake', 'Forest Hills', 'Greenfield', 'Holly Springs',
  'Lakeside', 'Mill Creek', 'Northfield', 'Palm Harbor', 'Ridgeway', 'Sycamore Glen', 'Tall Pines', 'Upper Darby',
  'Vista Del Mar', 'West Haven', 'Bluff City', 'Copper Basin', 'Dry Creek', 'Elk Grove', 'Laurel Ridge', 'Gulf Breeze',
  'Hidden Valley', 'Ironwood', 'Lake Marion', 'Mesa Verde', 'Oak Grove', 'Piedmont', 'Rocky Point', 'Seminary Hill',
  'Spring Valley', 'Sugar Creek', 'Thornton', 'Wayland', 'Woodbury', 'Bayside', 'Crestwood', 'Hamilton Park',
  'Lincoln East', 'Madison West', 'Jefferson North', 'Washington South', 'Franklin Central', 'Monroe County',
  'Clay County', 'Lee County', 'Jackson Valley', 'Polk Central', 'St. Benedict', 'St. Anselm', 'St. Ambrose',
  'St. Brendan', 'St. Cecilia', 'St. Dominic', 'St. Francis Xavier', 'St. Pius', 'Holy Trinity', 'Holy Family',
  'Our Lady of Peace', 'Bishop Kearney', 'Bishop Moore', 'Archbishop Ryan', 'Bishop Carroll', 'Father Judge',
  'Calvary Christian', 'Grace Academy', 'Heritage Academy', 'Shoreline Academy',
]
// the logos (owner 12-18, his own art in public/hs-logos, recoloured per school by components/hs/HSLogo.jsx) and the
// team names each one can carry: plural, the kind a town picks. Never a pro or college club's nickname
// (data/jersey-index.json: the clean build's filter would name a town for it) and never a soccer club's.
export const LOGO_ART = [
  { art: 'manatee', names: ['Manatees'] },
  { art: 'wildcat', names: ['Lynx'] },
  { art: 'bolt', names: ['Thunderbolts', 'Blue Streaks'] },
  { art: 'arrowhead', names: ['Arrows'] },
  { art: 'wave', names: ['Breakers'] },
  { art: 'owl', names: ['Night Owls'] },
  { art: 'tornado', names: ['Tornadoes', 'Twisters'] },
  { art: 'pirate', names: ['Corsairs'] },
  { art: 'stallion', names: ['Stallions', 'Thoroughbreds', 'Wranglers'] },
  { art: 'tiger', names: ['White Tigers'] },
]
const MASCOTS = LOGO_ART.flatMap(x => x.names)
// a school's two colours [main, second], as their athletic departments set them. The second is always the light (or
// the strong) one, so the letters and the keyline read on the game's dark screens.
const COLORS = [
  ['#13294b', '#f2b632'],   // navy, gold
  ['#6e1423', '#ffffff'],   // maroon, white
  ['#127a3b', '#ffffff'],   // kelly green, white
  ['#141414', '#f47a1f'],   // black, orange
  ['#1f4fbf', '#ffffff'],   // royal, white
  ['#4b2683', '#f1c232'],   // purple, gold
  ['#c4161c', '#ffffff'],   // red, white
  ['#154734', '#e5b528'],   // forest green, gold
  ['#141414', '#d4a62a'],   // black, old gold
  ['#0c2340', '#7bafd4'],   // navy, Columbia blue
  ['#9d2235', '#f2b632'],   // cardinal, gold
  ['#e8661c', '#141414'],   // orange, black
  ['#6fa8dc', '#0c2340'],   // Columbia blue, navy
  ['#f2b632', '#141414'],   // gold, black
  ['#9e1b32', '#c7c9cc'],   // crimson, silver
  ['#00777a', '#ffffff'],   // teal, white
  ['#1f4fbf', '#f2c232'],   // royal, gold
  ['#5c0f24', '#e8b21a'],   // burgundy, gold
]
export const SCHOOL_COLORS = COLORS
export const SCHOOL_LOGOS = LOGO_ART.length
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length]

// the letters on the logo: a name's initials ('Cedar Ridge' CR, 'St. Benedict' SB, 'Our Lady of Peace' OLP), or a
// one-word name's first letter, the way a town school wears its C
export function abbrOf(name) {
  const words = String(name ?? '').replace(/[^A-Za-z .'-]/g, '').split(/[\s-]+/).filter(Boolean)
  const big = words.filter(w => !/^(of|the|and|de|del|la|le)$/i.test(w))
  const use = big.length ? big : words
  return use.map(w => w.replace(/[^A-Za-z]/g, '')[0] ?? '').join('').toUpperCase().slice(0, 3) || 'HS'
}

// a random school's name (the town part), never the one he has
export function schoolName(seed, not = null) {
  const r = seeded(`hsname-${seed}`)
  let n
  do { n = pick(r, TOWNS) } while (n === not && TOWNS.length > 1)
  return n
}
// his typed name, cleaned: letters, spaces and . ' - ; 2 to 24 characters; a trailing "High School", "High" or "HS"
// dropped (the team is "Cedar Ridge Manatees"); null when it can't be used (too short, or a word the filter refuses)
export function cleanSchoolName(raw) {
  let nm = String(raw ?? '').replace(/\s+/g, ' ').trim()
  nm = nm.replace(/\s+(high(\s+school)?|h\.?\s?s\.?)$/i, '').trim()
  if (nm.length < 2 || nm.length > 24 || !/^[A-Za-z][A-Za-z .'-]*$/.test(nm) || !/[A-Za-z]{2}/.test(nm) || !cleanWords(nm)) return null
  // (typed all in small or all in capital letters: each word capitalised, St. kept)
  if (nm === nm.toLowerCase() || nm === nm.toUpperCase()) nm = nm.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
  return nm
}
// his own team name (owner 12-18: "import their own logo and name too"): the same rules as the school's, 2 to 16
// letters, no "High School" trim; null when it won't do
export function cleanMascot(raw) {
  let nm = String(raw ?? '').replace(/\s+/g, ' ').trim()
  if (nm.length < 2 || nm.length > 16 || !/^[A-Za-z][A-Za-z .'-]*$/.test(nm) || !/[A-Za-z]{2}/.test(nm) || !cleanWords(nm)) return null
  if (nm === nm.toLowerCase() || nm === nm.toUpperCase()) nm = nm.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
  return nm
}
export const typeMascot = raw => typeSchoolName(raw).slice(0, 16)
// his own logo off his phone or computer: cut to the middle square, 160 by 160, a small WebP (PNG where WebP can't be
// written) kept on the save as a data URL. Resolves null when the file isn't a picture.
export function readLogoFile(file) {
  return new Promise(res => {
    if (!file || !/^image\//.test(file.type)) return res(null)
    const url = URL.createObjectURL(file), img = new Image()
    img.onload = () => {
      const S = 160, side = Math.min(img.naturalWidth, img.naturalHeight)
      const cv = document.createElement('canvas'); cv.width = S; cv.height = S
      cv.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S)
      URL.revokeObjectURL(url)
      let out = cv.toDataURL('image/webp', 0.86)
      if (!out.startsWith('data:image/webp')) out = cv.toDataURL('image/png')
      res(out)
    }
    img.onerror = () => { URL.revokeObjectURL(url); res(null) }
    img.src = url
  })
}
// his logo's own two colours as the school's [main, second] (owner 12-19: "if you upload a photo have the school colors be
// based on the image"): the picture's background (what fills its edge) and see-through pixels left out, the rest binned;
// main is the most-used colour, chromatic ones counting more than greys; second the most-used one clearly unlike it,
// else white or black, whichever stands out against main. The light one goes second, as SCHOOL_COLORS keep them.
// Resolves null when the picture is one flat colour or won't load.
export function logoColors(src) {
  return new Promise(res => {
    const img = new Image()
    img.onload = () => {
      const N = 48, cv = document.createElement('canvas'); cv.width = N; cv.height = N
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N)
      const d = g.getImageData(0, 0, N, N).data
      const at = (x, y) => (y * N + x) * 4
      const key = i => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4)
      // the background: the edge's most common colour, when it fills most of the edge
      const edge = new Map(); let en = 0
      for (let k = 0; k < N; k++) for (const [x, y] of [[k, 0], [k, N - 1], [0, k], [N - 1, k]]) { const i = at(x, y); if (d[i + 3] < 128) continue; en++; const q = key(i); edge.set(q, (edge.get(q) || 0) + 1) }
      const [bgKey, bgN] = [...edge.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0]
      const bg = bgN > en * 0.5 ? bgKey : null
      const near = (a, b) => Math.abs((a >> 8) - (b >> 8)) <= 1 && Math.abs(((a >> 4) & 15) - ((b >> 4) & 15)) <= 1 && Math.abs((a & 15) - (b & 15)) <= 1
      const bins = new Map()
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue
        const q = key(i); if (bg != null && near(q, bg)) continue
        const b = bins.get(q) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; bins.set(q, b)
      }
      const cols = [...bins.values()].filter(b => b.n >= 4).map(b => {
        const r = b.r / b.n, gg = b.g / b.n, bb = b.b / b.n, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb)
        return { rgb: [r, gg, bb], n: b.n, sat: mx ? (mx - mn) / mx : 0, lum: (0.2126 * r + 0.7152 * gg + 0.0722 * bb) / 255 }
      })
      if (!cols.length) return res(null)
      const dist = (a, b) => Math.hypot(a.rgb[0] - b.rgb[0], a.rgb[1] - b.rgb[1], a.rgb[2] - b.rgb[2])
      // like colours pooled (shading on one colour is still that colour)
      const pools = []
      for (const c of cols.sort((a, b) => b.n - a.n)) { const p = pools.find(p => dist(p, c) < 60); if (p) p.n += c.n; else pools.push({ ...c }) }
      const weight = c => c.n * (1 + 2 * Math.min(1, c.sat * 1.6))
      const main = [...pools].sort((a, b) => weight(b) - weight(a))[0]
      const other = pools.filter(c => c !== main && dist(c, main) > 110 && c.n >= main.n * 0.08).sort((a, b) => weight(b) - weight(a))[0]
      const hex = c => '#' + c.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
      let a = hex(main), b = other ? hex(other) : (main.lum > 0.55 ? '#141414' : '#ffffff')
      // the light (or strong) one second, unless main is the colour and the other just white or black
      if (other && main.lum > other.lum + 0.25 && !(other.sat < 0.15 && main.sat > 0.3)) [a, b] = [b, a]
      res([a, b])
    }
    img.onerror = () => res(null)
    img.src = src
  })
}
// what the name field lets through as he types: the characters a name can have, one space at a time, 24 at most
export const typeSchoolName = raw => String(raw ?? '').replace(/[^A-Za-z .'-]/g, '').replace(/\s{2,}/g, ' ').replace(/^\s+/, '').slice(0, 24)

// a school from a seed (and his name for it, when he typed one). The mascot, logo and colours come from the seed
// alone, so typing a name never changes them; a new seed (the dice) deals all of it again.
export function newSchool(seed, name = null) {
  const r = seeded(`hs-${seed}`)
  const town = pick(r, TOWNS), logo = Math.floor(r() * SCHOOL_LOGOS) % SCHOOL_LOGOS, mascot = pick(r, LOGO_ART[logo].names), colors = pick(r, COLORS)
  const nm = name ?? town
  return { name: nm, mascot, logo, colors: [...colors], abbr: abbrOf(nm) }
}
// 'Cedar Ridge Manatees'
export const schoolTitle = s => (s ? `${s.name} ${s.mascot}` : '')
// his league: n other schools, none with his name or his mascot, no two alike (name, mascot, or logo and colours)
export function hsLeague(seed, mine, n = 12) {
  const out = [], names = new Set([mine?.name]), masc = new Set([mine?.mascot]), looks = new Set([mine ? `${mine.logo}|${mine.colors?.[0]}` : null])
  for (let i = 0; out.length < n && i < n * 40; i++) {
    const s = newSchool(`${seed}-lg-${i}`)
    if (names.has(s.name)) continue
    if (masc.has(s.mascot) && masc.size < MASCOTS.length) continue
    if (looks.has(`${s.logo}|${s.colors[0]}`) && i < n * 20) continue
    names.add(s.name); masc.add(s.mascot); looks.add(`${s.logo}|${s.colors[0]}`)
    out.push(s)
  }
  return out
}
