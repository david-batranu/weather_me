import { useState } from 'react';
import { ChevronDown, ChevronUp, Flower2, ShieldAlert, Sparkles } from 'lucide-react';
import { getStrings, type Lang } from '../../i18n/translations';
import type { AirQualityData, PollenType, UserSettings } from '../../types/weather';

interface AirQualityCardProps {
  airQuality: AirQualityData | null;
  settings: UserSettings;
}

function getAqiBadge(val: number | null, scale: 'eu' | 'us', lang: Lang) {
  const str = getStrings(lang);
  if (val == null) return { label: str.aqiUnavailable, cls: 'bg-[var(--bg-inset)] text-[var(--text-secondary)]' };
  if (scale === 'eu') {
    if (val <= 20) return { label: str.aqiGood, cls: 'bg-[var(--accent-sage)] text-white' };
    if (val <= 40) return { label: str.aqiFair, cls: 'bg-[#99B7C7] text-[#2B2D31]' };
    if (val <= 60) return { label: str.aqiModerate, cls: 'bg-[var(--accent-warm)] text-[#2B2D31]' };
    return { label: val <= 80 ? str.aqiPoor : str.aqiVeryPoor, cls: 'bg-[var(--accent-brick)] text-white' };
  }
  if (val <= 50) return { label: str.aqiGood, cls: 'bg-[var(--accent-sage)] text-white' };
  if (val <= 100) return { label: str.aqiModerate, cls: 'bg-[var(--accent-warm)] text-[#2B2D31]' };
  return { label: str.aqiUnhealthy, cls: 'bg-[var(--accent-brick)] text-white' };
}

export function AirQualityCard({ airQuality, settings }: AirQualityCardProps) {
  if (!airQuality) return null;

  const str = getStrings(settings.language);
  const { current, hourly } = airQuality;
  const aqiVal = settings.aqiScale === 'eu' ? current.europeanAqi : current.usAqi;
  const badge = getAqiBadge(aqiVal, settings.aqiScale, settings.language);

  const pollenSeverity = (val: number) => {
    if (val < 10) return str.pollenLow;
    if (val < 50) return str.pollenModerate;
    return str.pollenHigh;
  };

  const activePollen = (Object.keys(str.pollenLabels) as PollenType[])
    .map((key) => ({ key, label: str.pollenLabels[key] as string, value: current.pollen[key] }))
    .filter((p): p is { key: PollenType; label: string; value: number } => p.value != null);

  const maxPollen = activePollen.length > 0 ? Math.max(...activePollen.map((p) => p.value)) : 0;
  const hasElevatedPollen = maxPollen >= 10;

  const o3Series = hourly
    .slice(0, 24)
    .map((h) => h.ozone)
    .filter((v): v is number => v != null);

  const maxO3 = o3Series.length > 0 ? Math.max(...o3Series, 1) : 1;
  const minO3 = o3Series.length > 0 ? Math.min(...o3Series) : 0;
  const hasElevatedO3 = maxO3 >= 100 || (aqiVal ?? 0) > 40;

  const [pollenExpanded, setPollenExpanded] = useState(hasElevatedPollen);
  const [trendExpanded, setTrendExpanded] = useState(hasElevatedO3);

  return (
    <section id="air-quality-section" className="card-ink scroll-mt-20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-bold text-[var(--text-primary)]">{str.airQualityTitle}</h2>
        </div>
        <span
          className={`rounded-full border-[1.5px] border-[var(--border-ink)] px-3 py-0.5 text-xs font-bold ${badge.cls}`}
        >
          {settings.aqiScale === 'eu' ? 'EU AQI' : 'US AQI'} {aqiVal ?? '—'} · {badge.label}
        </span>
      </div>

      {/* Compact 2x2 Pollutant Summary */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">{str.ozone}</span>
          <p className="mt-0.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
            {current.ozone != null ? `${Math.round(current.ozone)} µg/m³` : '—'}
          </p>
        </div>
        <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">PM2.5</span>
          <p className="mt-0.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
            {current.pm25 != null ? `${current.pm25.toFixed(1)} µg/m³` : '—'}
          </p>
        </div>
        <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">PM10</span>
          <p className="mt-0.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
            {current.pm10 != null ? `${current.pm10.toFixed(1)} µg/m³` : '—'}
          </p>
        </div>
        <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">NO₂</span>
          <p className="mt-0.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
            {current.no2 != null ? `${current.no2.toFixed(1)} µg/m³` : '—'}
          </p>
        </div>
      </div>

      {/* Progressive Disclosure Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {activePollen.length > 0 ? (
          <button
            type="button"
            onClick={() => setPollenExpanded((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
          >
            <Flower2 className="h-3.5 w-3.5 text-[var(--accent-brick)]" />
            <span>
              {str.allPollen}: {pollenSeverity(maxPollen)} ({Math.round(maxPollen)})
            </span>
            {pollenExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            {str.pollenUnavailable}
          </span>
        )}

        {o3Series.length > 2 && (
          <button
            type="button"
            onClick={() => setTrendExpanded((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
          >
            <span>
              {str.trend24hO3} ({str.peak} {Math.round(maxO3)})
            </span>
            {trendExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {pollenExpanded && activePollen.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2 border-t border-[var(--border-ink)]/15 pt-3">
          {activePollen.map((p) => (
            <div
              key={p.key}
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3 py-1 text-xs"
            >
              <span className="font-medium text-[var(--text-primary)]">{p.label}:</span>
              <span className="font-mono font-bold text-[var(--accent-primary)]">{Math.round(p.value)}</span>
              <span className="text-[10px] text-[var(--text-secondary)]">({pollenSeverity(p.value)})</span>
            </div>
          ))}
        </div>
      )}

      {trendExpanded && o3Series.length > 2 && (
        <div className="mt-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
            <span>{str.trend24hTitle}</span>
            <span className="font-mono text-[var(--text-primary)]">
              {str.peak} {Math.round(maxO3)} µg/m³
            </span>
          </div>
          <svg viewBox="0 0 240 36" className="h-9 w-full overflow-visible">
            <polyline
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={o3Series
                .map((v, i) => {
                  const x = (i / (o3Series.length - 1)) * 240;
                  const y = 32 - ((v - minO3) / Math.max(1, maxO3 - minO3)) * 26;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}
    </section>
  );
}
