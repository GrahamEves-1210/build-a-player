import { NEW_WORDMARK, WM_LINE, WM_STACK } from '../lib/wordmark'

// The BUILD-A-PLAYER wordmark as Home sets it (the owner, 2026-11-13): the hand-set gaps from the L to the P (lib: app-game.css
// .bap-wm and .ag-wordmark, in em so it keeps its shape at every size). Every place the name is set in type uses it; the place
// sets the size and the colours. tail: what follows -A- (basketball's B<HoopU />CKET), else PLAYER. emStyle: -A-'s own colour
// (wm-a: -A- without its own colour, which app-game.css colours by sport. Not :not([style]): any rule that reads the style
// attribute made every inline style the page writes, each frame of a wheel or an animation, cost a style match)
// (the B and the P have the real logo's cut: the upper bowl open at the back, no upright between the top bar and
// the middle one: .wm-cb / .wm-cp in app-game.css, owner 11-25)
// (owner 11-25: the logo is one picture used everywhere, so it can never set differently from one screen to the next. The
// pictures are the spin screen's nav wordmark cut out (public/wordmark/*-m.webp); app-game.css .bap-wm--img sizes them by
// the place's font-size. tail (basketball's BUCKET) picks Build-A-Bucket; soccer's grey -A- shows wherever soccer's on)
// (owner 12-16: the website's is his new BUILD A PLAYER lettering, lib/wordmark.js: one line, or stack for the two-line
// cut where there's height for it; sizes: how wide the place draws it, when that's over 220px. The app keeps the
// picture it had. Soccer keeps its own picture and baseball the one it had, football's old one (.wmi--was):
// app-game.css shows the right one by the sport on the page, as it did.)
// (owner 12-16, later: the hyphenated BUILD-A-PLAYER lettering replaces every other use of the logo on the website,
// in every sport. Basketball's reads Build-A-Bucket to a screen reader and to search, as its page does.)
export default function Wordmark({ tail = null, stack = false, sizes = null }) {
  if (NEW_WORDMARK) {
    const pic = stack ? WM_STACK : WM_LINE
    return (
      <span className={`bap-wm bap-wm--img${stack ? ' bap-wm--stack' : ''}`}>
        <img className="wmi wmi--new wmi--all" src={pic.src} srcSet={pic.srcSet} sizes={sizes ?? pic.sizes} width={pic.w} height={pic.h} alt={tail ? 'Build-A-Bucket' : 'Build-A-Player'} draggable={false} />
      </span>
    )
  }
  if (tail) return (
    <span className="bap-wm bap-wm--img"><img className="wmi wmi--bucket" src="/wordmark/bucket-m.webp" alt="Build-A-Bucket" draggable={false} /></span>
  )
  if (!NEW_WORDMARK) return (
    <span className="bap-wm bap-wm--img">
      <img className="wmi wmi--nfl" src="/wordmark/nfl-m.webp" alt="Build-A-Player" draggable={false} />
      <img className="wmi wmi--soccer" src="/wordmark/soccer-m.webp" alt="Build-A-Player" draggable={false} />
    </span>
  )
  const pic = stack ? WM_STACK : WM_LINE
  return (
    <span className={`bap-wm bap-wm--img${stack ? ' bap-wm--stack' : ''}`}>
      <img className="wmi wmi--nfl wmi--new" src={pic.src} srcSet={pic.srcSet} sizes={sizes ?? pic.sizes} width={pic.w} height={pic.h} alt="Build-A-Player" draggable={false} />
      <img className="wmi wmi--was" src="/wordmark/nfl-m.webp" width="2400" height="180" loading="lazy" alt="Build-A-Player" draggable={false} />
      <img className="wmi wmi--soccer" src="/wordmark/soccer-m.webp" alt="Build-A-Player" draggable={false} />
    </span>
  )
}
