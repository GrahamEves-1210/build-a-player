// SIXTY FEET on the dev server: the game screen straight on practice against the CPU, with seeded cards for both
// sides (lib/sixty/core.js botCards), so the screen can be played and checked before the lobby and build are in.
//   ?sixty=play                 a game (a new seed each time)
//   &seed=ABC123                the same cards and rolls again
//   &home=0|1                   who bats last (0: this device, which then pitches the top of the 1st)
//   &fast=1                     shorter beats between pitches
//   &watch=1                    a spectator's screen: the CPU on both sides
//   &room=ABC123&vid=..&key=..  a real SixtyRoom instead (VITE_LIVE_URL=ws://localhost:8787 for wrangler dev)
// Never in a build: main.jsx only loads it under import.meta.env.DEV.
import { useMemo, useState } from 'react'
import SixtyGame from './SixtyGame.jsx'
import { practiceRoom, onlineRoom } from '../../lib/sixty/net.js'
import { botCards, cleanSixty, cardOf } from '../../lib/sixty/core.js'

import SixtyTurnDev from './SixtyTurnDev.jsx'

export default function SixtyDev() {
  return /[?&]sixty=turn\b/.test(location.search) ? <SixtyTurnDev /> : <SixtyPlayDev />
}
function SixtyPlayDev() {
  const q = new URLSearchParams(location.search)
  const [n, setN] = useState(0)
  const [gone, setGone] = useState(false)
  const source = useMemo(() => {
    const room = (q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (room.length === 6) return onlineRoom({ code: room, hello: { vid: q.get('vid') || `dev${Math.floor(Math.random() * 1e6)}`, key: q.get('key') || undefined } })
    const seed = (q.get('seed') || `D${Math.floor(Math.random() * 1e6)}`).toUpperCase() + (n ? `-${n}` : '')
    const clean = [cleanSixty(botCards(seed, 'dev0', 0.8), seed, 'dev0'), cleanSixty(botCards(seed, 'dev1', 0.6), seed, 'dev1')]
    const names = [q.get('name') || 'Guest', 'CPU']
    const home = q.get('home') === '0' ? 0 : q.get('home') === '1' ? 1 : undefined
    // (the lobby's match, as SixtyLobby hands it over; &fast=1 runs the room here with short beats instead)
    const cards = clean.map((c, i) => cardOf(c, names[i]))
    if (q.get('watch') === '1') return practiceRoom({ seed, cards: clean.map((c, i) => cardOf(c, names[i])), names: ['CPU', 'CPU 2'], home, seats: clean.map(c => ({ cards: c })), watch: true, fast: q.get('fast') === '1' })
    if (q.get('fast') !== '1') return { match: { practice: true, code: seed, seat: 0, players: [{ name: names[0] }, { name: 'CPU', cpu: true, bot: true }], cards, clean, home, secret: `${seed}:dev` } }
    return practiceRoom({ seed, cards, names, me: 0, home, seats: clean.map(c => ({ cards: c })), fast: true })
  }, [n]) // eslint-disable-line react-hooks/exhaustive-deps
  if (gone) return <div className="sx-game" style={{ display: 'grid', placeItems: 'center' }}><button type="button" className="sx-done" onClick={() => { setGone(false); setN(x => x + 1) }}>PLAY AGAIN</button></div>
  if (source.match) return <SixtyGame key={n} match={source.match} net={null} onEnd={r => { console.info('[sixty] onEnd', r.box?.score); setGone(true) }} onLeave={() => setGone(true)} />
  return <SixtyGame key={n} source={source} onLeave={() => { source.send({ t: 'quit' }); source.close(); setGone(true) }} />
}
