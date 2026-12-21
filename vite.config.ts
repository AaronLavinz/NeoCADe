import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: './',
        name: 'NeoCADe',
        short_name: 'NeoCADe',
        description: 'CAD y simulador electrotécnico',
        theme_color: '#18181B',
        background_color: '#F4F4F5',
        display: 'standalone',
        orientation: 'any',
        lang: 'es',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
          },
        ],
        launch_handler: {
          client_mode: ['focus-existing', 'auto'],
        },
        file_handlers: [
          {
            action: './',
            accept: {
              'application/json': ['.json'],
              'application/vnd.neocade': ['.neocade'],
              'application/x-cadesimu': ['.cad'],
            },
          },
        ],
        shortcuts: [
          {
            name: 'Nuevo circuito',
            short_name: 'Nuevo',
            url: './?action=new',
            icons: [
              {
                src: 'icons/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
              },
            ],
          },
          {
            name: 'Compartir',
            short_name: 'Compartir',
            url: './?action=share',
            icons: [
              {
                src: 'icons/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
              },
            ],
          },
        ],
        screenshots: [
          {
            src: 'screenshots/editor.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Edición',
          },
          {
            src: 'screenshots/simulation.png',
            sizes: '1280x720',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Simulación',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
