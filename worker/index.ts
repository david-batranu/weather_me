export interface Env {
  ASSETS: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function parseCoords(url: URL): { lat: number; lon: number } | null {
  const latStr = url.searchParams.get('lat');
  const lonStr = url.searchParams.get('lon');
  if (!latStr || !lonStr) return null;
  const lat = Number(latStr);
  const lon = Number(lonStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

async function handleMetNo(url: URL, ctx: ExecutionContext): Promise<Response> {
  const coords = parseCoords(url);
  if (!coords) {
    return jsonResponse({ error: 'Invalid lat/lon' }, 400);
  }

  // Quantize to 2 decimals (~1 km) to maximize edge cache hits on Free Plan
  const qLat = coords.lat.toFixed(2);
  const qLon = coords.lon.toFixed(2);
  const cacheKey = new Request(`${url.origin}/api/metno?lat=${qLat}&lon=${qLon}`, { method: 'GET' });
  const cache = caches.default;

  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  const upstreamUrl = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${qLat}&lon=${qLon}`;
  const upstreamRes = await fetch(upstreamUrl, {
    headers: {
      'User-Agent': 'WeatherMePWA/1.0 (https://weather-me.workers.dev)',
      Accept: 'application/json',
    },
  });

  if (!upstreamRes.ok) {
    return jsonResponse({ error: `MET Norway upstream ${upstreamRes.status}` }, 502);
  }

  const body = await upstreamRes.arrayBuffer();
  const response = new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=900',
      ...CORS_HEADERS,
    },
  });

  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

async function handleOverpass(url: URL, ctx: ExecutionContext): Promise<Response> {
  const coords = parseCoords(url);
  if (!coords) {
    return jsonResponse({ error: 'Invalid lat/lon' }, 400);
  }

  const rawRadius = Number(url.searchParams.get('radius') ?? '65');
  const radius = Math.min(260, Math.max(40, Number.isFinite(rawRadius) ? Math.round(rawRadius) : 65));

  // Quantize to 4 decimals (~10 m) for 7-day edge cache
  const qLat = coords.lat.toFixed(4);
  const qLon = coords.lon.toFixed(4);
  const cacheKey = new Request(`${url.origin}/api/overpass?lat=${qLat}&lon=${qLon}&radius=${radius}`, {
    method: 'GET',
  });
  const cache = caches.default;

  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  const latNum = Number(qLat);
  const lonNum = Number(qLon);
  const dLat = radius / 110_540;
  const dLon = radius / (111_320 * Math.max(0.2, Math.cos((latNum * Math.PI) / 180)));
  const bbox = `${(lonNum - dLon).toFixed(6)},${(latNum - dLat).toFixed(6)},${(lonNum + dLon).toFixed(6)},${(latNum + dLat).toFixed(6)}`;

  const osmUrl = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox}`;
  const res = await fetch(osmUrl, {
    headers: {
      'User-Agent': 'WeatherMePWA/1.0 (https://weather-me.workers.dev)',
      Accept: 'application/json',
    },
  });

  if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) {
    return jsonResponse({ error: `OSM upstream ${res.status}` }, 502);
  }

  const body = await res.arrayBuffer();
  const response = new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=604800',
      ...CORS_HEADERS,
    },
  });

  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, region: 'cf-edge' });
    }

    if (url.pathname === '/api/metno' && request.method === 'GET') {
      return handleMetNo(url, ctx);
    }

    if (url.pathname === '/api/overpass' && request.method === 'GET') {
      return handleOverpass(url, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};
