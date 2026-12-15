// Notificações: nativas no Android (Capacitor LocalNotifications) + fallback Web
import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { useStore, workoutsForWeekday, waterOn, stepsOn } from './store.jsx';
import { todayKey } from './date.js';

const ICON = './assets/avatars/cat-dumbbell.png';
const CHANNEL_ID = 'gymcats-reminders';

export const isNative = () => Capacitor.isNativePlatform();
export const notificationsSupported = () => isNative() || 'Notification' in window;

async function ensureChannel() {
  if (!isNative()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Lembretes GymCats',
      description: 'Treino do dia, hidratação e meta de passos',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch { /* canal já existe ou plataforma sem suporte */ }
}

export async function requestPermission() {
  if (isNative()) {
    await ensureChannel();
    const res = await LocalNotifications.requestPermissions();
    if (res.display !== 'granted') throw new Error('Permissão de notificação negada nas configurações do Android');
    return true;
  }
  if (!('Notification' in window)) throw new Error('Este navegador não suporta notificações');
  const p = await Notification.requestPermission();
  if (p !== 'granted') throw new Error('Permissão de notificação negada');
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg?.periodicSync) {
      const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
      if (st.state === 'granted') await reg.periodicSync.register('gymcats-reminders', { minInterval: 3 * 60 * 60 * 1000 });
    }
  } catch { /* opcional */ }
  return true;
}

export async function notify(title, body, tag = 'gymcats', url = './') {
  if (isNative()) {
    try {
      await ensureChannel();
      const id = 9000 + (Math.abs(tag.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 900);
      await LocalNotifications.schedule({
        notifications: [{
          id,
          title,
          body,
          channelId: CHANNEL_ID,
          schedule: { at: new Date(Date.now() + 400) },
          extra: { url },
        }],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const opts = { body, icon: ICON, badge: ICON, tag, data: { url }, vibrate: [120, 60, 120] };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, opts);
      return true;
    }
  } catch { /* cai para a API simples */ }
  try {
    new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}

const parseHHMM = (hhmm) => {
  const [h, m] = (hhmm || '08:00').split(':').map(Number);
  return { hour: isNaN(h) ? 8 : h, minute: isNaN(m) ? 0 : m };
};

const minutesOf = (hhmm) => {
  const { hour, minute } = parseHHMM(hhmm);
  return hour * 60 + minute;
};

/** Agenda lembretes nativos no Android (funcionam mesmo com o app fechado) */
export async function syncNativeReminders(settings) {
  if (!isNative()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    }
    const n = settings?.notifications;
    if (!n?.enabled) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    await ensureChannel();

    const list = [];

    // 1) Treino do dia (diário)
    const wt = parseHHMM(n.workoutTime);
    list.push({
      id: 1001,
      title: 'Hora do treino! 🐾',
      body: 'Abra o GymCats para ver seu treino do dia e manter sua sequência.',
      channelId: CHANNEL_ID,
      schedule: { on: { hour: wt.hour, minute: wt.minute }, repeats: true, allowWhileIdle: true },
    });

    // 2) Beber água (intervalos diários entre waterStart e waterEnd)
    if (n.waterEnabled) {
      const start = minutesOf(n.waterStart);
      const end = minutesOf(n.waterEnd);
      const step = Math.max(30, +n.waterInterval || 120);
      let idx = 0;
      for (let m = start; m <= end && idx < 24; m += step, idx++) {
        list.push({
          id: 2001 + idx,
          title: 'Beba água 💧',
          body: `Lembrete de hidratação · Meta diária: ${settings.waterGoal} ml`,
          channelId: CHANNEL_ID,
          schedule: { on: { hour: Math.floor(m / 60) % 24, minute: m % 60 }, repeats: true, allowWhileIdle: true },
        });
      }
    }

    // 3) Meta de passos (diário)
    const st = parseHHMM(n.stepsTime);
    list.push({
      id: 3001,
      title: 'Meta de passos 👣',
      body: `Confira como está sua meta de ${(settings.stepGoal || 8000).toLocaleString('pt-BR')} passos hoje.`,
      channelId: CHANNEL_ID,
      schedule: { on: { hour: st.hour, minute: st.minute }, repeats: true, allowWhileIdle: true },
    });

    await LocalNotifications.schedule({ notifications: list });
  } catch (e) {
    console.warn('LocalNotifications:', e);
  }
}

/** Mantém lembretes sincronizados (nativo no Android; polling no navegador) */
export function useReminders() {
  const { data, update } = useStore();
  const ref = useRef({ data, update });
  ref.current = { data, update };

  const notifKey = data ? JSON.stringify([data.settings.notifications, data.settings.waterGoal, data.settings.stepGoal]) : '';
  useEffect(() => {
    if (data && isNative()) syncNativeReminders(data.settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifKey]);

  useEffect(() => {
    if (isNative()) return;
    const check = () => {
      const { data: d, update: up } = ref.current;
      if (!d || !d.settings.notifications.enabled) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const n = d.settings.notifications;
      const k = todayKey();
      const now = new Date();
      const mins = now.getHours() * 60 + now.getMinutes();
      const log = d.notifLog?.[k] || {};
      const mark = (patch) => up((x) => { x.notifLog = { [k]: { ...(x.notifLog?.[k] || {}), ...patch } }; });

      if (!log.workout && mins >= minutesOf(n.workoutTime)) {
        const planned = workoutsForWeekday(d.workouts, now.getDay());
        const trainedToday = d.logs.some((l) => l.date === k);
        if (planned.length && !trainedToday) {
          notify('Hora do treino! 🐾', `Hoje é dia de ${planned.map((w) => w.name).join(' / ')}. Bora?`, 'workout', './#/home');
        }
        mark({ workout: true });
      }

      const water = waterOn(d, k);
      if (n.waterEnabled && water < d.settings.waterGoal && mins >= minutesOf(n.waterStart) && mins <= minutesOf(n.waterEnd)) {
        const last = log.water || 0;
        if (Date.now() - last >= n.waterInterval * 60000) {
          if (last) notify('Beba água 💧', `Você bebeu ${water} de ${d.settings.waterGoal} ml hoje.`, 'water', './#/nutricao');
          mark({ water: Date.now() });
        }
      }

      if (!log.steps && mins >= minutesOf(n.stepsTime)) {
        const steps = stepsOn(d, k);
        const goal = d.settings.stepGoal;
        if (steps < goal) notify('Meta de passos 👣', `Faltam ${(goal - steps).toLocaleString('pt-BR')} passos para bater sua meta de hoje.`, 'steps', './#/home');
        mark({ steps: true });
      }
    };
    const t = setInterval(check, 60000);
    const first = setTimeout(check, 4000);
    return () => { clearInterval(t); clearTimeout(first); };
  }, []);
}
