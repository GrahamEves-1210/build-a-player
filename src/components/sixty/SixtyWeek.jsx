// THIS WEEK on the Sixty Feet hub: online rating gained in Sixty Feet games since Monday (New York), the top 5, the
// prize next to each of the top 3 (paid once the week's over by the worker's cron), and his own place under them when
// he's further down. Blacktop's board (app/BlacktopWeek.jsx) on lib/sixtyWeek.js. Not set up yet
// (supabase/sixty_feet.sql): nothing shown.
import { useSixtyWeek, fmtGain, weekLeft, SXW_COINS, SXW_SHOWN } from '../../lib/sixtyWeek'
import { useProgress } from '../../lib/progress'
import { NameTag } from '../app/NameTag'
import { IconCoin } from '../app/icons'

function Row({ r, place, me }) {
  return (
    <div className={`btw-row${me ? ' is-me' : ''}${place <= 3 ? ` is-top${place}` : ''}`} role="listitem">
      <b className="btw-rank">{place}</b>
      <span className="btw-name"><NameTag name={r.name} uid={r.uid} self={me} /><small>{r.games} game{r.games === 1 ? '' : 's'}</small></span>
      <span className="btw-prize">{r.coins ? <><IconCoin size={13} />{r.coins.toLocaleString('en-US')}</> : null}</span>
      <b className={`btw-gain${r.gain < 0 ? ' is-down' : ''}`}>{fmtGain(r.gain)}<small className="btw-unit">RATING</small></b>
    </div>
  )
}

export default function SixtyWeek() {
  const res = useSixtyWeek()
  const uid = useProgress().user?.id ?? null
  if (!res || res.error) return null
  const top = res.rows.slice(0, SXW_SHOWN)
  const at = uid ? res.rows.findIndex(r => r.uid === uid) : -1
  return (
    <section className="btw" aria-label="Rating gained this week">
      <div className="btl-sec"><span className="btl-sec-title">THIS WEEK, ONLINE RATING</span><span className="btw-left">{weekLeft()}</span></div>
      {top.length === 0
        ? <p className="btr-empty"><b>NO RATED GAMES YET</b><span>RATING GAINED IN SIXTY FEET SINCE MONDAY</span></p>
        : <div className="btw-list" role="list">
            {top.map((r, i) => <Row key={r.uid} r={r} place={i + 1} me={r.uid === uid} />)}
            {at >= SXW_SHOWN && <Row r={res.rows[at]} place={at + 1} me />}
          </div>}
      <p className="btw-note">TOP 3 PAID <b>{SXW_COINS.map(n => n.toLocaleString('en-US')).join(' / ')}</b> COINS. ENDS SUNDAY MIDNIGHT ET</p>
    </section>
  )
}
