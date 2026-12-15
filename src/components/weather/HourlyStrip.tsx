import { getStrings } from '../../i18n/translations';
import type { HourlyPoint, UserSettings } from '../../types/weather';
import { formatHourLabel, formatTemp } from '../../utils/format';
import { WeatherIcon } from './WeatherIcon';

interface HourlyStripProps {
  hourly: HourlyPoint[];
  settings: UserSettings;
}

export function HourlyStrip({ hourly, settings }: HourlyStripProps) {
  const str = getStrings(settings.language);
  const slice = hourly.slice(0, 24);
  if (slice.length === 0) return null;

  return (
    <section className="card-ink p-4">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        {str.hourlyForecast}
      </h2>
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
        {slice.map((h, idx) => (
          <div
            key={h.time}
            className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-2.5 py-3 text-center"
          >
            <span className="font-mono text-xs font-semibold text-[var(--text-secondary)]">
              {idx === 0 ? str.now : formatHourLabel(h.time)}
            </span>
            <WeatherIcon code={h.weatherCode} isDay={h.isDay} className="my-0.5 h-8 w-8" />
            <span className="text-base font-extrabold text-[var(--text-primary)]">
              {formatTemp(h.temperature, settings.tempUnit)}
            </span>
            <span className="text-[11px] font-bold text-[var(--accent-primary)]">
              {h.precipitationProbability > 0 ? `${h.precipitationProbability}%` : '—'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
