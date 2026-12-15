import type { AggregatedForecast, AirQualityData, LocationItem, UserSettings } from '../../types/weather';
import { convertTemp, formatShortDay } from '../../utils/format';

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
  const dayCount = metric === 'aqi' ? 5 : 10;
  const baseDays = series[0]?.forecast.daily.slice(0, dayCount) ?? [];
  if (baseDays.length === 0) return null;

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
  const pad = Math.max(2, (maxVal - minVal) * 0.12);
  const yMin = metric === 'temp' ? minVal - pad : 0;
  const yMax = maxVal + pad;
  const ySpan = Math.max(1, yMax - yMin);

  const W = 640;
  const H = 210;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xFor = (i: number) =>
    padL + (baseDays.length <= 1 ? 0 : (i / (baseDays.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  return (
    <div className="card-ink p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-semibold">
          {metric === 'temp' && `Daily High / Low (${settings.tempUnit === 'F' ? '°F' : '°C'})`}
          {metric === 'rain' && 'Precipitation Volume (mm/day)'}
          {metric === 'wind' && `Max Wind (${settings.windUnit === 'mph' ? 'mph' : 'km/h'})`}
          {metric === 'uv' && 'Peak UV Index'}
          {metric === 'aqi' && `Daily Avg ${settings.aqiScale === 'eu' ? 'EU AQI' : 'US AQI'} (5-day AQ horizon)`}
        </span>
        <div className="flex flex-wrap gap-3">
          {series.map((s) => (
            <span key={s.location.id} className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <span
                className="h-2.5 w-2.5 rounded-full border border-[var(--border-ink)]"
                style={{ backgroundColor: s.color }}
              />
              {s.location.name}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible">
        {[0, 0.5, 1].map((frac) => {
          const val = yMin + frac * ySpan;
          const y = yFor(val);
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid-line)" strokeWidth="1.5" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-secondary)">
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        {baseDays.map((d, i) => (
          <text
            key={d.date}
            x={xFor(i)}
            y={H - 6}
            textAnchor="middle"
            fontSize="10"
            fill="var(--text-secondary)"
          >
            {formatShortDay(d.date, i)}
          </text>
        ))}

        {series.map((s) => {
          const ptsHigh: string[] = [];
          const ptsLow: string[] = [];

          for (let i = 0; i < baseDays.length; i++) {
            const val = getDailyMetricValue(s, i, metric, settings);
            if (val != null) {
              ptsHigh.push(`${xFor(i).toFixed(1)},${yFor(val).toFixed(1)}`);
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
                  strokeWidth="1.75"
                  strokeDasharray="4 4"
                  strokeOpacity="0.65"
                  points={ptsLow.join(' ')}
                />
              )}
              {ptsHigh.length > 1 && (
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={ptsHigh.join(' ')}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
