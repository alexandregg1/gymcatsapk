// Armazenamento local (sem banco de dados): perfis + dados por usuário no localStorage
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { todayKey, uid, fromKey, addDays, toKey } from './date.js';

const PROFILES_KEY = 'gymcats:profiles';
const SESSION_KEY = 'gymcats:session';
const THEME_KEY = 'gymcats:theme';
const dataKey = (id) => `gymcats:data:${id}`;

export const AVATARS = ['cat-dumbbell.png', 'cat-clipboard.png', 'cat-yogamat.png'];
export const isCustomAvatar = (a) => typeof a === 'string' && (a.startsWith('data:') || a.startsWith('http'));
export const avatarUrl = (a) => (isCustomAvatar(a) ? a : `./assets/avatars/${a || AVATARS[0]}`);

export const MEALS = [
  { key: 'breakfast', label: 'Café da manhã', icon: '☕' },
  { key: 'lunch', label: 'Almoço', icon: '🍽️' },
  { key: 'dinner', label: 'Jantar', icon: '🌙' },
  { key: 'snacks', label: 'Lanches', icon: '🍎' },
];

export const defaultData = () => ({
  version: 1,
  settings: {
    waterGoal: 2500,
    calorieGoal: 2000,
    stepGoal: 8000,
    cupSize: 250,
    weightKg: 70,
    weightGoal: null,
    weightGoalStart: null,
    galleryPermission: null, // 'full' | 'limited' | 'none' | null
    groqApiKey: '',
    notifications: {
      enabled: false,
      workoutTime: '08:00',
      waterEnabled: true,
      waterInterval: 120, // minutos
      waterStart: '08:00',
      waterEnd: '22:00',
      stepsTime: '19:00',
    },
    google: { clientId: '', connected: false, lastSync: null, pushWorkouts: true },
    stepSensor: { enabled: true },
  },
  workouts: [],
  logs: [],
  cardioLogs: [],
  water: {},
  steps: {},
  meals: {},
  measurements: [],
  favoriteExercises: [],
  customExercises: [],
  notifLog: {},
  activeSession: null,
});

const read = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// Mescla com padrões para manter compatibilidade com dados antigos
const hydrate = (d) => {
  const base = defaultData();
  if (!d) return base;
  return {
    ...base,
    ...d,
    settings: {
      ...base.settings,
      ...(d.settings || {}),
      notifications: { ...base.settings.notifications, ...(d.settings?.notifications || {}) },
      google: { ...base.settings.google, ...(d.settings?.google || {}) },
      stepSensor: { ...base.settings.stepSensor, ...(d.settings?.stepSensor || {}) },
    },
  };
};

export async function hashPin(pin) {
  if (!pin) return null;
  const text = `gymcats:${pin}`;
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback (contextos não seguros, ex.: http na rede local)
  let h = 5381;
  for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return `djb2-${h >>> 0}`;
}

const StoreCtx = createContext(null);

export function StoreProvider({ children }) {
  const [profiles, setProfiles] = useState(() => read(PROFILES_KEY, []));
  const [userId, setUserId] = useState(() => {
    const s = read(SESSION_KEY, null);
    return s && read(PROFILES_KEY, []).some((p) => p.id === s) ? s : null;
  });
  const [data, setData] = useState(() => (userId ? hydrate(read(dataKey(userId), null)) : null));
  const [theme, setThemeState] = useState(() => localStorage.getItem(THEME_KEY) || 'system');

  // Tema: 'system' remove o atributo e deixa o CSS seguir prefers-color-scheme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    if (meta) meta.setAttribute('content', dark ? '#121016' : '#f7f5fb');
  }, [theme]);

  useEffect(() => {
    if (userId && data) write(dataKey(userId), data);
  }, [userId, data]);

  const user = profiles.find((p) => p.id === userId) || null;

  /** update(fn): fn recebe uma cópia mutável dos dados */
  const update = useCallback((fn) => {
    setData((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }, []);

  const saveProfiles = (list) => {
    setProfiles(list);
    write(PROFILES_KEY, list);
  };

  const createProfile = async ({ name, pin, avatar }) => {
    const p = { id: uid(), name: name.trim(), avatar, pinHash: await hashPin(pin), createdAt: Date.now() };
    saveProfiles([...profiles, p]);
    write(dataKey(p.id), defaultData());
    login(p.id);
    return p;
  };

  const login = (id) => {
    setUserId(id);
    write(SESSION_KEY, id);
    setData(hydrate(read(dataKey(id), null)));
  };

  const logout = () => {
    setUserId(null);
    setData(null);
    localStorage.removeItem(SESSION_KEY);
  };

  const updateProfile = async (patch) => {
    const next = { ...patch };
    if ('pin' in next) {
      next.pinHash = await hashPin(next.pin);
      delete next.pin;
    }
    saveProfiles(profiles.map((p) => (p.id === userId ? { ...p, ...next } : p)));
  };

  const deleteProfile = (id) => {
    localStorage.removeItem(dataKey(id));
    saveProfiles(profiles.filter((p) => p.id !== id));
    if (id === userId) logout();
  };

  const exportBackup = () => ({ app: 'gymcats', exportedAt: new Date().toISOString(), profile: { ...user, pinHash: user.pinHash }, data });

  const importBackup = (json, { asNew = false } = {}) => {
    if (!json || json.app !== 'gymcats' || !json.data) throw new Error('Arquivo de backup inválido');
    const incoming = hydrate(json.data);
    if (asNew || !userId) {
      const p = { ...json.profile, id: profiles.some((x) => x.id === json.profile?.id) ? uid() : json.profile?.id || uid() };
      p.name = p.name || 'Importado';
      saveProfiles([...profiles, p]);
      write(dataKey(p.id), incoming);
      login(p.id);
    } else {
      setData(incoming);
    }
  };

  const value = useMemo(
    () => ({
      profiles, user, data, update, theme, setTheme: setThemeState,
      createProfile, login, logout, updateProfile, deleteProfile, exportBackup, importBackup,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profiles, user, data, theme]
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);

/* ---------- Seletores / cálculos derivados ---------- */

export const trainedDays = (logs) => new Set((logs || []).map((l) => l.date));

/** Todos os dias em que o usuário registrou qualquer ação no GymCats (treino, cardio, nutrição, água, passos ou medidas) */
export function activeDays(data) {
  const days = new Set();
  if (!data) return days;
  if (Array.isArray(data)) return trainedDays(data);
  for (const l of data.logs || []) if (l?.date) days.add(l.date);
  for (const c of data.cardioLogs || []) if (c?.date) days.add(c.date);
  for (const m of data.measurements || []) if (m?.date) days.add(m.date);
  for (const [k, ml] of Object.entries(data.water || {})) if (+ml > 0) days.add(k);
  for (const [k, st] of Object.entries(data.steps || {})) if (+st > 0) days.add(k);
  for (const [k, mealMap] of Object.entries(data.meals || {})) {
    if (mealMap && Object.values(mealMap).some((arr) => Array.isArray(arr) && arr.length > 0)) days.add(k);
  }
  return days;
}

/** Sequência de dias consecutivos com qualquer atividade no GymCats (se hoje ainda não registrou, conta até ontem) */
export function computeStreak(dataOrLogs) {
  const days = activeDays(dataOrLogs);
  let d = new Date();
  if (!days.has(toKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(toKey(d))) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export const workoutsForWeekday = (workouts, wd) => workouts.filter((w) => (w.days || []).includes(wd));

export const waterOn = (data, k = todayKey()) => data.water[k] || 0;
export const stepsOn = (data, k = todayKey()) => data.steps[k] || 0;

export function mealsOn(data, k = todayKey()) {
  const m = data.meals[k] || {};
  return { breakfast: m.breakfast || [], lunch: m.lunch || [], dinner: m.dinner || [], snacks: m.snacks || [] };
}

export function nutritionTotals(meals) {
  const all = Object.values(meals).flat();
  return all.reduce(
    (t, f) => ({ kcal: t.kcal + (+f.kcal || 0), protein: t.protein + (+f.protein || 0), carbs: t.carbs + (+f.carbs || 0), fat: t.fat + (+f.fat || 0) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export const logsInRange = (logs, days) => {
  if (!days) return logs;
  const min = toKey(addDays(new Date(), -days + 1));
  return logs.filter((l) => l.date >= min);
};

export const sortByDate = (arr) => [...arr].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

/** Peso atual do usuário (última medição registrada ou peso padrão nas configurações) */
export function latestWeightKg(data) {
  const list = sortByDate(data?.measurements || []);
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].weight != null && +list[i].weight > 0) return +list[i].weight;
  }
  return +data?.settings?.weightKg || 70;
}

export { fromKey };
