import { IHome, IChart, IPlus, IApple, ICardio } from './Icons.jsx';
import { navigate } from '../lib/router.js';

export default function BottomNav({ current, onPlus }) {
  const isHome = current === 'home' || !['evolucao', 'nutricao', 'cardio', 'treinos', 'config'].includes(current);
  const item = (name, label, Icon) => (
    <button className={(name === 'home' ? isHome : current === name) ? 'active' : ''} onClick={() => navigate(name)}>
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
        {item('cardio', 'Cardio', ICardio)}
      </div>
    </nav>
  );
}
