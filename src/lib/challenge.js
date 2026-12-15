// FRIEND CHALLENGES: the old Compete as a 1v1 between friends (Profile → Friends → CHALLENGE). The challenger picks
// the position; once the friend accepts, both build from the same seeded spins (the challenge's seed: SpinScreen's
// seedPlan, respins each player's own draws, as Compete dealt them), and the live server scores both builds from the
// real ratings and calls it: the higher overall wins (live/src/challenge.js). Rating, XP and coins go by Compete's
// rules for a two-man pool (lib/rating.js, lib/progress.js COMPETE_REWARDS). Table: supabase/friend_challenges.sql.
import { supabase } from './supabase'
import { LIVE_HTTP as HTTP } from './liveUrl'

export const CHALLENGE_POS = [['qb', 'QB'], ['rb', 'RB'], ['wr', 'WR']]   // (Compete's football pools: competeCore COMPETE_POS)
export const CHALLENGE_DAYS = 7
const live = r => Date.now() - new Date(r.created_at).getTime() < CHALLENGE_DAYS * 86400000

// mine: every challenge I'm in from the last week (and any finished ones, the last 20), newest first
export async function loadChallenges(uid) {
  if (!supabase || !uid) return []
  const { data, error } = await supabase.from('friend_challenges').select('*').or(`from_id.eq.${uid},to_id.eq.${uid}`).order('created_at', { ascending: false }).limit(30)
  if (error) throw error
  return (data ?? []).filter(r => r.status === 'done' || (live(r) && ['pending', 'accepted'].includes(r.status)))
}
export async function sendChallenge(me, myName, friend, pos) {
  const seed = `fc-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
  const { data, error } = await supabase.from('friend_challenges').insert({ from_id: me, from_username: myName || 'Player', to_id: friend.id, to_username: friend.username, sport: 'nfl', pos, seed }).select('*').single()
  if (error) throw error
  return data
}
export async function answerChallenge(id, status) {
  const { error } = await supabase.from('friend_challenges').update({ status, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}
// a finished build in: the server scores it (the row back: done when it was the second one)
export async function submitChallenge(id, build) {
  const { data } = await supabase.auth.getSession().catch(() => ({ data: null }))
  const token = data?.session?.access_token
  if (!token) throw new Error('Sign in to play a challenge')
  // (what the server reads: who filled each slot, and the spin each came from)
  const sent = Object.fromEntries(Object.entries(build).filter(([, c]) => c).map(([t, c]) => [t, { qbFull: c.qbFull, team: c.team, spin: c.spin ?? null }]))
  const r = await fetch(`${HTTP}/api/challenge`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ id, build: sent }) })
  const j = await r.json().catch(() => ({}))
  // (the worker's short codes, in plain words for the player)
  const say = r.status === 503 ? 'Challenges aren’t open yet' : r.status === 404 ? 'That challenge is gone' : r.status === 401 ? 'Sign in to play a challenge'
    : j.error === 'already in' ? 'This build is already in' : j.error === 'expired' ? 'This challenge has expired' : /^challenge is /.test(j.error ?? '') ? 'This challenge is closed'
    : 'Couldn’t send the build. Try again.'
  if (!r.ok) throw Object.assign(new Error(say), { row: j.row ?? null })
  return j.row
}

// where a challenge stands for me
export function sideOf(r, uid) {
  const me = r.from_id === uid ? 'from' : 'to', them = me === 'from' ? 'to' : 'from'
  return {
    me, them, other: { id: r[`${them}_id`], username: r[`${them}_username`] || 'Player' },
    mine: r[`${me}_ovr`], theirs: r[`${them}_ovr`], built: r[`${me}_build`] != null, theyBuilt: r[`${them}_build`] != null,
    won: r.status === 'done' ? r.winner_id === uid : null, rating: r[`${me}_rating`] ?? null,
  }
}

// a finished challenge pays once on this device: Compete's place (1 or 2 of a two-man pool) through lib/progress.js
const PAID = 'bap_fc_paid'
export function settleChallenge(r, uid) {
  if (r?.status !== 'done' || !uid) return false
  let paid = []
  try { paid = JSON.parse(localStorage.getItem(PAID) || '[]') } catch {}
  if (paid.includes(r.id)) return false
  try { localStorage.setItem(PAID, JSON.stringify([r.id, ...paid].slice(0, 200))) } catch {}
  const s = sideOf(r, uid)
  window.dispatchEvent(new CustomEvent('bap:compete', { detail: { sport: r.sport, pos: r.pos, place: s.won ? 1 : 2, of: 2, ovr: s.mine ?? 0, humans: 2, mode: 'challenge', vs: s.other.username } }))
  return true
}
