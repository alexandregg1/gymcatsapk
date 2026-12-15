// Ícones SVG minimalistas (traço)
const S = ({ children, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    {children}
  </svg>
);

export const IHome = (p) => <S {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M10 20v-6h4v6" /></S>;
export const IChart = (p) => <S {...p}><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></S>;
export const IPlus = (p) => <S {...p} strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></S>;
export const IApple = (p) => <S {...p}><path d="M12 7c-1.5-1.5-5-1.8-6.5 1.2C4 11.5 6 18 8.5 19.5c1.3.8 2.3.2 3.5.2s2.2.6 3.5-.2C18 18 20 11.5 18.5 8.2 17 5.2 13.5 5.5 12 7Z" /><path d="M12 7c0-2 1-3.5 3-4" /></S>;
export const IDrop = (p) => <S {...p}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" /></S>;
export const IFoot = (p) => <S {...p}><path d="M8 3c2 0 3 2 3 5s-1 5-3 5-3-1.5-3-5 1-5 3-5Z" /><path d="M5.5 16h5v2.5a2.5 2.5 0 0 1-5 0Z" /><path d="M16 7c2 0 3 2 3 5s-1 4.5-3 4.5-3-1.5-3-4.5 1-5 3-5Z" /><path d="M13.5 19.5h5V21a2.5 2.5 0 0 1-5 0Z" /></S>;
export const IDumbbell = (p) => <S {...p}><path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" /></S>;
export const IEdit = (p) => <S {...p}><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></S>;
export const IUpload = (p) => <S {...p}><path d="M12 15V4" /><path d="m7 9 5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></S>;
export const IList = (p) => <S {...p}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></S>;
export const IBolt = (p) => <S {...p}><path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z" /></S>;
export const ICheck = (p) => <S {...p} strokeWidth="3"><path d="m5 12.5 4.5 4.5L19 7.5" /></S>;
export const IX = (p) => <S {...p}><path d="M6 6l12 12M18 6 6 18" /></S>;
export const ITrash = (p) => <S {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></S>;
export const IChevL = (p) => <S {...p}><path d="m15 18-6-6 6-6" /></S>;
export const IChevR = (p) => <S {...p}><path d="m9 18 6-6-6-6" /></S>;
export const IPlay = (p) => <S {...p}><path d="M7 4v16l13-8L7 4Z" /></S>;
export const ICopy = (p) => <S {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></S>;
export const IBell = (p) => <S {...p}><path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Z" /><path d="M10 20a2 2 0 0 0 4 0" /></S>;
export const ISettings = (p) => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></S>;
export const IRuler = (p) => <S {...p}><path d="M3 17 17 3l4 4L7 21l-4-4Z" /><path d="m7 13 2 2M10 10l2 2M13 7l2 2" /></S>;
export const IRefresh = (p) => <S {...p}><path d="M20 11a8 8 0 0 0-14.8-4M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.8 4M20 20v-4h-4" /></S>;
export const ITimer = (p) => <S {...p}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></S>;
export const IShare = (p) => <S {...p}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></S>;
export const IDownload = (p) => <S {...p}><path d="M12 4v11" /><path d="m7 11 5 5 5-5" /><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" /></S>;
export const ICardio = (p) => <S {...p}><path d="M3 12h4l2.5-6 4 12 2.5-6H21" /></S>;
export const IPause = (p) => <S {...p}><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></S>;
export const IStop = (p) => <S {...p}><rect x="6" y="6" width="12" height="12" rx="2" /></S>;
export const ILock = (p) => <S {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></S>;
export const ICamera = (p) => <S {...p}><path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" /><circle cx="12" cy="13" r="3.5" /></S>;
export const IRun = (p) => <S {...p}><circle cx="15" cy="4.5" r="1.5" /><path d="m9 9 3-1 3 2.5 3 .5M12 8l-2 5 4 2-1.5 5M10 13l-3.5 3-1.5-.5" /></S>;
export const IWalk = (p) => <S {...p}><circle cx="13" cy="4.5" r="1.5" /><path d="M12.5 8.5 10 13l3 2.5v4.5M10 13l-2 6.5M10 9.5l2.5-1 2.5 2.5" /></S>;
export const IBike = (p) => <S {...p}><circle cx="5.5" cy="17" r="3.5" /><circle cx="18.5" cy="17" r="3.5" /><path d="M15 6h2l1.5 11M5.5 17 10 9h5l-3 8h-1.5M10 9 8.5 6H7" /></S>;
export const IStairs = (p) => <S {...p}><path d="M4 19h4v-4h4v-4h4V7h4" /></S>;
export const IRope = (p) => <S {...p}><path d="M6 17V9a6 6 0 0 1 12 0v8" /><path d="M4 17h4M16 17h4M8 14c1.5 4 6.5 4 8 0" /></S>;
export const IElliptical = (p) => <S {...p}><ellipse cx="12" cy="15" rx="7" ry="4" /><path d="M15 4v11M9 8v7" /></S>;
export const IFlameStroke = (p) => <S {...p}><path d="M12 3c.8 3-1 4.8-2.6 6.6A6 6 0 0 0 12 21a6 6 0 0 0 5.5-6.2c-.1-2.6-1.5-4.2-2.6-5.6-.3 1.4-1 2.3-2 2.8.5-3.2-.2-6.2-.9-9Z" /></S>;
export const ICoffee = (p) => <S {...p}><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" /><path d="M16 9h2a2.5 2.5 0 0 1 0 5h-2M8 4v2M12 4v2" /></S>;
export const IUtensils = (p) => <S {...p}><path d="M6 4v7a2 2 0 0 0 4 0V4M8 4v16M16 4v16M16 4c2.5 1 3 3.5 3 6h-3" /></S>;
export const IMoon = (p) => <S {...p}><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" /></S>;

/** Foguinho roxo da sequência */
export const Flame = ({ active = true, ...p }) => (
  <svg viewBox="0 0 24 24" {...p}>
    <defs>
      <linearGradient id="flameG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={active ? '#c4a8ff' : '#bdb6c9'} />
        <stop offset="1" stopColor={active ? '#7c4dff' : '#8e879b'} />
      </linearGradient>
    </defs>
    <path
      fill="url(#flameG)"
      d="M12 2.5c.6 3.1-1 5-2.6 6.8C7.8 11 6.5 12.7 6.5 15.2A5.5 5.5 0 0 0 12 21a5.5 5.5 0 0 0 5.5-5.8c-.1-2.7-1.6-4.2-2.6-5.6-.3 1.5-1 2.5-2 3 .5-3.5-.2-7.1-.9-10.1Z"
    />
    <path fill={active ? '#efe7ff' : '#e3e0e8'} opacity=".85" d="M12 13.3c.3 1.5-.6 2.3-1.2 3.1-.4.5-.7 1-.7 1.6A1.9 1.9 0 0 0 12 20a2 2 0 0 0 2-2.1c0-1.4-1.1-2.5-2-4.6Z" />
  </svg>
);
