// Final Drive's play-by-play: what the booth says about each snap. Team 0's quarterback is the player's build,
// named by the player's username (or Guest); the backs and receivers are the real ones from that game.
import { TEAMS } from '../../data/nfl-teams'
import { CALL } from './engine'

// a team by its place ("Tampa Bay"); the two cities with two teams by the nickname
const SHARED = new Set(['NYG', 'NYJ', 'LAR', 'LAC'])
const BY = Object.fromEntries(TEAMS.map(t => [t.short, t]))
export const teamName = ab => { const t = BY[ab]; if (!t) return ab; const parts = t.name.split(' '); const nick = parts.pop(); return SHARED.has(ab) ? nick : parts.join(' ') }
export const teamColor = ab => BY[ab]?.color ?? '#3a4048'
export const teamColor2 = ab => BY[ab]?.color2 ?? '#1b1f24'

export const clockText = t => { const s = Math.max(0, Math.ceil(t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
export const ordinal = n => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`)
// the ball's spot the way the booth says it: "TB 43", "CAR 36", midfield (posAb has the ball)
export function spotText(yl, posAb, otherAb) {
  const y = Math.round(yl)
  if (y === 50) return 'midfield'
  return y > 50 ? `${posAb} ${100 - y}` : `${otherAb} ${y}`
}
export const downText = s => (s.phase === 'try2' ? 'Two-point try' : `${ordinal(s.down)} & ${s.ytg >= s.yl ? 'goal' : s.ytg}`)

const ROUTE_AT = { go: 'down the sideline', post: 'on the post', corner: 'on the corner route', seam: 'up the seam', wheel: 'on the wheel route', dig: 'on the dig', cross: 'on the crosser', comeback: 'on the comeback', out: 'on the quick out', slant: 'on the slant', hitch: 'on the hitch', stick: 'on the stick route', drag: 'on the drag', flat: 'in the flat', angle: 'on the angle route' }
const pickOne = (arr, k) => arr[Math.abs(k) % arr.length]
const yds = n => `${Math.abs(n)} yard${Math.abs(n) === 1 ? '' : 's'}`

// one snap's line. ctx: { qb, rb, rec: [{name}], me, opp }, ev: the engine's play event
export function playLine(e, ctx, k = 0) {
  const off = e.team === 0
  const T = off ? teamName(ctx.me) : teamName(ctx.opp)
  const qb = off ? ctx.qb : `The ${teamName(ctx.opp)} quarterback`
  const rb = off ? (ctx.rb || 'The back') : 'The back'
  const target = off ? (e.to || pickOne(ctx.rec.map(r => r.name), k)) : null
  const c = CALL[e.call]
  const td = e.td ? ' Touchdown.' : ''
  const first = e.first && !e.td ? ' and a first down' : ''
  const oob = e.oob && !e.td ? ', out of bounds' : ''
  if (e.kind === 'spike') return `${off ? ctx.qb : T} spikes it to stop the clock.`
  if (e.kind === 'kneel') return `${off ? ctx.qb : T} takes a knee.`
  const byD = e.by && !e.td && !e.oob ? e.by : null
  if (e.kind === 'sack') return `${qb} is sacked${e.by ? ` by ${e.by}` : ''} for a loss of ${Math.abs(e.y || 0)}${e.fumble ? '. The ball is out, and the defense has it' : ''}.${e.safety ? ' Safety.' : ''}`
  if (e.kind === 'scramble') {
    if (e.fumble) return `${qb} scrambles and loses the ball. The defense recovers.`
    return e.y > 0 ? `${qb} escapes the rush and runs for ${yds(e.y)}${first}${oob}.${td}` : `${qb} is chased out of the pocket and brought down ${e.y < 0 ? `for a loss of ${Math.abs(e.y)}` : 'at the line'}.`
  }
  if (e.kind === 'int') {
    if (e.tb) return `${qb}'s pass for ${target ?? 'the end zone'} is picked off in the end zone. Touchback.`
    return `${qb}'s pass is intercepted${e.by ? ` by ${e.by}` : ''}${target ? `, intended for ${target}` : ''}.${e.td === undefined && e.ret >= 20 ? ` A long return of ${e.ret}.` : ''}`
  }
  if (e.kind === 'pass') {
    if (e.two) return e.good ? `${qb} finds ${target ?? 'a receiver'} for the two-point try. Good.` : `The two-point pass falls incomplete.`
    if (!e.comp) {
      if (e.call === 'hail_mary') return `${qb} heaves it into the end zone. Batted down.`
      if (e.away) return `${qb} is under pressure and throws it away.`
      if (e.why === 'pbu') return `${qb} goes to ${target ?? 'his receiver'}. Broken up${e.by ? ` by ${e.by}` : ''}.`
      if (e.why === 'drop') return `${qb} hits ${target ?? 'his receiver'} in the hands, and it's dropped.`
      if (e.why === 'batted') return `${qb}'s pass is batted down${e.by ? ` by ${e.by}` : ''}.`
      if (e.why === 'tipped') return `${qb}'s throw for ${target ?? 'his receiver'} is tipped away${e.by ? ` by ${e.by}` : ''}.`
      if (e.why === 'over') return pickOne([`${qb} throws for ${target ?? 'his receiver'}: overthrown.`, `${qb} misses ${target ?? 'his receiver'}. Incomplete.`], k)
      return off ? pickOne([`${qb} throws for ${target}: incomplete.`, `${qb} looks for ${target}. The pass is broken up.`, `${qb} goes to ${target}. Knocked away.`], k) : pickOne([`${T}'s pass falls incomplete.`, `${T} throws deep: incomplete.`, `Pass broken up. Incomplete.`], k)
    }
    if (e.call === 'hail_mary') return `${qb} heaves it into the end zone... and ${target ?? 'a receiver'} comes down with it.${td}`
    if (e.fumble) return `${off ? `${qb} hits ${target}` : `${T} completes it`}, but the ball comes out after the catch. The defense recovers.`
    // where the booth puts it: the route he ran when there was one, the call's depth and side when not
    const where = (off && ROUTE_AT[e.rt]) || (e.cls === 'screen' ? 'on the screen' : e.cls === 'deep' ? (e.loc === 'middle' ? 'down the middle' : `down the ${e.loc === 'left' ? 'left' : 'right'} side`) : e.loc === 'middle' ? 'over the middle' : 'at the sideline')
    if (!off) return `${T} completes a pass ${where} for ${e.y >= 0 ? yds(e.y) : `a loss of ${Math.abs(e.y)}`}${first}${oob}.${td}`
    return e.y >= 0 ? `${qb} hits ${target} ${where} for ${yds(e.y)}${first}${oob}.${td}${byD && e.y >= 8 ? ` ${byD} makes the tackle.` : ''}` : `${qb} dumps it to ${target}, dropped for a loss of ${Math.abs(e.y)}.`
  }
  if (e.kind === 'run') {
    if (e.two) return e.good ? `${off ? (c?.cls === 'qb' || c?.cls === 'sneak' ? ctx.qb : rb) : T} gets in on the two-point try. Good.` : `The two-point run is stopped short.`
    const who = !off ? T : c?.cls === 'qb' || c?.cls === 'sneak' || e.call === 'trick_direct' ? (e.call === 'trick_direct' ? (ctx.rb || 'The back') : ctx.qb) : e.call === 'trick_reverse' ? (ctx.rec[0]?.name ?? 'The receiver') : rb
    if (e.fumble) return `${who} is hit and fumbles. The defense recovers.`
    if (e.safety) return `${who} is dropped in the end zone. Safety.`
    const how = e.call === 'qb_sneak' ? 'on the sneak' : e.call === 'qb_run' ? 'on the keeper' : e.call === 'trick_reverse' ? 'on the end-around' : e.call === 'trick_direct' ? 'on the direct snap' : c?.cls === 'outside' ? 'around the edge' : c?.cls === 'tackle' ? 'off tackle' : c?.cls === 'middle' ? 'up the middle' : 'inside'
    if (e.rpo === "run") return `${off ? ctx.qb : T} reads it and hands off. ${rb} runs ${e.y > 0 ? `for ${yds(e.y)}${first}` : e.y < 0 ? `into traffic, a loss of ${Math.abs(e.y)}` : 'into a crowd, no gain'}${oob}.${td}`
    if (e.y > 0) {
      if (e.call === 'qb_sneak') return `${who} pushes ahead on the sneak for ${yds(e.y)}${first}.${td}`
      if (e.call === 'qb_run') return `${who} keeps it and runs for ${yds(e.y)}${first}${oob}.${td}`
      if (!off) return `${who} runs it ${how} for ${yds(e.y)}${first}${oob}.${td}`
      const verb = e.y >= 15 ? 'breaks free' : e.y >= 6 ? 'finds a crease' : 'picks up'
      return verb === 'picks up' ? `${who} picks up ${yds(e.y)} ${how}${first}${oob}.${td}` : `${who} ${verb} ${how} for ${yds(e.y)}${first}${oob}.${td}${byD ? ` ${byD} brings him down.` : ''}`
    }
    if (e.y === 0) return `${who} is stopped ${how} for no gain${byD ? `, ${byD} on the tackle` : ''}.`
    return `${who} is dropped ${how} for a loss of ${Math.abs(e.y)}${byD ? ` by ${byD}` : ''}.`
  }
  return ''
}

// the other events of a snap, in order
export function eventLines(evs, ctx) {
  const out = []
  let k = 0
  for (const e of evs) {
    k++
    if (e.ev === 'play') out.push({ kind: 'play', text: playLine(e, ctx, k), e })
    else if (e.ev === 'timeout') out.push({ kind: 'note', text: e.rundown ? `${teamName(e.team === 0 ? ctx.me : ctx.opp)} lets it run down to 0:03 and takes the timeout.` : `Timeout, ${teamName(e.team === 0 ? ctx.me : ctx.opp)}.` })
    else if (e.ev === 'warning') out.push({ kind: 'note', text: 'Two-minute warning.' })
    else if (e.ev === 'downs') out.push({ kind: 'note', text: `Turnover on downs.` })
    else if (e.ev === 'fg') out.push({ kind: 'play', text: `${teamName(e.team === 0 ? ctx.me : ctx.opp)}'s ${e.dist}-yard field goal is ${e.good ? 'good' : e.miss === 'short' ? 'short' : `no good, ${e.miss ?? 'wide right'}`}.`, e })
    else if (e.ev === 'xp') out.push({ kind: 'note', text: `The extra point is ${e.good ? 'good' : 'no good'}.` })
    else if (e.ev === 'two' && !evs.some(x => x.ev === 'play' && x.two)) out.push({ kind: 'note', text: `The two-point try is ${e.good ? 'good' : 'no good'}.` })
    else if (e.ev === 'punt') out.push({ kind: 'play', text: `${teamName(e.team === 0 ? ctx.me : ctx.opp)} punts${e.tb ? ' into the end zone. Touchback' : `, a net of ${e.net}`}.`, e })
    else if (e.ev === 'kickoff') out.push({ kind: 'note', text: e.ret === 'td' ? `The kickoff is returned all the way. Touchdown, ${teamName(e.team === 0 ? ctx.opp : ctx.me)}.` : e.yl === 65 ? `${teamName(e.team === 0 ? ctx.me : ctx.opp)} kicks off. Touchback.` : `${teamName(e.team === 0 ? ctx.me : ctx.opp)} kicks off; the return reaches the ${spotText(e.yl, e.team === 0 ? ctx.opp : ctx.me, e.team === 0 ? ctx.me : ctx.opp)}.` })
    else if (e.ev === 'onside') out.push({ kind: 'note', text: `Onside kick... ${e.got ? `${teamName(e.team === 0 ? ctx.me : ctx.opp)} recovers it.` : `${teamName(e.team === 0 ? ctx.opp : ctx.me)} covers it.`}` })
    else if (e.ev === 'ot') out.push({ kind: 'note', text: `Overtime. ${teamName(e.receive === 0 ? ctx.me : ctx.opp)} wins the toss and will receive.` })
    else if (e.ev === 'expired') out.push({ kind: 'note', text: 'Time runs out before the snap.' })
  }
  return out
}

// the big banner over the result
export function banner(evs) {
  const sc = evs.filter(e => e.ev === 'score')
  if (sc.some(e => e.how === 'touchdown' || e.how === 'pick-six' || e.how === 'fumble return' || e.how === 'kickoff return')) return { big: 'TOUCHDOWN', tone: sc.find(e => e.pts === 6)?.team === 0 ? 'win' : 'loss' }
  const p = evs.find(e => e.ev === 'play')
  const fg = evs.find(e => e.ev === 'fg')
  if (fg) return { big: fg.good ? 'IT\'S GOOD' : 'NO GOOD', tone: (fg.team === 0) === fg.good ? 'win' : 'loss' }
  if (sc.some(e => e.how === 'safety')) return { big: 'SAFETY', tone: sc.find(e => e.how === 'safety').team === 0 ? 'win' : 'loss' }
  if (evs.some(e => e.ev === 'two')) { const t = evs.find(e => e.ev === 'two'); return { big: t.good ? 'TWO POINTS' : 'NO GOOD', tone: (t.team === 0) === t.good ? 'win' : 'loss' } }
  if (evs.some(e => e.ev === 'xp')) { const t = evs.find(e => e.ev === 'xp'); return { big: t.good ? 'EXTRA POINT' : 'NO GOOD', tone: (t.team === 0) === t.good ? 'win' : 'loss' } }
  if (evs.some(e => e.ev === 'onside')) { const t = evs.find(e => e.ev === 'onside'); return { big: t.got ? 'RECOVERED' : 'NOT THIS TIME', tone: (t.team === 0) === t.got ? 'win' : 'loss' } }
  if (evs.some(e => e.ev === 'punt')) return { big: 'PUNT', tone: 'flat' }
  if (!p) return evs.some(e => e.ev === 'expired') ? { big: 'TIME', tone: 'flat' } : null
  const mine = p.team === 0
  if (p.kind === 'int' || p.fumble || (p.kind === 'sack' && p.fumble)) return { big: 'TURNOVER', tone: mine ? 'loss' : 'win' }
  if (evs.some(e => e.ev === 'downs')) return { big: 'TURNOVER ON DOWNS', tone: mine ? 'loss' : 'win' }
  if (p.kind === 'spike') return { big: 'CLOCK STOPPED', tone: 'flat' }
  if (p.kind === 'kneel') return { big: 'KNEEL', tone: 'flat' }
  if (p.kind === 'sack') return { big: `SACKED · ${p.y}`, tone: mine ? 'loss' : 'win' }
  if (p.kind === 'pass' && !p.comp) return { big: p.away ? 'THROWN AWAY' : 'INCOMPLETE', tone: mine ? 'flat' : 'win' }
  const y = p.y ?? 0
  return { big: `${y > 0 ? '+' : ''}${y} ${Math.abs(y) === 1 ? 'YARD' : 'YARDS'}${p.first ? ' · FIRST DOWN' : ''}`, tone: mine ? (y > 0 ? 'win' : 'loss') : (y > 0 ? 'loss' : 'win') }
}
