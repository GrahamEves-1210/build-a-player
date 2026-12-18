// Phones get the lit figures' big layers at half size (scripts/fig3d/phone-cuts.mjs: <name>-m.webp beside each
// original). A phone draws a figure about 600 device pixels wide, and five full-size layers decoded are ~42MB, enough
// for iPhone Safari to reload the tab as the first trait lands (owner 12-18). Desktop keeps the full files. The dims
// are about phone size already and have no half copy.
const PHONE = typeof window !== 'undefined' && (() => { try { return window.matchMedia('(max-width: 600px), (max-height: 600px)').matches } catch { return false } })()
export const lite = url => (PHONE && /\/(base|shade|lift|shine|hard)\.webp$/.test(url) ? url.replace(/\.webp$/, '-m.webp') : url)
