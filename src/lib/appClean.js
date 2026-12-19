// The app's clean look (owner 12-18: "crowded, no emphasis, color is bad, bottom nav is bad"): calmer colours (a
// neutral night, the cobalt as the one accent, the sport's colour only on what marks the sport), a flat dock, a quiet
// HUD, and Home with one clear stack (the mode, the position, PLAY). The look is components/app/ui2/clean.css, all
// under html.u3 (main.jsx sets it in the app only); the JSX changes check APP_CLEAN. false puts the app back as it was.
import { IS_APP } from './platform'

// (IS_APP in it: the website never takes any of it, whatever a shared piece checks)
export const APP_CLEAN = IS_APP && true
