export interface SolarState {
  sunriseLabel: string;
  sunsetLabel: string;
  sunriseMin: number;
  sunsetMin: number;
  nowMin: number;
  isDaytime: boolean;
  dayProgress: number;
  nightProgress: number;
  isGoldenHour: boolean;
  minutesToNextEvent: number;
  nextEvent: 'sunrise' | 'sunset';
}

export interface SolarArcGeometry {
  cx: number;
  cy: number;
  arcRx: number;
  arcRy: number;
  startA: number;
  endA: number;
}

function parseIsoTimeMinutes(iso?: string): { minutes: number; label: string } | null {
  if (!iso) return null;
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return {
    minutes: h * 60 + m,
    label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
  };
}

function getCurrentMinutesInTimezone(timezone?: string, fallbackTime?: string): number {
  if (timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const hourPart = parts.find((p) => p.type === 'hour')?.value;
      const minPart = parts.find((p) => p.type === 'minute')?.value;
      if (hourPart != null && minPart != null) {
        const h = Number(hourPart) === 24 ? 0 : Number(hourPart);
        const m = Number(minPart);
        if (Number.isFinite(h) && Number.isFinite(m)) {
          return h * 60 + m;
        }
      }
    } catch {
      // Fall back to forecast timestamp if timezone is invalid
    }
  }
  const fallback = parseIsoTimeMinutes(fallbackTime);
  if (fallback) return fallback.minutes;
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function computeSolarState(
  sunrise?: string,
  sunset?: string,
  timezone?: string,
  fallbackTime?: string,
): SolarState | null {
  const sr = parseIsoTimeMinutes(sunrise);
  const ss = parseIsoTimeMinutes(sunset);
  if (!sr || !ss || ss.minutes <= sr.minutes) return null;

  const nowMin = getCurrentMinutesInTimezone(timezone, fallbackTime);
  const isDaytime = nowMin >= sr.minutes && nowMin <= ss.minutes;

  const dayDuration = ss.minutes - sr.minutes;
  const dayProgress = isDaytime
    ? Math.max(0, Math.min(1, (nowMin - sr.minutes) / dayDuration))
    : nowMin < sr.minutes
      ? 0
      : 1;

  const nightDuration = 1440 - dayDuration;
  const minutesSinceSunset =
    nowMin >= ss.minutes ? nowMin - ss.minutes : nowMin + (1440 - ss.minutes);
  const nightProgress = !isDaytime && nightDuration > 0
    ? Math.max(0, Math.min(1, minutesSinceSunset / nightDuration))
    : 0;

  const isGoldenHour =
    isDaytime && (nowMin - sr.minutes <= 45 || ss.minutes - nowMin <= 45);

  const nextEvent: 'sunrise' | 'sunset' = isDaytime ? 'sunset' : 'sunrise';
  const minutesToNextEvent = isDaytime
    ? Math.max(0, ss.minutes - nowMin)
    : nowMin < sr.minutes
      ? sr.minutes - nowMin
      : 1440 - nowMin + sr.minutes;

  return {
    sunriseLabel: sr.label,
    sunsetLabel: ss.label,
    sunriseMin: sr.minutes,
    sunsetMin: ss.minutes,
    nowMin,
    isDaytime,
    dayProgress,
    nightProgress,
    isGoldenHour,
    minutesToNextEvent,
    nextEvent,
  };
}

export function formatDurationShort(minutes: number): string {
  if (minutes <= 0) return '<1m';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function getSolarArcGeometry(
  width: number,
  cfgCenterX: number,
  cfgCenterY: number,
  rx: number,
  ry: number,
): SolarArcGeometry {
  const cx = cfgCenterX;
  const cy = cfgCenterY + 4;
  return {
    cx,
    cy,
    arcRx: Math.min(width * 0.445, rx + 24),
    arcRy: Math.min(cy - 46, Math.max(ry * 1.75, 96)),
    startA: Math.PI * 1.03,
    endA: Math.PI * 1.97,
  };
}

function pointOnArc(geom: SolarArcGeometry, angle: number) {
  return {
    x: geom.cx + Math.cos(angle) * geom.arcRx,
    y: geom.cy + Math.sin(angle) * geom.arcRy,
  };
}

export function drawSolarArcTrack(
  ctx: CanvasRenderingContext2D,
  geom: SolarArcGeometry,
  solar: SolarState,
  isLightMode: boolean,
  inkColor: string,
): void {
  const { cx, cy, arcRx, arcRy, startA, endA } = geom;

  ctx.save();
  // Full dashed sky arc
  ctx.strokeStyle = isLightMode ? 'rgba(71, 85, 105, 0.28)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, arcRx, arcRy, 0, startA, endA);
  ctx.stroke();
  ctx.setLineDash([]);

  // Elapsed progress arc
  const progress = solar.isDaytime ? solar.dayProgress : solar.nightProgress;
  const activeEndA = startA + progress * (endA - startA);
  if (progress > 0.005) {
    ctx.strokeStyle = solar.isDaytime
      ? isLightMode
        ? '#F59E0B'
        : '#F2C14E'
      : 'rgba(88, 166, 200, 0.55)';
    ctx.lineWidth = solar.isDaytime ? 2.6 : 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, arcRx, arcRy, 0, startA, activeEndA);
    ctx.stroke();
  }

  // Left (Sunrise) & Right (Sunset) horizon anchor markers
  const anchors: Array<{ angle: number; fill: string; isNext: boolean }> = [
    { angle: startA, fill: '#F5C242', isNext: solar.nextEvent === 'sunrise' },
    { angle: endA, fill: '#FB923C', isNext: solar.nextEvent === 'sunset' },
  ];

  for (const anchor of anchors) {
    const pt = pointOnArc(geom, anchor.angle);

    if (anchor.isNext) {
      ctx.fillStyle = anchor.fill === '#F5C242' ? 'rgba(245, 194, 66, 0.25)' : 'rgba(251, 146, 60, 0.25)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pt.x - 5, pt.y);
    ctx.lineTo(pt.x + 5, pt.y);
    ctx.stroke();

    ctx.fillStyle = anchor.fill;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSolarOrb(
  ctx: CanvasRenderingContext2D,
  geom: SolarArcGeometry,
  solar: SolarState,
  timeSec: number,
  animate: boolean,
  inkColor: string,
): void {
  const { startA, endA } = geom;
  const progress = solar.isDaytime ? solar.dayProgress : solar.nightProgress;
  const angle = startA + progress * (endA - startA);
  const pt = pointOnArc(geom, angle);

  ctx.save();
  if (solar.isDaytime) {
    const glow = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, 22);
    glow.addColorStop(
      0,
      solar.isGoldenHour ? 'rgba(251, 146, 60, 0.45)' : 'rgba(253, 224, 71, 0.42)',
    );
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = solar.isGoldenHour ? '#FB923C' : '#F59E0B';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (animate ? timeSec * 0.2 : 0);
      ctx.beginPath();
      ctx.moveTo(pt.x + Math.cos(a) * 12, pt.y + Math.sin(a) * 12);
      ctx.lineTo(pt.x + Math.cos(a) * 17, pt.y + Math.sin(a) * 17);
      ctx.stroke();
    }

    ctx.fillStyle = solar.isGoldenHour ? '#FDBA74' : '#FDE047';
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(pt.x, pt.y, 3, pt.x, pt.y, 18);
    glow.addColorStop(0, 'rgba(242, 193, 78, 0.32)');
    glow.addColorStop(1, 'rgba(242, 193, 78, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
    ctx.fill();

    // True vector crescent moon (two-arc shape so background grid lines stay clean)
    const r = 8.5;
    ctx.fillStyle = '#F2C14E';
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, -Math.PI * 0.42, Math.PI * 0.62, true);
    ctx.arc(pt.x + 3.4, pt.y - 2.2, r * 0.78, Math.PI * 0.56, -Math.PI * 0.36, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
