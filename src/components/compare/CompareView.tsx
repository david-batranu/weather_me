import { useMemo, useState } from 'react';
import { GitCompareArrows, Plus } from 'lucide-react';
import type { AggregatedForecast, AirQualityData, LocationItem, UserSettings } from '../../types/weather';
import { CompareChart, type CompareMetric, type CompareSeriesItem } from './CompareChart';
import { CompareMatrix } from './CompareMatrix';

interface CompareViewProps {
  locations: LocationItem[];
  selectedIds: string[];
  onToggleLocation: (id: string) => void;
  onOpenLocations: () => void;
  forecasts: Record<string, AggregatedForecast>;
  airQualities: Record<string, AirQualityData | null>;
  settings: UserSettings;
  loadingIds: Record<string, boolean>;
}

const SERIES_COLORS = ['#58A6C8', '#C96A53', '#7DA67B', '#F2C14E'];

const METRICS: Array<{ id: CompareMetric; label: string }> = [
  { id: 'temp', label: 'Temp' },
  { id: 'rain', label: 'Rain' },
  { id: 'wind', label: 'Wind' },
  { id: 'uv', label: 'UV' },
  { id: 'aqi', label: 'AQI' },
];

export function CompareView({
  locations,
  selectedIds,
  onToggleLocation,
  onOpenLocations,
  forecasts,
  airQualities,
  settings,
  loadingIds,
}: CompareViewProps) {
  const [metric, setMetric] = useState<CompareMetric>('temp');

  const series: CompareSeriesItem[] = useMemo(() => {
    return selectedIds
      .map((id, idx) => {
        const loc = locations.find((l) => l.id === id);
        const fc = forecasts[id];
        if (!loc || !fc) return null;
        return {
          location: loc,
          color: SERIES_COLORS[idx % SERIES_COLORS.length],
          forecast: fc,
          airQuality: airQualities[id] ?? null,
        };
      })
      .filter((x): x is CompareSeriesItem => x !== null);
  }, [selectedIds, locations, forecasts, airQualities]);

  const summary = useMemo(() => {
    if (series.length < 2) return null;
    const stats = series.map((s) => {
      const days = s.forecast.daily.slice(0, 10);
      const avgHigh = days.reduce((a, d) => a + d.tempMax, 0) / Math.max(1, days.length);
      const rainyDays = days.filter((d) => d.precipitationSum >= 1 || d.precipitationProbabilityMax >= 55).length;
      return { name: s.location.name, avgHigh, rainyDays };
    });
    const warmest = [...stats].sort((a, b) => b.avgHigh - a.avgHigh)[0];
    const coolest = [...stats].sort((a, b) => a.avgHigh - b.avgHigh)[0];
    const driest = [...stats].sort((a, b) => a.rainyDays - b.rainyDays)[0];
    const diffC = Math.round(warmest.avgHigh - coolest.avgHigh);
    return `${warmest.name} averages +${diffC}°C warmer than ${coolest.name} over the next 10 days; ${driest.name} has the fewest rainy days (${driest.rainyDays}).`;
  }, [series]);

  return (
    <div className="space-y-4">
      <div className="card-ink p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <GitCompareArrows className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Compare Cities (10-Day)</span>
          </div>
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">Select 2–4 cities</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {locations.map((loc) => {
            const activeIdx = selectedIds.indexOf(loc.id);
            const active = activeIdx !== -1;
            const isLoading = loadingIds[loc.id];
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onToggleLocation(loc.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-inset)] text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                }`}
              >
                {active && (
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)]"
                    style={{ backgroundColor: SERIES_COLORS[activeIdx % SERIES_COLORS.length] }}
                  />
                )}
                <span>{loc.name}</span>
                {isLoading && <span className="text-[10px]">…</span>}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenLocations}
            className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add City
          </button>
        </div>

        {summary && (
          <p className="mt-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-primary)]">
            {summary}
          </p>
        )}
      </div>

      {series.length >= 2 ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto">
            {METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`rounded-lg border-[1.5px] border-[var(--border-ink)] px-3.5 py-1.5 text-xs font-bold transition ${
                  metric === m.id
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <CompareChart series={series} metric={metric} settings={settings} />
          <CompareMatrix series={series} settings={settings} />
        </>
      ) : (
        <div className="card-ink p-8 text-center text-sm font-medium text-[var(--text-secondary)]">
          Select at least 2 cities above to compare their 10-day weather side by side.
        </div>
      )}
    </div>
  );
}
