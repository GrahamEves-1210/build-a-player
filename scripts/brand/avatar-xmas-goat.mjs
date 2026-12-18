// The Holiday Goat avatar (cosmetics av-xmas-goat, the Exclusive Christmas Bundle: lib/xmasBundle.js), rendered:
// the goat head-on as a crest in a Santa hat with holly, painted rather than flat. Fur in three tones with soft
// shadow under the hat brim and along the jaw, fur strokes on the face and strands in the beard; ridged horns with
// a cold rim light along their backs and a highlight on each ridge; amber eyes with a glint under the fierce brow;
// the hat in velvet red with a fold shadow, a fluffy textured trim and a bobble with a highlight; on pine green
// with a soft glow behind the head, out-of-focus lights and snow at three sizes, and faint string lights on the rim.
// Drawn on the 48-unit grid of the flat version (avatarArt.jsx), scaled 4x. Seeded, so a re-run gives the same picture.
//   node scripts/brand/avatar-xmas-goat.mjs [--png out.png]
//   -> public/avatars/xmas-goat.webp (192x192; the badge clips it to its shape)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sharp = createRequire(path.join(root, 'package.json'))('sharp')
const OUT = path.join(root, 'public/avatars/xmas-goat.webp')
const S = 192

let seed = 1218
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
const f = n => +n.toFixed(2)
const K = '#14110f'

// ── shapes (48-unit grid) ─────────────────────────────────────────────────────
const HEAD = 'M24 14.2c-5.2 0-8.8 2.8-8.8 7.2 0 3.4 1.2 5.8 2.8 8.6l1.2 4.6c.6 2.2 2.4 3.2 4.8 3.2s4.2-1 4.8-3.2l1.2-4.6c1.6-2.8 2.8-5.2 2.8-8.6 0-4.4-3.6-7.2-8.8-7.2z'
const HORN = 'M20.4 15.4C19.6 9.6 14.6 4.8 9.8 5.4 7.4 5.7 5.8 7.8 5.2 11.4 6.8 10.2 8.8 10.2 10.4 10.9 12.8 12 14.2 15.4 15 20.2z'
const EAR = 'M17 21.4c-3.4-1.4-7.6-1.4-10.8.2 1.8 2.6 5.4 4 10.6 3.4z'
const BEARD = 'M20.4 35.4c.4 4.4 1.9 8.2 3.6 10.4 1.7-2.2 3.2-6 3.6-10.4-1 1-2.3 1.5-3.6 1.5s-2.6-.5-3.6-1.5z'
const MUZZLE = 'M20.4 30.4c.6-1.6 2-2.3 3.6-2.3s3 .7 3.6 2.3l.4 2.4c.2 2.2-1.6 3.8-4 3.8s-4.2-1.6-4-3.8z'
const HAT = 'M17.8 14.6C18.2 9 21 4.8 25.2 3.4c2.4-.8 4.8-.5 6.6.6.7.5.6 1.6-.2 1.8-1.2-.2-2.2.2-2.6 1l.6 7.8z'

// a lumpy outline (the fur trim, the bobble): n bumps of b around an ellipse
function lumps(cx, cy, rx, ry, n, b, jit = 0) {
  const pt = (a, k) => `${f(cx + Math.cos(a) * (rx + k))} ${f(cy + Math.sin(a) * (ry + k))}`
  let d = `M${pt(0, 0)}`
  for (let i = 0; i < n; i++) { const a = (i * 2 * Math.PI) / n, s = (2 * Math.PI) / n; d += `Q${pt(a + s / 2, b * (2 + (rnd() - .5) * jit))} ${pt(a + s, 0)}` }
  return d + 'Z'
}
// a rounded bar with a lumpy edge (the hat's brim trim)
function trim(x0, x1, y, h) {
  let top = `M${x0 + h / 2} ${y}`, bot = ''
  const n = 11, w = (x1 - x0 - h) / n
  for (let i = 0; i < n; i++) top += `q${f(w / 2)} ${f(-0.9 - rnd() * 0.5)} ${f(w)} 0`
  top += `a${h / 2} ${h / 2} 0 0 1 0 ${h}`
  for (let i = 0; i < n; i++) bot += `q${f(-w / 2)} ${f(0.7 + rnd() * 0.4)} ${f(-w)} 0`
  return top + bot + `a${h / 2} ${h / 2} 0 0 1 0 ${-h}z`
}

// fur strokes on the face: short curved hairs that run down and out from the blaze
function fur() {
  const lite = [], dark = []
  for (let i = 0; i < 260; i++) {
    const x = 15.4 + rnd() * 17.2, y = 15.5 + rnd() * 21.5
    const dx = x - 24, side = Math.sign(dx) || 1
    const len = 1.1 + rnd() * 1.3
    const a = Math.PI / 2 - side * (0.25 + Math.min(Math.abs(dx) / 9, 1) * 0.55) + (rnd() - .5) * .3
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len
    const cx = (x + x2) / 2 + side * 0.25, cy = (y + y2) / 2
    const d = `M${f(x)} ${f(y)}Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`
    ;(rnd() < .5 ? lite : dark).push(d)
  }
  return { lite: lite.join(''), dark: dark.join('') }
}
function beard() {
  const lite = [], dark = []
  for (let i = 0; i < 60; i++) {
    const t = rnd(), x = 20.8 + t * 6.4, y = 35.6 + rnd() * 2.5
    const ex = 24 + (x - 24) * 0.25 + (rnd() - .5) * 1.2, ey = 41 + rnd() * 4.6
    const d = `M${f(x)} ${f(y)}Q${f((x + ex) / 2 + (x - 24) * 0.18)} ${f((y + ey) / 2)} ${f(ex)} ${f(ey)}`
    ;(rnd() < .55 ? lite : dark).push(d)
  }
  return { lite: lite.join(''), dark: dark.join('') }
}

// the background: out-of-focus lights and snow at three sizes, kept off the face
function backdrop() {
  const bokeh = [], snowFar = [], snowNear = []
  const warm = ['#ffd27a', '#ff8a7a', '#fff1c9', '#9ff0c4']
  const spots = [[5, 31, 3.2], [43.5, 33, 3.6], [8.5, 42, 2.6], [40, 43, 2.4], [3.5, 18, 2.2], [45, 17, 2.4], [14, 46, 2], [35, 46.5, 2.2]]
  spots.forEach(([x, y, r], i) => bokeh.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${warm[i % 4]}" opacity="${f(.16 + rnd() * .12)}"/>`))
  const far = [[4, 25], [44, 26], [6.5, 36], [42, 38], [11, 44.5], [37, 44.5], [2.6, 12], [45.6, 11], [24, 47], [18.5, 46.6], [30, 46.8], [13.5, 38.5], [34.6, 39.5], [2, 38], [46, 40]]
  far.forEach(([x, y]) => snowFar.push(`<circle cx="${x}" cy="${y}" r="${f(.35 + rnd() * .3)}"/>`))
  const near = [[3.4, 29], [44.6, 29.6], [8, 39.5], [40.6, 40.6], [45, 21.5], [3, 21.2]]
  near.forEach(([x, y]) => snowNear.push(`<circle cx="${x}" cy="${y}" r="${f(.75 + rnd() * .35)}"/>`))
  return { bokeh: bokeh.join(''), snowFar: snowFar.join(''), snowNear: snowNear.join('') }
}
// faint string lights along the top rim: a sagging wire, little bulbs in four colours with a soft glow
function stringLights() {
  const cols = ['#ff5a5a', '#ffd25a', '#5ad1ff', '#7dff9b']
  let wire = '', bulbs = '', glow = ''
  const pts = []
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (1.08 + i * 0.07) // round the upper-left to upper-right inside the circle
    const r = 21.2 + Math.sin(i * 1.7) * 0.3
    pts.push([24 + Math.cos(a) * r, 24 + Math.sin(a) * r])
  }
  wire = `M${f(pts[0][0])} ${f(pts[0][1])}` + pts.slice(1).map((p, i) => { const q = pts[i]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; const nx = 24 - mx, ny = 24 - my, l = Math.hypot(nx, ny); return `Q${f(mx + nx / l * 1.1)} ${f(my + ny / l * 1.1)} ${f(p[0])} ${f(p[1])}` }).join('')
  pts.forEach(([x, y], i) => {
    if (i % 1) return
    const c = cols[i % 4]
    glow += `<circle cx="${f(x)}" cy="${f(y)}" r="1.9" fill="${c}"/>`
    bulbs += `<circle cx="${f(x)}" cy="${f(y)}" r=".55" fill="${c}"/><circle cx="${f(x - .15)}" cy="${f(y - .18)}" r=".2" fill="#fff"/>`
  })
  return { wire, bulbs, glow }
}

const FUR = fur(), BRD = beard(), BG = backdrop(), SL = stringLights()
const TRIM = trim(15.6, 32.4, 13.4, 4.6)
const BOBBLE = lumps(32.2, 5.6, 2.35, 2.35, 12, .16, .5)

// one horn (the left; the right is its mirror): gradient body, ridges with a highlight above each, rim light on the back
const horn = id => `
  <path fill="url(#hornG)" d="${HORN}"/>
  <g clip-path="url(#hornClip)" stroke="none">
    <path fill="none" stroke="#9aa6b8" stroke-width=".9" opacity=".75" filter="url(#b03)" d="M6.2 9.6C7.4 7 9.6 6 12 6.3 15 6.7 17.8 9.6 19.6 13.6"/>
    <path fill="none" stroke="#dfe7f2" stroke-width=".45" opacity=".9" d="M6.6 8.6C7.8 6.6 9.6 5.9 11.8 6.1 14.8 6.5 17.6 9.2 19.4 12.8"/>
    <path fill="#0e1014" opacity=".45" filter="url(#b05)" d="M5.2 11.4C6.8 10.2 8.8 10.2 10.4 10.9 12.8 12 14.2 15.4 15 20.2L17 19C15.6 13.8 13.4 10.6 10.6 9.6 8.6 9 6.6 9.6 5.2 11.4z"/>
  </g>
  <g fill="none" stroke-linecap="round">
    <path stroke="#15171c" stroke-width=".95" d="M8 6.2l.5 3.9M11.2 5.8l-.5 4.8M14.2 7.1l-2 4.5M16.8 9.6l-2.9 4M18.7 12.5l-3.6 2.9"/>
    <path stroke="#c3ccda" stroke-width=".45" opacity=".9" d="M8.75 6.25l.42 3.2M11.95 6.05l-.42 4M14.9 7.6l-1.7 3.8M17.4 10.3l-2.4 3.3M19.2 13.3l-2.8 2.3"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" stroke-linejoin="round" d="${HORN}"/>`

const ear = `
  <path fill="url(#earG)" d="${EAR}"/>
  <path fill="#4f2c17" d="M16 22.6c-2.6-.6-5.4-.4-7.4.4 1.8 1.1 4.2 1.5 7.4 1.2z"/>
  <path fill="#b07650" opacity=".55" d="M15.4 22.9c-2-.3-4-.1-5.6.4 1.4.6 3.2.8 5.6.6z"/>
  <path fill="none" stroke="#c9895a" stroke-width=".35" opacity=".7" d="M7.2 21.6c2.6-1 6-1 9 .1"/>
  <path fill="none" stroke="${K}" stroke-width="1.1" stroke-linejoin="round" d="${EAR}"/>`

const eye = `
  <path fill="#f3e6c8" d="M17.9 24.4c1.5-.5 3.4-.1 4.6 1.2-1.6.9-3.5.7-4.6-1.2z"/>
  <circle cx="20.6" cy="25.05" r="1.05" fill="url(#irisG)"/>
  <ellipse cx="20.65" cy="25.1" rx=".62" ry=".42" fill="#0b0806"/>
  <circle cx="20.25" cy="24.75" r=".32" fill="#fff"/>
  <path fill="#14110f" d="M16.9 22.4l6.2 2.1-.3 1.1-6-1.7z"/>
  <path fill="none" stroke="#7a4a2a" stroke-width=".3" opacity=".7" d="M17.1 22.2l5.9 2"/>`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 48 48">
<defs>
  <radialGradient id="bgG" cx="24" cy="25" r="26" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#2a8a62"/><stop offset=".45" stop-color="#17573f"/><stop offset=".85" stop-color="#0c3324"/><stop offset="1" stop-color="#08261b"/>
  </radialGradient>
  <radialGradient id="glowG" cx="24" cy="24" r="15" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#ffe7a8" stop-opacity=".32"/><stop offset=".6" stop-color="#ffd27a" stop-opacity=".08"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="hornG" x1="6" y1="7" x2="18" y2="17" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#5a616e"/><stop offset=".45" stop-color="#3a3f49"/><stop offset="1" stop-color="#1c1f25"/>
  </linearGradient>
  <linearGradient id="earG" x1="6" y1="21" x2="17" y2="24" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#6b3f22"/><stop offset=".6" stop-color="#94592f"/><stop offset="1" stop-color="#7a4627"/>
  </linearGradient>
  <radialGradient id="headG" cx="24" cy="22" r="12.5" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#b47849"/><stop offset=".55" stop-color="#93592f"/><stop offset="1" stop-color="#5e341b"/>
  </radialGradient>
  <linearGradient id="muzG" x1="0" y1="28" x2="0" y2="36.6" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#e9cba0"/><stop offset=".6" stop-color="#d3ad7f"/><stop offset="1" stop-color="#b38a5f"/>
  </linearGradient>
  <linearGradient id="beardG" x1="0" y1="35.4" x2="0" y2="46" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#c9a87c"/><stop offset=".35" stop-color="#eedbb6"/><stop offset="1" stop-color="#f6ead2"/>
  </linearGradient>
  <radialGradient id="irisG" cx=".4" cy=".35" r=".7">
    <stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#c77a14"/>
  </radialGradient>
  <radialGradient id="hatG" cx="22" cy="7" r="11" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#f0465a"/><stop offset=".55" stop-color="#cc2236"/><stop offset="1" stop-color="#8e1424"/>
  </radialGradient>
  <linearGradient id="trimG" x1="0" y1="12.4" x2="0" y2="18.6" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f1ebdf"/><stop offset="1" stop-color="#c9bfae"/>
  </linearGradient>
  <radialGradient id="bobG" cx="31.4" cy="4.6" r="3" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eee6d8"/><stop offset="1" stop-color="#bdb2a0"/>
  </radialGradient>
  <linearGradient id="leafG" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#3aa86a"/><stop offset="1" stop-color="#145a35"/>
  </linearGradient>
  <radialGradient id="berryG" cx=".35" cy=".3" r=".75">
    <stop offset="0" stop-color="#ff7a86"/><stop offset=".5" stop-color="#e0263b"/><stop offset="1" stop-color="#8a0f1e"/>
  </radialGradient>
  <filter id="b03" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".3"/></filter>
  <filter id="b05" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation=".5"/></filter>
  <filter id="b09" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation=".9"/></filter>
  <filter id="b16" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>
  <filter id="furTex" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="2.6 .55" numOctaves="2" seed="7"/>
    <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .04  0 0 0 -2.2 1.35"/>
  </filter>
  <filter id="fluffTex" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="2" seed="3"/>
    <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .5  0 0 0 0 .44  0 0 0 -2.4 1.4"/>
  </filter>
  <filter id="velvetTex" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="2" seed="11"/>
    <feColorMatrix values="0 0 0 0 .3  0 0 0 0 0  0 0 0 0 .04  0 0 0 -1.8 1.05"/>
  </filter>
  <clipPath id="hornClip"><path d="${HORN}"/></clipPath>
  <clipPath id="headClip"><path d="${HEAD}"/></clipPath>
  <clipPath id="beardClip"><path d="${BEARD}"/></clipPath>
  <clipPath id="muzClip"><path d="${MUZZLE}"/></clipPath>
  <clipPath id="hatClip"><path d="${HAT}"/></clipPath>
  <clipPath id="trimClip"><path d="${TRIM}"/></clipPath>
  <clipPath id="bobClip"><path d="${BOBBLE}"/></clipPath>
</defs>

<rect width="48" height="48" fill="url(#bgG)"/>
<circle cx="24" cy="24" r="15" fill="url(#glowG)"/>
<g filter="url(#b09)">${BG.bokeh}</g>
<g fill="#eaf6ff" opacity=".55" filter="url(#b03)">${BG.snowFar}</g>
<g opacity=".55">
  <g filter="url(#b05)" opacity=".5">${SL.glow}</g>
  <path fill="none" stroke="#06140e" stroke-width=".35" d="${SL.wire}"/>
  ${SL.bulbs}
</g>

<!-- a soft drop shadow for the whole crest -->
<g filter="url(#b16)" opacity=".5" fill="#03100a" transform="translate(0 1.2)">
  <path d="${HEAD}"/><path d="${BEARD}"/><path d="${HORN}"/><path transform="matrix(-1 0 0 1 48 0)" d="${HORN}"/>
</g>

<g stroke-linejoin="round" stroke-linecap="round">
  ${horn()}
  <g transform="matrix(-1 0 0 1 48 0)">${horn()}</g>
  ${ear}
  <g transform="matrix(-1 0 0 1 48 0)">${ear}</g>

  <!-- the head: three fur tones, texture, hairs, shadow under the brim and along the jaw -->
  <path fill="url(#headG)" d="${HEAD}"/>
  <g clip-path="url(#headClip)">
    <rect x="14" y="13" width="20" height="26" filter="url(#furTex)" opacity=".55"/>
    <path fill="#c88a56" opacity=".55" filter="url(#b09)" d="M24 18c-2.2 0-3.2 2.6-2.8 6 .3 2.6 1.2 4 2.8 4s2.5-1.4 2.8-4c.4-3.4-.6-6-2.8-6z"/>
    <path fill="#c88a56" opacity=".4" filter="url(#b09)" d="M17.6 20.6c1.2-.8 2.6-.6 3.4.2-1 .8-2.4.8-3.4-.2zM30.4 20.6c-1.2-.8-2.6-.6-3.4.2 1 .8 2.4.8 3.4-.2z"/>
    <path fill="none" stroke="#d29a68" stroke-width=".32" opacity=".55" d="${FUR.lite}"/>
    <path fill="none" stroke="#4a2814" stroke-width=".32" opacity=".5" d="${FUR.dark}"/>
    <path fill="#2a140a" opacity=".65" filter="url(#b09)" d="M14 14h20v5.2c-3-1.4-6.4-1.6-10-1.6s-7 .2-10 1.6z"/>
    <path fill="#2a140a" opacity=".55" filter="url(#b09)" d="M14.6 22c.4 3.6 2 6.6 3.8 9.4l1.4 5.4-3 .4-3.4-9zM33.4 22c-.4 3.6-2 6.6-3.8 9.4l-1.4 5.4 3 .4 3.4-9z"/>
    <path fill="#2a140a" opacity=".5" filter="url(#b05)" d="M19.4 33.6c1 2.6 2.6 3.6 4.6 3.6s3.6-1 4.6-3.6l.4 4.6h-10z"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" d="${HEAD}"/>

  <!-- the beard -->
  <path fill="url(#beardG)" d="${BEARD}"/>
  <g clip-path="url(#beardClip)" fill="none" stroke-width=".3">
    <path stroke="#fffaf0" opacity=".75" d="${BRD.lite}"/>
    <path stroke="#a88560" opacity=".6" d="${BRD.dark}"/>
    <path fill="#6d4a2c" stroke="none" opacity=".5" filter="url(#b05)" d="M19 34.6h10v2.2c-1.6 1-3.2 1.4-5 1.4s-3.4-.4-5-1.4z"/>
    <path stroke="#fff" stroke-width=".55" opacity=".5" filter="url(#b03)" d="M22.4 37.6c.3 2.6 1 5 1.8 6.6"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" d="${BEARD}"/>

  <!-- the muzzle -->
  <path fill="url(#muzG)" d="${MUZZLE}"/>
  <g clip-path="url(#muzClip)">
    <rect x="19" y="27" width="10" height="10" filter="url(#furTex)" opacity=".18"/>
    <ellipse cx="24" cy="29.6" rx="2.6" ry="1" fill="#fff6e4" opacity=".6" filter="url(#b05)"/>
    <path fill="#8a6040" opacity=".35" filter="url(#b05)" d="M20.2 30.6c.4 1.6 1 2.6 1.6 3.4l-1.6.4zM27.8 30.6c-.4 1.6-1 2.6-1.6 3.4l1.6.4z"/>
    <path fill="#7a5436" opacity=".45" filter="url(#b05)" d="M19.6 33.6c1.2 2 2.6 2.8 4.4 2.8s3.2-.8 4.4-2.8V37h-8.8z"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1" d="${MUZZLE}"/>
  <g fill="#1a0f0a"><path d="M21.6 30.4c.8-.2 1.6.2 1.8.9-.6.5-1.6.4-2.1-.2z"/><path d="M26.4 30.4c-.8-.2-1.6.2-1.8.9.6.5 1.6.4 2.1-.2z"/></g>
  <path fill="none" stroke="#fff3dc" stroke-width=".3" opacity=".6" d="M21.5 30.15c.6-.15 1.2 0 1.5.35M26.5 30.15c-.6-.15-1.2 0-1.5.35"/>
  <path fill="none" stroke="${K}" stroke-width=".8" d="M24 31.8v1.8M22.2 34c1.1.7 2.5.7 3.6 0"/>

  <!-- the eyes under the brow -->
  ${eye}
  <g transform="matrix(-1 0 0 1 48 0)">${eye}</g>
</g>

<!-- the Santa hat: velvet red with a fold, a fluffy trim and a bobble, holly on the brim -->
<g stroke-linejoin="round" stroke-linecap="round" transform="rotate(-4 24 16)">
  <path fill="#1a0306" opacity=".55" filter="url(#b09)" transform="translate(0 1)" d="${TRIM}"/>
  <path fill="url(#hatG)" d="${HAT}"/>
  <g clip-path="url(#hatClip)">
    <rect x="16" y="2" width="18" height="14" filter="url(#velvetTex)" opacity=".5"/>
    <path fill="#5c0a16" opacity=".75" filter="url(#b05)" d="M25.4 4c-1.6 2.4-2.4 5.4-2.2 10.6h2.4c-.6-4.2-.4-7.6 1-10.2z"/>
    <path fill="#ff8a96" opacity=".45" filter="url(#b05)" d="M20.6 13.4c-.2-3.8 1-6.8 3.4-8.8-1.2 2.6-1.8 5.4-1.6 8.8z"/>
    <path fill="#6e0c1a" opacity=".7" filter="url(#b05)" d="M25.2 3.4c2.4-.8 4.8-.5 6.6.6.7.5.6 1.6-.2 1.8-1.2-.2-2.2.2-2.6 1-.9-1.4-2.2-2.6-3.8-3.4z"/>
    <path fill="#6e0c1a" opacity=".55" filter="url(#b09)" d="M28 6l1.8 8.6h3V4z"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" d="${HAT}"/>

  <path fill="url(#trimG)" d="${TRIM}"/>
  <g clip-path="url(#trimClip)">
    <rect x="14" y="11" width="20" height="8" filter="url(#fluffTex)" opacity=".8"/>
    <path fill="#8f8574" opacity=".55" filter="url(#b05)" d="M15 16.8h18v2.4H15z"/>
    <path fill="#fff" opacity=".7" filter="url(#b03)" d="M17 13.9c4-.5 9.6-.6 14 .1v.8c-4.4-.5-10-.4-14 .1z"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" d="${TRIM}"/>

  <path fill="url(#bobG)" d="${BOBBLE}"/>
  <g clip-path="url(#bobClip)">
    <rect x="29" y="2.5" width="6.5" height="6.5" filter="url(#fluffTex)" opacity=".75"/>
    <circle cx="31.3" cy="4.6" r=".9" fill="#fff" opacity=".9" filter="url(#b03)"/>
  </g>
  <path fill="none" stroke="${K}" stroke-width="1.1" d="${BOBBLE}"/>

  <g stroke="${K}" stroke-width=".9">
    <path fill="url(#leafG)" d="M17.4 14.8c-1.4-1.4-3.4-1.6-4.8-.8.6.4.4 1.2 1 1.6s1.4 0 1.8.6c.6-.8 1.4-1 2-1.4z"/>
    <path fill="url(#leafG)" d="M18.6 14.6c.4-1.8-.4-3.6-1.8-4.4-.1.7-.9 1-.8 1.8s.8 1.1.7 1.9c.9-.1 1.4.3 1.9.7z"/>
    <path fill="none" stroke="#8fe0b0" stroke-width=".28" opacity=".8" d="M13.4 14.2c1.4-.2 2.8.1 3.8.7M17 11c.7.9 1.1 2 1.2 3.2"/>
    <circle cx="18.6" cy="15.8" r="1.15" fill="url(#berryG)"/>
    <circle cx="20.2" cy="15" r="1.05" fill="url(#berryG)"/>
  </g>
  <g fill="#fff" opacity=".9"><circle cx="18.25" cy="15.4" r=".32"/><circle cx="19.85" cy="14.62" r=".3"/></g>
</g>

<g fill="#ffffff" filter="url(#b03)" opacity=".85">${BG.snowNear}</g>
<!-- the rim of the badge: a soft dark edge so the ring sits on it -->
<circle cx="24" cy="24" r="25.2" fill="none" stroke="#04140d" stroke-width="3.2" opacity=".45" filter="url(#b09)"/>
</svg>`

const png = await sharp(Buffer.from(svg), { density: 288 }).resize(S, S, { kernel: "lanczos3" }).png().toBuffer()
const i = process.argv.indexOf('--png')
if (i > 0) fs.writeFileSync(process.argv[i + 1], png)
if (process.argv.includes('--svg')) fs.writeFileSync(process.argv[process.argv.indexOf('--svg') + 1], svg)
fs.mkdirSync(path.dirname(OUT), { recursive: true })
await sharp(png).webp({ quality: 86, effort: 6, smartSubsample: true }).toFile(OUT)
console.log('xmas-goat.webp', fs.statSync(OUT).size, 'bytes')
