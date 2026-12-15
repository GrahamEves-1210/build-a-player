// SKELETONS: flat blocks that hold a list's place while it loads, so the screen doesn't jump when the rows land.
// Each block shines on its own, a beat later per row and per piece (skeleton.css, loaded for the whole site in
// main.jsx), a few passes and then still; still from the start under Reduce Motion. They only exist while something
// is loading.
//   <SkRows n={8} />            a board or a list: a rank, a face, a name, a number
//   <SkRows n={5} avatar={false} rank={false} />
//   <SkCards n={3} />           tall blocks: save slots, cards
//   <SkChips n={10} />          a strip of chips
//   <SkLines n={6} head />      a page of text (the wiki)
//   <i className="sk-b" style={{ ...size, '--sk-d': '120ms' }} />   one block, anywhere (a screen's own shapes)
const W = [62, 48, 71, 55, 66, 44, 58, 69, 51, 63]
export const skDelay = i => ({ '--sk-d': `${i * 90}ms` })   // (row i starts its shine a beat after the row above)
export function SkRows({ n = 8, avatar = true, rank = true, value = true, label = 'Loading', className = '' }) {
  return (
    <div className={`sk sk-rows ${className}`} role="status" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="sk-row" aria-hidden="true" style={skDelay(i)}>
          {rank && <i className="sk-b sk-rank" />}
          {avatar && <i className="sk-b sk-av" />}
          <i className="sk-b sk-line" style={{ width: `${W[i % W.length]}%` }} />
          {value && <i className="sk-b sk-val" />}
        </div>
      ))}
    </div>
  )
}
export function SkCards({ n = 3, label = 'Loading', className = '' }) {
  return (
    <div className={`sk sk-cards ${className}`} role="status" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="sk-card" aria-hidden="true" style={skDelay(i)}><i className="sk-b sk-av sk-av--lg" /><span><i className="sk-b sk-line" style={{ width: `${W[i % W.length]}%` }} /><i className="sk-b sk-line sk-line--sm" style={{ width: `${W[(i + 3) % W.length] - 18}%` }} /></span></div>
      ))}
    </div>
  )
}
export function SkChips({ n = 8, label = 'Loading', className = '' }) {
  return (
    <div className={`sk sk-chips ${className}`} role="status" aria-label={label}>
      {Array.from({ length: n }, (_, i) => <i key={i} className="sk-b sk-chip" aria-hidden="true" style={skDelay(i)} />)}
    </div>
  )
}
export function SkLines({ n = 6, head = false, label = 'Loading', className = '' }) {
  return (
    <div className={`sk sk-lines ${className}`} role="status" aria-label={label}>
      {head && <i className="sk-b sk-line sk-line--head" aria-hidden="true" style={{ width: '38%' }} />}
      {Array.from({ length: n }, (_, i) => <i key={i} className="sk-b sk-line" aria-hidden="true" style={{ width: i % 4 === 3 ? '54%' : `${W[i % W.length] + 28}%`, ...skDelay(i + (head ? 1 : 0)) }} />)}
    </div>
  )
}
