// The box score (BtBox), on its own so the Blacktop hub's RECENT GAMES (app/BlacktopRecent.jsx) can draw a past game's
// without loading the game. BtLive.jsx's final and BOX use it too.
import './btbox.css'

// ── the box score: every man's line, from the referee's own count (sim.js s.stats; online it comes with the
// snapshots, proto.js). The Blacktop final's box (AppBlacktop .btg-box): a side's name on its colour, a row a man.
// 2v2: a block a side, with assists; 1v1 and King of the Hill: one block, each man on his side's colour. FG counts
// the ones and the twos; 2PT the shots from behind the arc. order: the sides top to bottom
const BOX_COLS = [['PTS', x => <b>{x.pts}</b>], ['FG', x => `${x.fgm}-${x.fga}`], ['2PT', x => `${x.tpm}-${x.tpa}`], ['AST', x => x.ast, true],
  ['REB', x => x.reb], ['STL', x => x.stl], ['BLK', x => x.blk], ['TO', x => x.tov]]
export function BtBox({ setup, stats, order = null, title = 'BOX SCORE' }) {
  const koth = setup.mode === 'koth', team = setup.size > 1 && !koth
  const cols = BOX_COLS.filter(c => team || !c[2])
  const men = setup.teams.flatMap((list, t) => list.map(() => t)).map((t, i) => ({ i, t, x: stats?.[i] }))
  const sides = order ?? setup.teams.map((_, t) => t)
  const blocks = team ? sides.map(t => ({ key: t, head: setup.names[t], t, rows: men.filter(m => m.t === t) }))
    : [{ key: 'all', head: title, t: null, rows: sides.flatMap(t => men.filter(m => m.t === t)) }]
  return (
    <div className="btlv-box-wrap" style={{ '--n': cols.length }}>
      {blocks.map(B => (
        <div key={B.key} className={`btlv-box${B.t != null ? ` btlv-t${B.t}` : ' is-all'}`} role="table" aria-label={B.head}>
          <div className="btlv-box-head" role="row"><span>{B.head}</span>{cols.map(([k]) => <span key={k}>{k}</span>)}</div>
          {B.rows.map(m => (
            <div key={m.i} className={`btlv-box-row btlv-t${m.t}${m.i === setup.me ? ' is-me' : ''}`} role="row">
              <span className="btlv-box-name"><span>{setup.looks[m.i]?.label || 'Guest'}</span></span>
              {cols.map(([k, f]) => <span key={k}>{m.x ? f(m.x) : '-'}</span>)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
