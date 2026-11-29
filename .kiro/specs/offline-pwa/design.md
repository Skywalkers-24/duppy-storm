# Design Document: Offline PWA

## Overview
`vite-plugin-pwa` (Workbox `generateSW`) builds a service worker that precaches every emitted asset. The app has no runtime network dependencies, so precaching is sufficient: no runtime caching rules are needed. State lives in `localStorage`.

## Architecture
```
 first visit (online)               later visits (any connectivity)
 ───────────────────                ─────────────────────────────────
 browser ─► index.html              browser ─► Service Worker ─► precache ─► app shell
          ─► JS, CSS, fonts                                        ▲
          ─► storm JSON, world map              autoUpdate: new SW installs, activates on next load
          ─► registers sw.js ─► precaches 31 entries (~1.5 MB)

 app state ◄──► localStorage "duppy-storm.v1"   (language, calm, place, storm, profile, ticks, hasPlan)
```

## Components and Interfaces

### `vite.config.ts`
```ts
VitePWA({
  registerType: 'autoUpdate',
  includeAssets: ['icon.svg'],
  manifest: { name: 'Duppy Storm', short_name: 'Duppy Storm', display: 'standalone',
              theme_color: '#0f161a', background_color: '#0f161a',
              icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] },
  workbox: { globPatterns: ['**/*.{js,css,html,svg,json,woff2,woff}'], maximumFileSizeToCacheInBytes: 6_000_000 },
})
```

### Persistence (`src/ui/app-context.tsx`)
```ts
const KEY = 'duppy-storm.v1'
load(): Persisted   // JSON.parse merged over safe defaults; try/catch around storage access
useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])   // try/catch
```
`packed` (game) is plain React state and is never written.

### Print
`@media print` hides `.topbar`, `.no-print`, `.skip`; black on white; `.card { break-inside: avoid; border: 1px solid #999 }`.

## Data Models
`Persisted { lang, calm, placeId, custom: LatLon | null, stormId, profile: HouseholdProfile, ticked: string[], hasPlan }`. Versioned by the storage key; a future shape change bumps the key.

## Correctness Properties
1. **Offline reload**: after the service worker is ready, with the network off, reloading shows the plan screen content.
2. **Defaults**: for any partial or corrupt stored object, `load()` returns a complete `Persisted` (missing fields filled).
3. **Storage failure**: with `localStorage` throwing, the provider still renders and updates state.
4. **No third-party requests**: the page makes no request to any origin other than its own.
5. **Size**: the precache manifest stays under 6 MB.

## Error Handling
- Storage exceptions are caught and ignored.
- The service worker only registers in production builds; development mode is unaffected.
- If the browser has no service worker support the app still works online.

## Testing Strategy
- Property 1: Playwright waits for `navigator.serviceWorker.ready`, goes offline, reloads, expects "Your plan".
- Property 4: Playwright listens to `page.on('request')` during a full run and fails on any foreign origin.
- Property 2 and 3: unit tests with a fake `localStorage` (follow-up).
- Property 5: `make build` prints the precache size; the e2e job fails above the limit.
- Manual: Lighthouse installability on a real phone before submission.
