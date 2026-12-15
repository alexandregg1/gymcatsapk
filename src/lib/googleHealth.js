/**
 * Integração de saúde:
 *  - No APK Android (Capacitor): usa o Health Connect nativo (@capgo/capacitor-health), sem precisar de Client ID.
 *  - Na Web (PWA): usa o Google Health API (REST + Google Identity Services OAuth).
 */
import { Capacitor } from '@capacitor/core';
import { Health } from '@capgo/capacitor-health';

export const isNativeHealth = () => Capacitor.isNativePlatform();

/* ==================== Android Health Connect (nativo) ==================== */

export async function connectNativeHealth() {
  const avail = await Health.isAvailable();
  if (!avail.available) {
    try { await Health.openHealthConnectSettings(); } catch { /* ignore */ }
    throw new Error('Instale ou ative o app "Conexão Saúde (Health Connect)" no Android');
  }
  const auth = await Health.requestAuthorization({
    read: ['steps', 'workouts'],
    write: ['calories', 'dietaryWater', 'weight'],
  });
  if (!auth.readAuthorized.includes('steps')) {
    throw new Error('Permissão de leitura de passos não concedida no Health Connect');
  }
  return auth;
}

export async function openHealthSettings() {
  if (isNativeHealth()) await Health.openHealthConnectSettings();
}

async function nativeStepsToday() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const res = await Health.queryAggregated({
    dataType: 'steps',
    startDate: start.toISOString(),
    endDate: new Date().toISOString(),
    bucket: 'day',
    aggregation: 'sum',
  });
  const total = (res?.samples || []).reduce((s, x) => s + (x.value || 0), 0);
  return Math.round(total);
}

async function nativePushWorkout(log) {
  // Estima gasto calórico de musculação (~5.5 kcal/min) e grava no Health Connect
  const kcal = Math.max(15, Math.round(((log.duration || 600) / 60) * 5.5));
  await Health.saveSample({
    dataType: 'calories',
    value: kcal,
    unit: 'kilocalorie',
    startDate: new Date(log.startedAt).toISOString(),
    endDate: new Date(log.endedAt).toISOString(),
    metadata: { workout: `GymCats · ${log.name}` },
  });
}

/* ==================== Web Google Health REST API ==================== */

const API = 'https://health.googleapis.com/v4/users/me';
const SCOPES = [
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly',
  'https://www.googleapis.com/auth/googlehealth.activity_and_fitness',
].join(' ');

let token = null;

function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Não foi possível carregar o login do Google (sem internet?)'));
    document.head.appendChild(s);
  });
}

export async function getToken(clientId, { interactive = true } = {}) {
  if (isNativeHealth()) {
    await connectNativeHealth();
    return 'native';
  }
  if (!clientId) throw new Error('Configure o Client ID do Google em Configurações');
  if (token && token.exp > Date.now() + 60000) return token.value;
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error) return reject(new Error(`Google: ${resp.error_description || resp.error}`));
        token = { value: resp.access_token, exp: Date.now() + (resp.expires_in || 3600) * 1000 };
        resolve(token.value);
      },
      error_callback: (err) => reject(new Error(err?.message || 'Login do Google cancelado')),
    });
    client.requestAccessToken({ prompt: interactive && !token ? 'consent' : '' });
  });
}

export function disconnect() {
  if (!isNativeHealth() && token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token.value, () => {});
  }
  token = null;
}

async function api(clientId, path, init = {}) {
  const t = await getToken(clientId);
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (res.status === 401) token = null;
  if (!res.ok) {
    let msg = `${res.status}`;
    try { msg = (await res.json()).error?.message || msg; } catch { /* ignore */ }
    throw new Error(`Google Health: ${msg}`);
  }
  return res.status === 204 ? null : res.json();
}

function sumSteps(node) {
  if (!node || typeof node !== 'object') return 0;
  if (Array.isArray(node)) return node.reduce((s, n) => s + sumSteps(n), 0);
  let total = 0;
  for (const [k, v] of Object.entries(node)) {
    if (/^(count|stepCount|steps_count|value)$/i.test(k) && (typeof v === 'number' || /^\d+$/.test(v))) total += +v;
    else if (typeof v === 'object') total += sumSteps(v);
  }
  return total;
}

/** Sincronização silenciosa de passos no Android (sem abrir prompt de permissão) */
export async function syncStepsSilent() {
  if (!isNativeHealth()) return null;
  try {
    const avail = await Health.isAvailable();
    if (!avail.available) return null;
    const check = await Health.checkAuthorization({ read: ['steps'] });
    if (!check.readAuthorized.includes('steps')) return null;
    return await nativeStepsToday();
  } catch {
    return null;
  }
}

/** Retorna os passos de hoje (Health Connect no Android; Google Health API na Web) */
export async function syncSteps(clientId) {
  if (isNativeHealth()) {
    const check = await Health.checkAuthorization({ read: ['steps'] });
    if (!check.readAuthorized.includes('steps')) await connectNativeHealth();
    return nativeStepsToday();
  }
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const filter = encodeURIComponent(`steps.interval.start_time >= "${start.toISOString()}"`);
  let total = 0;
  let pageToken = '';
  for (let i = 0; i < 20; i++) {
    const json = await api(clientId, `/dataTypes/steps/dataPoints?pageSize=1000&filter=${filter}${pageToken ? `&pageToken=${pageToken}` : ''}`);
    total += sumSteps(json?.dataPoints || []);
    pageToken = json?.nextPageToken;
    if (!pageToken) break;
  }
  return Math.round(total);
}

/** Envia treino concluído (Health Connect no Android; Google Health API na Web) */
export async function pushWorkout(clientId, log) {
  if (isNativeHealth()) return nativePushWorkout(log);
  const body = {
    exercise: {
      interval: { startTime: new Date(log.startedAt).toISOString(), endTime: new Date(log.endedAt).toISOString() },
      exerciseType: 'WEIGHTLIFTING',
      displayName: `GymCats · ${log.name}`,
      notes: log.exercises.map((e) => `${e.name}: ${e.sets.map((s) => `${s.weight}kg×${s.reps}`).join(', ')}`).join('\n'),
    },
  };
  return api(clientId, '/dataTypes/exercise/dataPoints', { method: 'POST', body: JSON.stringify(body) });
}
