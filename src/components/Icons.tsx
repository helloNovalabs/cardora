const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, viewBox: '0 0 24 24' }

export const IHome = () => <svg {...P}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" /></svg>
export const IBinder = () => <svg {...P}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M12 8h5M12 12h5" /></svg>
export const IPlus = () => <svg {...P} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>
export const ISearch = () => <svg {...P}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
export const IBack = () => <svg {...P} width="18" height="18"><path d="m15 18-6-6 6-6" /></svg>
export const IGrade = () => <svg {...P}><rect x="6" y="2.5" width="12" height="19" rx="2" /><path d="M9 6h6M9 18h6" /><path d="m10 12 1.5 1.5L15 10" /></svg>
export const IChevron = () => <svg {...P} width="16" height="16"><path d="m9 18 6-6-6-6" /></svg>
export const IUser = () => <svg {...P}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
export const ICheck = () => <svg {...P} strokeWidth={3}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
export const IArrow = () => <svg {...P} width="18" height="18"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
export const ILeft = () => <svg {...P} width="20" height="20"><path d="m15 18-6-6 6-6" /></svg>
export const IRight = () => <svg {...P} width="20" height="20"><path d="m9 18 6-6-6-6" /></svg>
export const IStar = () => <svg {...P} width="16" height="16"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>
export const IBag = () => <svg {...P}><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
export const IChart = () => <svg {...P}><path d="M4 19h16" /><path d="m5 15 4.5-4.5 3.5 3L19.5 7" /><path d="M15 7h4.5v4.5" /></svg>
export const ICards = () => <svg {...P}><rect x="3" y="4" width="8" height="11" rx="1.5" /><rect x="13" y="4" width="8" height="11" rx="1.5" /><path d="M5 19h14" /></svg>
