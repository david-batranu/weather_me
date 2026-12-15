import { useEffect, useRef } from 'react';
import { getStrings } from '../../i18n/translations';
import type { HourlyPoint, UserSettings } from '../../types/weather';
import { formatHourLabel, formatTemp } from '../../utils/format';
import { WeatherIcon } from './WeatherIcon';

interface HourlyStripProps {
  hourly: HourlyPoint[];
  currentTime: string;
  settings: UserSettings;
}

export function HourlyStrip({ hourly, currentTime, settings }: HourlyStripProps) {
  const str = getStrings(settings.language);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nowCardRef = useRef<HTMLDivElement | null>(null);

  // Match current hour prefix (YYYY-MM-DDTHH) or fall back to closest timestamp <= now
  const targetPrefix = currentTime.slice(0, 13);
  let nowIdx = hourly.findIndex((h) => h.time.slice(0, 13) === targetPrefix);
  if (nowIdx === -1 && hourly.length > 0) {
    const nowMs = Date.now();
    let bestIdx = 0;
    for (let i = 0; i < hourly.length; i++) {
      const ms = Date.parse(hourly[i].time);
      if (Number.isFinite(ms) && ms <= nowMs) bestIdx = i;
    }
    nowIdx = bestIdx;
  }

  const start = Math.max(0, nowIdx - 3);
  const end = Math.min(hourly.length, nowIdx + 24);
  const slice = hourly.slice(start, end);
  const localNowIdx = nowIdx - start;

  useEffect(() => {
    const container = scrollRef.current;
    const nowEl = nowCardRef.current;
    if (!container || !nowEl) return;
    const targetLeft = Math.max(0, nowEl.offsetLeft - container.offsetLeft - 16);
    container.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, [currentTime, hourly.length]);

  if (slice.length === 0) return null;

  return (
    <section className="card-ink p-4">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        {str.hourlyForecast}
      </h2>
      <div ref={scrollRef} className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
        {slice.map((h, idx) => {
          const isPast = idx < localNowIdx;
          const isNow = idx === localNowIdx;
          return (
            <div
              key={h.time}
              ref={isNow ? nowCardRef : undefined}
              className={`flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-xl px-2.5 py-3 text-center transition ${
                isNow
                  ? 'border-2 border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 shadow-[2px_2px_0_var(--shadow-ink)]'
                  : isPast
                    ? 'border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] opacity-50'
                    : 'border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)]'
              }`}
            >
              <span
                className={`font-mono text-xs font-bold ${
                  isNow ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {isNow ? str.now : formatHourLabel(h.time)}
              </span>
              <WeatherIcon code={h.weatherCode} isDay={h.isDay} className="my-0.5 h-8 w-8" />
              <span className="text-base font-extrabold text-[var(--text-primary)]">
                {formatTemp(h.temperature, settings.tempUnit)}
              </span>
              <span className="text-[11px] font-bold text-[var(--accent-primary)]">
                {h.precipitationProbability > 0 ? `${h.precipitationProbability}%` : '—'}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
