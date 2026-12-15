import type { SVGProps } from "react";

/** Ícones próprios DT Log — traço fino 1.5, cantos retos. */
type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconSearch = (p: P) => (
  <Svg {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></Svg>
);
export const IconUser = (p: P) => (
  <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></Svg>
);
export const IconHeart = ({ filled, ...p }: P & { filled?: boolean }) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path
      d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"
      fill={filled ? "currentColor" : "none"}
    />
  </Svg>
);
export const IconBag = (p: P) => (
  <Svg {...p}><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></Svg>
);
export const IconMenu = (p: P) => (
  <Svg {...p}><path d="M3 8h18M3 16h12" /></Svg>
);
export const IconClose = (p: P) => (
  <Svg {...p}><path d="M5 5l14 14M19 5 5 19" /></Svg>
);
export const IconArrowRight = (p: P) => (
  <Svg {...p}><path d="M4 12h15M14 7l5 5-5 5" /></Svg>
);
export const IconArrowLeft = (p: P) => (
  <Svg {...p}><path d="M20 12H5M10 7l-5 5 5 5" /></Svg>
);
export const IconArrowUp = (p: P) => (
  <Svg {...p}><path d="M12 20V5M7 10l5-5 5 5" /></Svg>
);
export const IconArrowUpRight = (p: P) => (
  <Svg {...p}><path d="M7 17 17 7M8 7h9v9" /></Svg>
);
export const IconPlay = (p: P) => (
  <Svg {...p}><path d="M8 5.5v13l10-6.5-10-6.5Z" fill="currentColor" stroke="none" /></Svg>
);
export const IconPause = (p: P) => (
  <Svg {...p}><path d="M8 5h2.5v14H8zM13.5 5H16v14h-2.5z" fill="currentColor" stroke="none" /></Svg>
);
export const IconPlus = (p: P) => (
  <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
);
export const IconMinus = (p: P) => (
  <Svg {...p}><path d="M5 12h14" /></Svg>
);
export const IconChevronDown = (p: P) => (
  <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>
);
export const IconChevronRight = (p: P) => (
  <Svg {...p}><path d="m9 6 6 6-6 6" /></Svg>
);
export const IconShare = (p: P) => (
  <Svg {...p}><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" /><path d="M8 11H5v9.5h14V11h-3" /></Svg>
);
export const IconLink = (p: P) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7L11.6 6.7" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1.5-1.5" />
  </Svg>
);
export const IconCheck = (p: P) => (
  <Svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>
);
export const IconSliders = (p: P) => (
  <Svg {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Svg>
);
export const IconSun = (p: P) => (
  <Svg {...p} strokeLinecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Svg>
);
export const IconShade = (p: P) => (
  <Svg {...p} strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 8a4 4 0 0 0 0 8" fill="currentColor" /></Svg>
);
export const IconDrag = (p: P) => (
  <Svg {...p}><path d="M8 8 4 12l4 4M16 8l4 4-4 4M4 12h16" /></Svg>
);
export const IconLock = (p: P) => (
  <Svg {...p}><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></Svg>
);
export const IconTrash = (p: P) => (
  <Svg {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Svg>
);
export const IconGlasses = (p: P) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 10.5h1.2M20.8 10.5H22" />
    <rect x="3" y="8.5" width="7.5" height="6.5" rx="2.6" />
    <rect x="13.5" y="8.5" width="7.5" height="6.5" rx="2.6" />
    <path d="M10.5 10.5c.9-.8 2.1-.8 3 0" />
  </Svg>
);
export const IconPhone = (p: P) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
  </Svg>
);
export const IconChat = (p: P) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.4-1.1A8.5 8.5 0 1 0 12 3.5Z" />
    <path d="M8.5 10.5h7M8.5 13.5h4.5" />
  </Svg>
);
export const IconMail = (p: P) => (
  <Svg {...p}><rect x="3" y="5.5" width="18" height="13" /><path d="m3.5 6 8.5 7 8.5-7" /></Svg>
);
export const IconClock = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>
);
export const IconCard = (p: P) => (
  <Svg {...p}><rect x="2.5" y="5.5" width="19" height="13" /><path d="M2.5 9.5h19M6 15h4" /></Svg>
);
export const IconBarcode = (p: P) => (
  <Svg {...p} strokeLinecap="butt"><path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M16.5 6v12M20 6v12" /></Svg>
);
export const IconShieldCheck = (p: P) => (
  <Svg {...p} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3Z" />
    <path d="m8.8 12 2.2 2.2 4.2-4.4" />
  </Svg>
);
/** Alerta (aviso de falha): ponto de exclamação. */
export const IconAlert = (p: P) => (
  <Svg {...p}><path d="M12 6.5v7.5" /><path d="M12 17.2v.3" strokeWidth={2.2} /></Svg>
);
/** Sem conexão: sinal com um traço cortando. */
export const IconOffline = (p: P) => (
  <Svg {...p} strokeLinecap="round"><path d="M2.5 8.8a14 14 0 0 1 4.2-2.6M10 5.2a14 14 0 0 1 11.5 3.6M5.5 12.3a9 9 0 0 1 3.3-2M14.5 10.4a9 9 0 0 1 4 1.9M9 15.8a4.2 4.2 0 0 1 6 0" /><circle cx="12" cy="19" r="0.6" fill="currentColor" /><path d="M3.5 3.5 20.5 20.5" /></Svg>
);
