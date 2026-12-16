import svgRaw from '../assets/wr-figure-color.svg?raw'
import Visor3d from './Visor3d'
import teSvgRaw from '../assets/te-figure-color.svg?raw'   // the same paint moved onto the tight end's thicker build (3D figure only)
import { warmSkin, warmSkinLight } from '../utils/footballSkin'
import CaptainPatch, { captainIn } from './CaptainPatch'
import { NFL_CHEST_PLACE } from '../lib/teamPlace'
import FigureChestMarks, { shapesOf } from './FigureChestMarks'
import { figureKit } from '../lib/jerseyArt'
import { paint3d, mask3d } from '../lib/fig3d'
import { kitOf, sleeveBands } from '../lib/kitStripes'
import { APP_ART } from '../lib/platform'

const processed = raw => raw.replace('<svg width="568" height="975"',
  '<svg id="wr-fg" width="568" height="975" style="width:100%;height:100%;display:block" preserveAspectRatio="xMidYMid meet"')
const WR_SVG = processed(svgRaw)
const TE_SVG = processed(teSvgRaw)

// the captain's patch (Career): upper right chest, the viewer's left; CaptainPatch's units, 24x32
const CAPTAIN_AT = 'translate(187 281) rotate(3) scale(0.9)'

// Helmets without a standalone logo mark (same list as the other figures; the app's art badges every helmet)
const NO_HELMET_LOGO = new Set(APP_ART ? [] : ['CLE', 'LAR', 'CIN', 'MIN', 'PHI'])

const SVG_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%' }

// (the app and the clean build: the team's place, lib/teamPlace.js)
const TEAM_NICKNAMES = APP_ART ? NFL_CHEST_PLACE : {
  ARI:'CARDINALS', ATL:'FALCONS',  BAL:'RAVENS',   BUF:'BILLS',
  CAR:'PANTHERS',  CHI:'BEARS',    CIN:'BENGALS',   CLE:'BROWNS',
  DAL:'COWBOYS',   DEN:'BRONCOS',  DET:'LIONS',     GB:'PACKERS',
  HOU:'TEXANS',    IND:'COLTS',    JAX:'JAGUARS',   KC:'CHIEFS',
  LAC:'CHARGERS',  LAR:'RAMS',     LV:'RAIDERS',    MIA:'DOLPHINS',
  MIN:'VIKINGS',   NE:'PATRIOTS',  NO:'SAINTS',     NYG:'GIANTS',
  NYJ:'JETS',      PHI:'EAGLES',   PIT:'STEELERS',  SEA:'SEAHAWKS',
  SF:'49ERS',      TB:'BUCCANEERS',TEN:'TITANS',    WAS:'COMMANDERS',
}

function setFill(html, id, fill, extra = '') {
  const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return html.replace(
    new RegExp(`(<path id="${escapedId}"[^>]*?)\\s*stroke="black"`),
    `$1 style="fill:${fill};stroke:none;${extra}"`
  )
}

function darkenColor(hex, factor = 0.6) {
  if (!hex || hex === 'transparent') return 'transparent'
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgb(${Math.round(r * factor)},${Math.round(g * factor)},${Math.round(b * factor)})`
}

export default function WRFigureOverlay({ build, fig3d = null, isTE = false }) {
  const tc  = (s) => build?.[s]?.teamColor  ?? 'transparent'
  // the jersey in its card kit's body colour (owner 12-01: "closer to the new jersey assets", lib/jerseyArt.js figureKit)
  const kb  = (s) => { const c = build?.[s]; if (!c) return 'transparent'; const col = String(c.team ?? '').startsWith('cfb/'); return figureKit(col ? 'cfb' : 'nfl', String(c.team ?? '').replace(/^cfb\//, ''), [c.teamColor, c.teamColor2]).body }
  // the collar in its card kit's collar colour (owner 12-01: "collars aren't matching jersey assets")
  const kc  = (s) => { const c = build?.[s]; if (!c) return 'transparent'; const col = String(c.team ?? '').startsWith('cfb/'); return figureKit(col ? 'cfb' : 'nfl', String(c.team ?? '').replace(/^cfb\//, ''), [c.teamColor, c.teamColor2]).collar }
  const sk  = (s) => build?.[s]?.skinColor  ?? 'transparent'
  const has = (s) => !!build?.[s]

  // the tight end's own, thicker figure exists only as a 3D model: everywhere else he is drawn on the receiver's
  const PROCESSED_SVG = isTE && fig3d ? TE_SVG : WR_SVG
  let svg = PROCESSED_SVG

  // ── BALL — remove stroke outline; keep d, strip stroke attrs
  svg = svg.replace(
    /(<path id="ball" d="[^"]*") stroke="black" stroke-width="[^"]*"/,
    '$1 style="fill:none;stroke:none;"'
  )

  // ── AWARENESS: helmet team color; face paths = dark skin shadow
  svg = setFill(svg, 'helmet', tc('awareness'), 'opacity:0.90;')
  if (has('awareness')) {
    const skinColor   = warmSkin(sk('awareness'))
    const skinLight   = warmSkinLight(sk('awareness'))
    const shadowColor = darkenColor(sk('awareness'), 0.08)
    svg = setFill(svg, 'face1',   skinColor,   'opacity:0.40;')
    svg = setFill(svg, 'face2',   skinColor,   'opacity:0.40;')
    svg = setFill(svg, 'face3',   skinColor,   'opacity:0.40;')
    svg = setFill(svg, 'face4',   shadowColor, 'opacity:0.38;')
    svg = setFill(svg, 'face4_2', skinColor,   'opacity:0.40;')
    svg = setFill(svg, 'face5',   skinLight,   'opacity:0.30;')
  } else {
    svg = setFill(svg, 'face1',   'transparent')
    svg = setFill(svg, 'face2',   'transparent')
    svg = setFill(svg, 'face3',   'transparent')
    svg = setFill(svg, 'face4',   'transparent')
    svg = setFill(svg, 'face4_2', 'transparent')
    svg = setFill(svg, 'face5',   'transparent')
  }

  // ── SIZE: jersey team color; stripes black
  svg = setFill(svg, 'jersey',        kb('size'),  'opacity:0.75;')
  svg = setFill(svg, 'jersey2',       kb('size'),  'opacity:0.75;')
  // (the lit figure: the sleeve trim in the card kit's own sleeve stripe, black where the kit has none)
  svg = setFill(svg, 'arm stripe',    has('size') ? ((fig3d && sleeveBands(kitOf(build?.['size']))[0]?.[2]) || '#111111') : 'transparent')
  svg = setFill(svg, 'neck stripe',   has('size') ? '#111111' : 'transparent')
  svg = setFill(svg, 'neck stripe 2', has('size') ? '#111111' : 'transparent')

  // ── AFTER CATCH / STRENGTH (TE): arms (skin color lightened for screen blend)
  const armKey  = isTE ? 'strength' : 'afterCatch'
  const armSkin = has(armKey) ? warmSkin(sk(armKey)) : 'transparent'
  svg = setFill(svg, 'left arm',  armSkin, 'opacity:0.72;')
  svg = setFill(svg, 'right arm', armSkin, 'opacity:0.72;')

  // ── HANDS: gloves
  svg = setFill(svg, 'left glove',  tc('hands'), 'opacity:0.70;')
  svg = setFill(svg, 'rigth glove', tc('hands'), 'opacity:0.70;')

  // ── SPEED: legs team color; shins + ankles white
  svg = setFill(svg, 'legs', tc('speed'), 'opacity:0.72;')
  const shinFill   = has('speed') ? 'rgba(255,255,255,0.80)' : 'transparent'
  const ankleFill  = has('speed') ? 'rgba(255,255,255,0.80)' : 'transparent'
  svg = setFill(svg, 'left shin',   shinFill)
  svg = setFill(svg, 'right shin',  shinFill)
  svg = setFill(svg, 'left ankle',  ankleFill)
  svg = setFill(svg, 'right ankle', ankleFill)

  // ── ROUTE RUNNING: shoes white→team color
  if (has('routeRunning')) {
    const bc = tc('routeRunning')
    const gradDef =
      `<defs>` +
      `<linearGradient id="wr-rr-left-grad" x1="126" y1="907" x2="166" y2="962" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="rgba(255,255,255,0.9)"/>` +
        `<stop offset="42%" stop-color="${bc}"/>` +
        `<stop offset="100%" stop-color="${bc}"/>` +
      `</linearGradient>` +
      `<linearGradient id="wr-rr-right-grad" x1="492" y1="746" x2="566" y2="670" gradientUnits="userSpaceOnUse">` +
        `<stop offset="0%" stop-color="rgba(255,255,255,0.9)"/>` +
        `<stop offset="42%" stop-color="${bc}"/>` +
        `<stop offset="100%" stop-color="${bc}"/>` +
      `</linearGradient>` +
      `</defs>`
    svg = svg.replace('<g id="Group 1">', `${gradDef}<g id="Group 1">`)
    svg = setFill(svg, 'left shoe',  fig3d ? bc : 'url(#wr-rr-left-grad)', 'opacity:0.72;')
    svg = setFill(svg, 'right shoe', fig3d ? bc : 'url(#wr-rr-right-grad)', 'opacity:0.72;')
  } else {
    svg = setFill(svg, 'left shoe',  'transparent')
    svg = setFill(svg, 'right shoe', 'transparent')
  }

  // (a college chip carries its own word, the school's name; one saved before that had only 'cfb/IND': the code alone)
  const teamNickname = TEAM_NICKNAMES[build?.['size']?.team] ?? build?.['size']?.jerseyWord ?? String(build?.['size']?.team ?? '').replace(/^cfb\//, '')

  return (
    <div className={`player-qbfig player-rbfig${fig3d ? ' player-fig3d' : ''}`} style={{ mixBlendMode: 'screen', ...mask3d(fig3d) }}>
      <div style={SVG_STYLE} dangerouslySetInnerHTML={{ __html: fig3d ? paint3d(svg) : svg }} />

      {/* The collar band (owner 12-01: "can you really not see the neck stripe"): the art has no band of its own, so one is
          drawn round the V, a thin strip in the card's collar colour on the jersey just outside the dark neck pieces,
          the arms kept in front of it */}
      {has('size') && (
        <svg viewBox="0 0 568 975" preserveAspectRatio="xMidYMid meet" style={SVG_STYLE} aria-hidden="true">
          <defs><mask id="wr-collar-m" maskUnits="userSpaceOnUse" x="0" y="0" width="568" height="975">
            <g fill="#fff" dangerouslySetInnerHTML={{ __html: shapesOf(PROCESSED_SVG, ['jersey', 'jersey2']) }} />
            <g fill="#000" dangerouslySetInnerHTML={{ __html: shapesOf(PROCESSED_SVG, ['neck stripe', 'neck stripe 2', 'right arm', 'left arm', 'rigth glove', 'left glove']) }} />
          </mask></defs>
          <g mask="url(#wr-collar-m)" fill="none" stroke={kc('size')} strokeWidth="9" strokeLinejoin="round"
             dangerouslySetInnerHTML={{ __html: shapesOf(PROCESSED_SVG, ['neck stripe', 'neck stripe 2']) }} />
        </svg>
      )}

      {/* Jersey number + team name + logos */}
      <svg viewBox="0 0 568 975" preserveAspectRatio="xMidYMid meet"
           style={{ ...SVG_STYLE, willChange: 'transform' }} aria-hidden="true">

        <g>
          {/* Team nickname above number */}
          {/* (the city: drawn with the number, FigureChestMarks) */}

          {/* Chest number (a size down, about the same centre: it ran past the chest's edges, owner 12-04) */}
          <FigureChestMarks bold={fig3d ? 2.2 : 0} chip={build?.['size']} place={teamNickname} x={224} y={411} size={96} transform="rotate(3, 224, 422)" id="wrf" cover={shapesOf(PROCESSED_SVG, ['right arm', 'left arm', 'rigth glove', 'left glove', 'ball'])} style={{ opacity: has('size') ? 0.9 : 0, transition: 'opacity 0.5s ease' }} />
        </g>

        {/* The lit figure: the team's logo on the side of the shell he shows, cut to the helmet, as on the quarterback */}
        {fig3d && has('awareness') && build.awareness.team && !String(build.awareness.team).startsWith('cfb/') && !NO_HELMET_LOGO.has(build.awareness.team) && (<>
          <defs><clipPath id="wr3d-helmet" dangerouslySetInnerHTML={{ __html: shapesOf(PROCESSED_SVG, ['helmet']) }} /></defs>
          <g clipPath="url(#wr3d-helmet)" style={{ pointerEvents: 'none' }}>
            <image href={`/logos/${build.awareness.team}.png`} x="-19" y="-19" width="38" height="38" transform="translate(295 171) rotate(20) scale(.86, 1)" />
          </g>
        </>)}

        {/* Captain's patch (Career): upper right chest, the viewer's left */}
        <CaptainPatch cap={captainIn(build)} color={tc('size')} color2={build?.['size']?.teamColor2} transform={CAPTAIN_AT} />

        {fig3d && has('awareness') && <Visor3d fig={isTE ? 'te' : 'wr'} skin={sk('awareness')} />}
      </svg>

    </div>
  )
}
