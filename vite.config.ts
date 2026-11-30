/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
// BASE_PATH lets the same build run at a sub-path (GitHub Pages serves it at /duppy-storm/).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  // File events do not cross the Docker bind mount on macOS, so the dev server polls instead.
  server: { watch: process.env.VITE_POLL === 'true' ? { usePolling: true, interval: 300 } : undefined },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ["icons/favicon-64.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: 'Duppy Storm',
        short_name: 'Duppy Storm',
        description: 'A hurricane preparedness game that haunts you more as the storm gets closer.',
        theme_color: '#0f161a',
        background_color: '#0f161a',
        display: 'standalone',
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,json,woff2,woff,webp,png,jpg}"],
        // Large scene images are fetched on first use and then cached, so the offline download stays small.
        globIgnores: ["**/*-1600.webp", "og-image.jpg"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith("-1600.webp"),
            handler: "CacheFirst",
            options: { cacheName: "scenes", expiration: { maxEntries: 6 } },
          },
        ],
        maximumFileSizeToCacheInBytes: 6_000_000,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
  },
})
