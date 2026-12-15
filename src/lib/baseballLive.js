// ── BASEBALL_LIVE: the one switch for everything players can see about baseball ──
// false: baseball is wired (the /baseball app, its data, sims, modes, boards, mini games) but nothing about it
// renders: no BASEBALL on Home's sport switch, no /baseball page (it goes to football's Home), no cards,
// board tabs or Practice rows. Flip to true to ship it. On the dev server it's on.
// (its own tiny file so Home can read it without loading the baseball rosters)
// (owner 12-15: on the dev server it's simply on, no address flag; ?baseball=0 turns it off there to see the locked tile)
const BASEBALL_DEV = typeof location !== 'undefined' && !!import.meta.env?.DEV && !/[?&]baseball=0\b/.test(location.search)
export const BASEBALL_LIVE = false || BASEBALL_DEV
// While it's off, baseball sits on Home's sport picker locked, with SOON under it (the owner, 2026-11-17: "add baseball
// coming soon"): nothing about it can be opened or played
export const BASEBALL_SOON = !BASEBALL_LIVE
