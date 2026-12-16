// ── SIXTY_LIVE: the one switch for SIXTY FEET, baseball's online pitcher-vs-batter duel ──
// false: the mode is wired (lib/sixty, the worker's SixtyLobby/SixtyRoom) but nothing about it renders. It shows only
// when baseball itself is live too (BASEBALL_LIVE) and this is true. On the dev server it's simply on, like baseball
// (lib/baseballLive.js); ?sixty=0 turns it off there. Production stays off until it ships. Nothing about it goes on public website pages or the wiki until it ships.
// The worker has its own kill switch: SIXTY_LIVE in live/wrangler.toml [vars] ("0" turns the lobby away).
// (its own tiny file so Home and the baseball hub can read it without loading the mode)
import { BASEBALL_LIVE } from './baseballLive'

const SIXTY_DEV = typeof location !== 'undefined' && !!import.meta.env?.DEV && !/[?&]sixty=0\b/.test(location.search)
export const SIXTY_ON = false || SIXTY_DEV
export const SIXTY_LIVE = SIXTY_ON && BASEBALL_LIVE
