// COMMUNITY ROSTERS: the roster menu's IMPORT view (EraPick.jsx RosterPanel). The roster files players have shared for
// this sport, most downloads first, like a standings table: rank, name, who shared it and when, downloads. A tap
// checks the file and offers USE; the player who shared one can rename it, replace its file or delete it. Importing a
// file from this device stays, under the list (fileFlow: EraPick's own steps). Data: lib/communityRosters.js.
import { useEffect, useRef, useState } from 'react'
import { listCommunity, fetchCommunity, countDownload, shareRoster, editRoster, deleteRoster, whoAmI, checkName, MAX_SHARED } from '../../lib/communityRosters'
import { listRosters, loadRoster, validateRoster, MAX_BYTES } from '../../lib/customRosters'
import { SectionHead } from '../ui/Bap'
import { IconDoc, IconArrow } from './icons'
import { sfx } from '../../lib/juice'
import { skDelay } from './Skeleton'
import './community-rosters.css'

const SHOWN = 8
const dateOf = s => { try { return new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) } catch { return '' } }
const num = n => Number(n || 0).toLocaleString('en-US')

// a .json file off this device, read and checked → { ok, roster, errors } (the same checks as the file import)
async function readFile(f, sport) {
  if (!f) return null
  if (f.size > MAX_BYTES) return { ok: false, errors: ['This file is over 1.5 MB. A roster file has to be smaller than that.'] }
  let body = ''
  try { body = await f.text() } catch { return { ok: false, errors: ['This file could not be read.'] } }
  const v = validateRoster(body)
  if (v.ok && v.roster.sport !== sport) return { ok: false, errors: [`This is a ${v.roster.sport === 'nba' ? 'basketball' : 'football'} roster.`] }
  return v
}

export default function CommunityRosters({ sport, sportWord, install, fileFlow, close }) {
  const [list, setList] = useState({ state: 'loading', rows: [] })
  const [me, setMe] = useState(null)
  const [open, setOpen] = useState(null)       // the row being looked at: { id, v (its check), note }
  const [edit, setEdit] = useState(null)       // the row of his own being edited: { id, name, file (checked), note, busy }
  const [ask, setAsk] = useState(null)         // the row a delete is being asked about
  const [share, setShare] = useState(null)     // the share form: { pick (saved id | 'file'), file, name, note, busy }
  const [showFile, setShowFile] = useState(false)
  const editFileRef = useRef(null), shareFileRef = useRef(null)

  const load = () => listCommunity(sport).then(r => setList({ state: r.state, rows: r.rows ?? [] }))
  useEffect(() => { let on = true; listCommunity(sport).then(r => on && setList({ state: r.state, rows: r.rows ?? [] })); whoAmI().then(u => on && setMe(u)); return () => { on = false } }, [sport])
  const ready = list.state === 'ok'
  const rows = list.rows
  const mine = me ? rows.filter(r => r.owner === me.id).length : 0

  // ── look at one, then USE it ──
  const look = async row => {
    if (open?.id === row.id) { setOpen(null); sfx('tap'); return }
    sfx('tap'); setAsk(null); setEdit(null)
    setOpen({ id: row.id, v: null, note: null })
    const v = await fetchCommunity(row)
    setOpen(o => (o?.id === row.id ? { ...o, v } : o))
  }
  const use = row => {
    const v = open?.v
    if (!v?.ok) return
    try {
      install(v.roster)   // (saves it on this device and starts with it; throws in plain words when it can't)
      countDownload(row)  // (once per account or device; nothing waits on it)
    } catch (err) { setOpen(o => ({ ...o, note: err?.message ?? 'The roster was not saved.' })); sfx('deny') }
  }

  // ── his own: rename, replace the file, delete ──
  const startEdit = row => { sfx('tap'); setOpen(null); setAsk(null); setEdit({ id: row.id, name: row.name, file: null, note: null, busy: false }) }
  const saveEdit = async row => {
    const n = checkName(edit.name)
    if (!n.ok) { setEdit(e => ({ ...e, note: n.error })); sfx('deny'); return }
    setEdit(e => ({ ...e, busy: true, note: null }))
    try {
      const out = await editRoster(row, { name: n.name !== row.name ? n.name : null, roster: edit.file?.ok ? edit.file.roster : null })
      setList(l => ({ ...l, rows: l.rows.map(r => (r.id === row.id ? { ...r, ...out } : r)) })); setEdit(null); sfx('tap')
    } catch (err) { setEdit(e => ({ ...e, busy: false, note: err?.message ?? 'The change was not saved.' })); sfx('deny') }
  }
  const doDelete = async row => {
    try { await deleteRoster(row); setAsk(null); setList(l => ({ ...l, rows: l.rows.filter(r => r.id !== row.id) })); sfx('deny') }
    catch (err) { setAsk(null); setOpen({ id: row.id, v: { ok: false, errors: [err?.message ?? 'The roster was not deleted.'] }, note: null }) }
  }

  // ── share one of his ──
  const saved = listRosters(sport)
  const startShare = () => {
    sfx('tap')
    if (!me) { close(); window.dispatchEvent(new CustomEvent('bap:auth')); return }
    const first = saved[0]
    setShare(s => (s ? null : { pick: first?.id ?? 'file', file: null, name: first?.name ?? '', note: null, busy: false }))
  }
  const sharePick = id => { const r = saved.find(x => x.id === id); setShare(s => ({ ...s, pick: id, name: r?.name ?? s.file?.roster?.name ?? '', note: null })); sfx('tap') }
  const doShare = async () => {
    const roster = share.pick === 'file' ? (share.file?.ok ? share.file.roster : null) : loadRoster(share.pick)
    if (!roster) { setShare(s => ({ ...s, note: share.pick === 'file' ? 'Choose a roster file first.' : 'This roster is no longer saved on this device.' })); sfx('deny'); return }
    setShare(s => ({ ...s, busy: true, note: null }))
    try {
      const { id: _id, ...file } = roster
      const row = await shareRoster(sport, share.name, file)
      setShare(null); sfx('tap')
      setList(l => ({ ...l, rows: [...l.rows, row] }))
      load()
    } catch (err) { setShare(s => ({ ...s, busy: false, note: err?.message ?? 'The roster was not shared.' })); sfx('deny') }
  }

  const fileRow = (
    <button type="button" className="bap-row ag-mrow era-mrow" aria-expanded={showFile || !ready} onClick={() => { setShowFile(v => !v); sfx('tap') }}>
      <span className="ag-mrow-ico" aria-hidden="true"><IconDoc size={20} /></span>
      <span className="bap-row-title">Import from file</span>
      <span className="ag-mrow-end"><small>.JSON</small></span>
    </button>
  )

  return (
    <div className="crr">
      {list.state === 'loading' && (
        <div className="crr-table sk" role="status" aria-label="Loading the list">
          <div className="crr-head" aria-hidden="true"><span>#</span><span>ROSTER</span><span>DOWNLOADS</span></div>
          {[62, 48, 70, 55, 44].map((w, i) => (
            <div key={i} className="crr-row" aria-hidden="true" style={skDelay(i)}>
              <div className="crr-main sk-piece-row">
                <span className="crr-rank crr-sk-rank">{i + 1}</span>
                <span className="crr-txt"><i className="sk-b crr-sk-name" style={{ width: `${w}%` }} /><i className="sk-b crr-sk-sub" style={{ width: `${w + 14}%` }} /></span>
                <span className="crr-dl"><i className="sk-b crr-sk-dl" /></span>
              </div>
            </div>
          ))}
        </div>
      )}
      {(list.state === 'missing' || list.state === 'error') && (
        <div className="crr-off" role="status">
          <b>{list.state === 'missing' ? 'Community rosters aren\'t available yet' : 'Community rosters could not be loaded'}</b>
          {list.state === 'error' && <button type="button" className="era-link" onClick={() => { setList({ state: 'loading', rows: [] }); load(); sfx('tap') }}>Try again</button>}
        </div>
      )}
      {ready && rows.length === 0 && <p className="era-say">No {sportWord} rosters shared yet.</p>}

      {ready && rows.length > 0 && (
        <div className="crr-table" role="list" aria-label={`Community ${sportWord} rosters, most downloaded first`}>
          <div className="crr-head" aria-hidden="true"><span>#</span><span>ROSTER</span><span>DOWNLOADS</span></div>
          {rows.map((r, i) => {
            const own = !!me && r.owner === me.id
            const isOpen = open?.id === r.id, isEdit = edit?.id === r.id, isAsk = ask === r.id
            return (
              <div key={r.id} role="listitem" className={`crr-row${isOpen ? ' is-open' : ''}${own ? ' is-own' : ''}${i === 0 ? ' is-top' : ''}`}>
                <button type="button" className="crr-main" aria-expanded={isOpen} onClick={() => look(r)}>
                  <span className="crr-rank">{i + 1}</span>
                  <span className="crr-txt">
                    <b>{r.name}</b>
                    <small><span className="crr-by">{r.owner_name || 'Guest'}</span> · {dateOf(r.created_at)} · {r.teams} teams</small>
                  </span>
                  <span className="crr-dl">{num(r.downloads)}</span>
                </button>
                {own && !isEdit && !isAsk && (
                  <span className="era-row-acts crr-acts">
                    <button type="button" onClick={() => startEdit(r)} aria-label={`Edit ${r.name}`}>EDIT</button>
                    <button type="button" onClick={() => { setAsk(r.id); setOpen(null); setEdit(null); sfx('tap') }} aria-label={`Delete ${r.name}`}>DELETE</button>
                  </span>
                )}
                {isAsk && (
                  <div className="crr-panel crr-ask" role="alertdialog" aria-label={`Delete ${r.name}`}>
                    <b>Delete {r.name} for everyone?</b>
                    <span className="era-row-acts"><button type="button" onClick={() => setAsk(null)} autoFocus>KEEP</button><button type="button" className="is-del" onClick={() => doDelete(r)}>DELETE</button></span>
                  </div>
                )}
                {isEdit && (
                  <div className="crr-panel">
                    <label className="crr-field"><span>NAME</span>
                      <input className="cr-name-in" value={edit.name} maxLength={40} onChange={e => setEdit(x => ({ ...x, name: e.target.value, note: null }))} autoComplete="off" spellCheck={false} />
                    </label>
                    <input ref={editFileRef} className="era-file-in" type="file" accept=".json,application/json,text/plain" tabIndex={-1} aria-hidden="true"
                      onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; const v = await readFile(f, r.sport); if (v) { setEdit(x => ({ ...x, file: v, note: v.ok ? null : v.errors[0] })); sfx(v.ok ? 'tap' : 'deny') } }} />
                    <button type="button" className="era-link" onClick={() => editFileRef.current?.click()}>{edit.file?.ok ? `New file: ${edit.file.summary.teams} teams · ${edit.file.summary.players} players` : 'Replace the file'}</button>
                    {edit.note && <span className="era-note crr-note">{edit.note}</span>}
                    <span className="crr-btns">
                      <button type="button" className="ag-btn ag-btn--ghost" onClick={() => { setEdit(null); sfx('tap') }}>CANCEL</button>
                      <button type="button" className="ag-btn" disabled={edit.busy} onClick={() => saveEdit(r)}>{edit.busy ? 'SAVING' : 'SAVE'}</button>
                    </span>
                  </div>
                )}
                {isOpen && (
                  <div className="crr-panel" aria-live="polite">
                    {!open.v && <span className="crr-quiet">Checking the file...</span>}
                    {open.v?.ok && <>
                      <span className="era-found">{open.v.summary.teams} teams · {open.v.summary.players} players · {sportWord}</span>
                      {open.v.warnings.map((w, k) => <span key={k} className="crr-quiet">{w}</span>)}
                      {open.note && <span className="era-note crr-note">{open.note}</span>}
                      <button type="button" className="ag-btn era-key" onClick={() => use(r)}>USE THIS ROSTER</button>
                    </>}
                    {open.v && !open.v.ok && <>
                      <span className="crr-quiet">This roster can't be played:</span>
                      <ol className="era-problems">{open.v.errors.slice(0, SHOWN).map((x, k) => <li key={k}>{x}</li>)}</ol>
                    </>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <SectionHead small>Roster files</SectionHead>
      <div className="bap-list ag-mlist">
        {fileRow}
        {ready && (
          <button type="button" className="bap-row ag-mrow era-mrow" aria-expanded={!!share} onClick={startShare}>
            <span className="ag-mrow-ico" aria-hidden="true"><IconArrow size={20} /></span>
            <span className="bap-row-title">{me ? 'Share a roster' : 'Sign in to share a roster'}</span>
            <span className="ag-mrow-end">{me && <small>{mine} OF {MAX_SHARED}</small>}</span>
          </button>
        )}
      </div>

      {share && (
        <div className="crr-share">
          <span className="crr-field"><span>ROSTER</span></span>
          <div className="crr-picks" role="radiogroup" aria-label="Roster to share">
            {saved.map(r => (
              <button key={r.id} type="button" role="radio" aria-checked={share.pick === r.id} className={`crr-pick${share.pick === r.id ? ' is-on' : ''}`} onClick={() => sharePick(r.id)}>
                <b>{r.name}</b><small>{r.teams} teams · {r.players} players</small>
              </button>
            ))}
            <button type="button" role="radio" aria-checked={share.pick === 'file'} className={`crr-pick${share.pick === 'file' ? ' is-on' : ''}`} onClick={() => { sharePick('file'); shareFileRef.current?.click() }}>
              <b>{share.file?.ok ? share.file.summary.name : 'A file on this device'}</b>
              <small>{share.file?.ok ? `${share.file.summary.teams} teams · ${share.file.summary.players} players` : 'Choose a .json roster file'}</small>
            </button>
            <input ref={shareFileRef} className="era-file-in" type="file" accept=".json,application/json,text/plain" tabIndex={-1} aria-hidden="true"
              onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; const v = await readFile(f, sport); if (v) { setShare(s => ({ ...s, pick: 'file', file: v, name: v.ok ? v.roster.name : s.name, note: v.ok ? null : v.errors[0] })); sfx(v.ok ? 'tap' : 'deny') } }} />
          </div>
          <label className="crr-field"><span>NAME ON THE LIST</span>
            <input className="cr-name-in" value={share.name} maxLength={40} onChange={e => setShare(s => ({ ...s, name: e.target.value, note: null }))} autoComplete="off" spellCheck={false} />
          </label>
          {share.note && <span className="era-note crr-note">{share.note}</span>}
          <button type="button" className="ag-btn era-key" disabled={share.busy || mine >= MAX_SHARED} onClick={doShare}>{mine >= MAX_SHARED ? `${MAX_SHARED} SHARED: DELETE ONE FIRST` : share.busy ? 'SHARING' : 'SHARE IT'}</button>
        </div>
      )}

      {(showFile || !ready) && list.state !== 'loading' && <div className="crr-file">{fileFlow}</div>}
    </div>
  )
}
