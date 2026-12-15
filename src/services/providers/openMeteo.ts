import type { SourceForecast, SourceId } from '../../types/weather';

interface OpenMeteoModelConfig {
  id: Extract<
    SourceId,
    'ecmwf_ifs025' | 'icon_seamless' | 'meteofrance_seamless' | 'gfs_seamless'
  >;
  name: string;
}

export const OPEN_METEO_MODELS: OpenMeteoModelConfig[] = [
  { id: 'ecmwf_ifs025', name: 'ECMWF IFS' },
  { id: 'icon_seamless', name: 'DWD ICON-EU' },
  { id: 'meteofrance_seamless', name: 'Météo-France ARPEGE' },
  { id: 'gfs_seamless', name: 'NOAA GFS' },
];

interface OpenMeteoResponse {
  timezone: string;
  current?: {
    time: string;
    temperature_2m: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    weather_code?: number;
    cloud_cover?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    pressure_msl?: number;
    is_day?: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    precipitation?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    uv_index?: Array<number | null>;
    weather_code?: Array<number | null>;
    is_day?: Array<number | null>;
  };
  daily?: {
    time: string[];
    weather_code?: Array<number | null>;
    temperature_2m_max: Array<number | null>;
    temperature_2m_min: Array<number | null>;
    precipitation_sum?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    wind_speed_10m_max?: Array<number | null>;
    uv_index_max?: Array<number | null>;
    relative_humidity_2m_mean?: Array<number | null>;
    sunrise?: string[];
    sunset?: string[];
  };
}

export async function fetchOpenMeteoModel(
  lat: number,
  lon: number,
  model: OpenMeteoModelConfig,
): Promise<SourceForecast> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    models: model.id,
    timezone: 'auto',
    forecast_days: '10',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'wind_speed_10m',
      'wind_direction_10m',
      'pressure_msl',
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
      'relative_humidity_2m',
      'uv_index',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'uv_index_max',
      'relative_humidity_2m_mean',
      'sunrise',
      'sunset',
    ].join(','),
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`${model.name} HTTP ${res.status}`);
  }

  const data = (await res.json()) as OpenMeteoResponse;
  if (!data.current || !data.daily) {
    throw new Error(`${model.name} incomplete payload`);
  }

  const c = data.current;
  const hourlyLen = Math.min(48, data.hourly?.time.length ?? 0);
  const hourly = [];
  for (let i = 0; i < hourlyLen; i++) {
    const temp = data.hourly?.temperature_2m[i];
    if (temp == null) continue;
    hourly.push({
      time: data.hourly!.time[i],
      temperature: temp,
      precipitationProbability: data.hourly?.precipitation_probability?.[i] ?? 0,
      precipitation: data.hourly?.precipitation?.[i] ?? 0,
      windSpeed: data.hourly?.wind_speed_10m?.[i] ?? 0,
      windDirection: data.hourly?.wind_direction_10m?.[i] ?? undefined,
      humidity: data.hourly?.relative_humidity_2m?.[i] ?? undefined,
      uvIndex: data.hourly?.uv_index?.[i] ?? undefined,
      weatherCode: data.hourly?.weather_code?.[i] ?? c.weather_code ?? 2,
      isDay: (data.hourly?.is_day?.[i] ?? 1) === 1,
    });
  }

  const daily = [];
  for (let i = 0; i < data.daily.time.length; i++) {
    const max = data.daily.temperature_2m_max[i];
    const min = data.daily.temperature_2m_min[i];
    if (max == null || min == null) continue;
    daily.push({
      date: data.daily.time[i],
      tempMax: max,
      tempMin: min,
      precipitationSum: data.daily.precipitation_sum?.[i] ?? 0,
      precipitationProbabilityMax: data.daily.precipitation_probability_max?.[i] ?? 0,
      windSpeedMax: data.daily.wind_speed_10m_max?.[i] ?? 0,
      uvIndexMax: data.daily.uv_index_max?.[i] ?? undefined,
      humidityMean: data.daily.relative_humidity_2m_mean?.[i] ?? undefined,
      sunrise: data.daily.sunrise?.[i],
      sunset: data.daily.sunset?.[i],
      weatherCode: data.daily.weather_code?.[i] ?? 2,
    });
  }

  return {
    sourceId: model.id,
    sourceName: model.name,
    fetchedAt: Date.now(),
    timezone: data.timezone || 'UTC',
    current: {
      time: c.time,
      temperature: c.temperature_2m,
      apparentTemperature: c.apparent_temperature ?? c.temperature_2m,
      humidity: c.relative_humidity_2m ?? 60,
      windSpeed: c.wind_speed_10m ?? 0,
      windDirection: c.wind_direction_10m ?? 0,
      precipitation: c.precipitation ?? 0,
      cloudCover: c.cloud_cover ?? 0,
      pressure: c.pressure_msl,
      isDay: (c.is_day ?? 1) === 1,
      weatherCode: c.weather_code ?? 2,
    },
    hourly,
    daily,
  };
}
