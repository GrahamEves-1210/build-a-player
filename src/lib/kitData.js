// The NFL's home kits as the app's jersey cards draw them (lib/jerseyArt.js): colours, collar, sleeve trim and the
// sleeve pattern, never a logo or a wordmark. The NBA's come from its badge colours (nbaKit below); every other
// league (college) is drawn from its two team colours.
//
//   body   jersey colour          num   number colour        line  number outline (null: none)
//   line2  a second, outer number outline (Buccaneers: orange, then black)
//   collar collar trim            sleeve [kind, ...colours]  badge [oval fill, letters] (default: body, number)
//
// Colours are each team's official brand hex; the number colours and outlines follow the real home jersey
// (owner 11-29: the current icon's look, A's colours and number treatments where they fit the team better).
//
// Sleeve kinds: stripes (bands above the cuff, listed from the cuff up), loops (Colts shoulder loops), none.
// (The tiger stripe, the horn and the bolt were dropped 11-27: each is close to a team's own mark, so the clean app
// shows those teams' sleeve stripes in the same colours instead. The drawing code for them is left unused.)
import { NBA_LOOKS } from './teamLooks.js'

export const NFL_KITS = {
  ARI: { body: '#97233F', num: '#FFFFFF', line: '#000000', collar: '#000000', sleeve: ['stripes', '#000000'] },
  ATL: { body: '#16181B', num: '#FFFFFF', line: '#A71930', collar: '#A71930', sleeve: ['stripes', '#A71930'], badge: ['#A71930', '#FFFFFF'] },
  BAL: { body: '#241773', num: '#FFFFFF', line: '#000000', collar: '#000000', sleeve: ['stripes', '#000000', '#9E7C0C'] },
  BUF: { body: '#00338D', num: '#FFFFFF', line: '#C60C30', collar: '#C60C30', sleeve: ['stripes', '#FFFFFF', '#C60C30', '#FFFFFF'] },
  CAR: { body: '#101820', num: '#0085CA', line: '#FFFFFF', collar: '#0085CA', sleeve: ['stripes', '#0085CA', '#BFC0BF'], badge: ['#0085CA', '#FFFFFF'] },
  CHI: { body: '#0B162A', num: '#C83803', line: '#FFFFFF', collar: '#C83803', sleeve: ['stripes', '#C83803', '#FFFFFF', '#C83803'], badge: ['#0B162A', '#C83803'] },
  CIN: { body: '#FB4F14', num: '#FFFFFF', line: '#000000', collar: '#000000', sleeve: ['stripes', '#000000', '#FFFFFF', '#000000'] },
  CLE: { body: '#311D00', num: '#FFFFFF', line: '#FF3C00', collar: '#FF3C00', sleeve: ['stripes', '#FF3C00', '#FFFFFF', '#FF3C00'], badge: ['#311D00', '#FF3C00'] },
  DAL: { body: '#F4F5F6', num: '#003594', line: '#041E42', collar: '#003594', sleeve: ['stripes', '#003594', '#041E42'], badge: ['#041E42', '#C8CDD0'] },
  DEN: { body: '#FB4F14', num: '#FFFFFF', line: '#002244', collar: '#002244', sleeve: ['stripes', '#002244'] },
  DET: { body: '#0076B6', num: '#FFFFFF', line: '#B0B7BC', collar: '#E3E7EA', sleeve: ['stripes', '#E3E7EA', '#B0B7BC'], badge: ['#FFFFFF', '#0076B6'] },
  GB: { body: '#203731', num: '#FFFFFF', line: null, collar: '#FFB612', sleeve: ['stripes', '#FFB612', '#FFFFFF', '#FFB612'], badge: ['#203731', '#FFB612'] },
  HOU: { body: '#03202F', num: '#FFFFFF', line: '#A71930', collar: '#A71930', sleeve: ['stripes', '#A71930'], badge: ['#03202F', '#A71930'] },
  IND: { body: '#002C5F', num: '#FFFFFF', line: null, collar: '#FFFFFF', sleeve: ['stripes', '#FFFFFF', '#002C5F', '#FFFFFF'] },   // (plain stripes, not the Colts' own shoulder loops: owner 12-01)
  JAX: { body: '#006778', num: '#FFFFFF', line: '#101820', collar: '#101820', sleeve: ['stripes', '#D7A22A', '#101820'] },
  KC: { body: '#E31837', num: '#FFFFFF', line: '#FFB81C', collar: '#FFFFFF', sleeve: ['stripes', '#FFFFFF', '#FFB81C', '#FFFFFF'], badge: ['#E31837', '#FFB81C'] },
  LV: { body: '#16181B', num: '#FFFFFF', line: '#A5ACAF', collar: '#A5ACAF', sleeve: ['none'], badge: ['#16181B', '#A5ACAF'] },
  LAC: { body: '#0080C6', num: '#FFFFFF', line: null, collar: '#FFFFFF', sleeve: ['stripes', '#FFC20E', '#FFFFFF'], badge: ['#0080C6', '#FFC20E'] },
  LAR: { body: '#003594', num: '#FFD100', line: null, collar: '#FFD100', sleeve: ['stripes', '#FFD100', '#FFFFFF'], badge: ['#003594', '#FFD100'] },
  MIA: { body: '#008E97', num: '#FFFFFF', line: '#FC4C02', collar: '#FFFFFF', sleeve: ['stripes', '#FC4C02', '#FFFFFF'] },
  MIN: { body: '#4F2683', num: '#FFFFFF', line: '#FFC62F', collar: '#FFFFFF', sleeve: ['stripes', '#FFC62F', '#FFFFFF'], badge: ['#4F2683', '#FFC62F'] },
  NE: { body: '#002244', num: '#FFFFFF', line: '#C60C30', collar: '#C60C30', sleeve: ['none'], badge: ['#002244', '#C60C30'] },
  NO: { body: '#101820', num: '#D3BC8D', line: '#FFFFFF', collar: '#D3BC8D', sleeve: ['stripes', '#D3BC8D'], badge: ['#101820', '#D3BC8D'] },
  NYG: { body: '#0B2265', num: '#FFFFFF', line: '#A71930', collar: '#A71930', sleeve: ['none'] },
  NYJ: { body: '#115740', num: '#FFFFFF', line: null, collar: '#FFFFFF', sleeve: ['stripes', '#FFFFFF', '#115740', '#FFFFFF'] },
  PHI: { body: '#004C54', num: '#FFFFFF', line: '#000000', collar: '#000000', sleeve: ['stripes', '#000000', '#A5ACAF', '#000000'], badge: ['#004C54', '#C8CDD0'] },
  PIT: { body: '#101820', num: '#FFB612', line: null, collar: '#FFB612', sleeve: ['stripes', '#FFB612', '#101820', '#FFB612'], badge: ['#101820', '#FFB612'] },
  SF: { body: '#AA0000', num: '#FFFFFF', line: '#000000', collar: '#FFFFFF', sleeve: ['stripes', '#FFFFFF', '#000000', '#FFFFFF'], badge: ['#AA0000', '#B3995D'] },
  SEA: { body: '#002244', num: '#FFFFFF', line: '#69BE28', collar: '#A5ACAF', sleeve: ['stripes', '#69BE28', '#A5ACAF'], badge: ['#002244', '#69BE28'] },
  TB: { body: '#D50A0A', num: '#FFFFFF', line: '#FF7900', line2: '#0A0A08', collar: '#0A0A08', sleeve: ['stripes', '#0A0A08', '#FFFFFF', '#0A0A08'] },
  TEN: { body: '#0C2340', num: '#FFFFFF', line: '#4B92DB', collar: '#C8102E', sleeve: ['stripes', '#4B92DB', '#C8102E'], badge: ['#0C2340', '#4B92DB'] },
  WAS: { body: '#5A1414', num: '#FFB612', line: '#FFFFFF', collar: '#FFB612', sleeve: ['stripes', '#FFB612', '#FFFFFF'], badge: ['#5A1414', '#FFB612'] },
}

// The NBA's jerseys (their team-colour Icon kits) from the same hand-set colours as the badges (lib/teamLooks.js
// NBA_LOOKS: body f, number i, its outline l, neck and armhole trim r), with the current brand hex where the badge
// colour is an older shade (Hawks red since 2020, Cavaliers wine since 2022).
const NBA_BODY = { ATL: '#C8102E', CLE: '#860038' }
export function nbaKit(team) {
  const k = NBA_LOOKS[team]
  if (!k) return null
  const body = NBA_BODY[team] ?? k.f
  return { body, num: k.i, line: k.l, collar: k.r, sleeve: ['none'], badge: [body, k.i], neck: k.n, tank: nbaTank(team, k, body) }
}

// The 3D tank's trim (lib/jerseyArt.js tank3d), the way the league's own flat kit art draws it (owner 12-01, his
// reference sheet): thin crisp bindings at the neck and armholes, some two-tone (a contrast stripe inside the band),
// piping down the side panels where the real jersey has it. In our kit colours: r the trim, p the second colour, b the
// body. band / pipe: the stripes from the jersey's edge in, [colour, width in drawing units]. neck: the neckline where
// it differs from the badge data's (the Hawks', Bulls' and Cavaliers' Icon tanks are scoop necks).
const PLAIN_TANKS = true
const NBA_TANK = {
  ATL: { neck: 'round', band: [['r', 1.4], ['p', 2.2]], pipe: [['r', 1.4], ['p', 2.2], ['#FFFFFF', 1.4]] },
  BOS: { band: [['r', 1.8], ['b', 1.4], ['r', 1.8]] },
  BKN: { band: [['r', 2.4]], pipe: [['r', 1.6]] },
  CHA: { band: [['r', 2.6]], pin: true },
  CHI: { neck: 'round', band: [['r', 1.5], ['p', 1.5], ['r', 1.5]] },
  CLE: { neck: 'round', band: [['r', 2.2]] },
  DAL: { band: [['r', 1.6], ['p', 3.2]], pipe: [['p', 5.5], ['r', 1.2]] },
  DEN: { band: [['r', 2.6]] },
  DET: { band: [['r', 2.4]], pipe: [['r', 4.2]] },
}
const hexDist = (a, b) => { const p = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), q = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
function nbaTank(team, k, body) {
  // (owner 12-01: every tank the same plain design, one trim band in the team's colour, no team's own stripes, piping or
  // pinstripes: a real uniform's design is the team's trade dress)
  if (PLAIN_TANKS) return { neck: k.n, band: [[k.r, 2.6]], pipe: null, pin: false }
  const t = NBA_TANK[team]
  const col = c => (c === 'r' ? k.r : c === 'p' ? k.p : c === 'b' ? body : c)
  const res = s => s?.map(([c, w]) => [col(c), w])
  // (the rest: the trim band, with the second colour as a stripe inside it where it stands out from both)
  const band = t?.band ?? (k.p && hexDist(k.p, body) > 70 && hexDist(k.p, k.r) > 70 ? [['r', 1.8], ['p', 1.6]] : [['r', 2.6]])
  return { neck: t?.neck ?? k.n, band: res(band), pipe: res(t?.pipe) ?? null, pin: !!(t?.pin || k.k === 'pin') }
}
