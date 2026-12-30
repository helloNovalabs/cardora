/** Prévient tout de suite la personne qui gère Cardora qu'il y a un signalement. Raté : le travail du matin s'en charge. */
export const tellOwner = () => { fetch('/api/signalement', { method: 'POST', keepalive: true }).catch(() => {}) }
