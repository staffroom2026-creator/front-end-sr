import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { launchColor, pwaLaunch } from './scripts/pwa-launch.mjs'

import { resolveApiOrigin } from './src/services/apiEnvironment.js'

const localEnv = loadEnv('development', process.cwd(), 'VITE_')
const proxyTarget = resolveApiOrigin({
  development: true,
  configured: process.env.VITE_API_BASE_URL || localEnv.VITE_API_BASE_URL || '',
})
const release = process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString()
export default defineConfig({
  define: {
    'import.meta.env.VITE_STAFFROOM_RELEASE': JSON.stringify(release),
    'import.meta.env.VITE_STAFFROOM_VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV || ''),
  },
  plugins: [
    {
      name: 'staffroom-release',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'staffroom-release.json', source: JSON.stringify({ release }) })
      },
    },
    react(),
    tailwindcss(),
    pwaLaunch(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.png', 'favicon.svg'],
      manifest: {
        name: 'Staffroom',
        short_name: 'Staffroom',
        description: 'Staffroom teacher dashboard',
        theme_color: launchColor,
        background_color: launchColor,
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/signin',
        id: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        // Account pages must not reopen the worker's old HTML shell.
        navigateFallbackDenylist: [/^\/(?:signin|signup|verify-email)(?:[/?]|$)/, /^\/api(?:\/|$)/, /^\/auth(?:\/|$)/, /^\/teachers(?:\/|$)/, /^\/uploads(?:\/|$)/, /^\/health(?:\/|$)/],
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp}'],
        // Only the device-specific iOS startup image is needed by each installation.
        globIgnores: ['startup/**'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        importScripts: ['/push-sw.js'],
      },
      devOptions: {
        enabled: true,
      },
    }),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
        secure: true,
      },
      '/teachers': {
        target: proxyTarget,
        changeOrigin: true,
        secure: true,
      },
      '/auth': {
        target: proxyTarget,
        changeOrigin: true,
        secure: true,
      },
      '/health': {
        target: proxyTarget,
        changeOrigin: true,
        secure: true,
      },
      '/uploads': {
        target: proxyTarget,
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
