import { useState } from 'react'
import { motion } from 'motion/react'
import { SPRING_LAYOUT } from '../../../lib/motion'
import { searching } from '../../../lib/liveCounts'
import { sfx, haptic } from '../../../lib/juice'
import { ModeStats } from '../OnlineRecord'
import BlacktopRecent from '../BlacktopRecent'
import BlacktopWeek from '../BlacktopWeek'
import { useCourt } from '../BlacktopCourt'
import { LiveGames, CourtPicker } from '../AppBlacktop'
import { SkewButton } from './kit'
import { SlantTabs } from './SlantTabs'
import { LobbyStage, LobbyFoot, LiveDot, GlyphX } from './LobbyKit'

// The app's Blacktop lobby (UI2, phase 3C): the court you walk up to. The stage (the court's own floor behind the name),
// the three games as chamfered rows (the one picked lit, the players searching each), JOIN <game> LOBBY held over the
// dock with PRACTICE beside it, a friend's game for 1v1, then the record, the games on now, the court and the house
// rules on slanted tabs. App only: BlacktopHubView routes the app here with the same props; every way in is the hub's.

const HUB_MODES = [
  { key: '1v1', tag: '1V1', line: 'GUARD OR BIG', count: 'bt:1', stats: 'bt1' },
  { key: '2v2', tag: '2V2', line: '1 GUARD, 1 BIG', count: 'bt:2', stats: 'bt2' },
  { key: 'koth', tag: 'KING OF THE HILL', line: '3 PLAYERS, EVERY MAN FOR HIMSELF', count: 'bt:koth', stats: 'btk' },
]
const HUB_MODE_KEY = 'bap_bt_mode'

function Friend({ onPickup, onFriend, onJoinCode }) {
  const [code, setCode] = useState('')
  return (
    <div className="u2b-friend">
      {onPickup && <SkewButton variant="secondary" size="sm" className="u2b-pickup" onClick={() => { sfx('tap'); onPickup() }}>PICKUP</SkewButton>}
      <SkewButton variant="ghost" size="sm" className="u2b-pal" onClick={() => { sfx('tap'); onFriend() }}>PLAY A FRIEND</SkewButton>
      <form className="u2b-code" onSubmit={e => { e.preventDefault(); if (code.length >= 4) onJoinCode(code) }}>
        <input value={code} maxLength={8} placeholder="FRIEND'S CODE" aria-label="Friend's code" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        <button type="submit" className="u2b-code-go" disabled={code.length < 4} onPointerDown={() => haptic('light')}>JOIN</button>
      </form>
    </div>
  )
}

const RULES = [
  'A 1v1 starts when both spots are taken, a 2v2 when all four are, King of the Hill when the third man is in. PRACTICE is a run against CPUs: pick the game, the player and the level.',
  'In a 1v1 the spot taken is a guard or a big; a 2v2 squad is a guard and a big. The spot taken is the build made. In King of the Hill each man picks his player and plays him at his own ratings.',
  '1v1 and 2v2: 3:00 to build. Leave or go quiet and the blacktop builds for him, with the ratings off.',
  'King of the Hill: two play, one sits. Score and stay on; get a stop and the crown changes hands. Leaving counts as a loss.',
  <>First to <b>11</b>, 1s and 2s, win by 2. Make it, take it.</>,
  'Chat is filtered, and anyone can be reported.',
]

export default function BlacktopLobby({ onJoin2v2 = null, onJoin1v1 = null, onJoinKoth = null, onPickup, onFriend, onJoinCode, onBack, notice = null, onNotice = null, onPractice = null, onWatch = null, rating = 800, live = {}, onCourt = 0, waiting = null }) {
  const court = useCourt()
  const join = { '1v1': onJoin1v1, '2v2': onJoin2v2, koth: onJoinKoth }
  const modes = HUB_MODES.filter(m => m.key === '1v1' || join[m.key])
  const [key, setKey] = useState(() => { let s = '1v1'; try { s = localStorage.getItem(HUB_MODE_KEY) || '1v1' } catch {} return modes.some(m => m.key === s) ? s : '1v1' })
  const pick = k => { if (k === key) return; setKey(k); sfx('tap'); haptic('light'); try { localStorage.setItem(HUB_MODE_KEY, k) } catch {} }
  const mode = modes.find(m => m.key === key) ?? modes[0]
  const go = join[mode.key]
  const [sec, setSec] = useState('record')
  const liveN = [3, 2, 1].reduce((n, k) => n + (live?.[k]?.length ?? 0), 0)
  const tabs = [{ id: 'record', label: 'RECORD' }, { id: 'live', label: 'LIVE', pip: onWatch && liveN ? liveN : null }, { id: 'court', label: 'COURT' }, { id: 'rules', label: 'RULES' }]
  const stats = mode.key === '1v1' && !onJoin1v1 ? 'h2hB' : mode.stats

  return (
    <div className="ag-screen ag-screen--bucket u2l u2l--blacktop u2-sport--bucket">
      <div className="u2l-scroll">
        <LobbyStage sport="bucket" title="BLACKTOP" line="STREETBALL · ONLINE" onClose={onBack} here={onCourt} rating={rating}
          floor={<img className="u2b-floor" src={court.src} alt="" draggable={false} />} />
        {notice && (
          <button type="button" className="u2b-notice" onClick={onNotice}>
            <span>{notice}</span><GlyphX />
          </button>
        )}
        <div className="u2b-modes" role="radiogroup" aria-label="Game">
          {modes.map(m => {
            const on = m.key === mode.key
            const n = !join[m.key] ? null : searching(waiting, m.count)
            return (
              <button key={m.key} type="button" role="radio" aria-checked={on} className={`u2b-mode${on ? ' is-on' : ''}`}
                onPointerDown={() => haptic('light')} onClick={() => pick(m.key)}>
                <span className="u2b-mode-rim" aria-hidden="true" />
                {on && <motion.span layoutId="u2b-mode-lit" className="u2b-mode-lit" transition={SPRING_LAYOUT} aria-hidden="true" />}
                <b className={`u2b-mode-tag${m.tag.length > 6 ? ' is-long' : ''}`}>{m.tag}</b>
                <span className="u2b-mode-txt">
                  <span>{m.line}</span>
                  {n ? <small><LiveDot />{n} SEARCHING</small> : null}
                </span>
              </button>
            )
          })}
        </div>
        {mode.key === '1v1' && <Friend onPickup={go ? undefined : onPickup} onFriend={onFriend} onJoinCode={onJoinCode} />}
        <SlantTabs className="u2l-tabs" layout="u2l-bt" label="Blacktop" tabs={tabs} value={sec} onChange={setSec} />
        <div className="u2l-body u2b-body">
          {sec === 'record' && <><div className="btl-record"><ModeStats mode={stats} /></div><BlacktopWeek /><BlacktopRecent /></>}
          {sec === 'live' && <LiveGames live={live} onWatch={onWatch} />}
          {sec === 'live' && !(onWatch && liveN) && <p className="u2b-empty">No games on right now. Join a lobby and be the first.</p>}
          {sec === 'court' && <CourtPicker />}
          {sec === 'rules' && <ul className="u2l-how">{RULES.map((r, i) => <li key={i}>{r}</li>)}</ul>}
        </div>
      </div>
      <LobbyFoot>
        {go
          ? <SkewButton variant="primary" breathe className="u2l-go" onClick={() => { sfx('tap'); go() }}>{mode.key === 'koth' ? 'JOIN THE HILL' : `JOIN ${mode.tag} LOBBY`}</SkewButton>
          : null}
        {onPractice && <SkewButton variant="secondary" className="u2l-alt" onClick={() => { sfx('tap'); onPractice() }}>PRACTICE</SkewButton>}
      </LobbyFoot>
    </div>
  )
}
