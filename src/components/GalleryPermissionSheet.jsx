import { Sheet } from './UI.jsx';

const OPTIONS = [
  {
    level: 'full',
    title: 'Acesso total',
    desc: 'Permite acesso à galeria completa do aparelho para trocar sua foto de perfil sempre que quiser.',
  },
  {
    level: 'limited',
    title: 'Acesso limitado',
    desc: 'Libera acesso apenas à foto específica que você escolher agora, sem acesso ao restante da galeria.',
  },
  {
    level: 'none',
    title: 'Sem acesso',
    desc: 'Bloqueia o acesso à galeria e mantém apenas os avatares padrão do GymCats.',
  },
];

export default function GalleryPermissionSheet({ current, onChoose, onClose }) {
  return (
    <Sheet title="Permissão da galeria" onClose={onClose}>
      <p className="muted small" style={{ marginBottom: 12 }}>
        Escolha qual nível de acesso à galeria você deseja conceder ao GymCats para selecionar sua foto de perfil:
      </p>
      {OPTIONS.map((opt) => (
        <button
          key={opt.level}
          type="button"
          className={`perm-option ${current === opt.level ? 'active' : ''}`}
          onClick={() => onChoose(opt.level)}
        >
          <div className="row between" style={{ marginBottom: 2 }}>
            <b className="small">{opt.title}</b>
            {current === opt.level && <span className="tag">Atual</span>}
          </div>
          <div className="muted tiny">{opt.desc}</div>
        </button>
      ))}
      <button type="button" className="btn outline block" style={{ marginTop: 6 }} onClick={onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}
