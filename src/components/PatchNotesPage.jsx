import { Helmet } from 'react-helmet-async'
import AppWhatsNew from './app/AppWhatsNew'
import { PATCH_NOTES } from '../lib/whatsNew'

// build-a-player.com/patch-notes (owner 12-17: "its own URL… they should reference the same page, no duplicate"): the
// game's own patch notes screen (AppWhatsNew, the one that opens after an update), opened from the address; its X goes Home
export default function PatchNotesPage({ onBack }) {
  const latest = PATCH_NOTES[0]
  return (
    <>
      <Helmet>
        <title>Patch Notes | Build-A-Player</title>
        <meta name="description" content={`What's new in Build-A-Player, update by update. Latest (${latest.fullDate}): ${latest.sections.slice(0, 4).map(s => s.name).join(', ')}.`} />
        <link rel="canonical" href="https://build-a-player.com/patch-notes" />
      </Helmet>
      <AppWhatsNew onClose={onBack} />
    </>
  )
}
