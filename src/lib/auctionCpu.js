// TEST VS CPU (dev only: the Trait Auction lobby's test key, AppTraitAuction.jsx). The auction itself is real players
// only, so the CPUs are seats this page takes itself: each one joins the sport's queue like a phone would (after the
// player's own seat is in, so the three fill a room at once), takes its seat in the room and bids by the rules
// (lib/auctionCore: never over what it can afford, now and then letting a card go). The same bidding as the live
// server's bot check (scripts/auction/live-bots.mjs).
import { LIVE_URL } from './liveUrl'
import { AUCTION_ANY, canTopLot, maxBidLot, minNext, spinOf } from './auctionCore'

const rid = () => Math.random().toString(36).slice(2, 8)

function cpuSeat(sport, i) {
  const vid = `cpu-${rid()}-${i}`, key = `k-${vid}`
  let q = null, room = null, timer = null, closed = false, lastN = -1
  const close = () => { closed = true; clearTimeout(timer); try { q?.close() } catch {} try { room?.close() } catch {} }
  q = new WebSocket(`${LIVE_URL}/auction/q?sport=${sport}&pos=${AUCTION_ANY}`)
  q.onopen = () => q.send(JSON.stringify({ t: 'hello', vid, dev: `dev-${vid}`, name: `CPU ${i + 1}`, key }))
  q.onmessage = e => {
    let m; try { m = JSON.parse(e.data) } catch { return }
    if (m?.t !== 'match' || !m.players?.some(p => p.vid === vid) || closed) return
    try { q.close() } catch {}
    room = new WebSocket(`${LIVE_URL}/auction/room/${m.code}`)
    room.onopen = () => room.send(JSON.stringify({ t: 'hello', vid, key }))
    room.onmessage = ev => {
      let s; try { s = JSON.parse(ev.data) } catch { return }
      if (s?.t !== 'state' || !s.m || !s.st) return
      const { m: mm, st } = s
      if (st.stage === 'done') { close(); return }
      if (st.stage !== 'lot' || !st.lot) return
      // every new card and every new high bid: a beat to think, then a bid or a pass
      const tag = `${st.n}:${st.high?.vid ?? ''}:${st.high?.amount ?? 0}`
      if (tag === lastN) return
      lastN = tag
      clearTimeout(timer)
      const open = Math.max(0, spinOf(st.lot) - (st.el ?? 0))
      timer = setTimeout(() => {
        if (closed || room.readyState !== 1) return
        if (st.high?.vid === vid || st.passed?.includes(vid)) return
        if (!canTopLot(st.L, vid, mm.types, st.lot, st.high) || Math.random() < 0.35) { room.send(JSON.stringify({ t: 'pass', n: st.n })); return }
        const amt = Math.min(maxBidLot(st.L, vid, mm.types, st.lot), minNext(st.high) + Math.floor(Math.random() * 3))
        room.send(JSON.stringify({ t: 'bid', n: st.n, amount: amt }))
      }, open + 500 + Math.random() * 1600)
    }
  }
  return close
}

// n CPU seats in the sport's queue; returns a function that takes them all out
export function cpuSeats(sport, n = 2) {
  const stops = Array.from({ length: n }, (_, i) => cpuSeat(sport, i))
  return () => stops.forEach(f => f())
}
