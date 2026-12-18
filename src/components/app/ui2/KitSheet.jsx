import { createRoot } from 'react-dom/client'
import { SkewButton, MetalTitle, EdgeBadge, ChamferCard, LabeledSelect, Podium, RankRow, PinnedCard } from './kit'
import { IconGift, IconTrophy } from '../icons'

// UI2's reference sheet: every piece of the kit on one scrolling page, for phase-2 work and screenshots. Not imported by
// the app (nothing ships it). On the dev server, in the app preview (README.md "Preview the app"), run in the page:
//   import('/src/components/app/ui2/KitSheet.jsx').then(m => m.mount())
// (mount('bucket') or mount('soccer') for the other sports' colours)
const ROWS = [
  { name: 'Marcus Delaney', pts: 3223596 }, { name: 'jpd_44', pts: 2586577 }, { name: 'Tre Alvarez', pts: 2268142 },
  { name: 'Kofi Mensah', pts: 1854798 }, { name: 'DBK301', pts: 1822550 }, { name: 'nate.o', pts: 1606132 }, { name: 'Ryo Tanaka', pts: 1298569 },
]

function Sheet() {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 3000, overflowY: 'auto', background: 'var(--u2-bg)', padding: 'calc(var(--safe-top) + 16px) 0 40px', display: 'grid', gap: 22, alignContent: 'start' }}>
      <div style={{ display: 'grid', justifyItems: 'center' }}><MetalTitle style={{ fontSize: 46 }}>LEADERBOARDS</MetalTitle></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, padding: '0 16px' }}>
        <LabeledSelect label="LEAGUE" value="FOOTBALL" on />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <LabeledSelect label="MODE" value="QUICK BUILD" />
          <LabeledSelect label="TIME" value="ALL TIME" />
        </div>
      </div>
      <Podium rows={ROWS.slice(0, 3)} />
      <div>{ROWS.slice(3).map((r, i) => <RankRow key={r.name} rank={i + 4} name={r.name} pts={r.pts} me={i === 1} />)}</div>
      <PinnedCard title="SIGN IN" line="Save your score and climb the board." action={<SkewButton variant="ghost">SIGN IN</SkewButton>} />
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12, padding: '0 22px' }}>
        <SkewButton variant="primary" breathe style={{ minHeight: 64 }}>PLAY</SkewButton>
        <SkewButton variant="secondary" tag="NEW">MODE</SkewButton>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <EdgeBadge side="left" title="BUILDER PASS" value="TIER 7" pip={2} hot icon={<img src="/brand/goat/hex-bolt-blue.svg" alt="" />} />
        <EdgeBadge side="right" title="TOURNAMENT" value="TODAY" icon={<IconTrophy size={24} />} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><EdgeBadge side="right" title="FREE 25" value="CLAIM" icon={<IconGift size={24} />} /></div>
      <div style={{ display: 'grid', gap: 12, padding: '0 16px' }}>
        <ChamferCard title="CAREER" on art={<img className="u2-fig" src="/modes/fig-qb.webp" alt="" />} />
        <ChamferCard title="TRAIT AUCTION" line="7 playing" tag="NEW" />
        <ChamferCard title="COLLEGE BASKETBALL" locked />
      </div>
    </div>
  )
}

let root = null
export function mount(sport = null) {
  const h = document.documentElement
  if (sport) { h.classList.toggle('is-bucket', sport === 'bucket'); h.classList.toggle('is-soccer', sport === 'soccer') }
  let el = document.getElementById('u2-kit')
  if (!el) { el = document.createElement('div'); el.id = 'u2-kit'; document.body.appendChild(el) }
  root?.unmount(); root = createRoot(el); root.render(<Sheet />)
}
