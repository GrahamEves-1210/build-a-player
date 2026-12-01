import { APP_ART } from './platform'

// A screen that shows a man under a team other than the one the jersey index has him on (Depth Chart's career pools:
// Tua under MIA while the index has his 2026 club, ATL) tells the app art which team's jersey to draw (owner 11-25:
// the jersey matches the team the row says). Only where the app art runs; the website's photo address is untouched.
export const teamHint = (src, team) => (APP_ART && src && team && !String(src).startsWith('data:') ? `${src}${String(src).includes('?') ? '&' : '?'}team=${team}` : src)
// A college screen's photo: the school's jersey, named with its league (team=cfb.CIN), so a man whose photo the index
// keeps on his pro row (a college legend who went on to the NFL: Derek Carr) wears his school's colours here, and a
// code both leagues use (CIN, the Bearcats and the Bengals) reads as the school's
export const collegeHint = (src, school, league = 'cfb') => {
  const t = String(school ?? '').replace(/^[a-z]+\//i, '')
  return APP_ART && src && /^[A-Za-z]{2,4}$/.test(t) && /\/headshots\//.test(String(src)) && !/[?&]team=/.test(String(src)) ? `${src}${String(src).includes('?') ? '&' : '?'}team=${league}.${t}` : src
}
