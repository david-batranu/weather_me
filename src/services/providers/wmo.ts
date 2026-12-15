import type { WeatherCategory, WeatherCodeInfo } from '../../types/weather';

const WMO_TABLE: Record<number, { label: string; labelRo: string; category: WeatherCategory }> = {
  0: { label: 'Clear sky', labelRo: 'Cer senin', category: 'clear' },
  1: { label: 'Mainly clear', labelRo: 'Predominant senin', category: 'clear' },
  2: { label: 'Partly cloudy', labelRo: 'Parțial noros', category: 'partly-cloudy' },
  3: { label: 'Overcast', labelRo: 'Acoperit', category: 'cloudy' },
  45: { label: 'Fog', labelRo: 'Ceață', category: 'fog' },
  48: { label: 'Rime fog', labelRo: 'Ceață cu chiciură', category: 'fog' },
  51: { label: 'Light drizzle', labelRo: 'Burniță slabă', category: 'drizzle' },
  53: { label: 'Drizzle', labelRo: 'Burniță', category: 'drizzle' },
  55: { label: 'Dense drizzle', labelRo: 'Burniță densă', category: 'drizzle' },
  56: { label: 'Freezing drizzle', labelRo: 'Burniță înghețată', category: 'drizzle' },
  57: { label: 'Freezing drizzle', labelRo: 'Burniță înghețată', category: 'drizzle' },
  61: { label: 'Light rain', labelRo: 'Ploaie slabă', category: 'rain' },
  63: { label: 'Moderate rain', labelRo: 'Ploaie moderată', category: 'rain' },
  65: { label: 'Heavy rain', labelRo: 'Ploaie torențială', category: 'rain' },
  66: { label: 'Freezing rain', labelRo: 'Ploaie înghețată', category: 'rain' },
  67: { label: 'Freezing rain', labelRo: 'Ploaie înghețată', category: 'rain' },
  71: { label: 'Light snow', labelRo: 'Ninsoare slabă', category: 'snow' },
  73: { label: 'Snow', labelRo: 'Ninsoare', category: 'snow' },
  75: { label: 'Heavy snow', labelRo: 'Ninsoare abundentă', category: 'snow' },
  77: { label: 'Snow grains', labelRo: 'Grăunțe de zăpadă', category: 'snow' },
  80: { label: 'Rain showers', labelRo: 'Averse de ploaie', category: 'rain' },
  81: { label: 'Showers', labelRo: 'Averse', category: 'rain' },
  82: { label: 'Heavy showers', labelRo: 'Averse puternice', category: 'rain' },
  85: { label: 'Snow showers', labelRo: 'Averse de ninsoare', category: 'snow' },
  86: { label: 'Heavy snow showers', labelRo: 'Averse abundente de ninsoare', category: 'snow' },
  95: { label: 'Thunderstorm', labelRo: 'Furtună', category: 'thunderstorm' },
  96: { label: 'Thunderstorm & hail', labelRo: 'Furtună cu grindină', category: 'thunderstorm' },
  99: { label: 'Severe thunderstorm', labelRo: 'Furtună severă', category: 'thunderstorm' },
};

export function getWeatherInfo(code: number, lang: 'en' | 'ro' = 'en'): WeatherCodeInfo {
  const entry = WMO_TABLE[code];
  if (entry) {
    return {
      code,
      label: lang === 'ro' ? entry.labelRo : entry.label,
      category: entry.category,
    };
  }
  if (code >= 50 && code < 60) {
    return { code, label: lang === 'ro' ? 'Burniță' : 'Drizzle', category: 'drizzle' };
  }
  if (code >= 60 && code < 70) {
    return { code, label: lang === 'ro' ? 'Ploaie' : 'Rain', category: 'rain' };
  }
  if (code >= 70 && code < 80) {
    return { code, label: lang === 'ro' ? 'Ninsoare' : 'Snow', category: 'snow' };
  }
  if (code >= 80 && code < 85) {
    return { code, label: lang === 'ro' ? 'Averse' : 'Showers', category: 'rain' };
  }
  if (code >= 85 && code < 90) {
    return { code, label: lang === 'ro' ? 'Averse de ninsoare' : 'Snow showers', category: 'snow' };
  }
  if (code >= 95) {
    return { code, label: lang === 'ro' ? 'Furtună' : 'Thunderstorm', category: 'thunderstorm' };
  }
  return { code, label: lang === 'ro' ? 'Noros' : 'Cloudy', category: 'cloudy' };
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
