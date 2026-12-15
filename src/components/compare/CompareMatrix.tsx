import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { getStrings, localizeCityName } from '../../i18n/translations';
import { getWeatherInfo } from '../../services/providers/wmo';
import type { UserSettings } from '../../types/weather';
import { formatDayLabel, formatTemp, formatWind } from '../../utils/format';
import { WeatherIcon } from '../weather/WeatherIcon';
import type { CompareSeriesItem } from './CompareChart';

interface CompareMatrixProps {
  series: CompareSeriesItem[];
  settings: UserSettings;
}

export function CompareMatrix({ series, settings }: CompareMatrixProps) {
  const [showAll, setShowAll] = useState(false);
  const str = getStrings(settings.language);
  const allDays = series[0]?.forecast.daily.slice(0, 10) ?? [];
  if (allDays.length === 0) return null;

  const visibleDays = showAll ? allDays : allDays.slice(0, 6);
  const remaining = Math.max(0, allDays.length - 6);

  return (
    <div className="space-y-3">
      {visibleDays.map((day, idx) => (
        <div key={day.date} className="card-ink overflow-hidden">
          <div className="border-b-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide text-[var(--text-primary)]">
            {formatDayLabel(day.date, idx, settings.language)}
          </div>

          <div
            className={`grid divide-y divide-[var(--border-ink)]/15 sm:divide-y-0 sm:divide-x ${
              series.length <= 2 ? 'grid-cols-2 divide-x divide-y-0' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {series.map((s) => {
              const d = s.forecast.daily[idx];
              if (!d) {
                return (
                  <div key={s.location.id} className="p-3 text-xs text-[var(--text-secondary)]">
                    —
                  </div>
                );
              }
              const info = getWeatherInfo(d.weatherCode, settings.language);
              return (
                <div key={s.location.id} className="p-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--border-ink)]"
                      style={{ backgroundColor: s.color }}
                    />
                    <span className="truncate">
                      {localizeCityName(s.location.name, settings.language)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-base font-extrabold text-[var(--text-primary)]">
                        {formatTemp(d.tempMax, settings.tempUnit)}{' '}
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          / {formatTemp(d.tempMin, settings.tempUnit)}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[var(--text-secondary)]">{info.label}</p>
                    </div>
                    <WeatherIcon
                      code={d.weatherCode}
                      isDay={settings.theme === 'light'}
                      className="h-7 w-7 shrink-0"
                    />
                  </div>

                  <p className="mt-1 font-mono text-[10.5px] text-[var(--text-secondary)]">
                    {d.precipitationProbabilityMax}% · {d.precipitationSum.toFixed(1)}mm ·{' '}
                    {formatWind(d.windSpeedMax, settings.windUnit)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {remaining > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-[var(--bg-inset)]"
          >
            <span>{showAll ? str.showFewerDays : str.showRemainingDays(remaining)}</span>
            {showAll ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
}
