// Each NFL team's HOME jersey (its team-colour jersey from the current primary set) as a trim spec, for the two
// trial jersey-icon styles (lib/jerseyIcon.js). Stylized, never a replica: no logos, no wordmarks, no fabric. Only
// the body colour, the number and its outlines, and the trim pattern, so the icon reads as "that team's home jersey"
// at a glance. (The current icons keep using lib/kitData.js.)
//
// Spec fields (widths are in icon units; the jersey is ~196 units across the sleeves, the chest ~110):
//   body    jersey colour
//   num     [fill, outline?, outline2?]      number face, its inner outline, its outer outline
//   collar  [[colour, width], ...] | null    collar bands from the neck edge inward (null: a body-colour collar)
//   sleeve  null | { kind: 'stripes', at, bands }   bands across the sleeve from the cuff up, starting `at` units
//                                                 above the cuff ('gap' = the body colour between stripes)
//           | { kind: 'loops', bands }        the Colts' shoulder loops
//           | { kind: 'slashes', col }        the Bengals' sleeve stripes, simplified to three flat tapered bars
//   cap     null | [[colour, width], ...]     a stripe from the collar over the shoulder and down the outer sleeve,
//                                             bands from the edge inward (a horn, bolt, sweep or yoke, simplified)
//   side    null | [[colour, width], ...]     a side panel or stripe below the armpit, from the side seam inward
//   bold    { where: 'sleeve'|'collar', col }  style B's one trim element
//   brand   the team's official colours (hex)
//   src     where it was read from
//
// Sources: each team's Wikipedia infobox uniform drawing (the "COLOR"/home jersey, files listed per team, current as
// of Nov 2026), checked against the team colour boxes Wikipedia cites to the NFL/team brand sheets. LockerVision and
// SportsLogos do not answer automated fetches. No black lines unless the real home uniform has black trim.

const W = 'gap'

export const NFL_ICON_KITS = {
  ARI: { body: '#97233F', num: ['#FFFFFF', '#000000'], collar: [['#97233F', 3], ['#000000', 1.5]], sleeve: null, cap: null, side: [['#FFFFFF', 7], ['#000000', 2]],
    bold: { where: 'collar', col: '#FFFFFF' }, brand: ['#97233F', '#000000', '#FFB612', '#FFFFFF'],
    src: 'Wikipedia "Arizona Cardinals Uniforms 2025": cardinal, white numbers trimmed black, white side wedge edged black, plain sleeves' },
  ATL: { body: '#A71930', num: ['#FFFFFF', '#000000'], collar: [['#000000', 2], ['#A71930', 2]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#000000' }, brand: ['#A71930', '#000000', '#A5ACAF', '#FFFFFF'],
    src: 'Wikipedia "Atlanta Falcons Uniforms 2026": red home, white numbers outlined black, plain sleeves' },
  BAL: { body: '#241773', num: ['#FFFFFF'], collar: [['#000000', 5]], sleeve: { kind: 'stripes', at: 0, bands: [['#000000', 5]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#000000' }, brand: ['#241773', '#000000', '#9E7C0C', '#C60C30'],
    src: 'Wikipedia "Baltimore Ravens Uniforms (2026)": purple, white numbers, black collar and black cuffs' },
  BUF: { body: '#00338D', num: ['#FFFFFF', '#C60C30'], collar: [['#C60C30', 2.5], ['#FFFFFF', 2], ['#C60C30', 2]], sleeve: { kind: 'stripes', at: 4, bands: [['#FFFFFF', 3], ['#C60C30', 2.5], ['#FFFFFF', 3], ['#C60C30', 2.5], ['#FFFFFF', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#C60C30' }, brand: ['#00338D', '#C60C30', '#FFFFFF'],
    src: 'Wikipedia "Buffalo Bills Uniforms 2026": royal, white numbers outlined red, red/white striped collar and sleeves' },
  CAR: { body: '#101820', num: ['#FFFFFF', '#0085CA'], collar: [['#0085CA', 6]], sleeve: null, cap: [['#0085CA', 7]], side: null,
    bold: { where: 'sleeve', col: '#0085CA' }, brand: ['#0085CA', '#101820', '#BFC0BF'],
    src: 'Wikipedia "Carolina Panthers Uniforms (2022)": black, white numbers outlined Panther blue, blue collar, blue stripe down the outer sleeve' },
  CHI: { body: '#0B162A', num: ['#C83803', '#FFFFFF'], collar: [['#0B162A', 3]], sleeve: { kind: 'stripes', at: 5, bands: [['#C83803', 3], ['#FFFFFF', 2], ['#C83803', 3], ['#FFFFFF', 2], ['#C83803', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#C83803' }, brand: ['#0B162A', '#C83803', '#FFFFFF'],
    src: 'Wikipedia "Chicago Bears Uniforms 2026": navy, orange numbers outlined white, orange/white sleeve stripes' },
  CIN: { body: '#000000', num: ['#FFFFFF', '#FB4F14'], collar: [['#000000', 3]], sleeve: { kind: 'slashes', col: '#FB4F14' }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FB4F14' }, brand: ['#FB4F14', '#000000', '#FFFFFF'],
    src: 'Wikipedia "Cincinnati Bengals Uniforms (2024)": black home, white numbers outlined orange, orange tiger stripes on the shoulders (drawn as three flat bars)' },
  CLE: { body: '#311D00', num: ['#FFFFFF'], collar: [['#311D00', 3]], sleeve: { kind: 'stripes', at: 5, bands: [['#FF3C00', 3], ['#FFFFFF', 2.5], ['#FF3C00', 3], ['#FFFFFF', 2.5], ['#FF3C00', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FF3C00' }, brand: ['#311D00', '#FF3C00', '#FFFFFF'],
    src: 'Wikipedia "Cleveland Browns Uniforms 2025": brown, white numbers, orange/white sleeve stripes' },
  DAL: { body: '#FFFFFF', num: ['#003594', '#041E42'], collar: [['#B0B7BC', 3]], sleeve: { kind: 'stripes', at: 6, bands: [['#003594', 4], ['#041E42', 1.5], [W, 2], ['#003594', 4], ['#041E42', 1.5]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#003594' }, brand: ['#003594', '#041E42', '#869397', '#FFFFFF'],
    src: 'Wikipedia "Dallas Cowboys Uniforms 2022": the white home jersey, royal numbers, royal/navy sleeve stripes' },
  DEN: { body: '#FB4F14', num: ['#FFFFFF', '#002244'], collar: [['#002244', 5]], sleeve: null, cap: [['#002244', 7], ['#FFFFFF', 2]], side: null,
    bold: { where: 'sleeve', col: '#002244' }, brand: ['#FB4F14', '#002244', '#FFFFFF'],
    src: 'Wikipedia "Denver Broncos Uniforms 2024-Present": orange, white numbers outlined navy, navy collar, navy/white sweep on the outer sleeve' },
  DET: { body: '#0076B6', num: ['#FFFFFF'], collar: [['#0076B6', 3]], sleeve: { kind: 'stripes', at: 4, bands: [['#FFFFFF', 3], ['#B0B7BC', 2.5], ['#FFFFFF', 3], ['#B0B7BC', 2.5]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFFFFF' }, brand: ['#0076B6', '#B0B7BC', '#000000', '#FFFFFF'],
    src: 'Wikipedia "Detroit Lions Uniforms (2026)": Honolulu blue, white numbers, white/silver sleeve stripes' },
  GB: { body: '#203731', num: ['#FFFFFF'], collar: [['#FFB612', 3], ['#FFFFFF', 2], ['#FFB612', 2]], sleeve: { kind: 'stripes', at: 5, bands: [['#FFB612', 3.5], ['#FFFFFF', 2.5], ['#FFB612', 3.5]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFB612' }, brand: ['#203731', '#FFB612', '#FFFFFF'],
    src: 'Wikipedia "Green Bay Packers Uniforms (2026)": green, white numbers, gold/white/gold collar and sleeve stripes' },
  HOU: { body: '#03202F', num: ['#A71930', '#FFFFFF'], collar: [['#A71930', 3], ['#FFFFFF', 1.5]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#A71930' }, brand: ['#03202F', '#A71930', '#FFFFFF'],
    src: 'Wikipedia "Houston Texans Uniforms (2026)": deep steel blue, red numbers outlined white, red/white collar, plain sleeves' },
  IND: { body: '#002C5F', num: ['#FFFFFF'], collar: [['#002C5F', 3]], sleeve: { kind: 'loops', bands: [['#FFFFFF', 4], [W, 3.5], ['#FFFFFF', 4]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFFFFF' }, brand: ['#002C5F', '#A2AAAD', '#FFFFFF'],
    src: 'Wikipedia "Indianapolis Colts Uniforms (2026)": blue, white numbers, two white shoulder loops' },
  JAX: { body: '#006778', num: ['#FFFFFF'], collar: [['#101820', 3]], sleeve: { kind: 'stripes', at: 0, bands: [['#101820', 7]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#101820' }, brand: ['#006778', '#101820', '#D7A22A', '#9F792C'],
    src: 'Wikipedia "Jacksonville Jaguars Uniforms (2026)": teal, white numbers, black cuffs' },
  KC: { body: '#E31837', num: ['#FFFFFF', '#FFB81C'], collar: [['#E31837', 3]], sleeve: { kind: 'stripes', at: 5, bands: [['#FFFFFF', 3], ['#FFB81C', 3], ['#FFFFFF', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFFFFF' }, brand: ['#E31837', '#FFB81C', '#FFFFFF'],
    src: 'Wikipedia "Uniform Set of the Kansas City Chiefs": red, white numbers outlined gold, white/gold/white sleeve stripes' },
  LV: { body: '#000000', num: ['#A5ACAF'], collar: [['#000000', 3]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#A5ACAF' }, brand: ['#000000', '#A5ACAF', '#FFFFFF'],
    src: 'Wikipedia "Las Vegas Raiders Uniforms (2016)" (unchanged since): black, silver numbers, no trim' },
  LAC: { body: '#0080C6', num: ['#FFC20E', '#FFFFFF'], collar: [['#0080C6', 3]], sleeve: null, cap: [['#FFC20E', 6], ['#FFFFFF', 2]], side: null,
    bold: { where: 'sleeve', col: '#FFC20E' }, brand: ['#0080C6', '#FFC20E', '#FFFFFF'],
    src: 'Wikipedia "Los Angeles Chargers Uniforms 2025": powder blue, gold numbers outlined white, gold/white shoulder bolt (drawn as a plain shoulder stripe)' },
  LAR: { body: '#003594', num: ['#FFD100'], collar: [['#003594', 3]], sleeve: null, cap: [['#FFD100', 8]], side: null,
    bold: { where: 'sleeve', col: '#FFD100' }, brand: ['#003594', '#FFA300', '#FFD100', '#FFFFFF'],
    src: 'Wikipedia "Los Angeles Rams Uniforms (2026)": royal, sol numbers, sol horn over the shoulder (drawn as a plain shoulder stripe)' },
  MIA: { body: '#008E97', num: ['#FFFFFF', '#FC4C02'], collar: [['#008E97', 3]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#FC4C02' }, brand: ['#008E97', '#FC4C02', '#005778', '#FFFFFF'],
    src: 'Wikipedia "Miami Dolphins Uniforms 2025": aqua, white numbers outlined orange, plain sleeves' },
  MIN: { body: '#4F2683', num: ['#FFFFFF'], collar: [['#4F2683', 3]], sleeve: { kind: 'stripes', at: 6, bands: [['#FFC62F', 4], ['#FFFFFF', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFC62F' }, brand: ['#4F2683', '#FFC62F', '#FFFFFF'],
    src: 'Wikipedia "Minnesota Vikings Uniforms (2026)": purple, white numbers, gold/white sleeve stripe' },
  NE: { body: '#002244', num: ['#C60C30', '#FFFFFF'], collar: [['#002244', 3]], sleeve: null, cap: [[W, 3], ['#C60C30', 3], ['#FFFFFF', 2.5], ['#C60C30', 3]], side: null,
    bold: { where: 'sleeve', col: '#C60C30' }, brand: ['#002244', '#C60C30', '#B0B7BC', '#FFFFFF'],
    src: 'Wikipedia "New England Patriots Uniforms 2025": navy, red numbers outlined white, red/white/red shoulder stripes' },
  NO: { body: '#101820', num: ['#D3BC8D'], collar: [['#D3BC8D', 6]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#D3BC8D' }, brand: ['#D3BC8D', '#101820', '#FFFFFF'],
    src: 'Wikipedia "New Orleans Saints Uniforms (2025)": black, old-gold numbers, old-gold collar' },
  NYG: { body: '#0B2265', num: ['#FFFFFF'], collar: [['#0B2265', 3]], sleeve: null, cap: null, side: null,
    bold: { where: 'collar', col: '#A71930' }, brand: ['#0B2265', '#A71930', '#A5ACAF', '#FFFFFF'],
    src: 'Wikipedia "New York Giants Uniforms 2022-Present": blue, white numbers, no sleeve trim' },
  NYJ: { body: '#115740', num: ['#FFFFFF'], collar: [['#FFFFFF', 7]], sleeve: { kind: 'stripes', at: 6, bands: [['#FFFFFF', 4], [W, 3], ['#FFFFFF', 4]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFFFFF' }, brand: ['#115740', '#FFFFFF', '#000000'],
    src: 'Wikipedia "New York Jets Uniforms (2026)": green, white numbers, white collar, two white sleeve stripes' },
  PHI: { body: '#004C54', num: ['#FFFFFF', '#000000'], collar: [['#000000', 6]], sleeve: { kind: 'stripes', at: 0, bands: [['#000000', 5]] }, cap: null, side: null,
    bold: { where: 'collar', col: '#000000' }, brand: ['#004C54', '#A5ACAF', '#000000', '#FFFFFF'],
    src: 'Wikipedia "Philadelphia Eagles Uniforms (2026)": midnight green, white numbers trimmed black, black collar and cuffs' },
  PIT: { body: '#101820', num: ['#FFB612'], collar: [['#101820', 3]], sleeve: { kind: 'stripes', at: 4, bands: [['#FFB612', 3], [W, 2], ['#FFB612', 3], [W, 2], ['#FFB612', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFB612' }, brand: ['#101820', '#FFB612', '#FFFFFF'],
    src: 'Wikipedia "Pittsburgh Steelers Uniforms 2025": black, gold numbers, three gold sleeve stripes' },
  SF: { body: '#AA0000', num: ['#FFFFFF'], collar: [['#AA0000', 3]], sleeve: { kind: 'stripes', at: 4, bands: [['#FFFFFF', 3], [W, 2.5], ['#FFFFFF', 3], [W, 2.5], ['#FFFFFF', 3]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFFFFF' }, brand: ['#AA0000', '#B3995D', '#FFFFFF'],
    src: 'Wikipedia "San Francisco 49ers Uniforms 2025": red, white numbers, three white sleeve stripes' },
  SEA: { body: '#002244', num: ['#A5ACAF', '#69BE28'], collar: [['#A5ACAF', 3]], sleeve: null, cap: [['#A5ACAF', 11], ['#69BE28', 2]], side: null,
    bold: { where: 'sleeve', col: '#A5ACAF' }, brand: ['#002244', '#69BE28', '#A5ACAF'],
    src: 'Wikipedia "Seattle Seahawks Uniforms 2025": college navy, wolf-grey numbers outlined green, wolf-grey shoulders edged green' },
  TB: { body: '#A71930', num: ['#FFFFFF', '#FF7900', '#000000'], collar: [['#000000', 5]], sleeve: { kind: 'stripes', at: 0, bands: [['#000000', 4]] }, cap: null, side: null,
    bold: { where: 'collar', col: '#000000' }, brand: ['#D50A0A', '#FF7900', '#0A0A08', '#B1BABF'],
    src: 'Wikipedia "Tampa Bay Buccaneers Uniforms (2026)": red, white numbers outlined orange and black, black collar and cuffs' },
  TEN: { body: '#4B92DB', num: ['#FFFFFF', '#C8102E'], collar: [['#0C2340', 3]], sleeve: { kind: 'stripes', at: 4, bands: [['#C8102E', 2], ['#FFFFFF', 2], ['#0C2340', 2]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#C8102E' }, brand: ['#4B92DB', '#0C2340', '#C8102E', '#FFFFFF'],
    src: 'Wikipedia "Tennessee Titans Uniforms (2026)": Titans light blue home, white numbers outlined red, red/white/navy sleeve pipes' },
  WAS: { body: '#5A1414', num: ['#FFB612', '#FFFFFF'], collar: [['#5A1414', 3]], sleeve: { kind: 'stripes', at: 3, bands: [['#FFB612', 3], ['#FFFFFF', 2]] }, cap: null, side: null,
    bold: { where: 'sleeve', col: '#FFB612' }, brand: ['#5A1414', '#FFB612', '#FFFFFF'],
    src: 'Wikipedia "Washington Commanders Uniforms (2026)": burgundy, gold numbers outlined white, gold/white cuff stripe' },
}

// a team without a spec (an old franchise): its two card colours, a collar and sleeve stripe in the second
export function nflIconKit(c1, c2) {
  const body = c1, t = c2 && c2 !== c1 ? c2 : '#FFFFFF'
  // (a pale jersey takes its number in the second colour)
  const h = String(body).replace('#', ''), pale = h.length === 6 && (parseInt(h.slice(0, 2), 16) * 0.3 + parseInt(h.slice(2, 4), 16) * 0.59 + parseInt(h.slice(4, 6), 16) * 0.11) > 190
  return { body, num: pale ? [t === '#FFFFFF' ? '#111111' : t] : ['#FFFFFF', t], collar: [[t, 4]], sleeve: { kind: 'stripes', at: 5, bands: [[t, 4]] }, cap: null, side: null, bold: { where: 'sleeve', col: t }, brand: [c1, t], src: 'card colours' }
}
