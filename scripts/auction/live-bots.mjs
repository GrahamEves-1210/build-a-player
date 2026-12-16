// Trait Auction against a running live worker (cd live && npx wrangler dev): bot seats queue, bid by the rules, and at
// the end the server's ranking is checked against the same ranking worked out here from the server's own ledger
// (lib/auctionCore rankAuction: team chemistry included), and every sale against the ledger check.
//   LIVE=ws://127.0.0.1:8787 ROOMS=nfl,nfl,bucket bash scripts/auction/run.sh scripts/auction/live-bots.mjs
import { auctionCoreKit, rankAuction, canTopLot, maxBidLot, minNext, ledgerOk, chemOf, spinOf } from '../../src/lib/auctionCore.js'
import '../../src/lib/soccerAuction.js'
import '../../src/lib/baseballAuction.js'
import '../../src/lib/collegeAuction.js'

const LIVE = process.env.LIVE || 'ws://127.0.0.1:8787'
const ROOMS = (process.env.ROOMS || 'nfl').split(',')
let fails = 0
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg) } }
const stats = { rooms: 0, lots: 0, doubles: 0, doublesSold: 0, replaced: 0, chemSlots: 0 }

function seat(sport, i, tag) {
  return new Promise(resolve => {
    const vid = `bot-${tag}-${i}-${Math.random().toString(36).slice(2, 7)}`
    const me = { t: 'hello', vid, dev: `dev-${vid}`, name: `Bot${tag}${i}`, key: `k-${vid}` }
    const q = new WebSocket(`${LIVE}/auction/q?sport=${sport}&pos=any`)
    q.onopen = () => q.send(JSON.stringify(me))
    q.onmessage = e => {
      const msg = JSON.parse(e.data)
      if (msg.t !== 'match') return
      q.close()
      const ws = new WebSocket(`${LIVE}/auction/room/${msg.code}`)
      let prevL = null, kit = null, lastN = -1, bidTimer = null
      const lead = m => m.players[0]?.vid === vid
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', vid, key: me.key }))
      ws.onmessage = ev => {
        const s = JSON.parse(ev.data)
        if (s.t !== 'state' || !s.m || !s.st) return
        const { m, st } = s
        kit ??= auctionCoreKit(m.sport, m.pos)
        if (prevL && st.L !== prevL && lead(m)) ok(ledgerOk(prevL, st.L, m, kit), `${m.code} lot ${st.n}: the server's ledger passes the check`)
        if (lead(m) && st.stage === 'sold' && st.n !== lastN) {
          lastN = st.n; stats.lots++
          if (st.lot?.pair) { stats.doubles++; if (st.sold) stats.doublesSold++ }
          if (st.sold && Object.values(st.L.won[st.sold.vid] ?? {}).some(w => w.replaced && w.name === st.lot.name)) stats.replaced++
        }
        prevL = st.L
        if (st.stage === 'lot' && st.lot) {
          ok(st.lot.val === undefined && (!st.lot.pair || st.lot.pair.val === undefined), 'a new card is face down, both halves')
          clearTimeout(bidTimer)
          const open = Math.max(0, spinOf(st.lot) - (st.el ?? 0))
          bidTimer = setTimeout(() => {
            if (!canTopLot(st.L, vid, m.types, st.lot, st.high) || Math.random() < 0.35) return
            const amt = Math.min(maxBidLot(st.L, vid, m.types, st.lot), minNext(st.high) + Math.floor(Math.random() * 3))
            ws.send(JSON.stringify({ t: 'bid', n: st.n, amount: amt }))
          }, open + 200 + Math.random() * 1500)
        }
        if (st.stage === 'done' && s.ranked) {
          clearTimeout(bidTimer)
          if (lead(m)) {
            const mine = rankAuction(m, st.L, kit)
            ok(JSON.stringify(mine.map(p => [p.vid, p.ovr, p.place])) === JSON.stringify(s.ranked.map(p => [p.vid, p.ovr, p.place])), `${m.code}: the server's ranking is the client's (${s.ranked.map(p => p.ovr)} vs ${mine.map(p => p.ovr)})`)
            for (const p of s.ranked) stats.chemSlots += Object.keys(chemOf(st.L.won[p.vid] ?? {})).length
            stats.rooms++
            console.log(`${m.code} ${m.sport}-${m.pos}: ${s.ranked.map(p => `${p.name} ${p.ovr}${Object.values(p.slots).some(w => w.chem) ? ' (chem)' : ''}`).join(' · ')}`)
          }
          ws.close(); resolve()
        }
      }
    }
  })
}
const all = []
ROOMS.forEach((sport, r) => { for (let i = 0; i < 3; i++) all.push(seat(sport, i, `${r}`)) })
await Promise.all(all)
console.log(JSON.stringify(stats))
console.log(fails ? `${fails} FAILED` : 'live: every ranking matches, every ledger passes')
process.exit(fails ? 1 : 0)
