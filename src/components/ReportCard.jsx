import { useState, useEffect, useRef, useMemo } from 'react'
import Disclaimer from './Disclaimer'
import { createPortal } from 'react-dom'
import { ATTR, TYPES, QB_PHYSICALS } from '../data/qbs'
import { RB_PHYSICALS } from '../data/rbs'
import { WR_PHYSICALS } from '../data/wrs'
import { TE_PHYSICALS } from '../data/tes'
import { TE_LEGENDS } from '../data/te-legends'
import { DBS } from '../data/dbs'
import { DB_LEGENDS } from '../data/db-legends'
import { OL_PHYSICALS } from '../data/ols'
import { QB_LEGEND_PHYSICALS } from '../data/qb-legends'
import { RB_LEGEND_PHYSICALS } from '../data/rb-legends'
import { WR_LEGEND_PHYSICALS } from '../data/wr-legends'
const ALL_QB_PHYS = { ...QB_LEGEND_PHYSICALS, ...QB_PHYSICALS }
const DB_PHYS = Object.fromEntries([...DBS, ...DB_LEGENDS].map(d => [d.name, { height: d.height, weight: d.weight }]))
const ALL_RB_PHYS = { ...RB_LEGEND_PHYSICALS, ...RB_PHYSICALS }
const ALL_WR_PHYS = { ...WR_LEGEND_PHYSICALS, ...WR_PHYSICALS }
const ALL_TE_PHYS = { ...Object.fromEntries(TE_LEGENDS.map(t => [t.name, { height: t.height, weight: t.weight }])), ...TE_PHYSICALS }
import { calcOVR, calcOVRRB, calcOVRWR, calcOVRTE, calcOVRDB, calcOVRDL, calcOVRLB, calcOVROL, calcOVRK, getArchetypeK, getArchetype, getArchetypeRB, getArchetypeWR, getArchetypeTE, getArchetypeDB, getArchetypeDL, getArchetypeLB, getArchetypeOL, calcBalance, valToGrade } from '../utils/simulation'
import { calcBucketOVR, getBucketGuardArchetype, getBucketBigArchetype } from '../utils/bucketSimulation'
import { buildShareUrl } from '../utils/shareUrl'
import { shareOrDownloadCard } from '../utils/generateShareCard'
import { drawSeasonCard } from '../utils/seasonCard'
import QBAvatar from './QBAvatar'
import { IS_APP, APP_LOOK, shareNative } from '../lib/platform'
import AppSandbox from './app/AppSandbox'
import PlayerComp from './app/PlayerComp'
import { rampAdd, SANDBOX_AD_ID, SANDBOX_AD_TYPE } from '../lib/ads'
import { compsFor } from '../lib/career'
import { useProgress } from '../lib/progress'
import { getUsername } from '../lib/discord'
import { spectrumColor } from '../lib/gradeColors'
import { OLD_OVR_PANEL } from '../lib/ovrLook'
import BuildFooter from './BuildFooter'
import { IconClose } from './app/icons'

function fmtHeight(inches) { return `${Math.floor(inches / 12)}'${inches % 12}"` }

const gradeColor = spectrumColor   // one shade a step (lib/gradeColors.js)

const RING_R    = 62
const RING_SIZE = 144
const RING_CX   = RING_SIZE / 2
const RING_CY   = RING_SIZE / 2
const RING_CIRC = 2 * Math.PI * RING_R

function ovrColor(ovr) {
  if (!ovr) return 'rgba(149,213,178,0.12)'
  if (ovr >= 96) return '#fbbf24'
  if (ovr >= 90) return '#ef4444'
  if (ovr >= 85) return '#60a5fa'
  if (ovr >= 75) return '#95D5B2'
  if (ovr >= 65) return '#fb923c'
  return '#f87171'
}

function OvrRing({ ovr }) {
  const pct    = ovr ? Math.min(99, ovr) / 99 : 0
  const offset = RING_CIRC * (1 - pct)
  const color  = ovrColor(ovr)
  return (
    <svg
      className="ovr-ring-svg"
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      aria-hidden="true"
    >
      <circle cx={RING_CX} cy={RING_CY} r={RING_R} fill="none" stroke="rgba(149,213,178,0.18)" strokeWidth="6" />
      <circle
        cx={RING_CX} cy={RING_CY} r={RING_R}
        fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
        strokeDasharray={RING_CIRC} strokeDashoffset={offset}
        style={{
          transform: `rotate(-90deg)`,
          transformOrigin: `${RING_CX}px ${RING_CY}px`,
          transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1), stroke 0.4s ease',
        }}
      />
    </svg>
  )
}

function BuildSlot({ type, data, attrMap = ATTR, logoDir = '/logos/' }) {
  const meta = attrMap[type]
  const filled = !!data

  if (!filled) {
    return (
      <div className={`build-slot sl-${type} empty`}>
        <span className="sl-dot" style={{ background: meta.col, opacity: 0.2 }} />
        <div className="sl-text">
          <div className="sl-type">{meta.label}</div>
          <div className="sl-empty-hint">–</div>
        </div>
      </div>
    )
  }

  return (
    <div className={`simp-attr-row simp-row-visible sl-${type}`}>
      <QBAvatar who={data} photo={data.photo} team={data.team} color={data.teamColor} size={44} logoDir={logoDir} />
      <div className="simp-attr-info">
        <span className="simp-attr-name">{meta.label}</span>
        <span className="simp-attr-qb">{data.qbFull}{data.role ? <small className="simp-attr-role">, {data.role}</small> : null}</span>
      </div>
      <span className="simp-grade-circle" style={{ background: gradeColor(data.val), color: '#07120a' }}>
        {valToGrade(data.val)}
      </span>
    </div>
  )
}

// ── Share Modal ───────────────────────────────────────────────────────────────

// (soccer: `isSoccer`, and the build's own link `shareLink`: the soccer app makes it)
export function ShareModal({ ovr, arch, build, types, onClose, isBucket = false, isSoccer = false, isBaseball = false, baseballPos = 'bat', shareLink = null, attrMap = {}, position = 'guard', isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, captureFigure }) {
  const [copied, setCopied]       = useState(false)
  const [cardDataUrl, setCardDataUrl] = useState(null)
  const [cardBlob, setCardBlob]       = useState(null)
  const who = getUsername(useProgress().user) || 'Guest'

  const posWord    = isK ? 'kicker' : isOL ? 'offensive lineman' : isDL ? 'defensive lineman' : isLB ? 'linebacker' : isDB ? 'defensive back' : isWR ? 'wide receiver' : isRB ? 'running back' : isTE ? 'tight end' : 'quarterback'
  const bucketText = `I built a ${ovr} OVR ${arch}.`
  const shareText  = isBucket || isSoccer || isBaseball ? bucketText : `I made a ${ovr} overall ${arch} ${posWord}.`
  const shareUrl   = shareLink ?? buildShareUrl(build, types)
  const filename   = `${isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'player'}-build-${ovr}-${arch.toLowerCase().replace(/\s+/g, '-')}.png`

  // The image card, made when the sheet opens: the same look as the season card
  // (utils/seasonCard.js), without a season: the OVR, the build and who made it
  useEffect(() => {
    let live = true
    ;(async () => {
      const posLabel = isSoccer ? 'ST' : isBucket ? (position === 'big' ? 'BIG' : 'GUARD') : isK ? 'K' : isOL ? 'OL' : isDL ? 'DL' : isLB ? 'LB' : isDB ? 'DB' : isTE ? 'TE' : isWR ? 'WR' : isRB ? 'RB' : 'QB'
      const canvas = await drawSeasonCard({
        sport: isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl', name: who, tag: isBaseball ? (baseballPos === 'pit' ? 'PITCHER' : 'BATTER') : isBucket || isSoccer ? (isSoccer ? 'STRIKER' : posLabel) : posWord.toUpperCase(),
        hero: { value: ovr, label: 'OVR' }, sub: arch && !/remaining$/.test(arch) ? arch : null,
        chips: types.filter(t => build[t]).map(t => ({ label: attrMap[t]?.label ?? t, name: build[t].qbFull || build[t].qb || build[t].name, photo: build[t].photo, faceCenter: build[t].faceCenter, val: build[t].val })),
      }, { format: 'story' })
      if (!live) return
      setCardDataUrl(canvas.toDataURL('image/png'))
      canvas.toBlob(b => setCardBlob(b), 'image/png')
    })().catch(console.error)
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function legacyCopy(text) {
    const el = document.createElement('textarea')
    el.value = text
    el.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0'
    document.body.appendChild(el); el.focus(); el.select()
    try { document.execCommand('copy') } catch {}
    document.body.removeChild(el)
  }

  // On mobile: share image + URL together via native sheet
  // On desktop: fall back to link-only or download
  const handleNativeShare = async (e) => {
    e?.preventDefault()
    if (IS_APP) {
      await shareNative({ title: `${ovr} OVR ${arch}`, text: shareText, url: shareUrl, blob: cardBlob, filename })
      return
    }
    const file = cardBlob ? new File([cardBlob], filename, { type: 'image/png' }) : null
    const shareData = {
      title: `${ovr} OVR ${arch}`,
      text: shareText,
      url: shareUrl,
      ...(file && navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}),
    }
    if (navigator.share) {
      try { await navigator.share(shareData); return } catch (err) {
        if (err.name === 'AbortError') return
      }
    }
    // Desktop fallback: open tweet
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`, '_blank')
  }

  const handleTweet = (e) => {
    e.preventDefault()
    const isMobile = /iPhone|iPad|Android/i.test(navigator.userAgent)
    if (IS_APP || (isMobile && navigator.share)) { handleNativeShare(e); return }
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`, '_blank')
  }

  const fbUrl     = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`
  const redditUrl = `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareText)}`

  const handleCopy = () => {
    const text = shareUrl
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => legacyCopy(text))
    else legacyCopy(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownload = () => {
    if (!cardBlob) return
    // In the app, "Save Image" lives in the share sheet
    if (IS_APP) { shareNative({ title: `${ovr} OVR ${arch}`, blob: cardBlob, filename }); return }
    const url = URL.createObjectURL(cardBlob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  // Close on Escape
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="share-overlay" onClick={onClose}>
      <div className="share-modal" onClick={e => e.stopPropagation()}>

        <button className="share-modal-close" onClick={onClose} aria-label="Close">
          <IconClose size={18} />
        </button>

        <div className="share-modal-title">Share the Build</div>

        {/* Card preview, auto-generated (both sports) */}
        {(
          <div className="share-card-preview-wrap">
            {cardDataUrl
              ? <img src={cardDataUrl} alt="Build card" className="share-card-preview" />
              : <div className="share-card-preview-skeleton sk-shine" />
            }
            {cardDataUrl && (
              <button className="share-card-download" onClick={handleDownload} title="Download image">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Save
              </button>
            )}
          </div>
        )}


        {/* the app: one primary key, SHARE (the phone's own share sheet: X, Messages, Save Image...), and COPY LINK beside
            it, in the app's keys (ui2.css), instead of the website's grid of tiles */}
        {IS_APP ? (
          <div className="share-app-keys">
            <button type="button" className="u2-btn u2-btn--primary" onClick={handleNativeShare}>
              <span className="u2-btn-face" aria-hidden="true" />
              <span className="u2-btn-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
                SHARE
              </span>
            </button>
            <button type="button" className="u2-btn u2-btn--secondary" onClick={handleCopy}>
              <span className="u2-btn-face" aria-hidden="true" />
              <span className="u2-btn-label">{copied ? 'COPIED' : 'COPY LINK'}</span>
            </button>
          </div>
        ) : (
        <div className="share-icons-grid">
          <a className="share-icon-btn" href="#" onClick={handleTweet}>
            <div className="share-icon-circle share-icon-x">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.748l7.73-8.835L1.254 2.25H8.08l4.213 5.567 5.951-5.567zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </div>
            <span className="share-icon-label">X</span>
          </a>

          <a className="share-icon-btn" href={fbUrl} target="_blank" rel="noopener noreferrer">
            <div className="share-icon-circle share-icon-fb">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
            </div>
            <span className="share-icon-label">Facebook</span>
          </a>

          <a className="share-icon-btn" href={redditUrl} target="_blank" rel="noopener noreferrer">
            <div className="share-icon-circle share-icon-reddit">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z"/>
              </svg>
            </div>
            <span className="share-icon-label">Reddit</span>
          </a>

          <button className="share-icon-btn" onClick={handleCopy}>
            <div className={`share-icon-circle share-icon-copy${copied ? ' share-icon-copied' : ''}`}>
              {copied ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
              )}
            </div>
            <span className="share-icon-label">{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
        )}

      </div>
    </div>
  )
}

// ── ReportCard ────────────────────────────────────────────────────────────────

// The nameplate's height and weight (the build screen's and the season start's: one lookup). Exported for
// SimPage / BucketSimPage, so the season opens on the same nameplate the build screen just showed.
export function buildBody(build, { isSoccer = false, isBaseball = false, sizeSlot = 'strength', isOL = false, isBucket = false, isK = false, isDL = false, isLB = false, isDB = false, isTE = false, isWR = false, isRB = false } = {}) {
  let heightStr = null, weightLbs = null
  if (build['size']?.cfb) {
    // College Football: off the chip itself (a college player isn't in the NFL lookups, and a name can be in both)
    heightStr = build['size'].height ? fmtHeight(build['size'].height) : null
    weightLbs = build['size'].weight ?? null
  } else if (isSoccer || isBaseball) {
    // a striker's height and weight come off one trait's player (Strength); baseball's off Power / Stamina
    const chip = build[sizeSlot]
    heightStr = chip?.height ? fmtHeight(chip.height) : null
    weightLbs = chip?.weight ?? null
  } else if (isOL) {
    const olChip = build['size']
    const olPhys = olChip ? OL_PHYSICALS[olChip.qbFull] : null
    heightStr = olPhys ? fmtHeight(olPhys.height) : (olChip?.height ? fmtHeight(olChip.height) : null)
    weightLbs = olPhys ? olPhys.weight : (olChip?.weight ?? null)
  } else if (isBucket) {
    const slot = build['size'] || build['heightLength']
    heightStr = slot?.height ? fmtHeight(slot.height) : null
    weightLbs = slot?.weight ?? null
  } else if (isK) {
    // a kicker has no Size rating: the frame is the leg's (the Power chip)
    const kChip = build['power']
    heightStr = kChip?.height ? fmtHeight(kChip.height) : null
    weightLbs = kChip?.weight ?? null
  } else if (isDL || isLB) {
    // off the chip itself: the same name can be on two teams at two sizes
    const dlChip = build['size']
    heightStr = dlChip?.height ? fmtHeight(dlChip.height) : null
    weightLbs = dlChip?.weight ?? null
  } else if (isDB) {
    const dbChip = build['size']
    const dbPhys = dbChip ? DB_PHYS[dbChip.qbFull] : null
    heightStr = dbPhys ? fmtHeight(dbPhys.height) : (dbChip?.height ? fmtHeight(dbChip.height) : null)
    weightLbs = dbPhys ? dbPhys.weight : (dbChip?.weight ?? null)
  } else if (isTE) {
    const tePhys = build['size'] ? ALL_TE_PHYS[build['size'].qbFull] : null
    heightStr = tePhys ? fmtHeight(tePhys.height) : null
    weightLbs = tePhys ? tePhys.weight : null
  } else if (isWR) {
    const wrPhys = build['size'] ? ALL_WR_PHYS[build['size'].qbFull] : null
    heightStr = wrPhys ? fmtHeight(wrPhys.height) : null
    weightLbs = wrPhys ? wrPhys.weight : null
  } else if (isRB) {
    const rbPhys = build['size'] ? ALL_RB_PHYS[build['size'].qbFull] : null
    heightStr = rbPhys ? fmtHeight(rbPhys.height) : null
    weightLbs = rbPhys ? rbPhys.weight : null
  } else {
    const bodyPhys = build['size'] ? ALL_QB_PHYS[build['size'].qbFull] : null
    heightStr = bodyPhys ? fmtHeight(bodyPhys.height) : null
    weightLbs = bodyPhys ? bodyPhys.weight : null
  }

  return { heightStr, weightLbs }
}

// Soccer: `isSoccer` with its own `calcOvr` / `calcArch` (the soccer app hands them in, so this file
// never loads the soccer sim), `sizeSlot` (whose height and weight) and `shareLink`
export default function ReportCard({ build, onSimulate, onReset, types = TYPES, hasResult = false, isRB = false, isWR = false, isTE = false, isDB = false, isDL = false, isLB = false, isOL = false, isK = false, isBucket = false, isSoccer = false, isBaseball = false, baseballPos = 'bat', hands = null, calcOvr = null, calcArch = null, sizeSlot = 'strength', shareLink = null, bucketPosition = 'guard', isPlus = false, isCustomMode = false, onOpenCustomModal, onSandboxToggle, sandboxStarters = null, attrMap = ATTR, logoDir = '/logos/', captureFigure, isSalaryMode = false, isVersusMode = false, oppPosition = null, oppFilledCount = 0, oppTotal = null, simLabel = null, soccerSpot = null }) {
  const filled = types.filter(t => build[t])
  // (baseball like soccer: BaseballApp hands in calcOvr / calcArch, so this file never loads the baseball sim)
  // (calcOvr from any mode wins: the college modes hand in theirs, with the college bump, so the build page shows the OVR and
  // the archetype every later screen does. It showed the raw one: 94 here, 95 everywhere after)
  const ovr = isSoccer || isBaseball || calcOvr ? (calcOvr?.(build, types) ?? 0) : isBucket ? calcBucketOVR(build, types, bucketPosition) : isK ? calcOVRK(build, types) : isOL ? calcOVROL(build, types) : isDL ? calcOVRDL(build, types) : isLB ? calcOVRLB(build, types) : isDB ? calcOVRDB(build, types) : isTE ? calcOVRTE(build, types) : isWR ? calcOVRWR(build, types) : isRB ? calcOVRRB(build, types) : calcOVR(build, types)
  const arch = isSoccer || isBaseball ? (calcArch?.(ovr, build, types) ?? '') : isBucket
    ? (bucketPosition === 'big' ? getBucketBigArchetype(ovr, build, types) : getBucketGuardArchetype(ovr, build, types))
    : isK ? getArchetypeK(ovr, build, types) : isOL ? getArchetypeOL(ovr, build, types) : isDL ? getArchetypeDL(ovr, build, types) : isLB ? getArchetypeLB(ovr, build, types) : isDB ? getArchetypeDB(ovr, build, types) : isTE ? getArchetypeTE(ovr, build, types) : isWR ? getArchetypeWR(ovr, build, types) : isRB ? getArchetypeRB(ovr, build, types) : getArchetype(ovr, build, types)
  const balance = calcBalance(build, types)
  const complete = filled.length === types.length
  // The player comp: once the build is complete, who it plays like. A phone shows it under
  // the OVR; on a desktop the report card gets a switch that flips its list over to it.
  const prog = useProgress()
  const who = getUsername(prog.user) || 'Guest'
  const compPos = isBaseball ? baseballPos : isSoccer ? 'st' : isBucket ? (bucketPosition === 'big' ? 'big' : 'guard') : isK ? 'k' : isOL ? 'ol' : isDL ? 'dl' : isLB ? 'lb' : isDB ? 'db' : isTE ? 'te' : isWR ? 'wr' : isRB ? 'rb' : 'qb'
  const comp = useMemo(() => {
    if (!complete) return null
    const c = { sport: isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl', pos: compPos, types, build }
    // (a sport whose comps aren't in career.js yet has none)
    try { return compsFor(c, 1).length ? c : null } catch { return null }
  }, [complete, isBucket, isSoccer, isBaseball, compPos, types, build])
  const [view, setView] = useState('card')   // desktop: 'card' (the trait list) or 'comp'
  useEffect(() => { if (!comp) setView('card') }, [comp])
  // (no in-page ad above the Sandbox card any more: a phone's build screen runs the spin drop-down's 320x50 and the bottom rail only, the owner 11-13)
  // the website on a phone: a second mobile leaderboard (320x50, the spin's unit) above the Starters Only / Sandbox
  // card, flush (owner 11-30; never in the app or ad-free)
  const sandboxAd = !IS_APP && APP_LOOK && !isVersusMode && !!onSandboxToggle
  useEffect(() => {
    if (!sandboxAd || window.innerWidth > 768 || document.documentElement.classList.contains('ads-hidden')) return
    // (the spin panel's 320x50 refresh, 2.5 s in, brings this one with it, lib/ads.js rampSpinAd: asked for here only
    // if that didn't, so the two never knock each other down)
    const t = setTimeout(() => { const el = document.getElementById(SANDBOX_AD_ID); if (el && !el.childElementCount) rampAdd([{ type: SANDBOX_AD_TYPE, selectorId: SANDBOX_AD_ID }]) }, 4000)
    return () => clearTimeout(t)
  }, [sandboxAd])
  const [showChevron, setShowChevron] = useState(true)
  const [showShare, setShowShare]     = useState(false)
  const [showSandboxInfo, setShowSandboxInfo] = useState(false)
  const sandboxInfoRef = useRef(null)
  const panelRef = useRef(null)

  useEffect(() => {
    if (!showSandboxInfo) return
    const onDocClick = e => { if (sandboxInfoRef.current && !sandboxInfoRef.current.contains(e.target)) setShowSandboxInfo(false) }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [showSandboxInfo])

  useEffect(() => {
    const el = panelRef.current
    if (!el) return
    const hide = () => setShowChevron(false)
    el.addEventListener('scroll', hide, { passive: true, once: true })
    return () => el.removeEventListener('scroll', hide)
  }, [])

  const { heightStr, weightLbs } = buildBody(build, { isSoccer, isBaseball, sizeSlot, isOL, isBucket, isK, isDL, isLB, isDB, isTE, isWR, isRB })

  const sandbox = (
    !isVersusMode && !!onSandboxToggle && IS_APP ? (
          <AppSandbox on={!!isCustomMode} onToggle={v => onSandboxToggle?.(v)} onCustomize={onOpenCustomModal} starters={sandboxStarters} />
        ) : !isVersusMode && !!onSandboxToggle && APP_LOOK ? (
          // website: the card on a phone (full width); on desktop Silhouette shows the compact one in its corner
          <div className="rc-sandbox-outer rc-sandbox-outer--app">
            {sandboxAd && <div id={SANDBOX_AD_ID} className="rc-sandbox-ad" />}
            <AppSandbox on={!!isCustomMode} onToggle={v => onSandboxToggle?.(v)} onCustomize={onOpenCustomModal} starters={sandboxStarters} />
          </div>
        ) : !isVersusMode && !!onSandboxToggle ? (
          <div className="rc-sandbox-outer">
            <div className="rc-sandbox-toprow">
              <div
                className={`rc-sandbox-wrap${isCustomMode ? ' rc-sandbox-wrap--active' : ''}`}
                onClick={() => onSandboxToggle?.(!isCustomMode)}
              >
                <div className="rc-sandbox-row">
                  <span className="sil-sandbox-icon">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 3h6" />
                      <path d="M10 3v6.7L4.4 18.9a1.8 1.8 0 0 0 1.6 2.6h12a1.8 1.8 0 0 0 1.6-2.6L14 9.7V3" />
                      <path d="M6.6 15h10.8" />
                    </svg>
                  </span>
                  <span className="sil-sandbox-label">Sandbox mode</span>
                  <label className="plus-toggle">
                    <input type="checkbox" checked={!!isCustomMode} readOnly />
                    <span className="plus-toggle-track" />
                  </label>
                </div>
              </div>
              <div className="rc-sandbox-info" ref={sandboxInfoRef}>
                <button
                  className="rc-sandbox-info-btn"
                  onClick={e => { e.stopPropagation(); setShowSandboxInfo(v => !v) }}
                >?</button>
                {showSandboxInfo && (
                  <div className="rc-sandbox-tooltip">Sandbox results don't count on the profile or leaderboards.</div>
                )}
              </div>
            </div>
            {isCustomMode && (
              <button className="rc-custom-ratings-btn--mobile" onClick={onOpenCustomModal}>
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
        ) : null
  )
  const POS_LONG = { qb: 'Quarterback', rb: 'Running Back', wr: 'Wide Receiver', te: 'Tight End', ol: 'Offensive Line', dl: 'Defensive Line', lb: 'Linebacker', db: 'Defensive Back', k: 'Kicker', guard: 'Guard', big: 'Big', st: 'Striker', bat: 'Batter', pit: 'Pitcher' }

  return (
    <aside className={`panel-right${comp && view === 'comp' ? ' rc-view--comp' : ''}`} ref={panelRef}>
      {!OLD_OVR_PANEL ? (
        <BuildFooter ovr={ovr} filled={filled.length} total={types.length} arch={complete && !/remaining$/.test(arch || '') ? arch : null}
          heightStr={heightStr} weightLbs={weightLbs} hands={isBaseball ? (hands ?? '--') : null}
          posLong={soccerSpot ?? POS_LONG[compPos] ?? compPos}
          ctaLabel={hasResult ? 'View Results' : (simLabel ?? 'Simulate Season')} onSimulate={onSimulate} onShare={() => setShowShare(true)}
          solo={isVersusMode} optsOn={!!isCustomMode}
          sheetNote={<Disclaimer sport={isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'} className="bap-disclaimer--build" />}>
          {sandbox}
        </BuildFooter>
      ) : (<>
      {/* solo: no Simulate button beside the ring (Blacktop, Versus); a phone sets height and weight either side of it */}
      <div className={`ovr-block${isVersusMode ? ' ovr-block--solo' : ''}`}>
        <div className="ovr-ring-row">
          <div className="ovr-hw-mobile">
            <div className="ohm-stat">
              <span className="ohm-val">{heightStr ?? '--'}</span>
              <span className="ohm-lbl">HT</span>
            </div>
            <div className="ohm-stat">
              <span className="ohm-val">{weightLbs ?? '--'}</span>
              <span className="ohm-lbl">WT</span>
            </div>
            {/* baseball: bats / throws, off the build's hand traits (lib/baseballUi.js baseballHands) */}
            {isBaseball && (
              <div className="ohm-stat ohm-stat--hands">
                <span className="ohm-val">{hands ?? '--'}</span>
                <span className="ohm-lbl">B/T</span>
              </div>
            )}
          </div>
          <div className="ovr-ring-wrap">
            <OvrRing ovr={filled.length === 0 ? 0 : ovr} />
            <div className="ovr-ring-inner">
              <div className="ovr-ring-label">OVR</div>
              <div className={`ovr-number ${filled.length > 0 && ovr ? 'lit' : ''}`} style={filled.length > 0 && ovr ? { color: ovrColor(ovr) } : undefined}>
                {filled.length === 0 ? '–' : (ovr ?? '--')}
              </div>
            </div>
          </div>
          {showChevron && (
            <div className="scroll-chevron" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </div>
          )}
        </div>

        <div className="ovr-arch-row">
          {/* until the build is done the archetype is just "N attributes remaining": the slots box says it already */}
          {!/remaining$/.test(arch || '') && <div className={`ovr-arch${!filled.length ? ' ovr-arch-idle' : ''}`}>{arch}</div>}
          {isBaseball && hands && <div className="ovr-arch-hands">BATS/THROWS {hands}</div>}
        </div>

        {complete && !isVersusMode && (
          <button className="share-build-btn" onClick={() => setShowShare(true)}>
            Share Build
          </button>
        )}


        {sandbox}

        {!isVersusMode && (
          <button
            className={`sim-btn${complete ? '' : ' sim-btn-locked'}`}
            onClick={complete ? onSimulate : undefined}
            disabled={!complete}
          >
            {!complete ? `${types.length - filled.length} slots remaining` : hasResult ? 'View Results' : (simLabel ?? 'Simulate Season')}
          </button>
        )}
      </div>

      </>)}

      {comp && (
        <div className="rc-comp-switch" role="tablist" aria-label="Report card or player comp">
          <button type="button" role="tab" aria-selected={view === 'card'} className={view === 'card' ? 'is-on' : ''} onClick={() => setView('card')}>REPORT CARD</button>
          <button type="button" role="tab" aria-selected={view === 'comp'} className={view === 'comp' ? 'is-on' : ''} onClick={() => setView('comp')}>PLAYER COMP</button>
        </div>
      )}
      {comp && <PlayerComp c={comp} who={who} col={who} className="rc-comp" />}

      <div className="build-slots">
        {types.map(t => (
          <BuildSlot key={t} type={t} data={build[t]} attrMap={attrMap} logoDir={logoDir} />
        ))}
        <hr className="bs-bottom-line" />
      </div>

      {!isVersusMode && onReset && (
        <div className="panel-footer">
          <button className="reset-btn" onClick={onReset}>Reset Build</button>
        </div>
      )}

      {/* the fan-project line, at the foot of the build screen */}
      <Disclaimer sport={isBaseball ? 'baseball' : isSoccer ? 'soccer' : isBucket ? 'bucket' : 'nfl'} className="bap-disclaimer--build" />

      {showShare && createPortal(
        <ShareModal ovr={ovr} arch={arch} build={build} types={types} onClose={() => setShowShare(false)}
          isBucket={isBucket} isSoccer={isSoccer} isBaseball={isBaseball} baseballPos={baseballPos} shareLink={shareLink} attrMap={attrMap} position={bucketPosition} isRB={isRB} isWR={isWR} isTE={isTE} isDB={isDB} isDL={isDL} isLB={isLB} isOL={isOL} isK={isK} captureFigure={captureFigure} />,
        document.body
      )}
    </aside>
  )
}
