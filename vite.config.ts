import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { animationsVersion, appDefines, scenesVersion, spritesVersion } from './vite.defines.ts'

export default defineConfig({
  define: appDefines,
  plugins: [
    react(),
    cloudflare(),
    VitePWA({
      // A new version waits until the user accepts it; it is never applied mid-battle.
      registerType: 'prompt',
      injectRegister: false,
      // The glob below already covers the icons; listing them twice duplicates precache entries.
      includeManifestIcons: false,
      manifest: {
        name: 'Denborn',
        short_name: 'Denborn',
        description: 'A fan-made Pokémon tabletop RPG companion.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        background_color: '#000000',
        theme_color: '#101018',
        // The ball (decision 209), each of its pixels a whole number of the icon's. The round-cut one keeps a wider
        // margin: Android may cut an icon to a circle.
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The first stage of working offline (decision 181): the app, the game data, the icon sheets and the
        // battle engine. Workbox's defaults skip images and anything over 2 MiB, which would leave the engine out.
        // (The plugin adds the web manifest itself.)
        // The sounds that come with the app (decision 457): the interface's, a fight's, the jingles and the menu's music. The cries and the
        // other music are the page's to keep (src/sound/sound-store.ts).
        globPatterns: ['**/*.{js,css,html,wasm,json,svg,png,gif,woff2}', 'sounds/precache/*.{wav,mp3}'],
        // The second stage: the battle sprites are not part of the install. The page fetches those of what the device
        // plays in the background, into a cache of their own (src/pwa/sprite-cache.ts, decision 385); this route serves
        // them from it, and keeps there any other sprite the first time it is shown. A form nothing animates has a
        // still picture instead (decision 421), which is one of them.
        // Nor are a fight's animations (decision 467): only their list comes with the app. The page keeps ahead those of
        // the moves the device plays, into a cache of their own (src/pwa/animation-cache.ts); the second route serves
        // them from it, and keeps there any other the first time it plays.
        globIgnores: ['**/node_modules/**/*', 'sprites/**/*.gif', 'sprites/gen5/**/*', 'sprites/gen5-back/**/*', 'animations/*/**/*', 'scenes/**/*', 'assets/renderer-*.js'],
        runtimeCaching: [
          { urlPattern: /\/sprites\/(.+\.gif|gen5(-back)?\/.+\.png)$/, handler: 'CacheFirst', options: { cacheName: `denborn-sprites-${spritesVersion}` } },
          { urlPattern: /\/animations\/(data|sheets|sounds|pictures)\//, handler: 'CacheFirst', options: { cacheName: `denborn-animations-${animationsVersion}` } },
          // The 2.5D scene's kit (decision 513) and its code (three.js among it): kept the first time a fight is shown, never part of the install.
          { urlPattern: /\/scenes\/megakit\//, handler: 'CacheFirst', options: { cacheName: `denborn-scenes-${scenesVersion}` } },
          { urlPattern: /\/assets\/renderer-[\w-]+\.js$/, handler: 'CacheFirst', options: { cacheName: 'denborn-scene-code', expiration: { maxEntries: 2 } } },
        ],
        maximumFileSizeToCacheInBytes: 24 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/ws\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
