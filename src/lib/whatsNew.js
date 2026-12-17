// The patch notes (components/app/AppWhatsNew.jsx), newest first. A new update: add one at the top, with a new
// `id`, and it opens once for every returning player; the date menu goes back through the older ones.
// major: true on the big ones (a new sport or mode, a few times a year): in the app, the review screen
// (components/app/AppReview.jsx, rules in lib/reviewAsk.js) follows when its What's New closes. What's New itself opens the same either way.
// Only what's new against the live site. ratings: the Ratings tab (data/ratings-patch.js) belongs to that one
const DEC_17 = {
  id: '2026-12-17',
  date: 'DEC 17',
  fullDate: 'DEC 17, 2026',
  sections: [
    {
      name: 'A New Look',
      image: { src: '/patch/new-look.webp', alt: 'Football Home: the GOAT over the Build-A-Player logo, the sport picker, the quarterback and the new PLAY button', w: 240, h: 478 },
      items: [
        'New Build-A-Player logo with the GOAT',
        'Cleaner Home and a new PLAY button',
        'Buttons, progress bars, Profile, Ranks, Shop and Daily use one blue in every sport',
        'The close X sits in the top right in every mode',
        'Simpler sign-in, More menu and footer',
        'On phones, the menu bar hides while you scroll',
        'Team badges redrawn as block letters in every league',
        'Football\'s positions sit in two rows on Home, offense over defense',
        'Snow and a garland on the menus through Dec 27',
      ],
    },
    {
      name: 'New 3D Player Models',
      image: { src: '/patch/player-models.webp', alt: 'The build screen with the new quarterback model: a finished build in a mix of team colours, the trait cards on both sides and the overall under him', w: 240, h: 394 },
      items: [
        'New 3D player models on the build screen for every football position, basketball and soccer',
        'Each trait you pick paints its part of the player as it lands',
      ],
    },
    {
      name: 'Career Eras',
      image: { src: '/patch/career-eras.webp', alt: 'A basketball career in the 1998-99 season, in the 90s look: the season in a purple score bug over the player\'s name, his team, contract and overall', w: 240, h: 365 },
      items: [
        'Start a football or basketball career in 1966, 1995 or today',
        'Rosters are real for each year, so you face that era\'s stars on the teams they played for',
        'Era rules apply. There\'s no three-point line in the 60s, and awards, salaries and schedules match the year',
        'The 60s look like the newspaper sports page. The 90s look like TV graphics from the time',
      ],
    },
    {
      name: 'Meet the GOAT',
      items: [
        'The GOAT walks new players through Home and their first build',
        'Replay it from How to play',
      ],
    },
    {
      name: 'GOAT Counter',
      image: { src: '/patch/goat-counter.webp', alt: 'The Profile showcase: the gold GOAT trophy beside a big 4, GOATS, 3 seasons and 1 career, and View the builds', w: 240, h: 144 },
      items: [
        'Finish No. 1 all-time in Simulate Season, or take No. 1 on Career\'s legacy board, to earn a gold GOAT trophy',
        'Your GOAT count leads the showcase on your Profile. Tap it to see the build behind each one',
        'The all-time list weighs the whole build and the season now. Nothing under 98 overall reaches No. 1, and Sandbox builds don\'t count',
      ],
    },
    {
      name: 'Custom Rosters',
      items: [
        'Custom leagues play by their own ratings now. Each team is as strong as the players on it, where before every team played like a league-average one',
        'In a custom basketball league, three-point shooting follows the shooters you put in it',
        'Import errors tell you what\'s wrong with the file',
      ],
    },
    {
      name: 'Career',
      items: [
        'New player page with your trait cards, overall and legacy',
        'Up to five career saves',
        'Superstars rarely get traded at the deadline now. When one is, it costs a real player',
        'Your jersey number stays with you once it\'s set',
        'A real player who signs with your team leaves his old roster',
      ],
    },
    {
      name: 'Rosters',
      items: [
        'Real starting offensive lines at all 138 College Football schools, 690 linemen from left tackle to right tackle',
        'Ratings updated, including the New Orleans and Brooklyn trade',
      ],
    },
    {
      name: 'Soccer',
      items: [
        'Squad Builder is back on soccer\'s Home, beside Salary Cap',
      ],
    },
    {
      name: 'The 2M Drill',
      items: [
        'Blocking, quarterback reads, scrambles and pursuit were rebuilt',
        'Your sideline calls a timeout when the clock needs stopping',
      ],
    },
    {
      name: 'Franchise',
      items: [
        'Drafting is harder. Scouts give a range instead of the true rating, busts and late steals happen, and other teams draft smarter',
      ],
    },
    {
      name: 'Rewards',
      items: [
        'Players of the Day pays double: 2,000 / 1,500 / 1,000 / 700 / 400 coins',
        'Its card shows your place, how far you are from a paid spot and when it pays',
        'The daily tournament starts between 10 AM and 5 PM ET',
      ],
    },
    {
      name: 'Build Screen',
      items: [
        'New trait slots in every sport',
        'A blueprint backdrop sits behind your player. Build Stages in the Shop switch it to the old stadium, free for everyone, or the new Chalkboard',
        'Basketball builds fit better on phones and computers',
        'A new reveal when your build is finished',
      ],
    },
    {
      name: 'Blacktop',
      items: [
        'Defense matters more on shots',
        'Less lag, and it holds up better on weak wifi',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Basketball Salary Cap MVP and DPOY match the season now',
        'Finished playoff games don\'t replay',
        'A basketball Franchise season no longer stalls at 81 games',
        'Sign-in and create account fit on small phones',
        'Cards in your collection no longer cut off the top of the jersey',
      ],
    },
  ],
}
const DEC_2 = {
  id: '2026-12-02',
  date: 'DEC 2',
  fullDate: 'DEC 2, 2026',
  sections: [
    {
      name: 'Team Badges and Jerseys',
      image: { src: '/patch/badges-jerseys.webp', alt: 'Salary Cap\'s QB board: every player in his team\'s jersey with the team\'s Build-A-Player badge', w: 240, h: 397 },
      items: [
        'We\'ve decided to move away from team logos and player headshots. Every team now has its own Build-A-Player badge, and every player is shown in his team\'s jersey. The logos will likely not be coming back',
        'New 3D jerseys for football and basketball, with flat ones available in Settings',
        'We\'re continuing to improve the new designs, so expect more updates to the badges and jerseys',
      ],
    },
    {
      name: 'New Mode: The 2M Drill',
      image: { src: '/patch/2m-drill.webp', alt: 'The 2M Drill: the Giants down 27-26 at Washington\'s 20 with 2:16 left, both teams set on the field and the play call below', w: 240, h: 511 },
      items: [
        'A new drive every day: take over at the end of a real game and call the plays to win it',
        'All 22 players run each snap live, and the booth calls every tackle, breakup, drop and sack',
        'Read the defense\'s look and call a run, pass, RPO or trick play, with timeouts, the sideline and the field goal unit in hand',
        'Every drive is graded against how NFL play-callers handled the same spot',
        'A day streak, a best score to chase, and 2x speed',
      ],
    },
    {
      name: 'Friends and Profile',
      items: [
        'Challenge a friend: both builds use the same spins and the higher overall wins',
        'Change your username in Profile, once every 30 days',
      ],
    },
    {
      name: 'Career',
      items: [
        'Two-way WR/DB in Career and College Football, playing snaps on both sides of the ball',
        'Past Careers: every finished career is saved in full, season by season',
        'Basketball: All-Stars are named at the break, and the All-Star Game is played that Sunday',
        'New award screens for MVP, the other season awards and records',
      ],
    },
    {
      name: 'Franchise',
      items: [
        'Franchise Sandbox: edit any player\'s ratings from his player page (tap a grade), turn injuries off, and force through a trade the other team turned down',
        'A Settings tab: salary cap, job security, Sandbox and a simpler look for older phones and computers',
        'The coaching carousel: turn Job security off in Settings and your head coach can be fired after a bad stretch, or hired away by another team after a winning run',
        'NBA: the All-Stars named at midseason',
        'Football: extension talks during the season',
        'Skip the draft: every pick is made off the board and the roster\'s needs',
        'NBA: the real draft lottery every year',
      ],
    },
    {
      name: 'Gameplay',
      items: [
        'Blacktop: stamina matters more, a contested shot is harder to make, and the arrow keys move as well as WASD',
        'WR catch mini games have wider catch windows',
        'Dunk Contest judges score the way the real contest does',
        'Soccer: stars play the whole match far more often',
        'Every mode pays 5% more coins',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Skipping a College Football kickoff no longer freezes the game',
        'The go route\'s touchdown in Third & Long now goes on the board',
        'Career\'s weekly stat line is easier to read',
      ],
    },
    {
      name: 'Performance',
      items: [
        'Screens run smoother: jerseys and badges show up as they scroll into view',
        'Smoother play over long sessions',
      ],
    },
  ],
}
const NOV_26 = {
  id: '2026-11-26',
  major: true,
  date: 'NOV 26',
  fullDate: 'NOV 26, 2026',
  sections: [
    {
      name: 'New Sport: Soccer',
      image: { src: '/patch/world-cup-build.webp', alt: 'A World Cup striker build: Pelé\'s Brazil No. 10 kit, with Cristiano Ronaldo, Messi, Ronaldo, Zidane, Batistuta, Henry, Klose and Drogba on the nine ratings, 99 overall', w: 240, h: 484 },
      items: [
        'Build a striker from nine ratings, from Pace and Finishing to Heading and Composure',
        'Two pools: the Champions League\'s 36 clubs, and World Cup legends from Pelé and Maradona to Messi and Cristiano Ronaldo',
        'Simulate Season plays the Champions League or the World Cup live, match by match, with key moments as real chances: penalties, free kicks, one-on-ones, volleys and headers',
        'Salary Cap and the leaderboards',
      ],
    },
    {
      name: 'New: Soccer Career',
      items: [
        'Start at the academy trials, sign with a club and play across Europe\'s top leagues, with relegation and a second tier',
        'European nights in the Champions League, Europa League and Conference League',
        'Play for any of 211 nations at the World Cup, the Euros, the Copa América or AFCON',
        'Transfer windows, release clauses and the Ballon d\'Or',
      ],
    },
    {
      name: 'New Mode: Basketball Franchise',
      items: [
        'Take over any NBA team as its general manager, with three save slots, in Full or Light',
        'Build your players PG to C, each replacing a starter, and hire your coach',
        'The real cap: luxury tax, both aprons, Bird rights, rookie scale and max deals',
        'An 82-game season, the trade deadline, the play-in and best-of-seven playoffs',
        'Trades with any team, and other teams call with offers of their own',
        'The draft lottery and draft, re-signings, free agency and a history of every season',
      ],
    },
    {
      name: 'New: Blacktop Overhaul',
      items: [
        'You control your player now: move, dribble, shoot, block and steal yourself, in real time on the stick',
        'Play 1v1, 2v2 or King of the Hill against the CPU in Practice, at four levels, as any of 37 stars',
        'Flick the stick for crossovers, step-backs and spins; time the shot meter, where green goes in',
        'Real half-court lines on every court, and every rating counts: quick guards are quicker, bigs block shots',
      ],
    },
    {
      name: 'Trait Auction Overhaul',
      items: [
        'Its own card on Home in football, basketball and soccer; Compete is retired',
        'The room draws the position when it fills: QB, RB or WR in football, guard or big in basketball, striker in soccer',
        'Better cards come up more often, and a card nobody bids on goes back in the deck with its grade showing',
        'Fill your five slots first and everyone else\'s open slots go to a random draw',
      ],
    },
    {
      name: 'Football Franchise',
      items: [
        'Trades with any team, a trade finder, and free agents all year',
        'Make your own cuts to 53, with dead money shown',
        'League rules: salary cap, injuries and Sandbox, each on or off',
        'Signed in, your franchises save to your account',
      ],
    },
    {
      name: 'Career',
      items: [
        'Press conferences before each season',
        'Basketball: All-Star Saturday with the 3-Point Contest and the Slam Dunk Contest',
        'Durability matters much more: a strong body gets hurt far less often',
      ],
    },
    {
      name: 'College Football',
      items: [
        'TE, DL and DB added, with their stats and awards, and all six positions can go on to the NFL Draft',
      ],
    },
    {
      name: 'Builder Pass and BAP Pro',
      items: [
        'Black Friday: the Builder Pass is 50% off ($4.49) through Nov 30',
        'BAP Pro monthly: the first month is 50% off',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Career progress is kept when the page reloads',
        'The game no longer stops working when left open overnight',
        'Simulate Season keeps the same team if the page reloads mid-spin',
      ],
    },
  ],
}
const NOV_18 = {
  id: '2026-11-18',
  date: 'NOV 18',
  fullDate: 'NOV 18, 2026',
  sections: [
    {
      name: 'New Mode: Franchise',
      items: [
        'Take over any NFL team as its general manager and run it season after season, with three save slots',
        'Build your players on the build screen: each one replaces the best starter at his position, and the setup shows who he replaces',
        'Build as many players as you want, every spot at a position if you like',
        'Hire your head coach: spin his ratings, pick his style, name him and give him a face',
        'Full or Light: Full is every week and every offseason step, about 30 minutes a season; Light is the season in three stretches and the offseason in three steps, about 5 minutes',
        'Every game is simulated with full box scores, injuries, stats, the trade deadline and front-office calls',
        'Game day: watch your game drive by drive with the field, play-by-play, scoring and the box score, and play key moments as real snaps',
        'Key moments show each call as play art: the formation, the routes and the ball carrier\'s path',
        'The field graphic follows real rules: each team defends one end and they switch after the 1st and 3rd quarters',
        'Real rosters, real 2026 contracts and the real salary cap, with dead money, restructures and the franchise tag',
        'The coaching carousel: Black Monday, keep or fire your coordinators, interviews and hires around the league',
        'Re-sign your players, then bid in a three-day free agency against the other 31 teams',
        'League teams cut their overpaid veterans before free agency, so the market is real names',
        'The draft: scout the class all season, the Senior Bowl, the combine, visits, and seven rounds on draft night',
        'Late-round gems and early busts come from the players themselves, not a set number each year',
        'Awards, All-Pros, Coach of the Year, franchise records and a History tab with every team\'s real past: Super Bowl wins and the last ten seasons',
        'Around the League follows the whole league, from the preseason picks to each week\'s scores and big games',
        'In Light: adjust re-sign offers (his ask or 5% to 10% under, and 1 to 5 years) and free agent offers (Fair or Strong, 1 to 5 years)',
        'Sandbox: add your own build to the draft class',
      ],
    },
    {
      name: 'Career',
      items: [
        'Award races all season: MVP, OPOY and DPOY in football, with a top-ten board week by week and a 50-voter ballot at the end',
        'Comeback Player of the Year (football) and Sixth Man of the Year (basketball)',
        'The award race sits in a thin bar above the schedule; tap it to open the board',
        'The draft now uses the real 2026 order and class, team needs and positional value',
        'Interviews can be skipped, and you can sit out the combine',
        'Real NFL schedules: division games home and away and the league\'s rotation; the NBA plays 82',
        'The top grades are earned: A to A+ and A+ to S cost more development points',
        'Basketball development points follow your NBA seasons, not your age',
        'Change your jersey number from EDIT in the Career hub, next to your face',
        'New start buttons: Enter the Draft and Start in College',
        'Positions on the creator now run QB, RB, WR, TE, OL, DL, LB, DB, K',
      ],
    },
    {
      name: 'New: Player Faces',
      items: [
        'Every made-up player and coach now has a face',
        'Create your own in Career and Franchise: skin tone, hair, beard and more',
      ],
    },
    {
      name: 'Box Scores',
      items: [
        'Redesigned: the final and the score by quarter first, then team stats side by side and the game\'s leaders',
        'Player stats one team at a time, in larger type, with empty rows hidden',
      ],
    },
    {
      name: 'Home',
      items: [
        'Franchise replaces Squad Builder on football\'s Home',
        'The sport picker gives football and basketball more room; soccer and baseball are coming soon',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Blacktop: the build page spins the right pool (an All-Time build no longer turns every pick into a 67)',
        'Blacktop lobby: one spot per player, so the same player can no longer hold both sides',
        'Basketball Daily: the run is kept if the page reloads',
        'The spun player card stops above the bottom ad, and on Mac only the ad takes clicks',
        'iPad: basketball build page trait cards no longer stack on each other',
        'All-Time season leaders show the right rank',
        'Ratings updated: 46 grades on 18 players',
      ],
    },
  ],
}
const NOV_10 = {
  id: '2026-11-10',
  date: 'NOV 10',
  fullDate: 'NOV 10, 2026',
  sections: [
    {
      name: 'New Mode: College Football',
      items: [
        'All-Time pool: flip the switch on the first screen and the wheels deal each school\'s legends, one to three at QB, RB and WR (Stanford: Luck, Plunkett and Elway)',
        'The first school is now a scholarship decision: your stars, national rank and the 10 schools offering you, by talent',
        'Name your player on the offers screen: the name follows him through college and into his NFL Career',
        'Transfer opens the portal: the schools that want you now, and a big season (record, a title run, the Heisman) can move your stock up a level',
        'Return to school up to twice; transfer as often as you like',
        'A new season moves the rosters on: juniors and seniors are gone, and the best sophomores and freshmen take over a class older',
        'Player classes checked against real rosters',
        'The Playoff bracket fills in below the live games as you play',
        'College Football Sandbox is a 5,000-coin unlock',
        'Draft stock weighs the rating and the season against the other players at the position, and the defenses faced',
        'Stats reflect the schedule: an SEC slate is tougher to throw on than a MAC one',
        'The Heisman race goes to the best players on the best teams, receivers included',
        'Bowl, playoff and Super Bowl names are bigger on the live game card',
        'Added College Football: spin a conference, then one of its starters',
        'QB, RB and WR, with every FBS team and its real 2026 players',
        'A full season with the AP Top 25, conference title games and the 12-team Playoff',
        'The season plays out live, game by game, like a football season',
        'Title games, Playoff games and bowls play out live on the scoreboard',
        'Heisman ceremony with the finalists and the vote count, position awards and All-Americans',
        'Draft stock after every season: a scouting report with the projected round and picks, what scouts like and question, and the board at the position',
        'After a season: enter the NFL Draft, return to school for another year, or transfer',
        'Enter the NFL Draft turns a college build into a Career, and the college draft stock sets where he goes in the draft',
        'Every trait drops two grades on the jump to the NFL (A+ to A-, B to C+), except Size',
        'Sandbox works in College Football too',
      ],
    },
    {
      name: 'New Position: Linebacker',
      items: [
        'Added LB in Current and All-Time pools',
        'Nine ratings: Range, Size, Power, Tackling, Block Shed, Zone Instincts, Pass Rush, Play Recognition and Leadership',
        'Added LB to Squad Builder and Career',
        'All-Time LB legends now have their ESPN headshots',
        'New key moment: Zone Drop',
        'A season tracks tackles, TFLs, sacks, QB hits, passes defended and interceptions, with a DPOY race',
      ],
    },
    {
      name: 'New Position: Offensive Line',
      items: [
        'Added OL in Current and All-Time pools: tackles, guards and centers',
        'Nine ratings: Size, Length, Anchor, Pass Pro, Run Block, Mobility, Blitz Pickup, Discipline and Pancake',
        'Added OL to Squad Builder and Career',
        'OL has its own lineman figure on Home, the build screen and the season page',
        'New key moments: Pass Pro and Seal the Edge',
        'A season tracks sacks, pressures and QB hits allowed, penalties and pancakes, with an All-Pro team in place of an award',
      ],
    },
    {
      name: 'Career',
      items: [
        'Football seasons now have a bye week, between Weeks 5 and 14 like the NFL\'s: put in extra work on a position drill for a shot at a trait upgrade, or rest for a guaranteed durability boost',
        'Linebacker honors now read the whole season: tackles, TFL, sacks, picks, passes defended and forced fumbles, tilted to how he plays. A pass-rushing backer with 10 sacks no longer needs 125 tackles for a Pro Bowl',
        'Linebacker sacks count a little more toward legacy',
        'Added Start in College for QB, RB and WR: pick from school offers, play a season or two, then enter the draft',
        'In college the build plays two grades higher on every trait except Size',
        'Teams now rise and fall more over the years',
        'A team\'s offense and defense now match its unit grades, and every team has a coaching grade',
        'Contender, In the mix and Rebuilding now follow those grades',
        'Hot streaks and cold stretches now always show in the stats, and they last 4 games (8 in basketball)',
        'RBs, WRs and TEs land on teams with a good quarterback and line more often',
        'New starters entering the league are now rated like today\'s starters, so the league no longer fills up with bad quarterbacks',
        'Football players can now sign record contracts when their play earns it',
        'Traits now close with age: physical traits first, then skills, and mental traits never',
        'A trait costs double in its last year or two before it closes',
        'Starting durability now comes from the player\'s frame, his weight for his height',
        'Height and weight now show in Career',
        'Durability no longer drops every season: most knocks heal over the offseason',
        'Change the jersey number after the draft or in any offseason',
        'The playoff matchups show each team\'s real chances',
        'Every basketball playoff series and every football playoff game now has a key moment',
        'A last-shot moment in a series now decides that game, not the whole series',
        'Football\'s last-play moments now only come up when the game is close at the end',
      ],
    },
    {
      name: 'Key Moments',
      items: [
        'Every football mini game now shows all 22 real players with their names and numbers',
        'Combine and training camp drills now play in an empty stadium',
        'Throwing Velocity has a new look: a radar board, a real net and target, and a QB who reacts to each throw',
        'Bench Press has a new look: side-on in the combine hall, with a spotter, scouts and the prospects reacting to the set',
        'Throwing games: receivers with strong hands and body control come down with more contested catches',
        'Bomb It and Third & Long: after the catch, receivers can juke the first tackler (more often with a better After Catch rating) for a first down or a touchdown, and a double tap is a pump fake that makes the defenders bite',
        'Linemen keep their feet and hands moving through the play',
        'After a touchdown, defenders no longer all strike the same pose at the same moment',
        'Player names on the field are drawn in the same retro pixels as the players',
        'Pass Pro is a fight for leverage: hold SLIDE OUTSIDE or SLIDE INSIDE to keep him in front of you through the whole down, against a speed rush, an inside move and a bull rush',
        'New LB key moment, Hit Stick: read the back, slide to his hole and time the tackle. Perfect timing is a hit stick and can force a fumble',
        'New RB and WR key moment, Kick Return: one real kickoff. Get under the ball by its shadow, then run it back with the arrows or a thumbstick behind blocks that come and go. Get it past the 30; take it all the way and the touchdown counts on the scoreboard',
        'Zone Drop: the ball hangs in the air longer',
        'Hot Read and Zone Drop: the circles start on the receivers instead of jumping onto them',
        'Moment cards and mini game text now use the player\'s name',
      ],
    },
    {
      name: 'Blacktop',
      items: [
        'New look for Blacktop: a broadcast score bug, a play-by-play lower third, and a night court under the lights',
        'The lobby is a matchup board: both teams face to face, a seat for every player, and a tip-off when it fills',
        'The builds are on the game screen, under the play-by-play',
        'The rim only rattles on a miss or a dunk; a clean make moves the net',
        'New final screen with the MVP and every line',
      ],
    },
    {
      name: 'Home',
      items: [
        'Football positions are split into offense and defense: tap DEFENSE at the end of the bar',
        'Kicker is coming soon: it has a locked tab at the end of the defense',
        'Offense and defense: every position now has one player respin a spin (OL had two)',
        'Home on phones is less zoomed in: everything is a size down with more room between sections, and the logo fits on screen',
      ],
    },
    {
      name: 'Stats',
      items: [
        'WRs and TEs now have drops: in the season stat line, Career\'s season-by-season table and Career analytics, with drop rate',
        'Hands decides it: the surest hands drop one or two balls a year, the worst six or more',
        'Elite pass rushers are steadier: fewer games without a sack and more multi-sack games',
        'Elite WRs and TEs have far fewer near-empty games',
      ],
    },
    {
      name: 'Squad Builder',
      items: [
        'Added a Current / All-Time switch for football and basketball',
        'All-Time puts the builds on a franchise\'s legends',
      ],
    },
    {
      name: 'Profile and Shop',
      items: [
        'Four new avatars: No. 1 Fan, Underdog, Ankle Breaker and Play Caller',
        'Career and Squad Builder titles now count toward Rings on the profile',
      ],
    },
    {
      name: 'Rosters',
      items: [
        'Added Damar Hamlin to the Bills in place of C.J. Gardner-Johnson',
        'Added Mitchell Evans to the Panthers in place of Ja\'Tavion Sanders',
        'Moved Jessie Bates III to the Jaguars, and DeMarcco Hellams starts for the Falcons',
        'Moved Nique Clifford to the Thunder and Walter Clayton Jr. to the Mavericks',
        'Moved Jordan Davis and Davon Godchaux to the Jaguars, with DaVon Hamilton out on injured reserve',
        'Added Ty Robinson to the Eagles\' starting DTs and Christen Miller to the Saints\'',
        'Updated Ja\'Kobi Lane height and weight',
        'Rating updates for Amon-Ra St. Brown, Darren Waller, Tommy Tremble, Chuba Hubbard, Kyle Monangai, Nik Bonitto, Jonathon Cooper, Christian Watson and Foyesade Oluokun',
        'NBA ratings updated from the Nov 2-9 games: 30 players, including Jalen Brunson, Victor Wembanyama, Giannis Antetokounmpo, Stephen Curry and Shai Gilgeous-Alexander',
        'Moved Andre Cisco to the Lions',
        'Moved Cam Jurgens to the Ravens. Lane Johnson retired: Drew Kendall and Markel Bell start on the Eagles line',
        'Released Kendre Miller from the Saints, and Audric Estime joins their backfield',
        'Rating updates for quarterbacks Jacoby Brissett, Jameis Winston, Michael Penix Jr., C.J. Stroud, Jordan Love, Dak Prescott, Justin Herbert, Baker Mayfield, Drake Maye, Sam Darnold and Daniel Jones',
        'Rating updates for running backs Jaylen Warren, Jonathan Taylor, Omarion Hampton, Braelon Allen, Kenneth Walker III, Bucky Irving and Jonah Coleman',
        'Rating updates for receivers Jaylen Waddle, Zay Flowers, Khalil Shakir, Jahan Dotson, CeeDee Lamb, Ja\'Marr Chase, Puka Nacua, Matthew Golden, Luther Burden III, DeMario Douglas, KC Concepcion, Denzel Boston, DK Metcalf, KaVontae Turpin, George Pickens and Jameson Williams',
        'Rating updates for tight ends George Kittle, Sam LaPorta, Darnell Washington, Harold Fannin Jr., Brock Bowers and Tucker Kraft',
        'Rating updates for defensive linemen Chase Young, David Bailey, George Karlaftis, Carl Granderson and Quinnen Williams',
        'Rating updates for defensive backs Deonte Banks, Amani Hooker, Renardo Green, Evan Williams, Jacob Parrish, Denzel Ward, Xavier McKinney and Caleb Downs',
        'Rating updates for linebackers Alex Singleton, Nakobe Dean, Ernest Jones IV, Anthony Hill Jr., Jacob Rodriguez, Arvell Reese, Carson Schwesinger, Barrett Carter, Isaiah McDuffie, Terrel Bernard and Dorian Williams',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Fixed Blacktop 1v1 games not counting toward the Blacktop 1v1 missions',
        'Fixed a Career season playing with no scores: the season starts over from Week 1 and the career is kept',
        'Fixed league leaders always showing the player at No. 8',
        'Fixed an offensive lineman\'s sacks allowed missing in a Career playoff game',
        'Fixed the All-Time Offensive Line season page listing the team’s current line: it now lines up the franchise’s legends',
        'Fixed playoff games ending in a tie with no overtime',
        'Fixed the QB Super Bowl Performance box not matching the Super Bowl line in the game log',
        'The Super Bowl now reads "vs" in the game log, not "@"',
        'Fixed the highlight on the Season, Player, Team and Career tabs in Career sliding in from the bottom of the screen',
        'Fixed impossible football scores like 4 points',
        'Fixed teams scoring fewer points than the player\'s touchdowns',
        'Fixed the NBA Finals bracket showing the result before the games were played',
        'Fixed the playoff bracket showing the wrong opponent',
        'Fixed basketball standings sometimes being one win off',
        'Fixed the menu on the first season screen opening the final report',
        'Fixed signing out on the profile page opening an old screen',
        'Fixed the DB jersey number sitting too low on the final report',
        'Fixed DL trait names getting cut off on Home',
        'Fixed crossed lines on the build screen on smaller laptop screens',
        'Interception leaders now change from year to year like the real NFL',
      ],
    },
  ],
}
const NOV_7 = {
  id: '2026-11-07',
  date: 'NOV 7',
  fullDate: 'NOV 7, 2026',
  sections: [
    {
      name: 'New Key Moment: Get a Bucket',
      image: { src: '/patch/get-a-bucket.webp', alt: 'Get a Bucket: five on five in a packed arena, the ball handler at the top of the key with the stick and shoot buttons', w: 240, h: 520 },
      items: [
        'Added Get a Bucket for guards: five on five, one possession, score before the shot clock',
        'Move with the stick or the arrows',
        'Change sides to cross over, roll the stick to spin',
        'Same meter as Clutch Shot, and layups use it too',
        'The green gets smaller the deeper you shoot and bigger the more open you are',
        'Pass to an open teammate and he shoots it',
      ],
    },
    {
      name: 'Key Moments',
      items: [
        'Added Lockdown, Fast Break and Alley-Oop for basketball',
        'New retro pixel look for every Advanced mini game',
        'Turn it off with Retro mini games in settings',
        'Every Advanced mini game now shows a how to play clip',
        'First-person 40, 3/4 sprint and bench',
        'New look for the juke and tackle moments',
        'Playoff snow and rain now show up in football mini games',
        'Every combine drill now gets one redo, and the better run counts',
        'Alley-Oop is now two taps: jump, then throw it down',
        'Throwing moments: tap for a lob, hold for a bullet',
      ],
    },
    {
      name: 'Career',
      image: { src: '/patch/durability.webp', alt: 'The new Durability row under the traits, raised with development points', w: 320, h: 185 },
      items: [
        'Spend development points on Durability for fewer injuries and a longer career',
        'Durability now decides how often injuries happen',
        'Playing through an injury now costs durability',
        'More realistic injuries: concussions and most injuries never end a season',
        'Making the last play of a playoff game now always wins it',
        'Final scores now match what happened in the mini game',
        'DB careers now track targets, catches and passer rating allowed',
        'Added a passes defended record',
      ],
    },
    {
      name: 'Squad Builder',
      items: [
        'The season is now played as your team: your players on a real roster',
        'New season screen built around your team',
        'Picking your team now opens over the build page',
      ],
    },
    {
      name: 'Spin',
      items: [
        'On a team with two QBs, a respin now always gives you the other one',
        'The idle wheel spin is back on phones',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'iPad now uses the phone layout and scrolls',
        'Fixed black boxes around some bottom ads',
        'Fixed bottom ads covering buttons',
        'Fixed cones shaking in the 3-cone drill',
        'Fixed Jump the Route calling a loss a big gain',
        'Fixed defenders celebrating plays they gave up',
        'Fixed two players wearing the same number',
        'Guest stats now carry over when you sign in',
      ],
    },
  ],
}
const NOV_5 = {
  id: '2026-11-05',
  date: 'NOV 5',
  fullDate: 'NOV 5, 2026',
  ratings: true,
  sections: [
    {
      name: 'New Position: Defensive Line',
      items: [
        'Added DL in Current and All-Time pools',
        'Added DL to Squad Builder and Career',
        'New key moments: Pass Rush and Stuff the Run',
      ],
    },
    {
      name: 'Combine',
      items: [
        'Rebuilt every combine drill',
        '40 and 3/4 sprint: alternate left and right as fast as you can',
        '40, sprint and bench results now depend on your position',
        'Your combine card now shows the time on the clock',
        'Added a skip combine button',
      ],
    },
    {
      name: 'Key Moments',
      image: { src: '/patch/bomb-it.webp', alt: 'Bomb It, rebuilt: a deep ball in the air over a real stadium field' },
      items: [
        'Rebuilt every key moment and camp drill',
        'Real players on both teams, with their numbers and names',
        'Two-Minute Drill is now a full drive',
        'New key moment: Fourth & Goal for QB, RB, WR and TE',
        'Added Practice in settings and on the key moments switch',
        'More positions can now get the same moments',
        'Moments now only show up in close playoff games and every Super Bowl and NBA Finals',
        'Landing a moment now usually wins the game',
      ],
    },
    {
      name: 'Ranks',
      items: [
        'Ranks replaces Hall in the dock',
        'Added online rating, Blacktop, top 20 Players of the Day and records for both sports',
        'Achievements and cards moved to your profile',
      ],
    },
    {
      name: 'Career',
      items: [
        'Added season by season stats',
        'New careers pick their mini games: Advanced, Simple or None',
        'Simple brings back the classic mini games',
        'Advanced is the new full-screen games, None simulates them from your grades',
        'Change it any time on the career screen',
        'Added position picker on new career',
        'Draft picks now follow team needs',
        'Career card now shows your player',
        'Share card now shows your all-time rank',
        'Team-colored confetti for winning a title',
        'Awards and Rookie of the Year now give a dev point, on top of All-Pro',
        'RBs no longer get an extra dev point',
      ],
    },
    {
      name: 'Profile and Cards',
      items: [
        'New card look with team colors, logo and jersey number',
        'New Cards panel on your profile with recent pulls and your closest set',
        'Completing a set now notifies you',
        'Fixed the set complete button',
        'Best Builds now split into Current and All-Time',
        'Removed spotlights',
      ],
    },
    {
      name: 'Sandbox',
      items: [
        'Added Starters Only: one wheel, starters only, no respins',
      ],
    },
    {
      name: 'Home',
      items: [
        'A new Home screen',
        'New mode cards',
        'Coming back from a mode now keeps your spot',
        'The game opens faster',
      ],
    },
    {
      name: 'Salary Cap and Depth Chart',
      items: [
        'New look for both',
        'Salary Cap seasons now use the full season screen',
      ],
    },
    {
      name: 'Coins',
      items: [
        'Players of the Day now pays 1,000 / 750 / 500 / 350 / 200 coins',
        'Weekly Cup now pays 5,000 / 2,000 / 1,000, then 500 for 4th to 10th',
        'Fixed coins changing when a save didn\'t go through',
        'Boosts now cost 100 / 75 / 50 coins',
      ],
    },
    {
      name: 'XP',
      items: [
        'Seasons past 50 of the same mode in a day now give half XP',
      ],
    },
    {
      name: 'Rosters',
      items: [
        'Added Dillon Gabriel, Drew Allar, George Holani, Laquon Treadwell and Jalen Farmer',
        'Removed Joe Mixon, Darius Slayton, Kevin Porter Jr., Andy Dalton, Deshaun Watson, J.J. McCarthy, Mason Rudolph, Kayshon Boutte, Christian Haynes and Jake Haener',
        'Moved Joe Milton III to the Eagles and Jacoby Brissett to the Ravens',
        'Updated Onyeka Okongwu and Nate Ament height and weight',
      ],
    },
    {
      name: 'Fixes',
      items: [
        'Fixed Salary Cap and Depth Chart getting covered by the bottom ad',
        'Fixed Home button graying out',
        'Injuries now show up far less often in regular seasons',
      ],
    },
  ],
}
export const PATCH_NOTES = [DEC_17, DEC_2, NOV_26, NOV_18, NOV_10, NOV_7, NOV_5]
export const WHATS_NEW = PATCH_NOTES[0]
const KEY = 'bap_whatsnew'
export const whatsNewSeen = () => { try { return localStorage.getItem(KEY) === WHATS_NEW.id } catch { return true } }
export const markWhatsNewSeen = () => { try { localStorage.setItem(KEY, WHATS_NEW.id) } catch {} }
