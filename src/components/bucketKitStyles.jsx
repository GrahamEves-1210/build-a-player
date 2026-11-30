// The two trial trim styles for the basketball figure's home whites (lib/bucketKit.js has the team specs):
//   'a' faithful trim: each team's own band pattern on collar, armholes, shorts hem and waistband, plus its side
//       stripe or panel, flat and simplified
//   'b' bold simple: one thick team-colour collar/armhole band, a wide side panel down jersey and shorts, a solid
//       hem and waistband; fewer, chunkier shapes that hold up small
// All trim is flat SVG laid over the figure and clipped to its own jersey/shorts outlines (assets/bucket-body.svg);
// the figure art is never redrawn. Bands are offsets of the garment edge: ring i of a band list is the part of the
// garment between distance a and b from the edge (a stroke of width 2b minus a stroke of width 2a).
import { useId } from 'react'
import svgRaw from '../assets/bucket-body.svg?raw'
import { bucketKit } from '../lib/bucketKit'

const pathD = id => svgRaw.match(new RegExp(`id="${id}"[^>]*?\\sd="([^"]*)"`))?.[1] ?? ''
// the jersey as it shows: its body plus the figure's own neck/armhole stripes, which sit on its edge
const JERSEY = ['jersey', 'left stripe', 'right stripe', 'neck stripe'].map(pathD)
const SHORTS = ['shorts', 'left shorts stripe', 'rigth shorts stripe', 'left leg design', 'rigth leg design'].map(pathD)
const BELT = pathD('belt')

// Garment edges, traced from the figure's own paths (getPointAtLength), each run a little past the garment so the
// clip, not a line cap, ends the band. Figure units (viewBox 0 0 936 821).
const E = {
  armL: 'M384,150 L386.5,140 L391.8,134.7 L395.3,129.9 L398.4,124.8 L401.1,119.4 L403.7,114 L406.2,108.6 L407.9,102.9 L409.6,97.1 L411.4,91.4 L412.6,85.5 L413.7,79.6 L414.4,73.7 L414.9,67.7 L415.4,61.8 L415.2,55.8 L414.8,49.8 L414.3,43.9 L413.3,38 L412.5,20',
  armR: 'M531.5,20 L530.9,32 L530.4,36.1 L530,42 L530,48 L530.5,53.9 L531.1,59.9 L531.9,65.8 L532.4,71.8 L533.8,77.6 L535.1,83.5 L536.2,89.3 L537.9,95 L539.7,100.7 L541.2,106.5 L542.7,112.3 L545.3,117.7 L548.3,122.8 L553,129 L558.5,134 L561.5,140.2 L563,150',
  neckV: 'M433,14 L435.9,26.5 L439,29.4 L439.3,35.3 L441.2,41 L443.1,46.7 L446.5,51.5 L450.5,56 L454.6,60.4 L458.9,64.5 L463.7,68.1 L468.6,71.6 L472.8,75.2 L477.6,71.6 L482.3,67.9 L486.7,63.8 L491.1,59.8 L495.4,55.6 L499,50.8 L502.2,45.8 L505.3,40.6 L507,35 L506.7,29.1 L508.4,25.2 L510,14',
  // a crew collar drawn over the V: a shallow scoop between the straps
  neckCrew: 'M433,14 L436,26 C441,44 456,51 472,51 C488,51 502,43 507.5,26 L510,14',
  crewFill: 'M436,26 C441,44 456,51 472,51 C488,51 502,43 507.5,26 L508.4,25.2 L506.7,29.1 L507,35 L505.3,40.6 L502.2,45.8 L499,50.8 L495.4,55.6 L491.1,59.8 L486.7,63.8 L482.3,67.9 L477.6,71.6 L472.8,75.2 L468.6,71.6 L463.7,68.1 L458.9,64.5 L454.6,60.4 L450.5,56 L446.5,51.5 L443.1,46.7 L441.2,41 L439.3,35.3 L439,29.4 L435.9,26.5 Z',
  sideL: 'M386,136 L387.3,142.7 L389,148.4 L390,154.3 L391.7,160 L393.2,165.8 L393.5,171.8 L393.5,183.8 L393.5,195.7 L394,201.7 L394,213.7 L393.6,219.6 L393.1,225.6 L391.9,231.4 L390.9,237.2 L391.2,243.2 L393.2,248.7 L395,272',
  sideR: 'M562,134 L561.5,140.2 L559.6,145.8 L557.2,151.2 L555.7,157 L554.4,162.8 L552.1,168.4 L551,174.2 L551,180.2 L551.3,186.2 L551.8,192.1 L552.4,198.1 L552.9,204 L553,210 L553,216 L554,221.9 L554.5,227.9 L554.5,239.8 L554.1,245.8 L551,250.7 L549,272',
  shortsL: 'M400,262 L398,267 L394,278 L391,290 L389,301 L388,313 L387,325 L386,337 L386,361 L385,373 L385,397 L384,409 L384,421 L383,433 L383,469 L382.5,486 L382,500',
  shortsR: 'M543,262 L546,275 L551,286 L552,298 L554,309 L555,321 L555,333 L556,345 L557,357 L557,369 L558,381 L558,393 L559,405 L560,417 L561,429 L561,441 L562,453 L563,465 L564,477 L565,486 L566,500',
  hemL: 'M372,486 L382,488 L384,494 L390,495 L396,497 L401,498 L405,500 L409,501 L414,501 L420,502 L425,502 L431,503 L440,503 L447,503 L451,502 L455,501 L460,499.5 L472,498.5',
  hemR: 'M474,499 L487,498 L489,498.5 L494,500 L500,502 L506,503 L513,504 L520,504 L527,504 L533,503 L540,502 L546,500 L550,498 L555,494.5 L560,494 L562,494 L564,490 L565,486 L576,484',
  // the waistband's centre line
  waistMid: 'M396,269 Q472,286 548,269',
}

// the home white as the figure renders it (the overlay's 95% white over the dark figure art): the trial trim lays
// this flat white over the whole garment first, so nothing of the old trim shows through and a crew collar's fill
// matches the shirt
const GARMENT = '#E8E8E8'
// style A draws the spec widths 1.4x: a 2-unit pipe is then ~1.7% of the chest, a main band ~4%
const A_SCALE = 1.4
// shorts with no hem trim still need their edge against the white compression tights: a light seam shadow, not a line
const HEM_EDGE = [['#C4C4C4', 1.1]]

// Region masks (rects in figure units) so an edge's band only shows where that trim belongs
const R = {
  top: [300, -60, 340, 198],          // collar + armholes: down to the armpits (y 138)
  side: [300, 134, 340, 140],         // jersey sides: armpit down past the tuck
  shortsSide: [300, 268, 340, 276],   // shorts sides: from under the waistband down
  hem: [300, 440, 340, 120],
}

function Rings({ uid, name, edge, rings, clip, region, cap = 'butt', scale = 1 }) {
  if (!rings?.length) return null
  let at = 0
  const out = []
  rings.forEach(([c, w0], i) => {
    const w = w0 * scale
    const a = at, b = at + w
    at = b
    if (c === 'gap' || !c) return
    const mid = `${uid}-${name}-${i}`
    out.push(
      <g key={mid}>
        <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="-80" width="936" height="900">
          <rect x={region[0]} y={region[1]} width={region[2]} height={region[3]} fill="#fff" />
          <path d={edge} fill="none" stroke="#000" strokeWidth={2 * a ? 2 * a : 0.001} strokeLinejoin="round" strokeLinecap={cap} style={{ display: a ? undefined : 'none' }} />
        </mask>
        <g clipPath={`url(#${clip})`} mask={`url(#${mid})`}>
          <path d={edge} fill="none" stroke={c} strokeWidth={2 * b} strokeLinejoin="round" strokeLinecap={cap} />
        </g>
      </g>
    )
  })
  return out
}

// Style B from the spec: one thick band of the team's main colour, a wide main-colour panel, a solid hem
function boldOf(k) {
  const m = k.main, acc = k.accent
  return {
    neck: k.neck,
    collar: [[m, 8]], arm: [[m, 8]],
    side: [[m, 14]], sideS: [[m, 16]],
    hem: [[m, 8]],
    waist: { fill: m },
    word: [k.word[0], k.word[1] ?? null], num: [k.num[0], k.num[1] ?? null],
    accent: acc, pin: null,
  }
}

function Lettering({ text, x, y, size, spacing, cols, font, transform, strokeBase }) {
  const [fill, l1, l2] = cols
  const s1 = l1 ? strokeBase : 0, s2 = l2 ? strokeBase * 0.9 : 0
  const common = { x, y, textAnchor: 'middle', fontFamily: font, fontSize: size, letterSpacing: spacing, style: { userSelect: 'none', pointerEvents: 'none' } }
  return (
    <g transform={transform}>
      {l2 && <text {...common} fill={l2} stroke={l2} strokeWidth={2 * (s1 + s2)} strokeLinejoin="round">{text}</text>}
      {l1 && <text {...common} fill={l1} stroke={l1} strokeWidth={2 * s1} strokeLinejoin="round">{text}</text>}
      <text {...common} fill={fill}>{text}</text>
    </g>
  )
}

export function BucketKitLayer({ style, build, teamNick, jerseyNum, nameSize, nameSpacing, viewBox }) {
  const uid = 'bk' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const jc = build?.clutch, sc = build?.speed
  if (!jc && !sc) return null
  const jk0 = jc ? bucketKit(jc.team, jc.teamColor, jc.teamColor2) : null
  // (the shorts match the jersey, as a real uniform does: the clutch chip's team; the speed chip's team only until
  // the jersey is filled)
  const sk0 = jk0 ?? (sc ? bucketKit(sc.team, sc.teamColor, sc.teamColor2) : null)
  const jk = jk0 && (style === 'b' ? boldOf(jk0) : jk0)
  const sk = sk0 && (style === 'b' ? boldOf(sk0) : sk0)
  const crew = jk?.neck === 'crew'
  const k = style === 'a' ? A_SCALE : 1
  const jClip = `${uid}-jc`, sClip = `${uid}-sc`, bClip = `${uid}-bc`
  const PIN_STEP = 9
  return (
    <>
      <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: 5, pointerEvents: 'none' }} aria-hidden="true">
        <defs>
          <clipPath id={jClip}>{JERSEY.map((d, i) => <path key={i} d={d} />)}{crew && <path d={E.crewFill} />}</clipPath>
          <clipPath id={sClip}>{SHORTS.map((d, i) => <path key={i} d={d} />)}</clipPath>
          <clipPath id={bClip}><path d={BELT} /></clipPath>
        </defs>

        {jk && <>
          <g fill={GARMENT}>{JERSEY.map((d, i) => <path key={i} d={d} />)}</g>
          {/* (its seam stroke kept to the shirt: past the scoop it showed as a white line between the collar and the neck) */}
          {crew && <path d={E.crewFill} fill={GARMENT} stroke={GARMENT} strokeWidth="1.5" strokeLinejoin="round" clipPath={`url(#${jClip})`} />}
          {jk.pin && <g clipPath={`url(#${jClip})`} opacity="0.85">
            {Array.from({ length: 22 }, (_, i) => <rect key={i} x={378 + i * PIN_STEP} y={20} width={0.9} height={250} fill={jk.pin} />)}
          </g>}
          <Rings scale={k} uid={uid} name="al" edge={E.armL} rings={jk.arm ?? jk.collar} clip={jClip} region={R.top} />
          <Rings scale={k} uid={uid} name="ar" edge={E.armR} rings={jk.arm ?? jk.collar} clip={jClip} region={R.top} />
          <Rings scale={k} uid={uid} name="sl" edge={E.sideL} rings={jk.side} clip={jClip} region={R.side} />
          <Rings scale={k} uid={uid} name="sr" edge={E.sideR} rings={jk.side} clip={jClip} region={R.side} />
          <Rings scale={k} uid={uid} name="nk" edge={crew ? E.neckCrew : E.neckV} rings={jk.collar} clip={jClip} region={R.top} />
        </>}

        {sc && sk && <>
          <g fill={GARMENT}>{SHORTS.map((d, i) => <path key={i} d={d} />)}</g>
          {sk.pin && <g clipPath={`url(#${sClip})`} opacity="0.85">
            {Array.from({ length: 22 }, (_, i) => <rect key={i} x={378 + i * PIN_STEP} y={270} width={0.9} height={240} fill={sk.pin} />)}
          </g>}
          <Rings scale={k} uid={uid} name="ssl" edge={E.shortsL} rings={sk.sideS} clip={sClip} region={R.shortsSide} />
          <Rings scale={k} uid={uid} name="ssr" edge={E.shortsR} rings={sk.sideS} clip={sClip} region={R.shortsSide} />
          <Rings scale={k} uid={uid} name="hl" edge={E.hemL} rings={sk.hem ?? HEM_EDGE} clip={sClip} region={R.hem} />
          <Rings scale={k} uid={uid} name="hr" edge={E.hemR} rings={sk.hem ?? HEM_EDGE} clip={sClip} region={R.hem} />
          <path d={BELT} fill={sk.waist?.fill ?? GARMENT} />
          {sk.waist?.stripe && <path d={E.waistMid} fill="none" stroke={sk.waist.stripe} strokeWidth={style === 'b' ? 0 : 3} clipPath={`url(#${bClip})`} />}
        </>}
      </svg>

      {jk && (teamNick || jerseyNum != null) && (
        <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', zIndex: 9, pointerEvents: 'none' }} aria-hidden="true">
          {teamNick && <Lettering text={teamNick} x={476} y={148} size={nameSize} spacing={nameSpacing} cols={jk.word}
            font="'Bebas Neue', Impact, Arial Black, sans-serif" strokeBase={style === 'b' ? 1.6 : 1.2} />}
          {jerseyNum != null && <Lettering text={String(jerseyNum)} x={0} y={0} size={99} cols={jk.num} transform="translate(474, 235) scale(0.78, 1)"
            font="'Audiowide', 'Bebas Neue', Impact, Arial Black, sans-serif" strokeBase={style === 'b' ? 3.2 : 2.4} />}
        </svg>
      )}
    </>
  )
}

// The figure's own trim (neck/armhole stripes, hem stripes, side flares) turned to the garment white, so only the
// trial trim shows. Called on the overlay's screen-blend markup.
export function clearBaseTrim(svg, hasJersey, hasShorts) {
  const white = (html, id) => html.replace(new RegExp(`(id="${id}")([^>]*?)(/>|>)`, 'g'), (_, a, rest, close) =>
    `${a}${rest.replace(/\s+fill="[^"]*"/, '').replace(/\s+style="[^"]*"/, '')} fill="rgba(255,255,255,0.95)" style="opacity:0.95"${close}`)
  if (hasJersey) for (const id of ['left stripe', 'right stripe', 'neck stripe']) svg = white(svg, id)
  if (hasShorts) for (const id of ['left shorts stripe', 'rigth shorts stripe', 'left leg design', 'rigth leg design']) svg = white(svg, id)
  return svg
}
