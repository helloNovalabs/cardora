import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En ligne, Vercel renvoie /tcg/… vers TCGCSV (voir vercel.json) ; en local, c'est Vite qui le fait.
    // TCGCSV demande aux applis de se présenter par leur nom (il refuse les navigateurs).
    proxy: { '/photo/lorcast': { target: 'https://cards.lorcast.io', changeOrigin: true, rewrite: p => p.replace(/^\/photo\/lorcast/, '') }, '/photo/ygo': { target: 'https://images.ygoprodeck.com', changeOrigin: true, rewrite: p => p.replace(/^\/photo\/ygo/, '') }, '/tcg': { target: 'https://tcgcsv.com', changeOrigin: true, headers: { 'user-agent': 'Cardora/1.0.0' }, rewrite: p => p.replace(/^\/tcg/, '/tcgplayer') } },
  },
})
