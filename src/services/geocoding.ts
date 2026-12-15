import type { Lang } from '../i18n/translations';
import type { LocationItem } from '../types/weather';

interface OpenMeteoGeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  timezone?: string;
}

export const ROMANIA_QUICK_CITIES: LocationItem[] = [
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
  {
    id: 'ro-timisoara',
    name: 'Timișoara',
    region: 'Timiș',
    country: 'Romania',
    lat: 45.7489,
    lon: 21.2087,
    timezone: 'Europe/Bucharest',
  },
  {
    id: 'ro-iasi',
    name: 'Iași',
    region: 'Iași',
    country: 'Romania',
    lat: 47.1585,
    lon: 27.6014,
    timezone: 'Europe/Bucharest',
  },
  {
    id: 'ro-constanta',
    name: 'Constanța',
    region: 'Constanța',
    country: 'Romania',
    lat: 44.1598,
    lon: 28.6348,
    timezone: 'Europe/Bucharest',
  },
];

export async function searchLocations(query: string, lang: Lang = 'en'): Promise<LocationItem[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed,
  )}&count=8&language=${lang}&format=json`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Geocoding failed (${res.status})`);
  }

  const data = (await res.json()) as { results?: OpenMeteoGeoResult[] };
  if (!data.results) return [];

  return data.results.map((item) => ({
    id: `geo-${item.id}`,
    name: item.name,
    region: item.admin1,
    country: item.country ?? '',
    lat: item.latitude,
    lon: item.longitude,
    timezone: item.timezone,
  }));
}
