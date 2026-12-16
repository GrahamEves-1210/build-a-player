import { minigameOpen } from '../../lib/ads'
import { useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FootSlot } from './ovh-modes/Foot'
import { GAMES, traitValue, simRate } from '../../lib/minigames'
import { engineFor, BUCKET_GAMES, SOCCER_GAMES, BASEBALL_GAMES } from '../../lib/mg'
import { seeded } from '../../lib/rng'
import { momentSituation } from '../../lib/situations'
import { valToGrade } from '../../utils/simulation'
import { sfx } from '../../lib/juice'
import { IS_APP } from '../../lib/platform'
import WatchVideo from './WatchVideo'
import { REWARDED_ON, rewardedReady } from '../../lib/rewardedAd'
import MgStage from './MgStage'
import MgDemo from './MgDemo'

// The quick skill games. <MiniGame game build seed onDone /> shows the card, plays the game on its
// own full-screen stage (MgStage) and reports { score, hit, note, raw, out }. The games themselves
// are in lib/mg/. A test can finish any game through window.__bapMini.finish(score).
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
// practice and camp have no playoff game behind them: these games still need a score, so they get one that fits
// (baseball's moments too: the inning, the outs, the men on and the count are the moment)
const NEEDS_SCORE = new Set(['two-minute', 'clutch-shot', 'goal-line', 'game-winner', 'onside', 'at-bat', 'walk-off', 'steal-second', 'strike-out', 'escape-jam'])

// retry (Career, app): a miss can be played again for a video, once
// labV (the test lab): plays at this grade instead of the build's
// sim (Career's Mini Games switch): no game, the trait decides, about as an average player would do
// demoCast (basketball Franchise): the how-to plays with the real men on the floor (cast), as the game itself will
export default function MiniGame({ home = 'team', superBowl = null, game, build, seed = 'x', onDone, autoStart = false, hard = false, retry = false, redo = false, lock = null, team = null, opp = null, pos = null, cast = null, demoCast = false, situation = null, weather = null, labV = null, sim = false, onSkipAll = null, empty = false, children = null }) {
  const def = GAMES[game]
  // its own address, with no ads on it, for as long as it's open
  useEffect(() => (sim ? undefined : minigameOpen()), [sim])
  const [stage, setStage] = useState(autoStart ? 'play' : 'intro')
  const [result, setResult] = useState(null)
  const [tries, setTries] = useState(0)          // replays bought with a video (one at most)
  // redo (the combine): one more run of any result, free, and the better of the two counts
  const [first, setFirst] = useState(null)
  const offerRedo = redo && !first && labV == null
  const offerRetry = REWARDED_ON && rewardedReady() && retry && IS_APP && tries === 0 && !redo
  // hard (training camp): played as if the trait were a notch or two lower (70%), so a
  // maxed build still has to earn it. The header shows the real grade, never the handicap.
  const real = labV ?? traitValue(game, build)
  // a mercy rule: each miss in a row at this game plays the next one about 3/4 of a grade
  // easier (two at most); a make resets it. The header still shows the real grade.
  const missKey = `bap_mg_miss_${game}`
  const [ease] = useState(() => { if (labV != null) return 0; try { return Math.min(2, Number(localStorage.getItem(missKey)) || 0) } catch { return 0 } })
  const v = Math.min(11, (hard ? Math.max(1, real * 0.7) : real) + ease * 0.75)
  const lockKey = lock ? `bap_mg_${lock}` : null
  const unlock = () => { if (lockKey) try { localStorage.removeItem(lockKey) } catch {} }
  // (read once as it opens: the dev server's StrictMode runs the effects twice, and the second check found the lock this
  // very run had just set, booking a drill that had only started as a miss)
  const [leftAtOpen] = useState(() => { if (!lockKey || sim) return false; try { return !!localStorage.getItem(lockKey) } catch { return false } })
  const done = r => {
    if (result) return
    const perfect = !!r.raw && r.raw.of > 0 && r.raw.made === r.raw.of
    // the game's own call decides (camp is already tougher through the handicap above)
    const out = { score: clamp(r.score, 0, 1), hit: perfect || (r.hit ?? r.score >= 0.5), note: r.note ?? null, raw: r.raw ?? null, out: !!r.out }
    if (labV == null) try { if (out.hit) localStorage.removeItem(missKey); else localStorage.setItem(missKey, String(Math.min(2, ease + 1))) } catch {}
    if (first) {
      // the redo's in: the better run counts
      const best = out.score >= first.score ? out : first
      setResult({ ...out, note: best === out ? 'The redo counts' : 'The first run counts' }); setStage('done')
      unlock(); onDone?.(best); return
    }
    setResult(out); setStage('done')
    // one redo on offer, or a miss that can still be replayed: the player's call
    if (offerRedo) return
    if (!out.hit && offerRetry) return
    unlock(); onDone?.(out)
  }
  // Career (lock): a drill that was started and never finished (a reload, a closed app) is a
  // miss. The game is seeded, so replaying it after a reload was a free practice run
  // (turned off from the card itself, this moment simulates too)
  useEffect(() => {
    if (!sim) return
    unlock()
    const hit = seeded(`mg-sim-${seed}`)() < simRate(game, v)   // (lib/minigames.js: a striker's chances at their real rates)
    onDone?.({ score: hit ? 0.7 : 0.3, hit, note: null, raw: null, out: false })
  }, [sim]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (sim || !lockKey) return
    if (leftAtOpen) { unlock(); onDone?.({ score: 0, hit: false, note: 'Left before it finished: counted as a miss', raw: null, out: false }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sim && lockKey && stage === 'play') try { localStorage.setItem(lockKey, '1') } catch {} }, [stage]) // eslint-disable-line react-hooks/exhaustive-deps
  // a test hook for the dev server only (a live build has no way to force a score)
  const doneRef = useRef(done); doneRef.current = done
  useEffect(() => { if (!import.meta.env.DEV) return; window.__bapMini = { finish: s => doneRef.current({ score: s, hit: s >= 0.5 }) }; return () => { delete window.__bapMini } }, [])
  // the result card comes into view: the page can be left anywhere when the full-screen game closes (after a trial
  // it sat scrolled past the card, the REDO and KEEP IT buttons off the top of the screen)
  const root = useRef(null)
  const footEl = useContext(FootSlot)
  useEffect(() => {
    if (stage !== 'done') return
    const el = root.current, r = el?.getBoundingClientRect()
    if (r && (r.top < 64 || r.bottom > window.innerHeight - 140)) el.scrollIntoView({ block: 'center' })
  }, [stage])
  if (!def || sim) return null
  const engine = engineFor(game)
  const shown = situation ?? (NEEDS_SCORE.has(game) ? momentSituation(game, seed, { us: team?.short ?? 'HOME', them: opp?.short && opp.short !== team?.short ? opp.short : 'AWAY' }) : null)
  const sport = SOCCER_GAMES.has(game) ? 'soccer' : BASEBALL_GAMES.has(game) ? 'baseball' : BUCKET_GAMES.has(game) ? 'bucket' : 'nfl'
  const how = engine?.how?.[`${game}:${pos}`] ?? engine?.how?.[game] ?? def.how
  // (the traits this player has: the 40's list covers a QB's Legs and a lineman's Get Off, the cone's four positions)
  const owned = build ? def.traits.filter(t => build[t]) : []
  const traitNames = (owned.length ? owned : def.traits).slice(0, 2).map(t => t.replace(/([A-Z])/g, ' $1').replace('-', ' ')).join(', ').toUpperCase()
  return (
    <div ref={root} className={`mg${result ? (result.hit ? ' is-hit' : ' is-miss') : ''}`}>
      <div className="mg-head"><span className="ag-eyebrow">{def.title}</span><span className="mg-trait">{traitNames}, {valToGrade(real)}{hard && <i className="mg-hard">CAMP, TOUGHER</i>}</span></div>
      {stage === 'intro' && (
        <div className="mg-intro">
          <p>{how}</p>
          {engine && <MgDemo game={game} def={def} pos={pos} sport={sport} team={team} opp={opp} home={home} superBowl={superBowl} empty={empty} situation={situation} cast={demoCast ? cast : null} />}
          {/* (a key moment in a hub that fits a phone: READY is the hub's bottom key, held above the dock, not under
              the preview where it started off the screen, audit 12-15) */}
          {footEl && onSkipAll
            ? createPortal(<button className="ag-btn ag-btn--gold tk-intro-go" onClick={() => { setStage('play'); sfx('whistle') }}>READY</button>, footEl)
            : <button className="ag-btn ag-btn--gold" onClick={() => { setStage('play'); sfx('whistle') }}>READY</button>}
          {onSkipAll && <button className="ag-btn ag-btn--ghost mg-skipall" onClick={() => { sfx('tap'); onSkipAll() }}>TURN OFF KEY MOMENTS</button>}
        </div>
      )}
      {stage === 'play' && <MgStage key={tries} home={home} superBowl={superBowl} game={game} def={def} v={v} arm={labV ?? traitValue('bomb', build)} kick={labV != null || !build?.power ? null : { power: build.power.val ?? 5, accuracy: build.accuracy?.val ?? 5, clutch: build.clutch?.val ?? 5 }} seed={tries ? `${seed}-again` : seed} sport={sport} team={team} opp={opp} pos={pos} cast={cast} situation={shown} weather={weather} empty={empty} onDone={done}>{children}</MgStage>}
      {stage === 'done' && result && (
        <div className="mg-result">
          <b>{result.hit ? (result.score >= 0.85 ? 'ELITE' : 'GOOD') : result.out ? 'OUT OF TIME' : 'NO GOOD'}</b>
          {result.note && <small>{result.note}</small>}
          {offerRedo && (
            <div className="mg-retry">
              <button className="ag-btn ag-btn--gold" onClick={() => { setFirst(result); setTries(1); setResult(null); setStage('play'); sfx('whistle') }}>REDO, BETTER RUN COUNTS</button>
              <button className="ag-btn ag-btn--ghost" onClick={() => { unlock(); onDone?.(result) }}>KEEP IT</button>
            </div>
          )}
          {!result.hit && offerRetry && (
            <div className="mg-retry">
              <WatchVideo label="WATCH A VIDEO TO TRY AGAIN" onReward={() => { setTries(1); setResult(null); setStage('play') }} />
              <button className="ag-btn ag-btn--ghost" onClick={() => onDone?.(result)}>TAKE THE RESULT</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
