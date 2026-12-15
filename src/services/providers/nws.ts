import type { SourceForecast } from '../../types/weather';

function isInUnitedStates(lat: number, lon: number): boolean {
  return lat >= 18 && lat <= 72 && lon >= -179 && lon <= -65;
}

function nwsForecastToWmo(shortForecast: string): number {
  const s = shortForecast.toLowerCase();
  if (s.includes('thunder')) return 95;
  if (s.includes('snow')) return 73;
  if (s.includes('rain') || s.includes('shower')) return 63;
  if (s.includes('fog') || s.includes('mist')) return 45;
  if (s.includes('mostly cloudy') || s.includes('overcast')) return 3;
  if (s.includes('partly') || s.includes('scattered')) return 2;
  return 0;
}

export async function fetchNwsForecast(lat: number, lon: number): Promise<SourceForecast | null> {
  if (!isInUnitedStates(lat, lon)) return null;

  try {
    const pointRes = await fetch(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`);
    if (!pointRes.ok) return null;
    const pointJson = (await pointRes.json()) as {
      properties?: { forecast?: string; forecastHourly?: string; timeZone?: string };
    };
    const forecastUrl = pointJson.properties?.forecastHourly;
    if (!forecastUrl) return null;

    const hrRes = await fetch(forecastUrl);
    if (!hrRes.ok) return null;
    const hrJson = (await hrRes.json()) as {
      properties?: {
        periods?: Array<{
          startTime: string;
          isDaytime: boolean;
          temperature: number;
          temperatureUnit: string;
          windSpeed: string;
          shortForecast: string;
          probabilityOfPrecipitation?: { value?: number | null };
          relativeHumidity?: { value?: number | null };
        }>;
      };
    };

    const periods = hrJson.properties?.periods;
    if (!periods || periods.length === 0) return null;

    const toC = (t: number, unit: string) => (unit === 'F' ? ((t - 32) * 5) / 9 : t);
    const parseWindKmh = (w: string) => {
      const m = w.match(/\d+/);
      return m ? Number(m[0]) * 1.609 : 0;
    };

    const first = periods[0];
    const currentTemp = toC(first.temperature, first.temperatureUnit);
    const byDate = new Map<string, { temps: number[]; probs: number[]; winds: number[]; codes: number[] }>();

    const hourly = periods.slice(0, 48).map((p) => {
      const t = toC(p.temperature, p.temperatureUnit);
      const code = nwsForecastToWmo(p.shortForecast);
      const prob = p.probabilityOfPrecipitation?.value ?? 0;
      const wind = parseWindKmh(p.windSpeed);
      return {
        time: p.startTime,
        temperature: t,
        precipitationProbability: prob,
        precipitation: 0,
        windSpeed: wind,
        weatherCode: code,
        isDay: p.isDaytime,
      };
    });

    for (const p of periods) {
      const date = p.startTime.slice(0, 10);
      const bucket = byDate.get(date) ?? { temps: [], probs: [], winds: [], codes: [] };
      bucket.temps.push(toC(p.temperature, p.temperatureUnit));
      bucket.probs.push(p.probabilityOfPrecipitation?.value ?? 0);
      bucket.winds.push(parseWindKmh(p.windSpeed));
      bucket.codes.push(nwsForecastToWmo(p.shortForecast));
      byDate.set(date, bucket);
    }

    const daily = Array.from(byDate.entries())
      .slice(0, 10)
      .map(([date, b]) => ({
        date,
        tempMax: Math.max(...b.temps),
        tempMin: Math.min(...b.temps),
        precipitationSum: 0,
        precipitationProbabilityMax: Math.max(...b.probs),
        windSpeedMax: Math.max(...b.winds),
        weatherCode: b.codes[Math.floor(b.codes.length / 2)] ?? 2,
      }));

    return {
      sourceId: 'nws',
      sourceName: 'US NWS',
      fetchedAt: Date.now(),
      timezone: pointJson.properties?.timeZone ?? 'America/New_York',
      current: {
        time: first.startTime,
        temperature: currentTemp,
        apparentTemperature: currentTemp,
        humidity: first.relativeHumidity?.value ?? 55,
        windSpeed: parseWindKmh(first.windSpeed),
        windDirection: 0,
        precipitation: 0,
        cloudCover: 30,
        isDay: first.isDaytime,
        weatherCode: nwsForecastToWmo(first.shortForecast),
      },
      hourly,
      daily,
    };
  } catch {
    return null;
  }
}
