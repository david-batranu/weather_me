import { getStrings } from '../../i18n/translations';
import type { AggregatedDailyPoint, UserSettings } from '../../types/weather';
import { formatDayLabel, formatTemp } from '../../utils/format';
import { WeatherIcon } from './WeatherIcon';

interface TenDayListProps {
  daily: AggregatedDailyPoint[];
  settings: UserSettings;
}

export function TenDayList({ daily, settings }: TenDayListProps) {
  if (daily.length === 0) return null;

  const str = getStrings(settings.language);
  const globalMin = Math.min(...daily.map((d) => d.tempMin));
  const globalMax = Math.max(...daily.map((d) => d.tempMax));
  const span = Math.max(1, globalMax - globalMin);

  return (
    <section className="card-ink p-5">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        {str.tenDayForecast}
      </h2>
      <div className="max-w-2xl divide-y divide-[var(--border-ink)]/15">
        {daily.map((d, idx) => {
          const leftPct = ((d.tempMin - globalMin) / span) * 100;
          const widthPct = Math.max(8, ((d.tempMax - d.tempMin) / span) * 100);
          return (
            <div
              key={d.date}
              className="grid min-h-[52px] grid-cols-[minmax(90px,125px)_34px_50px_1fr] items-center gap-2.5 py-2.5 text-sm sm:gap-4"
            >
              <span className="truncate font-semibold text-[var(--text-primary)]">
                {formatDayLabel(d.date, idx, settings.language)}
              </span>

              <WeatherIcon code={d.weatherCode} isDay={settings.theme === 'light'} className="h-7 w-7" />

              <div className="flex justify-center">
                {d.precipitationProbabilityMax > 10 ? (
                  <span className="rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-primary)]">
                    {d.precipitationProbabilityMax}%
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--text-secondary)]">—</span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <span className="w-8 text-right font-mono text-xs font-semibold text-[var(--text-secondary)]">
                  {formatTemp(d.tempMin, settings.tempUnit)}
                </span>
                <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border border-[var(--border-ink)] bg-[var(--bg-inset)]">
                  <div
                    className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-brick)]"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                </div>
                <span className="w-8 font-mono text-sm font-extrabold text-[var(--text-primary)]">
                  {formatTemp(d.tempMax, settings.tempUnit)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
