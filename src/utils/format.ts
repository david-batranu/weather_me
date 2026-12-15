import type { Lang } from '../i18n/translations';
import type { UserSettings } from '../types/weather';

export function convertTemp(tempC: number, unit: UserSettings['tempUnit']): number {
  return unit === 'F' ? (tempC * 9) / 5 + 32 : tempC;
}

export function formatTemp(tempC: number, unit: UserSettings['tempUnit']): string {
  return `${Math.round(convertTemp(tempC, unit))}°`;
}

export function formatWind(kmh: number, unit: UserSettings['windUnit']): string {
  const val = unit === 'mph' ? kmh * 0.621371 : kmh;
  return `${Math.round(val)} ${unit === 'mph' ? 'mph' : 'km/h'}`;
}

export function formatHourLabel(isoTime: string): string {
  const match = isoTime.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : isoTime.slice(11, 16);
}

export function formatDayLabel(isoDate: string, idx: number, lang: Lang = 'en'): string {
  if (idx === 0) return lang === 'ro' ? 'Astăzi' : 'Today';
  const d = new Date(`${isoDate}T12:00:00`);
  return d.toLocaleDateString(lang === 'ro' ? 'ro-RO' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDayParts(
  isoDate: string,
  idx: number,
  lang: Lang = 'en',
): { top: string; bottom: string } {
  const d = new Date(`${isoDate}T12:00:00`);
  const locale = lang === 'ro' ? 'ro-RO' : 'en-US';
  if (idx === 0) {
    return {
      top: lang === 'ro' ? 'Azi' : 'Today',
      bottom: String(d.getDate()),
    };
  }
  const wd = d.toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
  return {
    top: String(d.getDate()),
    bottom: wd.charAt(0).toUpperCase() + wd.slice(1, 3),
  };
}
