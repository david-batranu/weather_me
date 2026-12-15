import type { DailyPoint, HourlyPoint, SourceForecast } from '../../types/weather';
import { metNoSymbolToWmo } from './wmo';

interface MetNoTimeseriesEntry {
  time: string;
  data: {
    instant: {
      details: {
        air_temperature?: number;
        relative_humidity?: number;
        wind_speed?: number; // m/s
        wind_from_direction?: number;
        cloud_area_fraction?: number;
        air_pressure_at_sea_level?: number;
      };
    };
    next_1_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
    next_6_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number };
    };
  };
}

interface MetNoResponse {
  properties?: {
    timeseries?: MetNoTimeseriesEntry[];
  };
}

export async function fetchMetNoForecast(
  lat: number,
  lon: number,
  timezone = 'Europe/Bucharest',
): Promise<SourceForecast | null> {
  try {
    const res = await fetch(`/api/metno?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}`);
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;

    const data = (await res.json()) as MetNoResponse;
    const series = data.properties?.timeseries;
    if (!series || series.length === 0) return null;

    const first = series[0];
    const det = first.data.instant.details;
    const sym = first.data.next_1_hours?.summary?.symbol_code ?? first.data.next_6_hours?.summary?.symbol_code;
    const precipNow = first.data.next_1_hours?.details?.precipitation_amount ?? 0;

    const hourly: HourlyPoint[] = [];
    const byDate = new Map<
      string,
      { temps: number[]; precip: number; winds: number[]; codes: number[] }
    >();

    for (let i = 0; i < series.length; i++) {
      const item = series[i];
      const d = item.data.instant.details;
      const temp = d.air_temperature;
      if (temp == null) continue;

      const windKmh = (d.wind_speed ?? 0) * 3.6;
      const p1 = item.data.next_1_hours?.details?.precipitation_amount ?? 0;
      const p6 = item.data.next_6_hours?.details?.precipitation_amount ?? 0;
      const itemSym =
        item.data.next_1_hours?.summary?.symbol_code ?? item.data.next_6_hours?.summary?.symbol_code;
      const code = metNoSymbolToWmo(itemSym);
      const hourNum = Number(item.time.slice(11, 13));
      const isDay = hourNum >= 6 && hourNum <= 20;

      if (hourly.length < 48) {
        hourly.push({
          time: item.time,
          temperature: temp,
          precipitationProbability: p1 > 0.1 || p6 > 0.3 ? 65 : 10,
          precipitation: p1,
          windSpeed: windKmh,
          weatherCode: code,
          isDay,
        });
      }

      const dateKey = item.time.slice(0, 10);
      const bucket = byDate.get(dateKey) ?? { temps: [], precip: 0, winds: [], codes: [] };
      bucket.temps.push(temp);
      bucket.precip += p1 > 0 ? p1 : p6 / 6;
      bucket.winds.push(windKmh);
      bucket.codes.push(code);
      byDate.set(dateKey, bucket);
    }

    const daily: DailyPoint[] = Array.from(byDate.entries())
      .slice(0, 10)
      .map(([date, b]) => ({
        date,
        tempMax: Math.max(...b.temps),
        tempMin: Math.min(...b.temps),
        precipitationSum: Number(b.precip.toFixed(1)),
        precipitationProbabilityMax: b.precip > 0.5 ? 70 : 15,
        windSpeedMax: Math.max(...b.winds),
        weatherCode: b.codes[Math.floor(b.codes.length / 2)] ?? 2,
      }));

    const firstHour = Number(first.time.slice(11, 13));

    return {
      sourceId: 'met_no',
      sourceName: 'MET Norway (yr.no)',
      fetchedAt: Date.now(),
      timezone,
      current: {
        time: first.time,
        temperature: det.air_temperature ?? 10,
        apparentTemperature: det.air_temperature ?? 10,
        humidity: det.relative_humidity ?? 65,
        windSpeed: (det.wind_speed ?? 0) * 3.6,
        windDirection: det.wind_from_direction ?? 0,
        precipitation: precipNow,
        cloudCover: det.cloud_area_fraction ?? 0,
        pressure: det.air_pressure_at_sea_level,
        isDay: firstHour >= 6 && firstHour <= 20,
        weatherCode: metNoSymbolToWmo(sym),
      },
      hourly,
      daily,
    };
  } catch {
    return null;
  }
}
