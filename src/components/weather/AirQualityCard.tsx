import { useEffect, useRef, useState } from 'react';
import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';
import { ChevronDown, ChevronUp, Flower2, ShieldAlert, Sparkles } from 'lucide-react';
import { getStrings, type Lang } from '../../i18n/translations';
import type { AirQualityData, PollenType, UserSettings } from '../../types/weather';
import { formatHourLabel } from '../../utils/format';

interface AirQualityCardProps {
  airQuality: AirQualityData | null;
  settings: UserSettings;
}

type PollutantKey = 'ozone' | 'pm25' | 'pm10' | 'no2';

interface SeverityInfo {
  label: string;
  color: string;
  pct: number;
}

function getPollutantSeverity(kind: PollutantKey, val: number | null, lang: Lang): SeverityInfo {
  const str = getStrings(lang);
  if (val == null) return { label: str.aqiUnavailable, color: '#94A3B8', pct: 0 };

  const thresholds: Record<PollutantKey, [number, number, number, number]> = {
    ozone: [50, 100, 130, 240],
    pm25: [10, 20, 25, 50],
    pm10: [20, 40, 50, 100],
    no2: [40, 90, 120, 230],
  };

  const [t1, t2, t3, t4] = thresholds[kind];
  const pct = Math.min(100, Math.max(8, Math.round((val / t4) * 100)));

  if (val < t1) return { label: str.aqiGood, color: '#7DA67B', pct };
  if (val < t2) return { label: str.aqiFair, color: '#58A6C8', pct };
  if (val < t3) return { label: str.aqiModerate, color: '#F2C14E', pct };
  if (val < t4) return { label: str.aqiPoor, color: '#C96A53', pct };
  return { label: str.aqiVeryPoorShort, color: '#DC2626', pct: 100 };
}

function getAqiBadge(val: number | null, scale: 'eu' | 'us', lang: Lang) {
  const str = getStrings(lang);
  if (val == null) {
    return { label: str.aqiUnavailable, cls: 'bg-[var(--bg-inset)] text-[var(--text-secondary)]' };
  }
  if (scale === 'eu') {
    if (val <= 20) return { label: str.aqiGood, cls: 'bg-[var(--accent-sage)] text-white' };
    if (val <= 40) return { label: str.aqiFair, cls: 'bg-[#58A6C8] text-white' };
    if (val <= 60) return { label: str.aqiModerate, cls: 'bg-[var(--accent-warm)] text-[#2B2D31]' };
    return {
      label: val <= 80 ? str.aqiPoor : str.aqiVeryPoorShort,
      cls: 'bg-[var(--accent-brick)] text-white',
    };
  }
  if (val <= 50) return { label: str.aqiGood, cls: 'bg-[var(--accent-sage)] text-white' };
  if (val <= 100) return { label: str.aqiModerate, cls: 'bg-[var(--accent-warm)] text-[#2B2D31]' };
  return { label: str.aqiUnhealthy, cls: 'bg-[var(--accent-brick)] text-white' };
}

export function AirQualityCard({ airQuality, settings }: AirQualityCardProps) {
  const [selectedPollutant, setSelectedPollutant] = useState<PollutantKey>('ozone');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(320);

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 100) setChartWidth(Math.round(el.clientWidth));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!airQuality) return null;

  const str = getStrings(settings.language);
  const { current, hourly } = airQuality;
  const aqiVal = settings.aqiScale === 'eu' ? current.europeanAqi : current.usAqi;
  const badge = getAqiBadge(aqiVal, settings.aqiScale, settings.language);

  const pollenSeverity = (val: number) => {
    if (val < 10) return str.pollenLow;
    if (val < 50) return str.pollenModerate;
    return str.pollenHigh;
  };

  const activePollen = (Object.keys(str.pollenLabels) as PollenType[])
    .map((key) => ({ key, label: str.pollenLabels[key] as string, value: current.pollen[key] }))
    .filter((p): p is { key: PollenType; label: string; value: number } => p.value != null);

  const maxPollen = activePollen.length > 0 ? Math.max(...activePollen.map((p) => p.value)) : 0;
  const hasElevatedPollen = maxPollen >= 10;

  // Slice 24h starting from current hour
  const nowMs = Date.now();
  let startIdx = 0;
  for (let i = 0; i < hourly.length; i++) {
    const ms = Date.parse(hourly[i].time);
    if (Number.isFinite(ms) && ms <= nowMs) startIdx = i;
  }
  const windowHourly = hourly.slice(startIdx, startIdx + 24);
  const seriesPoints = windowHourly
    .map((h) => ({
      time: h.time,
      value:
        selectedPollutant === 'ozone'
          ? h.ozone
          : selectedPollutant === 'pm25'
            ? h.pm25
            : selectedPollutant === 'pm10'
              ? h.pm10
              : h.no2 ?? null,
    }))
    .filter((pt): pt is { time: string; value: number } => pt.value != null);

  const maxVal = seriesPoints.length > 0 ? Math.max(...seriesPoints.map((p) => p.value)) : 1;
  const minVal = seriesPoints.length > 0 ? Math.min(...seriesPoints.map((p) => p.value)) : 0;
  const hasElevatedAq = (aqiVal ?? 0) > 40 || (current.ozone ?? 0) >= 100;

  const [pollenExpanded, setPollenExpanded] = useState(hasElevatedPollen);
  const [trendExpanded, setTrendExpanded] = useState(hasElevatedAq);

  const pollutants: Array<{
    key: PollutantKey;
    title: string;
    shortName: string;
    value: number | null;
    formatted: string;
  }> = [
    {
      key: 'ozone',
      title: str.ozone,
      shortName: 'O₃',
      value: current.ozone,
      formatted: current.ozone != null ? `${Math.round(current.ozone)} µg/m³` : '—',
    },
    {
      key: 'pm25',
      title: 'PM2.5',
      shortName: 'PM2.5',
      value: current.pm25,
      formatted: current.pm25 != null ? `${current.pm25.toFixed(1)} µg/m³` : '—',
    },
    {
      key: 'pm10',
      title: 'PM10',
      shortName: 'PM10',
      value: current.pm10,
      formatted: current.pm10 != null ? `${current.pm10.toFixed(1)} µg/m³` : '—',
    },
    {
      key: 'no2',
      title: 'NO₂',
      shortName: 'NO₂',
      value: current.no2,
      formatted: current.no2 != null ? `${current.no2.toFixed(1)} µg/m³` : '—',
    },
  ];

  const activePollutantMeta = pollutants.find((p) => p.key === selectedPollutant) ?? pollutants[0];
  const activeSev = getPollutantSeverity(selectedPollutant, activePollutantMeta.value, settings.language);

  const handleSelectPollutant = (key: PollutantKey) => {
    setSelectedPollutant(key);
    setHoverIdx(null);
    setTrendExpanded(true);
  };

  // Chart geometry (1 SVG unit = 1 CSS pixel)
  const W = chartWidth;
  const H = 126;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const plotW = Math.max(80, W - padL - padR);
  const plotH = H - padT - padB;
  const yMin = Math.max(0, Math.floor(minVal * 0.85));
  const yMax = Math.max(yMin + 5, Math.ceil(maxVal * 1.15));
  const ySpan = Math.max(1, yMax - yMin);

  const xFor = (i: number) =>
    padL + (seriesPoints.length <= 1 ? 0 : (i / (seriesPoints.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - ((v - yMin) / ySpan) * plotH;

  let peakIdx = 0;
  for (let i = 1; i < seriesPoints.length; i++) {
    if (seriesPoints[i].value > seriesPoints[peakIdx].value) peakIdx = i;
  }
  const activePointIdx = hoverIdx != null && hoverIdx < seriesPoints.length ? hoverIdx : peakIdx;
  const activePoint = seriesPoints[activePointIdx];

  const formatVal = (v: number) =>
    selectedPollutant === 'ozone' ? `${Math.round(v)}` : v.toFixed(1);

  return (
    <section id="air-quality-section" className="card-ink scroll-mt-20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-bold text-[var(--text-primary)]">{str.airQualityTitle}</h2>
        </div>
        <span
          className={`rounded-full border-[1.5px] border-[var(--border-ink)] px-3 py-0.5 text-xs font-bold ${badge.cls}`}
        >
          {settings.aqiScale === 'eu' ? 'EU AQI' : 'US AQI'} {aqiVal ?? '—'} · {badge.label}
        </span>
      </div>

      {/* Interactive 2x2 Pollutant Summary (click any card to view its 24h evolution) */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {pollutants.map((p) => {
          const sev = getPollutantSeverity(p.key, p.value, settings.language);
          const isSelected = selectedPollutant === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => handleSelectPollutant(p.key)}
              aria-pressed={isSelected}
              className={`flex cursor-pointer flex-col justify-between rounded-xl p-3 text-left transition ${
                isSelected
                  ? 'border-2 border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 shadow-[2px_2px_0_var(--shadow-ink)]'
                  : 'border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] hover:bg-[var(--bg-card)]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {p.title}
                </span>
                <span
                  className="inline-flex items-center whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white"
                  style={{ backgroundColor: sev.color }}
                >
                  {sev.label}
                </span>
              </div>

              <p className="mt-1.5 font-mono text-base font-extrabold text-[var(--text-primary)]">
                {p.formatted}
              </p>

              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-ink)]/15">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${sev.pct}%`, backgroundColor: sev.color }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Progressive Disclosure Controls via React Aria */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {activePollen.length > 0 ? (
          <Button
            onPress={() => setPollenExpanded((v) => !v)}
            aria-expanded={pollenExpanded}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <Flower2 className="h-3.5 w-3.5 text-[var(--accent-brick)]" />
            <span>
              {str.allPollen}: {pollenSeverity(maxPollen)} ({Math.round(maxPollen)})
            </span>
            {pollenExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            {str.pollenUnavailable}
          </span>
        )}

        {seriesPoints.length > 2 && (
          <Button
            onPress={() => setTrendExpanded((v) => !v)}
            aria-expanded={trendExpanded}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-1 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-card)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <span>
              {activePollutantMeta.shortName} · 24h ({str.peak} {formatVal(maxVal)})
            </span>
            {trendExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </Button>
        )}
      </div>

      {activePollen.length > 0 && (
        <Disclosure isExpanded={pollenExpanded}>
          <DisclosurePanel>
            <div className="mt-3 flex flex-wrap justify-center gap-2 border-t border-[var(--border-ink)]/15 pt-3">
              {activePollen.map((p) => (
                <div
                  key={p.key}
                  className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3 py-1 text-xs"
                >
                  <span className="font-medium text-[var(--text-primary)]">{p.label}:</span>
                  <span className="font-mono font-bold text-[var(--accent-primary)]">{Math.round(p.value)}</span>
                  <span className="text-[10px] text-[var(--text-secondary)]">({pollenSeverity(p.value)})</span>
                </div>
              ))}
            </div>
          </DisclosurePanel>
        </Disclosure>
      )}

      {/* Readable 24h Evolution Chart for Selected Pollutant */}
      {seriesPoints.length > 2 && (
        <Disclosure isExpanded={trendExpanded}>
          <DisclosurePanel>
            <div className="mt-3 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--text-primary)]">
                  {activePollutantMeta.title} · 24h
                </span>
                {activePoint && (
                  <span className="font-mono text-[11px] font-bold text-[var(--text-primary)]">
                    {formatHourLabel(activePoint.time)} → {formatVal(activePoint.value)} µg/m³
                    {activePointIdx === peakIdx ? ` (${str.peak})` : ''}
                  </span>
                )}
              </div>

              <div ref={chartWrapRef} className="w-full">
                <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block w-full select-none">
                  {[0, 0.5, 1].map((frac) => {
                    const v = yMin + frac * ySpan;
                    const y = yFor(v);
                    return (
                      <g key={frac}>
                        <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--grid-line)" strokeWidth="1.2" />
                        <text x={padL - 5} y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--text-secondary)">
                          {selectedPollutant === 'ozone' ? Math.round(v) : v.toFixed(0)}
                        </text>
                      </g>
                    );
                  })}

                  {/* X-axis timestamps every 6 hours */}
                  {seriesPoints.map((pt, i) => {
                    if (i % 6 !== 0 && i !== seriesPoints.length - 1) return null;
                    return (
                      <text
                        key={pt.time}
                        x={xFor(i)}
                        y={H - 5}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--text-secondary)"
                      >
                        {formatHourLabel(pt.time)}
                      </text>
                    );
                  })}

                  {/* Soft area fill under curve */}
                  <polygon
                    fill={activeSev.color}
                    fillOpacity="0.18"
                    points={[
                      `${xFor(0).toFixed(1)},${(padT + plotH).toFixed(1)}`,
                      ...seriesPoints.map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt.value).toFixed(1)}`),
                      `${xFor(seriesPoints.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`,
                    ].join(' ')}
                  />

                  {/* Trend line */}
                  <polyline
                    fill="none"
                    stroke={activeSev.color}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={seriesPoints
                      .map((pt, i) => `${xFor(i).toFixed(1)},${yFor(pt.value).toFixed(1)}`)
                      .join(' ')}
                  />

                  {/* Highlighted active/peak dot */}
                  {activePoint && (
                    <circle
                      cx={xFor(activePointIdx)}
                      cy={yFor(activePoint.value)}
                      r="4.5"
                      fill={activeSev.color}
                      stroke="var(--bg-card)"
                      strokeWidth="1.8"
                    />
                  )}

                  {/* Interactive hit columns */}
                  {seriesPoints.map((pt, i) => {
                    const colW = plotW / Math.max(1, seriesPoints.length - 1);
                    return (
                      <rect
                        key={pt.time}
                        x={xFor(i) - colW / 2}
                        y={padT}
                        width={colW}
                        height={plotH + padB}
                        fill="transparent"
                        className="cursor-pointer"
                        onClick={() => setHoverIdx(i)}
                        onMouseEnter={() => setHoverIdx(i)}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>
          </DisclosurePanel>
        </Disclosure>
      )}
    </section>
  );
}
