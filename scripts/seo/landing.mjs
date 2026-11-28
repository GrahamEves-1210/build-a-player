// The static content baked into dist/soccer.html and dist/baseball.html (scripts/prerender-soccer.mjs,
// prerender-baseball.mjs): what crawlers that don't run JavaScript read, and what shows for the moment before React
// mounts and replaces #root. Plus the page's JSON-LD (the game, and the FAQ), which sits in <head> and stays.
// Every grade and name is read from src/data through scripts/seo/sports.mjs.
import { SITE, esc, letter, topOf, loadSoccer, loadBaseball } from './sports.mjs'

const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`

function examples(sport, names) {
  const out = []
  for (const n of names) {
    const p = sport.people.find(pp => pp.name === n)
    if (!p) continue
    const x = p.primary
    const best = topOf(x).slice(0, 3).map(e => `${sport.attr[e.t].label} ${letter(e.g)}`).join(', ')
    out.push(`<li><a href="${sport.path}/ratings/${p.slug}">${esc(p.name)}</a> (${esc(x.teamName)}${x.kind === 'legend' ? ', legend' : ''}, ${esc(x.posShort)}): ${esc(best)}</li>`)
  }
  return out.join('\n          ')
}
const faqLd = faq => ld({ '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
const gameLd = ({ name, path, desc, genre }) => ld({ '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'],
  name, url: SITE + path, description: desc, genre: ['Sports', genre], applicationCategory: 'GameApplication',
  operatingSystem: 'Any (web browser)', gamePlatform: 'Web browser', inLanguage: 'en',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@type': 'Organization', name: 'Build-A-Player', url: SITE } })
const faqHtml = faq => faq.map(([q, a]) => `<h3>${esc(q)}</h3>\n        <p>${esc(a)}</p>`).join('\n        ')

export async function soccerLanding({ title, desc }) {
  const s = await loadSoccer()
  const traits = Object.values(s.attr).map(a => a.label)
  const faq = [
    ['What is Build-A-Player Soccer?', 'A free soccer player creator in the browser. Each spin of the wheel lands on a real player, and you keep one of his nine ratings. Fill all nine and your striker gets an overall rating and a full season to play.'],
    ['Can I create my own footballer from real players?', `Yes. The wheel holds ${s.people.length} real forwards, wingers and midfielders: the Champions League clubs, Europe's top leagues and the World Cup legends of 48 nations. Your striker is built one trait at a time from them.`],
    ['What ratings does a striker have?', `Nine: ${traits.join(', ')}. Each is graded from F up to S.`],
    ['How are the player ratings made?', 'Club players are graded from the last two seasons of match data: goals against expected goals, shot quality, take-ons, chances created, aerial duels and tracked top speeds. Size comes from height and weight. World Cup legends are graded at their peak.'],
    ['What does an S grade mean?', 'S is the top of the scale, about the best 1.5 percent of the pool in that trait. An A is elite, a B is a solid starter, a C is below the line.'],
    ['Is Build-A-Player Soccer free?', 'Yes. It plays in any web browser with no download.'],
  ]
  const body = `<main class="seo-prerender seo-landing">
        <h1>Build a Soccer Player</h1>
        <p>Build-A-Player Soccer is a soccer player creator built on real players. Spin the wheel, land on a real forward or midfielder from Europe&rsquo;s top clubs or a World Cup legend, and take one part of his game for your own No. 9. Then play the season: the Champions League or the World Cup, the Golden Boot race and the Ballon d&rsquo;Or.</p>
        <h2>How it works</h2>
        <ol>
          <li>The first wheel lands on a club or a nation, the second on one of its players.</li>
          <li>Take one of his nine grades. Everything else about him is gone.</li>
          <li>Fill all nine slots and your striker has an overall rating.</li>
          <li>Play the season match by match, with the goals, the table and the awards.</li>
        </ol>
        <h2>Position and ratings</h2>
        <p>Every build is a striker. The wheel deals strikers, wingers and attacking, central and defensive midfielders, all graded on the same nine striker traits: ${esc(traits.join(', '))}.</p>
        <h2>Players on the wheel</h2>
        <ul>
          ${examples(s, ['Kylian Mbappé', 'Erling Haaland', 'Harry Kane', 'Lamine Yamal', 'Pelé', 'Ronaldo'])}
        </ul>
        <p><a href="/soccer/ratings">Every soccer player&rsquo;s ratings</a></p>
        <h2>Questions</h2>
        ${faqHtml(faq)}
      </main>`
  return { body, head: `${gameLd({ name: 'Build-A-Player Soccer', path: '/soccer', desc, genre: 'Soccer' })}\n    ${faqLd(faq)}` }
}

export async function baseballLanding({ title, desc }) {
  const s = await loadBaseball()
  const lab = ks => ks.map(k => s.attr[k].label).join(', ')
  const BAT = ['contact', 'power', 'eye', 'avoidK', 'gap', 'speed', 'baserunning', 'fielding', 'arm', 'clutch']
  const PIT = ['velocity', 'movement', 'breaking', 'changeup', 'control', 'command', 'stamina', 'groundball', 'composure', 'pitchIQ']
  const faq = [
    ['What is Build-A-Player Baseball?', 'A free baseball player creator in the browser. Each spin of the wheel lands on a real major leaguer, and you keep one of his ten ratings. Fill all ten and your player gets an overall rating and a 162-game season.'],
    ['Can I build my own MLB player?', `Yes. Build a batter or a pitcher from ${s.people.length} real players: every club's 2026 lineup core and pitching staff, plus each franchise's legends.`],
    ['What are the batter ratings?', `${lab(BAT)}.`],
    ['What are the pitcher ratings?', `${lab(PIT)}.`],
    ['How are the player ratings made?', 'Current players are graded from the 2025 and 2026 seasons, with 2026 counting double: batted-ball and plate-discipline data, sprint speed, arm strength, defensive runs and win probability added. Legends are graded on their years with the club.'],
    ['What does an S grade mean?', 'S is the top of the scale, about the best 1.5 percent of the pool in that trait. An everyday regular sits around C+ to B.'],
    ['Is Build-A-Player Baseball free?', 'Yes. It plays in any web browser with no download.'],
  ]
  const body = `<main class="seo-prerender seo-landing">
        <h1>Build a Baseball Player</h1>
        <p>Build-A-Player Baseball is a baseball player creator built on real major leaguers. Spin the wheel, land on a player from today&rsquo;s rosters or a franchise legend, and take one part of his game for your own hitter or pitcher. Then play a 162-game season: the pennant race, the postseason series by series, and the MVP and Cy Young votes.</p>
        <h2>How it works</h2>
        <ol>
          <li>Pick a batter or a pitcher.</li>
          <li>The first wheel lands on a club, the second on one of its players.</li>
          <li>Take one of his ten grades. Everything else about him is gone.</li>
          <li>Fill all ten slots, then play the season game by game.</li>
        </ol>
        <h2>Positions and ratings</h2>
        <p><strong>Batters</strong> (C, 1B, 2B, 3B, SS, LF, CF, RF, DH): ${esc(lab(BAT))}.</p>
        <p><strong>Pitchers</strong> (starters, relievers and closers): ${esc(lab(PIT))}.</p>
        <h2>Players on the wheel</h2>
        <ul>
          ${examples(s, ['Aaron Judge', 'Shohei Ohtani', 'Bobby Witt Jr.', 'Tarik Skubal', 'Paul Skenes', 'Babe Ruth'])}
        </ul>
        <p><a href="/baseball/ratings">Every baseball player&rsquo;s ratings</a></p>
        <h2>Questions</h2>
        ${faqHtml(faq)}
      </main>`
  return { body, head: `${gameLd({ name: 'Build-A-Player Baseball', path: '/baseball', desc, genre: 'Baseball' })}\n    ${faqLd(faq)}` }
}
