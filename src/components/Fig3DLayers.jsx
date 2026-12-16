// The model's light over a painted figure (lib/fig3d.js): shade, key light, gloss, the live picture's visor in the
// helmet's eye opening over that light, then black over every part whose trait slot is still empty. Goes straight after the figure's paint overlay, inside the same box.
export default function Fig3DLayers({ fig, build }) {
  const img = (name, cls = '') => <img key={name} src={`${fig.dir}/${name}.webp`} alt="" className={`qb3d-l ${cls}`} draggable={false} />
  const off = keys => (keys.some(k => build?.[k]) ? ' qb3d-dim--off' : '')
  const visorId = `fig3d-visor-${fig.dir.split('/').pop()}`
  return (<>
    {img('shade', 'qb3d-l--shade')}
    {img('lift', 'qb3d-l--lift')}
    {img('shine', 'qb3d-l--shine')}
    {fig.visor && (
      // (the live picture inside the eye opening: its own visor, shade and bars, lib/fig3d.js)
      <svg className="qb3d-l fig3d-visor" viewBox={`0 0 ${fig.visor[0]} ${fig.visor[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs><clipPath id={visorId}><path d={fig.visor[2]} /></clipPath></defs>
        <image href={fig.live} width={fig.visor[0]} height={fig.visor[1]} preserveAspectRatio="none" clipPath={`url(#${visorId})`} style={fig.liveDim ? { filter: `brightness(${fig.liveDim})` } : undefined} />
        {fig.veil && <path d={fig.visor[2]} fill="#0d0d0d" opacity={fig.veil} />}
      </svg>
    )}
    {Object.entries(fig.dim).map(([name, keys]) => img(`dim-${name}`, `qb3d-dim${off(keys)}`))}
    {fig.ball && img('dim-ball', `qb3d-dim qb3d-dim--ball${off([fig.ball])}`)}
  </>)
}
