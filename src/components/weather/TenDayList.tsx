import { getStrings } from '../../i18n/translations';
import type { AggregatedDailyPoint, UserSettings } from '../../types/weather';
import { formatDayLabel, formatShortDayParts, formatTemp } from '../../utils/format';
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
          const shortParts = formatShortDayParts(d.date, idx, settings.language);
          return (
            <div
              key={d.date}
              className="grid min-h-[54px] grid-cols-[72px_42px_1fr] items-center gap-2 py-2.5 text-sm sm:grid-cols-[135px_56px_1fr] sm:gap-4"
            >
              {/* Compact day label on mobile, full date on sm+ */}
              <span className="truncate font-semibold text-[var(--text-primary)] sm:hidden">
                {idx === 0 ? str.today : `${shortParts.bottom} ${shortParts.top}`}
              </span>
              <span className="hidden truncate font-semibold text-[var(--text-primary)] sm:block">
                {formatDayLabel(d.date, idx, settings.language)}
              </span>

              {/* Icon + Rain % stacked neatly so the temp bar gets full width */}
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
