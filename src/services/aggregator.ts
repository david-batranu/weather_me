import type {
  AggregatedDailyPoint,
  AggregatedForecast,
  HourlyPoint,
  LocationItem,
  SourceForecast,
  SourceId,
} from '../types/weather';
import { OPEN_METEO_MODELS, fetchOpenMeteoModel } from './providers/openMeteo';
import { fetchMetNoForecast } from './providers/metNo';
import { fetchNwsForecast } from './providers/nws';

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function modeCode(codes: number[]): number {
  if (codes.length === 0) return 2;
  const counts = new Map<number, number>();
  let bestCode = codes[0];
  let bestCount = 0;
  for (const c of codes) {
    const next = (counts.get(c) ?? 0) + 1;
    counts.set(c, next);
    if (next > bestCount) {
      bestCount = next;
      bestCode = c;
    }
  }
  return bestCode;
}

export async function fetchAggregatedForecast(
  location: LocationItem,
  enabledSources: Record<SourceId, boolean>,
): Promise<AggregatedForecast> {
  const tasks: Array<Promise<SourceForecast | null>> = [];

  for (const model of OPEN_METEO_MODELS) {
    if (enabledSources[model.id] !== false) {
      tasks.push(fetchOpenMeteoModel(location.lat, location.lon, model).catch(() => null));
    }
  }

  if (enabledSources.met_no !== false) {
    tasks.push(fetchMetNoForecast(location.lat, location.lon, location.timezone));
  }

  if (enabledSources.nws !== false) {
    tasks.push(fetchNwsForecast(location.lat, location.lon));
  }

  const results = await Promise.all(tasks);
  const sources = results.filter((r): r is SourceForecast => r !== null);

  if (sources.length === 0) {
    throw new Error('All weather sources failed to respond. Check your connection.');
  }

  const primary = sources[0];
  const temps = sources.map((s) => s.current.temperature);
  const tempSpread = {
    min: Number(Math.min(...temps).toFixed(1)),
    max: Number(Math.max(...temps).toFixed(1)),
  };
  const spreadWidth = tempSpread.max - tempSpread.min;
  const agreement: 'high' | 'medium' | 'low' =
    spreadWidth <= 2 ? 'high' : spreadWidth <= 4 ? 'medium' : 'low';

  const current = {
    time: primary.current.time,
    temperature: Number(median(temps).toFixed(1)),
    apparentTemperature: Number(median(sources.map((s) => s.current.apparentTemperature)).toFixed(1)),
    humidity: Math.round(mean(sources.map((s) => s.current.humidity))),
    windSpeed: Number(mean(sources.map((s) => s.current.windSpeed)).toFixed(1)),
    windDirection: primary.current.windDirection,
    precipitation: Number(mean(sources.map((s) => s.current.precipitation)).toFixed(2)),
    cloudCover: Math.round(mean(sources.map((s) => s.current.cloudCover))),
    pressure: primary.current.pressure,
    uvIndex: primary.current.uvIndex,
    isDay: primary.current.isDay,
    weatherCode: modeCode(sources.map((s) => s.current.weatherCode)),
  };

  // Align hourly by index from primary (Open-Meteo models share exact hourly timestamps)
  const hourly: HourlyPoint[] = primary.hourly.map((pt, idx) => {
    const matching = sources
      .map((s) => s.hourly[idx])
      .filter((h): h is HourlyPoint => Boolean(h));
    const humidities = matching.map((m) => m.humidity).filter((v): v is number => v != null);
    const uvs = matching.map((m) => m.uvIndex).filter((v): v is number => v != null);
    const dirs = matching.map((m) => m.windDirection).filter((v): v is number => v != null);
    return {
      time: pt.time,
      temperature: Number(median(matching.map((m) => m.temperature)).toFixed(1)),
      precipitationProbability: Math.round(mean(matching.map((m) => m.precipitationProbability))),
      precipitation: Number(mean(matching.map((m) => m.precipitation)).toFixed(2)),
      windSpeed: Number(mean(matching.map((m) => m.windSpeed)).toFixed(1)),
      windDirection: dirs.length > 0 ? dirs[0] : undefined,
      humidity: humidities.length > 0 ? Math.round(mean(humidities)) : undefined,
      uvIndex: uvs.length > 0 ? Number(mean(uvs).toFixed(1)) : undefined,
      weatherCode: modeCode(matching.map((m) => m.weatherCode)),
      isDay: pt.isDay,
    };
  });

  // Align daily by date string
  const daily: AggregatedDailyPoint[] = primary.daily.map((d) => {
    const matching = sources
      .map((s) => s.daily.find((sd) => sd.date === d.date))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const maxes = matching.map((m) => m.tempMax);
    const mins = matching.map((m) => m.tempMin);
    const uvs = matching.map((m) => m.uvIndexMax).filter((u): u is number => u != null);
    const hums = matching.map((m) => m.humidityMean).filter((h): h is number => h != null);

    return {
      date: d.date,
      tempMax: Number(median(maxes).toFixed(1)),
      tempMin: Number(median(mins).toFixed(1)),
      tempMaxSpread: {
        min: Number(Math.min(...maxes).toFixed(1)),
        max: Number(Math.max(...maxes).toFixed(1)),
      },
      tempMinSpread: {
        min: Number(Math.min(...mins).toFixed(1)),
        max: Number(Math.max(...mins).toFixed(1)),
      },
      precipitationSum: Number(mean(matching.map((m) => m.precipitationSum)).toFixed(1)),
      precipitationProbabilityMax: Math.round(
        mean(matching.map((m) => m.precipitationProbabilityMax)),
      ),
      windSpeedMax: Number(mean(matching.map((m) => m.windSpeedMax)).toFixed(1)),
      uvIndexMax: uvs.length > 0 ? Number(mean(uvs).toFixed(1)) : undefined,
      humidityMean: hums.length > 0 ? Math.round(mean(hums)) : undefined,
      sunrise: matching.find((m) => m.sunrise)?.sunrise ?? d.sunrise,
      sunset: matching.find((m) => m.sunset)?.sunset ?? d.sunset,
      weatherCode: modeCode(matching.map((m) => m.weatherCode)),
    };
  });

  return {
    locationId: location.id,
    fetchedAt: Date.now(),
    timezone: primary.timezone,
    sources,
    current,
    hourly,
    daily,
    agreement,
    tempSpread,
  };
}
