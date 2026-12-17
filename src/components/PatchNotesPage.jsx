import { Helmet } from 'react-helmet-async'
import LegalShell, { Sec, L } from './LegalShell'
import { PATCH_NOTES } from '../lib/whatsNew'
import './patch-notes-page.css'

// build-a-player.com/patch-notes (owner 12-17: "have the patch notes have its own URL and I can link it with a
// high-level summary"): every update's notes, newest first, the same ones the game opens after an update
// (lib/whatsNew.js), on the About and Privacy pages' frame. An update's Ratings tab stays in the game: no public
// ratings pages (owner 12-15).
export default function PatchNotesPage({ onBack }) {
  const latest = PATCH_NOTES[0]
  return (
    <LegalShell title="Patch Notes" updated={`Latest update ${latest.fullDate}`} onBack={onBack}>
      <Helmet>
        <title>Patch Notes | Build-A-Player</title>
        <meta name="description" content={`What's new in Build-A-Player, update by update. Latest: ${latest.sections.slice(0, 4).map(s => s.name).join(', ')}.`} />
        <link rel="canonical" href="https://build-a-player.com/patch-notes" />
      </Helmet>
      {PATCH_NOTES.map(n => (
        <Sec key={n.id} id={`u-${n.id}`} title={n.fullDate}>
          {n.sections.map(s => (
            <div key={s.name} className="pn-sec">
              <h3 className="pn-name">{s.name}</h3>
              {s.image && <img className="pn-img" src={s.image.src} alt={s.image.alt} width={s.image.w ?? 240} height={s.image.h ?? 409} loading="lazy" decoding="async" />}
              <L items={s.items} />
            </div>
          ))}
        </Sec>
      ))}
    </LegalShell>
  )
}
