/** Le premier mot de chaque adresse de l'appli. Le même dans App.tsx (les pages) et vercel.json (ce que le serveur ouvre) : routes.test.ts le vérifie. */
export const PARTS = ['jeux', 'carte', 'produit', 'produits', 'chercher', 'ajouter', 'classeurs', 'collection', 'investir', 'envies', 'stats', 'boutique', 'compte', 'nouveautes',
  'echange', 'vitrine', 'amis', 'sorties', 'formules', 'confidentialite', 'conditions', 'decouvrir']
export const knownPath = (p: string) => p === '/' || p === '/index.html' || PARTS.includes(p.split('/')[1])
