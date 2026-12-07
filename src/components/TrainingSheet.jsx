import { useState } from 'react';
import { Sheet } from './UI.jsx';
import { IEdit, IUpload, IBolt, IList, IChevR, IChevL } from './Icons.jsx';
import { navigate } from '../lib/router.js';
import { useStore } from '../lib/store.jsx';
import { startSession } from '../lib/session.js';

export default function TrainingSheet({ onClose }) {
  const { data, update } = useStore();
  const [step, setStep] = useState('root');
  const go = (fn) => () => { onClose(); fn(); };

  const Opt = ({ icon: Icon, title, desc, onClick }) => (
    <button className="option" onClick={onClick}>
      <span className="ico"><Icon /></span>
      <span className="grow" style={{ flex: 1 }}>
        <b>{title}</b>
        <span className="muted small">{desc}</span>
      </span>
      <IChevR width="18" height="18" className="muted" />
    </button>
  );

  return (
    <Sheet title={step === 'root' ? 'Treinos' : 'Criar treino'} onClose={onClose}>
      {data.activeSession && step === 'root' && (
        <button className="btn block" style={{ marginBottom: 12 }} onClick={go(() => navigate('sessao'))}>
          Continuar treino em andamento
        </button>
      )}
      {step === 'root' ? (
        <>
          <Opt icon={IEdit} title="Criar treino" desc="Monte manualmente ou importe de TXT, PDF ou foto" onClick={() => setStep('create')} />
          <Opt icon={IBolt} title="Treino livre" desc="Comece agora e adicione exercícios na hora" onClick={go(() => startSession(update, data, null))} />
          <Opt icon={IList} title="Meus treinos" desc={`${data.workouts.length} treino(s) salvo(s)`} onClick={go(() => navigate('treinos'))} />
        </>
      ) : (
        <>
          <Opt icon={IEdit} title="Criar manualmente" desc="Escolha exercícios, séries, repetições e dias" onClick={go(() => navigate('editor', { mode: 'manual' }))} />
          <Opt icon={IUpload} title="Importar treino" desc="Arquivo .txt, .pdf ou foto da ficha" onClick={go(() => navigate('editor', { mode: 'import' }))} />
          <button className="btn outline block" onClick={() => setStep('root')}><IChevL width="16" height="16" /> Voltar</button>
        </>
      )}
    </Sheet>
  );
}
