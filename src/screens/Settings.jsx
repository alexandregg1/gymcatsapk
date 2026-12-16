import { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useStore, AVATARS, avatarUrl, isCustomAvatar } from '../lib/store.jsx';
import { requestGalleryAccess, compressAvatarFile, GALLERY_LEVEL_LABELS } from '../lib/galleryAvatar.js';
import GalleryPermissionSheet from '../components/GalleryPermissionSheet.jsx';
import { navigate } from '../lib/router.js';
import { requestPermission, notify, notificationsSupported, isNative } from '../lib/notifications.js';
import { getToken, syncSteps, disconnect, isNativeHealth, openHealthSettings } from '../lib/googleHealth.js';
import { isNativeStepSensor, requestStepSensorPermission, startStepSensor, stopStepSensor } from '../lib/stepSensor.js';
import { todayKey } from '../lib/date.js';
import { Toggle, toast, fmtNum } from '../components/UI.jsx';
import { IChevL, IBell, IRefresh } from '../components/Icons.jsx';
import { GoalsSheet } from './Nutrition.jsx';

export default function Settings() {
  const { user, data, update, theme, setTheme, updateProfile, logout, deleteProfile, exportBackup, importBackup } = useStore();
  const [name, setName] = useState(user.name);
  const [pin, setPin] = useState('');
  const [goals, setGoals] = useState(false);
  const [gallerySheet, setGallerySheet] = useState(false);
  const [clientId, setClientId] = useState(data.settings.google.clientId);
  const [groqKey, setGroqKey] = useState(data.settings.groqApiKey || '');
  const fileRef = useRef();
  const avatarFileRef = useRef();
  const n = data.settings.notifications;
  const g = data.settings.google;
  const galleryPerm = data.settings.galleryPermission;

  const openGalleryFlow = () => {
    setGallerySheet(true);
  };

  const handleGalleryPermission = async (level) => {
    setGallerySheet(false);
    const res = await requestGalleryAccess(level);
    const finalLevel = res?.level || level;
    update((d) => { d.settings.galleryPermission = finalLevel; });
    if (finalLevel === 'none' || !res?.granted) {
      toast('Acesso à galeria desativado — usando avatares do GymCats');
      return;
    }
    avatarFileRef.current?.click();
  };

  const handleAvatarFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const dataUrl = await compressAvatarFile(f);
      await updateProfile({ avatar: dataUrl });
      toast('Foto de perfil atualizada!');
    } catch (err) {
      toast(err?.message || 'Não foi possível carregar a foto');
    }
  };
  const stepSensorOn = !!data.settings.stepSensor?.enabled;

  const toggleStepSensor = async (on) => {
    if (!on) {
      await stopStepSensor();
      update((d) => { d.settings.stepSensor.enabled = false; });
      toast('Sensor de passos desativado');
      return;
    }
    try {
      const granted = await requestStepSensorPermission();
      if (!granted) return toast('Permissão de atividade física negada');
      update((d) => { d.settings.stepSensor.enabled = true; });
      const res = await startStepSensor().catch(() => null);
      if (res?.steps) {
        const k = todayKey();
        update((d) => { d.steps[k] = Math.max(d.steps[k] || 0, res.steps); });
      }
      window.dispatchEvent(new Event('gymcats:step-sensor-start'));
      toast('Sensor de passos ativado!');
    } catch (e) {
      toast(e?.message || 'Sensor de passos indisponível neste dispositivo');
    }
  };

  const setN = (patch) => update((d) => { Object.assign(d.settings.notifications, patch); });

  const enableNotifs = async (on) => {
    if (!on) return setN({ enabled: false });
    try {
      await requestPermission();
      setN({ enabled: true });
      notify('Notificações ativadas 🐾', 'Vamos te lembrar do treino, da água e dos passos.');
    } catch (e) {
      toast(e.message);
    }
  };

  const connectGoogle = async () => {
    const id = clientId.trim();
    update((d) => { d.settings.google.clientId = id; });
    try {
      await getToken(id);
      const steps = await syncSteps(id).catch((e) => { toast(e.message); return null; });
      update((d) => {
        d.settings.google.connected = true;
        d.settings.google.lastSync = Date.now();
        if (steps != null) d.steps[todayKey()] = steps;
      });
      toast(steps != null ? `Conectado! ${fmtNum(steps)} passos hoje` : 'Conectado ao Google');
    } catch (e) {
      toast(e.message);
    }
  };

  const doExport = async () => {
    const filename = `gymcats-${user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${todayKey()}.json`;
    const content = JSON.stringify(exportBackup(), null, 2);
    if (Capacitor.isNativePlatform()) {
      try {
        const saved = await Filesystem.writeFile({
          path: filename,
          data: content,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: 'Backup GymCats',
          files: [saved.uri],
          dialogTitle: 'Salvar ou enviar backup (.json)',
        });
      } catch (e) {
        if (e?.name !== 'AbortError') toast('Não foi possível exportar o backup');
      }
      return;
    }
    const blob = new Blob([content], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup baixado!');
  };

  const doImport = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      if (!confirm('Substituir os dados deste perfil pelos do backup?')) return;
      importBackup(json);
      toast('Backup restaurado');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <>
      <div className="page-title">
        <button className="icon-btn" onClick={() => navigate('home')} aria-label="Voltar"><IChevL /></button>
        <h1 style={{ fontSize: 20 }}>Configurações</h1>
        <span style={{ width: 36 }} />
      </div>

      {/* Perfil */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 12 }}>Perfil</div>
        <div className="avatar-pick">
          {AVATARS.map((a) => (
            <button key={a} className={user.avatar === a ? 'on' : ''} onClick={() => updateProfile({ avatar: a })}>
              <img src={avatarUrl(a)} alt="" />
            </button>
          ))}
          {isCustomAvatar(user.avatar) && (
            <button className="on" onClick={openGalleryFlow} title="Foto da galeria">
              <img src={avatarUrl(user.avatar)} alt="" style={{ objectFit: 'cover', borderRadius: '50%' }} />
            </button>
          )}
        </div>
        <div className="row between" style={{ marginBottom: 12, gap: 8 }}>
          <button type="button" className="btn ghost sm" onClick={openGalleryFlow}>
            Escolher da galeria
          </button>
          {galleryPerm && (
            <span className="muted tiny">Galeria: {GALLERY_LEVEL_LABELS[galleryPerm] || galleryPerm}</span>
          )}
        </div>
        <input ref={avatarFileRef} type="file" accept="image/*" hidden onChange={handleAvatarFile} />
        {gallerySheet && (
          <GalleryPermissionSheet
            current={galleryPerm}
            onChoose={handleGalleryPermission}
            onClose={() => setGallerySheet(false)}
          />
        )}
        <label className="field">
          <span>Nome</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && updateProfile({ name: name.trim() })} />
        </label>
        <label className="field" style={{ marginBottom: 6 }}>
          <span>{user.pinHash ? 'Alterar PIN (vazio = remover)' : 'Definir PIN (4–6 números)'}</span>
          <div className="row">
            <input className="input" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            <button className="btn sm" onClick={async () => {
              if (pin && pin.length < 4) return toast('PIN muito curto');
              await updateProfile({ pin });
              setPin('');
              toast(pin ? 'PIN salvo' : 'PIN removido');
            }}>Salvar</button>
          </div>
        </label>
      </div>

      {/* Aparência */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 10 }}>Tema</div>
        <div className="segmented" style={{ marginBottom: 0 }}>
          {[['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => (
            <button key={v} className={theme === v ? 'active' : ''} onClick={() => setTheme(v)}>{l}</button>
          ))}
        </div>
      </div>

      {/* Metas */}
      <div className="card">
        <div className="card-head" style={{ marginBottom: 6 }}>
          <div className="card-title">Metas diárias</div>
          <button className="link small" onClick={() => setGoals(true)}>Editar</button>
        </div>
        <div className="grid2" style={{ gap: 8 }}>
          <div className="measure-cell"><div className="muted tiny">Calorias</div><div className="v">{fmtNum(data.settings.calorieGoal)}</div></div>
          <div className="measure-cell"><div className="muted tiny">Água (ml)</div><div className="v">{fmtNum(data.settings.waterGoal)}</div></div>
          <div className="measure-cell"><div className="muted tiny">Passos</div><div className="v">{fmtNum(data.settings.stepGoal)}</div></div>
          <div className="measure-cell"><div className="muted tiny">Meta peso</div><div className="v">{data.settings.weightGoal != null ? `${fmtNum(data.settings.weightGoal, 1)} kg` : '—'}</div></div>
        </div>
      </div>

      {/* Notificações */}
      <div className="card">
        <div className="card-head">
          <div className="row" style={{ gap: 8 }}><IBell width="18" height="18" /><div className="card-title">Notificações</div></div>
          <Toggle checked={n.enabled} onChange={enableNotifs} />
        </div>
        {!notificationsSupported() && <p className="small muted">Este navegador não suporta notificações. No iPhone, instale o app na tela inicial (Compartilhar → Adicionar à Tela de Início).</p>}
        {n.enabled && (
          <>
            <div className="list-item">
              <div className="grow"><b className="small">Treino do dia</b><div className="muted tiny">Lembrete no horário escolhido</div></div>
              <input className="input sm" type="time" style={{ width: 110 }} value={n.workoutTime} onChange={(e) => setN({ workoutTime: e.target.value })} />
            </div>
            <div className="list-item">
              <div className="grow"><b className="small">Beber água</b><div className="muted tiny">Até bater a meta</div></div>
              <Toggle checked={n.waterEnabled} onChange={(v) => setN({ waterEnabled: v })} />
            </div>
            {n.waterEnabled && (
              <div className="grid3" style={{ marginBottom: 6 }}>
                <label className="field"><span>A cada</span>
                  <select className="input sm" value={n.waterInterval} onChange={(e) => setN({ waterInterval: +e.target.value })}>
                    {[30, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60}h`}</option>)}
                  </select>
                </label>
                <label className="field"><span>Das</span><input className="input sm" type="time" value={n.waterStart} onChange={(e) => setN({ waterStart: e.target.value })} /></label>
                <label className="field"><span>Até</span><input className="input sm" type="time" value={n.waterEnd} onChange={(e) => setN({ waterEnd: e.target.value })} /></label>
              </div>
            )}
            <div className="list-item">
              <div className="grow"><b className="small">Meta de passos</b><div className="muted tiny">Aviso se ainda não bateu a meta</div></div>
              <input className="input sm" type="time" style={{ width: 110 }} value={n.stepsTime} onChange={(e) => setN({ stepsTime: e.target.value })} />
            </div>
            <button className="btn outline sm block" style={{ marginTop: 8 }} onClick={() => notify('Teste GymCats 🐾', 'As notificações estão funcionando!')}>Enviar notificação de teste</button>
            <p className="muted tiny" style={{ marginTop: 8 }}>
              {isNative()
                ? 'Notificações nativas do Android: seus lembretes disparam nos horários configurados mesmo com o app fechado.'
                : 'Os lembretes funcionam enquanto o GymCats estiver aberto ou em segundo plano. Instale o app na tela inicial para melhores resultados.'}
            </p>
          </>
        )}
      </div>

      {/* Sensor de passos nativo (Android) */}
      {isNativeStepSensor() && (
        <div className="card">
          <div className="card-head" style={{ marginBottom: 6 }}>
            <div className="card-title">Sensor de passos (celular)</div>
            <Toggle checked={stepSensorOn} onChange={toggleStepSensor} />
          </div>
          <p className="muted small">
            Usa o sensor de passos nativo do Android para contar seus passos automaticamente sem depender de apps externos e com consumo mínimo de bateria.
          </p>
        </div>
      )}

      {/* Google Health / Health Connect */}
      <div className="card">
        <div className="card-head">
          <div className="card-title">{isNativeHealth() ? 'Health Connect (Android)' : 'Google Health'}</div>
          {g.connected && <span className="tag">Conectado</span>}
        </div>
        <p className="muted small" style={{ marginBottom: 10 }}>
          {isNativeHealth()
            ? 'Sincroniza passos diários e atividades diretamente pelo Conexão Saúde (Health Connect) do seu Android.'
            : 'Importa seus passos diários e envia os treinos concluídos para sua conta Google.'}
        </p>
        {!isNativeHealth() && (
          <label className="field">
            <span>OAuth Client ID (Google Cloud)</span>
            <input className="input sm" value={clientId} placeholder="xxxx.apps.googleusercontent.com" onChange={(e) => setClientId(e.target.value)} />
          </label>
        )}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sm" disabled={!isNativeHealth() && !clientId.trim()} onClick={connectGoogle}>
            <IRefresh width="14" height="14" /> {g.connected ? 'Sincronizar' : 'Conectar'}
          </button>
          {isNativeHealth() && (
            <button className="btn outline sm" onClick={() => openHealthSettings().catch(() => toast('Health Connect não encontrado'))}>Permissões</button>
          )}
          {g.connected && !isNativeHealth() && (
            <button className="btn outline sm" onClick={() => { disconnect(); update((d) => { d.settings.google.connected = false; }); }}>Desconectar</button>
          )}
        </div>
        {g.connected && (
          <div className="list-item" style={{ marginTop: 8 }}>
            <div className="grow"><b className="small">Enviar treinos concluídos</b><div className="muted tiny">{isNativeHealth() ? 'Registra gasto calórico no Health Connect' : 'Registra como sessão de musculação'}</div></div>
            <Toggle checked={g.pushWorkouts} onChange={(v) => update((d) => { d.settings.google.pushWorkouts = v; })} />
          </div>
        )}
        {g.lastSync && <p className="muted tiny" style={{ marginTop: 6 }}>Última sincronização: {new Date(g.lastSync).toLocaleString('pt-BR')}</p>}
        {isNativeHealth() && (
          <p className="muted tiny" style={{ marginTop: 8 }}>
            <b>Samsung Health:</b> ative em <i>Samsung Health → Configurações → Conexão Saúde → Permitir</i>. Depois de conectar aqui, seus passos sincronizam automaticamente sempre que você abrir o GymCats.
          </p>
        )}
        {!isNativeHealth() && (
          <details style={{ marginTop: 8 }}>
            <summary className="small link">Como obter o Client ID?</summary>
            <ol className="small muted" style={{ paddingLeft: 18, marginBottom: 0 }}>
              <li>Acesse console.cloud.google.com e crie um projeto.</li>
              <li>Ative a <b>Google Health API</b>.</li>
              <li>Configure a tela de consentimento OAuth em modo “Teste” e adicione o e-mail seu e dos amigos.</li>
              <li>Crie um <b>ID do cliente OAuth</b> do tipo “Aplicativo da Web” e adicione a URL do GymCats em “Origens JavaScript autorizadas”.</li>
              <li>Cole o ID acima e toque em Conectar.</li>
            </ol>
          </details>
        )}
      </div>

      {/* Nutrição por foto (Groq IA) */}
      <div className="card">
        <div className="card-head">
          <div className="card-title">Nutrição por foto (Groq IA)</div>
          {data.settings.groqApiKey && <span className="tag">Configurada</span>}
        </div>
        <p className="muted small" style={{ marginBottom: 10 }}>
          Use sua chave gratuita da Groq para estimar alimentos, calorias e macros a partir de fotos das refeições.
        </p>
        <label className="field">
          <span>Chave individual da API Groq</span>
          <div className="row">
            <input className="input sm" type="password" value={groqKey} placeholder="gsk_..." onChange={(e) => setGroqKey(e.target.value)} />
            <button className="btn sm" onClick={() => {
              update((d) => { d.settings.groqApiKey = groqKey.trim(); });
              toast(groqKey.trim() ? 'Chave Groq salva!' : 'Chave Groq removida');
            }}>Salvar</button>
          </div>
        </label>
        <details style={{ marginTop: 4 }}>
          <summary className="small link">Como obter minha chave gratuita?</summary>
          <ol className="small muted" style={{ paddingLeft: 18, marginBottom: 0 }}>
            <li>Acesse <b>console.groq.com/keys</b> (pode entrar com sua conta Google).</li>
            <li>Clique em <b>Create API Key</b> e escolha um nome (ex.: GymCats).</li>
            <li>Copie a chave (<code>gsk_...</code>) e cole no campo acima. Ela fica salva apenas neste aparelho.</li>
          </ol>
        </details>
      </div>

      {/* Dados */}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 6 }}>Seus dados</div>
        <p className="muted small" style={{ marginBottom: 10 }}>Tudo fica salvo neste aparelho (sem servidor). Faça backup para trocar de celular ou não perder nada.</p>
        <div className="grid2">
          <button className="btn ghost sm" onClick={doExport}>Exportar backup</button>
          <button className="btn ghost sm" onClick={() => fileRef.current.click()}>Restaurar backup</button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={doImport} />
      </div>

      <button className="btn outline block" style={{ marginBottom: 10 }} onClick={logout}>Trocar de perfil</button>
      <button className="btn danger block" onClick={() => {
        if (confirm(`Excluir o perfil "${user.name}" e TODOS os seus dados deste aparelho?`)) deleteProfile(user.id);
      }}>Excluir perfil</button>
      <p className="center muted tiny" style={{ marginTop: 16 }}>
        GymCats v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0'} · feito com 💜 e 🐾
      </p>

      {goals && <GoalsSheet onClose={() => setGoals(false)} />}
    </>
  );
}
