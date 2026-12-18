import { IS_APP } from './platform'

// The website's text logo is the owner's new BUILD A PLAYER lettering (12-16: "use this new text on localhost for text
// logos"), cut from his art into public/brand/wordmark/. One switch: false puts the old picture back everywhere
// (public/wordmark/nfl-m.webp and the typed wordmark on the share cards); `import.meta.env.DEV && !IS_APP` would keep
// it to the dev server.
//   - the website only: the phone app keeps the wordmark it has (IS_APP)
//   - football and wherever the name stands by itself. Basketball's BUILD-A-BUCKET and soccer's grey -A- keep their own
//     pictures, and baseball (which has none of its own) keeps the one it had: the new art has no lettering for them
//     (components/Wordmark.jsx, app-game.css .wmi--new)
//   - the pictorial mark (bap-mark.webp, the icons) is not this
export const NEW_WORDMARK = !IS_APP

// The pictures (w x h: the frame of the cuts they replaced, so every slot draws them at the size it did). Since 12-17 the
// lettering is the icon designer's own (owner: "I'd use his wordmark, it's a little cleaner"), drawn from his vector
// title.svg with the site's silver finish by scripts/brand/wordmark-designer.mjs. (The raster cuts before it,
// build-a-player-hy* and -stack*, stay in public/ for the scripts that made them.)
// one line: BUILD-A-PLAYER (headers, the footer, sign-in, the wiki, the tutorial). Drawn from the same script's rasters
// of the SVG by srcSet: Safari and the app's WKWebView draw an <img> SVG's filter (the lip and rim) at 1x and stretch
// it, so the nav's lettering was soft on an iPhone (owner 12-18); the SVG stays the src for anything without srcSet
export const WM_LINE = { w: 1388, h: 145, src: '/brand/wordmark/bap-line.svg', srcSet: '/brand/wordmark/bap-line-484.webp 484w, /brand/wordmark/bap-line-726.webp 726w, /brand/wordmark/bap-line-1452.webp 1452w', sizes: '220px' }
// two lines: BUILD A over PLAYER, his letters set as the old two-line cut was. No slot uses it yet: Home's lockup has
// no height to spare (with it PLAY goes under the dock on a phone and on a 768px-high laptop once the ad rail is up).
// <Wordmark stack /> draws it.
export const WM_STACK = { w: 680, h: 250, src: '/brand/wordmark/bap-stack.svg', srcSet: undefined, sizes: '200px' }
// drawn on a share card (a 1080 canvas shows it about 250px wide): a raster, so every canvas draws it the same
export const WM_LINE_CANVAS = '/brand/wordmark/bap-line-726.webp'
