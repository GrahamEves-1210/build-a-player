import { APP_ART } from './platform'

// A screen that shows a man under a team other than the one the jersey index has him on (Depth Chart's career pools:
// Tua under MIA while the index has his 2026 club, ATL) tells the app art which team's jersey to draw (owner 11-25:
// the jersey matches the team the row says). Only where the app art runs; the website's photo address is untouched.
const NUM = /^\d{1,2}$/, CODE = /^[A-Za-z0-9]{2,4}$/
// (number: what he wore on that team, when the screen has it: lib/appArt.js draws it in place of the index's)
export const teamHint = (src, team, number = null) => (APP_ART && src && team && !String(src).startsWith('data:') ? `${src}${String(src).includes('?') ? '&' : '?'}team=${team}${NUM.test(String(number ?? '').trim()) ? `&num=${String(number).trim()}` : ''}` : src)
// A build's trait chip is the man as he was spun: his team and his number there (an all-time roster's Kevin Durant
// spun off OKC is OKC 35, while the jersey index has the club and number he has today, HOU 7). Its picture says so,
// and the jersey drawn for it is that team's with that number, in every sport and pool (owner 12-15, "where did okc
// come from": the figure wore OKC, the trait's card HOU 7). A college row's team (cfb/ALA) is left to collegeHint.
export const chipHint = (src, chip) => {
  const s = String(src ?? ''), team = String(chip?.team ?? '')
  return APP_ART && CODE.test(team) && /\/headshots\//.test(s) && !/[?&]team=/.test(s) ? teamHint(src, team, chip.number ?? chip.num) : src
}
// A college screen's photo: the school's jersey, named with its league (team=cfb.CIN), so a man whose photo the index
// keeps on his pro row (a college legend who went on to the NFL: Derek Carr) wears his school's colours here, and a
// code both leagues use (CIN, the Bearcats and the Bengals) reads as the school's
export const collegeHint = (src, school, league = 'cfb') => {
  const t = String(school ?? '').replace(/^[a-z]+\//i, '')
  return APP_ART && src && /^[A-Za-z]{2,4}$/.test(t) && /\/headshots\//.test(String(src)) && !/[?&]team=/.test(String(src)) ? `${src}${String(src).includes('?') ? '&' : '?'}team=${league}.${t}` : src
}
