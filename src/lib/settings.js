// Player settings that change the whole page (applied on load)
import { DEVICE_LOW } from './lowPower'
import { applyColorblind } from './gradeColors'
const MOTION_KEY = 'bap_reduce_motion'
export const reduceMotion = () => { try { return localStorage.getItem(MOTION_KEY) === '1' } catch { return false } }
// the phone's own Reduce Motion setting does everything the in-app switch does (and follows it live)
const systemReduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
// Reduce motion is the light version of the whole site: no animation, and the weak-machine look (html.low-power) too
const applyMotion = () => {
  if (typeof document === 'undefined') return
  const on = reduceMotion() || systemReduced()
  document.documentElement.classList.toggle('bap-reduce-motion', on)
  document.documentElement.classList.toggle('low-power', on || DEVICE_LOW)
}
export function setReduceMotion(on) {
  try { on ? localStorage.setItem(MOTION_KEY, '1') : localStorage.removeItem(MOTION_KEY) } catch {}
  applyMotion()
}
export const motionReduced = () => reduceMotion() || systemReduced()
applyMotion()
try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', applyMotion) } catch {}
// The bottom nav (the dock) is always there. It used to have an off switch in Settings:
// anyone who switched it off gets it back
try { localStorage.removeItem('bap_hide_dock') } catch {}

// COLORBLIND-FRIENDLY COLORS (the More sheet and Settings): the two teams in the mini games always differ in lightness
// (components/app/MgStage.jsx cbFix)
export const CB_KEY = 'bap_cb'
export const cbSafe = () => { try { return localStorage.getItem(CB_KEY) === '1' } catch { return false } }
export function setCbSafe(on) { try { if (on) localStorage.setItem(CB_KEY, '1'); else localStorage.removeItem(CB_KEY) } catch { /* */ } applyColorblind(!!on) }
