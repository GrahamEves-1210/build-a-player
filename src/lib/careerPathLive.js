// CAREER'S PATH (owner, 2026-12-15: "continue it but be prepared to revert to live version"): the one switch.
//   true   the Career hub opens on the path (components/app/CareerPath.jsx): PATH, PLAYER, CAREER, LEAGUE
//   false  the hub as it was before the path: SEASON, PLAYER, TEAM, CAREER, the season as a feed
// The season's game log a booked season keeps (season.path, lib/career.js bookSeason) is written either way: it's
// only data, and it's what lets a career played with the switch off show its stops when it comes back on.
export const CAREER_PATH_LIVE = true
