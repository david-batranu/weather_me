import { useState } from 'react';
import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';
import { ChevronDown, ChevronUp, Flower2, ShieldAlert, Sparkles } from 'lucide-react';
import { getStrings, type Lang } from '../../i18n/translations';
import type { AirQualityData, PollenType, UserSettings } from '../../types/weather';

interface AirQualityCardProps {
  airQuality: AirQualityData | null;
  settings: UserSettings;
}

interface SeverityInfo {
  label: string;
  color: string;
  pct: number;
}

function getPollutantSeverity(
  kind: 'ozone' | 'pm25' | 'pm10' | 'no2',
  val: number | null,
  lang: Lang,
): SeverityInfo {
  const str = getStrings(lang);
  if (val == null) return { label: str.aqiUnavailable, color: '#94A3B8', pct: 0 };

  const thresholds: Record<typeof kind, [number, number, number, number]> = {
    ozone: [50, 100, 130, 240],
    pm25: [10, 20, 25, 50],
    pm10: [20, 40, 50, 100],
    no2: [40, 90, 120, 230],
  };

  const [t1, t2, t3, t4] = thresholds[kind];
  const pct = Math.min(100, Math.max(8, Math.round((val / t4) * 100)));

  if (val < t1) return { label: str.aqiGood, color: '#7DA67B', pct };
  if (val < t2) return { label: str.aqiFair, color: '#58A6C8', pct };
  if (val < t3) return { label: str.aqiModerate, color: '#F2C14E', pct };
  if (val < t4) return { label: str.aqiPoor, color: '#C96A53', pct };
  return { label: str.aqiVeryPoor, color: '#DC2626', pct: 100 };
}

function getAqiBadge(val: number | null, scale: 'eu' | 'us', lang: Lang) {
  const str = getStrings(lang);
  if (val == null) return { label: str.aqiUnavailable, cls: 'bg-[var(--bg-inset)] text-[var(--text-secondary)]' };
  if (scale === 'eu') {
    if (val <= 20) return { label: str.aqiGood, cls: 'bg-[var(--accent-sage)] text-white' };
    if (val <= 40) return { label: str.aqiFair, cls: 'bg-[#58A6C8] text-white' };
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

  const pollutants: Array<{
    key: 'ozone' | 'pm25' | 'pm10' | 'no2';
    title: string;
    value: number | null;
    formatted: string;
  }> = [
    {
      key: 'ozone',
      title: str.ozone,
      value: current.ozone,
      formatted: current.ozone != null ? `${Math.round(current.ozone)} µg/m³` : '—',
    },
    {
      key: 'pm25',
      title: 'PM2.5',
      value: current.pm25,
      formatted: current.pm25 != null ? `${current.pm25.toFixed(1)} µg/m³` : '—',
    },
    {
      key: 'pm10',
      title: 'PM10',
      value: current.pm10,
      formatted: current.pm10 != null ? `${current.pm10.toFixed(1)} µg/m³` : '—',
    },
    {
      key: 'no2',
      title: 'NO₂',
      value: current.no2,
      formatted: current.no2 != null ? `${current.no2.toFixed(1)} µg/m³` : '—',
    },
  ];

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

      {/* 2x2 Pollutant Summary with Colored Severity Indicators */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {pollutants.map((p) => {
          const sev = getPollutantSeverity(p.key, p.value, settings.language);
          return (
            <div
              key={p.key}
              className="flex flex-col justify-between rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {p.title}
                </span>
                <span
                  className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: sev.color }}
                >
                  {sev.label}
                </span>
              </div>

              <p className="mt-1.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
                {p.formatted}
              </p>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-ink)]/15">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Progressive Disclosure Controls via React Aria */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {activePollen.length > 0 ? (
          <Button
            onPress={() => setPollenExpanded((v) => !v)}
            aria-expanded={pollenExpanded}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <Flower2 className="h-3.5 w-3.5 text-[var(--accent-brick)]" />
            <span>
              {str.allPollen}: {pollenSeverity(maxPollen)} ({Math.round(maxPollen)})
            </span>
            {pollenExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            {str.pollenUnavailable}
          </span>
        )}

        {o3Series.length > 2 && (
          <Button
            onPress={() => setTrendExpanded((v) => !v)}
            aria-expanded={trendExpanded}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <span>
              {str.trend24hO3} ({str.peak} {Math.round(maxO3)})
            </span>
            {trendExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>

      {activePollen.length > 0 && (
        <Disclosure isExpanded={pollenExpanded}>
          <DisclosurePanel>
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
          </DisclosurePanel>
        </Disclosure>
      )}

      {o3Series.length > 2 && (
        <Disclosure isExpanded={trendExpanded}>
          <DisclosurePanel>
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
          </DisclosurePanel>
        </Disclosure>
      )}
    </section>
  );
}
