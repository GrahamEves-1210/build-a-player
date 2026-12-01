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

// the captain's patch (Career): upper right chest, the viewer's left; CaptainPatch's units, 24x32
const CAPTAIN_AT = 'translate(228 215) rotate(-3) scale(1)'

// The jersey is the cards' (owner 12-01: "closer to the new jersey assets"): each chip's team in its card kit's colours
// (lib/kitData.js NFL_KITS via figureKit), the city over the number in the cards' lettering (figureMarks), laid onto
// this chest: the bottom of the neck (the undershirt's foot, y 184) and the width between the shoulder caps (207-384)
const CHEST = { cx: 296, neckY: 184, w: 177 }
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

  const css = `
    /* Decision Making (football-iq): chin = skin darkened + blur, neck = skin */
    #qb-fg [id="chin"] path {
      fill: ${sk('processing')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#skin-tex) brightness(0.45) blur(0.8px);
    }
    #qb-fg [id="Neck"] {
      fill: ${sk('processing')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#skin-tex);
    }

    /* Size (strength): chest = team color, shirt = white — jersey texture */
    #qb-fg [id="chest"] {
      fill: url(#chest-grad) !important; stroke: none !important;
      transition: fill .5s ease;
    }
    #qb-fg [id="Belt"] {
      fill: ${tc('legs')} !important; stroke: none !important; transition: fill .5s ease;
      opacity: 1; filter: url(#jersey-tex);
    }
    #qb-fg [id="shirt"] {
      fill: ${has('size') ? '#111111' : 'transparent'} !important;
      /* (the collar: a thin band in the card kit's collar colour round the neck opening, owner 12-01) */
      stroke: ${has('size') ? kitOf(build['size'])?.collar ?? 'none' : 'none'} !important; stroke-width: 4px !important; stroke-linejoin: round;
      transition: fill .5s ease; filter: url(#jersey-tex);
    }

    /* Arm (arm-strength): sleeve = white, shoulders = team color — jersey texture */
    #qb-fg [id="left sleeve"] {
      fill: ${has('arm') ? '#d8d8d8' : 'transparent'} !important; opacity: 1 !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#jersey-tex) brightness(0.92);
    }
    #qb-fg [id="right shoulder"], #qb-fg [id="Left shoulder"] {
      fill: ${kb('arm')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#jersey-tex);
    }

    /* Accuracy: hands = skin with displacement, forearm = skin darker + blur + displacement */
    #qb-fg [id="Right hand"] {
      fill: ${sk('accuracy')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#skin-tex);
    }
    #qb-fg [id="Left hand"] path {
      fill: ${has('accuracy') ? sk('accuracy') : '#000000'} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#skin-tex);
    }
    #qb-fg [id="forearm"] {
      fill: ${sk('accuracy')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#skin-tex) brightness(0.82) blur(0.8px);
    }

    /* Legs (mobility): pants = team color + jersey tex, calves/socks = off-white, feet = white */
    #qb-fg [id="Legs"] {
      fill: ${tc('legs')} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#jersey-tex);
    }
    #qb-fg [id="right calf"] path, #qb-fg [id="left calf"] path {
      fill: ${has('legs') ? '#1c1c1c' : 'transparent'} !important; stroke: none !important;
      transition: fill .5s ease; filter: url(#jersey-tex) blur(0.5px);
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

  return (
    <>
      {/* Filter + gradient defs — zero-size, never visible */}
      <svg style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }} aria-hidden="true">
        <defs>
          {/* Jersey fabric texture */}
          <filter id="jersey-tex" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.62 0.38" numOctaves="1" seed="7" result="noise" />
            <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
            <feComponentTransfer in="gray" result="softgray">
              <feFuncR type="linear" slope="0.12" intercept="0.88" />
              <feFuncG type="linear" slope="0.12" intercept="0.88" />
              <feFuncB type="linear" slope="0.12" intercept="0.88" />
            </feComponentTransfer>
            <feBlend in="SourceGraphic" in2="softgray" mode="multiply" result="blended" />
            <feComposite in="blended" in2="SourceGraphic" operator="in" />
          </filter>

          {/* Skin surface displacement */}
          <filter id="skin-tex" x="-3%" y="-3%" width="106%" height="106%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.85 0.65" numOctaves="2" seed="12" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
          </filter>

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

      <style>{css}</style>

      <div className={className} style={{ mixBlendMode: 'screen' }}>
        <div style={SVG_STYLE} dangerouslySetInnerHTML={{ __html: BASE_SVG ?? '' }} />

        {/* Jersey number — after BASE_SVG in DOM so it paints on top. Its own layer: without
            it, a number appearing inside the blended figure costs 200+ ms of repaint */}
        <svg viewBox="0 0 622 844" preserveAspectRatio="xMidYMid meet"
             style={{ ...SVG_STYLE, willChange: 'transform' }} aria-hidden="true">
          {/* The number in the cards' lettering (lib/jerseyArt.js figureMarks), turned with the chest */}
          {has('size') && (() => {
            const chip = build['size']
            const m = figureMarks({ league: 'nfl', team: chip.team, colors: [chip.teamColor, chip.teamColor2], number: chip.number ?? '', place: NFL_CHEST_PLACE[chip.team] ?? '', cx: CHEST.cx, neckY: CHEST.neckY, chestW: CHEST.w, id: 'qbf', city: false })   // (no city: the throwing arm crosses the top of the chest)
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
