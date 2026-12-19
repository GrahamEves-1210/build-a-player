import { useState } from 'react'
import { hapticsOff, setHapticsOff, haptic } from '../../../lib/juice'
import { Toggle, Line, notifsOn } from '../AppSettings'
import { AppMenuWeb } from '../AppMenu'
import './more.css'

// The app's More sheet is the website's More sheet (owner 12-19: "the app ui style diverges from the website"),
// sliding up from the foot as a native sheet does (AppMenuWeb already does that in the app). The app adds only its own
// settings at the foot of Settings: haptics and notifications (and the sound lab in a dev build). The sound key is the
// HUD's, as on the website.

const nav = to => window.dispatchEvent(new CustomEvent('bap:nav', { detail: to }))

export default function MoreSheet(props) {
  const [haptics, setHaptics] = useState(() => !hapticsOff())
  return (
    <AppMenuWeb {...props} appSettings={({ setView, go }) => <>
      <Toggle label="Haptics" on={haptics} onFlip={v => { setHapticsOff(!v); setHaptics(v); if (v) haptic('medium') }} />
      <Line label="Notifications" value={`${notifsOn()} ON`} onClick={() => setView('alerts')} />
      {/* testing tool: only in a local dev build, never for players */}
      {import.meta.env.DEV && <Line label="Sound lab" onClick={go(() => nav('soundlab'))} />}
    </>} />
  )
}
