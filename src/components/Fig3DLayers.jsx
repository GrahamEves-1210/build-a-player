// The model's light over a painted figure (lib/fig3d.js): shade, key light, gloss, the helmet's eye opening flat and
// dark over that light, then black over every part whose trait slot is still empty. Goes straight after the figure's paint overlay, inside the same box.
export default function Fig3DLayers({ fig, build }) {
  const img = (name, cls = '') => <img key={name} src={`${fig.dir}/${name}.webp`} alt="" className={`qb3d-l ${cls}`} draggable={false} />
  const off = keys => (keys.some(k => build?.[k]) ? ' qb3d-dim--off' : '')
  return (<>
    {img('shade', 'qb3d-l--shade')}
    {img('lift', 'qb3d-l--lift')}
    {img('shine', 'qb3d-l--shine')}
    {fig.visor && (
      <svg className="qb3d-l fig3d-visor" viewBox={`0 0 ${fig.visor[0]} ${fig.visor[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <path d={fig.visor[2]} />
      </svg>
    )}
    {Object.entries(fig.dim).map(([name, keys]) => img(`dim-${name}`, `qb3d-dim${off(keys)}`))}
    {fig.ball && img('dim-ball', `qb3d-dim qb3d-dim--ball${off([fig.ball])}`)}
  </>)
}
