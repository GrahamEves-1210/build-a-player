// The one description of the game, used everywhere the website says what Build-A-Player is: index.html's title,
// description, Open Graph and X tags (vite.config.js fills them in), the sport homes' meta (BucketApp, SoccerApp and
// their prerendered pages), the About page's intro, the wiki's Main Page, the prerendered Home and /llms.txt
// (scripts/prerender-pages.mjs), and the JSON-LD. Plain data, no imports, so the build scripts read it too.
// Website copy only: nothing here about the phone app.

export const SITE = 'https://build-a-player.com'
export const SITE_NAME = 'Build-A-Player'

export const SITE_TITLE = 'Build-A-Player: Build a Player from Real NFL, NBA & Soccer Stars'
// (meta description length: about 160 characters)
export const SITE_DESC = 'Build one player from real NFL, NBA and soccer stars, one trait at a time, then play a season, a Career or a Franchise. Free in the browser, with daily and live online modes.'

// the paragraph: the About page, the wiki's Main Page, the prerendered Home, llms.txt
export const SITE_SUMMARY = 'Build-A-Player is a free sports game in the browser about building one player out of many real ones. Each spin lands on a real player, and you keep one of his ratings: a quarterback\'s arm, a guard\'s jump shot, a striker\'s finishing. Fill every slot and the build has an overall rating. Then it plays: a simulated season through the playoffs and the awards, a Career from the draft to the Hall of Fame, or a Franchise of your own. It covers football (the NFL and college), basketball (the NBA and college) and soccer (Europe\'s top clubs and World Cup legends).'

export const SPORTS = [
  ['Football', '/', 'Build-A-Player: QB, RB, WR, TE, OL, DL, LB, DB and K from current NFL rosters or each franchise\'s all-time greats, played through a 17-game season, the playoffs and the Super Bowl.'],
  ['Basketball', '/bucket', 'Build-A-Bucket: a guard or a big from current NBA rosters or each franchise\'s legends, played through an 82-game season, the play-in and four best-of-seven rounds.'],
  ['Soccer', '/soccer', 'A striker from the Champions League clubs, Europe\'s top leagues or the World Cup legends, played through a Champions League campaign or a World Cup.'],
  ['College', '/college', 'College Football and College Basketball seasons with real programs: offers, class years, the draft stock and the transfer portal, leading into Career.'],
]

// the modes, in the order the game shows them
export const MODES = [
  ['Simulate Season', 'Play the finished build through a full season, game by game, with box scores, the playoffs and the awards. Current rosters or the all-time greats.'],
  ['Career', 'One player from the combine and the draft to the Hall of Fame: contracts, trade demands, development and a legacy.'],
  ['Franchise', 'Run an NFL or NBA team: the coaching staff, the salary cap, re-signings, free agency, scouting and the draft.'],
  ['Trait Auction', 'Live online: bid against other players for real players\' traits. The best overall wins.'],
  ['Blacktop', 'Live online streetball: 1v1, 2v2 and King of the Hill.'],
  ['Salary Cap', 'A daily board priced by rating with the grades hidden. Pick five players without going over the budget.'],
  ['Daily Challenge', 'The same spins for everyone, one run a day, on its own leaderboard.'],
  ['Squad Builder', 'Build several players, put them on one real team and play a season together.'],
  ['Cards', 'Every player has a card. Collect them, complete sets and earn XP and coins.'],
]

// (the disclaimer, short form)
export const NOT_AFFILIATED = 'Build-A-Player is an independent fan project by Playmaker Games LLC. It is not affiliated with, endorsed by, or sponsored by the NFL, the NBA, the NCAA, FIFA, UEFA, or any league, club, team, players\' association or player. Names and marks belong to their owners.'

// the sport homes' descriptions (their titles stay their own: BucketApp, SoccerApp)
export const BUCKET_DESC = 'Build a basketball player from real NBA stars, one trait at a time, then play an 82-game season, a Career or a Franchise. Free basketball player creator in the browser.'
export const SOCCER_DESC = 'Build a striker from real players at Europe\'s top clubs and World Cup legends, one trait at a time, then play the season and chase the Golden Boot. Free soccer player creator.'

export const SOCIALS = ['https://x.com/Build_A_Player', 'https://discord.gg/zdZBu2VjUD']
