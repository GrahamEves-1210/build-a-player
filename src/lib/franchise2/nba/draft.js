// NBA FRANCHISE: the draft. A made-up class each year (about 80 men: freshmen at 19, seniors at 22 or 23, men from the
// clubs abroad, a few out of the NBL's Next Stars, Overtime Elite and the G League), scouted through the season (a
// season's reports are for that class: SCOUT_CARRY at most carry over); the lottery; two rounds, 60 picks.
// Every team's picks for the next seven drafts are in F.picks (B's trades move them): { y, r, o, t, pr, sw, n }.
import { recruits } from './coach'
import { SHORTS, TEAM, attrsFor, ovrOfAttrs, groupOfSpot, leagueNames, realNames, freshName, manOf, nick, ROSTER_MAX } from './league'
import { records, pct, leagueOrder } from './season'
import { addNews } from './news'
import { rngOf, clamp } from '../rng'
import { fixNumbers } from './numbers'
import { attrsOfBuild, buildSpot, HT as BHT, WT as BWT } from './builds'
import * as X from './seams'

export const DRAFT_YEARS = 7
// ── The picks ────────────────────────────────────────────────────────────────
export function makePicks(F) {
  F.picks = F.picks ?? []
  for (let y = F.year + 1; y <= F.year + DRAFT_YEARS; y++) for (const r of [1, 2]) for (const s of SHORTS) {
    if (!F.picks.some(p => p.y === y && p.r === r && p.o === s)) F.picks.push({ y, r, o: s, t: s, pr: null })
  }
  return F.picks
}
export const picksOf = (F, s) => (F.picks ?? []).filter(p => p.t === s).sort((a, b) => a.y - b.y || a.r - b.r)
export const pickText = (F, p) => `${p.y} ${p.r === 1 ? '1st' : '2nd'}${p.o !== p.t ? ` (${TEAM[p.o].short})` : ''}${p.pr ? ` top-${p.pr.top} protected` : ''}${p.n ? ` · No. ${p.n}` : ''}`

// ── The class ────────────────────────────────────────────────────────────────
const COLLEGES = ['Duke', 'Kentucky', 'Kansas', 'North Carolina', 'UCLA', 'Arizona', 'Gonzaga', 'Michigan State', 'Villanova', 'Baylor', 'Houston',
  'UConn', 'Auburn', 'Alabama', 'Tennessee', 'Arkansas', 'Texas', 'Indiana', 'Purdue', 'Illinois', 'Michigan', 'Ohio State', 'Louisville',
  'Florida', 'LSU', 'USC', 'Oregon', 'Virginia', 'Syracuse', 'Creighton', 'Marquette', 'Iowa State', 'Texas Tech', 'Miami', 'Memphis',
  'San Diego State', 'Saint Mary\'s', 'Wake Forest', 'Georgetown', 'St. John\'s', 'Xavier', 'Maryland', 'Wisconsin', 'Iowa', 'BYU', 'Utah',
  'Washington', 'Colorado', 'Ole Miss', 'Mississippi State', 'Georgia', 'Clemson', 'NC State', 'Pittsburgh', 'Seton Hall', 'Dayton', 'VCU', 'Davidson']
// Where a prospect who isn't at an American college plays: the clubs abroad that send men to the draft, the NBL's Next
// Stars programme (Australia and New Zealand: an American or a European a year out of school), Overtime Elite, and a
// G League club. (The G League Ignite folded in 2024.)
const ABROAD = [['France', 'Paris Basketball'], ['France', 'ASVEL'], ['France', 'Cholet'], ['France', 'Le Mans'], ['France', 'JL Bourg'], ['France', 'Saint-Quentin'],
  ['Spain', 'Real Madrid'], ['Spain', 'Barcelona'], ['Spain', 'Joventut Badalona'], ['Spain', 'Valencia Basket'], ['Spain', 'Baskonia'],
  ['Serbia', 'Mega Basket'], ['Serbia', 'Partizan'], ['Serbia', 'Crvena zvezda'], ['Germany', 'Ratiopharm Ulm'], ['Germany', 'Bayern Munich'], ['Germany', 'Alba Berlin'],
  ['Australia', 'Perth Wildcats'], ['Australia', 'Sydney Kings'], ['Australia', 'Melbourne United'], ['Lithuania', 'Zalgiris'], ['Lithuania', 'Rytas Vilnius'],
  ['Turkey', 'Anadolu Efes'], ['Turkey', 'Fenerbahce'], ['Greece', 'Olympiacos'], ['Greece', 'Panathinaikos'], ['Italy', 'Olimpia Milano'], ['Italy', 'Virtus Bologna'],
  ['Slovenia', 'Cedevita Olimpija'], ['Israel', 'Maccabi Tel Aviv'], ['Israel', 'Hapoel Tel Aviv'], ['Brazil', 'Flamengo'], ['Brazil', 'Franca'],
  ['Croatia', 'Cibona'], ['Croatia', 'Split'], ['Croatia', 'Zadar'], ['Latvia', 'VEF Riga']]
const NBL_CLUBS = ['Perth Wildcats', 'Illawarra Hawks', 'Sydney Kings', 'Adelaide 36ers', 'Brisbane Bullets', 'Melbourne United', 'New Zealand Breakers']
const G_CLUBS = ['Mexico City Capitanes', 'Rip City Remix', 'Salt Lake City Stars', 'Stockton Kings', 'Santa Cruz Warriors', 'Long Island Nets', 'Delaware Blue Coats', 'Maine Celtics']
// each country's names: twenty-odd first names and as many surnames (some 500 pairs a country), so a league decades in
// still finds a new one (never a real player's: the famous surnames are left out, and the league's names are checked)
const INTL_FIRST = {
  France: ['Mathis', 'Noah', 'Theo', 'Hugo', 'Ilan', 'Bastien', 'Rayan', 'Yanis', 'Killian', 'Mael', 'Enzo', 'Lucas', 'Nathan', 'Maxime', 'Adama', 'Ousmane', 'Moussa', 'Ismael', 'Sekou', 'Mamadou', 'Timothe', 'Axel', 'Melvin', 'Joan', 'Malcolm', 'Yoan', 'Noa', 'Sacha'],
  Spain: ['Pablo', 'Hugo', 'Izan', 'Mario', 'Alvaro', 'Unai', 'Sergio', 'Carlos', 'Marc', 'Pol', 'Jordi', 'Iker', 'Adrian', 'Dani', 'Javier', 'Guillem', 'Miguel', 'Ruben', 'Aitor', 'Jaime', 'Lucas', 'Diego', 'Marcos', 'Alex'],
  Serbia: ['Nikola', 'Stefan', 'Lazar', 'Uros', 'Vuk', 'Ognjen', 'Marko', 'Luka', 'Filip', 'Aleksa', 'Dusan', 'Milos', 'Nemanja', 'Bogdan', 'Vasilije', 'Andrija', 'Matija', 'Petar', 'Mihailo', 'Pavle', 'Vukasin', 'Strahinja', 'Danilo', 'Aleksandar'],
  Germany: ['Jonas', 'Lukas', 'Moritz', 'Elias', 'Malik', 'Leon', 'Paul', 'Felix', 'Maximilian', 'Tim', 'Niklas', 'Finn', 'Julian', 'Jannik', 'Luis', 'David', 'Johannes', 'Tobias', 'Linus', 'Henrik', 'Noah', 'Ben', 'Emil', 'Kilian'],
  Australia: ['Jack', 'Lachlan', 'Riley', 'Mitchell', 'Kai', 'Cooper', 'Angus', 'Harry', 'Oscar', 'Flynn', 'Hamish', 'Callum', 'Jai', 'Darcy', 'Lewis', 'Archie', 'Xavier', 'Bailey', 'Tom', 'Luke', 'Ethan', 'Zac', 'Josh', 'Will'],
  Lithuania: ['Matas', 'Domas', 'Arnas', 'Rokas', 'Kajus', 'Lukas', 'Mantas', 'Tomas', 'Paulius', 'Ignas', 'Augustas', 'Titas', 'Nojus', 'Jonas', 'Gytis', 'Motiejus', 'Marius', 'Karolis', 'Dovydas', 'Edgaras', 'Martynas', 'Tadas'],
  Turkey: ['Emir', 'Alperen', 'Kerem', 'Yigit', 'Berk', 'Can', 'Efe', 'Mert', 'Arda', 'Omer', 'Furkan', 'Onur', 'Burak', 'Deniz', 'Kaan', 'Baris', 'Tarik', 'Selim', 'Ege', 'Cem', 'Emre', 'Tolga'],
  Greece: ['Giorgos', 'Nikos', 'Kostas', 'Dimitris', 'Yannis', 'Vasilis', 'Thanasis', 'Panagiotis', 'Alexandros', 'Stavros', 'Christos', 'Michalis', 'Lefteris', 'Antonis', 'Petros', 'Stelios', 'Ioannis', 'Spyros', 'Andreas', 'Manolis', 'Nikolaos', 'Theodoros'],
  Italy: ['Matteo', 'Luca', 'Leonardo', 'Gabriele', 'Alessandro', 'Lorenzo', 'Davide', 'Federico', 'Simone', 'Andrea', 'Riccardo', 'Tommaso', 'Francesco', 'Giovanni', 'Nicolo', 'Marco', 'Pietro', 'Edoardo', 'Stefano', 'Giacomo', 'Filippo', 'Diego'],
  Slovenia: ['Jaka', 'Luka', 'Zan', 'Gasper', 'Matic', 'Rok', 'Aljaz', 'Blaz', 'Miha', 'Urban', 'Tilen', 'Nejc', 'Jan', 'Ziga', 'Klemen', 'Jure', 'Vid', 'Anze', 'Domen', 'Tim', 'Gregor', 'Bine'],
  Israel: ['Yam', 'Noam', 'Ido', 'Omer', 'Tomer', 'Roi', 'Yuval', 'Itay', 'Amit', 'Gal', 'Daniel', 'Eitan', 'Lior', 'Nadav', 'Ori', 'Shahar', 'Yonatan', 'Ben', 'Eyal', 'Guy', 'Tal', 'Rom'],
  Brazil: ['Gabriel', 'Lucas', 'Mateus', 'Davi', 'Joao', 'Pedro', 'Rafael', 'Bruno', 'Caio', 'Felipe', 'Gustavo', 'Thiago', 'Vinicius', 'Yago', 'Marcio', 'Henrique', 'Matheus', 'Samuel', 'Igor', 'Danilo', 'Andre', 'Vitor'],
  Croatia: ['Ivan', 'Luka', 'Marko', 'Karlo', 'Mateo', 'Roko', 'Ante', 'Josip', 'Lovro', 'Toni', 'Filip', 'Duje', 'Borna', 'Tomislav', 'Petar', 'Niko', 'Fran', 'Leon', 'Mislav', 'Hrvoje', 'Jakov', 'Domagoj'],
  Latvia: ['Roberts', 'Rihards', 'Arturs', 'Janis', 'Martins', 'Karlis', 'Toms', 'Edgars', 'Klavs', 'Marcis', 'Ricards', 'Emils', 'Gustavs', 'Ralfs', 'Niks', 'Kristers', 'Oskars', 'Mareks', 'Andris', 'Renars', 'Valters', 'Eriks'],
}
const INTL_LAST = {
  France: ['Moreau', 'Lefevre', 'Diallo', 'Traore', 'Camara', 'Girard', 'Mendy', 'Ndiaye', 'Dubois', 'Laurent', 'Fofana', 'Diarra', 'Sylla', 'Kone', 'Bamba', 'Sissoko', 'Cisse', 'Leroy', 'Marchand', 'Rousseau', 'Fontaine', 'Kante', 'Doumbia', 'Gomis', 'Lacombe', 'Perrin', 'Bah', 'Sow', 'Dembele', 'Faure'],
  Spain: ['Garcia', 'Navarro', 'Ortega', 'Romero', 'Iglesias', 'Fernandez', 'Lopez', 'Martin', 'Sanchez', 'Ruiz', 'Vidal', 'Serrano', 'Molina', 'Castro', 'Prieto', 'Vazquez', 'Herrero', 'Pascual', 'Soler', 'Ferrer', 'Bosch', 'Dominguez', 'Alonso', 'Gil', 'Cabrera', 'Rey'],
  Serbia: ['Petrovic', 'Jankovic', 'Milosevic', 'Stojanovic', 'Markovic', 'Lazic', 'Nikolic', 'Jovanovic', 'Djordjevic', 'Ilic', 'Pavlovic', 'Popovic', 'Stankovic', 'Kovacevic', 'Zivkovic', 'Todorovic', 'Ristic', 'Savic', 'Vukovic', 'Simic', 'Mitrovic', 'Lukic', 'Radovic', 'Tomic', 'Milutinovic', 'Obradovic', 'Vasic', 'Babic'],
  Germany: ['Becker', 'Hoffmann', 'Schulz', 'Krause', 'Okafor', 'Schmidt', 'Weber', 'Fischer', 'Keller', 'Braun', 'Hartmann', 'Lange', 'Vogel', 'Richter', 'Koch', 'Bauer', 'Kraft', 'Lorenz', 'Brandt', 'Albrecht', 'Osei', 'Mensah', 'Sommer', 'Winkler', 'Seidel', 'Berger'],
  Australia: ['Harris', 'Kennedy', 'Walsh', 'Baker', 'Campbell', 'Murray', 'McDonald', 'Ryan', 'Sullivan', 'Hughes', 'Kelly', 'Fraser', 'Cameron', 'Henderson', 'Marshall', 'Graham', 'Reid', 'Stewart', 'Robertson', 'Paterson', 'Dunn', 'Hawkins', 'Sinclair', 'Doyle', 'Gallagher', 'Burke', 'Dawson'],
  Lithuania: ['Kazlauskas', 'Petrauskas', 'Jankunas', 'Vaitkus', 'Butkus', 'Stankevicius', 'Zukauskas', 'Paulauskas', 'Urbonas', 'Navickas', 'Rimkus', 'Kavaliauskas', 'Gudaitis', 'Grigonis', 'Masiulis', 'Juskevicius', 'Bieliauskas', 'Mockevicius', 'Ramanauskas', 'Balciunas', 'Zemaitis', 'Adomaitis', 'Kairys', 'Giedraitis'],
  Turkey: ['Yilmaz', 'Demir', 'Sahin', 'Aydin', 'Kaya', 'Celik', 'Yildiz', 'Ozturk', 'Arslan', 'Dogan', 'Kilic', 'Aslan', 'Cetin', 'Kara', 'Koc', 'Kurt', 'Ozdemir', 'Polat', 'Erdem', 'Gunes', 'Tekin', 'Akin', 'Bulut', 'Toprak'],
  Greece: ['Papadopoulos', 'Nikolaou', 'Georgiou', 'Dimitriou', 'Vasileiou', 'Karagiannis', 'Makris', 'Economou', 'Pappas', 'Angelopoulos', 'Kostopoulos', 'Stavropoulos', 'Christodoulou', 'Athanasiou', 'Mavridis', 'Zafeiris', 'Lazaridis', 'Samaras', 'Vlachos', 'Katsaros', 'Alexiou', 'Raptis', 'Tsakiris', 'Konstantinou'],
  Italy: ['Rossi', 'Ferrari', 'Esposito', 'Ricci', 'Bianchi', 'Romano', 'Colombo', 'Marino', 'Greco', 'Bruno', 'Conti', 'De Luca', 'Costa', 'Giordano', 'Mancini', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Ferrara', 'Galli'],
  Slovenia: ['Kovac', 'Novak', 'Horvat', 'Krajnc', 'Zupan', 'Kovacic', 'Potocnik', 'Mlakar', 'Kos', 'Vidmar', 'Golob', 'Turk', 'Bozic', 'Kralj', 'Zupancic', 'Bizjak', 'Hribar', 'Kotnik', 'Rozman', 'Petek', 'Kastelic', 'Jerman', 'Zagar', 'Pirc'],
  Israel: ['Cohen', 'Levi', 'Mizrahi', 'Peretz', 'Biton', 'Dahan', 'Avraham', 'Friedman', 'Katz', 'Azoulay', 'Shapira', 'Golan', 'Segal', 'Ben-David', 'Malka', 'Ohayon', 'Amar', 'Gabay', 'Hadad', 'Yosef', 'Zohar', 'Sharon', 'Tzur', 'Navon'],
  Brazil: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Lima', 'Pereira', 'Costa', 'Ferreira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Araujo', 'Cardoso', 'Teixeira', 'Moreira', 'Nascimento', 'Batista', 'Freitas', 'Vieira', 'Mendes', 'Correia'],
  Croatia: ['Horvat', 'Kovacevic', 'Babic', 'Maric', 'Juric', 'Novak', 'Knezevic', 'Vukovic', 'Matic', 'Bozic', 'Tomic', 'Pavic', 'Blazevic', 'Grgic', 'Peric', 'Radic', 'Lovric', 'Baric', 'Vidovic', 'Klaric', 'Brkic', 'Galic', 'Jelavic', 'Perkovic'],
  Latvia: ['Ozols', 'Berzins', 'Kalnins', 'Liepins', 'Krumins', 'Zarins', 'Balodis', 'Eglitis', 'Petersons', 'Vitols', 'Jansons', 'Kalejs', 'Lacis', 'Abols', 'Strautins', 'Silins', 'Dzenis', 'Rozitis', 'Sprogis', 'Grinbergs', 'Vanags', 'Celms', 'Skuja', 'Lusis'],
}
// a man from abroad: a pair from his country's lists the league doesn't have. The lists run dry only decades in; then
// every pair in turn, then another country's (it never hands back a name in use)
function intlName(R, cty, taken) {
  const from = c => {
    const A = INTL_FIRST[c], B = INTL_LAST[c], n = A.length * B.length
    for (let i = 0; i < 30; i++) { const x = `${R.pick(A)} ${R.pick(B)}`; if (!taken.has(x)) return x }
    const at = R.int(0, n - 1)
    for (let k = 0; k < n; k++) { const j = (at + k) % n, x = `${A[j % A.length]} ${B[Math.floor(j / A.length)]}`; if (!taken.has(x)) return x }
    return null
  }
  const n = from(cty) ?? Object.keys(INTL_FIRST).map(from).find(Boolean) ?? freshName(R, taken)
  taken.add(n)
  return n
}
const SPOT_W = [['PG', 15], ['SG', 21], ['SF', 22], ['PF', 21], ['C', 21]]
const HT = { PG: [72, 77], SG: [75, 79], SF: [77, 81], PF: [79, 83], C: [81, 87] }
const WT = { PG: [175, 200], SG: [185, 210], SF: [200, 225], PF: [215, 240], C: [225, 265] }
export const CLASS_N = 80
const schoolOf = p => { let h = 7; for (const ch of `${p.n}-${p.i}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLLEGES[h % COLLEGES.length] }

export function makeClass(F) {
  const R = rngOf(`${F.seed}-class-${F.year + 1}`)
  const taken = new Set([...leagueNames(F), ...realNames()])
  const out = []
  for (let k = 0; k < CLASS_N; k++) {
    // the man (aging.js prospect: his ceiling by where he'd go, a few far better than their slot; his age, body and
    // ratings now). About one in seven plays abroad; a few Americans skipped college (a year out of high school)
    const intl = R.chance(0.15)
    const alt = !intl && R.chance(0.06) ? R.pick(['nbl', 'nbl', 'ote', 'gl']) : null
    const x = X.prospect(R, { rank: k + 1, ...(intl && { ag: R.pick([19, 19, 20, 20, 21, 21, 22]) }), ...(alt && { ag: R.pick([19, 19, 20]) }) })
    const { p: spot, g, a, ag, pk } = x
    let n, c
    if (intl) {
      const [cty, club] = R.pick(ABROAD)
      n = intlName(R, cty, taken)
      c = `${club} (${cty})`
    } else {
      n = freshName(R, taken)
      c = alt === 'nbl' ? `${R.pick(NBL_CLUBS)} (NBL Next Stars)` : alt === 'ote' ? 'Overtime Elite' : alt === 'gl' ? `${R.pick(G_CLUBS)} (G League)` : R.pick(COLLEGES)
    }
    const p = { i: F.nid++, n, p: spot, g, o: ovrOfAttrs(g, a), a, ag, pk,   // (pk under o: a bust)
      ht: x.ht, wt: x.wt, c, yr: ag - 18 }
    // what the scouts see is his ceiling give or take (the ceiling he shows, not what's hidden: the late bloomer's
    // jump, the top pick who won't develop; aging.js prospect's hid). His tag: tagOf.
    p.seen = clamp(55, 99, Math.round(p.pk - (x.hid ?? 0) + R.n() * 3.5))   // the consensus read of his ceiling (what the board ranks by)
    p.tg = tagOf(p)
    p.w = R.int(3, 6)                                     // how wide his range shows before he's scouted
    p.sc = 0
    out.push(p)
  }
  // GENERATIONAL (owner-approved player report 12-02): now and then a class has a franchise-changing talent, the
  // LeBron, the Wembanyama: about one draft in five (less the year after one), never promised. He's the board's top
  // man made into one: 19 or 20, already a starter's grades (83-86, where a No. 1 is usually 74-84), a ceiling of
  // 96-99 the scouts see plainly, and nothing hidden (he develops; aging.js can still stall him, as it can anyone).
  // (its own dice, so a class without one is the same class it always was)
  const Rg = rngOf(`${F.seed}-gen-${F.year + 1}`)
  if (Rg.u() < ((F.genH ?? []).some(x => x.y === F.year) ? 0.08 : 0.2)) {
    const p = out[0]
    p.ag = Rg.pick([19, 19, 19, 20]); p.yr = p.ag - 18
    p.a = attrsFor(Rg, p.p, 83 + Rg.int(0, 3))
    p.o = ovrOfAttrs(p.g, p.a)
    p.pk = Math.min(99, 96 + Rg.int(0, 3))
    p.seen = p.pk - Rg.int(0, 1); p.w = 2; p.gen = 1
    p.ht += p.g === 'big' ? 1 : 0
    p.tg = tagOf(p)
    F.genH = [...(F.genH ?? []).filter(x => x.y !== F.year + 1), { y: F.year + 1, i: p.i, n: p.n }].slice(-10)
    addNews(F, { k: 'draft', tag: 'DRAFT', text: `Scouts on ${p.n} (${p.c}), the top name on the ${F.year + 1} board: ${genLine(F, p).toLowerCase()}` })
  } else if (F.genH?.some(x => x.y === F.year + 1)) F.genH = F.genH.filter(x => x.y !== F.year + 1)
  // the consensus board: the read of his ceiling, a little of what he is now
  out.sort((a, b) => (b.seen + b.o * 0.25) - (a.seen + a.o * 0.25))
  out.forEach((p, k) => { p.rank = k + 1; if (!p.c) p.c = schoolOf(p) })
  F.dc = out
  F.sp = F.sp ?? 0
  return out
}
// the scouts' line on a generational talent: the last one this league saw (F.genH), or the real ones (Wembanyama in
// 2023; LeBron James in 2003 for the very best of them)
export function genLine(F, p) {
  if (!p?.gen) return null
  const y = p.dr?.[0] ?? F.year + 1
  const before = (F.genH ?? []).filter(x => x.i !== p.i && x.y < y).sort((a, b) => b.y - a.y)[0]
  return `The best prospect since ${before ? `${before.n} in ${before.y}` : p.seen >= 98 ? 'LeBron James in 2003' : 'Victor Wembanyama in 2023'}`
}
// What a full report says of him, beside his true ceiling:
//   BUST   he won't develop: his ceiling is about what he is now (two points or less above it) while the board read
//          one well above (five or more). About one in five of the board's top ten and one in nine after: the rate
//          they really bust at (aging.js prospect makes them; scripts/franchise2/nba-classcheck.mjs counts both).
//   GEM    a ceiling far past the board's read (eight or more): the late bloomer nobody saw
//   SOLID  everyone else. A man the board had a few points high is SOLID: a 90 ceiling read as a 94 is no bust.
// (read off the man, not stored: a class from an older save carries the old tag, which called anyone the board had
// four points high a bust, over half of the men at the top of it)
export const tagOf = p => (p.pk >= p.seen + 8 ? 'GEM' : p.pk <= p.o + 2 && p.seen >= p.pk + 5 ? 'BUST' : 'SOLID')
// the grade he shows: a letter for the ceiling, a range until he's scouted
const LETTERS = [[94, 'A+'], [90, 'A'], [87, 'A-'], [84, 'B+'], [81, 'B'], [78, 'B-'], [75, 'C+'], [72, 'C'], [69, 'C-'], [65, 'D+'], [0, 'D']]
export const gradeOf = v => LETTERS.find(([lo]) => v >= lo)[1]
export function rangeOf(p) {
  if (p.sc >= 2) return { lo: p.pk, hi: p.pk, text: gradeOf(p.pk), tag: tagOf(p) }
  const w = p.sc === 1 ? 2 : p.w
  const mid = p.sc === 1 ? Math.round((p.seen + p.pk) / 2) : p.seen
  const lo = mid - w, hi = mid + w
  const a = gradeOf(lo), b = gradeOf(hi)
  return { lo, hi, text: a === b ? a : `${a} to ${b}` }
}
// scouting: a point narrows his range, a second shows his true ceiling and his tag
export function scout(F, id) {
  const p = (F.dc ?? []).find(x => x.i === id)
  if (!p || p.sc >= 2 || (F.sp ?? 0) <= 0) return false
  F.sp--; p.sc++
  return true
}
// scouting points: two a month through the season (handed out as the days pass), three more in the spring: about
// fifteen a year, seven full reports. They're for that year's class: once the draft is over, SCOUT_CARRY at most
// carry to the next one (a staff's notes on the underclassmen who stayed in school), the rest are gone. (SCOUT_MAX: a
// season's reports with the carry, the most a staff can hold; a save from before the limit comes down to it.)
export const SCOUT_CARRY = 2, SCOUT_MAX = 20
// (a recruiter's staff: a point more each month, coach.js recruits)
export function scoutTick(F, was, now) { const m = d => Math.floor(d / 30); if (m(now) > m(was)) F.sp = Math.min(SCOUT_MAX, (F.sp ?? 0) + 2 + (recruits(F) ? 1 : 0)) }
export const scoutSpring = F => { F.sp = Math.min(SCOUT_MAX, (F.sp ?? 0) + 3) }
export const starProspect = (F, id) => { F.board = (F.board ?? []).includes(id) ? F.board.filter(x => x !== id) : [...(F.board ?? []), id] }

// ── The lottery ──────────────────────────────────────────────────────────────
// The 2019 system (through the 2026 draft): the 14 teams out of the playoffs, 1,000 combinations from 140 down to 5,
// four picks drawn, the rest by record. A tie in the standings is broken by a drawing, and the tied teams split
// their combinations evenly (the drawing's winner takes the odd one).
export const ODDS = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5]
// The 3-2-1 lottery (the Board of Governors, May 28, 2026; the 2027, 2028 and 2029 drafts, and here every draft
// after until the league says otherwise): 16 teams and 37 balls. The ten teams that missed the play-in get three
// balls each, except the three worst records, "draft relegated" to two; the No. 9 and No. 10 play-in seeds two
// each; the losers of the 7-8 games one each (even the one who then wins the No. 8 seed). All 16 picks are drawn;
// a relegated team falls no further than No. 12. No team's own pick goes first in two straight drafts, or top five
// in three straight. A tie at the relegation line is broken by a drawing.
// (owner 12-02, after a No. 2 fell to No. 10 two years running: the real lottery, the 2019 system, every year; a team
// can fall at most four spots, so No. 2 lands no lower than No. 6. The 3-2-1 stays written below and is never run)
export const LOT321_FROM = Infinity
export const BALLS = { out: 3, rel: 2, pi910: 2, pi78: 1 }
// the draft order for F.year + 1: { y, sys, order: [team for slot 1..30], lottery: [{ s, from, to, odds, balls?, rel? }], r2: [...],
//   balls (the 3-2-1's balls in the drum; the 2019 system's 1,000 combinations), drawn (the picks drawn: 16 or 4) }
export function runLottery(F) {
  const R = records(F)
  const y = F.year + 1
  const Ro = rngOf(`${F.seed}-lottery-${y}`)
  // worst first; a tie broken by a drawing (the league's coin flip)
  const flip = Object.fromEntries(SHORTS.map(s => [s, Ro.u()]))
  const worst = SHORTS.slice().sort((a, b) => pct(R[a]) - pct(R[b]) || flip[a] - flip[b])
  const hist = (F.lotH ??= {})
  const last = (s, k) => (hist[s] ?? []).filter(([yy]) => yy >= y - k && yy < y)
  let order, lottery
  if (y >= LOT321_FROM && F.po?.pi && F.po?.seeds) {
    const P = F.po, ball = {}, rel = new Set()
    const top6 = new Set(['E', 'W'].flatMap(c => P.seeds[c].slice(0, 6)))
    const w78 = new Set(['E', 'W'].map(c => P.pi[c]?.w78))
    const pi910 = new Set(['E', 'W'].flatMap(c => P.seeds[c].slice(8, 10)))
    const l78 = new Set(['E', 'W'].map(c => P.pi[c]?.l78))
    const out = worst.filter(s => !top6.has(s) && !w78.has(s) && !pi910.has(s) && !l78.has(s))
    for (const s of out) ball[s] = BALLS.out
    for (const s of out.slice(0, 3)) { ball[s] = BALLS.rel; rel.add(s) }
    for (const s of pi910) ball[s] = BALLS.pi910
    for (const s of l78) ball[s] = BALLS.pi78
    const lot = worst.filter(s => ball[s] != null)
    const total = lot.reduce((a, s) => a + ball[s], 0)
    // the draw: one pick at a time from the balls left; a relegated team still out when the picks to 12 run short
    // of them is drawn among themselves; a team barred from a pick (two straight No. 1s, three straight top fives)
    // sits that draw out
    const left = lot.slice(), won = []
    const barred = (s, n) => (n === 1 && last(s, 1).some(([, k]) => k === 1)) || (n <= 5 && last(s, 2).filter(([, k]) => k <= 5).length >= 2)
    for (let n = 1; n <= lot.length; n++) {
      const relLeft = left.filter(s => rel.has(s))
      let pool = n <= 12 && relLeft.length >= 13 - n ? relLeft : left
      const ok = pool.filter(s => !barred(s, n))
      if (ok.length) pool = ok
      const j = Ro.wpick(pool.map(s => ball[s]))
      const s = pool[j]
      won.push(s); left.splice(left.indexOf(s), 1)
    }
    const rest = worst.filter(s => ball[s] == null)
    order = [...won, ...rest]
    lottery = won.map((s, k) => ({ s, from: lot.indexOf(s) + 1, to: k + 1, odds: Math.round(ball[s] / total * 1000) / 10, balls: ball[s], ...(rel.has(s) && { rel: 1 }) }))
    F.lot = { y, sys: '321', order, r2: worst.slice(), lottery, balls: total, drawn: lottery.length }
  } else {
    const playoff = new Set(Object.values(F.po?.final ?? {}).flat())
    const lot = worst.filter(s => !playoff.has(s)).slice(0, 14)
    // tied records split their slots' combinations evenly; the drawing's winner (flip order) takes the odd one
    const odds = lot.map((s, k) => ODDS[k])
    for (let k = 0; k < lot.length;) {
      let j = k
      while (j + 1 < lot.length && pct(R[lot[j + 1]]) === pct(R[lot[k]])) j++
      if (j > k) {
        const sum = odds.slice(k, j + 1).reduce((a, b) => a + b, 0), n = j - k + 1, each = Math.floor(sum / n)
        for (let m = k; m <= j; m++) odds[m] = each + (m - k < sum - each * n ? 1 : 0)
      }
      k = j + 1
    }
    const left = lot.slice(), won = []
    for (let k = 0; k < 4; k++) {
      const j = Ro.wpick(left.map(s => odds[lot.indexOf(s)]))
      won.push(left[j]); left.splice(j, 1)
    }
    const top14 = [...won, ...left]
    // (picks 15 to 30: everyone else, worst record first)
    order = [...top14, ...worst.filter(s => !lot.includes(s))]
    lottery = top14.map((s, k) => ({ s, from: lot.indexOf(s) + 1, to: k + 1, odds: odds[lot.indexOf(s)] / 10 }))
    F.lot = { y, sys: '2019', order, r2: worst.slice(), lottery, balls: 1000, drawn: 4 }
  }
  const r2 = F.lot.r2
  // each team's own pick's slot, for the rules on straight top picks (the last three drafts)
  for (const x of lottery) hist[x.s] = [...(hist[x.s] ?? []).filter(([yy]) => yy > y - 3), [y, x.to]]
  for (const s of Object.keys(hist)) if (!lottery.some(x => x.s === s)) hist[s] = hist[s].filter(([yy]) => yy > y - 3)
  // the picks: a number on each, protections settled
  const mine = F.picks.filter(p => p.y === y)
  for (const p of mine) {
    const slot = (p.r === 1 ? order : r2).indexOf(p.o) + 1
    p.n = p.r === 1 ? slot : 30 + slot
  }
  for (const p of mine) {
    const slot = p.r === 1 ? p.n : p.n - 30
    if (p.r === 1 && p.pr && slot <= p.pr.top && p.t !== p.o) {
      // protected: it stays home; the debt rolls to the original team's next first it owns, one step looser (the
      // protection halved the first time it rolls, gone the second: top-10, then top-5, then unprotected)
      const owed = p.t, top = p.pr.top
      p.t = p.o
      const nx = F.picks.filter(q => q.y > y && q.r === 1 && q.o === p.o && q.t === p.o).sort((a, b) => a.y - b.y)[0]
      const nTop = p.pr.rl ? 0 : Math.floor(top / 2)
      let owe = ''
      if (nx) {
        nx.t = owed
        nx.pr = nTop >= 1 ? { top: nTop, rl: 1 } : null
        owe = `The ${nick(owed)} are owed their ${nx.y} first, ${nTop >= 1 ? `top-${nTop} protected` : 'unprotected'}`
      } else {
        // (no first of its own left to send: the debt becomes its next two seconds, as the league's deals write it)
        const sec = F.picks.filter(q => q.y > y && q.r === 2 && q.o === p.o && q.t === p.o).sort((a, b) => a.y - b.y).slice(0, 2)
        for (const q of sec) q.t = owed
        owe = sec.length ? `The ${nick(owed)} get their ${sec.map(q => q.y).join(' and ')} second-round picks instead` : ''
      }
      addNews(F, { k: 'pick', tag: 'PROTECTED', s: p.o, text: `The ${nick(p.o)} keep the No. ${slot} pick; it was top-${top} protected.${owe ? ` ${owe}` : ''}` })
      p.pr = null
    }
  }
  // a swap: the holder of the right (its pick carries sw.with) takes the better of the two, whoever owns the other
  // pick now (the swap goes with it when it's traded)
  for (const p of mine) {
    if (p.sw?.with) {
      const q = mine.find(x => x.r === p.r && x.o === p.sw.with)
      if (q && q.n < p.n) { const t = p.t; p.t = q.t; q.t = t }
    }
  }
  for (const p of mine) delete p.sw
  return F.lot
}
export const draftOrder = F => F.picks.filter(p => p.y === F.year + 1).sort((a, b) => a.n - b.n)

// ── Draft night ──────────────────────────────────────────────────────────────
// F.dn: { at: index of the pick on the clock (0..59), made: [{ n, r, t, i }] }
export function openDraft(F) { F.dn = { at: 0, made: [] }; return F.dn }
export const onClock = F => (F.dn && F.dn.at < 60 ? draftOrder(F)[F.dn.at] : null)
export const available = F => (F.dc ?? []).filter(p => !p.dt)
// the CPU's pick: the best man on its board (its own read of each, the consensus plus its scouts' noise), leaning
// toward what the roster lacks: a spot with fewer than two or three men, a frontcourt or backcourt already full (a
// team with seven bigs doesn't take another big unless he's clearly the best man left). The lean is a few points of
// board value: it decides between men close together, never passes a far better prospect.
function cpuPick(F, s) {
  const R = rngOf(`${F.seed}-dn-${F.year}-${s}-${F.dn.at}`)
  const have = F.teams[s].r.filter(p => !p.tw)
  const bigs = have.filter(p => p.g === 'big').length, n = Math.max(1, have.length)
  const need = sp => {
    const at = have.filter(p => p.p === sp).length
    const big = sp === 'PF' || sp === 'C'
    // (a roster's frontcourt is about six of fifteen)
    const share = big ? bigs / n - 6 / 15 : (n - bigs) / n - 9 / 15
    return 1.6 * Math.max(0, 2.5 - at) - 1.2 * Math.max(0, at - 3) - 9 * Math.max(0, share)
  }
  let best = null, bv = -1e9
  for (const p of available(F).slice(0, 30)) {
    // (its scouts know a little more than the consensus, not what nobody can see: a bust looks like a top pick)
    const v = (p.seen * 0.9 + p.pk * 0.1) + p.o * 0.25 + need(p.p) + R.n() * 1.6
    if (v > bv) { bv = v; best = p }
  }
  return best
}
// a second-rounder's deal: about two in three go two-way (the late picks, and the reaches in the 30s); an early
// second-rounder the board rated a first-round talent gets a standard deal (the cap engine's rookieDeal decides
// the money and whether the roster has room)
export const twoWayPick = (n, p) => n > 30 && (n > 41 || (p?.rank ?? 99) > 40)
export function makePick(F, id) {
  const pk = onClock(F)
  if (!pk) return null
  const p = id != null ? available(F).find(x => x.i === id) : cpuPick(F, pk.t)
  if (!p) return null
  p.dt = pk.t
  p.dr = [pk.y, pk.r, pk.n, pk.t]
  p.rk = F.year + 1
  F.dn.made.push({ n: pk.n, r: pk.r, t: pk.t, i: p.i, o: pk.o, ...(twoWayPick(pk.n, p) && { tw: 1 }) })
  F.dn.at++
  return { pick: pk, man: p }
}
// sim to the GM's next pick (or the end); returns the picks made
export function draftTo(F, { stopMine = true } = {}) {
  const made = []
  while (onClock(F)) {
    const pk = onClock(F)
    if (stopMine && pk.t === F.team) break
    made.push(makePick(F))
  }
  return made
}
// the draft done: the men to their teams on rookie deals (firsts the scale; a second-rounder a standard deal or
// two-way), the undrafted onto the street
export function closeDraft(F) {
  const made = F.dn?.made ?? []
  for (const m of made) {
    const p = F.dc.find(x => x.i === m.i)
    if (!p) continue
    // (a save from before used picks came off the market: a pick traded after it was made carries its man's rights
    // to the team that holds it now, so the GM who dealt for it gets the player, not nothing)
    const hold = F.picks.find(k => k.y === F.year + 1 && k.n === m.n)
    if (hold && hold.t !== m.t && F.teams[hold.t]) { m.t = hold.t; p.dt = hold.t; if (p.dr) p.dr[3] = hold.t }
    const t = F.teams[m.t]
    const keep = rookieOf(p)
    t.r.push(keep)
    // (his deal: the scale for a first-rounder; a second-rounder a standard deal or two-way, the cap engine's call;
    // m.tw says the team means to sign him two-way, and a second-rounder without it gets a standard deal if there's room)
    X.rookieDeal(F, keep, { n: m.n, r: m.r, ...(m.r === 2 && { tw: !!m.tw }) })
  }
  // (a number on every draftee's back: one free on his team)
  for (const s of new Set(made.map(m => m.t))) fixNumbers(F, s)
  F.drafts = { ...(F.drafts ?? {}), [F.year + 1]: made.map(m => ({ ...m, n2: F.dc.find(x => x.i === m.i)?.n })) }
  const top = made.slice(0, 3).map(m => `${m.n}. ${nick(m.t)}: ${F.dc.find(x => x.i === m.i)?.n}`)
  addNews(F, { k: 'draft', tag: 'DRAFT', text: `The ${F.year + 1} draft: ${top.join(', ')}` })
  // the undrafted: onto the street as free agents (summer league, Exhibit 10s, two-way deals: ud = the draft he
  // went undrafted in). The best of them get looks; the rest leave with the street's cut at camp.
  const taken = new Set(made.map(m => m.i))
  const und = F.dc.filter(p => !taken.has(p.i)).map(p => ({ ...rookieOf(p), ys: -1, ud: F.year + 1 }))   // (ys -1: the summer's year brings him to 0, a rookie)
  F.fa = [...(F.fa ?? []), ...und]
  F.dc = []
  F.dn = null
  // (the reports not spent on this class: a couple carry over, the rest expire)
  F.sp = Math.min(F.sp ?? 0, SCOUT_CARRY)
}
// a prospect as a man: the board's fields off, a year younger (the summer's ageLeague makes it his rookie-season age)
function rookieOf(p) {
  const keep = { ...p }
  for (const k of ['seen', 'w', 'sc', 'rank', 'dt', 'tg', 'yr', 'gen']) delete keep[k]
  keep.ys = 0
  keep.ag = p.ag - 1
  // (never without a school or a club: a class from an older save, or a man made without one)
  if (!keep.c) keep.c = schoolOf(keep)
  return keep
}
// the drafts kept: the last three in full; older ones as [pick, team, id, name] rows (the history page's): the first
// round, and the second-rounders who made something of it (80+ now, or a career the retired list keeps)
export function pruneDrafts(F) {
  const good = new Set([...Object.values(F.teams).flatMap(T => T.r), ...(F.fa ?? [])].filter(p => p.o >= 80).map(p => p.i))
  for (const r of F.retired ?? []) if (r.k || (r.o ?? 0) >= 80) good.add(r.i)
  F.drafts = Object.fromEntries(Object.entries(F.drafts ?? {}).map(([y, L]) => [y, +y > F.year - 3 ? L
    : L.filter(m => (Array.isArray(m) ? m[0] : m.n) <= 30 || good.has(Array.isArray(m) ? m[2] : m.i)).map(m => (Array.isArray(m) ? m : [m.n, m.t, m.i, m.n2 ?? null]))]))
}
// The chances behind a 2019-system lottery, worked out exactly (every order the four drawings can come out in, each
// team's combinations as this lottery gave them, ties split): spot[from - 1][to - 1] = the chance the team that
// went in at `from` comes out at `to`. (So the screen can say how long the odds of a jump were; the 3-2-1 draws
// every pick and has no table here: null.)
const SLOT_ODDS = new Map()
export function slotOdds(L) {
  if (!L?.lottery?.length || L.sys === '321') return null
  const w = L.lottery.slice().sort((a, b) => a.from - b.from).map(x => Math.round(x.odds * 10))
  const key = w.join(',')
  if (SLOT_ODDS.has(key)) return SLOT_ODDS.get(key)
  const n = w.length, D = Math.min(L.drawn ?? 4, n)
  const P = Array.from({ length: n }, () => Array(n).fill(0))
  const used = Array(n).fill(false), won = []
  const go = (k, pr, tot) => {
    if (k === D) {
      // (the drawn picks, then the rest by record, in the order they went in)
      won.forEach((j, m) => { P[j][m] += pr })
      let at = D
      for (let j = 0; j < n; j++) if (!used[j]) P[j][at++] += pr
      return
    }
    for (let j = 0; j < n; j++) {
      if (used[j] || !w[j]) continue
      used[j] = true; won.push(j); go(k + 1, pr * w[j] / tot, tot - w[j]); won.pop(); used[j] = false
    }
  }
  go(0, 1, w.reduce((a, b) => a + b, 0))
  SLOT_ODDS.set(key, P)
  return P
}
const ORD = n => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const pctText = v => (v >= 0.01 ? `${(v * 100).toFixed(1)}%` : v > 0 ? `${(v * 100).toFixed(2)}%` : '0%')
// the drawing in a line a team: who jumped into the top four and how long the odds were (the 2019 system), the
// worst record's fall; [{ s, text, up }]
export function lotteryLines(L) {
  const P = slotOdds(L)
  if (!L?.lottery) return []
  const out = []
  for (const x of L.lottery.filter(x => x.to < x.from).sort((a, b) => a.to - b.to)) {
    const p = P?.[x.from - 1]?.[x.to - 1]
    out.push({ s: x.s, up: 1, text: `The ${nick(x.s)} jumped from ${ORD(x.from)} to No. ${x.to}${p != null ? ` (a ${pctText(p)} chance)` : ''}` })
  }
  const w = L.lottery.find(x => x.from === 1)
  if (w && w.to > 1 && w.to > (L.drawn ?? 4)) out.push({ s: w.s, text: `The ${nick(w.s)}, with the worst record, fell to No. ${w.to}${P ? ` (a ${pctText(P[0][w.to - 1])} chance)` : ''}` })
  return out
}
export const lotteryText = L => lotteryLines(L).map(x => x.text)
export { leagueOrder }

// ── SANDBOX: a build into the class (2026-11-25, football's switch for basketball: League rules > Sandbox) ──
// The GM builds a man on the build page and he joins this year's class as a prospect like any other: his ratings the
// build's, 20 years old, the board reading his ceiling a few points above what he is (scouts see what's there; he
// can still grow, the way any 20-year-old does). Any team can draft him; he's a draft pick, not one of the GM's own
// builds (sb: 1 marks him on the board). Open until the draft's first pick: canSandbox.
//   F.sbp = { pos, spot, build, types }: a build back from the build page, waiting for his name (the draft screen)
export const canSandbox = F => !!F?.sandbox && (F.phase !== 'off' || ['awards', 'lottery'].includes(F.off?.step) || (F.off?.step === 'draft' && !(F.dn?.at > 0)))
export function addSandboxProspect(F, { pos, spot, build, name }) {
  if (!canSandbox(F) || !build || !String(name ?? '').trim()) return null
  const g = pos === 'big' ? 'big' : 'guard'
  const a = attrsOfBuild(g, build)
  const sp = spot && groupOfSpot(spot) === g ? spot : buildSpot(g, a)
  const o = ovrOfAttrs(g, a)
  const pk = clamp(o, 99, o + 5)
  const p = { i: F.nid++, n: String(name).trim(), p: sp, g, o, a, ag: 20, pk, ht: BHT[sp], wt: BWT[sp], yr: 2, seen: pk, w: 2, sc: 0, sb: 1 }
  p.c = schoolOf(p)
  p.tg = tagOf(p)
  F.dc = [...(F.dc ?? []), p].sort((x, y) => (y.seen + y.o * 0.25) - (x.seen + x.o * 0.25))
  F.dc.forEach((x, k) => { x.rank = k + 1 })
  delete F.sbp
  addNews(F, { k: 'draft', tag: 'DRAFT', s: F.team, text: `${p.n}, a ${p.p} rated ${p.o}, enters the ${F.year + 1} NBA Draft` })
  return p
}
