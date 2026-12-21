import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Instalable y con la app precargada en caché para abrirla sin conexión en el gimnasio.
    // Los datos ya funcionan offline gracias a localStorage y la cola de sincronización.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Gym Tracker',
        short_name: 'Gym Tracker',
        description: 'Registra rutinas, series y progreso.',
        lang: 'es',
        display: 'standalone',
        background_color: '#141311',
        theme_color: '#141311',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // El bundle principal supera el límite por defecto (2 MiB) cuando incluye jsPDF
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  // GitHub Pages sirve el sitio en https://<usuario>.github.io/gym-tracker/
  base: '/gym-tracker/',
})
