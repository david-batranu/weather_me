import type { Lang } from '../i18n/translations';
import type { LocationItem } from '../types/weather';

/**
 * Battery-safe one-shot coarse geolocation (no continuous watchPosition).
 */
export function getCoarseCurrentPosition(): Promise<{
  lat: number;
  lon: number;
  accuracy: number;
}> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported on this device'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lon: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy || 9999),
        });
      },
      (err) => {
        reject(new Error(err.message || 'Location permission denied'));
      },
      {
        enableHighAccuracy: false,
        maximumAge: 600_000, // 10 minutes
        timeout: 10_000,
      },
    );
  });
}

export async function resolveCurrentLocationItem(lang: Lang = 'en'): Promise<LocationItem> {
  const { lat, lon, accuracy } = await getCoarseCurrentPosition();

  // Best-effort reverse geocode via BigDataCloud free client endpoint, fallback to coords
  let name = lang === 'ro' ? 'Locația curentă' : 'Current Location';
  let region: string | undefined;
  let country = 'Local';

  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${lang}`,
    );
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      name = data.city || data.locality || name;
      region = data.principalSubdivision || undefined;
      country = data.countryName || country;
    }
  } catch {
    // Fallback gracefully
  }

  return {
    id: 'current-gps',
    name,
    region,
    country,
    lat,
    lon,
    isCurrentLocation: true,
    accuracyMeters: accuracy,
    isAccurateLocation: accuracy <= 150,
  };
}
