import { useEffect, useState } from 'react'
import { warmSkin } from '../utils/footballSkin'
import CaptainPatch, { captainIn } from './CaptainPatch'
import { APP_ART } from '../lib/platform'
import { figureKit, figureMarks } from '../lib/jerseyArt'
import { NFL_CHEST_PLACE } from '../lib/teamPlace'

// The figure is 330 KB: its own file, fetched the first time a QB figure shows
const scopeSvg = svgRaw => {
  let html = svgRaw
  html = html.replace(
    '<svg version="1.2"',
    '<svg id="qb-fg" version="1.2" style="width:100%;height:100%;display:block" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision"'
  )
  html = html.replace(/<style>([\s\S]*?)<\/style>/, (_, inner) => {
    const scoped = inner.replace(/\.(s\d+)/g, '#qb-fg .$1')
    return `<style>${scoped}</style>`
  })
  return html
}
let baseSvg = null
const loadBaseSvg = () => import('../assets/qb-figure-color.svg?raw').then(m => { baseSvg = scopeSvg(m.default); return baseSvg })


const HELMET_SHELL = 'M244.5 120.156L256 128.656L276 134.656L287 130.156C284.333 129.156 278.4 126.556 276 124.156C273 121.156 277.5 109.156 279 109.156C280.2 109.156 280.833 102.489 281 99.1556L276 89.1556L260.5 79.6556C252.1 72.0556 258.333 62.8222 262.5 59.1556L292 60.1556L322.5 53.1556V44.6556H345.5V43.1556C333.5 5.95558 298.167 -0.677753 282 0.65558C226.8 3.45558 212.667 44.4889 212.5 64.6556L215 68.6556C213.4 73.4556 219.333 93.9889 222.5 103.656V107.656V113.656L228.5 121.656H237.5L244.5 120.156Z'

// 3D-lit figure: the top edge of its belt, left to right (figure units), and bands measured from that line
const BELT_TOP = [[224.9, 392.9], [239.9, 395.5], [255, 397.5], [270, 399], [285, 400], [300.1, 400.4], [315.1, 400.3],
  [330.2, 399.6], [345.2, 398.5], [360.2, 396.7], [375.3, 394.5], [390.3, 391.7], [405.4, 388.4]]
const beltBand = (up, down) => 'M' + BELT_TOP.map(([x, y]) => `${x} ${y - up}`).join('L')
  + 'L' + [...BELT_TOP].reverse().map(([x, y]) => `${x} ${y + down}`).join('L') + 'Z'
const BELT_CLIP = beltBand(0, 60), BELT_FILL = beltBand(0.6, 5), JERSEY_HEM = beltBand(7, 0)
// the chest colour as it shows at the hem: the chest gradient is 74% solid down there, over the figure's own black
const hemFill = hex => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]
  const mix = i => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.742 + 0x13 * 0.258)
  return `rgb(${mix(0)},${mix(2)},${mix(4)})`
}

// the captain's patch (Career): upper right chest, the viewer's left; CaptainPatch's units, 24x32
const CAPTAIN_AT = 'translate(228 215) rotate(-3) scale(1)'

// The jersey is the cards' (owner 12-01: "closer to the new jersey assets"): each chip's team in its card kit's colours
// (lib/kitData.js NFL_KITS via figureKit), the city over the number in the cards' lettering (figureMarks), laid onto
// this chest: the bottom of the neck (the undershirt's foot, y 184) and the width between the shoulder caps (207-384)
const CHEST = { cx: 296, neckY: 184, w: 177 }
// the number drawn at 80% of that chest, about its old centre (y 284.7): it read too big against the other positions'
// figures (owner 12-04)
const NUM_K = 0.8, NUM_AT = { cx: CHEST.cx, neckY: 184 + 58 * (177 / 102) * (1 - NUM_K), w: 177 * NUM_K }
// the hands, the forearm and the sleeve cut out of the number, so they stay in front of it, coloured in or not (owner
// 12-01: "hand svg needs to be above number on Z, before and after colored in")
const HAND_IDS = ['Left hand', 'Right hand', 'forearm', 'left sleeve']
const handsOf = svg => {
  if (!svg) return ''
  let out = ''
  for (const id of HAND_IDS) {
    const i = svg.indexOf(`id="${id}"`)
    if (i < 0) continue
    const st = svg.lastIndexOf('<', i), tag = /^<(\w+)/.exec(svg.slice(st))?.[1]
    const en = tag === 'g' ? svg.indexOf('</g>', i) + 4 : svg.indexOf('>', i) + 1
    out += svg.slice(st, en)
  }
  // (no ids or classes in the mask: the figure's own styles don't reach it, every shape comes out black)
  return out.replace(/\s(id|class|style)="[^"]*"/g, '').replace(/\sfill="[^"]*"/g, '')
}
// one part's outline out of the figure file, for clips and trim strokes
const pathD = (svg, id) => {
  const i = svg ? svg.indexOf(`id="${id}"`) : -1
  if (i < 0) return ''
  const st = svg.lastIndexOf('<', i), en = svg.indexOf('>', i)
  return /\sd="([^"]*)"/.exec(svg.slice(st, en + 1))?.[1] ?? ''
}
// The cards' sleeve stripes (lib/kitData.js: bands listed from the cuff up) on the 3D figure's shoulder caps, and the
// cards' collar trim round the neck (owner 12-15: "more like the jersey assets, with the shoulder stripes").
// Each band is [from, to, colour] in figure units up the sleeve from its cuff.
const sleeveBands = kit => {
  const [kind, ...cols] = kit?.sleeve ?? ['none']
  if (kind !== 'stripes' || !cols.length) return []
  const w = cols.length >= 3 ? 4.5 : 5.5, gap = cols.length >= 3 ? 0 : 3.6
  let o = 7
  return cols.map(c => { const b = [o, o + w, c]; o += w + gap; return b })
}
// the far sleeve's cuff is the top edge of the undersleeve: bands are strokes of that outline, widest first, each
// followed by the jersey colour up to its near edge, all cut to the shoulder cap
const cuffStrokes = (bands, body, d) => [...bands].reverse().flatMap(([a, b, c], i) => [
  <path key={`o${i}`} d={d} fill="none" stroke={c} strokeWidth={b * 2} strokeLinejoin="round" />,
  <path key={`i${i}`} d={d} fill="none" stroke={body} strokeWidth={a * 2} strokeLinejoin="round" />,
])
// (the cuff alone, carried straight on past both ends: the whole undersleeve outline turned left along the chest)
// the far sleeve ends on a flatter, higher line than the drawn cap (owner 12-15: like the near one, a little more arm
// showing; the model's cap is cut on the same line): skin below it, the stripes above it
const FAR_CUFF = 'M385 224Q418 203 458 186'
const FAR_BARE = FAR_CUFF + 'L458 320L385 320Z', FAR_SIDE = FAR_CUFF + 'L458 100L385 100Z'
// the near sleeve's cuff: the far one's curve turned the other way, crossing the visible strip once
const NEAR_CUFF = 'M150 230Q182 248 222 236'   // bows down and out, the opposite way to the far cuff (owner 12-15)
// (a stroke paints both sides of its line: only the shoulder's side of the cuff is kept, or a second set shows below it)
const NEAR_BARE = NEAR_CUFF + 'L222 300L150 300Z'
const NEAR_SIDE = NEAR_CUFF + 'L222 100L150 100Z'
const kitOf = chip => (chip ? figureKit('nfl', chip.team, [chip.teamColor, chip.teamColor2]) : null)
const SVG_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' }

// Teams whose helmet color differs from their primary team color
const HELMET_COLOR_OVERRIDE = {
  SF:  '#B3995D', // 49ers gold
  CHI: '#10192e', // Bears darker navy
  BUF: '#FFFFFF', // Bills white
  DEN: '#001A57', // Broncos darker blue
  TB:  '#A5ACAF', // Buccaneers silver
  ARI: '#FFFFFF', // Cardinals white
  IND: '#FFFFFF', // Colts white
  LAC: '#FFFFFF', // Chargers white
  DAL: '#98A4AE', // Cowboys silver
  ATL: '#1a1a1a', // Falcons black
  CAR: '#A5ACAF', // Panthers silver
  NE:  '#A5ACAF', // Patriots silver
  TEN: '#FFFFFF', // Titans white
  PIT: '#1a1a1a', // Steelers black
  LAR: '#003594', // Rams blue
  MIN: '#4F2683', // Vikings purple
}

// Teams with custom helmet markings instead of logo
// (the app and the clean build put our team's badge on every helmet, these too: lib/appArt.js gearDecal)
const NO_HELMET_LOGO = new Set(APP_ART ? [] : ['CLE', 'CIN', 'LAR'])

// White helmets need multiply blend so the logo isn't washed out
const WHITE_HELMET = new Set(['ARI', 'IND', 'LAC', 'TEN', 'BUF'])

const helmColor = (team, fallback) => HELMET_COLOR_OVERRIDE[team] ?? fallback

export default function QBFigureOverlay({ build, className }) {
  const [BASE_SVG, setBaseSvg] = useState(baseSvg)
  useEffect(() => { if (!BASE_SVG) loadBaseSvg().then(setBaseSvg).catch(() => {}) }, [BASE_SVG])
  const tc  = (s) => build?.[s]?.teamColor  ?? 'transparent'
  const tc2 = (s) => build?.[s]?.teamColor2 ?? 'transparent'
  const sk  = (s) => warmSkin(build?.[s]?.skinColor  ?? 'transparent')
  const has = (s) => !!build?.[s]
  const kb = (s) => kitOf(build?.[s])?.body ?? tc(s)
  // the bare arm is one arm with its hand: the hand's skin once the hands are coloured, so no line shows at the wrist
  const armSk = () => (has('accuracy') ? sk('accuracy') : sk('arm'))

  const css = `
    /* Decision Making (football-iq): chin = skin darkened + blur, neck = skin */
    #qb-fg [id="chin"] path {
      fill: ${sk('processing')} !important; stroke: none !important;
      transition: fill .5s ease; filter: brightness(0.45) blur(0.8px);
    }
    #qb-fg [id="Neck"] {
      fill: ${sk('processing')} !important; stroke: none !important;
      transition: fill .5s ease;
    }

    /* Size (strength): chest = team color, shirt = white — jersey texture */
    #qb-fg [id="chest"] {
      fill: url(#chest-grad) !important; stroke: none !important;
      transition: fill .5s ease;
    }
    #qb-fg [id="Belt"] {
      fill: ${tc('legs')} !important; stroke: none !important; transition: fill .5s ease;
      opacity: 1;
    }
    #qb-fg [id="shirt"] {
      fill: ${has('size') ? '#111111' : 'transparent'} !important; stroke: none !important;
      transition: fill .5s ease;
    }

    /* Arm (arm-strength): sleeve = white, shoulders = team color — jersey texture */
    #qb-fg [id="left sleeve"] {
      fill: ${has('arm') ? (className?.includes('player-qbfig--3d') ? armSk() : '#d8d8d8') : 'transparent'} !important; opacity: 1 !important; stroke: none !important;
      transition: fill .5s ease; filter: brightness(0.92);
    }
    #qb-fg [id="right shoulder"], #qb-fg [id="Left shoulder"] {
      fill: ${kb('arm')} !important; stroke: none !important;
      transition: fill .5s ease;
    }

    /* Accuracy: hands = skin with displacement, forearm = skin darker + blur + displacement */
    #qb-fg [id="Right hand"] {
      fill: ${sk('accuracy')} !important; stroke: none !important;
      transition: fill .5s ease;
    }
    #qb-fg [id="Left hand"] path {
      fill: ${has('accuracy') ? sk('accuracy') : '#000000'} !important; stroke: none !important;
      transition: fill .5s ease;
    }
    #qb-fg [id="forearm"] {
      fill: ${sk('accuracy')} !important; stroke: none !important;
      transition: fill .5s ease; filter: brightness(0.82) blur(0.8px);
    }

    /* Legs (mobility): pants = team color + jersey tex, calves/socks = off-white, feet = white */
    #qb-fg [id="Legs"] {
      fill: ${tc('legs')} !important; stroke: none !important;
      transition: fill .5s ease;
    }
    #qb-fg [id="right calf"] path, #qb-fg [id="left calf"] path {
      fill: ${has('legs') ? '#1c1c1c' : 'transparent'} !important; stroke: none !important;
      transition: fill .5s ease; filter: blur(0.5px);
    }
    #qb-fg [id="Right sock"], #qb-fg [id="Left sock"] {
      fill: ${has('legs') ? '#1c1c1c' : 'transparent'} !important; stroke: none !important;
      transition: fill .5s ease; filter: blur(0.5px);
    }
    #qb-fg [id="Right foot"], #qb-fg [id="Left foot"] {
      fill: url(#shoe-grad) !important; stroke: none !important;
      transition: opacity .5s ease; opacity: ${has('legs') ? '1' : '0'};
    }
  `

  // 3D-lit figure: its belt is a plain band with no buckle, so the belt's top is one clean line here. The part's own
  // outline steps round the old buckle and loops; it is cut to the line, and belt and jersey are filled up to it.
  // The belt's own colour also runs over its edge, closing the hairline between it and the pants.
  const is3d = !!className?.includes('player-qbfig--3d')
  const css3d = is3d
    ? `#qb-fg [id="Belt"] { stroke: ${tc('legs')} !important; stroke-width: 2.6px !important; stroke-linejoin: round; clip-path: url(#qb3d-belt-clip); }`
    : ''

  return (
    <>
      {/* Filter + gradient defs — zero-size, never visible */}
      <svg style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} aria-hidden="true">
        <defs>
          {/* (the fabric and skin texture filters are gone: ~105 MB of filter surfaces, owner 12-02 "try removing it") */}
          {/* Helmet gloss highlight */}
          <radialGradient id="helm-gloss" cx="36%" cy="30%" r="58%">
            <stop offset="0%" stopColor="white" stopOpacity="0.28" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>

          {/* Torso gradient — team color full opacity at top, slightly transparent at bottom (darkens via screen blend) */}
          <linearGradient id="chest-grad" x1="0" y1="150" x2="0" y2="415" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={kb('size')} stopOpacity="1" />
            <stop offset="100%" stopColor={kb('size')} stopOpacity="0.72" />
          </linearGradient>

          {/* Shoe gradient — dark charcoal at top, team color at sole */}
          <linearGradient id="shoe-grad" x1="0" y1="805" x2="0" y2="844" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1c1c1c" />
            <stop offset="100%" stopColor={tc('legs')} />
          </linearGradient>
        </defs>
      </svg>

      <style>{css + css3d}</style>

      <div className={className} style={{ mixBlendMode: 'screen' }}>
        <div style={SVG_STYLE} dangerouslySetInnerHTML={{ __html: BASE_SVG ?? '' }} />

        {/* Jersey number — after BASE_SVG in DOM so it paints on top. Its own layer: without
            it, a number appearing inside the blended figure costs 200+ ms of repaint */}
        <svg viewBox="0 0 622 844" preserveAspectRatio="xMidYMid meet"
             style={{ ...SVG_STYLE, willChange: 'transform' }} aria-hidden="true">
          {/* (the cut-out sits in this svg, not the zero-size defs one above: a clip path there has no size and hides the belt) */}
          {is3d && <>
            <defs><clipPath id="qb3d-belt-clip" clipPathUnits="userSpaceOnUse"><path d={BELT_CLIP} /></clipPath></defs>
            <path d={BELT_FILL} fill={tc('legs')} />
            {hemFill(kb('size')) && <path d={JERSEY_HEM} fill={hemFill(kb('size'))} />}
          </>}
          {is3d && has('arm') && (() => {
            const kit = kitOf(build['arm']), bands = sleeveBands(kit)
            const far = pathD(BASE_SVG, 'Left shoulder'), near = pathD(BASE_SVG, 'right shoulder'), cuff = FAR_CUFF
            if (!far || !cuff) return null
            return <>
              <defs>
                <clipPath id="qb3d-far-cap" clipPathUnits="userSpaceOnUse"><path d={far} /></clipPath>
                <clipPath id="qb3d-far-side" clipPathUnits="userSpaceOnUse"><path d={FAR_SIDE} /></clipPath>
                <clipPath id="qb3d-near-cap" clipPathUnits="userSpaceOnUse"><path d={near} /></clipPath>
                <clipPath id="qb3d-near-side" clipPathUnits="userSpaceOnUse"><path d={NEAR_SIDE} /></clipPath>
              </defs>
              <path d={FAR_BARE} fill={armSk()} clipPath="url(#qb3d-far-cap)" />
              {/* (and the hairline where the drawn cap used to end) */}
              <path d="M443.46 201.22c-28.84-7.21-41.4 15.68-44.07 28.03" fill="none" stroke={armSk()} strokeWidth="2.6" />
              <g clipPath="url(#qb3d-far-cap)"><g clipPath="url(#qb3d-far-side)">{cuffStrokes(bands, kit.body, cuff)}</g></g>
              {/* the near sleeve: the far sleeve's stripes mirrored across the chest (and down to that lower shoulder), so most of them sit behind the ball */}
              {/* below the near cuff the arm is bare: skin, like the hands */}
              <path d={NEAR_BARE} fill={armSk()} clipPath="url(#qb3d-near-cap)" />
              <g clipPath="url(#qb3d-near-cap)"><g clipPath="url(#qb3d-near-side)">{cuffStrokes(bands, kit.body, NEAR_CUFF)}</g></g>
            </>
          })()}
          {/* hand and bare arm are one limb: the seam between the two drawn parts is closed in skin (owner 12-15) */}
          {is3d && has('arm') && has('accuracy') && <path d="M371.5 228Q373.5 242 367 255" fill="none" stroke={armSk()} strokeWidth="5" strokeLinecap="butt" />}
          {is3d && has('size') && (() => {
            const kit = kitOf(build['size']), chest = pathD(BASE_SVG, 'chest'), neck = pathD(BASE_SVG, 'shirt')
            if (!kit?.collar || !chest || !neck || kit.collar.toLowerCase() === kit.body.toLowerCase()) return null
            return <>
              <defs><clipPath id="qb3d-chest-clip" clipPathUnits="userSpaceOnUse"><path d={chest} /></clipPath></defs>
              <path d={neck} fill="none" stroke={kit.collar} strokeWidth="9" strokeLinejoin="round" clipPath="url(#qb3d-chest-clip)" />
            </>
          })()}
          {/* The number in the cards' lettering (lib/jerseyArt.js figureMarks), turned with the chest */}
          {has('size') && (() => {
            const chip = build['size']
            const m = figureMarks({ league: 'nfl', team: chip.team, colors: [chip.teamColor, chip.teamColor2], number: chip.number ?? '', place: NFL_CHEST_PLACE[chip.team] ?? '', cx: NUM_AT.cx, neckY: NUM_AT.neckY, chestW: NUM_AT.w, id: 'qbf', city: false, bold: is3d ? 2.2 : 0 })   // (no city: the throwing arm crosses the top of the chest)
            return m.svg ? <>
              <defs><mask id="qb-num-hands" maskUnits="userSpaceOnUse" x="0" y="0" width="622" height="844">
                <rect width="622" height="844" fill="#fff" /><g fill="#000" dangerouslySetInnerHTML={{ __html: handsOf(BASE_SVG) }} />
              </mask></defs>
              <g mask="url(#qb-num-hands)"><g transform="rotate(-3, 298, 300)" style={{ userSelect: 'none', pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: m.svg }} /></g>
            </> : null
          })()}

          {/* Left shoulder number (viewer left, QB right arm) */}
          <g transform="translate(181, 148) scale(1.6, 0.32) rotate(84)"
             style={{ opacity: has('size') ? 1 : 0, transition: 'opacity 0.5s ease' }}>
            <text
              x="0" y="0"
              textAnchor="middle"
              fontFamily="'Bebas Neue', Impact, Arial, sans-serif"
              fontSize="37"
              fill={kitOf(build?.['size'])?.num ?? 'white'}
              stroke={kitOf(build?.['size'])?.line ?? 'black'}
              strokeWidth="3"
              paintOrder="stroke"
              style={{ userSelect: 'none', pointerEvents: 'none' }}
            >{build?.['size']?.number ?? ''}</text>
          </g>

          {/* Right shoulder number (viewer right, QB left arm) */}
          <g transform="translate(409, 136.5) scale(1.6, 0.32) rotate(-84)"
             style={{ opacity: has('size') ? 1 : 0, transition: 'opacity 0.5s ease' }}>
            <text
              x="0" y="0"
              textAnchor="middle"
              fontFamily="'Bebas Neue', Impact, Arial, sans-serif"
              fontSize="37"
              fill={kitOf(build?.['size'])?.num ?? 'white'}
              stroke={kitOf(build?.['size'])?.line ?? 'black'}
              strokeWidth="3"
              paintOrder="stroke"
              style={{ userSelect: 'none', pointerEvents: 'none' }}
            >{build?.['size']?.number ?? ''}</text>
          </g>

          {/* Captain's patch (Career): upper right chest, the viewer's left */}
          <CaptainPatch cap={captainIn(build)} color={tc('size')} color2={build?.['size']?.teamColor2} transform={CAPTAIN_AT} />

          {/* Team logo — right shoulder pad (arm-strength team); none with the app's art (owner 12-01: no team text on his shoulder) */}
          {has('arm') && build['arm'].team && !APP_ART && (
            <g transform="rotate(-10, 409, 136)" style={{ pointerEvents: 'none' }}>
              <image
                href={`/logos/${build['arm'].team}.png`}
                x="393" y="148" width="43" height="43"
                style={{ opacity: 1, mixBlendMode: 'screen' }}
              />
            </g>
          )}
        </svg>

        {/* Helmet + gloss — z-index 3, above number */}
        <svg viewBox="0 0 622 844" preserveAspectRatio="xMidYMid meet"
             style={{ ...SVG_STYLE, zIndex: 3 }} shapeRendering="geometricPrecision" aria-hidden="true">
          <defs>
            <clipPath id="helmet-logo-clip">
              <path d={HELMET_SHELL} />
            </clipPath>
          </defs>
          <path d={HELMET_SHELL}
            fill={has('processing') ? helmColor(build['processing'].team, tc('processing')) : 'transparent'}
            style={{ transition: 'fill .5s ease' }} />
          <path d={HELMET_SHELL} fill="url(#helm-gloss)" style={{ pointerEvents: 'none' }} />

          {/* Standard team logo */}
          {has('processing') && build['processing'].team && !NO_HELMET_LOGO.has(build['processing'].team) && (
            <g transform="rotate(-8, 262, 40)" clipPath="url(#helmet-logo-clip)" style={{ pointerEvents: 'none' }}>
              <image
                href={`/logos/${build['processing'].team}.png`}
                x="210" y="-2" width="80" height="80"
                style={{
                  mixBlendMode: WHITE_HELMET.has(build['processing'].team) ? 'multiply' : 'normal',
                  opacity: 1,
                  transition: 'opacity 0.5s ease'
                }}
              />
            </g>
          )}

          {/* Bengals — black tiger claw stripes */}
          {!APP_ART && has('processing') && build['processing'].team === 'CIN' && (
            <g clipPath="url(#helmet-logo-clip)" style={{ pointerEvents: 'none' }}>
              <path d="M 182 0 C 166 22 194 58 232 94 Q 235 100 239 90 C 217 56 178 16 189 0 Z" fill="#000" opacity="0.92" />
              <path d="M 208 0 C 192 22 220 58 258 94 Q 261 100 265 90 C 243 56 204 16 215 0 Z" fill="#000" opacity="0.92" />
              <path d="M 248 0 C 232 22 260 58 298 94 Q 301 100 305 90 C 283 56 244 16 255 0 Z" fill="#000" opacity="0.92" />
              <path d="M 290 0 C 274 22 302 58 342 92 Q 345 98 349 88 C 327 54 284 14 297 0 Z" fill="#000" opacity="0.92" />
              <path d="M 332 0 C 316 20 342 54 378 86 Q 381 92 385 82 C 363 52 322 14 339 0 Z" fill="#000" opacity="0.92" />
              <path d="M 372 0 C 356 18 376 52 418 91 Q 424 97 428 87 C 412 57 362 12 378 0 Z" fill="#000" opacity="0.92" />
              <path d="M 408 0 C 394 16 412 46 448 72 Q 451 78 455 68 C 439 44 395 10 415 0 Z" fill="#000" opacity="0.92" />
            </g>
          )}



        </svg>
      </div>

      {/* Captain badge — outside screen-blend div so it renders at full opacity */}
      {/* (owner 12-01: no captain badges) */}
      {false && has('leadership') && build['leadership'].captain === true && (
        <svg viewBox="0 0 622 844" preserveAspectRatio="xMidYMid meet"
             style={{ ...SVG_STYLE, zIndex: 4 }} aria-hidden="true">
          <image
            href="/logos/Capimages-removebg-preview.png"
            x="204" y="172" width="36" height="36"
            style={{ pointerEvents: 'none' }}
          />
        </svg>
      )}

    </>
  )
}
