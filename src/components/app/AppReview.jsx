import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { APP_PLATFORM, IS_APP } from '../../lib/platform'
import { reviewPageUrl } from '../../lib/storeLinks'
import { markRated } from '../../lib/reviewAsk'
import { sfx } from '../../lib/juice'
import { IconClose } from './icons'
import FeedbackModal from '../FeedbackModal'

// The review screen (app only; when it comes up: lib/reviewAsk.js), after the owner's reference: the laurels and
// five stars, HELP US GROW, one line, the players (the shop's own avatar art and the real account count), the
// players' reviews, then "Not happy? Send feedback" and the one key. Both ways out are always there: RATE goes to
// the system's own rating sheet (Apple 5.6.1: no custom stars, no rewards), feedback to the feedback form, with no
// "do you like it?" filter in front of either (review gating is against both stores' rules).

// ── REAL PLAYER REVIEWS GO HERE (owner) ─────────────────────────────────────────────────────────────────────────
// Only genuine reviews, word for word, with the reviewer's handle and where it was posted, as it shows there.
// None are vetted yet, so the carousel stays hidden until this has some.
//   { title: 'Their headline', text: 'The review, exactly as written', name: '@handle', source: 'App Store', stars: 5 }
const REVIEWS = []

// the count under the title (owner 12-15: not the accounts, the feedback players have sent): supabase/feedback_count.sql
// exposes only the number; nothing shows until it's in
let players = null
async function loadPlayers() {
  if (players != null || !supabase) return players
  const r = await supabase.rpc('feedback_count').then(x => x, () => null)
  players = typeof r?.data === 'number' ? r.data : (r?.data != null ? Number(r.data) : null)
  return players
}
// (the star the crest and the review cards draw: lost with the laurels on 12-15, so the screen crashed when it opened)
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.83 6.07 6.65.73-4.95 4.5 1.37 6.55L12 17.1l-5.9 3.35 1.37-6.55-4.95-4.5 6.65-.73z" fill="currentColor" /></svg>
const roundDown = n => (n >= 10000 ? `${(Math.floor(n / 1000) * 1000).toLocaleString('en-US')}+` : n >= 1000 ? `${(Math.floor(n / 100) * 100).toLocaleString('en-US')}+` : null)


export default function AppReview({ onClose }) {
  const [count, setCount] = useState(players)
  const [rated, setRated] = useState(false)
  const [feedbackUser, setFeedbackUser] = useState(null)   // null = closed
  useEffect(() => { let on = true; loadPlayers().then(v => { if (on) setCount(v) }); return () => { on = false } }, [])
  const joined = count ? roundDown(count) : null
  const writeUrl = reviewPageUrl(APP_PLATFORM === 'web' ? 'ios' : APP_PLATFORM)

  const rate = async () => {
    sfx('tap')
    markRated()
    setRated(true)
    if (!IS_APP) return
    try {
      const { InAppReview } = await import('@capacitor-community/in-app-review')
      await InAppReview.requestReview()
    } catch (e) { console.warn('[review] sheet failed', e) }
  }
  // the store's own page (Capacitor hands itms-apps:// and market:// to the system)
  const write = () => { sfx('tap'); if (IS_APP) window.location.href = writeUrl; else window.open(writeUrl.replace(/^itms-apps:/, 'https:'), '_blank') }
  const feedback = async () => {
    sfx('tap')
    const { data } = supabase ? await supabase.auth.getSession() : { data: null }
    setFeedbackUser(data?.session?.user ?? false)
  }

  return (
    <div className="ag-screen rv-screen" role="dialog" aria-label="Rate Build-A-Player">
      <div className="rv-wrap">
        <div className="rv-top">
          <button className="ag-round-btn" onClick={onClose} aria-label="Close"><IconClose size={16} /></button>
        </div>

        {/* our crest (owner 12-15: no laurels): five stars rising in an arc, the middle one biggest */}
        <div className="rv-crest rv-crest--arc" aria-hidden="true">
          {[0, 1, 2, 3, 4].map(i => <span key={i} className={`rv-arc-star rv-arc-star--${i}`}><Star /></span>)}
        </div>

        <h1 className="rv-title">Help us grow</h1>
        <p className="rv-sub">Rate Build-A-Player 5 stars to help more players find the game.</p>

        {joined && <p className="rv-join"><b>Join {joined} players</b> who've sent their feedback</p>}

        {REVIEWS.length > 0 && (
          <div className="rv-cards" role="list">
            {REVIEWS.map(r => (
              <figure key={`${r.name}-${r.title}`} className="rv-card" role="listitem">
                <span className="rv-card-stars" aria-label={`${r.stars} out of 5 stars`}>{Array.from({ length: r.stars }, (_, i) => <Star key={i} />)}</span>
                {r.title && <b className="rv-card-title">{r.title}</b>}
                <blockquote>{r.text}</blockquote>
                <figcaption>{r.name}{r.source && <span>, {r.source}</span>}</figcaption>
              </figure>
            ))}
          </div>
        )}

        <div className="rv-actions">
          <button className="rv-feedback" onClick={feedback}>Not happy? Send feedback</button>
          {!rated
            ? <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={rate}>Continue</button>
            : writeUrl
              ? <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={write}>Write a review</button>
              : <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={onClose}>Done</button>}
        </div>
      </div>
      {feedbackUser !== null && <FeedbackModal user={feedbackUser || null} isBucket={false} onClose={() => setFeedbackUser(null)} />}
    </div>
  )
}
