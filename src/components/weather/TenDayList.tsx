import { useMemo, useState } from 'react';
import { CloudRain, Droplets, Leaf, Sun, Thermometer, Wind } from 'lucide-react';
import { getStrings } from '../../i18n/translations';
import type {
  AggregatedDailyPoint,
  AirQualityData,
  ForecastIndex,
  UserSettings,
} from '../../types/weather';
import { formatDayLabel, formatShortDayParts, formatTemp, formatWind } from '../../utils/format';
import {
  getAqiSeverity,
  getHumiditySeverity,
  getUvSeverity,
  getWindSeverity,
} from '../../utils/indices';
import { WeatherIcon } from './WeatherIcon';

interface TenDayListProps {
  daily: AggregatedDailyPoint[];
  settings: UserSettings;
  airQuality?: AirQualityData | null;
}

export function TenDayList({ daily, settings, airQuality }: TenDayListProps) {
  const [activeIndex, setActiveIndex] = useState<ForecastIndex>('temp');
  const str = getStrings(settings.language);

  const indexTabs: Array<{ id: ForecastIndex; label: string; icon: typeof Thermometer }> = [
    { id: 'temp', label: str.metricTemp, icon: Thermometer },
    { id: 'rain', label: str.metricRain, icon: CloudRain },
    { id: 'wind', label: str.metricWind, icon: Wind },
    { id: 'uv', label: str.metricUv, icon: Sun },
    { id: 'humidity', label: str.metricHumidity, icon: Droplets },
    { id: 'aqi', label: str.metricAqi, icon: Leaf },
  ];

  // Aggregate hourly Air Quality by date (5-day horizon)
  const aqByDate = useMemo(() => {
    const map = new Map<string, { peakAqi: number | null; peakO3: number | null }>();
    if (!airQuality) return map;
    const grouped = new Map<string, { aqis: number[]; o3s: number[] }>();
    for (const h of airQuality.hourly) {
      const date = h.time.slice(0, 10);
      const bucket = grouped.get(date) ?? { aqis: [], o3s: [] };
      const aqi = settings.aqiScale === 'eu' ? h.europeanAqi : h.usAqi;
      if (aqi != null) bucket.aqis.push(aqi);
      if (h.ozone != null) bucket.o3s.push(h.ozone);
      grouped.set(date, bucket);
    }
    for (const [date, b] of grouped.entries()) {
      map.set(date, {
        peakAqi: b.aqis.length > 0 ? Math.max(...b.aqis) : null,
        peakO3: b.o3s.length > 0 ? Math.max(...b.o3s) : null,
      });
    }
    return map;
  }, [airQuality, settings.aqiScale]);

  if (daily.length === 0) return null;

  const globalMin = Math.min(...daily.map((d) => d.tempMin));
  const globalMax = Math.max(...daily.map((d) => d.tempMax));
  const span = Math.max(1, globalMax - globalMin);

  return (
    <section className="card-ink p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {str.tenDayForecast}
        </h2>
        {activeIndex === 'aqi' && (
          <span className="rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
            {str.fiveDayHorizon}
          </span>
        )}
      </div>

      {/* Index Selector Pills */}
      <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {indexTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeIndex === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveIndex(tab.id)}
              className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] px-3 py-1 text-xs font-bold transition ${
                isActive
                  ? 'bg-[var(--border-ink)] text-white'
                  : 'bg-[var(--bg-inset)] text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="max-w-2xl divide-y divide-[var(--border-ink)]/15">
        {daily.map((d, idx) => {
          const leftPct = ((d.tempMin - globalMin) / span) * 100;
          const widthPct = Math.max(8, ((d.tempMax - d.tempMin) / span) * 100);
          const shortParts = formatShortDayParts(d.date, idx, settings.language);

          const renderRowRight = () => {
            switch (activeIndex) {
              case 'temp':
                return (
                  <>
                    <div className="flex flex-col items-center justify-center">
                      <WeatherIcon
                        code={d.weatherCode}
                        isDay={settings.theme === 'light'}
                        className="h-7 w-7"
                      />
                      {d.precipitationProbabilityMax > 10 && (
                        <span className="font-mono text-[10px] font-extrabold leading-none text-[var(--accent-primary)]">
                          {d.precipitationProbabilityMax}%
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-7 shrink-0 text-right font-mono text-xs font-semibold text-[var(--text-secondary)]">
                        {formatTemp(d.tempMin, settings.tempUnit)}
                      </span>
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-brick)]"
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="w-7 shrink-0 font-mono text-sm font-extrabold text-[var(--text-primary)]">
                        {formatTemp(d.tempMax, settings.tempUnit)}
                      </span>
                    </div>
                  </>
                );

              case 'rain': {
                const pct = Math.min(100, Math.max(4, d.precipitationProbabilityMax));
                return (
                  <>
                    <div className="flex items-center justify-center">
                      <CloudRain className="h-5 w-5 text-[var(--accent-primary)]" />
                    </div>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-24 shrink-0 text-right font-mono text-xs font-extrabold text-[var(--text-primary)]">
                        {d.precipitationProbabilityMax}% · {d.precipitationSum.toFixed(1)}mm
                      </span>
                    </div>
                  </>
                );
              }

              case 'wind': {
                const sev = getWindSeverity(d.windSpeedMax, settings.language);
                return (
                  <>
                    <span
                      className="inline-flex justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                        />
                      </div>
                      <span className="w-16 shrink-0 text-right font-mono text-xs font-extrabold text-[var(--text-primary)]">
                        {formatWind(d.windSpeedMax, settings.windUnit)}
                      </span>
                    </div>
                  </>
                );
              }

              case 'uv': {
                const sev = getUvSeverity(d.uvIndexMax, settings.language);
                return (
                  <>
                    <span
                      className="inline-flex justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-sm font-extrabold text-[var(--text-primary)]">
                        {d.uvIndexMax != null ? d.uvIndexMax.toFixed(1) : '—'}
                      </span>
                    </div>
                  </>
                );
              }

              case 'humidity': {
                const sev = getHumiditySeverity(d.humidityMean, settings.language);
                return (
                  <>
                    <span
                      className="inline-flex justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-sm font-extrabold text-[var(--text-primary)]">
                        {d.humidityMean != null ? `${d.humidityMean}%` : '—'}
                      </span>
                    </div>
                  </>
                );
              }

              case 'aqi': {
                const aqDay = aqByDate.get(d.date);
                const sev = getAqiSeverity(aqDay?.peakAqi, settings.aqiScale, settings.language);
                return (
                  <>
                    <span
                      className="inline-flex justify-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative h-2.5 min-w-[72px] flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                        />
                      </div>
                      <span className="w-20 shrink-0 text-right font-mono text-xs font-extrabold text-[var(--text-primary)]">
                        {aqDay?.peakAqi != null ? `${aqDay.peakAqi}` : '—'}
                        {aqDay?.peakO3 != null ? ` · O₃ ${Math.round(aqDay.peakO3)}` : ''}
                      </span>
                    </div>
                  </>
                );
              }
            }
          };

          return (
            <div
              key={d.date}
              className="grid min-h-[54px] grid-cols-[68px_64px_1fr] items-center gap-2 py-2.5 text-sm sm:grid-cols-[130px_76px_1fr] sm:gap-4"
            >
              <span className="truncate font-semibold text-[var(--text-primary)] sm:hidden">
                {idx === 0 ? str.today : `${shortParts.bottom} ${shortParts.top}`}
              </span>
              <span className="hidden truncate font-semibold text-[var(--text-primary)] sm:block">
                {formatDayLabel(d.date, idx, settings.language)}
              </span>

              {renderRowRight()}
            </div>
          );
        })}
      </div>
    </section>
  );
}
