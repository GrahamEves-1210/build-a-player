import { andList, word, n0 } from './wikiBits'
import { XP, COINS, SEASONS_FULL_XP, BOOSTS, CUP_COINS } from '../../lib/progress'
import { TIER_XP, TIERS, PASS_PRICE, PASS_COINS, SEASONS as PASS_SEASONS } from '../../lib/pass'
import { COIN_PACKS } from '../../lib/coins'
import { PRO_PRICE } from '../../lib/webCheckout'
import { ACHIEVEMENTS } from '../../lib/achievements'
import { REFERRAL_COINS } from '../../lib/referral'
import { SOCCER_LIVE } from '../../lib/soccerLive'

// Rewards: XP and levels, the Daily tab, coins, the Shop, the Builder Pass, BAP Pro, cards and achievements, and the
// leaderboards (the Ranks tab; its own page until 12-03). Every number is read from the modules the game pays and
// prices from. (The website's wiki never mentions the app.)
const fmtDay = s => new Date(`${s}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
const today = () => new Date().toISOString().slice(0, 10)

export function RewardsPage() {
  const pass = PASS_SEASONS.find(s => today() < s.end) ?? PASS_SEASONS[PASS_SEASONS.length - 1]
  return (
    <>
      <p className="wk-lead">Games earn XP, which fills the levels and the Builder Pass, and coins, which buy cosmetics in the Shop. Nothing for sale changes a rating. Rewards need an account; a guest's games earn neither.</p>

      <h2 id="xp">XP and coins</h2>
      <div className="wk-table-wrap">
        <table className="wikitable">
          <thead><tr><th>Season result</th><th className="num">XP</th><th className="num">Coins</th></tr></thead>
          <tbody>
            <tr><td>Season played</td><td className="num">{XP.season}</td><td className="num">{COINS.season}</td></tr>
            <tr><td>Each win</td><td className="num">–</td><td className="num">{COINS.winNfl} football, {COINS.winNba} basketball{SOCCER_LIVE ? `, ${COINS.winSoccer} soccer` : ''}</td></tr>
            <tr><td>Winning season</td><td className="num">{XP.winning}</td><td className="num">–</td></tr>
            <tr><td>Made the playoffs</td><td className="num">{XP.playoffs}</td><td className="num">{COINS.playoffs}</td></tr>
            <tr><td>Won the title</td><td className="num">{XP.ring}</td><td className="num">{COINS.ring}</td></tr>
            <tr><td>Won the season award</td><td className="num">{XP.award}</td><td className="num">{COINS.award}</td></tr>
          </tbody>
        </table>
      </div>
      <p>A day's first {SEASONS_FULL_XP} seasons pay full XP and the rest pay half. Every {n0(TIER_XP)} XP is a level, up to {TIERS}, and levels start over with each Builder Pass season. Coins also come from online games, a free daily drop in the Shop, card sets, achievements and inviting friends ({n0(REFERRAL_COINS)} coins each when a friend plays his first season). Coin packs start at {n0(COIN_PACKS[0].coins)} for ${COIN_PACKS[0].usd}.</p>

      <h2 id="daily">Daily</h2>
      <p>The Daily tab has three missions a day and a login streak. The Daily Challenge gives everyone the same position and spins, one run each. The Weekly Cup adds up a week of Daily Challenge overalls and pays the top ten, {n0(CUP_COINS[0])} coins for first. Players of the Day are the five who earned the most XP.</p>

      <h2 id="shop">Shop</h2>
      <p>The Shop sells cosmetics only: avatars, name colors, nameplates, victory effects and sounds, Blacktop courts and more. It also sells boosts ({andList(Object.values(BOOSTS).map(b => b.name))}) and the Sandbox unlocks.</p>

      {pass && (
        <>
          <h2 id="pass">Builder Pass</h2>
          <p>A two-month season of rewards earned with XP. {pass.name}, {pass.title}, runs from {fmtDay(pass.start)} to {fmtDay(pass.end)}. The free track has rewards for every signed-in player; the premium track adds one on every tier and costs {PASS_PRICE} or {n0(PASS_COINS)} coins.</p>
        </>
      )}

      <h2 id="pro">BAP Pro</h2>
      <p>An optional subscription at {PRO_PRICE.month} a month or {PRO_PRICE.year} a year. It removes ads, adds 50% to coins from games, doubles the free daily coins, opens the Pro Vault of members-only cosmetics and puts a Pro badge on the leaderboards.</p>

      <h2 id="cards">Cards and achievements</h2>
      <p>Every player a spin lands on goes into the card binder on the profile, with a rarity set by his rank in his pool. Cards fill sets, such as every player a franchise has had, and a finished set pays XP and coins. There are {ACHIEVEMENTS.length} achievements, each paying XP and coins, and a few unlock cosmetics that can't be bought.</p>

      <h2 id="leaderboards">Leaderboards</h2>
      <p>The Ranks tab holds the leaderboards in three groups. Online ranks the online rating, games played and Blacktop wins. Today covers the Daily Challenge, the Salary Cap board, the Weekly Cup and Players of the Day. Records are kept by sport and, in football, by position. Only signed-in players' saved games count, and Sandbox never does.</p>
      <p>A player's profile shows his trophies, his best build at each position, his card binder and his achievements.</p>
    </>
  )
}
export const REWARDS_TOC = [
  ['xp', 'XP and coins', 'xp level season rewards coins earn free daily coin packs invite referral'],
  ['daily', 'Daily', 'missions streak daily challenge weekly cup players of the day'],
  ['shop', 'Shop', 'shop cosmetics avatar boosts 2x xp coin rush hot hand quick heal'],
  ...(PASS_SEASONS.length ? [['pass', 'Builder Pass', 'builder pass season tiers premium free']] : []),
  ['pro', 'BAP Pro', 'subscription pro no ads vault badge'],
  ['cards', 'Cards and achievements', 'cards binder rarity legend epic rare sets achievements'],
  ['leaderboards', 'Leaderboards', 'ranks leaderboard online rating records profile best builds'],
]
