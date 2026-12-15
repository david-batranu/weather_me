import { useMemo, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import {
  CloudRain,
  GitCompareArrows,
  Leaf,
  Lightbulb,
  Navigation,
  Plus,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { getStrings, localizeCityName } from '../../i18n/translations';
import type { AggregatedForecast, AirQualityData, LocationItem, UserSettings } from '../../types/weather';
import { convertTemp } from '../../utils/format';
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

const SERIES_COLORS = ['#4D8296', '#C96A53', '#7DA67B', '#F2C14E'];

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
  const str = getStrings(settings.language);

  const metrics: Array<{ id: CompareMetric; label: string; icon: typeof Thermometer }> = [
    { id: 'temp', label: str.metricTemp, icon: Thermometer },
    { id: 'rain', label: str.metricRain, icon: CloudRain },
    { id: 'wind', label: str.metricWind, icon: Wind },
    { id: 'uv', label: str.metricUv, icon: Sun },
    { id: 'aqi', label: str.metricAqi, icon: Leaf },
  ];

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

  const stats = useMemo(() => {
    return series.map((s) => {
      const days = s.forecast.daily.slice(0, 10);
      const avgHighC = days.reduce((a, d) => a + d.tempMax, 0) / Math.max(1, days.length);
      const avgHighDisplay = convertTemp(avgHighC, settings.tempUnit);
      const rainyDays = days.filter(
        (d) => d.precipitationSum >= 1 || d.precipitationProbabilityMax >= 55,
      ).length;
      return {
        id: s.location.id,
        name: localizeCityName(s.location.name, settings.language),
        color: s.color,
        avgHighC,
        avgHighDisplay,
        rainyDays,
        totalDays: days.length,
      };
    });
  }, [series, settings.tempUnit, settings.language]);

  const summary = useMemo(() => {
    if (stats.length < 2) return null;
    const warmest = [...stats].sort((a, b) => b.avgHighDisplay - a.avgHighDisplay)[0];
    const coolest = [...stats].sort((a, b) => a.avgHighDisplay - b.avgHighDisplay)[0];
    const driest = [...stats].sort((a, b) => a.rainyDays - b.rainyDays)[0];
    const diff = Math.round(warmest.avgHighDisplay - coolest.avgHighDisplay);
    return str.compareSummary(warmest.name, coolest.name, diff, driest.name, driest.rainyDays);
  }, [stats, str]);

  return (
    <div className="space-y-4">
      <div className="card-ink p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--text-primary)]">
            <GitCompareArrows className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>{str.compareCities}</span>
          </div>
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            {str.selectCitiesHint}
          </span>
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
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] px-3 py-1 text-xs font-bold transition ${
                  active
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[2px_2px_0_var(--shadow-ink)]'
                    : 'bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)]"
                  style={{
                    backgroundColor: active
                      ? SERIES_COLORS[activeIdx % SERIES_COLORS.length]
                      : 'transparent',
                  }}
                />
                {loc.isCurrentLocation && <Navigation className="h-3 w-3 text-[var(--accent-primary)]" />}
                <span>{localizeCityName(loc.name, settings.language)}</span>
                {isLoading && <span className="text-[10px]">…</span>}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenLocations}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border-[1.5px] border-dashed border-[var(--border-ink)] bg-[var(--bg-card)] px-3 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-inset)]"
          >
            <Plus className="h-3.5 w-3.5" />
            {str.addCity}
          </button>
        </div>

        {summary && (
          <div className="mt-3 flex items-start gap-2.5 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--accent-warm)]/20 px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-brick)]" />
            <span>{summary}</span>
          </div>
        )}
      </div>

      {series.length >= 2 ? (
        <Tabs defaultSelectedKey="overview" className="space-y-4">
          <TabList
            aria-label={str.compareTitleShort}
            className="grid grid-cols-2 overflow-hidden rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-1 text-xs shadow-[2px_2px_0_var(--shadow-ink)]"
          >
            <Tab
              id="overview"
              className={({ isSelected }) =>
                `flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg font-extrabold transition focus:outline-none ${
                  isSelected
                    ? 'border border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {str.overview10Day}
            </Tab>
            <Tab
              id="detail"
              className={({ isSelected }) =>
                `flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg font-extrabold transition focus:outline-none ${
                  isSelected
                    ? 'border border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {str.detailGrid}
            </Tab>
          </TabList>

          <TabPanel id="overview" className="space-y-4 focus:outline-none">
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {metrics.map((m) => {
                const Icon = m.icon;
                const isActive = metric === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetric(m.id)}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] px-3.5 py-1 text-xs font-bold transition ${
                      isActive
                        ? 'bg-[var(--border-ink)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <CompareChart series={series} metric={metric} settings={settings} />

            <div className="grid grid-cols-2 gap-3">
              <div className="card-ink p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {str.avgHigh}
                </p>
                <div className="mt-2 space-y-1">
                  {stats.map((st) => (
                    <div key={st.id} className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-[var(--text-primary)]">{st.name}</span>
                      <span className="font-mono font-extrabold text-[var(--text-primary)]">
                        {st.avgHighDisplay.toFixed(1)}°{settings.tempUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-ink p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  {str.rainDays}
                </p>
                <div className="mt-2 space-y-1">
                  {stats.map((st) => (
                    <div key={st.id} className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold text-[var(--text-primary)]">{st.name}</span>
                      <span className="font-mono font-extrabold text-[var(--accent-primary)]">
                        {st.rainyDays}/{st.totalDays}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabPanel>

          <TabPanel id="detail" className="focus:outline-none">
            <CompareMatrix series={series} settings={settings} />
          </TabPanel>
        </Tabs>
      ) : (
        <div className="card-ink p-8 text-center text-sm font-medium text-[var(--text-secondary)]">
          {str.selectAtLeast2}
        </div>
      )}
    </div>
  );
}
