import { TEAMS as NFL_TEAMS } from '../data/nfl-teams'

// The word across a drawn figure's chest in the app and the clean build: the team's place in capitals ("KANSAS CITY",
// "NEW ENGLAND"), never its nickname (lib/appTerms.js). Native, not left to the page's word filter, so the figure
// sizes the word it actually prints (a short nickname's size on a long city ran off the jersey).
export const NFL_CHEST_PLACE = Object.fromEntries(NFL_TEAMS.map(t => [t.short, t.name.replace(/\s+\S+$/, '').toUpperCase()]))
