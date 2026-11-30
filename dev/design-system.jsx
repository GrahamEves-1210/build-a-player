// The design system's reference sheet (dev only: /dev/design-system.html on the dev server).
// No query: the sheet, every sport at phone width (390) and football + basketball at computer width (1280), each an
// iframe so the real media queries apply. ?sport=nfl|bucket|soccer|cfb: one sport's sheet on its own.
import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/app-game.css'
import '../src/components/cfb/cfb.css'
import '../src/styles/bap-ui.css'
import { TitleBar, SectionHead, Stat, StatStrip, TierRing, GradeBadge, Chip, Empty } from '../src/components/ui/Bap'
import { GamesSwitch } from '../src/components/simFlow'
import { GRADE_SPECTRUM } from '../src/lib/gradeColors'

const SPORTS = { nfl: 'Football', bucket: 'Basketball', soccer: 'Soccer', cfb: 'College Football' }
const q = new URLSearchParams(location.search)
const sport = q.get('sport')
const html = document.documentElement
if (sport) {
  if (sport === 'bucket') { html.classList.add('is-bucket'); html.setAttribute('data-sport', 'bucket') }
  if (sport === 'soccer') { html.classList.add('is-soccer'); html.setAttribute('data-sport', 'soccer') }
  if (sport === 'cfb') html.classList.add('is-cfb')
}
document.body.style.margin = '0'
document.body.style.background = '#000'

const Sw = ({ v, name, ink }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
    <span style={{ height: 34, borderRadius: 3, background: `var(${v})`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.14)', display: 'grid', placeItems: 'center', color: ink ? `var(${ink})` : 'transparent', fontFamily: 'var(--bap-label)', fontSize: 14, letterSpacing: 1 }}>Aa</span>
    <code style={{ fontSize: 11, color: 'rgba(255,255,255,.62)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name ?? v.replace('--bap-', '')}</code>
  </div>
)
const Grid = ({ cols = 4, children }) => <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 8 }}>{children}</div>
const Note = ({ children }) => <code style={{ display: 'block', marginTop: -4, fontSize: 12, color: 'rgba(255,255,255,.5)' }}>{children}</code>

function Sheet() {
  const [seg, setSeg] = useState('season')
  const [tab, setTab] = useState(0)
  const wide = window.innerWidth >= 1024
  useEffect(() => {
    const post = () => parent.postMessage({ h: document.documentElement.scrollHeight, sport }, '*')
    post(); const t = setInterval(post, 400); return () => clearInterval(t)
  }, [])
  const games = [
    ['w', 'W', 'Week 9', 'vs Bills', '24', '17', '312 YDS · 3 TD'],
    ['l', 'L', 'Week 10', 'at Chiefs', '20', '27', '268 YDS · 1 INT'],
    ['w', 'W', 'Week 11', 'vs Jets', '31', '10', '355 YDS · 4 TD'],
  ]
  const lead = [[1, 'P. Mahomes', 'KC', '4,183'], [2, 'Guest', 'BUF', '4,051', true], [3, 'J. Burrow', 'CIN', '3,990'], [7, 'L. Jackson', 'BAL', '3,611']]
  const block1 = (
    <>
      <SectionHead small>Tokens · surfaces + accent</SectionHead>
      <Grid cols={4}>
        <Sw v="--bap-bg" /><Sw v="--bap-s1" /><Sw v="--bap-s2" /><Sw v="--bap-s3" />
        <Sw v="--bap-accent" ink="--bap-on-accent" /><Sw v="--bap-accent-ink" /><Sw v="--bap-win" ink="--bap-on-win" /><Sw v="--bap-loss" ink="--bap-on-loss" />
        <Sw v="--bap-gold" ink="--bap-on-gold" /><Sw v="--bap-silver" ink="--bap-on-silver" /><Sw v="--bap-bronze" ink="--bap-on-bronze" /><Sw v="--bap-tie" />
      </Grid>
      <SectionHead small>Text + lines</SectionHead>
      <div className="bap-panel" style={{ display: 'grid', gap: 8 }}>
        <span style={{ color: 'var(--bap-text-1)', fontWeight: 600 }}>text-1 · names, values</span>
        <span style={{ color: 'var(--bap-text-2)', fontWeight: 500 }}>text-2 · secondary lines</span>
        <span style={{ color: 'var(--bap-text-3)', fontWeight: 500 }}>text-3 · labels, captions</span>
        <span style={{ color: 'var(--bap-text-4)', fontWeight: 500 }}>text-4 · empty "--", disabled</span>
        <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
          {['--bap-hair', '--bap-rule', '--bap-line-hi'].map(v => <div key={v} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ flex: 1, height: 2, background: `var(${v})` }} /><code style={{ fontSize: 11, color: 'rgba(255,255,255,.6)' }}>{v.replace('--bap-', '')}</code></div>)}
        </div>
      </div>
      <SectionHead small>OVR tiers · grades</SectionHead>
      <div className="bap-row-of" style={{ flexWrap: 'wrap', gap: 10 }}>
        {[99, 92, 87, 79, 70, 58].map(o => <TierRing key={o} ovr={o} size="sm" />)}
      </div>
      <div className="bap-row-of" style={{ flexWrap: 'wrap', gap: 6 }}>
        {['F', 'D', 'C', 'B+', 'A-', 'S'].map(g => <GradeBadge key={g} g={g} />)}
        {['B', 'A+'].map(g => <GradeBadge key={g} g={g} solid />)}
      </div>
      <Note>GRADE_SPECTRUM: {[...new Set(GRADE_SPECTRUM)].join(' ')}</Note>

      <SectionHead small>Type</SectionHead>
      <div className="bap-panel" style={{ display: 'grid', gap: 10 }}>
        <span className="bap-num" style={{ fontSize: 'var(--bap-d-hero)' }}>94 <small className="bap-eyebrow" style={{ display: 'inline' }}>d-hero 46 · Anton</small></span>
        <span className="bap-title">Season Recap</span><Note>.bap-title · d-1 36 (42 desktop)</Note>
        <span className="bap-title bap-title--2">Franchise</span><Note>.bap-title--2 · d-2 29</Note>
        <span className="bap-title bap-title--3">Pocket Passer</span><Note>.bap-title--3 · d-3 22</Note>
        <span className="bap-label" style={{ fontSize: 'var(--bap-l-1)', letterSpacing: 2.6 }}>Simulate Season</span><Note>label l-1 25 · Bebas</Note>
        <span className="bap-eyebrow">Quarterback · Week 9</span><Note>.bap-eyebrow · l-5 14, 2.4px</Note>
        <p className="bap-text">Body copy is Outfit 14.5 at text-2. Sentences only: never for labels.</p>
      </div>
    </>
  )
  const block2 = (
    <>
      <SectionHead small>Title bar</SectionHead>
      <TitleBar onBack={() => {}} eyebrow="Season 2 · Week 12" title="Simulate Season" end={<button className="bap-pill is-on" type="button">Moments</button>} />

      <SectionHead count="3">Recent Games</SectionHead>
      <div className="bap-list">
        {games.map(([k, r, wk, vs, a, b, line]) => (
          <button key={wk} type="button" className={`bap-row bap-row--stripe bap-row--tall is-${k}`}>
            <span className="bap-row-res">{r}</span>
            <span className="bap-row-main"><span className="bap-row-title">{wk} · {vs}</span><span className="bap-row-sub">{line}</span></span>
            <span className="bap-row-end"><span className="bap-score"><b className="is-me">{a}</b><i>–</i><b>{b}</b></span><span className="bap-row-sub">Final</span></span>
          </button>
        ))}
      </div>

      <SectionHead small end={<button type="button" className="bap-btn bap-btn--ghost bap-btn--sm">All</button>}>League Leaders · Pass Yds</SectionHead>
      <div className="bap-list">
        {lead.map(([n, name, team, v, me]) => (
          <div key={n} className={`bap-row${me ? ' bap-row--stripe is-me' : ''}`}>
            {n <= 3 ? <span className={`bap-place is-${n}`}>{n}</span> : <span className="bap-row-rank">{n}</span>}
            <span className="bap-row-main"><span className="bap-row-title">{name}</span><span className="bap-row-sub">{team}</span></span>
            <span className="bap-stat"><b>{v}</b><small>YDS</small></span>
          </div>
        ))}
      </div>

      <SectionHead small>Panel · stat strip · ring</SectionHead>
      <div className="bap-panel">
        <div className="bap-row-of" style={{ gap: 16, alignItems: 'center' }}>
          <TierRing ovr={91} size="lg" />
          <div className="bap-stack" style={{ '--gap': '6px' }}>
            <span className="bap-eyebrow">Quarterback</span>
            <span className="bap-title bap-title--3" style={{ fontFamily: 'var(--bap-label)', fontSize: 28 }}>Pocket Passer</span>
            <div className="bap-stats"><Stat v={`6'3"`} label="HT" /><Stat v="221" label="WT" /></div>
          </div>
        </div>
        <div style={{ height: 1, background: 'var(--bap-rule)', margin: '14px 0' }} />
        <StatStrip items={[['12-5', 'Record'], ['4,412', 'Pass Yds', 'accent'], ['38', 'TD'], ['#3', 'Seed', 'gold']]} size={26} />
      </div>
      <div className="bap-panel bap-panel--raised"><span className="bap-eyebrow">Raised</span><Note>.bap-panel--raised · s2 + drop</Note></div>
      <Grid cols={2}>
        <div className="bap-panel bap-panel--accent"><span className="bap-title bap-title--3">Picked</span></div>
        <div className="bap-panel bap-panel--team" style={{ '--team': '#00338D' }}><span className="bap-title bap-title--3">Bills</span></div>
      </Grid>
      <div className="bap-stack" style={{ '--gap': '6px' }}>
        <span className="bap-eyebrow">Season · 12 of 17</span>
        <span className="bap-meter" style={{ '--v': 70 }}><i /></span>
      </div>
    </>
  )
  const block3 = (
    <>
      <SectionHead small>Buttons</SectionHead>
      <button type="button" className="bap-play"><b>Play</b><small>QB · Current</small></button>
      <div className="bap-actions">
        <button type="button" className="bap-btn bap-btn--primary bap-btn--lg">Simulate Season</button>
        <button type="button" className="bap-btn bap-btn--square" aria-label="Share"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><polyline points="7 8 12 3 17 8" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg><span>Share</span></button>
      </div>
      <button type="button" className="bap-btn bap-btn--lg bap-btn--block is-locked">9 slots remaining</button>
      <div className="bap-actions">
        <button type="button" className="bap-btn bap-btn--primary">Next Game</button>
        <button type="button" className="bap-btn">Box Score</button>
      </div>
      <div className="bap-row-of" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="bap-btn bap-btn--sm">Secondary sm</button>
        <button type="button" className="bap-btn bap-btn--ghost bap-btn--sm">Ghost</button>
        <button type="button" className="bap-btn bap-btn--gold bap-btn--sm">Claim</button>
        <button type="button" className="bap-btn bap-btn--sm bap-btn--danger">Quit</button>
        <button type="button" className="bap-iconbtn" aria-label="Settings"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="3.2" /><path d="M10.5 2h3l.5 3 2 1 2.6-1.6 2.1 2.1L19.1 9l1 2 2.9.5v3l-3 .5-1 2 1.7 2.6-2.1 2.1-2.6-1.7-2 1-.5 3h-3l-.5-3-2-1-2.6 1.7-2.1-2.1L4.9 15l-1-2L1 12.5v-3l3-.5 1-2-1.7-2.6 2.1-2.1L8 4l2-1z" fillOpacity=".35" /></svg></button>
      </div>

      <SectionHead small>Seg (GamesSwitch) · tabs</SectionHead>
      <GamesSwitch mode={seg} modes={[['season', 'Season'], ['moments', 'Moments'], ['sim', 'Sim All']]} onPick={setSeg} title="HOW TO PLAY IT" sub="3 ways" cls={{ root: 'bap-switch', top: 'bap-switch-top', group: 'bap-seg' }} />
      <div className="bap-seg bap-seg--lg" style={{ '--n': 5 }}>
        {['QB', 'RB', 'WR', 'TE', 'OL'].map((p, i) => <button key={p} type="button" className={i === 0 ? 'is-on' : ''}>{p}</button>)}
      </div>
      <div className="bap-seg" style={{ '--n': 2 }}>
        <button type="button" aria-pressed="true">Current<small>Today's QBs</small></button>
        <button type="button" aria-pressed="false">All-Time<small>The greatest</small></button>
      </div>
      <div className="bap-tabs" role="tablist">
        {['Season', 'Stats', 'Awards', 'Playoffs'].map((t, i) => <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{t}</button>)}
      </div>

      <SectionHead small>Chips · pills</SectionHead>
      <div className="bap-row-of" style={{ flexWrap: 'wrap' }}>
        <Chip tone="gold">Popular</Chip><Chip tone="outline">New</Chip><Chip tone="accent">Starter</Chip><Chip>Week 9</Chip>
        <Chip tone="w">W</Chip><Chip tone="l">L</Chip><Chip tone="live">1,204 Online</Chip>
      </div>
      <div className="bap-row-of" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="bap-pill is-on">Grades On</button><button type="button" className="bap-pill">Moments</button><button type="button" className="bap-pill">Fast</button>
      </div>

      <SectionHead small>Empty state</SectionHead>
      <Empty title="No games yet" line="Play a season and every game lands here, newest first.">
        <button type="button" className="bap-btn bap-btn--primary bap-btn--sm">Start a Season</button>
      </Empty>
    </>
  )
  return (
    <div className="bap-page" style={{ paddingTop: 14, paddingBottom: 28 }}>
      <div className="bap-wrap" style={wide ? { maxWidth: 1224 } : undefined}>
        <div className="bap-row-of" style={{ justifyContent: 'space-between' }}>
          <span className="bap-eyebrow bap-eyebrow--accent">BAP UI · {SPORTS[sport]} · {wide ? 'desktop' : 'phone'}</span>
          <Chip tone="outline">{window.innerWidth}px</Chip>
        </div>
        {wide ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 28, alignItems: 'start' }}>
            <div className="bap-stack">{block1}</div><div className="bap-stack">{block2}</div><div className="bap-stack">{block3}</div>
          </div>
        ) : <>{block1}{block2}{block3}</>}
      </div>
    </div>
  )
}

function Board() {
  const [h, setH] = useState({})
  useEffect(() => {
    const on = e => { if (e.data?.sport) setH(x => ({ ...x, [`${e.data.sport}-${e.data.w ?? ''}`]: e.data.h, [e.source?.frameElement?.id]: e.data.h })) }
    addEventListener('message', on); return () => removeEventListener('message', on)
  }, [])
  const frame = (s, w) => <iframe key={s + w} id={`${s}-${w}`} title={`${s} ${w}`} src={`?sport=${s}`} style={{ width: w, height: h[`${s}-${w}`] ?? 1200, border: 0, display: 'block', background: '#000' }} />
  const lbl = t => <div style={{ font: '400 22px/1 "BAP Bebas", "Bebas Neue", sans-serif', letterSpacing: 2.5, color: '#fff', margin: '0 0 10px' }}>{t}</div>
  return (
    <div id="board" style={{ padding: 24, background: '#000', width: 'max-content' }}>
      <div style={{ font: '400 40px/1 "BAP Anton", Anton, sans-serif', color: '#fff', textTransform: 'uppercase', marginBottom: 6 }}>BAP UI · Design System</div>
      <div style={{ font: '500 15px/1.4 Outfit, sans-serif', color: 'rgba(255,255,255,.6)', marginBottom: 22 }}>src/styles/bap-ui.css · src/components/ui/Bap.jsx · every primitive in every sport, phone 390 and desktop 1280</div>
      {lbl('Phone · 390')}
      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', marginBottom: 28 }}>{Object.keys(SPORTS).map(s => frame(s, 390))}</div>
      {lbl('Desktop · 1280')}
      <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap', width: 1280 * 2 + 20 }}>{Object.keys(SPORTS).map(s => frame(s, 1280))}</div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(sport ? <Sheet /> : <Board />)
