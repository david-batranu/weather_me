import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function localOsmDevProxy(): Plugin {
  return {
    name: 'local-osm-dev-proxy',
    configureServer(server) {
      server.middlewares.use('/api/overpass', async (req, res) => {
        try {
          const url = new URL(req.url ?? '', 'http://127.0.0.1');
          const lat = Number(url.searchParams.get('lat'));
          const lon = Number(url.searchParams.get('lon'));
          const radius = Math.min(260, Math.max(40, Number(url.searchParams.get('radius') ?? '65') || 65));
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid lat/lon' }));
            return;
          }
          const dLat = radius / 110_540;
          const dLon = radius / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
          const bbox = `${(lon - dLon).toFixed(6)},${(lat - dLat).toFixed(6)},${(lon + dLon).toFixed(6)},${(lat + dLat).toFixed(6)}`;
          const upstream = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox}`, {
            headers: {
              'User-Agent': 'WeatherMePWA/1.0 (local-dev)',
              Accept: 'application/json',
            },
          });
          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(Buffer.from(await upstream.arrayBuffer()));
        } catch {
          res.statusCode = 502;
          res.end(JSON.stringify({ error: 'OSM dev proxy failed' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localOsmDevProxy(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Weather Me',
        short_name: 'Weather Me',
        description: 'Cute 50m diorama weather & multi-source forecast PWA',
        theme_color: '#EBF0F3',
        background_color: '#EBF0F3',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
});
