import AppCareerCard from '../AppCareerCard'
import './profile.css'

// The app's Profile is the website's Profile (owner 12-19: "the app ui style diverges from the website"): ProfilePage
// renders these three in the app where the website renders its own, and each is the website's piece. The website's
// title bar (its close key is the dock's HOME in the app), its player card, and its section tabs. profile.css puts
// them in the website's phone order: the title, the tabs, the card.

export default function ProfileCard({ user }) {
  return (
    <>
      <header className="ag-screen-head prf-head">
        <div>
          <h1 className="ag-h1">Profile</h1>
        </div>
      </header>
      <AppCareerCard user={user} />
    </>
  )
}

// the section tabs (ProfilePage's pfTab), the website's .pf2-tabs
export function ProfileTabs({ tabs, value, onChange }) {
  return (
    <nav className="pf2-tabs" role="tablist" aria-label="Profile sections">
      {tabs.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={value === id} className={value === id ? 'is-on' : ''} onClick={() => onChange(id)}>{label}</button>
      ))}
    </nav>
  )
}

// (the website's card already holds the cards: the Showcase has no strip of its own)
export function ShowcaseCards() {
  return null
}
