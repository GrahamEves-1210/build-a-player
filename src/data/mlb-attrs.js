// Batter and pitcher traits for baseball (the fourth sport). Same shape as data/nba-attrs.js and data/soccer-attrs.js.
// Grades use the shared 0-11 scale (F=0, D=1, C-=2, C=3, C+=4, B-=5, B=6, B+=7, A-=8, A=9, A+=10, S=11), integer attrs.
// Nine traits a position (the owner, 2026-11-28: The Show-inspired, nine each; ten can come back: a batter row still
// carries `gap` and a pitcher row `splitter`, unused, so either is one line here to bring back).
//
//   BATTER  (position 'bat')  Hitting: contact, power, eye, avoidK   Athletic: speed, fielding, arm
//                             Mental: baserunning, clutch
//   PITCHER (position 'pit')  Stuff: velocity, fastball   Pitches: slider, curveball, changeup, cutter
//                             Command: control   Body & Mind: stamina, composure
//
// A pitch (slider, curveball, changeup, cutter) is graded only for a pitcher who throws it: one he doesn't throw (under
// about 4% of his pitches) is null. A null pitch is not his to give: the spins never offer it, the tables show a dash,
// the sim leaves it out of his mix (lib: pitchMix below).
//
// What each grade measures (the rubric behind the numbers is at the top of mlb-batters.js / mlb-pitchers.js):
//   contact      AVG and xBA, whiff rate, zone contact           velocity   his hardest fastball's average mph
//   power        ISO, barrel rate, HR rate                       fastball   four-seam / sinker / two-seam: shape and run value
//   eye          walk rate, chase rate (Discipline)              slider     slider, sweeper, slurve: run value and whiffs
//   avoidK       strikeout rate (Vision)                         curveball  curveball, knuckle curve
//   speed        Statcast sprint speed                           changeup   changeup or splitter (forkball): his best one
//   baserunning  baserunning runs (BsR), steals and SB%          cutter     cutter
//   fielding     OAA / fielding run value (catchers: framing,    control    walk rate, zone rate
//                blocking, throwing)                             stamina    innings per start, innings
//   arm          Statcast arm strength (catchers: pop time)      composure  high-leverage and postseason results
//   clutch       WPA, RISP and late-and-close, postseason
export const MLB_ATTR = {
  contact: { label: 'Contact', shortLabel: 'CON', category: 'hitting', hex: '#34d399' },
  power: { label: 'Power', shortLabel: 'POW', category: 'hitting', hex: '#f87171' },
  eye: { label: 'Discipline', shortLabel: 'DIS', category: 'hitting', hex: '#60a5fa' },
  avoidK: { label: 'Vision', shortLabel: 'VIS', category: 'hitting', hex: '#a78bfa' },
  gap: { label: 'Gap Power', shortLabel: 'GAP', category: 'hitting', hex: '#fb7185' },   // (unused while batters have nine)
  speed: { label: 'Speed', shortLabel: 'SPD', category: 'athletic', hex: '#fb923c' },
  baserunning: { label: 'Baserunning', shortLabel: 'BSR', category: 'mental', hex: '#38bdf8' },
  fielding: { label: 'Fielding', shortLabel: 'FLD', category: 'athletic', hex: '#4ade80' },
  arm: { label: 'Arm', shortLabel: 'ARM', category: 'athletic', hex: '#fdba74' },
  clutch: { label: 'Clutch', shortLabel: 'CLU', category: 'mental', hex: '#818cf8' },

  velocity: { label: 'Velocity', shortLabel: 'VEL', category: 'stuff', hex: '#f87171' },
  fastball: { label: 'Fastball', shortLabel: 'FB', category: 'stuff', hex: '#fb7185' },
  slider: { label: 'Slider', shortLabel: 'SL', category: 'pitches', hex: '#a78bfa' },
  curveball: { label: 'Curveball', shortLabel: 'CB', category: 'pitches', hex: '#c084fc' },
  changeup: { label: 'Changeup', shortLabel: 'CH', category: 'pitches', hex: '#34d399' },
  cutter: { label: 'Cutter', shortLabel: 'CUT', category: 'pitches', hex: '#2dd4bf' },
  splitter: { label: 'Splitter', shortLabel: 'SPL', category: 'pitches', hex: '#a3e635' },   // (unused: folded into changeup)
  control: { label: 'Control', shortLabel: 'CTL', category: 'command', hex: '#60a5fa' },
  stamina: { label: 'Stamina', shortLabel: 'STA', category: 'body', hex: '#fb923c' },
  composure: { label: 'Composure', shortLabel: 'CMP', category: 'body', hex: '#818cf8' },
}

export const BAT_TYPES = ['contact', 'power', 'eye', 'avoidK', 'speed', 'baserunning', 'fielding', 'arm', 'clutch']
export const PIT_TYPES = ['velocity', 'fastball', 'slider', 'curveball', 'changeup', 'cutter', 'control', 'stamina', 'composure']
// the pitches: graded only for the pitchers who throw them (null otherwise)
export const PITCH_TYPES = ['slider', 'curveball', 'changeup', 'cutter']
const PITCH_SET = new Set(PITCH_TYPES)
export const isPitchType = t => PITCH_SET.has(t)
// a player's grade at a trait, or null when he has none (a pitch he doesn't throw)
export const gradeAt = (attrs, t) => { const v = attrs?.[t]; return v == null || !Number.isFinite(Number(v)) ? null : Number(v) }
// can this player give this trait? (every batter trait and pitcher core trait: yes; a pitch: only if he throws it)
export const hasTrait = (p, t) => !isPitchType(t) || gradeAt(p?.attrs, t) != null
// his pitch mix: the grades of the pitches he throws, best first (get: trait -> grade or null)
export const pitchMix = get => PITCH_TYPES.map(t => get(t)).filter(v => v != null && Number.isFinite(Number(v))).map(Number).sort((a, b) => b - a)

export const BAT_CATEGORIES = [
  { id: 'hitting', label: 'Hitting', types: ['contact', 'power', 'eye', 'avoidK'] },
  { id: 'athletic', label: 'Athletic', types: ['speed', 'fielding', 'arm'] },
  { id: 'mental', label: 'Mental', types: ['baserunning', 'clutch'] },
]
export const PIT_CATEGORIES = [
  { id: 'stuff', label: 'Stuff', types: ['velocity', 'fastball'] },
  { id: 'pitches', label: 'Pitches', types: ['slider', 'curveball', 'changeup', 'cutter'] },
  { id: 'command', label: 'Command', types: ['control'] },
  { id: 'body', label: 'Body & Mind', types: ['stamina', 'composure'] },
]

// ── Saves from before the nine (2026-11-28) ─────────────────────────────────
// A batter's Gap Power is dropped. A pitcher's Movement is his Fastball, his Breaking Ball his Slider; Command,
// Ground Ball and Pitch IQ are dropped. A finished build has to stay finished (a career reads every trait), so a pitcher
// build gets a Curveball and a Cutter off his old breaking ball, two grades under it (his second and third pitches).
// Works on a build ({ trait: chip }), a ratings map ({ trait: grade }), a list of trait names, or anything that holds
// them (a career, a live season, a squad): every object with an old key is put right, all the way down.
const OLD_PIT = ['movement', 'breaking', 'command', 'groundball', 'pitchIQ']
const OLD_RENAME = { movement: 'fastball', breaking: 'slider', command: 'control', groundball: 'fastball', pitchIQ: 'control', gap: 'power' }
const OLD_FIELDS = new Set(['trait', 'slot', 'attr', 'type', 'durTrait'])
const isOldPitMap = o => ('movement' in o || 'breaking' in o || 'pitchIQ' in o || 'groundball' in o) && ('velocity' in o || 'control' in o || 'stamina' in o)
const isOldBatMap = o => 'gap' in o && ('contact' in o || 'power' in o) && !('velocity' in o)
const downTwo = c => (typeof c === 'number' ? Math.max(0, c - 2) : c && typeof c === 'object' && typeof c.val === 'number' ? { ...c, val: Math.max(0, c.val - 2) } : c)
function remapOld(o) {
  const out = {}
  if (isOldBatMap(o)) { for (const [k, v] of Object.entries(o)) if (k !== 'gap') out[k] = v; return out }
  for (const [k, v] of Object.entries(o)) {
    if (k === 'command' || k === 'groundball' || k === 'pitchIQ') continue
    const n = k === 'movement' ? 'fastball' : k === 'breaking' ? 'slider' : k
    out[n] = v && typeof v === 'object' && 'type' in v && OLD_RENAME[v.type] ? { ...v, type: n } : v
  }
  if (o.breaking != null) {
    for (const t of ['curveball', 'cutter']) if (!(t in out)) { const c = downTwo(o.breaking); out[t] = c && typeof c === 'object' && 'type' in c ? { ...c, type: t } : c }
  }
  return out
}
const renameOldList = a => {
  if (a.includes('velocity') && a.some(v => OLD_PIT.includes(v))) return PIT_TYPES.slice()
  if (a.includes('gap') && a.includes('contact')) return a.filter(v => v !== 'gap')
  return a
}
export function migrateBaseballKeys(x, depth = 0) {
  if (depth > 12 || x == null || typeof x !== 'object') return x
  if (Array.isArray(x)) { const a = renameOldList(x); const m = a.map(v => migrateBaseballKeys(v, depth + 1)); return a === x && m.every((v, i) => v === x[i]) ? x : m }
  const o = isOldPitMap(x) || isOldBatMap(x) ? remapOld(x) : x
  let changed = o !== x
  const next = {}
  for (const [k, v] of Object.entries(o)) {
    let n = v
    if (OLD_FIELDS.has(k) && typeof v === 'string' && v in OLD_RENAME && (v !== 'gap' || 'qbFull' in o || 'qb' in o)) n = OLD_RENAME[v]
    else if (v && typeof v === 'object') n = migrateBaseballKeys(v, depth + 1)
    if (n !== v) changed = true
    next[k] = n
  }
  return changed ? next : x
}
// a ratings array in the old ten-trait order (a squad's roster snapshot) in today's order
const OLD_ORDER = { bat: ['contact', 'power', 'eye', 'avoidK', 'gap', 'speed', 'baserunning', 'fielding', 'arm', 'clutch'], pit: ['velocity', 'movement', 'breaking', 'changeup', 'control', 'command', 'stamina', 'groundball', 'composure', 'pitchIQ'] }
export function migrateBaseballArray(pos, a) {
  const P = pos === 'pit' ? 'pit' : 'bat'
  if (!Array.isArray(a) || a.length !== OLD_ORDER[P].length) return a
  const m = migrateBaseballKeys(Object.fromEntries(OLD_ORDER[P].map((k, i) => [k, a[i]])))
  return MLB_TYPES[P].map(k => m[k] ?? null)
}
export const hasOldBaseballKeys = x => { try { const s = JSON.stringify(x); return /"(movement|breaking|groundball|pitchIQ)"/.test(s) || (/"gap"/.test(s) && /"contact"/.test(s)) } catch { return false } }

// by build position ('bat' | 'pit'), the way basketball keys guard / big
export const MLB_TYPES = { bat: BAT_TYPES, pit: PIT_TYPES }
export const MLB_CATEGORIES = { bat: BAT_CATEGORIES, pit: PIT_CATEGORIES }
export const MLB_POSITIONS = [
  { id: 'bat', label: 'BATTER' },
  { id: 'pit', label: 'PITCHER' },
]
// the real roles on the wheel and the report card
export const BAT_ROLES = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH']
export const PIT_ROLES = ['SP', 'RP', 'CL']
export const MLB_ROLES = { bat: BAT_ROLES, pit: PIT_ROLES }

// Career: physical traits a player can train, and the trait durability comes from
// (a batter's legs; a pitcher's arm: stamina carries the Tommy John risk).
export const MLB_TRAINABLE = { bat: ['speed', 'arm'], pit: ['velocity', 'stamina'] }
export const MLB_DURABILITY_TRAIT = { bat: 'speed', pit: 'stamina' }

// the pools, like football and basketball
export const MLB_POOLS = [
  { key: 'current', label: 'CURRENT' },
  { key: 'alltime', label: 'ALL-TIME' },
]
