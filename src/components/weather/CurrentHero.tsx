import { useState } from 'react';
import { ChevronDown, ChevronUp, CloudRain, Droplets, Layers, Sun, Wind } from 'lucide-react';
import { getStrings } from '../../i18n/translations';
import type { AggregatedForecast, ForecastIndex, UserSettings } from '../../types/weather';
import { getWeatherInfo } from '../../services/providers/wmo';
import { formatTemp, formatWind } from '../../utils/format';
import { WeatherIcon } from './WeatherIcon';

interface CurrentHeroProps {
  forecast: AggregatedForecast;
  settings: UserSettings;
  uvIndex?: number | null;
  onSelectIndex?: (idx: ForecastIndex) => void;
}

export function CurrentHero({ forecast, settings, uvIndex, onSelectIndex }: CurrentHeroProps) {
  const [showSources, setShowSources] = useState(false);
  const str = getStrings(settings.language);
  const { current, sources, agreement, tempSpread, daily } = forecast;
  const info = getWeatherInfo(current.weatherCode, settings.language);
  const today = daily[0];

  const effectiveUv = uvIndex ?? today?.uvIndexMax ?? null;
  const precipProb = today?.precipitationProbabilityMax ?? 0;

  const uvLabel = (uv: number) => {
    if (uv < 3) return str.uvLow;
    if (uv < 6) return str.uvMod;
    if (uv < 8) return str.uvHigh;
    return str.uvVeryHigh;
  };

  const agreementLabel =
    agreement === 'high'
      ? str.agreementHigh
      : agreement === 'medium'
        ? str.agreementMedium
        : str.agreementLow;

  return (
    <div className="flex flex-col justify-between bg-[var(--bg-inset)] p-5 lg:border-l-[1.5px] lg:border-[var(--border-ink)]">
      <div>
        {/* Big Temperature + Generous Weather Icon */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-5xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-6xl">
              {formatTemp(current.temperature, settings.tempUnit)}
              <span className="text-3xl font-bold sm:text-4xl">{settings.tempUnit}</span>
            </div>
            <p className="mt-1 text-base font-bold text-[var(--text-primary)]">
              {info.label} · {str.feelsLike} {formatTemp(current.apparentTemperature, settings.tempUnit)}
            </p>
            {today && (
              <p className="mt-0.5 font-mono text-xs font-semibold text-[var(--text-secondary)]">
                H: {formatTemp(today.tempMax, settings.tempUnit)} &nbsp; L:{' '}
                {formatTemp(today.tempMin, settings.tempUnit)}
              </p>
            )}
          </div>

          <WeatherIcon
            code={current.weatherCode}
            isDay={settings.theme === 'light' && current.isDay}
            className="h-16 w-16 shrink-0 sm:h-20 sm:w-20"
          />
        </div>

        {/* Icon-Driven 2x2 Metrics Grid (tap any tile to view hourly breakdown) */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectIndex?.('rain')}
            className="flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] p-3 text-left shadow-[2px_2px_0_var(--shadow-ink)] transition hover:bg-[var(--bg-inset)]"
          >
            <CloudRain className="h-6 w-6 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <p className="text-base font-extrabold leading-tight text-[var(--text-primary)]">
                {precipProb}%
              </p>
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{str.precipitation}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectIndex?.('humidity')}
            className="flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] p-3 text-left shadow-[2px_2px_0_var(--shadow-ink)] transition hover:bg-[var(--bg-inset)]"
          >
            <Droplets className="h-6 w-6 shrink-0 text-[var(--accent-primary)]" />
            <div>
              <p className="text-base font-extrabold leading-tight text-[var(--text-primary)]">
                {current.humidity}%
              </p>
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{str.humidity}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectIndex?.('wind')}
            className="flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] p-3 text-left shadow-[2px_2px_0_var(--shadow-ink)] transition hover:bg-[var(--bg-inset)]"
          >
            <Wind className="h-6 w-6 shrink-0 text-[var(--text-secondary)]" />
            <div>
              <p className="text-base font-extrabold leading-tight text-[var(--text-primary)]">
                {formatWind(current.windSpeed, settings.windUnit)}
              </p>
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{str.wind}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectIndex?.('uv')}
            className="flex cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] p-3 text-left shadow-[2px_2px_0_var(--shadow-ink)] transition hover:bg-[var(--bg-inset)]"
          >
            <Sun className="h-6 w-6 shrink-0 text-[var(--accent-warm)]" />
            <div>
              <p className="text-base font-extrabold leading-tight text-[var(--text-primary)]">
                {effectiveUv != null ? `${effectiveUv.toFixed(1)} ${uvLabel(effectiveUv)}` : '—'}
              </p>
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">{str.uvIndex}</p>
            </div>
          </button>
        </div>

        {/* Multi-Source Agreement Pill */}
        <div className="mt-4 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowSources((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-primary)] hover:text-white"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>
              {sources.length} {sources.length === 1 ? str.source : str.sources} ·{' '}
              {formatTemp(tempSpread.min, settings.tempUnit)}–
              {formatTemp(tempSpread.max, settings.tempUnit)}
            </span>
            {showSources ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showSources && (
          <div className="mt-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] p-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {str.sourceBreakdown} ({agreementLabel})
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {sources.map((src) => (
                <div
                  key={src.sourceId}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-ink)]/40 bg-[var(--bg-inset)] px-2.5 py-1.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{src.sourceName}</p>
                    <p className="text-[10px] text-[var(--text-secondary)]">
                      {getWeatherInfo(src.current.weatherCode, settings.language).label} ·{' '}
                      {formatWind(src.current.windSpeed, settings.windUnit)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <WeatherIcon code={src.current.weatherCode} isDay={src.current.isDay} className="h-5 w-5" />
                    <span className="font-bold text-[var(--text-primary)]">
                      {formatTemp(src.current.temperature, settings.tempUnit)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
