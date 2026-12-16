import { useRef, useState } from 'react';
import { useStore, AVATARS, avatarUrl, isCustomAvatar, hashPin } from '../lib/store.jsx';
import { requestGalleryAccess, compressAvatarFile } from '../lib/galleryAvatar.js';
import GalleryPermissionSheet from '../components/GalleryPermissionSheet.jsx';
import { toast } from '../components/UI.jsx';

export default function Login() {
  const { profiles, createProfile, login, importBackup } = useStore();
  const [mode, setMode] = useState(profiles.length ? 'pick' : 'create');
  const [selected, setSelected] = useState(null);
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [galleryPerm, setGalleryPerm] = useState(null);
  const [gallerySheet, setGallerySheet] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef();
  const avatarFileRef = useRef();

  const handleGalleryPermission = async (level) => {
    setGallerySheet(false);
    const res = await requestGalleryAccess(level);
    const finalLevel = res?.level || level;
    setGalleryPerm(finalLevel);
    if (finalLevel === 'none' || !res?.granted) {
      toast('Sem acesso à galeria — use os avatares do GymCats');
      return;
    }
    avatarFileRef.current?.click();
  };

  const handleAvatarFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setAvatar(await compressAvatarFile(f));
    } catch (err) {
      toast(err?.message || 'Não foi possível carregar a foto');
    }
  };

  const submitCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Digite seu nome');
    if (pin && !/^\d{4,6}$/.test(pin)) return setError('O PIN deve ter de 4 a 6 números');
    if (profiles.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) return setError('Já existe um perfil com esse nome');
    await createProfile({ name, pin, avatar });
    toast(`Bem-vindo(a), ${name.trim()}! 🐾`);
  };

  const choose = (p) => {
    setError('');
    setPin('');
    if (!p.pinHash) return login(p.id);
    setSelected(p);
    setMode('pin');
  };

  const submitPin = async (e) => {
    e.preventDefault();
    if ((await hashPin(pin)) === selected.pinHash) login(selected.id);
    else setError('PIN incorreto');
  };

  const onImport = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      importBackup(JSON.parse(await f.text()), { asNew: true });
      toast('Backup importado!');
    } catch (err) {
      setError(err.message);
    }
    e.target.value = '';
  };

  return (
    <div className="login">
      <img className="logo" src="./assets/logo-gymcat.png" alt="GymCats" />
      <p className="center muted" style={{ marginBottom: 26 }}>Treinos, evolução e nutrição — miau 💜</p>

      {mode === 'pick' && (
        <>
          <h3 style={{ marginBottom: 12 }}>Quem vai treinar?</h3>
          {profiles.map((p) => (
            <button key={p.id} className="profile-tile" onClick={() => choose(p)}>
              <img src={avatarUrl(p.avatar)} alt="" />
              <div style={{ flex: 1 }}>
                <b>{p.name}</b>
                <div className="muted tiny">{p.pinHash ? '🔒 Protegido por PIN' : 'Sem PIN'}</div>
              </div>
            </button>
          ))}
          <button className="btn ghost block" onClick={() => { setMode('create'); setError(''); setPin(''); }}>+ Novo perfil</button>
        </>
      )}

      {mode === 'pin' && selected && (
        <form onSubmit={submitPin} className="card">
          <div className="center" style={{ marginBottom: 12 }}>
            <img src={avatarUrl(selected.avatar)} alt="" className={isCustomAvatar(selected.avatar) ? '' : 'pixel'} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 8px' }} />
            <b>{selected.name}</b>
          </div>
          <input className="input pin-input" type="password" inputMode="numeric" autoFocus maxLength={6} value={pin}
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError(''); }} placeholder="••••" />
          {error && <p className="small" style={{ color: 'var(--danger)', marginTop: 8 }}>{error}</p>}
          <button className="btn block" style={{ marginTop: 12 }}>Entrar</button>
          <button type="button" className="btn outline block" style={{ marginTop: 8 }} onClick={() => setMode('pick')}>Voltar</button>
        </form>
      )}

      {mode === 'create' && (
        <form onSubmit={submitCreate} className="card">
          <h3 style={{ marginBottom: 14 }} className="center">Criar perfil</h3>
          <div className="avatar-pick">
            {AVATARS.map((a) => (
              <button type="button" key={a} className={avatar === a ? 'on' : ''} onClick={() => setAvatar(a)}>
                <img src={avatarUrl(a)} alt="" />
              </button>
            ))}
            {isCustomAvatar(avatar) && (
              <button type="button" className="on" onClick={() => setGallerySheet(true)}>
                <img src={avatarUrl(avatar)} alt="" style={{ objectFit: 'cover', borderRadius: '50%' }} />
              </button>
            )}
          </div>
          <div className="center" style={{ marginBottom: 12 }}>
            <button type="button" className="btn ghost sm" onClick={() => setGallerySheet(true)}>
              Escolher foto da galeria
            </button>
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
            <input className="input" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Como quer ser chamado?" autoFocus />
          </label>
          <label className="field">
            <span>PIN (opcional, 4–6 números)</span>
            <input className="input" type="password" inputMode="numeric" maxLength={6} value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="Deixe vazio para entrar sem PIN" />
          </label>
          {error && <p className="small" style={{ color: 'var(--danger)', marginBottom: 8 }}>{error}</p>}
          <button className="btn block">Começar</button>
          {profiles.length > 0 && (
            <button type="button" className="btn outline block" style={{ marginTop: 8 }} onClick={() => setMode('pick')}>Já tenho perfil</button>
          )}
          <p className="tiny muted center" style={{ marginTop: 12 }}>
            Seus dados ficam salvos apenas neste aparelho. Use o backup em Configurações para levar para outro.
          </p>
        </form>
      )}

      <button className="link small" style={{ marginTop: 18 }} onClick={() => fileRef.current.click()}>Restaurar backup (.json)</button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
    </div>
  );
}
