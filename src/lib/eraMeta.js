// CAREER ERAS: when a career starts. '60s' and '90s' play the real league of the time forward, season by season (the
// real teams, rosters and draft classes: data/eras/*.json, read by lib/era.js); 'now' is today's league, as before.
// 'custom:<id>' is a roster file a player made and imported (lib/customRosters.js). This file is the small part every
// screen can import: the choices and their words. Football and basketball only.
export const ERA_IDS = ['60s', '90s', 'now']
export const ERA_META = {
  nfl: {
    '60s': { year: 1966, stamp: '1966', decade: '60s', league: 'NFL · AFL', clubs: 24, games: 14, line: 'Two leagues, one new title game', names: ['Starr', 'Unitas', 'Namath', 'Butkus', 'Sayers', 'Deacon Jones'] },
    '90s': { year: 1995, stamp: '1995', decade: '90s', league: 'NFL', clubs: 30, games: 16, line: 'Dallas, San Francisco and Green Bay on top', names: ['Favre', 'Emmitt', 'Rice', 'Deion', 'Barry', 'Reggie White'] },
    now: { year: 2026, stamp: '2026', decade: 'Today', league: 'NFL', clubs: 32, games: 17, line: 'Today\'s league', names: [] },
  },
  bucket: {
    '60s': { year: 1965, stamp: '1965-66', decade: '60s', league: 'NBA', clubs: 9, games: 80, line: 'Nine clubs, no three-point line', names: ['Russell', 'Chamberlain', 'Robertson', 'West', 'Baylor', 'Havlicek'] },
    '90s': { year: 1995, stamp: '1995-96', decade: '90s', league: 'NBA', clubs: 29, games: 82, line: 'Chicago wins 72', names: ['Jordan', 'Olajuwon', 'Shaq', 'Malone', 'Barkley', 'Payton'] },
    now: { year: 2026, stamp: '2026-27', decade: 'Today', league: 'NBA', clubs: 30, games: 82, line: 'Today\'s league', names: [] },
  },
}
export const eraSports = ['nfl', 'bucket']
export const hasEras = sport => eraSports.includes(sport)
export const isOldEra = era => era === '60s' || era === '90s'
export const isCustomEra = era => typeof era === 'string' && era.startsWith('custom:')
export const eraOf = c => (c?.era && c.era !== 'now' ? c.era : null)
export const eraMeta = (sport, era) => ERA_META[sport]?.[era] ?? ERA_META[sport]?.now ?? null
