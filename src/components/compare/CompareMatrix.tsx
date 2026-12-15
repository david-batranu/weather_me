import type { UserSettings } from '../../types/weather';
import { formatDayLabel, formatTemp, formatWind } from '../../utils/format';
import { WeatherIcon } from '../weather/WeatherIcon';
import type { CompareSeriesItem } from './CompareChart';

interface CompareMatrixProps {
  series: CompareSeriesItem[];
  settings: UserSettings;
}

export function CompareMatrix({ series, settings }: CompareMatrixProps) {
  const days = series[0]?.forecast.daily.slice(0, 10) ?? [];
  if (days.length === 0) return null;

  return (
    <div className="card-ink overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead className="border-b-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
            <tr>
              <th className="px-4 py-3">Day</th>
              {series.map((s) => (
                <th key={s.location.id} className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)]"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.location.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-ink)]/20">
            {days.map((day, idx) => (
              <tr key={day.date} className="hover:bg-[var(--bg-inset)]/60">
                <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                  {formatDayLabel(day.date, idx)}
                </td>
                {series.map((s) => {
                  const d = s.forecast.daily[idx];
                  if (!d) return <td key={s.location.id} className="px-4 py-3 text-[var(--text-secondary)]">—</td>;
                  return (
                    <td key={s.location.id} className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <WeatherIcon code={d.weatherCode} isDay={settings.theme === 'light'} className="h-5 w-5 shrink-0" />
                        <div>
                          <div className="font-mono font-bold text-[var(--text-primary)]">
                            {formatTemp(d.tempMax, settings.tempUnit)}{' '}
                            <span className="font-normal text-[var(--text-secondary)]">
                              / {formatTemp(d.tempMin, settings.tempUnit)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {d.precipitationProbabilityMax}% · {d.precipitationSum.toFixed(1)}mm ·{' '}
                            {formatWind(d.windSpeedMax, settings.windUnit)}
                          </div>
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
