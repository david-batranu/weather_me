import type { WeatherCategory, WeatherCodeInfo } from '../../types/weather';

const WMO_TABLE: Record<number, { label: string; category: WeatherCategory }> = {
  0: { label: 'Clear sky', category: 'clear' },
  1: { label: 'Mainly clear', category: 'clear' },
  2: { label: 'Partly cloudy', category: 'partly-cloudy' },
  3: { label: 'Overcast', category: 'cloudy' },
  45: { label: 'Fog', category: 'fog' },
  48: { label: 'Rime fog', category: 'fog' },
  51: { label: 'Light drizzle', category: 'drizzle' },
  53: { label: 'Drizzle', category: 'drizzle' },
  55: { label: 'Dense drizzle', category: 'drizzle' },
  56: { label: 'Freezing drizzle', category: 'drizzle' },
  57: { label: 'Freezing drizzle', category: 'drizzle' },
  61: { label: 'Light rain', category: 'rain' },
  63: { label: 'Moderate rain', category: 'rain' },
  65: { label: 'Heavy rain', category: 'rain' },
  66: { label: 'Freezing rain', category: 'rain' },
  67: { label: 'Freezing rain', category: 'rain' },
  71: { label: 'Light snow', category: 'snow' },
  73: { label: 'Snow', category: 'snow' },
  75: { label: 'Heavy snow', category: 'snow' },
  77: { label: 'Snow grains', category: 'snow' },
  80: { label: 'Rain showers', category: 'rain' },
  81: { label: 'Showers', category: 'rain' },
  82: { label: 'Heavy showers', category: 'rain' },
  85: { label: 'Snow showers', category: 'snow' },
  86: { label: 'Heavy snow showers', category: 'snow' },
  95: { label: 'Thunderstorm', category: 'thunderstorm' },
  96: { label: 'Thunderstorm & hail', category: 'thunderstorm' },
  99: { label: 'Severe thunderstorm', category: 'thunderstorm' },
};

export function getWeatherInfo(code: number): WeatherCodeInfo {
  const entry = WMO_TABLE[code];
  if (entry) {
    return { code, label: entry.label, category: entry.category };
  }
  if (code >= 50 && code < 60) return { code, label: 'Drizzle', category: 'drizzle' };
  if (code >= 60 && code < 70) return { code, label: 'Rain', category: 'rain' };
  if (code >= 70 && code < 80) return { code, label: 'Snow', category: 'snow' };
  if (code >= 80 && code < 85) return { code, label: 'Showers', category: 'rain' };
  if (code >= 85 && code < 90) return { code, label: 'Snow showers', category: 'snow' };
  if (code >= 95) return { code, label: 'Thunderstorm', category: 'thunderstorm' };
  return { code, label: 'Cloudy', category: 'cloudy' };
}

export function metNoSymbolToWmo(symbolCode?: string): number {
  if (!symbolCode) return 2;
  const base = symbolCode.split('_')[0];
  if (base === 'clearsky') return 0;
  if (base === 'fair') return 1;
  if (base === 'partlycloudy') return 2;
  if (base === 'cloudy') return 3;
  if (base === 'fog') return 45;
  if (base.includes('thunder')) return 95;
  if (base.includes('snow') || base.includes('sleet')) return base.includes('heavy') ? 75 : 73;
  if (base.includes('rainshowers')) return base.includes('heavy') ? 82 : 80;
  if (base.includes('lightrain')) return 61;
  if (base.includes('heavyrain')) return 65;
  if (base.includes('rain')) return 63;
  return 2;
}
