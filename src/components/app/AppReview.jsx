import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { APP_PLATFORM, IS_APP } from '../../lib/platform'
import { reviewPageUrl } from '../../lib/storeLinks'
import { markRated } from '../../lib/reviewAsk'
import { sfx } from '../../lib/juice'
import { IconClose } from './icons'
import { AvatarBadge } from './NameTag'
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

// the shop's illustrated avatars (lib/cosmetics.js), drawn: no photos of anyone
const FACES = ['av-foam', 'av-coach', 'av-mascot', 'av-topdog', 'av-icebath']

// players with an account: the real count, rounded down (58,184 → 58,000+); shows once it's in
let players = null
async function loadPlayers() {
  if (players != null || !supabase) return players
  const r = await supabase.from('accounts').select('id', { count: 'exact', head: true }).then(x => x, () => null)
  players = r?.count ?? null
  return players
}
const roundDown = n => (n >= 10000 ? `${(Math.floor(n / 1000) * 1000).toLocaleString('en-US')}+` : n >= 1000 ? `${(Math.floor(n / 100) * 100).toLocaleString('en-US')}+` : null)

// a laurel branch, flat: pointed leaves in pairs up an arc, a tip leaf at the top (the right one is this, mirrored)
const CX = 62, CY = 56, RAD = 46
const at = deg => [CX + RAD * Math.cos(deg * Math.PI / 180), CY + RAD * Math.sin(deg * Math.PI / 180)]
const LEAF = 'M0 0C4.5-4.6 12-5 17 0C12 5 4.5 4.6 0 0Z'
const LEAVES = Array.from({ length: 7 }, (_, i) => {
  const a = 116 + i * 20, [x, y] = at(a), k = 1 - i * 0.045   // a little smaller toward the tip
  return [[x, y, a + 52, k], [x, y, a + 128, k]]
}).flat()
const [sx, sy] = at(112), [ex, ey] = at(252)
const STEM = `M${sx.toFixed(1)} ${sy.toFixed(1)}A${RAD} ${RAD} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`
function Laurel({ flip = false }) {
  return (
    <svg className="rv-laurel" viewBox="0 0 64 112" style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <path d={STEM} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <g fill="currentColor">
        {LEAVES.map(([x, y, r, k], i) => <path key={i} d={LEAF} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r}) scale(${k.toFixed(2)})`} />)}
        <path d={LEAF} transform={`translate(${ex.toFixed(1)} ${ey.toFixed(1)}) rotate(${252 + 90}) scale(.8)`} />
      </g>
    </svg>
  )
}
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.83 6.07 6.65.73-4.95 4.5 1.37 6.55L12 17.1l-5.9 3.35 1.37-6.55-4.95-4.5 6.65-.73z" fill="currentColor" /></svg>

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

        <div className="rv-crest" aria-hidden="true">
          <Laurel />
          <span className="rv-stars">{[0, 1, 2, 3, 4].map(i => <Star key={i} />)}</span>
          <Laurel flip />
        </div>

        <h1 className="rv-title">Help us grow</h1>
        <p className="rv-line">A rating helps more players find <span className="rv-nw">Build-A-Player</span>.</p>

        {joined && (
          <div className="rv-join">
            <span className="rv-faces">{FACES.map(id => <AvatarBadge key={id} cos={{ avatar: id }} name="" size={34} />)}</span>
            <span className="rv-join-txt">Join <b>{joined}</b> players</span>
          </div>
        )}

        {REVIEWS.length > 0 && (
          <div className="rv-cards" role="list">
            {REVIEWS.map(r => (
              <figure key={`${r.name}-${r.title}`} className="rv-card" role="listitem">
                <span className="rv-card-stars" aria-label={`${r.stars} out of 5 stars`}>{Array.from({ length: r.stars }, (_, i) => <Star key={i} />)}</span>
                {r.title && <b className="rv-card-title">{r.title}</b>}
                <blockquote>{r.text}</blockquote>
                <figcaption>{r.name}{r.source && <span> · {r.source}</span>}</figcaption>
              </figure>
            ))}
          </div>
        )}

        <div className="rv-actions">
          <button className="rv-feedback" onClick={feedback}>Not happy? <u>Send feedback</u></button>
          {!rated
            ? <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={rate}>Rate Build-A-Player</button>
            : writeUrl
              ? <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={write}>Write a review</button>
              : <button className="bap-btn bap-btn--lg bap-btn--block rv-cta" onClick={onClose}>Done</button>}
        </div>
      </div>
      {feedbackUser !== null && <FeedbackModal user={feedbackUser || null} isBucket={false} onClose={() => setFeedbackUser(null)} />}
    </div>
  )
}
