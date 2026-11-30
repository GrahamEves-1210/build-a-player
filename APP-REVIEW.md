# App Store review: what Apple asked and how to answer

Apple's message (Oct 31, 2026, on build 1.0 (133)): **Guideline 2.1, Information Needed.** It isn't a rejection for something
broken. Apple wants a screen recording plus five written answers before reviewing. Build 133 shows "Removed", so the
answer goes in with a **new build** from `app-clean`.

## Your steps, in order

1. **New build.** Codemagic → start a build on `app-clean`. Wait for it to show in App Store Connect → TestFlight.
2. **Record the video** on your iPhone from the TestFlight build (shot list below). Control Center → Screen Recording.
   About 3–4 minutes. AirDrop it to the Mac.
3. **Fix two fields** on the 1.0 version page:
   - Support URL: `https://build-a-player.com/support` (not `/privacy`)
   - Description: paste the new one from the "New description" section below
   - Screenshots: the new set from `Desktop/BAP-AppStore-Screens-2026-11` (after the designer's slides are back)
4. **App Review Information:** make sure the review account's username and password are filled in and work. Paste the
   **Reply** below into **Notes** too (Apple asked for both).
5. **Select the new build** on the version page → **Add for Review** → **Submit**.
6. **App Review → the 2.1 message → Reply:** paste the **Reply** below and attach the video.

## Video shot list (one take, start with the app closed)

1. Tap the app icon: launch and Home.
2. **Sign up** with a new email (Profile → Sign in → Create account), set a username. Sign out, **sign in** again.
3. **Build:** spin and fill a football QB, then Simulate Season, and watch a few games.
4. Switch sport to basketball: spin a guard. Open soccer for a second.
5. **Career:** start one, play to draft night.
6. **Blacktop online** (the user-generated content): open a lobby, show the chat, then long-press/tap a player →
   **Report** and **Block** (show both).
7. **Paid content:** Shop → show coins and BAP Pro. On the US storefront tap a purchase to show it opens our website's
   checkout (Stripe) in the browser; you don't need to finish paying.
8. **Account deletion:** More → Settings → Account → **Delete account** → confirm. Show you're signed out.

## Reply (paste in App Review and in the Notes field)

```
Hello, thanks for the review. A screen recording from an iPhone on the latest iOS is attached. It starts at launch and shows sign-up, sign-in, the main modes, Blacktop chat with Report and Block, the Shop, and account deletion.

1. Purpose and audience
Build-A-Player is a sports game for fans aged 12 and up. Players spin to land real NFL, NBA and soccer players, take one trait from each (a quarterback's arm, a guard's handles), and combine them into one player, then simulate a season or a full career with him. It gives sports fans a quick, replayable way to argue "who's the GOAT" and test their knowledge, solo or against friends online.

2. How to use it
No login is needed to play: open the app and tap Spin on Home. To see account features, sign in with the demo account in the Sign-In Information field (Profile → Sign in).
- Build and sim: Home → Spin until every slot is filled → Simulate Season.
- Career: Home → Career → create a player → combine, draft, seasons.
- Online: Play → Blacktop → Quick Match (1v1, 2v2, 3v3) or Practice vs the CPU.
- Daily modes: Daily tab (Salary Cap, Depth Chart, challenges).
- Shop: Shop tab. Account deletion: More → Settings → Account → Delete account.

3. External services
- Supabase: accounts (email, Sign in with Apple, Discord) and the database for saves and leaderboards.
- Cloudflare: website hosting and the real-time multiplayer server (Workers).
- Railway: our game server for results and purchases.
- Stripe: payment for coins and BAP Pro, on our website only (see 4).
- Google Analytics: anonymous usage statistics.
No AI services.

4. Regional differences
The game is the same everywhere. The only difference is purchasing: on the US storefront the Shop links out to our website to buy coins and BAP Pro (allowed in the US); in every other region all purchase buttons are hidden and nothing can be bought in the app.

5. Third-party material
Player names and statistics are factual, publicly available sports data. The iOS app contains no league or team logos and no player photos: every photo is replaced with a drawn jersey, and every logo with a plain text team tag. The app states that it is not affiliated with, endorsed by or sponsored by the NFL, the NBA, their teams or players. The app is not in a regulated industry.

User-generated content: online chat is filtered, and players can report and block others; reports are reviewed by us.
```

## New description (paste over the old one)

```
Every trait comes from a real pro, and no two builds are the same. How good can yours get?

SPIN. PICK. BUILD.
Spin to land a real player, then take one trait: a quarterback's arm, a guard's handles, a striker's finishing. Fill every slot and see your overall, your grades and the archetype you built.

FOOTBALL, BASKETBALL AND SOCCER
Build a QB, RB, WR, TE, OL, DL, LB, DB or K, a guard or big, or a striker. Draft from today's rosters or the all-time greats.

SIMULATE THE SEASON
Game-by-game stats, playoffs, awards and a shot at the title.

CAREER MODE
Up to 20 seasons with one player in football, basketball or soccer. Run the combine, hear your name called on draft night, win the starting job, make the plays that decide big games, sign contracts and chase the Hall of Fame.

FRANCHISE
Take over a team as general manager: the draft, trades, the salary cap and free agency.

PLAY REAL PEOPLE
• Blacktop: real-time 1v1, 2v2 and 3v3 streetball online. Practice against the CPU any time.
• Trait Auction: bid on traits head to head with a $20 budget.
• Compete: everyone gets the same spins, and the best build wins.
• Play a friend: send a code and go 1v1.

DAILY MODES
• Salary Cap: a new board every day.
• The Depth Chart: sort the stars by the stat.
• Daily Challenges and streaks to keep alive.

COME BACK EVERY DAY
Leaderboards, an online rating, a card collection, achievements, and a shop full of nameplates, avatars, courts and victory sounds.

Build-A-Player is not affiliated with, endorsed by or sponsored by the NFL, the NBA, any soccer league, their teams or their players.
```

## Before you submit: check these are true in the build

- [ ] `build-a-player.com/support` exists (Claude: make it if not).
- [ ] Report and Block work in Blacktop chat and Takeover Duo.
- [ ] Delete account works from More → Settings → Account.
- [ ] The demo account signs in.
- [ ] Outside the US storefront no purchase button shows.
- [ ] No logo or photo anywhere in the app build.
