// The model's light over a painted figure (lib/fig3d.js): shade, key light, gloss, then black over every part whose
// trait slot is still empty. Goes straight after the figure's paint overlay, inside the same box.
import { lite } from '../lib/figRes'
import { VisorLens } from './Visor3d'
export default function Fig3DLayers({ fig, build }) {
  const img = (name, cls = '') => <img key={name} src={lite(`${fig.dir}/${name}.webp`)} alt="" className={`qb3d-l ${cls}`} draggable={false} />
  const off = keys => (fig.matte ? ' qb3d-dim--matte' : '') + (keys.some(k => build?.[k]) ? ' qb3d-dim--off' : '')
  return (<>
    {img('shade', 'qb3d-l--shade')}
    {img('lift', 'qb3d-l--lift')}
    {img('shine', 'qb3d-l--shine')}
    {fig.visor ? (
      // (a figure that keeps the live picture's own visor in its eye opening: lib/fig3d.js, the OL)
      <svg className="qb3d-l" viewBox={`0 0 ${fig.visor[0]} ${fig.visor[1]}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs><clipPath id={`fig3d-visor-${fig.dir.split('/').pop()}`}><path d={fig.visor[2]} /></clipPath></defs>
        <image href={fig.live} width={fig.visor[0]} height={fig.visor[1]} preserveAspectRatio="none" clipPath={`url(#fig3d-visor-${fig.dir.split('/').pop()})`} />
      </svg>
    ) : <VisorLens fig={fig} build={build} />}
    {Object.entries(fig.dim).map(([name, keys]) => img(`dim-${name}`, `qb3d-dim${off(keys)}`))}
    {fig.ball && img('dim-ball', `qb3d-dim qb3d-dim--ball${off([fig.ball])}`)}
  </>)
}
