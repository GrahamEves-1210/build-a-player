import { APP_ART } from './platform'
import { collegeHint, chipHint } from './teamHint'

// A man with no photo (Bill Russell, a college legend ESPN never shot): the website shows his initials, a silhouette
// or his team's logo, the app his own jersey: his team and his number (owner 11-29: "every player should have one,
// all you need is the number and team"). The address is a headshot the app art reads (lib/appArt.js, x/ keys):
//   /headshots/x/<league>/<TEAM>/<number>[/<POS>][/<color>-<color2>]
// (his record's two colours ride along for a team the league's kit table doesn't know, a college). Never stored or
// sent anywhere: it's made where the picture is drawn, and only where the app art runs (null on the website).
const hex = c => (/^#?([0-9a-f]{6})$/i.exec(String(c ?? ''))?.[1] ?? '').toLowerCase()
export function noPhotoKey(p, league = 'nfl') {
  if (!p || typeof p !== 'object') return null
  // (a college row's team is its logo's path, cfb/ALA or cbb/DUKE: the school, and a college league for the sport)
  const t0 = String(p.school ?? p.team ?? p.teamShort ?? '')
  league = leagueOf(league, p.team)
  const team = t0.replace(/^[a-z]+\//i, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 6)
  const n = String(p.number ?? p.num ?? '').trim(), num = /^\d{1,2}$/.test(n) ? n : ''
  const pos = String(p.position ?? p.pos ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
  const c1 = hex(p.color ?? p.teamColor), c2 = hex(p.color2 ?? p.teamColor2)
  return `x/${league}/${team || 'FA'}/${num}` + (pos || c1 ? `/${pos}` : '') + (c1 ? `/${c1}-${c2 || 'ffffff'}` : '')
}
// a screen with only his name (a career's roster, a leaderboard of names): the app finds his team and number by name
// (data/jersey-index.json x), on the team given when there is one (a career teammate wears the career team's jersey)
const leagueOf = (league, team) => (/^c[fb]b\//i.test(String(team ?? '')) || league === 'cfb' || league === 'cbb' ? (league === 'nba' || league === 'cbb' ? 'cbb' : 'cfb') : league)
export function noPhotoName(name, league = 'nfl', team = null) {
  if (!APP_ART || !name) return null
  const t = String(team ?? '').replace(/^[a-z]+\//i, '').replace(/[^A-Za-z]/g, '')
  return `/headshots/x/${leagueOf(league, team)}/@/${encodeURIComponent(String(name)).replace(/\./g, '%2E')}.webp${t.length >= 2 && t.length <= 4 ? `?team=${t}` : ''}`
}
export function noPhoto(p, league = 'nfl') {
  if (!APP_ART || !p || typeof p !== 'object') return null
  // (a record without his number: by name, where the index has it; a college chip, cfb/ASU, looks in the college
  // league's names, so a legend wears his school's jersey and not his NFL team's)
  const name = p.qbFull ?? p.name
  if (!/^\d{1,2}$/.test(String(p.number ?? p.num ?? '').trim()) && typeof name === 'string' && name) return noPhotoName(name, leagueOf(league, p.team), p.school ?? p.team ?? p.teamShort)
  return `/headshots/${noPhotoKey(p, league)}.webp`
}

// the picture to draw: his photo, or in the app his jersey where he has none (a silhouette counts as none: a real
// player's slot shows his jersey, never the generic head)
const GENERIC = /\/generic(dark|light)\.webp$/
export const photoOr = (photo, p, league = 'nfl') => {
  if (!APP_ART) return photo
  if (!photo || GENERIC.test(String(photo))) return noPhoto(p, league) ?? photo
  // (on a college screen, his school's jersey: lib/teamHint.js)
  const lg = leagueOf(league, p?.team)
  // (anywhere else, the team and number his row gives: a trait spun off an all-time roster, lib/teamHint.js chipHint)
  return lg === 'cfb' || lg === 'cbb' ? collegeHint(photo, p?.school ?? p?.team, lg) : chipHint(photo, p)
}
