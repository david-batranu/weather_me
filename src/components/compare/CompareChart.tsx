import { useEffect, useRef, useState } from 'react';
import { getStrings, localizeCityName } from '../../i18n/translations';
import type { AggregatedForecast, AirQualityData, LocationItem, UserSettings } from '../../types/weather';
import { convertTemp, formatDayLabel, formatShortDayParts } from '../../utils/format';

export type CompareMetric = 'temp' | 'rain' | 'wind' | 'uv' | 'aqi';

export interface CompareSeriesItem {
  location: LocationItem;
  color: string;
  forecast: AggregatedForecast;
  airQuality: AirQualityData | null;
}

interface CompareChartProps {
  series: CompareSeriesItem[];
  metric: CompareMetric;
  settings: UserSettings;
}

function getDailyMetricValue(
  item: CompareSeriesItem,
  dayIdx: number,
  metric: CompareMetric,
  settings: UserSettings,
): number | null {
  const d = item.forecast.daily[dayIdx];
  if (!d) return null;

  switch (metric) {
    case 'temp':
      return convertTemp(d.tempMax, settings.tempUnit);
    case 'rain':
      return d.precipitationSum;
    case 'wind':
      return settings.windUnit === 'mph' ? d.windSpeedMax * 0.621371 : d.windSpeedMax;
    case 'uv':
      return d.uvIndexMax ?? null;
    case 'aqi': {
      if (!item.airQuality) return null;
      const datePrefix = d.date;
      const matching = item.airQuality.hourly.filter((h) => h.time.startsWith(datePrefix));
      const vals = matching
        .map((h) => (settings.aqiScale === 'eu' ? h.europeanAqi : h.usAqi))
        .filter((v): v is number => v != null);
      if (vals.length === 0) return null;
      return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
  }
}

export function CompareChart({ series, metric, settings }: CompareChartProps) {
  const str = getStrings(settings.language);
  const dayCount = metric === 'aqi' ? 5 : 10;
  const baseDays = series[0]?.forecast.daily.slice(0, dayCount) ?? [];
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(Math.min(4, Math.max(0, baseDays.length - 1)));
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(360);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 120) {
        setChartWidth(Math.round(el.clientWidth));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (baseDays.length === 0) return null;
  const activeIdx = Math.min(selectedDayIdx, baseDays.length - 1);

  const allValues: number[] = [];
  for (const s of series) {
    for (let i = 0; i < baseDays.length; i++) {
      const val = getDailyMetricValue(s, i, metric, settings);
      if (val != null) allValues.push(val);
      if (metric === 'temp' && s.forecast.daily[i]) {
        allValues.push(convertTemp(s.forecast.daily[i].tempMin, settings.tempUnit));
      }
    }
  }

  const minVal = allValues.length > 0 ? Math.min(...allValues) : 0;
  const maxVal = allValues.length > 0 ? Math.max(...allValues) : 10;
  const pad = Math.max(2, (maxVal - minVal) * 0.14);
  const yMin = metric === 'temp' ? minVal - pad : 0;
  const yMax = maxVal + pad;
  const ySpan = Math.max(1, yMax - yMin);

  // 1 SVG unit = 1 CSS pixel so text & strokes are crisp and readable on mobile!
  const W = chartWidth;
  const H = 220;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 38;
  const plotW = Math.max(100, W - padL - padR);
  const plotH = H - padT - padB;

  const xFor = (i: number) =>
    padL + (baseDays.length <= 1 ? 0 : (i / (baseDays.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  const unitSuffix =
    metric === 'temp'
      ? `°${settings.tempUnit}`
      : metric === 'rain'
        ? 'mm'
        : metric === 'wind'
          ? settings.windUnit === 'mph'
            ? ' mph'
            : ' km/h'
          : '';

  const activeDay = baseDays[activeIdx];
  const activeX = xFor(activeIdx);

  return (
    <div className="card-ink p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-bold text-[var(--text-primary)]">
          {metric === 'temp' && `${str.dailyHighLow} (°${settings.tempUnit})`}
          {metric === 'rain' && str.precipVolume}
          {metric === 'wind' && `${str.maxWind} (${settings.windUnit === 'mph' ? 'mph' : 'km/h'})`}
          {metric === 'uv' && str.peakUv}
          {metric === 'aqi' &&
            `${str.dailyAvgAqi} ${settings.aqiScale === 'eu' ? 'EU AQI' : 'US AQI'} (${str.aqiHorizon})`}
        </span>
        <div className="flex flex-wrap gap-3">
          {series.map((s) => (
            <span
              key={s.location.id}
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]"
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)]"
                style={{ backgroundColor: s.color }}
              />
              {localizeCityName(s.location.name, settings.language)}
            </span>
          ))}
        </div>
      </div>

      {/* Crisp HTML Selected-Day Callout Banner (never clips on narrow screens) */}
      {activeDay && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs">
          <span className="font-extrabold text-[var(--text-primary)]">
            {formatDayLabel(activeDay.date, activeIdx, settings.language)}:
          </span>
          {series.map((s) => {
            const v = getDailyMetricValue(s, activeIdx, metric, settings);
            return (
              <span key={s.location.id} className="inline-flex items-center gap-1 font-bold">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-[var(--text-primary)]">
                  {localizeCityName(s.location.name, settings.language)}
                </span>
                <span className="font-mono" style={{ color: s.color }}>
                  {v != null ? `${Math.round(v)}${unitSuffix}` : '—'}
                </span>
              </span>
            );
          })}
        </div>
      )}

      <div ref={wrapperRef} className="w-full">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full select-none">
          {[0, 0.5, 1].map((frac) => {
            const val = yMin + frac * ySpan;
            const y = yFor(val);
            return (
              <g key={frac}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid-line)" strokeWidth="1.5" />
                <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="11" fill="var(--text-secondary)">
                  {Math.round(val)}
                  {metric === 'temp' ? '°' : ''}
                </text>
              </g>
            );
          })}

          {/* Vertical dashed guide line for selected day */}
          <line
            x1={activeX}
            y1={padT}
            x2={activeX}
            y2={H - padB}
            stroke="var(--border-ink)"
            strokeOpacity="0.4"
            strokeDasharray="3 3"
          />

          {/* Compact 2-line X-axis day labels at native 1:1 CSS pixels */}
          {baseDays.map((d, i) => {
            const parts = formatShortDayParts(d.date, i, settings.language);
            const isSelected = i === activeIdx;
            return (
              <g key={d.date}>
                <text
                  x={xFor(i)}
                  y={H - 20}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isSelected ? '800' : '600'}
                  fill={isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                >
                  {parts.top}
                </text>
                <text
                  x={xFor(i)}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={isSelected ? '700' : '500'}
                  fill={isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
                >
                  {parts.bottom}
                </text>
              </g>
            );
          })}

          {/* Curves + Data Points */}
          {series.map((s, sIdx) => {
            const ptsHigh: Array<{ x: number; y: number }> = [];
            const ptsLow: string[] = [];

            for (let i = 0; i < baseDays.length; i++) {
              const val = getDailyMetricValue(s, i, metric, settings);
              if (val != null) {
                ptsHigh.push({ x: xFor(i), y: yFor(val) });
              }
              if (metric === 'temp' && s.forecast.daily[i]) {
                const lowVal = convertTemp(s.forecast.daily[i].tempMin, settings.tempUnit);
                ptsLow.push(`${xFor(i).toFixed(1)},${yFor(lowVal).toFixed(1)}`);
              }
            }

            return (
              <g key={s.location.id}>
                {metric === 'temp' && ptsLow.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="1.8"
                    strokeDasharray="4 4"
                    strokeOpacity="0.55"
                    points={ptsLow.join(' ')}
                  />
                )}
                {ptsHigh.length > 1 && (
                  <polyline
                    fill="none"
                    stroke={s.color}
                    strokeWidth="3"
                    strokeDasharray={sIdx === 1 ? '5 3' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={ptsHigh.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                  />
                )}
                {ptsHigh.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r={idx === activeIdx ? 5.5 : 3.6}
                    fill={s.color}
                    stroke="var(--bg-card)"
                    strokeWidth="1.5"
                  />
                ))}
              </g>
            );
          })}

          {/* Invisible interactive columns for tap/hover */}
          {baseDays.map((d, i) => {
            const colW = plotW / Math.max(1, baseDays.length - 1);
            return (
              <rect
                key={d.date}
                x={xFor(i) - colW / 2}
                y={padT}
                width={colW}
                height={plotH + padB}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => setSelectedDayIdx(i)}
                onMouseEnter={() => setSelectedDayIdx(i)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
