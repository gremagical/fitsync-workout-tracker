import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const basePath = process.env.VITE_BASE_PATH || '/';
const appRole = process.env.VITE_APP_ROLE === 'coach' ? 'coach' : 'client';
const isCoach = appRole === 'coach';

const outDir = process.env.VITE_OUT_DIR || (isCoach ? 'dist-pt' : 'dist-client');
const appTitle = isCoach ? 'FitSync PT — Coach & Trainer' : 'FitSync Client — Workout Tracker';
const shortName = isCoach ? 'FitSync PT' : 'FitSync Client';
const appDesc = isCoach
  ? 'Aplikasi Personal Trainer & Coach untuk mengelola program dan progres latihan Client.'
  : 'Aplikasi Workout Tracker pribadi untuk mencatat latihan gym, kardio, dan progres.';

function htmlTitlePlugin() {
  return {
    name: 'fitsync-html-flavor',
    transformIndexHtml(html) {
      return html
        .replace(/__APP_TITLE__/g, appTitle)
        .replace(/__APP_SHORT_NAME__/g, shortName)
        .replace(/__APP_DESC__/g, appDesc);
    }
  };
}

export default defineConfig({
  base: basePath,
  define: {
    'import.meta.env.VITE_APP_ROLE': JSON.stringify(appRole)
  },
  plugins: [
    react(),
    htmlTitlePlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        id: isCoach ? './pt/' : './client/',
        name: appTitle,
        short_name: shortName,
        description: appDesc,
        lang: 'id-ID',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        background_color: '#09090b',
        theme_color: '#09090b',
        categories: ['fitness', 'health', 'sports', 'lifestyle'],
        icons: [
          {
            src: 'icons/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icons/apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      },
      includeAssets: [
        'icons/icon.svg',
        'icons/favicon.png',
        'icons/apple-touch-icon.png',
        'icons/pwa-192x192.png',
        'icons/pwa-512x512.png',
        'icons/pwa-maskable-512x512.png'
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: `${basePath}index.html`,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
      },
      devOptions: {
        enabled: true
      }
    })
  ],
  build: {
    outDir,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'lucide-react'],
          'vendor-dexie': ['dexie', 'dexie-react-hooks'],
          'vendor-qr': ['html5-qrcode', 'qrcode', 'jsqr']
        }
      }
    }
  }
});
