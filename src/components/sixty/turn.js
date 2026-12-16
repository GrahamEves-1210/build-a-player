// SIXTY FEET's turn, in words and numbers for the screen (pure: no DOM). The reveal's lines, the why, the nearest
// zone spot for a hitter's look, and the scouting book both players build from the reveals.
import { MLB_ATTR } from '../../data/mlb-attrs.js'
import { CELLS, FAMILIAR } from '../../lib/sixty/tune.js'
import { PITCH_LOOK } from './look.js'

const ORD = ['1ST', '2ND', '3RD']
export const ord = n => `${n}${['TH', 'ST', 'ND', 'RD'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'TH'}`
export const halfLabel = (half, inning) => `${half ? 'BOT' : 'TOP'} ${ord(inning)}`

// the outcome in one line, the way the booth calls it
export function outcomeLine(res, before, after) {
  if (!res) return ''
  const ended = after && before && after.pa > before.pa
  const cnt = after && !ended ? `, ${after.count.b}-${after.count.s}` : ''
  const steal = res.steal ? (res.steal.safe ? `, STOLE ${ORD[(res.steal.from ?? 0) + 1] ?? 'A BASE'}` : ', CAUGHT STEALING') : ''
  switch (res.kind) {
    case 'ibb': return 'INTENTIONAL WALK'
    case 'ball': return (ended ? 'BALL FOUR' : `BALL${cnt}`) + steal
    case 'strike': return (ended ? 'STRIKEOUT LOOKING' : `CALLED STRIKE${cnt}`) + steal
    case 'whiff': return (ended ? 'STRIKEOUT SWINGING' : `SWINGING STRIKE${cnt}`) + steal
    case 'foul': return `FOUL${cnt}`
    case 'play': {
      const p = res.play ?? {}, runs = p.runs ?? 0
      const word = p.kind === 'HR' ? (runs >= 4 ? 'GRAND SLAM' : runs > 1 ? `${runs}-RUN HOMER` : 'SOLO HOMER') : (p.word ?? 'IN PLAY')
      return p.kind === 'HR' ? word : `${word}${runs ? `, ${runs} ${runs === 1 ? 'RUN' : 'RUNS'} IN` : ''}`
    }
    default: return ''
  }
}
// for the at-bat log: a short word and how it went for the hitter
export function logWord(res, before, after) {
  const ended = after && before && after.pa > before.pa
  switch (res?.kind) {
    case 'ball': return [ended ? 'WALK' : 'BALL', 'good']
    case 'ibb': return ['WALK', 'good']
    case 'strike': return [ended ? 'K LOOKING' : 'STRIKE', 'bad']
    case 'whiff': return [ended ? 'K SWINGING' : 'WHIFF', 'bad']
    case 'foul': return ['FOUL', null]
    case 'play': return [res.play?.kind === 'HR' ? 'HOME RUN' : res.play?.word ?? 'IN PLAY', res.play?.out ? 'bad' : 'good']
    default: return ['', null]
  }
}
// why it went that way: the rating that showed (resolve.js note), in the booth's few words
const WHY = {
  'GOOD EYE': 'LAID OFF', 'MISSED HIS SPOT': 'MISSED THE SPOT', 'CAUGHT LOOKING': 'FROZE HIM', PAINTED: 'ON THE BLACK',
  'FROZE HIM': 'FROZE HIM', CHASED: 'GOT THE CHASE', FOOLED: 'FOOLED HIM', 'BLEW IT BY HIM': 'TOO MUCH HEAT',
  'SWUNG THROUGH': 'MISSED THE BAT', 'STAYED ALIVE': 'FOUGHT IT OFF', 'SAT ON IT': 'SQUARED IT UP', BARRELED: 'SQUARED IT UP',
  JAMMED: 'JAMMED HIM', LOCATED: 'HIT HIS SPOT', 'GOT A PIECE': 'GOT A PIECE',
}
export function whyOf(note, verdict, res) {
  if (!note) return null
  const label = PITCH_LOOK[note.trait]?.name ?? (MLB_ATTR[note.trait]?.label ?? note.trait).toUpperCase()
  const text = res?.play?.kind === 'HR' && note.trait === 'power' ? 'DROVE IT' : WHY[verdict] ?? null
  return { label, grade: note.grade, text }
}

// a hitter's look must be one of the nine: a card dropped off the plate looks at the nearest edge of the zone
const NEAR_CELL = { up: 'c1', down: 'c7' }
export function lookCell(spot, hand) {
  if (CELLS.includes(spot)) return spot
  if (NEAR_CELL[spot]) return NEAR_CELL[spot]
  // in / away by the hitter's hand: a right-handed hitter's inside is the third-base side (x < 0: the left column)
  const inLeft = hand > 0
  const side = spot.endsWith('in') ? (inLeft ? 0 : 2) : (inLeft ? 2 : 0)
  const row = spot.startsWith('up') ? 0 : spot.startsWith('down') ? 2 : 1
  return CELLS[row * 3 + side]
}

// The scouting book: everything both players have seen, the same on both screens (every pick is public once revealed)
//   pitches: [{ pn, pa, pit, bat, type, to, n (in its at-bat) }], looks: [{ pa, bat, pit, cell, sit, n }],
//   by: { [pitSeat]: { [type]: { whiff, hit, hr, k } } }
export const newBook = () => ({ pitches: [], looks: [], by: [{}, {}] })
export function bookResult(book, m, before) {
  const res = m.res, call = m.call ?? {}, pit = before ? 1 - batOf(before) : 0, bat = before ? batOf(before) : 1
  const type = res.path?.type ?? call.pit?.pitch
  if (!type || res.kind === 'ibb') return book
  const n = book.pitches.filter(p => p.pa === before.pa).length + 1
  book.pitches.push({ pn: res.pn, pa: before.pa, pit, bat, type, to: res.to ?? res.path?.to, n })
  if (call.bat?.swing === 'guess' && call.bat.look) book.looks.push({ pa: before.pa, bat, pit, cell: call.bat.look, sit: call.bat.sit, n })
  const o = (book.by[pit][type] ??= { whiff: 0, hit: 0, hr: 0, k: 0 })
  if (res.kind === 'whiff') o.whiff++
  if (res.kind === 'play' && !res.play?.out) { o.hit++; if (res.play?.kind === 'HR') o.hr++ }
  return book
}
const batOf = s => (s.half === 0 ? 1 - s.home : s.home)
// how a pitch has done today, in a word or two for its card
export function statWord(o) {
  if (!o) return null
  if (o.hr) return o.hr === 1 ? '1 HOMER' : `${o.hr} HOMERS`
  if (o.hit >= 2 && o.hit > o.whiff) return `${o.hit} HITS`
  if (o.whiff) return o.whiff === 1 ? '1 WHIFF' : `${o.whiff} WHIFFS`
  if (o.hit) return '1 HIT'
  return null
}
export const wornOf = used => (used ?? 0) > FAMILIAR.free
