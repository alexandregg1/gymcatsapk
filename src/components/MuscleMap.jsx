import { MUSCLES } from '../lib/muscles.js';

const BASE = './assets/anatomy/';

/**
 * Mapa muscular: sobrepõe as imagens roxas de cada músculo no modelo base,
 * com opacidade proporcional ao volume (séries) treinado.
 * counts: { chest: 12, lats: 8, ... }
 */
export default function MuscleMap({ counts }) {
  const max = Math.max(0, ...Object.entries(counts).filter(([k]) => k !== 'other').map(([, v]) => v));
  const layer = (side) =>
    Object.entries(MUSCLES)
      .filter(([, m]) => m.side === side)
      .map(([key, m]) => {
        const v = counts[key] || 0;
        if (!v) return null;
        const op = 0.25 + 0.75 * (v / max);
        return <img key={key} src={BASE + m.img} alt={m.label} style={{ opacity: op }} draggable="false" />;
      });

  return (
    <div>
      <div className="body-maps">
        <div className="body-map-wrap">
          <div className="body-map">
            <img className="base" src={BASE + 'front_model.png'} alt="Frente" draggable="false" />
            {layer('front')}
          </div>
        </div>
        <div className="body-map-wrap">
          <div className="body-map">
            <img className="base" src={BASE + 'back_model.png'} alt="Costas" draggable="false" />
            {layer('back')}
          </div>
        </div>
      </div>
      <div className="legend">
        <span>Menos</span>
        <span className="scale" />
        <span>Mais</span>
      </div>
    </div>
  );
}
