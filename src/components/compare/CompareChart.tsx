import { useState } from 'react';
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

  const W = 640;
  const H = 225;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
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
  const tooltipW = 190;
  const tooltipX = Math.max(padL + 4, Math.min(W - padR - tooltipW - 4, activeX - tooltipW / 2));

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

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none overflow-visible">
        {[0, 0.5, 1].map((frac) => {
          const val = yMin + frac * ySpan;
          const y = yFor(val);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid-line)" strokeWidth="1.5" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-secondary)">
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
          strokeOpacity="0.35"
          strokeDasharray="3 3"
        />

        {/* Compact 2-line X-axis day labels */}
        {baseDays.map((d, i) => {
          const parts = formatShortDayParts(d.date, i, settings.language);
          const isSelected = i === activeIdx;
          return (
            <g key={d.date}>
              <text
                x={xFor(i)}
                y={H - 18}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isSelected ? '700' : '500'}
                fill={isSelected ? 'var(--text-primary)' : 'var(--text-secondary)'}
              >
                {parts.top}
              </text>
              <text
                x={xFor(i)}
                y={H - 6}
                textAnchor="middle"
                fontSize="9.5"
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
                  strokeWidth="1.6"
                  strokeDasharray="4 4"
                  strokeOpacity="0.6"
                  points={ptsLow.join(' ')}
                />
              )}
              {ptsHigh.length > 1 && (
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.8"
                  strokeDasharray={sIdx === 1 ? '4 2' : undefined}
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
                  r={idx === activeIdx ? 4.8 : 3.2}
                  fill={s.color}
                  stroke="var(--bg-card)"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          );
        })}

        {/* Floating Callout Box for Selected Day */}
        {activeDay && (
          <g transform={`translate(${tooltipX}, ${padT - 6})`}>
            <rect
              x="0"
              y="0"
              width={tooltipW}
              height={18 + series.length * 14}
              rx="8"
              fill="var(--bg-card)"
              stroke="var(--border-ink)"
              strokeWidth="1.3"
            />
            <text x="8" y="13" fontSize="10" fontWeight="700" fill="var(--text-primary)">
              {formatDayLabel(activeDay.date, activeIdx, settings.language)}
            </text>
            {series.map((s, idx) => {
              const v = getDailyMetricValue(s, activeIdx, metric, settings);
              return (
                <text
                  key={s.location.id}
                  x="8"
                  y={26 + idx * 14}
                  fontSize="10"
                  fontWeight="600"
                  fill={s.color}
                >
                  {localizeCityName(s.location.name, settings.language)}:{' '}
                  {v != null ? `${Math.round(v)}${unitSuffix}` : '—'}
                </text>
              );
            })}
          </g>
        )}

        {/* Invisible interactive columns for tap/hover */}
        {baseDays.map((d, i) => {
          const colW = plotW / Math.max(1, baseDays.length - 1);
          return (
            <rect
              key={d.date}
              x={xFor(i) - colW / 2}
              y={padT}
              width={colW}
              height={plotH}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => setSelectedDayIdx(i)}
              onMouseEnter={() => setSelectedDayIdx(i)}
            />
          );
        })}
      </svg>
    </div>
  );
}
