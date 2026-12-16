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

// The pictures, as cut (w x h), with smaller sizes beside them so a slot is never sent more than it shows: the browser
// takes the one that fits `sizes` (the widest the slot draws it) at the screen's density. Nearly every slot draws the
// line under 220px wide; a wider one hands Wordmark its own `sizes`.
const set = (name, widths, full) => widths.map(w => `/brand/wordmark/${name}${w === full ? '' : `-${w}`}.webp ${w}w`).join(', ')
// one line: BUILD A PLAYER (headers, the footer, sign-in, Home)
// (owner 12-16: the hyphenated BUILD-A-PLAYER, small hyphens, is the lettering everywhere now, every sport; made by
// scripts/brand/wordmark-hyphen.mjs. The unhyphenated cut, build-a-player-line*, is no longer used)
export const WM_LINE = { w: 1388, h: 145, src: '/brand/wordmark/build-a-player-hy-242.webp', srcSet: set('build-a-player-hy', [242, 484, 726, 1388], 1388), sizes: '220px' }
// two lines: BUILD A over PLAYER. No slot uses it yet: Home's lockup has no height to spare (with it PLAY goes under
// the dock on a phone and on a 768px-high laptop once the ad rail is up). <Wordmark stack /> draws it.
export const WM_STACK = { w: 680, h: 250, src: '/brand/wordmark/build-a-player-stack-272.webp', srcSet: set('build-a-player-stack', [272, 544, 680], 680), sizes: '200px' }
// drawn on a share card (a 1080 canvas shows it about 250px wide)
export const WM_LINE_CANVAS = '/brand/wordmark/build-a-player-hy-726.webp'
