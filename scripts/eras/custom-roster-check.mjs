// IMPORT ROSTERS: the roster file's checks (lib/customRosters.js), run the way the app loads it, through Vite.
// The template has to pass for both sports; a file that is short a position, has a name the word filter turns away, a
// bad colour, the wrong ratings for a position, three conferences, or is too big has to fail, and say why in words a
// player can act on. Then the saves: kept, listed by sport, read back, exported and brought in again, deleted, and the
// eight-roster limit.     Run from the repo root:  node scripts/eras/custom-roster-check.mjs
import { createServer } from 'vite'

globalThis.localStorage = {
  _m: new Map(),
  getItem(k) { return this._m.has(k) ? this._m.get(k) : null }, setItem(k, v) { this._m.set(k, String(v)) },
  removeItem(k) { this._m.delete(k) }, clear() { this._m.clear() }, key(i) { return [...this._m.keys()][i] ?? null }, get length() { return this._m.size },
}
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
const R = await server.ssrLoadModule('/src/lib/customRosters.js')

let bad = 0, checks = 0
const ok = (cond, what, extra = '') => { checks++; if (cond) console.log(`  ok    ${what}`); else { bad++; console.log(`  FAIL  ${what}${extra ? `\n        ${extra}` : ''}`) } }
// a file that must fail, with a message matching `re`; the message is printed so it can be read
const fails = (what, json, re) => {
  const v = R.validateRoster(json), hit = v.errors.find(e => re.test(e))
  checks++
  if (!v.ok && hit && !v.roster) console.log(`  ok    ${what}\n        "${hit}"`)
  else { bad++; console.log(`  FAIL  ${what}: ${v.ok ? 'it passed' : `no message like ${re}`}\n        ${v.errors.slice(0, 3).join(' | ')}`) }
}
const fresh = sport => JSON.parse(R.rosterTemplate(sport))

console.log('THE TEMPLATE')
for (const sport of ['nfl', 'nba']) {
  const text = R.rosterTemplate(sport), v = R.validateRoster(text)
  ok(v.ok, `${sport}: the template passes (${v.summary?.teams} teams, ${v.summary?.players} players, ${(text.length / 1024).toFixed(1)} KB)`, v.errors.slice(0, 4).join(' | '))
  ok(v.ok && v.roster.players.every(p => Object.values(p.attrs).every(x => typeof x === 'number' && x >= 0 && x <= 11)), `${sport}: every rating comes out a number 0 to 11`)
  ok(v.ok && R.validateRoster(v.roster).ok, `${sport}: the cleaned copy passes again`)
  ok(/"attrs": \{ "[a-zA-Z-]+": "(S|[A-D][+-]?|F)"/.test(text), `${sport}: the template writes ratings as letter grades`)
}
ok(R.validateRoster(fresh('bucket')).summary?.sport === 'nba', `the game's own sport id (bucket) gets basketball's template`)

console.log('\nFILES THAT MUST FAIL')
{
  const t = fresh('nfl'); t.players = t.players.filter(p => !(p.team === 'KC' && p.pos === 'wr')).concat(t.players.filter(p => p.team === 'KC' && p.pos === 'wr').slice(0, 2))
  fails('football: a team two receivers short', t, /Team KC is short: 2 of 4 receivers/)
}
{
  const t = fresh('nfl'); t.players = t.players.filter(p => !(p.team === 'BUF' && p.sub === 'C'))
  fails('football: a line with four men', t, /Team BUF is short: 4 of 5 offensive linemen/)
}
{
  const t = fresh('nfl'); for (const p of t.players) if (p.team === 'PHI' && p.sub === 'C') p.sub = 'LG'
  fails('football: five linemen but no center', t, /Team PHI is short: no center/)
}
{
  const t = fresh('nfl'); let n = 0; for (const p of t.players) if (p.team === 'DET' && p.sub === 's' && n++ < 1) p.sub = 'cb'
  fails('football: one safety', t, /Team DET is short: 1 of 2 safeties/)
}
{
  const t = fresh('nba'); let n = 0; t.players = t.players.filter(p => !(p.team === 'BOS' && (p.pos === 'PF' || p.pos === 'C') && n++ < 2))
  fails('basketball: two bigs', t, /Team BOS is short: 2 of the 4 it needs from PF and C/)
}
{
  const t = fresh('nfl'); t.players[0].name = 'Shit Head'
  fails('a player\'s name the word filter turns away', t, /Player 1: his name has a word this game does not allow/)
}
{
  const t = fresh('nfl'); t.players[3].name = 'F u c k Face'
  fails('the same, spelled out a letter at a time', t, /Player 4: his name has a word/)
}
{
  const t = fresh('nfl'); t.players[5].name = '<img src=x onerror=alert(1)>'
  fails('a name with markup in it', t, /a name can only use letters, spaces/)
}
{
  const t = fresh('nfl'); t.players[5].name = 'X'
  fails('a one-letter name', t, /a name is 2 to 28 characters/)
}
{
  const t = fresh('nba'); t.teams[1].name = 'B1tches'
  fails('a team name the word filter turns away', t, /Team NYK: "name" has a word this game does not allow/)
}
{
  const t = fresh('nfl'); t.name = 'My asshole league'
  fails('the roster\'s own name', t, /The roster's name has a word/)
}
{
  const t = fresh('nfl'); t.teams[0].color = 'red'
  fails('a colour that is not #rrggbb', t, /Team KC: "color" has to be a colour like #0b162a. It is red/)
}
{
  const t = fresh('nfl'); t.teams[2].color2 = '#12345'
  fails('a five-digit colour', t, /Team PHI: "color2" has to be a colour/)
}
{
  const t = fresh('nfl'); const p = t.players.find(x => x.pos === 'rb'); p.attrs.arm = 'A'
  fails('football: a rating that belongs to another position', t, /"arm" is not a rating for a rb\. A rb's are speed, burst/)
}
{
  const t = fresh('nba'); const p = t.players.find(x => x.pos === 'C'); p.attrs.handles = 9
  fails('basketball: a guard\'s rating on a center', t, /"handles" is not a rating for a C/)
}
{
  const t = fresh('nfl'); t.players[0].attrs.arm = 12
  fails('a rating over 11', t, /"arm" is 12\. A rating is a number 0 to 11 or a grade/)
}
{
  const t = fresh('nfl'); t.players[0].attrs.arm = 'E'
  fails('a grade that is not on the ladder', t, /"arm" is E\./)
}
{
  const t = fresh('nfl'); t.teams[0].conf = 'AFC'; t.teams[1].conf = 'NFC'; t.teams[2].conf = 'XFL'; t.teams[3].conf = 'AFC'
  fails('three conferences', t, /A roster has 1 or 2 conferences\. This one has 3: AFC, NFC, XFL/)
}
{
  const t = fresh('nfl'); t.teams = t.teams.slice(0, 3); t.players = t.players.filter(p => p.team !== 'DET')
  fails('three teams', t, /A roster has 4 to 40 teams\. This one has 3/)
}
{
  const t = fresh('nfl'); t.teams[1].id = 'KC'
  fails('two teams with one id', t, /Two teams have the id KC/)
}
{
  const t = fresh('nfl'); t.teams[1].id = 'BUFFALO'
  fails('a team id that is too long', t, /"id" has to be 2 to 4 letters/)
}
{
  const t = fresh('nfl'); t.players[0].team = 'NYJ'
  fails('a player on a team that is not in the file', t, /his "team" is NYJ, which is not one of this roster's team ids/)
}
{
  const t = fresh('nfl'); t.players[0].age = 12
  fails('a 12-year-old', t, /"age" has to be an age from 18 to 45/)
}
{
  const t = fresh('nfl'); t.players[0].height = 50; t.players[1].weight = 900; t.players[2].number = 100
  fails('a height, weight and number out of range', t, /"height" has to be a height from 60 to 96 inches/)
  fails('  (the weight)', t, /"weight" has to be a weight from 140 to 400 pounds/)
  fails('  (the number)', t, /"number" has to be a number from 0 to 99/)
}
{
  const t = fresh('nfl'); const p = t.players.find(x => x.pos === 'ol'); p.sub = 'OT'
  fails('a lineman with no real spot', t, /a ol needs a "sub" of LT, LG, C, RG, RT\. It is OT/)
}
{
  const t = fresh('nfl'); t.players.push({ ...t.players[0] })
  fails('one man on a team twice', t, /is on KC twice/)
}
fails('a file over 1.5 MB', JSON.stringify({ ...fresh('nfl'), pad: 'x'.repeat(1.6 * 1024 * 1024) }), /over 1\.5 MB/)
fails('the same, handed over already parsed', { ...fresh('nfl'), pad: 'x'.repeat(1.6 * 1024 * 1024) }, /over 1\.5 MB/)
fails('text that is not JSON', '{ "format": "bap-roster", ', /not valid JSON/)
fails('JSON that is not a roster', '[1, 2, 3]', /not a roster file/)
fails('another format', { ...fresh('nfl'), format: 'madden' }, /"format" has to be "bap-roster"/)
fails('a newer version', { ...fresh('nfl'), v: 2 }, /version 2\. This game reads version 1/)
fails('a sport the game does not have', { ...fresh('nfl'), sport: 'nhl' }, /"sport" has to be "nfl" or "nba"/)
fails('nothing at all', '   ', /nothing here/)

console.log('\nWHAT IS LET THROUGH, AND WHAT IS DROPPED')
{
  const t = fresh('nfl')
  t.evil = '<script>'; t.teams[0].logo = 'javascript:alert(1)'; t.players[0].photo = 'http://x/y.png'; t.players[0].__proto__ = { hacked: 1 }
  delete t.players[1].attrs.arm; t.players[0].attrs.arm = 'a+'; t.players[0].pos = 'QB'; t.teams[3].id = 'det'; for (const p of t.players) if (p.team === 'DET') p.team = 'det'
  const v = R.validateRoster(t)
  ok(v.ok, 'unknown fields, lower-case ids and grades, and an upper-case position all pass', v.errors.slice(0, 3).join(' | '))
  ok(v.ok && !('evil' in v.roster) && !('logo' in v.roster.teams[0]) && !('photo' in v.roster.players[0]) && !('hacked' in v.roster.players[0]), 'unknown fields are not in the cleaned copy')
  ok(v.ok && v.roster.players[1].attrs.arm === 3 && v.warnings.some(w => /1 rating was left out and set to a C/.test(w)), 'a rating left out is a C, and the file is told')
  ok(v.ok && v.roster.players[0].attrs.arm === 10 && v.roster.players[0].pos === 'qb' && v.roster.teams[3].id === 'DET', 'grades, positions and ids come out in the game\'s own form')
}
for (const [name, want] of [['Dick Butkus', true], ['Fred Hancock', true], ['Takeo Fukuda', true], ['Nigel Knight', true], ['Koji Matsushita', true], ['Lester Cockrell', true], ['Cassius Clay', true], ['Deacon Jones', true], ["D'Brickashaw Ferguson", true], ['Amon-Ra St. Brown', true], ['José Núñez', true],
  ['Shiiit Man', false], ['Mike Hunt Cunt', false], ['Big Fu Ck', false], ['N1gga Please', false], ['Ass Man', false], ['Seymour Butts Sex', false], ['Adolf Hitler', false], ['B1tch Boy', false], ['Fa g g ot Joe', false], ['Pu55y Cat', false]])
  ok(R.cleanWords(name) === want, `the word filter ${want ? 'lets through' : 'turns away'} ${name}`)

console.log('\nSAVED ROSTERS')
{
  const a = R.saveRoster(JSON.parse(R.rosterTemplate('nfl'))), b = R.saveRoster(JSON.parse(R.rosterTemplate('nba')))
  ok(/^[a-z0-9]{8}$/.test(a) && a !== b, 'a save hands back an id')
  ok(R.listRosters('nfl').length === 1 && R.listRosters('bucket').length === 1 && R.listRosters('nba')[0].id === b && R.listRosters().length === 2, 'the list is by sport (football 1, basketball 1)')
  ok(R.loadRoster(a)?.players.length === R.listRosters('nfl')[0].players && R.loadRoster(`custom:${a}`)?.id === a, 'a roster reads back, by its id or by its era (custom:<id>)')
  const text = R.exportRoster(a), again = R.validateRoster(text)
  ok(again.ok && JSON.stringify(again.roster) === JSON.stringify({ ...R.loadRoster(a), id: undefined }), 'an exported file comes back in as the same roster')
  ok(R.saveRoster(JSON.parse(text)) === a && R.listRosters('nfl').length === 1, 'the same roster brought in again replaces itself')
  localStorage.setItem(`bap_roster_v1_${a}`, JSON.stringify({ ...JSON.parse(text), players: [] }))
  ok(R.loadRoster(a) === null, 'a save that has been tampered with is not handed out')
  ok(R.loadRoster('../../etc') === null && R.loadRoster('__proto__') === null && R.exportRoster('nope1234') === null, 'an id that is not one reads nothing')
  ok(R.removeRoster(a) && R.listRosters('nfl').length === 0 && localStorage.getItem(`bap_roster_v1_${a}`) === null, 'a deleted roster is gone, its file with it')
  let err = null
  try { for (let i = 0; i < 9; i++) R.saveRoster({ ...JSON.parse(R.rosterTemplate('nba')), name: `League ${i + 1}` }) } catch (e) { err = e.message }
  ok(R.listRosters().length === 8 && /8 rosters are saved already\. Delete one to make room/.test(err ?? ''), `the ninth save is turned away: "${err}"`)
  let err2 = null
  try { R.saveRoster({ ...JSON.parse(R.rosterTemplate('nba')), teams: [] }) } catch (e) { err2 = e.message }
  ok(/4 to 40 teams/.test(err2 ?? ''), `a save is checked again on the way in: "${err2}"`)
}
ok(R.rosterFileName('1985 Bears & friends!') === '1985-bears-friends.bap-roster.json', 'the file\'s name is made from the roster\'s')

await server.close()
console.log(`\n${checks} checks, ${bad} failed`)
process.exit(bad ? 1 : 0)
