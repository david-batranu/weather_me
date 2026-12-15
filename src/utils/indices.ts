import { getStrings, type Lang } from '../i18n/translations';

export function getWindSeverity(kmh: number, lang: Lang): { label: string; color: string; pct: number } {
  const str = getStrings(lang);
  const pct = Math.min(100, Math.max(8, Math.round((kmh / 60) * 100)));
  if (kmh < 12) return { label: str.windCalm, color: '#7DA67B', pct };
  if (kmh < 28) return { label: str.windBreeze, color: '#58A6C8', pct };
  if (kmh < 45) return { label: str.windWindy, color: '#F2C14E', pct };
  return { label: str.windStrong, color: '#C96A53', pct };
}

export function getUvSeverity(uv: number | null | undefined, lang: Lang): { label: string; color: string; pct: number } {
  const str = getStrings(lang);
  if (uv == null) return { label: '—', color: '#94A3B8', pct: 0 };
  const pct = Math.min(100, Math.max(8, Math.round((uv / 11) * 100)));
  if (uv < 3) return { label: str.uvLow, color: '#7DA67B', pct };
  if (uv < 6) return { label: str.uvMod, color: '#F2C14E', pct };
  if (uv < 8) return { label: str.uvHigh, color: '#C96A53', pct };
  return { label: str.uvVeryHigh, color: '#DC2626', pct };
}

export function getHumiditySeverity(hum: number | null | undefined, lang: Lang): { label: string; color: string; pct: number } {
  const str = getStrings(lang);
  if (hum == null) return { label: '—', color: '#94A3B8', pct: 0 };
  const pct = Math.min(100, Math.max(8, Math.round(hum)));
  if (hum < 35) return { label: str.humDry, color: '#F2C14E', pct };
  if (hum <= 65) return { label: str.humComfy, color: '#7DA67B', pct };
  return { label: str.humHumid, color: '#4D8296', pct };
}

export function getAqiSeverity(
  val: number | null | undefined,
  scale: 'eu' | 'us',
  lang: Lang,
): { label: string; color: string; pct: number } {
  const str = getStrings(lang);
  if (val == null) return { label: '—', color: '#94A3B8', pct: 0 };
  const maxRef = scale === 'eu' ? 100 : 150;
  const pct = Math.min(100, Math.max(8, Math.round((val / maxRef) * 100)));
  if (scale === 'eu') {
    if (val <= 20) return { label: str.aqiGood, color: '#7DA67B', pct };
    if (val <= 40) return { label: str.aqiFair, color: '#58A6C8', pct };
    if (val <= 60) return { label: str.aqiModerate, color: '#F2C14E', pct };
    if (val <= 80) return { label: str.aqiPoor, color: '#C96A53', pct };
    return { label: str.aqiVeryPoorShort, color: '#DC2626', pct };
  }
  if (val <= 50) return { label: str.aqiGood, color: '#7DA67B', pct };
  if (val <= 100) return { label: str.aqiModerate, color: '#F2C14E', pct };
  return { label: str.aqiUnhealthy, color: '#C96A53', pct };
}
