const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, viewBox: '0 0 24 24' }

export const IHome = () => <svg {...P}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" /></svg>
export const IBinder = () => <svg {...P}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M12 8h5M12 12h5" /></svg>
export const IPlus = () => <svg {...P} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>
export const ISearch = () => <svg {...P}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
export const IBack = () => <svg {...P} width="18" height="18"><path d="m15 18-6-6 6-6" /></svg>
export const IGrade = () => <svg {...P}><rect x="6" y="2.5" width="12" height="19" rx="2" /><path d="M9 6h6M9 18h6" /><path d="m10 12 1.5 1.5L15 10" /></svg>
export const IChevron = () => <svg {...P} width="16" height="16"><path d="m9 18 6-6-6-6" /></svg>
export const IUser = () => <svg {...P}><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
export const IUsers = () => <svg {...P}><circle cx="9" cy="8" r="3.6" /><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5M15.5 4.8a3.6 3.6 0 0 1 0 6.4M18 15c1.9.8 3.1 2.5 3.5 5" /></svg>
export const ISwap = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h15l-4-4M20 16H5l4 4" /></svg>
export const ICheck = () => <svg {...P} strokeWidth={3}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
export const IArrow = () => <svg {...P} width="18" height="18"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
export const ILeft = () => <svg {...P} width="20" height="20"><path d="m15 18-6-6 6-6" /></svg>
export const IRight = () => <svg {...P} width="20" height="20"><path d="m9 18 6-6-6-6" /></svg>
export const IStar = () => <svg {...P} width="16" height="16"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>
export const IBag = () => <svg {...P}><path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
export const IChart = () => <svg {...P}><path d="M4 19h16" /><path d="m5 15 4.5-4.5 3.5 3L19.5 7" /><path d="M15 7h4.5v4.5" /></svg>
export const ICards = () => <svg {...P}><rect x="3" y="4" width="8" height="11" rx="1.5" /><rect x="13" y="4" width="8" height="11" rx="1.5" /><path d="M5 19h14" /></svg>
export const IHeart = () => <svg {...P}><path d="M12 20.5S3.5 15.4 3.5 9A4.7 4.7 0 0 1 12 6.4 4.7 4.7 0 0 1 20.5 9c0 6.4-8.5 11.5-8.5 11.5Z" /></svg>
export const IPie = () => <svg {...P}><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5A9 9 0 0 1 20.5 9H15z" /></svg>
export const IList = () => <svg {...P}><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h1M4 12h1M4 18h1" /></svg>
export const IBox = () => <svg {...P}><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></svg>
export const IReceipt = () => <svg {...P}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>
export const IWallet = () => <svg {...P}><rect x="3" y="6" width="18" height="14" rx="2.5" /><path d="M3 10h18M16 15h2" /><path d="M6 6V5a1 1 0 0 1 1.2-1l10 1.5" /></svg>
export const ISun = () => <svg {...P}><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></svg>
export const IMoon = () => <svg {...P}><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
export const IShare = () => <svg {...P}><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" /><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7" /></svg>
/** Cadre de scan (coins) : carte ajoutée en la scannant */
export const IScan = () => <svg {...P}><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
export const IPhone = () => <svg {...P}><path d="M6.6 3.5h2.6l1.5 4-2 1.6a12.5 12.5 0 0 0 6.200 6.200l1.600-2 4 1.500v2.600a2 2 0 0 1-2.200 2A17 17 0 0 1 4.600 5.700a2 2 0 0 1 2-2.200z" /></svg>
export const ICam = () => <svg {...P}><rect x="2.500" y="6" width="13" height="12" rx="3" /><path d="m15.500 10.500 6-3.300v9.600l-6-3.300" /></svg>
export const IMic = () => <svg {...P}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" /></svg>
export const IFlip = () => <svg {...P}><path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500" /></svg>
export const ISend = () => <svg {...P}><path d="M20.500 3.500 10 14M20.500 3.500l-6.500 17-4-6.500-6.500-4z" /></svg>
export const IBubble = () => <svg {...P}><path d="M4 5.500A1.500 1.500 0 0 1 5.500 4h13A1.500 1.500 0 0 1 20 5.500v9a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 4v-4h-1A1.500 1.500 0 0 1 4 14.500z" /></svg>
export const IBell = () => <svg {...P}><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500a2.200 2.200 0 0 0 4 0" /></svg>
export const ICal = () => <svg {...P}><rect x="4" y="5" width="16" height="15" rx="2.500" /><path d="M4 10h16M8.500 3v4M15.500 3v4" /></svg>
export const IGlobe = () => <svg {...P} aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z" /></svg>
export const IMail = () => <svg {...P} aria-hidden><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></svg>
export const ILock = () => <svg {...P} aria-hidden><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>
export const IDown = () => <svg {...P} aria-hidden><path d="M12 4v11.5M7.5 11 12 15.5 16.5 11M5 20h14" /></svg>
export const IOut = () => <svg {...P} aria-hidden><path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10.5 12H21M17 8l4 4-4 4" /></svg>
export const ITikTok = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" /></svg>
export const IInsta = () => <svg {...P} aria-hidden><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M16.8 7.2h.01" /></svg>
export const ITag = () => <svg {...P} aria-hidden><path d="M4 4.500h7.500l8.500 8.500-7 7L4 11.500z" /><circle cx="8.300" cy="8.700" r="1.200" /></svg>
