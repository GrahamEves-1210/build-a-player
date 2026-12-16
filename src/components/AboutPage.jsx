import { Helmet } from 'react-helmet-async'
import LegalShell, { Sec, P, Mail, Ext } from './LegalShell'
import { SOCCER_LIVE } from '../lib/soccerLive'
import { IS_APP, APP_LOOK } from '../lib/platform'
import { SITE_SUMMARY, SITE_DESC, MODES } from '../lib/siteCopy'
import { NEW_WORDMARK } from '../lib/wordmark'
import Wordmark from './Wordmark'

// What the game is, where to learn more, and the fine print. The intro and the modes are the site's one description
// of the game (lib/siteCopy.js)

// the phone app has no Franchise (lib/franchiseLive.js, App.jsx): its About doesn't list one (the website's is as it was)
const APP_SUMMARY = SITE_SUMMARY.replace(', a Career from the draft to the Hall of Fame, or a Franchise of your own.', ', or a Career from the draft to the Hall of Fame.')
const APP_MODES = MODES.filter(([t]) => t !== 'Franchise')

export default function AboutPage({ onBack }) {
  return (
    <LegalShell title="Build-A-Player" onBack={onBack} wide>
      <Helmet><title>About Build-A-Player</title><meta name="description" content={SITE_DESC} /></Helmet>
      <Sec id="a-what">
        <div className="lg-about-hero">
          {NEW_WORDMARK ? <span className="lg-about-wm"><Wordmark sizes="300px" /></span> : <img src="/bap-mark.webp" alt="Build-A-Player" className="lg-about-mark" />}
          <P>{IS_APP ? APP_SUMMARY : SITE_SUMMARY}</P>
        </div>
      </Sec>

      <Sec id="a-modes" title="Ways to play">
        <div className="lg-modes">
          {(IS_APP ? APP_MODES : MODES).map(([t, d]) => <div key={t} className="lg-mode"><b>{t}</b><span>{d}</span></div>)}
        </div>
      </Sec>

      <Sec id="a-wiki" title="Learn more">
        <P>The <a className="about-link" href="/wiki">Build-A-Player Wiki</a> explains every mode and mechanic, from spins and overall ratings to how seasons and careers are simulated, and lists every player rating in the game.</P>
      </Sec>

      <Sec id="a-support" title="From the maker">
        <P>Build-A-Player is made by Playmaker Games (<Ext href="https://playmkr.net">Playmkr</Ext>), a small independent studio. Business: <a href="mailto:contact@playmkr.net">contact@playmkr.net</a>. Enjoy it? Check out my college basketball game, <Ext href="https://32-0game.com">32-0game.com</Ext>. If you'd like to support the game, <Ext href="https://buymeacoffee.com/32and0">leave a tip here</Ext>. Ideas, bugs or questions: <Mail />.</P>
      </Sec>

      <Sec id="a-disclaimer" title="Disclaimer">
        <p className="about-disclaimer">Build-A-Player is an independent fan project by Playmaker Games LLC and is not affiliated with, endorsed by, or sponsored by the National Football League, NFL Properties LLC, the National Basketball Association, or any of their teams, players' associations or players.</p>
        <p className="about-disclaimer">League and team names, logos, player names and images belong to their respective owners. No commercial relationship with the NFL, the NBA or their teams is implied.</p>
        <p className="about-disclaimer">Build-A-Player is not affiliated with, endorsed by, or sponsored by the NCAA, any college conference, or any university. School names and logos belong to their owners.</p>
        {SOCCER_LIVE && <p className="about-disclaimer">Build-A-Player is not affiliated with, endorsed by, or sponsored by FIFA, UEFA, any league or club, FIFPRO, or any players. Club and national team names and crests belong to their owners.</p>}
      </Sec>

      {/* (the website's footer carries these under the page now: the app and the classic look keep them) */}
      {(IS_APP || !APP_LOOK) && <>
      <div className="about-footer-links lg-links">
        <a className="about-text-link" href="/wiki">Wiki</a>
        <a className="about-text-link" href="/privacy">Privacy Policy</a>
        <a className="about-text-link" href="/terms">Terms of Service</a>
      </div>

      <a href="https://www.playwire.com/contact-direct-sales" rel="noopener" target="_blank" className="splash-site-footer-playwire" style={{ margin: '18px auto 0' }}>
        <img src="https://www.playwire.com/hubfs/Powered-by-Playwire-Badges/Ads-Powered-by-playwire-2021-standalone-small-white-300px.png" alt="Ads Powered by Playwire" width="140" height="39" loading="lazy" />
      </a>
      </>}
    </LegalShell>
  )
}
