import type { AirQualityData } from '../../types/weather';

interface OpenMeteoAirQualityResponse {
  current?: {
    european_aqi?: number | null;
    us_aqi?: number | null;
    pm10?: number | null;
    pm2_5?: number | null;
    carbon_monoxide?: number | null;
    nitrogen_dioxide?: number | null;
    sulphur_dioxide?: number | null;
    ozone?: number | null;
    uv_index?: number | null;
    alder_pollen?: number | null;
    birch_pollen?: number | null;
    grass_pollen?: number | null;
    mugwort_pollen?: number | null;
    olive_pollen?: number | null;
    ragweed_pollen?: number | null;
  };
  hourly?: {
    time: string[];
    european_aqi?: Array<number | null>;
    us_aqi?: Array<number | null>;
    ozone?: Array<number | null>;
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    uv_index?: Array<number | null>;
  };
}

export async function fetchAirQuality(lat: number, lon: number): Promise<AirQualityData> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: 'auto',
    forecast_days: '5',
    current: [
      'european_aqi',
      'us_aqi',
      'pm10',
      'pm2_5',
      'carbon_monoxide',
      'nitrogen_dioxide',
      'sulphur_dioxide',
      'ozone',
      'uv_index',
      'alder_pollen',
      'birch_pollen',
      'grass_pollen',
      'mugwort_pollen',
      'olive_pollen',
      'ragweed_pollen',
    ].join(','),
    hourly: ['european_aqi', 'us_aqi', 'ozone', 'pm2_5', 'pm10', 'nitrogen_dioxide', 'uv_index'].join(','),
  });

  const res = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Air Quality HTTP ${res.status}`);
  }

  const data = (await res.json()) as OpenMeteoAirQualityResponse;
  const c = data.current ?? {};
  const h = data.hourly;

  const hourly = (h?.time ?? []).map((time, idx) => ({
    time,
    europeanAqi: h?.european_aqi?.[idx] ?? null,
    usAqi: h?.us_aqi?.[idx] ?? null,
    ozone: h?.ozone?.[idx] ?? null,
    pm25: h?.pm2_5?.[idx] ?? null,
    pm10: h?.pm10?.[idx] ?? null,
    no2: h?.nitrogen_dioxide?.[idx] ?? null,
    uvIndex: h?.uv_index?.[idx] ?? null,
  }));

  return {
    fetchedAt: Date.now(),
    current: {
      europeanAqi: c.european_aqi ?? null,
      usAqi: c.us_aqi ?? null,
      pm25: c.pm2_5 ?? null,
      pm10: c.pm10 ?? null,
      ozone: c.ozone ?? null,
      no2: c.nitrogen_dioxide ?? null,
      so2: c.sulphur_dioxide ?? null,
      co: c.carbon_monoxide ?? null,
      uvIndex: c.uv_index ?? null,
      pollen: {
        ragweed: c.ragweed_pollen ?? null,
        grass: c.grass_pollen ?? null,
        birch: c.birch_pollen ?? null,
        alder: c.alder_pollen ?? null,
        mugwort: c.mugwort_pollen ?? null,
        olive: c.olive_pollen ?? null,
      },
    },
    hourly,
  };
}
