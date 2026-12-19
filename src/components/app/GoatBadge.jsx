import './goat-badge.css'

// The GOAT trophy at row size (owner 12-17): the Profile showcase's gold statue (GoatTrophy.jsx), small enough to sit
// beside a name. On a GOAT (a No. 1 all-time finish) and on the No. 1 of every leaderboard. Its own light file, so a
// board or a list doesn't load the trophy's moment (GoatTrophy.jsx pulls in the sim kit).
//   label  the word beside it ('GOAT'); none: the trophy alone
//   title  what it says to a screen reader and on hover
export default function GoatBadge({ label = null, title = 'GOAT', className = '' }) {
  return (
    <span className={`gt-badge${label ? ' has-label' : ''}${className ? ` ${className}` : ''}`} role="img" aria-label={title} title={title}>
      <img src="/brand/goat/goat-trophy-64.webp?v=3" width="64" height="53" alt="" loading="lazy" decoding="async" draggable={false} />
      {label && <b aria-hidden="true">{label}</b>}
    </span>
  )
}
