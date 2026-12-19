import { useState } from 'react'
import './footer-v2.css'
import { supabase } from '../lib/supabase'
import FeedbackModal from './FeedbackModal'
import { track } from '../lib/track'
import { SOCCER_LIVE } from '../lib/soccerLive'
import { IS_APP } from '../lib/platform'
import Wordmark from './Wordmark'
import { NEW_WORDMARK } from '../lib/wordmark'
import { IconX, IconDiscord } from './app/icons'

// ── PrizePicks (partner): our own placement at the top of the footer, built after their 16x9 offer art
// (Product/NFL/iPhone Explainer/Player Picks - 16x9): the logo, New Users, the offer in their wide heavy
// letters, the phone on the bright side of the purple. Their logo file as it came; the phone is a small web
// copy of their mockup. The offer and the fine print are theirs word for word (talking points, Nov 9 2026: play $5,
// get $50; the legal line from their "New User Offer_ PLAY $5, GET $50" art): change them only from a new sheet of theirs.
// (noreferrer: the click reaches them the way a typed address does, with no page behind it. Their link carries the
// code, so nothing is lost.) Brand rules kept: the wordmark with its P, nothing green on the purple, the legal line in a mono face
const PP_LINK = 'https://link.prizepicks.com/LME0/BUILD'
// Off until PrizePicks gives the green light on this placement (the owner, 2026-11-10; their agreement wants written
// approval for anything we build ourselves). Flip to true to show it: nothing else to change
// (website only, owner 11-30: never in the app or app-clean, the offer, its art and its fine print)
const PP_LIVE = !IS_APP
// (spot: where it is, for the click count; cls: the home page's two places, owner 12-19: on a computer it sits under
// Players of the Day, on a phone in the footer as before: pp.css shows each only at its width)
export function PartnerBanner({ sport, low = false, spot = null, cls = '' }) {
  if (!PP_LIVE) return null
  return (
    <div className={`pp-wrap${low ? ' pp-wrap--low' : ''}${cls ? ` ${cls}` : ''}`}>
      <div className="splash-site-footer-head pp-head">Partner Offer</div>
      <a className="pp-banner" href={PP_LINK} target="_blank" rel="sponsored noopener noreferrer"
        onClick={() => track('partner_click', { app: sport, meta: { partner: 'prizepicks', spot: spot ?? (low ? 'footer-low' : 'footer-home') } })}
        onAuxClick={e => { if (e.button === 1) track('partner_click', { app: sport, meta: { partner: 'prizepicks', spot: spot ?? (low ? 'footer-low' : 'footer-home'), aux: true } }) }}
        aria-label="PrizePicks. New users: play $5, get $50 in bonus lineups. Claim the offer with code BUILD.">
        <span className="pp-copy">
          <img className="pp-logo" src="/sponsors/prizepicks-logo.svg?v=2" alt="PrizePicks" width="954" height="241" loading="lazy" decoding="async" draggable={false} />
          <span className="pp-new">New Users</span>
          <span className="pp-offer">Play $5 <br />Get $50</span>
          <span className="pp-sub">In <b>Bonus Lineups</b></span>
        </span>
        <span className="pp-cta">
          <span className="pp-claim">Claim Offer</span>
          <span className="pp-code"><span>or use code <b>BUILD</b></span> <span>when you sign up</span></span>
        </span>
        <img className="pp-phone" src="/sponsors/prizepicks-phone.webp?v=2" alt="" width="560" height="1159" loading="lazy" decoding="async" draggable={false} />
      </a>
      <p className="pp-legal">$50 provided as Lineups only for PlayerPicks. 18+ in eligible areas; restrictions apply. Void where prohibited. See prizepicks.com/newuseroffer for details. Build-A-Player may earn a commission.</p>
      {/* the help line stands on its own, under the fine print, larger and brighter than it (their words, pulled out of the legal line) */}
      <p className="pp-help">Play responsibly. Call <a href="tel:18004262537">1-800-426-2537</a> or visit <a href="https://www.ncpgambling.org" target="_blank" rel="noopener noreferrer">ncpgambling.org</a>.</p>
    </div>
  )
}

const HoopU = () => (
  <svg className="hoop-u-svg" viewBox="0 0 68 90" fill="none" aria-hidden="true">
    <circle cx="34" cy="14" r="14.4" fill="#f97316"/>
    <path d="M8 24 L18 88 L50 88 L60 24" stroke="white" strokeWidth="6" strokeLinejoin="round" fill="none"/>
    <line x1="17" y1="25" x2="38" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="27" y1="25" x2="48" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="41" y1="25" x2="20" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="51" y1="25" x2="30" y2="88" stroke="white" strokeWidth="3.5"/>
    <line x1="5" y1="26" x2="63" y2="26" stroke="white" strokeWidth="5" strokeLinecap="round"/>
  </svg>
)

// home: the home page's footer, where the partner offer leads. Everywhere else it sits under the link columns, over the
// Playmaker Games line (the owner, 2026-11-11)
// (owner 11-30, "work on the footer UI": a studio's footer. The mark and the wordmark over the sport's disclaimer and the
// follow keys; the links in three groups; the studio, the fine print, Privacy and Terms on the base line. It lays itself
// out by its own width (container ppfoot), so a reading page's narrower column gets the mid layout)
const BLURB = {
  baseball: 'Fan-made baseball player builder. Not affiliated with Major League Baseball, the MLBPA, or any of their teams or players.',
  soccer: 'Fan-made soccer player builder. Not affiliated with FIFA, UEFA, any league or club, or FIFPRO.',
  cbb: 'Fan-made college basketball player builder. Not affiliated with the NCAA, any college conference or university, or the NBA.',
  bucket: 'Fan-made NBA player builder. Not affiliated with the NBA, the NBPA, or any of their members.',
  nfl: 'Fan-made NFL and college football player builder. Not affiliated with the NFL, the NFLPA, the NCAA, any college conference or university, or any of their members.',
}
const X_URL = 'https://x.com/Build_A_Player'
const DISCORD_URL = 'https://discord.gg/zdZBu2VjUD'
const EXT = { target: '_blank', rel: 'noopener noreferrer' }

// X and Discord as keys: under the disclaimer on a wide footer, the fourth cell of the link grid on a phone (CSS shows one)
const Follow = ({ where }) => (
  <div className={`sft-follow sft-follow--${where}`}>
    <div className="sft-head">Follow</div>
    <div className="sft-keys">
      <a className="sft-key" href={DISCORD_URL} {...EXT} aria-label="Join the Build-A-Player Discord"><IconDiscord size={21} /></a>
      <a className="sft-key" href={X_URL} {...EXT} aria-label="Build-A-Player on X"><IconX size={18} /></a>
    </div>
  </div>
)

export default function SiteFooter({ sport = 'nfl', onWiki, home = false }) {
  const isBucket = sport === 'bucket' || sport === 'cbb'
  // null = closed; otherwise holds the signed-in user (or false when signed out)
  const [feedbackUser, setFeedbackUser] = useState(null)
  const openFeedback = async () => {
    const { data } = supabase ? await supabase.auth.getSession() : { data: null }
    setFeedbackUser(data?.session?.user ?? false)
  }
  // the app has no website footer (owner 11-30): its links live in More / Settings, the maker's mark on Home
  if (IS_APP) return null

  return (
    <footer className="splash-site-footer sft">
      {PP_LIVE && home && <PartnerBanner sport={sport} cls="pp-wrap--foot" />}
      <div className="sft-main">
        <div className="sft-brand">
          <a className="sft-lockup" href={isBucket ? '/bucket' : sport === 'soccer' ? '/soccer' : '/'} aria-label={isBucket ? 'Build-A-Bucket' : 'Build-A-Player'}>
            {/* (the website: the lettering is the logo, owner 12-16; the old mark stays in the app) */}
            {!NEW_WORDMARK && <img className="sft-mark" src="/bap-mark.webp" alt="" width="800" height="345" loading="lazy" decoding="async" draggable={false} />}
            <span className="sft-wm"><Wordmark tail={isBucket ? <>B<HoopU />CKET</> : null} /></span>
          </a>
          {/* (owner 12-16, a cleaner footer: the sport's disclaimer under the lettering is folded into the one short
              legal line at the foot; the follow keys are their own column) */}
        </div>
        <nav className="sft-cols" aria-label="Site">
          <div className="sft-col">
            <div className="sft-head">Games</div>
            <a className="sft-link" href="https://32-0game.com" {...EXT}>32-0</a>
            <a className="sft-link" href="https://whosthatprospect.com" {...EXT}>Who's That Prospect</a>
            {/* Depth Chart left Home for Final Drive (owner 11-30): it lives here, under Who's That Prospect */}
            <a className="sft-link" href="/depth-chart" onClick={e => { if (window.__bapPage?.sport === 'nfl') { e.preventDefault(); window.dispatchEvent(new CustomEvent('bap:nav', { detail: 'depth-chart' })) } }}>Depth Chart</a>
          </div>
          <div className="sft-col">
            <div className="sft-head">Help</div>
            <a className="sft-link" href="/wiki" onClick={onWiki ? e => { e.preventDefault(); onWiki() } : undefined}>Wiki</a>
            <a className="sft-link" href="/?about">About</a>
            <button type="button" className="sft-link sft-link--btn" onClick={openFeedback}>Send Feedback</button>
            <a className="sft-link" href="mailto:buildaplayer@outlook.com">buildaplayer@<wbr />outlook.com</a>
          </div>
          <Follow where="col" />
        </nav>
      </div>
      {/* (the partner offer is Home's alone, owner 12-01) */}
      <div className="sft-base">
        <a className="sft-maker-link" href="https://playmkr.net" {...EXT} aria-label="Playmkr, the studio behind Build-A-Player"><img className="sft-maker" src="/playmkr.png" alt="Playmkr" width="1272" height="283" loading="lazy" draggable={false} /></a>
        <p className="sft-legal">{`© ${new Date().getFullYear()} Playmaker Games LLC. A fan project, not affiliated with or endorsed by any league, team, players' association${SOCCER_LIVE ? ', FIFA' : ''} or college.`}</p>
        <div className="sft-base-end">
          <nav className="sft-legal-links" aria-label="Legal">
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms</a>
          </nav>
          <a href="https://www.playwire.com/contact-direct-sales" rel="noopener" target="_blank" className="sft-playwire">
            <img src="https://www.playwire.com/hubfs/Powered-by-Playwire-Badges/Ads-Powered-by-playwire-2021-standalone-small-white-300px.png" alt="Ads Powered by Playwire" width="140" height="39" loading="lazy" />
          </a>
        </div>
      </div>
      {feedbackUser !== null && (
        <FeedbackModal user={feedbackUser || null} isBucket={isBucket} onClose={() => setFeedbackUser(null)} />
      )}
    </footer>
  )
}

// The footer at the foot of the dock's pages on the website (Shop, Daily, Ranks, Profile: owner 12-01), without the
// partner offer (Home's alone). Never in the app.
export function ScreenFooter({ sport }) {
  if (IS_APP) return null
  const sp = sport ?? window.__bapPage?.sport
  return <div className="screen-foot"><SiteFooter sport={sp === 'bucket' ? 'bucket' : sp === 'soccer' ? 'soccer' : 'nfl'} /></div>
}
