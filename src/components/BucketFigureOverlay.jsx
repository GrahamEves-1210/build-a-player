import svgRaw from '../assets/bucket-body.svg?raw'
import { NBA_TEAMS } from '../data/nba-teams'
import { APP_ART } from '../lib/platform'
// ── KIT STYLE TRIAL (dev only, ?kit=a / ?kit=b): see lib/bucketKit.js + bucketKitStyles.jsx
import { kitStyle as kitStyleFromUrl } from '../lib/bucketKit'
import { BucketKitLayer, clearBaseTrim } from './bucketKitStyles'

// (the app's jersey reads the city, the way a road jersey does: the nickname is the league's trademark, lib/appTerms.js)
const TEAM_NICKNAME = Object.fromEntries(
  NBA_TEAMS.map(t => [t.short, (APP_ART ? (t.name.replace(/\s+(Trail Blazers|\S+)$/, '') || t.short) : t.name.split(' ').slice(-1)[0]).toUpperCase()])
)

// the belt's logo: in the app and the clean build, the game's own badge for the team (lib/teamBadge.js via
// lib/appArt.js) where the league's logo would be (owner 11-30: "our logos on helmets and shit in place")
const beltLogo = src => (APP_ART ? globalThis.__appGear?.(src) ?? globalThis.__appImage?.(src) ?? src : src)

const PROCESSED_SVG = (() => {
  let html = svgRaw
  html = html.replace(
    '<svg width="936" height="821" viewBox="0 0 936 821"',
    '<svg id="bk-body" width="936" height="821" viewBox="42.5 -35.2 850.9 815.5" overflow="visible" style="width:100%;height:100%;display:block;overflow:visible" preserveAspectRatio="xMidYMid meet" shape-rendering="geometricPrecision"'
  )
  html = html.replace(/\s+stroke="[^"]*"/g, '')
  return html
})()

const SVG_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' }

// A chip's team colours: its own, else its team's (a build kept from before a chip carried them, or one put together
// outside the spin, still dresses the figure in the team's colours instead of a blank white kit with black trim)
const TEAM_COLORS = Object.fromEntries(NBA_TEAMS.map(t => [t.short, [t.color, t.color2]]))
function kitColor(chip, n) {
  if (!chip) return 'transparent'
  const own = n === 1 ? chip.teamColor : chip.teamColor2
  return own || TEAM_COLORS[chip.team]?.[n - 1] || 'transparent'
}
const DEFAULT_SKIN = '#c8956c'  // fallback if photo-extracted color missing

// The neck stripe's inner edge in bucket-body.svg (the V the neck shows through) and how wide the back collar drawn
// along it is: the head art behind the figure wears its own dark jersey, whose collar showed there as a black band
const NECK_V_INNER = '438.5 25 439 34.5 441 40 444 46.5 446.5 51.5 451.5 57 456.5 62.5 462 66.5 468.5 71.5 473 75 477 72.5 486 65 492.5 59 498 52.5 502.5 45.5 506 40 507 35.5 507 25'
const BACK_COLLAR_W = 16
// The art's shorts are split up the middle to the crotch, which showed as a dark line down the front: closed to a
// short notch at the hem, the way a pair of game shorts hangs, in the shorts' white a shade into the fold
const SHORTS_SLIT = 'M472.5 409L471.5 410V417L470.5 424.5L469.5 434L468.5 441.5L467 453L465 466L464.5 480L464 483L473 476L483 481L482 478L481 469L479 457L477 445L476.5 437V424.5L476 420L475 414L474 410Z'
const SHORTS_FOLD = '#e4e4e4'
// the jersey and shorts are drawn with a hairline of their own white over the seams, where the black figure art
// underneath showed through the screen blend as thin dark lines (jersey hem, waistband, the shorts' inside edges)
const SEAM_W = '1.4'
function addStroke(html, id, color) {
  const eid = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.replace(new RegExp(`(id="${eid}")`, 'g'), `$1 stroke="${color}" stroke-width="${SEAM_W}" stroke-linejoin="round"`)
}

// a hex colour moved toward black (amt < 0) or white
function shade(hex, amt) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) return hex
  const c = i => Math.min(255, Math.max(0, parseInt(hex.slice(i, i + 2), 16) + amt))
  return `rgb(${c(1)},${c(3)},${c(5)})`
}

function lighten(hex, amt = 20) {
  if (!hex || hex === 'transparent') return 'transparent'
  const r = Math.min(255, Math.max(0, parseInt(hex.slice(1, 3), 16) + amt))
  const g = Math.min(255, Math.max(0, parseInt(hex.slice(3, 5), 16) + amt))
  const b = Math.min(255, Math.max(0, parseInt(hex.slice(5, 7), 16) + amt))
  return `rgb(${r},${g},${b})`
}

function warmSkin(hex, amt = 0) {
  if (!hex || hex === 'transparent') return 'transparent'
  const r = Math.min(255, Math.max(0, parseInt(hex.slice(1, 3), 16) + amt + 12))
  const g = Math.min(255, Math.max(0, parseInt(hex.slice(3, 5), 16) + amt))
  const b = Math.min(255, Math.max(0, parseInt(hex.slice(5, 7), 16) + amt - 6))
  return `rgb(${r},${g},${b})`
}

function setFill(html, id, fill, opacity = '') {
  const eid = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.replace(
    new RegExp(`(id="${eid}")([^>]*?)(/>|>)`, 'g'),
    (_, idPart, rest, closing) => {
      const noFill = rest.replace(/\s+fill="[^"]*"/, '').replace(/\s+style="[^"]*"/, '')
      const style  = opacity ? ` style="opacity:${opacity}"` : ''
      return `${idPart}${noFill} fill="${fill}"${style}${closing}`
    }
  )
}

// Exported for share card canvas rendering
export function getBucketSVGMarkup(build, nickOf = null) {
  const tc  = (s) => kitColor(build?.[s], 1)
  const tc2 = (s) => kitColor(build?.[s], 2)
  const sk  = (s) => build?.[s]?.skinColor  || DEFAULT_SKIN
  const has = (s) => !!build?.[s]
  // the shorts' trim and side panels match the jersey (the clutch chip's team), as a real uniform does; the speed
  // chip's team still has the belt logo
  const sc  = (s) => (has('clutch') && tc('clutch') !== 'transparent' ? tc('clutch') : tc(s))

  let svg = PROCESSED_SVG

  if (has('clutch')) svg = setFill(svg, 'jersey', 'rgba(255,255,255,0.95)', '0.95')
  svg = setFill(svg, 'left stripe',  tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')
  svg = setFill(svg, 'right stripe', tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')
  svg = setFill(svg, 'neck stripe',  tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')

  if (has('speed')) {
    const legSkin  = warmSkin(sk('speed'), -40)
    const sockDefs = `<defs>
      <linearGradient id="bk-sock-stripe" x1="0" y1="0" x2="6" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ebebeb" stop-opacity="0.95"/>
        <stop offset="50%" stop-color="#d8d8d8" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#ebebeb" stop-opacity="0.95"/>
      </linearGradient>
      <pattern id="bk-sock-tex" x="0" y="0" width="6" height="60" patternUnits="userSpaceOnUse">
        <rect width="6" height="60" fill="url(#bk-sock-stripe)"/>
      </pattern></defs>`
    svg = svg.replace('<g id="body">', `${sockDefs}<g id="body">`)
    svg = setFill(svg, 'left leg',            legSkin,                  '0.82')
    svg = setFill(svg, 'rigth leg',           legSkin,                  '0.82')
    svg = setFill(svg, 'left compression',    '#ffffff',                '0.90')
    svg = setFill(svg, 'right compression',   '#ffffff',                '0.90')
    svg = setFill(svg, 'left sock',           'url(#bk-sock-tex)',      '0.97')
    svg = setFill(svg, 'right sock',          'url(#bk-sock-tex)',      '0.97')
    svg = setFill(svg, 'shorts',              'rgba(255,255,255,0.95)', '0.95')
    svg = setFill(svg, 'left leg design',     sc('speed'),              '0.90')
    svg = setFill(svg, 'rigth leg design',    sc('speed'),              '0.90')
    svg = setFill(svg, 'left shorts stripe',  sc('speed'),              '0.90')
    svg = setFill(svg, 'rigth shorts stripe', sc('speed'),              '0.90')
  }

  if (has('bounce')) {
    svg = setFill(svg, 'left shoe',    tc('bounce'),  '0.68')
    svg = setFill(svg, 'right shoe',   tc('bounce'),  '0.68')
    svg = setFill(svg, 'left shoe 2',  tc2('bounce'), '0.68')
    svg = setFill(svg, 'right shoe 2', tc2('bounce'), '0.68')
  }

  if (has('size')) {
    const leftArmSkin  = warmSkin(sk(has('jumpShot')  ? 'jumpShot'  : 'size'), -40)
    const rightArmSkin = warmSkin(sk(has('finishing') ? 'finishing' : 'size'), -40)
    svg = setFill(svg, 'left arm',  leftArmSkin,  '0.82')
    svg = setFill(svg, 'right arm', rightArmSkin, '0.82')
  }

  if (has('jumpShot')) {
    const dMatch = svg.match(/id="left arm"([^/]*)\/?>/)?.at(0)?.match(/\bd="([^"]*)"/)
    if (dMatch) {
      const col = tc('jumpShot') !== 'transparent' ? tc('jumpShot') : 'white'
      svg = svg.replace('<g id="body">', `<defs><clipPath id="bk-sleeve-clip"><path d="${dMatch[1]}"/></clipPath></defs><g id="body">`)
      svg = svg.replace('</svg>', `<rect x="115" y="0" width="199" height="200" fill="${col}" opacity="0.97" clip-path="url(#bk-sleeve-clip)"/></svg>`)
    }
  }

  if (has('finishing')) {
    const dMatch = svg.match(/id="right arm"([^/]*)\/?>/)?.at(0)?.match(/\bd="([^"]*)"/)
    if (dMatch) {
      const col = tc('finishing') !== 'transparent' ? tc('finishing') : 'white'
      svg = svg.replace('<g id="body">', `<defs><clipPath id="bk-wristband-clip"><path d="${dMatch[1]}"/></clipPath></defs><g id="body">`)
      svg = svg.replace('</svg>', `<rect x="795" y="0.5" width="30" height="150" fill="${col}" opacity="0.97" clip-path="url(#bk-wristband-clip)"/></svg>`)
    }
  }

  // Jersey number + team name (embedded directly — no blend mode needed on dark canvas bg)
  const hlChip   = build?.['clutch']
  const teamNick = hlChip ? (nickOf?.(hlChip) ?? TEAM_NICKNAME[hlChip.team] ?? hlChip.jerseyWord ?? hlChip.team) : null
  const jerseyNum = hlChip?.number ?? null
  if (hlChip && (teamNick || jerseyNum != null)) {
    const fs  = teamNick ? Math.round(Math.min(44, Math.max(15, 220 / Math.max(teamNick.length, 1)))) : 27
    const ls  = Math.max(1, Math.round(fs * 0.12))
    const col = tc('clutch'); const col2 = tc2('clutch')
    let extra = ''
    if (teamNick) extra += `<text x="476" y="148" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="${fs}" letter-spacing="${ls}" fill="${col}" stroke="${col2}" stroke-width="2" paint-order="stroke" opacity="0.90">${teamNick}</text>`
    if (jerseyNum != null) extra += `<g transform="translate(474,235) scale(0.78,1)"><text x="0" y="0" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-size="99" fill="${col}" stroke="${col2}" stroke-width="4" paint-order="stroke" opacity="0.92">${jerseyNum}</text></g>`
    svg = svg.replace('</svg>', `${extra}</svg>`)
  }

  return svg
}

// backCollar: false where the head art's neck fills the V by itself (the clean build's filler head, lib/fillerHead.jsx)
export default function BucketFigureOverlay({ build, logoDir = null, nickOf = null, kitStyle: kitStyleProp, backCollar = true }) {
  const tc  = (s) => kitColor(build?.[s], 1)
  const tc2 = (s) => kitColor(build?.[s], 2)
  const sk  = (s) => build?.[s]?.skinColor  || DEFAULT_SKIN
  const has = (s) => !!build?.[s]
  // the shorts' trim and side panels match the jersey (the clutch chip's team), as a real uniform does; the speed
  // chip's team still has the belt logo
  const sc  = (s) => (has('clutch') && tc('clutch') !== 'transparent' ? tc('clutch') : tc(s))

  let svg = PROCESSED_SVG

  // ── CLUTCH: jersey white, stripes team color
  if (has('clutch')) {
    svg = setFill(svg, 'jersey', 'rgba(255,255,255,0.95)', '0.95')
  }
  svg = setFill(svg, 'left stripe',  tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')
  svg = setFill(svg, 'right stripe', tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')
  svg = setFill(svg, 'neck stripe',  tc('clutch') !== 'transparent' ? tc('clutch') : '#111111', '0.90')

  // ── SPEED: legs skin, compressions black, socks textured, shorts + leg designs team colors, leg stripes black
  if (has('speed')) {
    const legSkin  = warmSkin(sk('speed'), -40)
    const sockDefs = `<defs>
      <linearGradient id="bk-sock-stripe" x1="0" y1="0" x2="6" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%"   stop-color="#ebebeb" stop-opacity="0.95"/>
        <stop offset="35%"  stop-color="#ebebeb" stop-opacity="0.95"/>
        <stop offset="50%"  stop-color="#d8d8d8" stop-opacity="0.95"/>
        <stop offset="65%"  stop-color="#ebebeb" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#ebebeb" stop-opacity="0.95"/>
      </linearGradient>
      <pattern id="bk-sock-tex" x="0" y="0" width="6" height="60" patternUnits="userSpaceOnUse">
        <rect width="6" height="60" fill="url(#bk-sock-stripe)"/>
      </pattern>
    </defs>`
    svg = svg.replace('<g id="body">', `${sockDefs}<g id="body">`)
    svg = setFill(svg, 'left leg',           legSkin,               '0.82')
    svg = setFill(svg, 'rigth leg',          legSkin,               '0.82')
    svg = setFill(svg, 'left compression',   '#ffffff',             '0.90')
    svg = setFill(svg, 'right compression',  '#ffffff',             '0.90')
    svg = setFill(svg, 'left sock',          'url(#bk-sock-tex)',   '0.97')
    svg = setFill(svg, 'right sock',         'url(#bk-sock-tex)',   '0.97')
    svg = setFill(svg, 'shorts',             'rgba(255,255,255,0.95)', '0.95')
    svg = setFill(svg, 'left leg design',    sc('speed'),             '0.90')
    svg = setFill(svg, 'rigth leg design',   sc('speed'),             '0.90')
    svg = setFill(svg, 'left shorts stripe', sc('speed'),             '0.90')
    svg = setFill(svg, 'rigth shorts stripe',sc('speed'),             '0.90')
  }

  // ── BOUNCE: shoes solid team color / secondary color
  if (has('bounce')) {
    svg = setFill(svg, 'left shoe',    tc('bounce'),  '0.68')
    svg = setFill(svg, 'right shoe',   tc('bounce'),  '0.68')
    svg = setFill(svg, 'left shoe 2',  tc2('bounce'), '0.68')
    svg = setFill(svg, 'right shoe 2', tc2('bounce'), '0.68')
  }

  // ── SIZE: arms skin color + shine highlight
  if (has('size')) {
    const leftArmSkin  = warmSkin(sk(has('jumpShot')  ? 'jumpShot'  : 'size'), -40)
    const rightArmSkin = warmSkin(sk(has('finishing') ? 'finishing' : 'size'), -40)
    svg = setFill(svg, 'left arm',  leftArmSkin,  '0.82')
    svg = setFill(svg, 'right arm', rightArmSkin, '0.82')

    const leftArmM  = svg.match(/id="left arm"([^/]*)\/?>/)
    const rightArmM = svg.match(/id="right arm"([^/]*)\/?>/)
    const leftD  = leftArmM  ? leftArmM[0].match(/\bd="([^"]*)"/)  : null
    const rightD = rightArmM ? rightArmM[0].match(/\bd="([^"]*)"/) : null

    if (leftD || rightD) {
      const shineDefs = `<defs>
        <linearGradient id="bk-shine-l" x1="0" y1="0" x2="0" y2="821" gradientUnits="userSpaceOnUse">
          <stop offset="0%"    stop-color="white" stop-opacity="0.50"/>
          <stop offset="5.5%"  stop-color="white" stop-opacity="0.10"/>
          <stop offset="11%"   stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="bk-shine-r" x1="0" y1="0" x2="0" y2="821" gradientUnits="userSpaceOnUse">
          <stop offset="0%"    stop-color="white" stop-opacity="0.50"/>
          <stop offset="5.5%"  stop-color="white" stop-opacity="0.10"/>
          <stop offset="11%"   stop-color="white" stop-opacity="0"/>
        </linearGradient>
        ${leftD  ? `<clipPath id="bk-shine-clip-l"><path d="${leftD[1]}"/></clipPath>`  : ''}
        ${rightD ? `<clipPath id="bk-shine-clip-r"><path d="${rightD[1]}"/></clipPath>` : ''}
      </defs>`
      svg = svg.replace('<g id="body">', `${shineDefs}<g id="body">`)
      if (leftD)  svg = svg.replace('</svg>', `<rect x="0" y="0" width="936" height="821" fill="url(#bk-shine-l)" clip-path="url(#bk-shine-clip-l)"/></svg>`)
      if (rightD) svg = svg.replace('</svg>', `<rect x="0" y="0" width="936" height="821" fill="url(#bk-shine-r)" clip-path="url(#bk-shine-clip-r)"/></svg>`)
    }
  }

  // ── JUMP SHOT: white shooter sleeve — middle ~30% of left arm, clipped to arm shape
  if (has('jumpShot')) {
    const armMatch = svg.match(/id="left arm"([^/]*)\/?>/)
    const dMatch   = armMatch ? armMatch[0].match(/\bd="([^"]*)"/) : null
    if (dMatch) {
      const sleeveColor = tc('jumpShot') !== 'transparent' ? tc('jumpShot') : 'white'
      const sleeveDefs = `<defs><clipPath id="bk-sleeve-clip"><path d="${dMatch[1]}"/></clipPath></defs>`
      svg = svg.replace('<g id="body">', `${sleeveDefs}<g id="body">`)
      svg = svg.replace('</svg>', `<rect x="115" y="0" width="199" height="200" fill="${sleeveColor}" opacity="0.97" clip-path="url(#bk-sleeve-clip)"/></svg>`)
    }
  }

  // ── FINISHING: team-color wristband on right arm, clipped to arm shape
  if (has('finishing')) {
    const armMatch = svg.match(/id="right arm"([^/]*)\/?>/)
    const dMatch   = armMatch ? armMatch[0].match(/\bd="([^"]*)"/) : null
    if (dMatch) {
      const wristColor = tc('finishing') !== 'transparent' ? tc('finishing') : 'white'
      const wristDefs = `<defs><clipPath id="bk-wristband-clip"><path d="${dMatch[1]}"/></clipPath></defs>`
      svg = svg.replace('<g id="body">', `${wristDefs}<g id="body">`)
      svg = svg.replace('</svg>', `<rect x="795" y="0.5" width="30" height="150" fill="${wristColor}" opacity="0.97" clip-path="url(#bk-wristband-clip)"/></svg>`)
    }
  }

  // ── KIT STYLE TRIAL: the figure's own trim goes white; BucketKitLayer draws the trial trim + lettering
  const kit = kitStyleProp !== undefined ? kitStyleProp : kitStyleFromUrl()
  if (kit) svg = clearBaseTrim(svg, has('clutch'), has('speed'))
  else if (has('speed')) svg = addStroke(svg, 'shorts', '#f2f2f2')

  const hlChip   = build?.['clutch']
  const teamNick = hlChip ? (nickOf?.(hlChip) ?? TEAM_NICKNAME[hlChip.team] ?? hlChip.jerseyWord ?? hlChip.team) : null
  const jerseyNum = hlChip?.number ?? null

  // Scale font size so short names are large and long names still fit
  const teamNameFontSize = teamNick
    ? Math.round(Math.min(44, Math.max(15, 220 / Math.max(teamNick.length, 1))))
    : 27
  const teamNameLetterSpacing = Math.max(1, Math.round(teamNameFontSize * 0.12))

  // Extract jersey path for secondary-color border overlay (rendered outside screen-blend)
  let jerseyPathD = null
  if (has('clutch')) {
    const jerseyMatch = svg.match(/id="jersey"([^/]*)\/?>/)
    const dMatch = jerseyMatch ? jerseyMatch[0].match(/\bd="([^"]*)"/) : null
    if (dMatch) jerseyPathD = dMatch[1]
  }

  // Extract stripe paths for black outline overlays
  const stripeIds = ['left stripe', 'right stripe', 'neck stripe', ...(has('speed') ? ['left shorts stripe', 'rigth shorts stripe', 'left leg design', 'rigth leg design'] : [])]
  const stripePathDs = stripeIds.map(id => {
    const m = svg.match(new RegExp(`id="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"([^/]*)\/?>"`))
    // fallback: try without closing quote
    const m2 = svg.match(new RegExp(`id="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"([^>]*)(/>|>)`))
    const src = m2 ? m2[0] : null
    if (!src) return null
    const dm = src.match(/\bd="([^"]*)"/)
    return dm ? dm[1] : null
  })

  // Extract belt path — rendered outside screen-blend so detail bleeds through
  let beltPathD = null
  if (has('speed')) {
    const beltMatch = svg.match(/id="belt"([^/]*)\/?>/)
    const dMatch = beltMatch ? beltMatch[0].match(/\bd="([^"]*)"/) : null
    if (dMatch) beltPathD = dMatch[1]
  }

  const overlayViewBox = "42.5 -35.2 850.9 815.5"
  const overlayStyle = { ...SVG_STYLE, overflow: 'visible' }

  return (
    <>
      <div style={{ ...SVG_STYLE, mixBlendMode: 'screen', zIndex: 5 }}>
        <div style={SVG_STYLE} dangerouslySetInnerHTML={{ __html: svg }} />
      </div>

      {/* Belt — outside screen-blend so detail from underlying image bleeds through */}
      {beltPathD && (
        <svg
          viewBox={overlayViewBox}
          preserveAspectRatio="xMidYMid meet"
          style={{ ...overlayStyle, zIndex: 6 }}
          aria-hidden="true"
        >
          <defs>
            <clipPath id="bk-belt-logo-clip">
              <path d={beltPathD} />
            </clipPath>
          </defs>
          <path d={beltPathD} fill="rgba(0,0,0,0.03)" />
          {has('speed') && (
            <image
              href={beltLogo(`${logoDir ?? '/logos/nba/'}${build['speed'].team}.png`)}
              x="455.6" y="262.6"
              width="28.8" height="28.8"
              preserveAspectRatio="xMidYMid meet"
              clipPath="url(#bk-belt-logo-clip)"
              style={{ opacity: 0.88 }}
            />
          )}
        </svg>
      )}



      {/* Neck and armhole trim: the team-colour band edged in the second colour, the way a real NBA jersey's
          binding is piped (the piping is a stroke clipped to the band, so only its inner edge shows). Inside the V,
          the back of the collar in the band's colour, a shade darker, over the head art's own dark collar */}
      {has('clutch') && tc('clutch') !== 'transparent' && (
        <svg
          viewBox={overlayViewBox}
          preserveAspectRatio="xMidYMid meet"
          style={{ ...overlayStyle, zIndex: 6 }}
          aria-hidden="true"
        >
          <defs>
            <clipPath id="bk-backcollar-clip"><path d={`M${NECK_V_INNER}Z`} /></clipPath>
            {stripePathDs.map((d, i) => d && <clipPath key={i} id={`bk-trim-clip-${i}`}><path d={d} /></clipPath>)}
          </defs>
          {backCollar && <path d={`M${NECK_V_INNER}`} fill="none" stroke={shade(tc('clutch'), -30)} strokeWidth={BACK_COLLAR_W}
            strokeLinejoin="round" clipPath="url(#bk-backcollar-clip)" />}
          {has('speed') && <path d={SHORTS_SLIT} fill={SHORTS_FOLD} stroke={SHORTS_FOLD} strokeWidth="1.6" strokeLinejoin="round" />}
          {!kit && tc2('clutch') !== 'transparent' && stripePathDs.map((d, i) => d && (
            <path key={i} d={d} fill="none" stroke={tc2('clutch')} strokeWidth="3" strokeLinejoin="round"
              clipPath={`url(#bk-trim-clip-${i})`} style={{ opacity: 0.85 }} />
          ))}
        </svg>
      )}
      {/* KIT STYLE TRIAL */}
      {kit ? <BucketKitLayer style={kit} build={build} teamNick={teamNick} jerseyNum={jerseyNum} nameSize={teamNameFontSize} nameSpacing={teamNameLetterSpacing} viewBox={overlayViewBox} /> : null}

      {/* Team name — outside screen-blend so team color shows on white jersey; kept below jersey number in z */}
      {!kit && has('clutch') && teamNick && (
        <svg
          viewBox={overlayViewBox}
          preserveAspectRatio="xMidYMid meet"
          style={{ ...overlayStyle, zIndex: 7 }}
          aria-hidden="true"
        >
          <text
            x="476" y="148"
            textAnchor="middle"
            fontFamily="'Bebas Neue', Impact, Arial Black, sans-serif"
            fontSize={teamNameFontSize}
            letterSpacing={teamNameLetterSpacing}
            fill={tc('clutch')}
            stroke={tc2('clutch')}
            strokeWidth="2"
            paintOrder="stroke"
            style={{ opacity: 0.90, userSelect: 'none', pointerEvents: 'none' }}
          >{teamNick}</text>
        </svg>
      )}

      {/* Jersey number — outside screen-blend so team color shows on white jersey */}
      {!kit && has('clutch') && jerseyNum != null && (
        <svg
          viewBox={overlayViewBox}
          preserveAspectRatio="xMidYMid meet"
          style={{ ...overlayStyle, zIndex: 9 }}
          aria-hidden="true"
        >
          <g transform="translate(474, 235) scale(0.78, 1)">
            <text
              x="0" y="0"
              textAnchor="middle"
              fontFamily="'Audiowide', 'Bebas Neue', Impact, Arial Black, sans-serif"
              fontSize="99"
              fill={tc('clutch')}
              stroke={tc2('clutch')}
              strokeWidth="4"
              paintOrder="stroke"
              style={{ opacity: 0.92, userSelect: 'none', pointerEvents: 'none' }}
            >{jerseyNum}</text>
          </g>
        </svg>
      )}
    </>
  )
}
