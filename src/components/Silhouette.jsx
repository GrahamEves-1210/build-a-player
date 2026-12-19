import { useState, useRef, useLayoutEffect, useEffect, useCallback, useMemo } from 'react'
import { lite } from '../lib/figRes'
import './app/stage-blueprint.css'
import { flyChipTo, impactTilt, LAND_MS } from '../lib/chipFly'
import { spectrumColor } from '../lib/gradeColors'
import { ATTR, TYPES, CATEGORIES, QB_PHYSICALS } from '../data/qbs'
import { RB_CATEGORIES, RB_PHYSICALS } from '../data/rbs'
import { WR_CATEGORIES, WR_PHYSICALS } from '../data/wrs'
import { TE_PHYSICALS } from '../data/tes'
import { TE_LEGENDS } from '../data/te-legends'
import { DBS } from '../data/dbs'
import { DLS } from '../data/dls'
import { DL_LEGENDS } from '../data/dl-legends'
import { LBS, LB_SILHOUETTE } from '../data/lbs'
import { OL_SILHOUETTE } from '../data/ols'
import { KS, K_SILHOUETTE } from '../data/ks'
import { K_LEGENDS } from '../data/k-legends'
import { LB_LEGENDS } from '../data/lb-legends'
import { DB_LEGENDS } from '../data/db-legends'
import { OL_PHYSICALS } from '../data/ols'
import { QB_LEGEND_PHYSICALS } from '../data/qb-legends'
import { RB_LEGEND_PHYSICALS } from '../data/rb-legends'
import { WR_LEGEND_PHYSICALS } from '../data/wr-legends'
import NBA_HEADSHOTS from '../data/nba-headshots.json'
const ALL_QB_PHYS = { ...QB_LEGEND_PHYSICALS, ...QB_PHYSICALS }
const ALL_RB_PHYS = { ...RB_LEGEND_PHYSICALS, ...RB_PHYSICALS }
const ALL_WR_PHYS = { ...WR_LEGEND_PHYSICALS, ...WR_PHYSICALS }
import SlotCard from './SlotCard'
import { IS_APP, APP_LOOK } from '../lib/platform'
import AppSandbox from './app/AppSandbox'
import StageBackdrop, { useStage, stageSectionStyle } from './app/StageBackdrop'

function fmtHeight(in_) { return `${Math.floor(in_ / 12)}'${in_ % 12}"` }
function lightenHex(hex, amt) {
  if (!hex || !hex.startsWith('#')) return hex
  const r = Math.min(255, parseInt(hex.slice(1,3),16) + amt)
  const g = Math.min(255, parseInt(hex.slice(3,5),16) + amt)
  const b = Math.min(255, parseInt(hex.slice(5,7),16) + amt)
  return `rgb(${r},${g},${b})`
}
import QBFigureOverlay from './QBFigureOverlay'
import { QB3D_LIVE, QB3D, QB3D_DIM } from '../lib/qb3d'
import { FIG3D_LIVE, FIG3D } from '../lib/fig3d'
import Fig3DLayers from './Fig3DLayers'
import RBFigureOverlay from './RBFigureOverlay'
import WRFigureOverlay from './WRFigureOverlay'
import DBFigureOverlay from './DBFigureOverlay'
import OLFigureOverlay from './OLFigureOverlay'
import DLFigureOverlay from './DLFigureOverlay'
import LBFigureOverlay from './LBFigureOverlay'
import KFigureOverlay from './KFigureOverlay'
import { useFigureFace, usesDrawnHead } from '../lib/useFigureFace'
import { FillerHead, fitsFiller, FIG_NECK } from '../lib/fillerHead'
import { PhotoHead, photoId, NECKFIT_DEV, FIG_NECK as NECK_FIT_PT } from '../lib/neckFit'
import BucketFigureOverlay, { warmSkin, DEFAULT_SKIN } from './BucketFigureOverlay'
import { SOCCER_SILHOUETTE, SOCCER_AS_BUCKET, soccerAsBucketBuild } from '../lib/soccerUi'
import PitcherFigureOverlay from './PitcherFigureOverlay'
import StrikerFigureOverlay, { ST_FIG_W, ST_FIG_H, strikerArtMask } from './StrikerFigureOverlay'
import { BASEBALL_SILHOUETTE, BASEBALL_AS_BUCKET } from '../lib/baseballUi'

const DB_PHYS = Object.fromEntries([...DBS, ...DB_LEGENDS].map(d => [d.name, { height: d.height, weight: d.weight }]))
const DL_PHYS = Object.fromEntries([...DLS, ...DL_LEGENDS].map(d => [d.name, { height: d.height, weight: d.weight }]))
const LB_PHYS = Object.fromEntries([...LBS, ...LB_LEGENDS].map(d => [d.name, { height: d.height, weight: d.weight }]))
const K_PHYS = Object.fromEntries([...KS, ...K_LEGENDS].map(d => [d.name, { height: d.height, weight: d.weight }]))
const ALL_TE_PHYS = { ...Object.fromEntries(TE_LEGENDS.map(t => [t.name, { height: t.height, weight: t.weight }])), ...TE_PHYSICALS }

// Figure coordinate space (matches QB silhouette dimensions)
const FIG_W = 622
const FIG_H = 844
const CARD_W = 211  // must match .cz-card width in CSS

// RB silhouette coordinate space
const RB_FIG_W = 574
const RB_FIG_H = 865

// CSS scale applied to the RB figure image + overlay
const RB_FIGURE_SCALE = 0.90
const WR_FIGURE_SCALE = 0.975
const WR_FIGURE_SCALE_MOBILE = 1.005
const BUCKET_FIGURE_SCALE = 1.10
// App, phone, basketball: the T-pose fills the width and the cards stack down
// both sides below the arms (index.css / app-game.css size the cards to match)
// (cardW 116, from 100: the surname's room on the one-row card went from 40px to 56, so "Richardson" and "Bogdanovic"
// are no longer cut to RICHAR… and BOGDAN…. cardH + gap: a card's box and the least room between two rows' middles:
// a side's rows keep to the field and, where the field is too short for the drawn spacing (a 667 phone), spread evenly
// over what there is (bottom 0.82, from 0.96, owner 12-16: four rows a side now, stacked as close as football's); they were laid over each other there and the bottom row ran under the footer on every phone)
// the build stage's backdrop: true = the faint blueprint grid (app/stage-blueprint.css) is the default. Since 12-17 the
// backdrop is a cosmetic (slot 'stage': Blueprint, Stadium (the sport's photo, owned by everyone), Chalkboard), drawn by
// app/StageBackdrop.jsx; false makes the Stadium the default instead
export const STAGE_BLUEPRINT = true
const APP_BKT = { scale: 0.86, cardIn: 4, cardW: 116, cardH: 49, gap: 3, top: 0.38, bottom: 0.82, stub: 8, noDotRow: 0.115 }   /* (up a hair from 0.13: owner 12-16) */   // sized like the football figure's; Size (no dot) sits top right, above the hand
const DB_FIGURE_SCALE = 0.86

// QB anchor positions
const ZONES = [
  { type: 'vision',          ax: 375, ay:  75, side: 'right', cy: 0.09  },
  { type: 'processing',      ax: 275, ay:  42, side: 'left',  cy: 0.14  },
  { type: 'leadership',      ax: 330, ay: 120, side: 'right', cy: 0.277 },
  { type: 'arm',             ax: 171, ay: 175, side: 'left',  cy: 0.504 },
  { type: 'playmaking',      ax: 350, ay: 240, side: 'right', cy: 0.464 },
  { type: 'accuracy',        ax: 110, ay: 216, side: 'left',  cy: 0.322 },
  { type: 'size',            ax: 380, ay: 293, side: 'right', cy: 0.651 },   // (30px lower on screen, owner 11-30)
  { type: 'legs',            ax: 207, ay: 525, side: 'left',  cy: 0.686 },
  { type: 'pocket-presence', ax: 465, ay: 520, side: 'right', cy: 0.838 },
]

// RB anchor positions — calibrated to the running pose (head upper-right,
// stiff arm / ball arm right, free arm left, lead leg lower-right)
// cy values evenly spaced (0.06→0.94, step 0.11) alternating sides
const RB_ZONES = [
  { type: 'vision',      ax: 273, ay: 100, side: 'right', cy: 0.06 },  // helmet
  { type: 'burst',       ax: 144, ay: 620, side: 'left',  cy: 0.83 },  // left foot
  { type: 'hands',       ax: 175, ay: 473, side: 'left',  cy: 0.61 },  // right foot
  { type: 'strength',    ax:  84, ay: 286, side: 'left',  cy: 0.17 },  // left arm
  { type: 'carrying',    ax: 455, ay: 355, side: 'right', cy: 0.50 },  // right glove
  { type: 'balance',     ax: 245, ay: 359, side: 'left',  cy: 0.39 },  // waist/core
  { type: 'size',        ax: 315, ay: 245, side: 'right', cy: 0.28 },  // jersey
  { type: 'elusiveness', ax: 495, ay: 830, side: 'right', cy: 0.94 },  // left glove
  { type: 'speed',       ax: 300, ay: 510, side: 'right', cy: 0.72 },  // thighs
]

// WR zones — same silhouette as RB, WR attribute keys mapped to matching body positions
const WR_ZONES = [
  { type: 'awareness',    ax: 313, ay: 110, side: 'right', cy: 0.07 },
  { type: 'size',         ax: 340, ay: 215, side: 'right', cy: 0.26 },
  { type: 'vertical',     ax: 163, ay: 653, side: 'left',  cy: 0.61 },
  { type: 'release',      ax: 500, ay: 635, side: 'right', cy: 0.64 },
  { type: 'hands',        ax: 115, ay: 100, side: 'left',  cy: 0.15 },
  { type: 'routeRunning', ax: 144, ay: 800, side: 'left',  cy: 0.84 },
  { type: 'afterCatch',   ax: 280, ay: 230, side: 'right', cy: 0.45 },
  { type: 'speed',        ax: 400, ay: 600, side: 'right', cy: 0.83 },
  { type: 'bodyControl',  ax: 205, ay: 375, side: 'left',  cy: 0.38 },
]

// TE zones — same silhouette as WR, blocking replaces bodyControl, strength replaces release
const TE_ZONES = [
  { type: 'awareness',    ax: 313, ay: 110, side: 'right', cy: 0.07 },
  { type: 'size',         ax: 290, ay: 335, side: 'right', cy: 0.64 },
  { type: 'vertical',     ax: 163, ay: 653, side: 'left',  cy: 0.61 },
  { type: 'strength',     ax: 340, ay: 215, side: 'right', cy: 0.26 },
  { type: 'hands',        ax: 115, ay: 100, side: 'left',  cy: 0.15 },
  { type: 'routeRunning', ax: 144, ay: 800, side: 'left',  cy: 0.84 },
  { type: 'afterCatch',   ax: 280, ay: 230, side: 'right', cy: 0.45 },
  { type: 'speed',        ax: 400, ay: 600, side: 'right', cy: 0.83 },
  { type: 'blocking',     ax: 160, ay: 240, side: 'left',  cy: 0.38 },
]

// DB silhouette coordinate space — matches public/db-silhouette.png pixel size exactly,
// DB_FIGURE_SCALE (below) handles the CSS scale-down; dot positions are
// corrected for it the same way RB/WR/Bucket are.
const DB_FIG_W = 479
const DB_FIG_H = 1028

// Mobile-only dot nudges in screen px (+x right, +y down), per DB zone
const DB_MOBILE_DOT_NUDGE_PX = {
  zoneIQ:          { x: 15, y: -5 },
  playRecognition: { x: 5,  y: -2 },
  manCoverage:     { x: -1, y: 3 },
  runSupport:      { x: -1, y: -14 },
  size:            { x: -10, y: 0 },
}

// DB anchor positions — ax/ay are exact path bounding-box centers from
// src/assets/db-figure-color.svg (the red dots on the body). cy is the
// CARD's vertical position, independent of ax/ay — evenly spaced per side
// (same approach as RB_ZONES) so cards never bunch up or overlap, rather
// than mirroring the dot's raw height. Kept tighter than RB_ZONES' 0.06–0.94
// span — DB's longer two-line labels (e.g. "PLAY RECOGNITION") make each
// card taller, so the full span pushed cards into the header/footer.
const DB_ZONES = [
  { type: 'zoneIQ',          ax: 297, ay:  75, side: 'right', cy: 0.23 }, // helmet
  { type: 'playRecognition', ax: 250, ay: 175, side: 'left',  cy: 0.14 }, // face/neckline
  { type: 'size',            ax: 220, ay: 260, side: 'left',  cy: 0.32 }, // jersey chest
  { type: 'press',           ax: 390, ay: 420, side: 'right', cy: 0.41 }, // sleeve/arm
  { type: 'runSupport',      ax: 169, ay: 395, side: 'left',  cy: 0.50 }, // thighs
  { type: 'fluidity',        ax: 373, ay: 700, side: 'right', cy: 0.77 }, // knee
  { type: 'hands',           ax: 446, ay: 650, side: 'right', cy: 0.59 }, // glove
  { type: 'speed',           ax: 130, ay: 814, side: 'left',  cy: 0.86 }, // shin
  { type: 'manCoverage',     ax: 45, ay: 555, side: 'left',  cy: 0.68 }, // shoe
]

// DL silhouette coordinate space: public/dl-silhouette.webp, wider than DB's figure.
const DL_FIG_W = 912
const DL_FIG_H = 1496
const DL_FIGURE_SCALE = 0.86

// DL zones: DB's nine card heights, dots on the part each trait colors (see DLFigureOverlay).
const DL_ZONES = [
  { type: 'playRecognition', ax: 531, ay:  82, side: 'right', cy: 0.23 }, // helmet
  { type: 'strength',        ax: 780, ay: 470, side: 'right', cy: 0.41 }, // bare arm
  { type: 'powerMoves',      ax: 838, ay: 590, side: 'right', cy: 0.59 }, // elbow pad
  { type: 'getOff',          ax: 793, ay: 1367, side: 'right', cy: 0.77 }, // shoe
  { type: 'blockShed',       ax: 148, ay: 370, side: 'left',  cy: 0.14 }, // arm sleeve
  { type: 'size',            ax: 420, ay: 500, side: 'left',  cy: 0.32 }, // jersey chest
  { type: 'finesseMoves',    ax: 90,  ay: 717, side: 'left',  cy: 0.50 }, // glove
  { type: 'bend',            ax: 441, ay: 913, side: 'left',  cy: 0.68 }, // knee
  { type: 'speed',           ax: 410, ay: 1043, side: 'left', cy: 0.86 }, // sock
]

// LB silhouette coordinate space: public/lb-silhouette.webp, squared up in his stance (wider and shorter than DL's).
const LB_FIG_W = 1005
const LB_FIG_H = 1267
const LB_FIGURE_SCALE = 0.9

// LB zones: DB's nine card heights, each dot on the part its trait colors (see LBFigureOverlay; the centres
// of the parts in src/assets/lb-figure-color.svg). Left cards top to bottom: neck, chest, arm, glove, lower leg;
// right: helmet, wristband, pants, shoe, so no two lines cross.
const LB_ZONES = [
  { type: 'leadership',      ax: 508, ay: 222, side: 'left',  cy: 0.14 }, // face + neck
  { type: 'size',            ax: 470, ay: 455, side: 'left',  cy: 0.32 }, // jersey chest
  { type: 'power',           ax: 268, ay: 470, side: 'left',  cy: 0.50 }, // bare arm
  { type: 'tackling',        ax: 171, ay: 699, side: 'left',  cy: 0.68 }, // glove
  { type: 'zoneInstincts',   ax: 223, ay: 1009, side: 'left', cy: 0.86 }, // lower leg
  { type: 'playRecognition', ax: 605, ay: 48,  side: 'right', cy: 0.23 }, // helmet
  { type: 'blockShed',       ax: 908, ay: 689, side: 'right', cy: 0.41 }, // wristband
  { type: 'passRush',        ax: 760, ay: 680, side: 'right', cy: 0.59 }, // pants, on his left thigh
  { type: 'range',           ax: 833, ay: 1184, side: 'right', cy: 0.77 }, // shoe
]

// OL silhouette coordinate space: public/ol-silhouette.webp, a lineman in a wide two-point pass set (narrower for
// its height than LB's art, and his hands reach both edges of it). On a phone it's drawn a size down, so both
// gloves stay clear of the cards and he stands as tall as the linebacker.
const OL_FIG_W = 888
const OL_FIG_H = 1289
const OL_FIGURE_SCALE = 0.9
const OL_FIGURE_SCALE_MOBILE = 0.78

// OL zones: DB's nine card heights, each dot on the part its trait colors (see OLFigureOverlay; the parts of
// src/assets/ol-figure-color.svg). Left cards top to bottom: neck, chest, pants, knee, long sock; right: helmet,
// bare arm, forearm sleeve, shoe, so no two lines cross. His arms and legs reach under the desktop cards: the
// sleeve's and the sock's dots sit level with the gap above their own card, the rest on the body between the columns.
const OL_ZONES = [
  { type: 'blitzPickup', ax: 446, ay: 214, side: 'left',  cy: 0.14 }, // face, under the cage
  { type: 'size',        ax: 300, ay: 440, side: 'left',  cy: 0.32 }, // jersey chest
  { type: 'runBlock',    ax: 290, ay: 690, side: 'left',  cy: 0.68 }, // pants, the thigh
  { type: 'pancake',     ax: 206, ay: 440, side: 'left',  cy: 0.50 }, // bare arm, inside the cards on desktop (pancake colors nothing)
  { type: 'anchor',      ax: 160, ay: 1030, side: 'left', cy: 0.86 }, // long sock
  { type: 'discipline',  ax: 440, ay: 48,  side: 'right', cy: 0.23 }, // helmet
  { type: 'length',      ax: 640, ay: 450, side: 'right', cy: 0.41 }, // bare arm
  { type: 'passPro',     ax: 720, ay: 645, side: 'right', cy: 0.59 }, // forearm sleeve
  { type: 'mobility',    ax: 780, ay: 1215, side: 'right', cy: 0.77 }, // shoe
]

// K silhouette coordinate space: public/k-silhouette.webp, a kicker through the ball on a field goal. His arms are
// thrown out for balance, so the art is nearly as wide as it is tall and his hands reach both edges of it. The
// three cards are placed where his limbs aren't (K_ZONES), so on a phone he is drawn nearly the full width: his
// hands pass above and below the cards, not into them.
const K_FIG_W = 1199
const K_FIG_H = 1312
const K_FIGURE_SCALE = 0.92
const K_FIGURE_SCALE_MOBILE = 0.98

// K zones: three ratings, each dot on the part its trait colors (see KFigureOverlay; the parts of
// src/assets/k-figure-color.svg). Left card: the helmet; right cards: the chest, then the legs. His kicking leg
// swings across the whole lower left and his arm across the upper right, so the left side only has room for a
// card above his arm, and Power's dot sits on the plant leg's thigh (Power colors both legs).
const K_ZONES = [
  { type: 'clutch',   ax: 590, ay:  62, side: 'left',  cy: 0.16 }, // helmet
  { type: 'power',    ax: 668, ay: 470, side: 'right', cy: 0.45 }, // jersey chest (Power: torso, arms and pants)
  { type: 'accuracy', ax: 738, ay: 1040, side: 'right', cy: 0.80 }, // the plant leg's shin (Accuracy: shins and shoes)
]

function useFigureBounds(ref, figW, figH) {
  const [bounds, setBounds] = useState(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    const compute = () => {
      const W = ref.current.offsetWidth
      const H = ref.current.offsetHeight
      if (!W || !H) return
      const scale = Math.min(W / figW, H / figH)
      setBounds({
        W, H, scale,
        fx: (W - figW * scale) / 2,
        fy: (H - figH * scale) / 2,
      })
    }
    compute()
    const ro = new ResizeObserver(compute)
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [ref, figW, figH])
  return bounds
}

// A trait slot on the figure: a TV lower-third (SlotCard.jsx)
function CZCard(props) {
  return <SlotCard attrMap={ATTR} logoDir="/logos/" league="nfl" {...props} />
}

// The measuring wall (a computer; app-game.css .hw-wall; owner 12-16: "a sick way to display the HT WT", then "it
// doesn't really match up with the player model"): a ruler beside the figure that measures the figure itself. Zero is
// at his feet, the marker is level with the top of his helmet and reads the build's height, a hairline runs from it to
// his head, and the ticks between are spaced so that height falls exactly there. The weight sits under the ruler.
// Where the figure's feet and helmet top are in its picture, by position (the receivers' picture has the ball above
// the helmet); `x` is the helmet's left edge, where the hairline ends.
const HW_FIG = { qb: { head: 0.005, x: 0.42 }, rb: { head: 0.005, x: 0.32 }, wr: { head: 0.165, x: 0.4 }, te: { head: 0.165, x: 0.4 }, ol: { head: 0.005, x: 0.4 }, dl: { head: 0.005, x: 0.46 }, lb: { head: 0.005, x: 0.4 }, db: { head: 0.005, x: 0.5 }, k: { head: 0.005, x: 0.38 } }
const HW_UNSET = 74   // the scale before a height is in: the figure stands as a 6'2" man
function HWWall({ ht, wt, pos, isBucket }) {
  const ref = useRef(null)
  const [g, setG] = useState(null)   // { head, feet, x } in the wall's own px
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || isBucket) return undefined
    const root = el.parentElement
    let raf = 0
    const read = () => {
      raf = 0
      const img = root?.querySelector('.sil-wrap .sil-img'), f = HW_FIG[pos] ?? HW_FIG.qb
      if (!img) return
      const r = img.getBoundingClientRect(), w = el.getBoundingClientRect()
      if (!r.height || !w.height) return
      const next = { head: Math.round(r.top + r.height * f.head - w.top), feet: Math.round(r.bottom - w.top), x: Math.round(r.left + r.width * f.x - w.left) }
      setG(p => (p && p.head === next.head && p.feet === next.feet && p.x === next.x ? p : next))
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(read) }
    read()
    const ro = new ResizeObserver(ask)
    ro.observe(el); const img = root?.querySelector('.sil-wrap .sil-img'); if (img) ro.observe(img)
    window.addEventListener('resize', ask)
    const t = setTimeout(read, 400)   // (the figure settles a beat after the screen opens)
    return () => { ro.disconnect(); window.removeEventListener('resize', ask); clearTimeout(t); if (raf) cancelAnimationFrame(raf) }
  }, [pos, isBucket])
  const hm = /^(\d+)'(\d+)/.exec(ht ?? ''), inches = hm ? +hm[1] * 12 + +hm[2] : null
  const ppi = g ? (g.feet - g.head) / (inches ?? HW_UNSET) : 0
  const ticks = []
  if (g) for (let n = 0; n <= 90; n++) { const y = g.feet - n * ppi; if (y < g.head - 1) break; if (n % 3 === 0) ticks.push([n, y]) }   // (the ruler stops at his helmet)
  return (
    <div ref={ref} className={`hw-wall${isBucket ? ' is-bucket' : ''}${ht ? ' is-ht' : ''}${wt ? ' is-wt' : ''}${g ? ' is-ready' : ''}`} aria-label={`Height ${ht ?? 'not set'}, weight ${wt ? `${wt} pounds` : 'not set'}`}>
      {g && <>
        <div className="hw-wall-rule" aria-hidden="true" style={{ top: g.head, height: g.feet - g.head }} />
        {ticks.map(([n, y]) => <i key={n} aria-hidden="true" className={n % 12 === 0 ? 'is-ft' : n % 6 === 0 ? 'is-half' : ''} data-ft={n && n % 12 === 0 ? `${n / 12}'` : undefined} style={{ top: y }} />)}
        <div className="hw-wall-mark" aria-hidden="true" style={{ top: g.head, width: Math.max(60, g.x - 56) }} />
        {/* (the two readouts side by side under the ruler, one style: owner 12-16, the height was a plate up at the marker) */}
        <div className="hw-wall-read" aria-hidden="true" style={{ top: g.feet + 12 }}>
          <div className={`hw-wall-wt${ht ? ' is-set' : ''}`}><small>HT</small><b>{ht ?? '---'}</b></div>
          <div className={`hw-wall-wt${wt ? ' is-set' : ''}`}><small>WT</small><b>{wt ?? '---'}</b><em>LBS</em></div>
        </div>
      </>}
    </div>
  )
}

function HWTracker({ part = 'pills', build, isRB = false, isWR = false, isTE = false, isBucket = false, isDB = false, isOL = false, isDL = false, isLB = false, isK = false }) {
  let ht, wt
  // College Football: off the chip itself (a college player isn't in the NFL lookups, and a name can be in both)
  const cfbChip = build['size']?.cfb ? build['size'] : null
  if (cfbChip) {
    ht = cfbChip.height ? fmtHeight(cfbChip.height) : null
    wt = cfbChip.weight ?? null
  } else if (isK) {
    // a kicker has no Size rating: the frame is the leg's (the Power chip)
    const kPhys = build['power'] ? (build['power'].height ? build['power'] : K_PHYS[build['power'].qbFull]) : null
    ht = kPhys?.height ? fmtHeight(kPhys.height) : null
    wt = kPhys?.weight ?? null
  } else if (isLB) {
    const lbPhys = build['size'] ? (build['size'].height ? build['size'] : LB_PHYS[build['size'].qbFull]) : null
    ht = lbPhys?.height ? fmtHeight(lbPhys.height) : null
    wt = lbPhys?.weight ?? null
  } else if (isDL) {
    const dlPhys = build['size'] ? (build['size'].height ? build['size'] : DL_PHYS[build['size'].qbFull]) : null
    ht = dlPhys?.height ? fmtHeight(dlPhys.height) : null
    wt = dlPhys?.weight ?? null
  } else if (isOL) {
    const chip = build['size']
    const olPhys = chip ? (OL_PHYSICALS[chip.qbFull] ?? (chip.height ? { height: chip.height, weight: chip.weight } : null)) : null
    ht = olPhys?.height ? fmtHeight(olPhys.height) : null
    wt = olPhys?.weight ?? null
  } else if (isBucket) {
    const chip = build['size']
    ht = chip?.height ? fmtHeight(chip.height) : null
    wt = chip?.weight ?? null
  } else if (isTE) {
    const tePhys = build['size'] ? ALL_TE_PHYS[build['size'].qbFull] : null
    ht = tePhys ? fmtHeight(tePhys.height) : null
    wt = tePhys ? tePhys.weight : null
  } else if (isWR) {
    const wrPhys = build['size'] ? ALL_WR_PHYS[build['size'].qbFull] : null
    ht = wrPhys ? fmtHeight(wrPhys.height) : null
    wt = wrPhys ? wrPhys.weight : null
  } else if (isRB) {
    const rbPhys = build['size'] ? ALL_RB_PHYS[build['size'].qbFull] : null
    ht = rbPhys ? fmtHeight(rbPhys.height) : null
    wt = rbPhys ? rbPhys.weight : null
  } else if (isDB) {
    const dbPhys = build['size'] ? DB_PHYS[build['size'].qbFull] : null
    ht = dbPhys ? fmtHeight(dbPhys.height) : null
    wt = dbPhys ? dbPhys.weight : null
  } else {
    const bodyPhys = build['size'] ? ALL_QB_PHYS[build['size'].qbFull] : null
    ht = bodyPhys ? fmtHeight(bodyPhys.height) : null
    wt = bodyPhys ? bodyPhys.weight : null
  }
  if (part === 'wall') return <HWWall ht={ht} wt={wt} isBucket={isBucket} pos={isRB ? 'rb' : isWR ? 'wr' : isTE ? 'te' : isDB ? 'db' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isK ? 'k' : 'qb'} />
  return (
    <div className={`hw-tracker hw-tracker-pills${isBucket ? ' is-bucket' : ''}`}>
      <div className="hw-stat">
        <span className="hw-label">HT</span>
        <span className={`hw-value${!ht ? ' hw-empty' : ''}`}>{ht ?? '--'}</span>
      </div>
      <div className="hw-divider" />
      <div className="hw-stat">
        <span className="hw-label">WT</span>
        <span className={`hw-value${!wt ? ' hw-empty' : ''}`}>
          {wt ? <>{wt} <span className="hw-unit">lbs</span></> : '--'}
        </span>
      </div>
    </div>
  )
}

const MOBILE_CARD_W = 22   // card CSS width (86px) minus card offset (64px each side)

// Basketball silhouette coordinate space (matches PNG pixel dimensions 936×897)
const BUCKET_FIG_W = 936
const BUCKET_FIG_H = 897
// Head center in bucket figure space (calibrated to basketballsilhouetteheadless.png)
const BUCKET_HEAD    = { ax: 468, ay: 74,  r: 54 }
// the drawn Career head's square, figure px: its head (a third of the drawing) about the figure's own head (BUCKET_HEAD r 54)
const DRAWN_HEAD = 228
// the filler head on the lit basketball figure sits this much higher (figure px): on its neck it read low, the chin on
// the collar (owner 12-17)
const FILLER_LIFT_3D = 4
const BUCKET_COLLAR_AY = 140  // SVG y where jersey collar meets shoulder (left stripe ends ~143)

const BUCKET_ZONES = [
  { type: 'basketballIQ',    ax: 415, ay:   -5, side: 'left',  cy: 0.015 },
  { type: 'clutch',          ax: 440, ay:  180, side: 'left',  cy: 0.690 },
  { type: 'jumpShot',        ax: 230, ay:  160, side: 'left',  cy: 0.526 },
  { type: 'finishing',       ax: 670, ay:  135, side: 'right', cy: 0.526 },
  { type: 'handles',         ax: 845, ay:  125, side: 'right', cy: 0.360, lineAnchor: 'top', lineAnchorOffsetX: 50 },
  { type: 'passing',         ax:  90, ay:  155, side: 'left',  cy: 0.360, lineAnchor: 'top' },
  { type: 'size',            ax: 610, ay:  430, side: 'right', cy: 0.044, noDot: true },
  { type: 'perimeterDefense',ax: 550, ay:  115, side: 'right', cy: 0.690 },
  { type: 'speed',           ax: 535, ay:  485, side: 'right', cy: 0.87 },
  { type: 'bounce',          ax: 390, ay:  820, side: 'left',  cy: 0.87 },
]

// ── The striker's own figure and layout (soccer; lib/soccerUi.js SOCCER_SILHOUETTE.striker, the parts:
// src/assets/st-figure-color.svg). He is through the ball: head and body right of the art's centre, the trailing
// leg out to the left edge at hip height, the standing leg and the ball in the bottom right corner. So his cards
// don't run down two full columns like the basketball figure's: the left column stops above the trailing leg and
// starts again under it, and the right column stands off his standing leg. Everything is placed from the art:
// ax/ay is the dot (art px), `row` the card's place in its column (ST_ROWS: the art-y of each card's middle).
// The build arrives under the basketball keys (SOCCER_AS_BUCKET).
//   right, top to bottom: Heading (his head), Composure (the shirt), Dribbling (the knee of the leg on the ball),
//                         Pace (that leg's sock), Finishing (the ball)
//   left:                 Positioning (the lead shoulder), Passing (the trailing leg, from the card above it),
//                         Shot Power (the trailing boot, from the card under it), Size (no dot: the frame)
const STRIKER_ZONES = [
  { type: 'basketballIQ',     ax: 726, ay:  172, side: 'right', row: 0 },
  { type: 'clutch',           ax: 716, ay:  590, side: 'right', row: 1 },
  { type: 'handles',          ax: 786, ay:  978, side: 'right', row: 2 },
  { type: 'speed',            ax: 800, ay: 1190, side: 'right', row: 3 },
  { type: 'finishing',        ax: 902, ay: 1372, side: 'right', row: 4 },
  { type: 'perimeterDefense', ax: 480, ay:  405, side: 'left',  row: 0 },
  { type: 'passing',          ax: 318, ay:  928, side: 'left',  row: 1 },
  { type: 'bounce',           ax:  98, ay:  868, side: 'left',  row: 2 },
  { type: 'size',             ax: 410, ay:  765, side: 'left',  row: 3, noDot: true },
]
const ST_BOX_ = { l: 13, r: 971, t: 106, b: 1459 }   // the figure inside its art
// desk: the website from a tablet up (cards scale with the figure, 2.1x its px-per-art-px, up to 1.1), the right
// column clear of the ball; deskTight: the same on a narrow stage (an iPad, a small window), the columns closer in
// and the right one ending above the ball, which lets him stand larger: whichever draws him bigger is used;
// app: a phone in the app's look (100px cards, like the basketball figure's; a size down on a narrow phone so
// they never stack onto each other, a size up on a wide one); phone: a phone in the classic look.
// colL / colR: the art-x of the left column's inner edge and the right column's; cardW / cardH: a card's CSS size
// (empty and filled heights); the rows: the art-y of each card's middle.
const ST_LAYOUT_ = {
  desk:  { colL: 300, colR: 1000, cardW: 211, cardH: [100, 92], k: 2.1, kMax: 1.1, padX: 6, padY: 6,
           left: [330, 600, 1122, 1352], right: [185, 477, 769, 1061, 1353] },
  deskTight: { colL: 346, colR: 880, cardW: 211, cardH: [100, 92], k: 2.1, kMax: 1.1, padX: 6, padY: 6,
           left: [330, 600, 1122, 1352], right: [176, 424, 672, 920, 1168] },
  app:   { colL: 346, colR: 880, cardW: 100, cardH: [48, 46], k: 3.07, kMax: 1.2, padX: 3, padY: 4,
           left: [300, 590, 1105, 1330], right: [176, 430, 684, 938, 1192] },
  phone: { colL: 346, colR: 880, cardW: 86, cardH: [54, 62], k: 2.9, kMax: 1.1, padX: 3, padY: 4,
           left: [300, 590, 1105, 1330], right: [176, 430, 684, 938, 1192] },
}
// where the art sits in the wrap (W x H): `s` px per art px, the art's corner at (ox, oy); `k` the cards' scale,
// xL / xR the columns' inner edges in px
// ── The pitcher's own figure and layout (baseball; public/pitcher-silhouette.png, the parts:
// src/assets/pit-figure-color.svg), placed the striker's way. He is at release, as wide as he is tall: the throwing
// arm up to the left, the glove arm out to the right, the drive leg trailing to the bottom left corner and the
// landing foot in the bottom right. The left column stands outside the ball hand and stops above the trailing leg;
// the right column stands outside the glove arm and stops above the landing foot.
//   left, top to bottom:  Fastball (the ball), Velocity (the throwing arm), Composure (the chest), Changeup (the drive foot)
//   right:                Control (his head), Curveball (the glove arm), Slider (the glove), Stamina (the legs), Cutter (the landing foot)
// The build arrives under the basketball keys (BASEBALL_AS_BUCKET.pit).
const PIT_ZONES = [
  { type: 'passing',          ax: 232, ay:  380, side: 'left',  row: 0 },
  { type: 'handles',          ax: 305, ay:  500, side: 'left',  row: 1 },
  { type: 'clutch',           ax: 468, ay:  565, side: 'left',  row: 2 },
  { type: 'jumpShot',         ax:  62, ay: 1088, side: 'left',  row: 3 },
  { type: 'basketballIQ',     ax: 588, ay:  400, side: 'right', row: 0 },
  { type: 'perimeterDefense', ax: 838, ay:  575, side: 'right', row: 1 },
  { type: 'finishing',        ax: 770, ay:  665, side: 'right', row: 2 },
  { type: 'size',             ax: 720, ay:  860, side: 'right', row: 3 },
  { type: 'speed',            ax: 935, ay: 1122, side: 'right', row: 4 },
]
const PIT_BOX = { l: 15, r: 1010, t: 299, b: 1160 }
const PIT_DESK = { colL: 190, colR: 935, cardW: 211, cardH: [100, 92], k: 1.6, kMax: 1.1, padX: 6, padY: 6,
                   left: [385, 555, 725, 895], right: [300, 470, 640, 810, 980] }
const PIT_LAYOUT = {
  desk: PIT_DESK, deskTight: PIT_DESK,
  app:   { colL: 190, colR: 930, cardW: 100, cardH: [48, 46], k: 3.07, kMax: 1.2, padX: 3, padY: 4,
           left: [385, 550, 715, 880], right: [300, 465, 630, 795, 960] },
  phone: { colL: 190, colR: 930, cardW: 86, cardH: [54, 62], k: 2.9, kMax: 1.1, padX: 3, padY: 4,
           left: [340, 525, 710, 895], right: [250, 435, 620, 805, 990] },
}
const PIT_FIT = { ST_BOX: PIT_BOX, ST_LAYOUT: PIT_LAYOUT }
const OWN_ZONES = new Set()   // the figures laid out this way (filled below)
function strikerFit(W, H, mode, { ST_BOX = ST_BOX_, ST_LAYOUT = ST_LAYOUT_ } = {}) {
  const fh = ST_BOX.b - ST_BOX.t, fw = ST_BOX.r - ST_BOX.l
  if (mode === 'model') {   // just him, as large as his box allows
    const s = Math.min(W / fw, H / fh)
    return { s, k: 1, ox: (W - fw * s) / 2 - ST_BOX.l * s, oy: (H - fh * s) / 2 - ST_BOX.t * s, xL: 0, xR: W, L: null }
  }
  const fit = L => {
    const gap = L.colR - L.colL, w = W - 2 * L.padX
    // (the cards scale with him, so they are a fixed size in art px: the top right card can stand a little above
    // his head. Once they reach their largest size, the room they'd have grown into is his)
    const half = L.k * L.cardH[0] / 2, top = Math.min(ST_BOX.t, L.right[0] - half)
    return Math.min((H - 2 * L.padY) / (ST_BOX.b - top), Math.max(w / (2 * L.k * L.cardW + gap), (w - 2 * L.kMax * L.cardW) / gap))
  }
  const L = mode === 'desk' && fit(ST_LAYOUT.deskTight) > fit(ST_LAYOUT.desk) * 1.02 ? ST_LAYOUT.deskTight : ST_LAYOUT[mode]
  const s = Math.max(fit(L), 0.12), k = Math.min(L.kMax, L.k * s)
  const top = Math.min(ST_BOX.t, L.right[0] - L.k * L.cardH[0] / 2)
  // the columns and the figure, centred as one block (his boot and the ball can reach past a column's outer edge)
  const spanL = Math.min(L.colL * s - k * L.cardW, ST_BOX.l * s), spanR = Math.max(L.colR * s + k * L.cardW, ST_BOX.r * s)
  const ox = (W - (spanR - spanL)) / 2 - spanL
  // a tall stage (a tablet held upright): he stays near the top, under the tabs
  const oy = L.padY + Math.min((H - 2 * L.padY - (ST_BOX.b - top) * s) / 2, 48) - top * s
  return { s, k, ox, oy, xL: ox + L.colL * s, xR: ox + L.colR * s, L }
}

OWN_ZONES.add(STRIKER_ZONES).add(PIT_ZONES)
const BUCKET_BIG_ZONES = [
  { type: 'basketballIQ',   ax: 415, ay:   -5, side: 'left',  cy: 0.015 },
  { type: 'clutch',         ax: 440, ay:  180, side: 'left',  cy: 0.690 },
  { type: 'jumpShot',       ax: 230, ay:  160, side: 'left',  cy: 0.526 },
  { type: 'finishing',      ax: 670, ay:  135, side: 'right', cy: 0.526 },
  { type: 'playmaking',     ax: 845, ay:  125, side: 'right', cy: 0.360, lineAnchor: 'top', lineAnchorOffsetX: 50 },
  { type: 'rebounding',     ax:  90, ay:  155, side: 'left',  cy: 0.360, lineAnchor: 'top' },
  { type: 'size',           ax: 610, ay:  430, side: 'right', cy: 0.044, noDot: true },
  { type: 'interiorDefense',ax: 550, ay:  115, side: 'right', cy: 0.690 },
  { type: 'speed',          ax: 535, ay:  485, side: 'right', cy: 0.87 },
  { type: 'bounce',         ax: 390, ay:  820, side: 'left',  cy: 0.87 },
]

function getDominantPlayer(build) {
  const counts = {}
  Object.values(build).forEach(chip => {
    if (!chip) return
    counts[chip.qbFull] = (counts[chip.qbFull] || 0) + 1
  })
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1])
  return sorted[0]?.[0] ?? null
}

// `modelOnly`: just the player — figure, jersey overlay and face — with no
// dots, cards, measurement lines or backdrop, sized to its container (the app's
// Career model). Nothing else changes when it's off.
// SOCCER: the striker has his own art, overlay and card layout (STRIKER_ZONES / strikerFit above), but the build
// screen's plumbing was built on the basketball figure's keys: each striker trait is handed in under one of them
// (SOCCER_AS_BUCKET), with the build, the traits, the labels, the tabs and the drag.
const toBkt = t => SOCCER_AS_BUCKET[t] ?? t
export default function Silhouette(props) {
  const { isSoccer = false, build, types = TYPES, attrMap = ATTR, categoriesData = CATEGORIES, activeDrag } = props
  const mapped = useMemo(() => (isSoccer ? {
    build: soccerAsBucketBuild(build),
    types: types.map(toBkt),
    attrMap: Object.fromEntries(Object.entries(attrMap).map(([t, m]) => [toBkt(t), m])),
    categoriesData: categoriesData.map(c => ({ ...c, types: c.types.map(toBkt) })),
  } : null), [isSoccer, build, types, attrMap, categoriesData])
  if (props.isBaseball) return <BaseballSilhouette {...props} />
  if (!isSoccer) return <SilhouetteFigure {...props} />
  return <SilhouetteFigure {...props} {...mapped} isBucket activeDrag={activeDrag ? { ...activeDrag, type: toBkt(activeDrag.type) } : activeDrag} />
}
// BASEBALL PLACEHOLDER: a batter or a pitcher on the basketball figure (BASEBALL_SILHOUETTE in lib/baseballUi.js),
// the same way: each trait on one basketball spot (BASEBALL_AS_BUCKET, per position), only the position's ten
function BaseballSilhouette(props) {
  const { baseballPos = 'bat', build, types = TYPES, attrMap = ATTR, categoriesData = CATEGORIES, activeDrag } = props
  const m = BASEBALL_AS_BUCKET[baseballPos === 'pit' ? 'pit' : 'bat']
  const to = t => m[t] ?? t
  const mapped = useMemo(() => ({
    build: Object.fromEntries(Object.entries(build ?? {}).map(([t, c]) => [to(t), c])),
    types: types.map(to),
    attrMap: Object.fromEntries(types.map(t => [to(t), attrMap[t]])),
    categoriesData: categoriesData.map(c => ({ ...c, types: c.types.map(to) })),
  }), [baseballPos, build, types, attrMap, categoriesData]) // eslint-disable-line react-hooks/exhaustive-deps
  return <SilhouetteFigure {...props} {...mapped} isBucket activeDrag={activeDrag ? { ...activeDrag, type: to(activeDrag.type) } : activeDrag} />
}

function SilhouetteFigure({ baseballPos = null, build: buildIn, activeDrag, onDrop, activeCategory, onCategoryChange, types = TYPES, isLite = false, onReset, isRB = false, isWR = false, isTE = false, isDB = false, isOL = false, isK = false, isDL: isDLPos = false, isLB = false, isBucket = false, isSoccer = false, isBaseball = false, logoDir: logoDirProp = null, kitNick = null, isPlus = false, isCustomMode = false, onOpenCustomModal, onSandboxToggle, sandboxStarters = null, attrMap = ATTR, categoriesData = CATEGORIES, figureRef, modelOnly = false, kitTeam = null, headUrl = null }) {
  // (the build the figure paints: the one passed in, a tapped chip's slot held back until the chip lands, below)
  const [build, setBuild] = useState(buildIn)
  // the backdrop being worn (the shop's Build Stages; the Blueprint unless STAGE_BLUEPRINT is off)
  const stageWorn = useStage()
  const stage = !STAGE_BLUEPRINT && stageWorn === 'stg-blueprint' ? 'stg-stadium' : stageWorn
  const stageSport = !isBucket ? 'nfl' : isBaseball ? 'baseball' : isSoccer ? 'soccer' : 'bucket'
  // LB is drawn on the DL figure for now (LB PLACEHOLDER above): everything figure-related follows DL
  const isDL = isDLPos || isLB
  const isPit = isBaseball && baseballPos === 'pit'   // the pitcher: his own art, laid out the striker's way
  const isStriker = (isSoccer && !isBaseball) || isPit   // the striker's own art and his own layout (STRIKER_ZONES, strikerFit)
  // the quarterback figure, lit from the Blender model (lib/qb3d.js)
  const qb3d = QB3D_LIVE && !isRB && !isWR && !isTE && !isDB && !isDL && !isOL && !isK && !isLB && !isBucket
  // the RB, WR/TE and OL figures, lit from their models the same way (lib/fig3d.js)
  const fig3d = !FIG3D_LIVE ? null : isBucket ? (!isSoccer && !isBaseball && !isStriker ? FIG3D.bkt : null) : isRB ? FIG3D.rb : isTE ? FIG3D.te : isWR ? FIG3D.wr : isOL ? FIG3D.ol : isLB ? FIG3D.lb : isDLPos ? FIG3D.dl : isDB ? FIG3D.db : isK ? FIG3D.k : null
  const pit3d = FIG3D_LIVE && isPit ? FIG3D.pit : null   // the pitcher's, drawn inside his own overlay's box
  const st3d = FIG3D_LIVE && isStriker && !isPit ? FIG3D.st : null   // the striker's, the same way
  const fig3dBase = fig3d &&<img src={lite(`${fig3d.dir}/base.webp`)} alt="" className="qb3d-l fig3d-base" draggable={false} />
  const figW   = isStriker ? ST_FIG_W : isBucket ? BUCKET_FIG_W : isK ? K_FIG_W : isLB ? LB_FIG_W : isDL ? DL_FIG_W : isOL ? OL_FIG_W : isDB ? DB_FIG_W : (isRB || isWR || isTE ? RB_FIG_W : FIG_W)
  const figH   = isStriker ? ST_FIG_H : isBucket ? BUCKET_FIG_H : isK ? K_FIG_H : isLB ? LB_FIG_H : isDL ? DL_FIG_H : isOL ? OL_FIG_H : isDB ? DB_FIG_H : (isRB || isWR || isTE ? RB_FIG_H : FIG_H)
  const zones  = isPit ? PIT_ZONES : isStriker ? STRIKER_ZONES : isK ? K_ZONES : isBucket ? (types.includes('interiorDefense') ? BUCKET_BIG_ZONES : BUCKET_ZONES) : isLB ? LB_ZONES : isDL ? DL_ZONES : isOL ? OL_ZONES : isDB ? DB_ZONES : isTE ? TE_ZONES : isWR ? WR_ZONES : isRB ? RB_ZONES : ZONES
  const silRef = useRef(null)
  // kitTeam ({ short, color, color2 }, basketball): the figure wears that one team's uniform, whoever the traits came
  // from (a Franchise build is the franchise team's player: BucketApp's nbafranchise-build). The cards keep their men.
  const kitBuild = useMemo(() => (kitTeam && build ? Object.fromEntries(Object.entries(build).map(([k, v]) => [k, v ? { ...v, teamColor: kitTeam.color, teamColor2: kitTeam.color2, team: kitTeam.short } : v])) : build), [build, kitTeam])
  const bounds = useFigureBounds(silRef, figW, figH)
  const boundsRef = useRef(bounds)
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  )
  // the striker is placed by his own fit, not the contain-fit + CSS scale the other figures use: the art's px size
  // and corner come from strikerFit (`bounds` still gives the wrap's W and H). The drop test reads them off boundsRef.
  const stMode = !isStriker ? null : modelOnly ? 'model' : !isMobile ? 'desk' : (IS_APP || APP_LOOK) ? 'app' : 'phone'
  const stFit = useMemo(() => (stMode && bounds ? strikerFit(bounds.W, bounds.H, stMode, isPit ? PIT_FIT : undefined) : null), [stMode, bounds, isPit])
  const activeDragRef = useRef(activeDrag)
  const onDropRef = useRef(onDrop)
  const zonesRef = useRef(zones)
  useLayoutEffect(() => { boundsRef.current = stFit ? { ...bounds, scale: stFit.s, fx: stFit.ox, fy: stFit.oy } : bounds }, [bounds, stFit])
  useLayoutEffect(() => { activeDragRef.current = activeDrag }, [activeDrag])
  // a tapped chip flies to its spot: the slot that just filled (lib/chipFly.js; a dragged chip has its own drop)
  const layerRef = useRef(null), tiltRef = useRef(null), tiltTimer = useRef(0)
  // The figure shows a new trait only when its chip lands (owner 12-15: the colour filled in before the chip hit):
  // a tapped chip's slot is painted LAND_MS later, as the hit lands; anything else (a drag, a reset, a reload) at once
  const prevBuildRef = useRef(buildIn)
  useEffect(() => {
    const prev = prevBuildRef.current
    prevBuildRef.current = buildIn
    clearTimeout(tiltTimer.current)
    if (!buildIn || !prev || prev === buildIn) { setBuild(buildIn); return }
    const filled = Object.keys(buildIn).filter(t => buildIn[t] && !prev[t])
    const dot = filled.length === 1 ? layerRef.current?.querySelector(`.cz-dot[data-zone="${filled[0]}"]`) : null
    if (!dot) { setBuild(buildIn); return }
    const where = flyChipTo(dot)
    const v = buildIn[filled[0]]?.val ?? buildIn[filled[0]]?.value
    const col = typeof v === 'number' ? spectrumColor(v) : undefined
    const wait = where === 'figure' ? LAND_MS : where === 'bar' ? LAND_MS + 120 : 0
    if (!wait) { setBuild(buildIn); impactTilt(tiltRef.current, dot, col); return }
    tiltTimer.current = setTimeout(() => { setBuild(buildIn); impactTilt(tiltRef.current, dot, col) }, wait)
  }, [buildIn])
  useEffect(() => () => clearTimeout(tiltTimer.current), [])
  useLayoutEffect(() => { onDropRef.current = onDrop }, [onDrop])
  useLayoutEffect(() => { zonesRef.current = zones }, [zones])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)')
    const handler = e => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  // Native drop — only registers within ~80 figure-units of the zone dot
  useEffect(() => {
    const el = silRef.current
    if (!el) return
    const onDragOver = (e) => e.preventDefault()
    const onDropNative = (e) => {
      e.preventDefault()
      const ad = activeDragRef.current
      if (!ad) return
      const b = boundsRef.current
      if (!b) return
      const rect = el.getBoundingClientRect()
      const { W, H, fx, fy, scale } = b
      const figX = ((e.clientX - rect.left) / rect.width  * W - fx) / scale
      const figY = ((e.clientY - rect.top)  / rect.height * H - fy) / scale
      const zone = zonesRef.current.find(z => z.type === ad.type)
      if (!zone) return
      const dist = Math.sqrt((figX - zone.ax) ** 2 + (figY - zone.ay) ** 2)
      // (the striker: a drop on the trait's own card counts too. Size has no dot to aim at, and his dots are small targets)
      const onOwnCard = OWN_ZONES.has(zonesRef.current) && !!e.target?.closest?.(`.cz-type-${zone.type}`)
      if ((dist <= 80 && !zone.noDot) || onOwnCard || (zone.noDot && !OWN_ZONES.has(zonesRef.current) && dist <= 80)) onDropRef.current(ad.type)
    }
    el.addEventListener('dragover', onDragOver)
    el.addEventListener('drop', onDropNative)
    return () => {
      el.removeEventListener('dragover', onDragOver)
      el.removeEventListener('drop', onDropNative)
    }
  }, [])

  const cats = isTE ? categoriesData : isWR ? WR_CATEGORIES : isRB ? RB_CATEGORIES : categoriesData
  const categoryTypes = activeCategory
    ? (cats.find(c => c.id === activeCategory)?.types ?? [])
    : null
  const complete = types.every(t => build[t])

  // Headshot only from basketballIQ slot for bucket builds
  // (the app shows no photos: a drawn face in his skin tone instead, lib/useFigureFace.js)
  // (headUrl: a drawn head of his own, e.g. a Career player's created face, in place of the trait player's)
  const figFace = useFigureFace(isBucket && !isStriker && !headUrl ? build['basketballIQ'] : null)
  const drawnHead = isBucket && !isStriker && headUrl ? headUrl : figFace
  const bucketPhoto = isStriker ? null : isBucket ? (headUrl ? headUrl : usesDrawnHead(build['basketballIQ']?.photo) ? drawnHead : (build['basketballIQ']?.photo || null)) : null
  // the figure scales that make it fill the build screen; a model fits its box as-is
  const appBucket = (IS_APP || APP_LOOK) && isBucket && isMobile && !modelOnly
  const slotSport = isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'basketball' : 'football'
  // (the model keeps the build screen's bucket scale: the jersey overlay and the face
  // are drawn against the figure at that size, so changing it alone splits the layers)
  const bucketScale = appBucket ? APP_BKT.scale : BUCKET_FIGURE_SCALE
  // (the striker's art and its colour layer share one px box in the wrap)
  const stBox = stFit ? { left: `${stFit.ox}px`, top: `${stFit.oy}px`, width: `${ST_FIG_W * stFit.s}px`, height: `${ST_FIG_H * stFit.s}px` } : null
  const rbScale = modelOnly ? 1 : RB_FIGURE_SCALE
  const dbScale = modelOnly ? 1 : DB_FIGURE_SCALE
  const dlScale = modelOnly ? 1 : DL_FIGURE_SCALE
  // the build screen: his arm out to one side pulls the body off centre, so the whole figure sits a little left
  const dlTransform = modelOnly ? 'none' : `translateX(-5%) scale(${dlScale})`
  // (the linebacker's body sits right of the art's centre too: the same nudge left)
  const lbTransform = modelOnly ? 'none' : `translateX(-5%) scale(${LB_FIGURE_SCALE})`
  // (the lineman stands in the middle of his art: scaled about the centre, no nudge)
  const olScale = isMobile ? OL_FIGURE_SCALE_MOBILE : OL_FIGURE_SCALE
  const olTransform = modelOnly ? 'none' : `scale(${olScale})`
  // (the kicker's arms reach both edges of his art: scaled about the centre, no nudge)
  const kScale = isMobile ? K_FIGURE_SCALE_MOBILE : K_FIGURE_SCALE
  const kTransform = modelOnly ? 'none' : `scale(${kScale})`
  const wrTransform = modelOnly ? 'none' : isMobile ? `translateY(-6px) scale(${WR_FIGURE_SCALE_MOBILE})` : `scale(${WR_FIGURE_SCALE})`

  // Sample bottom color + capture aspect ratio for correct objectPosition centering
  const [hsBottomColor, setHsBottomColor] = useState(null)
  const [hsImgRatio, setHsImgRatio] = useState(1.333)  // h/w, default 3:4 portrait
  useEffect(() => {
    if (!bucketPhoto) { setHsBottomColor(null); setHsImgRatio(1.333); return }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const iw = img.naturalWidth, ih = img.naturalHeight
      const R = ih / iw
      setHsImgRatio(R)

      // Sample color at bottom of visible headshot (jersey area)
      const S = 200
      const canvas = document.createElement('canvas')
      canvas.width = S; canvas.height = S
      const ctx = canvas.getContext('2d')
      const sc = Math.max(S / iw, S / ih)
      const sw = iw * sc, sh = ih * sc
      // objectFit:cover + objectPosition:50% 50% draw position
      const ox = (S - sw) / 2, oy = (S - sh) / 2
      ctx.drawImage(img, ox, oy, sw, sh)
      const sampleY = Math.round(S * 0.88)
      const sampleX = Math.round(S / 2)
      const radius = 8
      let r = 0, g = 0, b = 0, count = 0
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const py = Math.min(S - 1, Math.max(0, sampleY + dy))
          const px = Math.min(S - 1, Math.max(0, sampleX + dx))
          const d = ctx.getImageData(px, py, 1, 1).data
          r += d[0]; g += d[1]; b += d[2]; count++
        }
      }
      setHsBottomColor(`rgb(${Math.round(r/count)},${Math.round(g/count)},${Math.round(b/count)})`)
    }
    img.onerror = () => setHsBottomColor(null)
    img.src = bucketPhoto
  }, [bucketPhoto])

  // App basketball: each side's cards spaced evenly down the body. The arm dots
  // (out past the body) take the top cards, outermost first, and the rest follow
  // top to bottom, so the lines fan out and never cross; the top card's line runs
  // from its top edge (its dot is out on the hand, past the card's side).
  const appRows = useMemo(() => {
    if (!appBucket || isStriker) return null
    const rows = {}, top = new Set()
    const arm = z => (z.side === 'left' ? z.ax < 300 : z.ax > BUCKET_FIG_W - 300)
    const rowsMost = Math.max(...['left', 'right'].map(sd => zones.filter(z => z.side === sd && types.includes(z.type) && !z.noDot).length - (sd === 'left' ? 1 : 0)))
    for (const side of ['left', 'right']) {
      const out = z => (side === 'left' ? z.ax : -z.ax)   // smaller = further out
      // a trait with no dot (Size: the height and wingspan read off the whole body) takes
      // its own spot up top, like the live site; the rest stack down the side
      zones.filter(z => z.side === side && types.includes(z.type) && z.noDot).forEach(z => { rows[z.type] = APP_BKT.noDotRow })
      let list = zones.filter(z => z.side === side && types.includes(z.type) && !z.noDot)
        .sort((a, b) => (arm(a) !== arm(b) ? (arm(a) ? -1 : 1) : arm(a) ? out(a) - out(b) : a.ay - b.ay))
      // (the left hand's trait, Rebounding on a big, sits up over the arm the way Size does on the right: owner 12-16,
      // so each side stacks four under the arms and the stage has less open room)
      if (side === 'left' && list[0] && arm(list[0]) && !zones.some(z => z.side === 'left' && types.includes(z.type) && z.noDot)) { rows[list[0].type] = APP_BKT.noDotRow; list = list.slice(1) }
      // (both sides on the same rows: the longer side sets the step, so a card on the left has its neighbour level
      // with it on the right; each side spread over the field by itself, so five cards never lined up with four)
      list.forEach((z, i) => { rows[z.type] = APP_BKT.top + (APP_BKT.bottom - APP_BKT.top) * (rowsMost > 1 ? i / (rowsMost - 1) : 0.5) })
      if (list[0] && arm(list[0]) && !list[0].noDot) top.add(list[0].type)
      rows[`order-${side}`] = zones.filter(z => z.side === side && types.includes(z.type)).map(z => z.type).sort((a, b) => rows[a] - rows[b])
    }
    rows.top = top
    return rows
  }, [appBucket, isStriker, zones, types])

  // A computer, football: the cards shrink with the stage (owner 12-16: "once they start overlapping the player model
  // they shrink to allow a less wide screen to have a clean experience"). The figure's body takes about the middle 42%
  // of the stage, so each column of cards has 29% of it; a full card is 186px wide, so on a stage under ~640px the
  // cards are that much smaller (never under 0.74, where the names would get too small to read). app-game.css reads --cz-k; the lines start from the smaller card
  // Basketball's too (owner 12-16: "I'm not seeing the att blocks shrink, just the player model"): its card is drawn 190px wide
  const czW = isBucket ? 190 : 186
  const czK = !isMobile && !isStriker && bounds ? Math.max(0.74, Math.min(1, bounds.W * (isBucket ? 0.26 : 0.29) / czW)) : 1   // (czW: a full card's drawn width)
  // Convert figure-space (ax, ay) → sil-wrap percentage coords
  const pos = (zone) => {
    if (!bounds) return null
    if (isStriker) {
      // the striker: every number from strikerFit (px in the wrap), handed on as % of the wrap
      const { W, H } = bounds
      if (!stFit?.L) return null   // (a model has no cards or dots)
      const { s, k, ox, oy, xL, xR, L } = stFit
      const left = zone.side === 'left'
      const cx = left ? xL : xR                                   // the card's inner edge
      const cyPx = oy + L[zone.side][zone.row] * s                // its middle
      const cw = L.cardW * k, ch = L.cardH[build[zone.type] ? 1 : 0] * k
      const cardStyle = left ? { left: 'auto', right: `${W - cx}px` } : { right: 'auto', left: `${cx}px` }
      const cardY = cyPx / H * 100
      if (zone.noDot) return { cardY, cardStyle }
      const dx = ox + zone.ax * s, dy = oy + zone.ay * s
      const pc = (x, y) => `${(x / W * 100).toFixed(3)} ${(y / H * 100).toFixed(3)}`
      // a dot over or under its own card: the line drops (or rises) from the card's edge; otherwise it leaves the
      // card's inner edge level, then runs to the dot. The level stretch stops short of the dot, so it never folds back.
      // (a dot just past the card's corner, well above or below it, counts as over or under it)
      const off = Math.abs(dy - cyPx) > ch / 2 + 10 ? 0.14 * cw : -4
      const within = left ? dx < cx + off : dx > cx - off
      let d
      if (within) {
        const x0 = left ? Math.max(cx - cw + 8 * k, Math.min(dx, cx - 12 * k)) : Math.min(cx + cw - 8 * k, Math.max(dx, cx + 12 * k))
        const y0 = cyPx + (dy > cyPx ? ch / 2 : -ch / 2)
        d = `M ${pc(x0, y0)} L ${pc(dx, dy)}`
      } else {
        const reach = Math.abs(dx - cx)
        const stub = Math.min(reach * 0.4, Math.max(0, reach - 6))
        void stub
        d = `M ${pc(cx, cyPx)} L ${pc(dx, dy)}`   // (one straight line: owner 12-16)
      }
      return { dotX: dx / W * 100, dotY: dy / H * 100, cardY, cardStyle, d }
    }
    if (appBucket) {
      const { W, H, fx, fy, scale } = bounds
      const dotX = ((fx + zone.ax * scale) / W * 100 - 50) * bucketScale + 50
      const dotY = ((fy + zone.ay * scale) / H * 100 - 50) * bucketScale + 50
      // the row, kept inside the field and clear of its neighbours (see APP_BKT)
      const rowFit = () => {
        const order = appRows?.[`order-${zone.side}`], at = order?.indexOf(zone.type) ?? -1
        if (at < 0 || !(H > 0)) return appRows?.[zone.type] ?? zone.cy
        const half = (APP_BKT.cardH / 2 + 2) / H, lo = half, hi = 1 - half, need = (APP_BKT.cardH + APP_BKT.gap) / H
        const drawn = order.map(ty => Math.min(hi, Math.max(lo, appRows[ty])))
        if (drawn.every((v, i) => i === 0 || v - drawn[i - 1] >= need - 1e-6)) return drawn[at]
        const n = order.length, start = Math.max(lo, Math.min(drawn[0], hi - need * (n - 1)))
        return n > 1 ? start + (hi - start) * at / (n - 1) : drawn[0]
      }
      const cardY = rowFit() * 100
      const edge = APP_BKT.cardIn + APP_BKT.cardW
      const lineX = zone.side === 'left' ? edge / W * 100 : (W - edge) / W * 100
      const stub = APP_BKT.stub / W * 100
      const stubX = zone.side === 'left' ? lineX + stub : lineX - stub
      const cardCenterX = zone.side === 'left' ? (APP_BKT.cardIn + APP_BKT.cardW / 2) / W * 100 : 100 - (APP_BKT.cardIn + APP_BKT.cardW / 2) / W * 100
      // the top card's line leaves from its top edge (half a card, ~27px, above its middle)
      const topY = appRows?.top?.has(zone.type) ? cardY - 27 / H * 100 : null
      return { dotX, dotY, cardY, lineX, stubX, cardCenterX, cardHalfH: 0, anchorNudgeX: 0, anchorNudgeY: 0, side: true, topY }
    }
    const { W, H, fx, fy, scale } = bounds
    const bucketCardScale = 0.88
    const cardEdgePx = isMobile
      ? isBucket
        ? -64 + (86 / 2) * (1 + bucketCardScale)   // -64px offset + scaled half-width × 2
        : MOBILE_CARD_W + (86 / 2) * 0.15           // default scale 1.15
      : isBucket
        ? (CARD_W / 2) + (CARD_W / 2) * bucketCardScale
        : CARD_W * 1.075 * czK
    let dotX  = (fx + zone.ax * scale) / W * 100
    let dotY  = (fy + zone.ay * scale) / H * 100 + (!isMobile && zone.type === 'size' ? (isBucket ? 60 : 30) / H * 100 : 0)
    // Compensate for CSS scale on RB/WR/bucket figure — scale dot positions outward/inward from center
    if (isRB) {
      dotX = (dotX - 50) * RB_FIGURE_SCALE + 50
      dotY = (dotY - 50) * RB_FIGURE_SCALE + 50
    }
    if (isWR || isTE) {
      dotX = (dotX - 50) * WR_FIGURE_SCALE + 50
      dotY = (dotY - 50) * WR_FIGURE_SCALE + 50
    }
    if (isBucket) {
      dotX = (dotX - 50) * BUCKET_FIGURE_SCALE + 50
      dotY = (dotY - 50) * BUCKET_FIGURE_SCALE + 50
    }
    if (isLB) {
      dotX = (dotX - 50) * LB_FIGURE_SCALE + 50
      dotY = (dotY - 50) * LB_FIGURE_SCALE + 50
      dotX -= 5
    } else if (isDL) {
      dotX = (dotX - 50) * DL_FIGURE_SCALE + 50
      dotY = (dotY - 50) * DL_FIGURE_SCALE + 50
      dotX -= 5
    }
    if (isOL) {
      dotX = (dotX - 50) * olScale + 50
      dotY = (dotY - 50) * olScale + 50
    }
    if (isK) {
      dotX = (dotX - 50) * kScale + 50
      dotY = (dotY - 50) * kScale + 50
    }
    if (isDB) {
      dotX = (dotX - 50) * DB_FIGURE_SCALE + 50
      dotY = (dotY - 50) * DB_FIGURE_SCALE + 50
      const nudge = isMobile ? DB_MOBILE_DOT_NUDGE_PX[zone.type] : null
      if (nudge) {
        dotX += nudge.x / W * 100
        dotY += nudge.y / H * 100
      }
    }
    const zoneCardYNudgePx = (!isMobile && isBucket)
      ? (zone.type === 'passing' || zone.type === 'rebounding' ? -15 : zone.type === 'speed' ? 25 : zone.type === 'size' ? -100 : zone.type === 'handles' || zone.type === 'playmaking' ? -10 : 0)
      : 0
    const cardY = isMobile
      ? ((zone.cy - 0.5) * (isDB || isDL || isOL ? 0.98 : 0.92) + 0.5) * 100
      : zone.cy * 100 + (zoneCardYNudgePx / H) * 100
    const lineInsetPx = (!isMobile && isBucket) ? 10 : 0
    // Per-zone desktop line X nudge (positive = inward for both sides)
    const zoneLineNudge = (!isMobile && isBucket)
      ? (zone.type === 'passing' || zone.type === 'rebounding' ? -50 : zone.type === 'handles' || zone.type === 'playmaking' ? -50 : 0)
      : 0
    const lineX = zone.side === 'left'
      ? ((cardEdgePx + lineInsetPx - zoneLineNudge) / W) * 100
      : ((W - cardEdgePx - lineInsetPx + zoneLineNudge) / W) * 100
    const stubPx = isMobile ? 12 : (isBucket ? 88 : 125)
    const stub   = stubPx / W * 100
    // (the stub stops short of its dot: on a narrower desktop window, or the wide DL figure, a dot close to its card folded the line back on itself)
    const stubX  = zone.side === 'left' ? Math.max(lineX, Math.min(lineX + stub, dotX - 1.5)) : Math.min(lineX, Math.max(lineX - stub, dotX + 1.5))
    // Center X of the card face (for top-anchor lines)
    // Left cards: left:0, so center = half card rendered width from left
    // Right cards: right:0, so center = W minus half card rendered width
    const cardScale = isBucket ? 0.88 : 1.15
    const cardHalfW = isMobile
      ? (86 / 2) / W * 100
      : (CARD_W * cardScale / 2) / W * 100
    const cardCenterX = zone.side === 'left'
      ? cardHalfW
      : 100 - cardHalfW
    const cardHalfH = isMobile
      ? (130 * 0.55 / 2) / H * 100
      : (130 * (isBucket ? 0.88 : 1.15) / 2) / H * 100
    // Per-zone desktop anchor nudges for top-anchor lines
    const anchorNudgeX = (!isMobile && isBucket)
      ? (zone.type === 'passing' || zone.type === 'rebounding' ? (295 / W) * 100 : zone.type === 'handles' || zone.type === 'playmaking' ? (-300 / W) * 100 : 0)
      : 0
    const anchorNudgeY = (!isMobile && isBucket)
      ? (zone.type === 'passing' || zone.type === 'rebounding' ? (-70 / H) * 100 : zone.type === 'handles' || zone.type === 'playmaking' ? (-60 / H) * 100 : 0)
      : 0
    return { dotX, dotY, cardY, lineX, stubX, cardCenterX, cardHalfH, anchorNudgeX, anchorNudgeY }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const zonePosMap = useMemo(() => {
    const map = {}
    zones.forEach(z => { map[z.type] = pos(z) })
    return map
  }, [bounds, isMobile, isBucket, isRB, isWR, isTE, isDB, isOL, isDL, zones, appRows, stFit, isStriker && build, czK])

  // Basketball on a computer: each line starts from where its card really is (owner 12-16: "blue lines aren't truly
  // anchored to the att block"). These cards are moved and enlarged in CSS (and nudged per trait), so the worked-out
  // edge was off by a different amount at each window size. The plate's inner edge is read off the page instead, after
  // layout and again when a card finishes moving; until then the worked-out point stands.
  const [anch, setAnch] = useState(null)
  const measured = !isMobile && isBucket && !modelOnly
  useLayoutEffect(() => {
    if (!measured) { setAnch(null); return }
    const layer = layerRef.current, wrap = layer?.parentElement
    if (!wrap) return
    const measure = () => {
      const wr = wrap.getBoundingClientRect()
      if (!wr.width || !wr.height) return
      const m = {}
      zones.forEach(z => {
        const r = wrap.querySelector(`.cz-type-${z.type} .sla-plate`)?.getBoundingClientRect()
        const c = wrap.querySelector(`.cz-type-${z.type}`)?.getBoundingClientRect() ?? r
        const X = v => +((v - wr.left) / wr.width * 100).toFixed(2), Y = v => +((v - wr.top) / wr.height * 100).toFixed(2)
        // [the line's end on the inner edge, middle y, and the card's left, right, top (its label included), bottom, and
        //  the line's end under a dot above the card: the plate's own top, so a line always runs into its card as
        //  football's do (owner 12-19: Passing and Handles stopped in mid-air at the label's height, off to its side)]
        if (r?.width) m[z.type] = [X(z.side === 'left' ? r.right - 1 : r.left + 1), Y(r.top + r.height / 2), X(r.left), X(r.right), Y(c.top), Y(c.bottom), Y(r.top + 1)]
      })
      setAnch(a => (JSON.stringify(a) === JSON.stringify(m) ? a : m))
    }
    measure()
    const t = setTimeout(measure, 450)
    const onEnd = e => { if (e.target?.classList?.contains('cz-card')) measure() }
    layer.addEventListener('transitionend', onEnd)
    return () => { clearTimeout(t); layer.removeEventListener('transitionend', onEnd) }
  }, [measured, zonePosMap, zones, activeCategory, complete, build, czK])

  return (
    <section className="field-center" style={stageSectionStyle(stage, stageSport)}>
      {/* the stage's backdrop, the one worn (app/StageBackdrop.jsx): the Blueprint (owner 12-16: "no images behind player,
          just a light faded blueprint background, simple"), the Stadium (the photos it had before) or the Chalkboard */}
      {!modelOnly && <StageBackdrop id={stage} sport={stageSport} />}
      {!modelOnly && <HWTracker part="wall" build={build} isRB={isRB} isWR={isWR} isTE={isTE} isDB={isDB} isOL={isOL} isK={isK} isDL={isDLPos} isLB={isLB} isBucket={isBucket} />}
      {!modelOnly && <div className="category-pills">
        <HWTracker build={build} isRB={isRB} isWR={isWR} isTE={isTE} isDB={isDB} isOL={isOL} isK={isK} isDL={isDLPos} isLB={isLB} isBucket={isBucket} />
        {cats.map(cat => (
          <button
            key={cat.id}
            className={`cat-pill ${(complete || activeCategory === cat.id) ? 'active' : ''}`}
            style={(isLite || isK) ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
            onClick={() => !complete && activeCategory !== cat.id && onCategoryChange(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>}
      {/* app-look website, desktop: the compact Sandbox card in the corner (the phone gets the full card in the report card) */}
      {!!onSandboxToggle && !IS_APP && APP_LOOK && !modelOnly && (
        <div className="sil-sandbox-outer sil-sandbox-outer--app">
          <AppSandbox compact on={!!isCustomMode} onToggle={v => onSandboxToggle?.(v)} onCustomize={onOpenCustomModal} starters={sandboxStarters} />
        </div>
      )}
      {!!onSandboxToggle && !IS_APP && !APP_LOOK && (
        <div className="sil-sandbox-outer">
          <div className="sil-sandbox-toprow">
            <div
              className={`sil-sandbox-wrap${isCustomMode ? ' sil-sandbox-wrap--active' : ''}`}
              onClick={() => onSandboxToggle?.(!isCustomMode)}
            >
              <span className="sil-sandbox-icon">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 3h6" />
                  <path d="M10 3v6.7L4.4 18.9a1.8 1.8 0 0 0 1.6 2.6h12a1.8 1.8 0 0 0 1.6-2.6L14 9.7V3" />
                  <path d="M6.6 15h10.8" />
                </svg>
              </span>
              <span className="sil-sandbox-label">Sandbox</span>
              <label className="plus-toggle">
                <input type="checkbox" checked={!!isCustomMode} readOnly />
                <span className="plus-toggle-track" />
              </label>
              <div className="sil-sandbox-info" onClick={e => e.stopPropagation()}>
                <button className="sil-sandbox-info-btn" type="button">?</button>
                <div className="sil-sandbox-tooltip">Sandbox results don't count on the profile or leaderboards.</div>
              </div>
            </div>
          </div>
          {isCustomMode && (
            <button className="sil-custom-ratings-btn" onClick={onOpenCustomModal}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="6" x2="20" y2="6" />
                <circle cx="14" cy="6" r="2" fill="currentColor" stroke="none" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <circle cx="8" cy="12" r="2" fill="currentColor" stroke="none" />
                <line x1="4" y1="18" x2="20" y2="18" />
                <circle cx="16" cy="18" r="2" fill="currentColor" stroke="none" />
              </svg>
              Customize
            </button>
          )}
        </div>
      )}

      <div className={`sil-wrap sl-lt slots-sport-${slotSport}${isRB ? ' sil-wrap--rb' : ''}${modelOnly ? ' sil-wrap--model' : ''}${appBucket ? ' sil-wrap--app-bkt' : ''}${complete ? ' is-full' : ''}${isStriker ? ` sil-wrap--st sil-wrap--st-${stMode}` : ''}`} ref={silRef} style={stFit ? { '--st-k': stFit.k } : czK < 1 ? { '--cz-k': czK, '--cz-hw': `${czW / 2}px` } : undefined}>
        {isBucket && !isStriker && !modelOnly && !isMobile && !fig3d && kitBuild?.['clutch']?.teamColor && (   /* (only with a team's colour: bare, its #333 fallback showed as a grey square on the chest, owner 12-15) */
          <div style={{
            position: 'absolute',
            left: '50%', top: 'calc(15% + 42px)',
            transform: 'translate(-50%, -50%)',
            width: '40px', height: '40px',
            background: kitBuild?.['clutch']?.teamColor || '#333333',
            zIndex: 2,
            pointerEvents: 'none',
          }} />
        )}

        {/* Measurement outlines — height + wingspan derived from size val (not baseball's: a wingspan is a basketball number) */}
        {isBucket && !isBaseball && !isStriker && !modelOnly && (build?.['size'] || build?.['heightLength']) && (() => {
          const chip = build['size'] || build['heightLength']
          const val  = chip.val ?? 5
          const col  = '#ffffff'

          const heightIn   = chip.height ?? Math.round(72 + (val - 1) * 16 / 9)
          const wingspanIn = chip.wingspan ?? Math.round(heightIn + 1 + (val - 1) * 8 / 9)

          // Player boundaries in bucket SVG viewBox coords (42.5 -35.2 850.9 815.5)
          const headY  = -85
          const footY  = 818
          const leftX  = -4
          const rightX = 940
          const midX   = 468
          const midY   = (headY + footY) / 2

          // Height bracket — right side
          const hx     = 682
          const tickH  = 10
          // Wingspan bracket — horizontal near feet
          const wy     = -28
          const tickW  = 10

          const lw  = 3.5
          const op  = 0.75
          const op2 = 1.0
          const font = "'Bebas Neue', monospace, sans-serif"

          return (
            <svg
              viewBox="42.5 -35.2 850.9 815.5"
              preserveAspectRatio="xMidYMid meet"
              // drawn for the website's figure (scaled BUCKET_FIGURE_SCALE); the app's phone
              // figure is scaled differently, so the brackets follow it (like the jersey overlay)
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', ...(bucketScale !== BUCKET_FIGURE_SCALE ? { transform: `scale(${bucketScale / BUCKET_FIGURE_SCALE})`, transformOrigin: 'center center' } : {}) }}
              aria-hidden="true"
            >
              <g className="sil-measure-ht">
              {/* HEIGHT: right-side vertical bracket */}
              <line x1={hx} y1={headY} x2={hx} y2={footY} stroke={col} strokeWidth={lw} strokeDasharray="7 5" opacity={op} />
              <line x1={hx - tickH} y1={headY} x2={hx + tickH} y2={headY} stroke={col} strokeWidth={lw * 1.3} opacity={op2} />
              <line x1={hx - tickH} y1={footY} x2={hx + tickH} y2={footY} stroke={col} strokeWidth={lw * 1.3} opacity={op2} />
              <text
                x={hx + 12} y={midY + 150}
                textAnchor="middle"
                fontFamily={font}
                fontSize="45"
                fill={col}
                opacity={op2}
                transform={`rotate(90, ${hx + 12}, ${midY + 150})`}
                style={{ userSelect: 'none' }}
              >{fmtHeight(heightIn)}  HEIGHT</text>

              </g>
              {/* WINGSPAN: horizontal bracket near feet (basketball's number: not on a striker) */}
              {!isSoccer && (<g className="sil-measure-ws">
              <line x1={leftX} y1={wy} x2={rightX} y2={wy} stroke={col} strokeWidth={lw} strokeDasharray="7 5" opacity={op} />
              <line x1={leftX} y1={wy - tickW} x2={leftX} y2={wy + tickW} stroke={col} strokeWidth={lw * 1.3} opacity={op2} />
              <line x1={rightX} y1={wy - tickW} x2={rightX} y2={wy + tickW} stroke={col} strokeWidth={lw * 1.3} opacity={op2} />
              <text
                x={midX - 200 + 43 /* (≈20px right on screen: owner 12-01 "right 30px", then "left 10px") */} y={wy + 36}
                textAnchor="middle"
                fontFamily={font}
                fontSize="41"
                fill={col}
                opacity={op2}
                style={{ userSelect: 'none' }}
              >{fmtHeight(wingspanIn)} WINGSPAN</text>
              </g>)}
            </svg>
          )
        })()}

        <div ref={el => { tiltRef.current = el; if (isBucket && figureRef) { if (typeof figureRef === 'function') figureRef(el); else figureRef.current = el } }} style={{ position: 'absolute', inset: 0, isolation: 'isolate', ...(isBucket ? { pointerEvents: 'none' } : {}) }}>   {/* (isolated always: the landing tilt makes it its own layer, and the figure's blended light flashed as it switched in and out, owner 12-15) */}
        <img
          src={
            isBucket
              ? (isPit ? BASEBALL_SILHOUETTE.pit : isBaseball ? (bucketPhoto ? BASEBALL_SILHOUETTE.headless : BASEBALL_SILHOUETTE.src) : isStriker ? SOCCER_SILHOUETTE.src : bucketPhoto ? '/basketballsilhouetteheadless.png' : '/basketballsilhouette.png')
              : isK ? K_SILHOUETTE
              : isLB ? LB_SILHOUETTE
              : isDL ? '/dl-silhouette.webp'
              : isOL ? OL_SILHOUETTE
              : isDB ? '/db-silhouette.png'
              : (isWR || isTE) ? '/wr-silhouette.png'
              : isRB ? '/rb-silhouette.webp'
              : qb3d ? QB3D.base
              : '/qb-silhouette.webp'
          }
          alt=""
          className={`sil-img${fig3d || pit3d || st3d ? ' sil-img--3d' : ''}${(isRB || isWR || isTE) ? ' sil-img--rb' : ''}${isBucket ? ' sil-img--bucket' : ''}${complete ? ' sil-img--done' : ''}`}
          draggable={false}
          style={
            isStriker  ? (stFit ? { position: 'absolute', ...stBox, objectFit: 'fill', ...(isPit ? null : strikerArtMask(build)) } : { visibility: 'hidden' })
            : isBucket ? { transform: `scale(${bucketScale})`, transformOrigin: 'center center' }
            : (isWR || isTE) ? { transform: wrTransform, transformOrigin: 'center center', filter: complete ? 'none' : 'brightness(0.55) drop-shadow(0 0 2px rgba(255,255,255,0.60)) drop-shadow(0 0 0.5px rgba(255,255,255,0.92))' }
            : isRB     ? { transform: `scale(${rbScale})`, transformOrigin: 'center center' }
            : isLB     ? { transform: lbTransform, transformOrigin: 'center center' }
            : isDL     ? { transform: dlTransform, transformOrigin: 'center center' }
            : isOL     ? { transform: olTransform, transformOrigin: 'center center' }
            : isK      ? { transform: kTransform, transformOrigin: 'center center' }
            : isDB  ? { transform: `scale(${dbScale})`, transformOrigin: 'center center', filter: 'brightness(0.35)' }
            : undefined
          }
        />
        {isStriker && stFit && (isPit ? <PitcherFigureOverlay build={build} logoDir={logoDirProp} box={stBox} fig3d={pit3d} /> : <StrikerFigureOverlay build={build} logoDir={logoDirProp} box={stBox} fig3d={st3d} />)}
        {isBucket && !isStriker && (fig3d
          // lit from the model (lib/fig3d.js): the unlit figure, the paint and the light in one box scaled as the art is,
          // cut to the art's outline (the headless art's once a head is on, so the head still shows behind the collar)
          ? <div style={{ position: 'absolute', inset: 0, zIndex: 4, transform: `scale(${bucketScale})`, transformOrigin: 'center center', WebkitMask: `url(${bucketPhoto ? '/basketballsilhouetteheadless.png' : lite(`${fig3d.dir}/base.webp`)}) center / contain no-repeat`, mask: `url(${bucketPhoto ? '/basketballsilhouetteheadless.png' : lite(`${fig3d.dir}/base.webp`)}) center / contain no-repeat` }}>
              {fig3dBase}
              <div style={{ position: 'absolute', inset: 0, zIndex: 2, transform: `scale(${1 / BUCKET_FIGURE_SCALE})`, transformOrigin: 'center center' }}><BucketFigureOverlay build={kitBuild} logoDir={logoDirProp} nickOf={kitNick} backCollar={!fitsFiller(bucketPhoto)} fig3d={fig3d} /></div>
              <Fig3DLayers fig={fig3d} build={build} />
            </div>
          : appBucket
          // the overlay's viewBox is cropped for the website's 1.1× figure; match the app's scale
          // (zIndex 5: the scale makes this its own layer, which would otherwise sit under
          // the silhouette png (z 4) and hide the jersey colours)
          ? <div style={{ position: 'absolute', inset: 0, zIndex: 5, transform: `scale(${bucketScale / BUCKET_FIGURE_SCALE})`, transformOrigin: 'center center' }}><BucketFigureOverlay build={kitBuild} logoDir={logoDirProp} nickOf={kitNick} backCollar={!fitsFiller(bucketPhoto)} /></div>
          : <BucketFigureOverlay build={kitBuild} logoDir={logoDirProp} nickOf={kitNick} backCollar={!fitsFiller(bucketPhoto)} />)}
        {isBucket && bucketPhoto && bounds && (() => {
          const { W, H, fx, fy, scale } = bounds
          // (the clean build's filler head: placed by its neck, flush in the V-neck, lib/fillerHead.jsx)
          if (fitsFiller(bucketPhoto)) return (
            <FillerHead key={bucketPhoto} src={bucketPhoto} unit={scale * bucketScale} skin={warmSkin(build['basketballIQ']?.skinColor || DEFAULT_SKIN, -40)}
              left={`${50 + ((fx + FIG_NECK.x * scale) / W * 100 - 50) * bucketScale}%`}
              top={`${50 + ((fy + (FIG_NECK.y - (fig3d ? FILLER_LIFT_3D : 0)) * scale) / H * 100 - 50) * bucketScale}%`} />
          )
          // a Career player's drawn head (headUrl, lib/careerFace.js; owner 12-17: framed like a photo in a small circle
          // it came out small, a hair left of the neck and cut flat on top). Placed by its neck instead: the drawing's
          // collar (x .5, y .666 of its square) on the top of the figure's V-neck, sized to the figure (DRAWN_HEAD figure
          // px square), cut to the column ear to ear and down past the V's tip so its shoulders never show beside the chest
          if (headUrl) {
            const u = scale * bucketScale, sz = DRAWN_HEAD * u
            return (
              <div key={bucketPhoto} style={{
                position: 'absolute', zIndex: 1, pointerEvents: 'none', width: `${sz}px`, height: `${sz}px`,
                left: `${50 + ((fx + FIG_NECK.x * scale) / W * 100 - 50) * bucketScale}%`,
                top: `${50 + ((fy + FIG_NECK.y * scale) / H * 100 - 50) * bucketScale}%`,
                transform: 'translate(-50%, -66.6%)',
                clipPath: 'inset(0 29% 11% 29% round 0 0 35% 35%)',
              }}>
                <img src={bucketPhoto} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%' }} />
              </div>
            )
          }
          const hxRaw    = (fx + BUCKET_HEAD.ax    * scale) / W * 100
          const collarYRaw = (fy + BUCKET_COLLAR_AY * scale) / H * 100
          const hx       = 50 + (hxRaw     - 50) * bucketScale
          const collarY  = 50 + (collarYRaw - 50) * bucketScale
          const faceChip = build['basketballIQ']
          const fc = drawnHead ? null : faceChip?.faceCenter
          const hpx = BUCKET_HEAD.r * 2 * scale * 1.805 * bucketScale
          const R = hsImgRatio
          // Target face at ~58% of container: with clip bottom (89%) at collar,
          // this places the face near the silhouette head center
          const objPosY = fc && Math.abs(R - 1) > 0.05
            ? Math.max(0, Math.min(100, 100 * (0.58 - (fc[1] / 100) * R) / (1 - R)))
            : (fc ? fc[1] : 50)
          const objPos = `50% ${objPosY}%`
          const clipY = 45
          const faceScale = fc ? Math.max(0.93, Math.min(1.12, 1 + (42 - fc[1]) * 0.014)) : 1
          const adj = (!drawnHead && faceChip?.faceAdjust) || { dx: 0, dy: 0, scale: 1 }
          const isGeneric = bucketPhoto === '/genericdark.webp' || bucketPhoto === '/genericlight.webp'
          const isGenericLight = bucketPhoto === '/genericlight.webp'
          const genericYAdj = isGenericLight ? 2.5 : isGeneric ? 4.5 : 0
          // Desktop-only nudge for the two generic (no-headshot) placeholders
          const genericDesktopX = isGeneric && !isMobile ? 2.5 : 0
          const genericDesktopY = isGeneric && !isMobile ? 16 : 0
          // the px nudges were tuned on the website build screen (a ~131px head); a model
          // is drawn smaller, so scale them with it or the head sinks into the collar
          const k = modelOnly ? hpx / 131 : 1
          const legacy = (
            <div
              key={bucketPhoto}
              style={{
                position: 'absolute',
                left: `${hx}%`,
                top: `${collarY}%`,
                width: `${hpx}px`,
                height: `${hpx}px`,
                transform: `translate(calc(-50% + ${k * (0.75 + adj.dx + (isGeneric ? 0.75 : 0) + genericDesktopX)}px), calc(-89% + ${k * (4 + adj.dy + genericYAdj + genericDesktopY)}px))`,
                overflow: 'hidden',
                borderRadius: '50%',
                pointerEvents: 'none',
                zIndex: 1,
                WebkitMaskImage: `radial-gradient(ellipse 82% 78% at 50% ${clipY}%, black 52%, transparent 84%)`,
                maskImage: `radial-gradient(ellipse 82% 78% at 50% ${clipY}%, black 52%, transparent 84%)`,
              }}
            >
              <img
                src={bucketPhoto}
                alt=""
                draggable={false}
                onError={e => { e.currentTarget.parentElement.style.display = 'none' }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: objPos,
                  transform: `scale(${(faceScale * adj.scale) * (isGenericLight ? 1.05 : 1)}) rotate(${adj.rotate ?? 0}deg)`,
                  transformOrigin: `50% ${objPosY}%`,
                  filter: 'saturate(0.75) contrast(1.05)',
                }}
              />
            </div>
          )
          // a real NBA headshot: placed by its measured neck, flush in the V-neck (lib/neckFit.jsx); the framing above
          // is its fallback (a flagged photo, or one marked as a manual override)
          if (!photoId(bucketPhoto)) return legacy
          return (
            <PhotoHead key={bucketPhoto} src={bucketPhoto} chip={faceChip} unit={scale * bucketScale} fallback={legacy}
              nudge={NECKFIT_DEV && !modelOnly}
              left={`${50 + ((fx + NECK_FIT_PT.x * scale) / W * 100 - 50) * bucketScale}%`}
              top={`${50 + ((fy + NECK_FIT_PT.y * scale) / H * 100 - 50) * bucketScale}%`} />
          )
        })()}
        </div>
        {!isRB && !isWR && !isTE && !isDB && !isDL && !isOL && !isK && !isBucket && <QBFigureOverlay build={build} className={qb3d ? 'player-qbfig player-qbfig--3d' : 'player-qbfig'} />}
        {qb3d && (<>
          <img src={QB3D.shade} alt="" className="qb3d-l qb3d-l--shade" draggable={false} />
          <img src={QB3D.lift} alt="" className="qb3d-l qb3d-l--lift" draggable={false} />
          <img src={QB3D.shine} alt="" className="qb3d-l qb3d-l--shine" draggable={false} />
          <img src={QB3D.hard} alt="" className="qb3d-l" draggable={false} />
          {QB3D_DIM.map(k => <img key={k} src={`/qb3d/dim-${k}.webp`} alt="" className={`qb3d-l qb3d-dim qb3d-dim--matte${build?.[k] ? ' qb3d-dim--off' : ''}`} draggable={false} />)}
            <img src="/qb3d/dim-ball.webp" alt="" className={`qb3d-l qb3d-dim qb3d-dim--ball qb3d-dim--matte${build?.accuracy ? ' qb3d-dim--off' : ''}`} draggable={false} />
        </>)}
        {isK && (
          <div style={{ position: 'absolute', inset: 0, transform: kTransform, transformOrigin: 'center center' }}>
            {fig3dBase}
            <KFigureOverlay build={build} fig3d={fig3d} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {isDB && (
          <div style={{ position: 'absolute', inset: 0, transform: `scale(${dbScale})`, transformOrigin: 'center center' }}>
            {fig3dBase}
            <DBFigureOverlay build={build} fig3d={fig3d} numberNudgePx={isMobile && !modelOnly ? { x: 7, y: 7 } : null} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {isDLPos && (
          <div style={{ position: 'absolute', inset: 0, transform: dlTransform, transformOrigin: 'center center' }}>
            {fig3dBase}
            <DLFigureOverlay build={build} fig3d={fig3d} numberNudgePx={null} nameNudge={isMobile && !modelOnly ? { x: -12, y: 12 } : null} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {isLB && (
          <div style={{ position: 'absolute', inset: 0, transform: lbTransform, transformOrigin: 'center center' }}>
            {fig3dBase}
            <LBFigureOverlay build={build} fig3d={fig3d} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {isOL && (
          <div style={{ position: 'absolute', inset: 0, transform: olTransform, transformOrigin: 'center center' }}>
            {fig3dBase}
            <OLFigureOverlay build={build} fig3d={fig3d} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {isRB && (
          <div style={{ position: 'absolute', inset: 0, transform: `scale(${rbScale})`, transformOrigin: 'center center' }}>
            {fig3dBase}
            <RBFigureOverlay build={build} fig3d={fig3d} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}
        {(isWR || isTE) && (
          <div style={{ position: 'absolute', inset: 0, transform: wrTransform, transformOrigin: 'center center' }}>
            {fig3dBase}
            <WRFigureOverlay build={build} isTE={isTE} fig3d={fig3d} />
            {fig3d && <Fig3DLayers fig={fig3d} build={build} />}
          </div>
        )}

        {/* Lines — stretch to fill sil-wrap via preserveAspectRatio="none" */}
        {!modelOnly && <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="cz-lines-svg"
          aria-hidden="true"
        >
          {zones.filter(z => types.includes(z.type) && !z.noDot).map(zone => {
            const hidden = !(isLite || isK) && !complete && (!activeCategory || !categoryTypes?.includes(zone.type))
            const p = zonePosMap[zone.type]
            if (!p) return null
            const cardTopY = p.cardY - p.cardHalfH
            const anchorX = p.cardCenterX - 25 + (zone.lineAnchorOffsetX ?? 0) + (p.anchorNudgeX ?? 0)
            const anchorY = cardTopY + 10 + (p.anchorNudgeY ?? 0)
            // one straight line, from the middle of the card's inner edge to the dot (owner 12-16: it ran straight out of
            // the card, then turned toward the dot; a top card's left from its top edge). The striker's comes made (p.d)
            void anchorX; void anchorY
            // (a dot above its card, not out past its inner edge: the line comes off the card's top under the dot, so it never
            //  runs back across the card: owner 12-17, Passing and Handles overlapped their cards)
            const a = anch?.[zone.type]
            //  (only where the way up is clear: a card under another keeps its line off the inner edge)
            const topX = a && Math.min(a[3] - 1.5, Math.max(a[2] + 1.5, p.dotX))
            const clear = a && !Object.entries(anch).some(([k, o]) => k !== zone.type && o[5] <= a[4] && o[5] > p.dotY && topX > o[2] && topX < o[3])
            const over = a && clear && (zone.side === 'left' ? p.dotX < a[0] : p.dotX > a[0]) && p.dotY < a[4]
            const from = !a ? [p.lineX, p.cardY] : over ? [topX, a[6]] : [a[0], a[1]]
            const d = p.d ? p.d : `M ${from[0]} ${from[1]} L ${p.dotX} ${p.dotY}`
            return (
              <g key={zone.type} style={{ opacity: hidden ? 0 : 1, transition: 'opacity .22s' }}>
                {/* a dark line under the coloured one, so it reads over the field and the crowd (owner 12-15) */}
                <path className="cz-line-under" d={d} stroke="rgba(4,6,10,.6)" strokeWidth="0.75" strokeLinejoin="round" strokeLinecap="round" fill="none" />
                <path className="cz-line" d={d} stroke="#0057c4" strokeWidth="0.32" strokeLinejoin="round" strokeLinecap="round" fill="none" />
              </g>
            )
          })}
        </svg>}

        {/* Dots + cards */}
        {!modelOnly && <div ref={layerRef} className="cz-layer" style={{ zIndex: 10 }}>
          {zones.filter(z => types.includes(z.type)).map(zone => {
            const hiddenFromTab = !(isLite || isK) && !complete && (!activeCategory || !categoryTypes?.includes(zone.type))
            const p = zonePosMap[zone.type]
            return (
              <div key={zone.type}>
                {p && !zone.noDot && (
                  <div
                    className={['cz-dot', build[zone.type] && 'cz-dot--on', hiddenFromTab && 'cz-hidden'].filter(Boolean).join(' ')}
                    data-zone={zone.type}
                    style={{ left: `${p.dotX}%`, top: `${p.dotY}%` }}
                  />
                )}
                {p && !zone.noDot && !hiddenFromTab && activeDrag?.type === zone.type && !build[zone.type] && (
                  <div className="cz-drop-zone" style={{ left: `${p.dotX}%`, top: `${p.dotY}%` }} />
                )}
                <CZCard
                  zone={zone}
                  cardY={p?.cardY}
                  cardStyle={p?.cardStyle}
                  build={build}
                  activeDrag={activeDrag}
                  hidden={!p}
                  invisible={hiddenFromTab && !!p}
                  isMobile={isMobile}
                  attrMap={attrMap}
                  logoDir={logoDirProp ?? (isBucket ? '/logos/nba/' : '/logos/')}
                  league={isSoccer || isBaseball ? null : isBucket ? 'nba' : 'nfl'}
                />
              </div>
            )
          })}
        </div>}

        {onReset && (
          <button className="sil-reset-btn" onClick={onReset}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
            <span>Reset</span>
          </button>
        )}

      </div>


    </section>
  )
}
