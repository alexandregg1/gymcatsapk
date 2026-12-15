import { useEffect, useState } from 'react';
import { useStore } from './lib/store.jsx';
import { ToastHost, toast } from './components/UI.jsx';
import BottomNav from './components/BottomNav.jsx';
import TrainingSheet from './components/TrainingSheet.jsx';
import Login from './screens/Login.jsx';
import Home from './screens/Home.jsx';
import Evolution from './screens/Evolution.jsx';
import Nutrition from './screens/Nutrition.jsx';
import Cardio from './screens/Cardio.jsx';
import MyWorkouts from './screens/MyWorkouts.jsx';
import WorkoutEditor from './screens/WorkoutEditor.jsx';
import Session from './screens/Session.jsx';
import WorkoutShare from './screens/WorkoutShare.jsx';
import Settings from './screens/Settings.jsx';
import { useReminders } from './lib/notifications.js';
import { syncStepsSilent, isNativeHealth } from './lib/googleHealth.js';
import {
  isNativeStepSensor,
  getStepSensorAvailability,
  hasStepSensorPermission,
  startStepSensor,
  stopStepSensor,
  addStepSensorListener,
} from './lib/stepSensor.js';
import { todayKey } from './lib/date.js';
import { parseRoute, recordRoute, installHardwareBack } from './lib/router.js';

export { navigate } from './lib/router.js';

export default function App() {
  const { user, data, update } = useStore();
  const [route, setRoute] = useState(parseRoute);
  const [sheet, setSheet] = useState(false);

  // Sincroniza passos do Health Connect (inclui Samsung Health) automaticamente ao abrir/voltar ao app
  useEffect(() => {
    if (!user || !data || !isNativeHealth()) return;
    let lastRun = 0;
    const syncNow = async () => {
      if (Date.now() - lastRun < 60_000) return;
      lastRun = Date.now();
      const steps = await syncStepsSilent();
      if (steps != null) {
        const k = todayKey();
        update((d) => {
          d.steps[k] = Math.max(d.steps[k] || 0, steps);
          d.settings.google.connected = true;
          d.settings.google.lastSync = Date.now();
        });
      }
    };
    syncNow();
    const onVisible = () => { if (!document.hidden) syncNow(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', syncNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', syncNow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Captura automática de passos pelo sensor de hardware do Android (TYPE_STEP_COUNTER)
  const stepSensorEnabled = !!data?.settings?.stepSensor?.enabled;
  useEffect(() => {
    if (!user || !data || !isNativeStepSensor() || !stepSensorEnabled) {
      if (isNativeStepSensor()) stopStepSensor();
      return;
    }
    let cancelled = false;
    let handle = null;

    const applySteps = (steps, date) => {
      if (typeof steps !== 'number' || steps <= 0) return;
      const k = date || todayKey();
      update((d) => {
        if (steps > (d.steps[k] || 0)) d.steps[k] = steps;
      });
    };

    const init = async () => {
      const avail = await getStepSensorAvailability();
      if (cancelled || !avail?.available) return;
      const granted = await hasStepSensorPermission();
      if (cancelled || !granted) return;

      handle = await addStepSensorListener((ev) => {
        if (!cancelled) applySteps(ev?.steps, ev?.date);
      });
      const res = await startStepSensor().catch(() => null);
      if (!cancelled && res) applySteps(res.steps, res.date);
    };

    init();
    const onVisible = () => { if (!document.hidden && !handle) init(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('gymcats:step-sensor-start', init);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('gymcats:step-sensor-start', init);
      handle?.remove?.();
      stopStepSensor();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, stepSensorEnabled]);

  useEffect(() => {
    const on = () => {
      recordRoute();
      setRoute(parseRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    const uninstallBack = installHardwareBack(() => toast('Toque em voltar novamente para sair'));
    return () => {
      window.removeEventListener('hashchange', on);
      uninstallBack();
    };
  }, []);

  useReminders();

  if (!user || !data) return (<><Login /><ToastHost /></>);

  let screen;
  switch (route.name) {
    case 'evolucao': screen = <Evolution />; break;
    case 'nutricao': screen = <Nutrition />; break;
    case 'cardio': screen = <Cardio />; break;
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
