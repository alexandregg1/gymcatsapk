import { IHome, IChart, IPlus, IApple } from './Icons.jsx';
import { navigate } from '../lib/router.js';

export default function BottomNav({ current, onPlus }) {
  const item = (name, label, Icon) => (
    <button className={current === name || (name === 'home' && !['evolucao', 'nutricao', 'treinos', 'config'].includes(current)) ? 'active' : ''} onClick={() => navigate(name)}>
      <Icon />
      <span>{label}</span>
    </button>
  );
  return (
    <nav className="nav">
      <div className="nav-inner">
        {item('home', 'Início', IHome)}
        {item('evolucao', 'Evolução', IChart)}
        <button aria-label="Treinos" onClick={onPlus}>
          <span className={`plus ${current === 'treinos' ? 'active' : ''}`}><IPlus /></span>
        </button>
        {item('nutricao', 'Nutrição', IApple)}
      </div>
    </nav>
  );
}
