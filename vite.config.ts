import { copyFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // La version de l'appli, notée avec une panne pour retrouver le bon code
  define: { __BUILD__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7)) },
  // En ligne, /api/cm est une fonction Vercel ; en local, Vite lance le même code
  plugins: [react(), { name: 'cm', configureServer(s) { s.middlewares.use('/api/cm', async (q, r) => { const a = await (await s.ssrLoadModule('/api/cm.ts')).GET(new Request('http://x/' + (q.url ?? ''))) as Response; r.statusCode = a.status; r.setHeader('Content-Type', 'application/json'); r.end(await a.text()) }) } },
    // Une adresse inconnue : la même appli (elle dit « Page introuvable »), mais avec le vrai code 404 du serveur
    { name: 'page-404', apply: 'build', closeBundle() { copyFileSync('dist/index.html', 'dist/404.html') } }],
  server: {
    // En ligne, Vercel renvoie /tcg/… vers TCGCSV (voir vercel.json) ; en local, c'est Vite qui le fait.
    // TCGCSV demande aux applis de se présenter par leur nom (il refuse les navigateurs).
    proxy: { '/photo/lorcast': { target: 'https://cards.lorcast.io', changeOrigin: true, rewrite: p => p.replace(/^\/photo\/lorcast/, '') }, '/photo/ygo': { target: 'https://images.ygoprodeck.com', changeOrigin: true, rewrite: p => p.replace(/^\/photo\/ygo/, '') }, '/tcg': { target: 'https://tcgcsv.com', changeOrigin: true, headers: { 'user-agent': 'Cardora/1.0.0' }, rewrite: p => p.replace(/^\/tcg/, '/tcgplayer') } },
  },
})
