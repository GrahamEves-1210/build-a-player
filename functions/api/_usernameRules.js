// The rules a username has to pass: the sign-up form's (AuthModal.jsx: 3-20 letters, numbers, _ or -, and the chat
// filter's words, lib/chat.js) plus set-username.js's list (admin, buildaplayer, ...), which is also the list
// account_guards.sql holds the accounts row to. One copy, used by change-username.js and the Change Username sheet
// (src/components/ChangeUsername.jsx). No imports: the Pages function and the game both load it.

export const NAME_RE = /^[a-zA-Z0-9_-]{3,20}$/
export const RENAME_DAYS = 30

// set-username.js / account_guards.sql
const SERVER_BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'fag', 'nigg', 'retard', 'kys', 'killyourself', 'rape', 'nazi', 'porn', 'sex', 'admin', 'buildaplayer']
const SERVER_LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' }
const serverRude = s => { const n = s.toLowerCase().replace(/[013457]/g, c => SERVER_LEET[c] ?? c).replace(/[^a-z]/g, ''); return SERVER_BAD.some(b => n.includes(b)) }

// lib/chat.js (nameFlagged, the sign-up check)
const CHAT_BAD = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'fag', 'nigg', 'retard', 'kys', 'kill yourself', 'rape', 'nazi', 'porn', 'sex']
const CHAT_LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }
const CHAT_ALLOW = ['dickerson', 'dickens', 'dickinson', 'dickey', 'essex', 'sussex', 'middlesex', 'sexton', 'grape', 'drape', 'scrape',
  'trapeze', 'therapist', 'skyscraper', 'skys', 'scunthorpe', 'retardant', 'shiitake', 'fagan', 'pushit', 'cockpit']
const chatRude = s => {
  let n = s.toLowerCase().replace(/[01345 7@$!]/g, c => CHAT_LEET[c] ?? c).replace(/[^a-z]/g, '')
  for (const a of CHAT_ALLOW) n = n.split(a).join('_')
  return CHAT_BAD.some(b => n.includes(b))
}

export const nameBlocked = s => serverRude(String(s ?? '')) || chatRude(String(s ?? ''))

// what's wrong with a name, in plain words, or null when it's fine (taken is checked separately)
export function nameProblem(raw, current) {
  const name = String(raw ?? '').trim()
  if (!name) return 'Type a username.'
  if (/[^a-zA-Z0-9_-]/.test(name)) return 'Only letters, numbers, _ and - are allowed.'
  if (name.length < 3) return 'At least 3 characters.'
  if (name.length > 20) return '20 characters at most.'
  if (!NAME_RE.test(name)) return 'Use 3 to 20 letters, numbers, _ or -.'
  if (nameBlocked(name)) return 'That name isn\'t allowed. Pick a different one.'
  if (current && name === current) return 'That\'s already your username.'
  return null
}

// when the name can change again (a Date), or null when it can now
export function nextRename(changedAt, now = Date.now()) {
  const t = changedAt ? Date.parse(changedAt) : NaN
  if (!Number.isFinite(t)) return null
  const next = t + RENAME_DAYS * 86400000
  return next > now ? new Date(next) : null
}

export const renameDate = d => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' })
