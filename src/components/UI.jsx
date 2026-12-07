import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerBackHandler } from '../lib/router.js';

export function Sheet({ title, onClose, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    const unregBack = registerBackHandler(() => onClose?.());
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      unregBack();
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return createPortal(
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grab" />
        {title && (
          <div className="sheet-title">
            <h3>{title}</h3>
            <button className="icon-btn plain" onClick={onClose} aria-label="Fechar">✕</button>
          </div>
        )}
        {children}
        {footer}
      </div>
    </div>,
    document.body
  );
}

export function Ring({ value, max, size = 120, stroke = 11, color = 'var(--primary)', track = 'var(--surface-2)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .5s' }}
        />
      </svg>
      <div className="ring-label">{children}</div>
    </div>
  );
}

export const Progress = ({ value, max, water }) => (
  <div className={`progress ${water ? 'water' : ''}`}>
    <div style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} />
  </div>
);

export function Toggle({ checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}

// Toast global simples
let pushToast = () => {};
export const toast = (msg) => pushToast(msg);
export function ToastHost() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    let t;
    pushToast = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2600);
    };
    return () => clearTimeout(t);
  }, []);
  return msg ? <div className="toast">{msg}</div> : null;
}

export const fmtNum = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
