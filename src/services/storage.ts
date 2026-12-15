import { get, set } from 'idb-keyval';
import type {
  AggregatedForecast,
  AirQualityData,
  LocationItem,
  MicroMapScene,
  UserSettings,
} from '../types/weather';

const KEYS = {
  LOCATIONS: 'wm:locations:v1',
  ACTIVE_ID: 'wm:active_location:v1',
  SETTINGS: 'wm:settings:v1',
  FORECAST_PREFIX: 'wm:forecast:v1:',
  AQ_PREFIX: 'wm:aq:v1:',
  SCENE_PREFIX: 'wm:scene:v5:',
  HAS_PICKED_LOCATION: 'wm:has_picked_location:v1',
};

export const DEFAULT_LOCATIONS: LocationItem[] = [
  {
    id: 'ro-bucuresti',
    name: 'Bucharest',
    region: 'București',
    country: 'Romania',
    lat: 44.4323,
    lon: 26.1014,
    timezone: 'Europe/Bucharest',
  },
  {
    id: 'ro-brasov',
    name: 'Brașov',
    region: 'Brașov',
    country: 'Romania',
    lat: 45.6427,
    lon: 25.5887,
    timezone: 'Europe/Bucharest',
  },
  {
    id: 'ro-cluj',
    name: 'Cluj-Napoca',
    region: 'Cluj',
    country: 'Romania',
    lat: 46.7712,
    lon: 23.6236,
    timezone: 'Europe/Bucharest',
  },
];

export function getDefaultSettings(): UserSettings {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const prefersRo =
    typeof navigator !== 'undefined' &&
    navigator.language?.toLowerCase().startsWith('ro');

  return {
    theme: prefersDark ? 'dark' : 'light',
    language: prefersRo ? 'ro' : 'en',
    tempUnit: 'C',
    windUnit: 'kmh',
    aqiScale: 'eu',
    ecoMode: Boolean(prefersReducedMotion),
    enabledSources: {
      ecmwf_ifs025: true,
      icon_seamless: true,
      meteofrance_seamless: true,
      gfs_seamless: true,
      met_no: true,
      nws: true,
    },
  };
}

function distanceKm(a: LocationItem, b: LocationItem): number {
  const dLat = (b.lat - a.lat) * 110.54;
  const dLon = (b.lon - a.lon) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/**
 * Deduplicates saved/GPS locations within 15km (e.g. GPS Bucharest vs starter Bucharest),
 * keeping the GPS-enriched entry when present.
 */
export function dedupeLocations(locations: LocationItem[]): LocationItem[] {
  const result: LocationItem[] = [];
  for (const loc of locations) {
    const existingIdx = result.findIndex(
      (r) => r.id === loc.id || distanceKm(r, loc) <= 15,
    );
    if (existingIdx === -1) {
      result.push(loc);
    } else if (loc.isCurrentLocation && !result[existingIdx].isCurrentLocation) {
      result[existingIdx] = loc;
    }
  }
  return result;
}

export async function loadLocations(): Promise<LocationItem[]> {
  const saved = await get<LocationItem[]>(KEYS.LOCATIONS);
  if (!saved || saved.length === 0) {
    await set(KEYS.LOCATIONS, DEFAULT_LOCATIONS);
    return DEFAULT_LOCATIONS;
  }
  const deduped = dedupeLocations(saved);
  if (deduped.length !== saved.length) {
    await set(KEYS.LOCATIONS, deduped);
  }
  return deduped;
}

export async function saveLocations(locations: LocationItem[]): Promise<void> {
  await set(KEYS.LOCATIONS, locations);
}

export async function loadActiveLocationId(): Promise<string | null> {
  return (await get<string>(KEYS.ACTIVE_ID)) ?? null;
}

export async function saveActiveLocationId(id: string): Promise<void> {
  await set(KEYS.ACTIVE_ID, id);
}

export async function loadSettings(): Promise<UserSettings> {
  const saved = await get<Partial<UserSettings>>(KEYS.SETTINGS);
  const defaults = getDefaultSettings();
  if (!saved) return defaults;
  return {
    ...defaults,
    ...saved,
    enabledSources: {
      ...defaults.enabledSources,
      ...(saved.enabledSources ?? {}),
    },
  };
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  await set(KEYS.SETTINGS, settings);
}

const FORECAST_TTL_MS = 20 * 60 * 1000;
const AQ_TTL_MS = 30 * 60 * 1000;
const SCENE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export async function getCachedForecast(locationId: string): Promise<{ data: AggregatedForecast; stale: boolean } | null> {
  const cached = await get<AggregatedForecast>(`${KEYS.FORECAST_PREFIX}${locationId}`);
  if (!cached) return null;
  return { data: cached, stale: Date.now() - cached.fetchedAt > FORECAST_TTL_MS };
}

export async function setCachedForecast(locationId: string, data: AggregatedForecast): Promise<void> {
  await set(`${KEYS.FORECAST_PREFIX}${locationId}`, data);
}

export async function getCachedAirQuality(locationId: string): Promise<{ data: AirQualityData; stale: boolean } | null> {
  const cached = await get<AirQualityData>(`${KEYS.AQ_PREFIX}${locationId}`);
  if (!cached) return null;
  return { data: cached, stale: Date.now() - cached.fetchedAt > AQ_TTL_MS };
}

export async function setCachedAirQuality(locationId: string, data: AirQualityData): Promise<void> {
  await set(`${KEYS.AQ_PREFIX}${locationId}`, data);
}

function sceneKey(lat: number, lon: number, radiusMeters = 50): string {
  return `${KEYS.SCENE_PREFIX}${lat.toFixed(4)}_${lon.toFixed(4)}_${radiusMeters}`;
}

export async function getCachedScene(
  lat: number,
  lon: number,
  radiusMeters = 50,
): Promise<MicroMapScene | null> {
  const cached = await get<MicroMapScene>(sceneKey(lat, lon, radiusMeters));
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > SCENE_TTL_MS) return null;
  return cached;
}

export async function setCachedScene(scene: MicroMapScene): Promise<void> {
  await set(sceneKey(scene.centerLat, scene.centerLon, scene.radiusMeters), scene);
}

export async function loadHasPickedLocation(): Promise<boolean> {
  return Boolean(await get<boolean>(KEYS.HAS_PICKED_LOCATION));
}

export async function saveHasPickedLocation(): Promise<void> {
  await set(KEYS.HAS_PICKED_LOCATION, true);
}
