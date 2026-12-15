import { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  Droplets,
  Leaf,
  Navigation,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import { getStrings } from '../../i18n/translations';
import type { AirQualityData, ForecastIndex, HourlyPoint, UserSettings } from '../../types/weather';
import { formatHourLabel, formatTemp, formatWind } from '../../utils/format';
import {
  getAqiSeverity,
  getHumiditySeverity,
  getUvSeverity,
  getWindSeverity,
} from '../../utils/indices';
import { WeatherIcon } from './WeatherIcon';

interface HourlyStripProps {
  hourly: HourlyPoint[];
  currentTime: string;
  settings: UserSettings;
  airQuality?: AirQualityData | null;
  selectedIndex?: ForecastIndex;
  onSelectIndex?: (idx: ForecastIndex) => void;
}

export function HourlyStrip({
  hourly,
  currentTime,
  settings,
  airQuality,
  selectedIndex,
  onSelectIndex,
}: HourlyStripProps) {
  const [localIndex, setLocalIndex] = useState<ForecastIndex>('temp');
  const activeIndex = selectedIndex ?? localIndex;
  const setActiveIndex = onSelectIndex ?? setLocalIndex;

  const str = getStrings(settings.language);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const nowCardRef = useRef<HTMLDivElement | null>(null);

  const indexTabs: Array<{ id: ForecastIndex; label: string; icon: typeof Thermometer }> = [
    { id: 'temp', label: str.metricTemp, icon: Thermometer },
    { id: 'rain', label: str.metricRain, icon: CloudRain },
    { id: 'wind', label: str.metricWind, icon: Wind },
    { id: 'uv', label: str.metricUv, icon: Sun },
    { id: 'humidity', label: str.metricHumidity, icon: Droplets },
    { id: 'aqi', label: str.metricAqi, icon: Leaf },
  ];

  // Build quick lookup by YYYY-MM-DDTHH for airQuality hourly points
  const aqByHour = new Map(
    (airQuality?.hourly ?? []).map((pt) => [pt.time.slice(0, 13), pt] as const),
  );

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
    <section id="hourly-forecast-section" className="card-ink scroll-mt-20 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {str.hourlyForecast}
        </h2>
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

      <div ref={scrollRef} className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
        {slice.map((h, idx) => {
          const isPast = idx < localNowIdx;
          const isNow = idx === localNowIdx;
          const aq = aqByHour.get(h.time.slice(0, 13));

          const renderMetricBody = () => {
            switch (activeIndex) {
              case 'temp':
                return (
                  <>
                    <WeatherIcon code={h.weatherCode} isDay={h.isDay} className="my-0.5 h-8 w-8" />
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      {formatTemp(h.temperature, settings.tempUnit)}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--accent-primary)]">
                      {h.precipitationProbability > 0 ? `${h.precipitationProbability}%` : '—'}
                    </span>
                  </>
                );
              case 'rain':
                return (
                  <>
                    <CloudRain className="my-1 h-7 w-7 text-[var(--accent-primary)]" />
                    <span className="text-base font-extrabold text-[var(--text-primary)]">
                      {h.precipitationProbability}%
                    </span>
                    <span className="font-mono text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      {h.precipitation.toFixed(1)}mm
                    </span>
                  </>
                );
              case 'wind': {
                const sev = getWindSeverity(h.windSpeed, settings.language);
                return (
                  <>
                    <Navigation
                      className="my-1.5 h-6 w-6 text-[var(--text-primary)]"
                      style={{ transform: `rotate(${((h.windDirection ?? 0) + 180) % 360}deg)` }}
                    />
                    <span className="text-xs font-extrabold text-[var(--text-primary)]">
                      {formatWind(h.windSpeed, settings.windUnit)}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                  </>
                );
              }
              case 'uv': {
                const uvVal = h.uvIndex ?? aq?.uvIndex ?? null;
                const sev = getUvSeverity(uvVal, settings.language);
                return (
                  <>
                    <Sun className="my-1 h-7 w-7 text-[var(--accent-warm)]" />
                    <span className="font-mono text-base font-extrabold text-[var(--text-primary)]">
                      {uvVal != null ? uvVal.toFixed(1) : '—'}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                  </>
                );
              }
              case 'humidity': {
                const sev = getHumiditySeverity(h.humidity, settings.language);
                return (
                  <>
                    <Droplets className="my-1 h-7 w-7 text-[var(--accent-primary)]" />
                    <span className="font-mono text-base font-extrabold text-[var(--text-primary)]">
                      {h.humidity != null ? `${h.humidity}%` : '—'}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                  </>
                );
              }
              case 'aqi': {
                const aqiVal =
                  settings.aqiScale === 'eu' ? aq?.europeanAqi ?? null : aq?.usAqi ?? null;
                const sev = getAqiSeverity(aqiVal, settings.aqiScale, settings.language);
                return (
                  <>
                    <span
                      className="my-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: sev.color }}
                    >
                      {sev.label}
                    </span>
                    <span className="font-mono text-base font-extrabold text-[var(--text-primary)]">
                      {aqiVal ?? '—'}
                    </span>
                    <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                      {aq?.ozone != null ? `O₃ ${Math.round(aq.ozone)}` : '—'}
                    </span>
                  </>
                );
              }
            }
          };

          return (
            <div
              key={h.time}
              ref={isNow ? nowCardRef : undefined}
              className={`flex min-w-[78px] shrink-0 flex-col items-center gap-1.5 rounded-xl px-2.5 py-3 text-center transition ${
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
              {renderMetricBody()}
            </div>
          );
        })}
      </div>
    </section>
  );
}
