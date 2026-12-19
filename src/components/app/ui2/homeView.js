import { useSyncExternalStore } from 'react'

// The app's Home has two faces (owner 12-19: "the main emphasis is quick play which shouldnt even be called that cause
// its the base game and another tab for the modes which cards out to see"): 'play', the game itself (the sport, the
// position, the players, PLAY), and 'modes', every other mode as its card. The dock's PLAY and MODES tabs set it
// (AppTabBar.jsx), Home reads it (AppHome.jsx). App only: the website never sets it, so its Home is always the whole page.
let view = 'play'
const subs = new Set()
export const homeView = () => view
export function setHomeView(v) {
  if (v === view) return
  view = v
  subs.forEach(f => f())
}
const subscribe = f => { subs.add(f); return () => subs.delete(f) }
export const useHomeView = () => useSyncExternalStore(subscribe, homeView, homeView)
