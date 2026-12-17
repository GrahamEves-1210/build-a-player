// CAREER'S PATH: two switches (owner, 2026-12-16: "leave it as is on app. website just keep some updated UI or stuff
// that adds to the mode no overhaul there").
//   CAREER_MAP_LIVE  the map and the flow built around it (components/app/CareerPath.jsx): the season path, the career
//                    road, the stop sheets, the SEASON/CAREER zoom, the road on pre-season, the recap and the Legacy
//                    screen, the tabs PATH, PLAYER, CAREER, LEAGUE (the award race, the table, the schedule and an old
//                    era's league news on LEAGUE), every sport leading with the season. On in the app only.
//   CAREER_HUB_V2    the pieces that stand on their own, on both: his number and his deal under his name (soccer's
//                    "/WK"), the big overall in the header where the figure isn't on the hub's top, the legacy strip in
//                    one line where the hub has the slim strip, the development points as the PLAYER tab's count instead
//                    of the banner, the button's run cut at the All-Star break when he's invited. The website keeps its
//                    own order and tabs (SEASON, PLAYER, TEAM, CAREER). Both off: the hub as it was before the path.
// The season's game log a booked season keeps (season.path, lib/career.js bookSeason) is written either way: it's
// only data, and it's what lets a career played with the map off show its stops when it comes back on.
import { IS_APP } from './platform'

export const CAREER_MAP_LIVE = IS_APP
export const CAREER_HUB_V2 = true
// (the map draws only with the new hub: it was built beside its header and strip, never the old ones)
export const MAP_ON = CAREER_MAP_LIVE && CAREER_HUB_V2
