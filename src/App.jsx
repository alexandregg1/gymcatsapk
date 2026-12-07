import { useEffect, useState } from 'react';
import { useStore } from './lib/store.jsx';
import { ToastHost } from './components/UI.jsx';
import BottomNav from './components/BottomNav.jsx';
import TrainingSheet from './components/TrainingSheet.jsx';
import Login from './screens/Login.jsx';
import Home from './screens/Home.jsx';
import Evolution from './screens/Evolution.jsx';
import Nutrition from './screens/Nutrition.jsx';
import MyWorkouts from './screens/MyWorkouts.jsx';
import WorkoutEditor from './screens/WorkoutEditor.jsx';
import Session from './screens/Session.jsx';
import WorkoutShare from './screens/WorkoutShare.jsx';
import Settings from './screens/Settings.jsx';
import { useReminders } from './lib/notifications.js';

// Roteador por hash: #/rota?param=valor
const parse = () => {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [name, qs] = h.split('?');
  return { name, params: Object.fromEntries(new URLSearchParams(qs || '')) };
};

export { navigate } from './lib/router.js';

export default function App() {
  const { user, data } = useStore();
  const [route, setRoute] = useState(parse);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useReminders();

  if (!user || !data) return (<><Login /><ToastHost /></>);

  let screen;
  switch (route.name) {
    case 'evolucao': screen = <Evolution />; break;
    case 'nutricao': screen = <Nutrition />; break;
    case 'treinos': screen = <MyWorkouts onCreate={() => setSheet(true)} />; break;
    case 'editor': screen = <WorkoutEditor id={route.params.id} mode={route.params.mode} />; break;
    case 'sessao': screen = <Session />; break;
    case 'compartilhar': screen = <WorkoutShare id={route.params.id} />; break;
    case 'config': screen = <Settings />; break;
    default: screen = <Home onPlus={() => setSheet(true)} />;
  }

  const hideNav = route.name === 'sessao' || route.name === 'editor' || route.name === 'compartilhar';

  return (
    <>
      <main className="app">{screen}</main>
      {!hideNav && <BottomNav current={route.name} onPlus={() => setSheet(true)} />}
      {sheet && <TrainingSheet onClose={() => setSheet(false)} />}
      <ToastHost />
    </>
  );
}
