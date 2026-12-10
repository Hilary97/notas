import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative base so the built app also works from any static subfolder.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/apple-touch-icon-v2.png',
        'icons/icon-192-v2.png',
        'icons/icon-512-v2.png',
        'icons/icon-512-maskable-v2.png',
      ],
      manifest: {
        name: 'Letras',
        short_name: 'Letras',
        description: 'Biblioteca de letras de canciones, 100% offline',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0d0f13',
        theme_color: '#0d0f13',
        icons: [
          { src: 'icons/icon-192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512-maskable-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/apple-touch-icon-v2.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
        ],
      },
      workbox: {
        // Precache the whole app shell: after the first load everything works offline.
        globPatterns: ['**/*.{js,css,html,png,svg,json,webmanifest}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
