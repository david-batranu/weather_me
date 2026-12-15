import { useEffect, useRef } from 'react';
import { getStrings, type Lang } from '../../i18n/translations';
import type { CurrentConditions, DioramaBuilding, DioramaPath, MicroMapScene, Point2D } from '../../types/weather';
import { getWeatherInfo } from '../../services/providers/wmo';
import { isoDepth, projectIso, type IsoConfig } from './projection';
import { createClouds, createParticles, drawWeatherEffects } from './weatherEffects';

interface IsometricDioramaProps {
  scene: MicroMapScene | null;
  current: CurrentConditions;
  ecoMode: boolean;
  locationName: string;
  theme: 'light' | 'dark';
  design?: 'classic' | 'lcars';
  lang: Lang;
  onToggleEcoMode?: () => void;
}

const INK = '#2B2D31';

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function signedArea(pts: Point2D[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a / 2;
}

function pointToSegmentDist(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if ((yi > pt.y) !== (yj > pt.y) && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function clampToDisc(pt: Point2D, maxR: number): Point2D {
  const d = Math.hypot(pt.x, pt.y);
  if (d <= maxR || d === 0) return pt;
  const s = maxR / d;
  return { x: pt.x * s, y: pt.y * s };
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Point2D[],
  fill: string,
  stroke?: string,
  lineWidth = 1.1,
) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawTinyCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(-5.5, -2, 12, 5.5);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.roundRect(-6, -3, 12, 5.5, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(-2.5, -2.2, 5, 4);
  ctx.restore();
}

function drawPedestrian(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hasUmbrella: boolean,
  umbrellaColor: string,
) {
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(x, y - 3, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 1, y - 1.5, 2, 3);
  if (hasUmbrella) {
    ctx.fillStyle = umbrellaColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y - 4.5, 4.2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBench(ctx: CanvasRenderingContext2D, x: number, y: number, isDay: boolean) {
  ctx.save();
  ctx.fillStyle = isDay ? '#c28550' : '#78350f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.roundRect(x - 4.5, y - 2.2, 9, 3.2, 0.8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function generateFillerGreenery(
  buildings: DioramaBuilding[],
  paths: DioramaPath[],
  existingTrees: MicroMapScene['trees'],
  seedBase: number,
  radiusMeters: number,
) {
  const trees = [...existingTrees];
  const bushes: Array<{ x: number; y: number; r: number }> = [];
  const benches: Array<{ x: number; y: number }> = [];
  const maxR = Math.max(20, radiusMeters - 7);

  const isFreeSpot = (x: number, y: number) => {
    if (Math.hypot(x, y) > maxR) return false;
    for (const b of buildings) {
      if (Math.hypot(x - b.center.x, y - b.center.y) < 4) return false;
      if (pointInPolygon({ x, y }, b.polygon)) return false;
    }
    for (const p of paths) {
      for (let i = 0; i < p.points.length - 1; i++) {
        if (pointToSegmentDist({ x, y }, p.points[i], p.points[i + 1]) < 4.8) return false;
      }
    }
    return true;
  };

  let s = Math.floor(Math.abs(seedBase) * 10_000) % 2147483647 || 4242;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let attempt = 0; attempt < 90 && trees.length < 13; attempt++) {
    const a = rand() * Math.PI * 2;
    const dist = 8 + rand() * (maxR - 9);
    const x = Math.cos(a) * dist;
    const y = Math.sin(a) * dist;
    if (!isFreeSpot(x, y)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 6.5)) continue;
    trees.push({
      id: `fill-t-${attempt}`,
      x,
      y,
      scale: 0.78 + rand() * 0.35,
      kind: attempt % 3 === 0 ? 'pine' : 'round',
    });
  }

  for (let attempt = 0; attempt < 45 && bushes.length < 8; attempt++) {
    const a = rand() * Math.PI * 2;
    const dist = 6 + rand() * (maxR - 8);
    const x = Math.cos(a) * dist;
    const y = Math.sin(a) * dist;
    if (!isFreeSpot(x, y)) continue;
    bushes.push({ x, y, r: 2.2 + rand() * 1.3 });
  }

  for (let attempt = 0; attempt < 30 && benches.length < 2; attempt++) {
    const a = rand() * Math.PI * 2;
    const dist = 10 + rand() * 26;
    const x = Math.cos(a) * dist;
    const y = Math.sin(a) * dist;
    if (!isFreeSpot(x, y)) continue;
    benches.push({ x, y });
  }

  return { trees, bushes, benches };
}

export function IsometricDiorama({
  scene,
  current,
  ecoMode,
  locationName,
  theme,
  design = 'classic',
  lang,
  onToggleEcoMode,
}: IsometricDioramaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const str = getStrings(lang);

  const weatherInfo = getWeatherInfo(current.weatherCode);
  const isLcars = design === 'lcars';
  const isLightMode = !isLcars && theme === 'light';
  const strokeInk = isLcars ? '#77B5FE' : INK;
  const isSnowy = weatherInfo.category === 'snow' || current.temperature <= 0;
  const isRainy =
    weatherInfo.category === 'rain' ||
    weatherInfo.category === 'drizzle' ||
    weatherInfo.category === 'thunderstorm';

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !scene) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 360;
    let height = width < 480 ? 310 : 380;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth || 360;
      height = width < 480 ? 310 : 380;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = createParticles(weatherInfo.category, width, height);
    const clouds = createClouds(weatherInfo.category, width);

    const R = scene.radiusMeters || 50;
    const clipR = Math.max(30, R - 3);

    // Pre-clip building footprints cleanly inside the disc so nothing overhangs the soil rim
    const clippedBuildings: DioramaBuilding[] = scene.buildings
      .filter((b) => b.polygon.some((p) => Math.hypot(p.x, p.y) <= clipR))
      .map((b) => {
        const poly = b.polygon.map((p) => clampToDisc(p, clipR));
        const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
        return { ...b, polygon: poly, center: { x: cx, y: cy } };
      });

    const { trees, bushes, benches } = generateFillerGreenery(
      clippedBuildings,
      scene.paths,
      scene.trees,
      scene.centerLat * 100 + scene.centerLon,
      R,
    );

    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = 0;
    let lastFrameTime = 0;
    const startTime = performance.now();

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    observer.observe(container);

    const onVisibilityChange = () => {
      isTabActive = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const timeSec = (now - startTime) / 1000;
      const baseScale = Math.min(width / (R * 3.24), height / (R * 2.48));
      const cfg: IsoConfig = {
        centerX: width / 2,
        centerY: height * 0.52,
        scale: baseScale,
      };

      const rx = R * 1.18 * baseScale;
      const ry = R * 0.61 * baseScale;
      const slabDepth = 11 * (R / 50) * baseScale;

      // 1. Crisp Canvas Ice (#EBF0F3), Night Canvas (#131922), or LCARS (#060A10) backdrop + subtle isometric grid
      ctx.fillStyle = isLcars ? '#060A10' : isLightMode ? '#EBF0F3' : '#131922';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.strokeStyle = isLcars
        ? 'rgba(119, 181, 254, 0.11)'
        : isLightMode
          ? 'rgba(106, 123, 136, 0.14)'
          : 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 0.8;
      const step = 28;
      for (let gx = -height * 2; gx < width + height * 2; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx + height * 1.73, height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx - height * 1.73, height);
        ctx.stroke();
      }
      ctx.restore();

      // Night stars & crescent moon in Dark Mode (subtle telemetry starfield in LCARS)
      if (!isLightMode) {
        ctx.fillStyle = isLcars ? 'rgba(119, 181, 254, 0.35)' : 'rgba(230, 237, 243, 0.7)';
        for (let i = 0; i < 20; i++) {
          const sx = ((i * 73) % (width - 24)) + 12;
          const sy = ((i * 37) % (height * 0.32)) + 12;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }
        if (!isLcars) {
          ctx.fillStyle = '#F2C14E';
          ctx.beginPath();
          ctx.arc(width * 0.86, 54, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#131922';
          ctx.beginPath();
          ctx.arc(width * 0.86 + 5, 51, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Outer 50m measurement ring & ground shadow
      ctx.save();
      ctx.fillStyle = isLcars
        ? 'rgba(119, 181, 254, 0.08)'
        : isLightMode
          ? 'rgba(15, 23, 42, 0.14)'
          : 'rgba(11, 15, 21, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cfg.centerX, cfg.centerY + slabDepth + 8, rx * 1.02, ry * 1.02, 0, 0, Math.PI * 2);
      ctx.fill();

      const ringY = cfg.centerY + slabDepth + 2;
      if (isLcars) {
        const pulse = !ecoMode ? 0.65 + 0.25 * Math.sin(timeSec * 2.2) : 0.8;
        ctx.strokeStyle = `rgba(255, 153, 51, ${pulse})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cfg.centerX, ringY, rx + 14, ry + 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(119, 181, 254, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cfg.centerX, ringY, rx + 22, ry + 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = isLightMode ? 'rgba(71, 85, 105, 0.45)' : 'rgba(88, 166, 200, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(cfg.centerX, ringY, rx + 12, ry + 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const localizedLandmark =
        lang === 'ro' && scene.landmarkNameRo ? scene.landmarkNameRo : scene.landmarkName;

      // Bottom boundary label: landmark name + radius in Landmark Mode, otherwise 50m Radius Boundary
      const boundaryLabel = isLcars
        ? scene.sceneMode === 'landmark' && localizedLandmark
          ? `SENSOR RANGE: ${R}M · ${localizedLandmark.toUpperCase()}`
          : `SENSOR RANGE: ${R} METERS`
        : scene.sceneMode === 'landmark' && localizedLandmark
          ? `${localizedLandmark} · ${R}m`
          : lang === 'ro'
            ? `${str.radiusBoundary} ${R}m`
            : `${R}m ${str.radiusBoundary}`;
      const labelW = Math.min(width - 24, Math.max(124, boundaryLabel.length * 6.5 + 24));
      const labelY = ringY + ry + 18;
      ctx.fillStyle = isLcars ? '#0D1522' : isLightMode ? 'rgba(255, 255, 255, 0.92)' : '#1E2736';
      ctx.strokeStyle = isLcars ? '#FF9933' : isLightMode ? INK : '#38475C';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(cfg.centerX - labelW / 2, labelY - 10, labelW, 18, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isLcars ? '#FF9933' : isLightMode ? INK : '#E6EDF3';
      ctx.font = isLcars
        ? '700 10px "JetBrains Mono", monospace'
        : '600 10.5px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(boundaryLabel, cfg.centerX, labelY + 2);
      ctx.restore();

      // 3. Circular cutaway soil rim with subtle strata facets
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cfg.centerX, cfg.centerY, rx, ry, 0, 0, Math.PI, false);
      ctx.lineTo(cfg.centerX - rx, cfg.centerY + slabDepth);
      ctx.ellipse(cfg.centerX, cfg.centerY + slabDepth, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      if (isLcars) {
        ctx.fillStyle = 'rgba(9, 16, 27, 0.92)';
        ctx.fill();
        ctx.strokeStyle = '#FF9933';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        const soilGrad = ctx.createLinearGradient(cfg.centerX - rx, 0, cfg.centerX + rx, 0);
        soilGrad.addColorStop(0, '#a46d49');
        soilGrad.addColorStop(0.55, '#8f5b3a');
        soilGrad.addColorStop(1, '#734529');
        ctx.fillStyle = soilGrad;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();

      // Top grass disc (clipped ONLY for ground-level features)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cfg.centerX, cfg.centerY, rx + 1, ry + 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = isLcars
        ? '#09101B'
        : isSnowy
          ? isLightMode
            ? '#EBF0F3'
            : '#94a3b8'
          : isLightMode
            ? '#7DA67B'
            : '#4E7A5B';
      ctx.fill();
      ctx.strokeStyle = isLcars ? '#77B5FE' : INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.clip();

      if (isLcars) {
        ctx.strokeStyle = 'rgba(119, 181, 254, 0.22)';
        ctx.lineWidth = 0.8;
        for (const frac of [0.42, 0.72]) {
          ctx.beginPath();
          ctx.ellipse(cfg.centerX, cfg.centerY, rx * frac, ry * frac, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 4. Green parks & water ponds
      for (const area of scene.areas) {
        const projected = area.polygon.map((p) => projectIso(p.x, p.y, 0.1, cfg));
        if (area.kind === 'water') {
          drawPolygon(
            ctx,
            projected,
            isLcars ? 'rgba(119, 181, 254, 0.24)' : isLightMode ? '#7dd3fc' : '#2563eb',
            strokeInk,
            1,
          );
          if (projected.length >= 3) {
            const cx = projected.reduce((s, p) => s + p.x, 0) / projected.length;
            const cy = projected.reduce((s, p) => s + p.y, 0) / projected.length;
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 5 + (!ecoMode ? Math.sin(timeSec * 2) * 1.5 : 0), 2.5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          drawPolygon(
            ctx,
            projected,
            isLcars
              ? 'rgba(52, 211, 153, 0.14)'
              : isSnowy
                ? '#cbd5e1'
                : isLightMode
                  ? '#86bc67'
                  : '#3d6349',
            isLcars ? 'rgba(52, 211, 153, 0.45)' : 'rgba(44,62,80,0.2)',
            0.8,
          );
        }
      }

      // 5. Roads with sidewalks, asphalt, dashed lines & tiny cars
      const roadCars: Array<{ x: number; y: number; angle: number; color: string }> = [];
      const carColors = ['#ef4444', '#facc15', '#3b82f6', '#f8fafc'];

      for (let rIdx = 0; rIdx < scene.paths.length; rIdx++) {
        const path = scene.paths[rIdx];
        if (path.points.length < 2) continue;
        const projPts = path.points.map((p) => projectIso(p.x, p.y, 0.15, cfg));

        const strokePath = (color: string, w: number, dash: number[] = []) => {
          ctx.save();
          ctx.beginPath();
          projPts.forEach((sp, idx) => {
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash(dash);
          ctx.stroke();
          ctx.restore();
        };

        if (path.kind === 'waterway') {
          strokePath(strokeInk, Math.max(4, path.width * baseScale * 0.7) + 2);
          strokePath(
            isLcars ? 'rgba(119, 181, 254, 0.32)' : current.isDay ? '#7dd3fc' : '#0284c7',
            Math.max(4, path.width * baseScale * 0.7),
          );
          continue;
        }

        const roadW = Math.max(3, path.width * baseScale * 0.75);
        if (path.kind === 'road') {
          if (isLcars) {
            strokePath('rgba(119, 181, 254, 0.25)', roadW + 3);
            strokePath('rgba(119, 181, 254, 0.75)', 1.2, [4, 4]);
          } else {
            strokePath(INK, roadW + 8);
            strokePath(isLightMode ? '#d5dde5' : '#475569', roadW + 6);
            strokePath(isLightMode ? '#6A7B88' : '#263244', roadW);
            strokePath('rgba(248, 250, 252, 0.75)', 1.1, [5, 5]);
          }

          if (roadCars.length < 3 && projPts.length >= 2) {
            const pA = projPts[0];
            const pB = projPts[1];
            const t = 0.44 + (rIdx % 2) * 0.16;
            const cx = pA.x + (pB.x - pA.x) * t;
            const cy = pA.y + (pB.y - pA.y) * t;
            if (Math.hypot((cx - cfg.centerX) / rx, (cy - cfg.centerY) / ry) < 0.85) {
              roadCars.push({
                x: cx,
                y: cy,
                angle: Math.atan2(pB.y - pA.y, pB.x - pA.x),
                color: carColors[roadCars.length % carColors.length],
              });
            }
          }

          if (isRainy && projPts.length >= 2) {
            const pA = projPts[0];
            const pB = projPts[1];
            const rxP = (pA.x + pB.x) * 0.5;
            const ryP = (pA.y + pB.y) * 0.5;
            const ripple = !ecoMode ? (timeSec * 1.4 + rIdx) % 1 : 0.4;
            ctx.save();
            ctx.strokeStyle = `rgba(186, 230, 253, ${0.7 * (1 - ripple)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(rxP, ryP, 3 + ripple * 6, 1.5 + ripple * 3, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          strokePath(INK, roadW + 1.5);
          strokePath(current.isDay ? '#e2e8f0' : '#475569', roadW);
        }
      }

      for (const car of roadCars) {
        drawTinyCar(ctx, car.x, car.y, car.angle, car.color);
      }

      // Building ground shadows inside ground clip
      for (const b of clippedBuildings) {
        if (b.polygon.length < 3) continue;
        const shadowPts = b.polygon.map((p) => {
          const sp = projectIso(p.x, p.y, 0, cfg);
          return { x: sp.x + b.height * 0.45, y: sp.y + b.height * 0.22 };
        });
        drawPolygon(ctx, shadowPts, 'rgba(15, 23, 42, 0.14)');
      }

      // END ground clip BEFORE drawing 3D buildings & trees so upper roofs are never sliced!
      ctx.restore();

      // 6. Depth-sorted 3D buildings, trees, bushes & benches
      type Drawable =
        | { kind: 'building'; depth: number; b: DioramaBuilding }
        | { kind: 'tree'; depth: number; t: MicroMapScene['trees'][number] }
        | { kind: 'bush'; depth: number; bush: { x: number; y: number; r: number } }
        | { kind: 'bench'; depth: number; bench: { x: number; y: number } };

      const drawables: Drawable[] = [
        ...clippedBuildings.map((b) => ({
          kind: 'building' as const,
          depth: isoDepth(b.center.x, b.center.y),
          b,
        })),
        ...trees.map((t) => ({
          kind: 'tree' as const,
          depth: isoDepth(t.x, t.y),
          t,
        })),
        ...bushes.map((bush) => ({
          kind: 'bush' as const,
          depth: isoDepth(bush.x, bush.y),
          bush,
        })),
        ...benches.map((bench) => ({
          kind: 'bench' as const,
          depth: isoDepth(bench.x, bench.y),
          bench,
        })),
      ];
      drawables.sort((a, b) => {
        if (a.kind === 'building' && b.kind === 'building') {
          const aInB = pointInPolygon(a.b.center, b.b.polygon);
          const bInA = pointInPolygon(b.b.center, a.b.polygon);
          if ((aInB || bInA) && a.b.height !== b.b.height) {
            return a.b.height - b.b.height;
          }
        }
        return a.depth - b.depth;
      });

      const windSway = !ecoMode
        ? Math.sin(timeSec * (1.8 + current.windSpeed * 0.08)) * Math.min(2.2, current.windSpeed * 0.07)
        : 0;

      for (const item of drawables) {
        if (item.kind === 'bench') {
          const p = projectIso(item.bench.x, item.bench.y, 0.2, cfg);
          drawBench(ctx, p.x, p.y, current.isDay);
          continue;
        }

        if (item.kind === 'bush') {
          const p = projectIso(item.bush.x, item.bush.y, 0.2, cfg);
          ctx.fillStyle = isLcars
            ? 'rgba(52, 211, 153, 0.32)'
            : isSnowy
              ? '#e2e8f0'
              : current.isDay
                ? '#4d9b58'
                : '#1e4d2b';
          ctx.strokeStyle = isLcars ? '#34D399' : INK;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(p.x, p.y - item.bush.r * 0.5, item.bush.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          continue;
        }

        if (item.kind === 'tree') {
          const { t } = item;
          const base = projectIso(t.x, t.y, 0, cfg);
          const trunkTop = projectIso(t.x, t.y, 3.2 * t.scale, cfg);

          ctx.fillStyle = isLcars ? 'rgba(52, 211, 153, 0.14)' : 'rgba(15, 23, 42, 0.16)';
          ctx.beginPath();
          ctx.ellipse(base.x + 2, base.y + 1, 5 * t.scale, 2.5 * t.scale, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isLcars ? '#34D399' : '#6b4423';
          ctx.lineWidth = 2.4 * t.scale;
          ctx.beginPath();
          ctx.moveTo(base.x, base.y);
          ctx.lineTo(trunkTop.x + windSway * 0.35, trunkTop.y);
          ctx.stroke();

          if (t.kind === 'pine') {
            const top = projectIso(t.x, t.y, 8.8 * t.scale, cfg);
            ctx.fillStyle = isLcars
              ? 'rgba(52, 211, 153, 0.28)'
              : isSnowy
                ? '#f1f5f9'
                : isLightMode
                  ? '#4d9b58'
                  : '#3a5e44';
            ctx.strokeStyle = isLcars ? '#34D399' : INK;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(top.x + windSway, top.y);
            ctx.lineTo(trunkTop.x - 5.5 * t.scale, trunkTop.y + 1.5);
            ctx.lineTo(trunkTop.x + 5.5 * t.scale, trunkTop.y + 1.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            const cx = trunkTop.x + windSway;
            const cy = trunkTop.y - 3.2 * t.scale;
            const rad = 5.4 * t.scale;
            ctx.fillStyle = isLcars
              ? 'rgba(52, 211, 153, 0.28)'
              : isSnowy
                ? '#f1f5f9'
                : isLightMode
                  ? '#5eb367'
                  : '#4E7A5B';
            ctx.strokeStyle = isLcars ? '#34D399' : INK;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            if (isLightMode && !isSnowy) {
              ctx.fillStyle = '#84d08c';
              ctx.beginPath();
              ctx.arc(cx - rad * 0.28, cy - rad * 0.28, rad * 0.48, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          continue;
        }

        const { b } = item;
        if (b.polygon.length < 3) continue;

        // Custom crisp 2.5D Ligne-Claire Eiffel Tower silhouette
        if (b.roofType === 'eiffel') {
          const baseC = projectIso(b.center.x, b.center.y, 0, cfg);
          const towerH = R * 0.72 * cfg.scale;
          const halfBase = 17 * R * 0.01 * cfg.scale;
          const deck1Y = baseC.y - towerH * 0.28;
          const deck2Y = baseC.y - towerH * 0.52;
          const tipY = baseC.y - towerH;
          const deck1W = halfBase * 0.62;
          const deck2W = halfBase * 0.36;
          const ironFill = isLcars ? 'rgba(119, 181, 254, 0.24)' : isLightMode ? '#8C7A6B' : '#64748B';
          const ironDark = isLcars ? 'rgba(119, 181, 254, 0.14)' : isLightMode ? '#6E5F53' : '#475569';

          ctx.save();
          // Ground shadow
          ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
          ctx.beginPath();
          ctx.ellipse(baseC.x, baseC.y + 2, halfBase * 1.1, halfBase * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();

          // Lower 4-leg flared lattice with open arch underneath
          ctx.fillStyle = ironFill;
          ctx.strokeStyle = strokeInk;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(baseC.x - halfBase, baseC.y);
          ctx.quadraticCurveTo(baseC.x - halfBase * 0.72, (baseC.y + deck1Y) * 0.5, baseC.x - deck1W, deck1Y);
          ctx.lineTo(baseC.x + deck1W, deck1Y);
          ctx.quadraticCurveTo(baseC.x + halfBase * 0.72, (baseC.y + deck1Y) * 0.5, baseC.x + halfBase, baseC.y);
          ctx.lineTo(baseC.x + halfBase * 0.52, baseC.y);
          ctx.arc(baseC.x, baseC.y, halfBase * 0.52, 0, Math.PI, true);
          ctx.lineTo(baseC.x - halfBase, baseC.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Mid section (deck 1 -> deck 2)
          ctx.fillStyle = ironDark;
          ctx.beginPath();
          ctx.moveTo(baseC.x - deck1W * 0.9, deck1Y);
          ctx.lineTo(baseC.x - deck2W, deck2Y);
          ctx.lineTo(baseC.x + deck2W, deck2Y);
          ctx.lineTo(baseC.x + deck1W * 0.9, deck1Y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Upper slender spire (deck 2 -> tip)
          ctx.fillStyle = ironFill;
          ctx.beginPath();
          ctx.moveTo(baseC.x - deck2W * 0.85, deck2Y);
          ctx.quadraticCurveTo(baseC.x - deck2W * 0.3, (deck2Y + tipY) * 0.5, baseC.x - 1.5, tipY + 6);
          ctx.lineTo(baseC.x + 1.5, tipY + 6);
          ctx.quadraticCurveTo(baseC.x + deck2W * 0.3, (deck2Y + tipY) * 0.5, baseC.x + deck2W * 0.85, deck2Y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Lattice cross-bracing lines
          ctx.strokeStyle = INK;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(baseC.x - deck1W * 0.8, deck1Y);
          ctx.lineTo(baseC.x + deck2W * 0.8, deck2Y);
          ctx.moveTo(baseC.x + deck1W * 0.8, deck1Y);
          ctx.lineTo(baseC.x - deck2W * 0.8, deck2Y);
          ctx.stroke();

          // Observation decks
          ctx.fillStyle = isLightMode ? '#D8E4EC' : '#94A3B8';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(baseC.x - deck1W * 1.08, deck1Y - 3, deck1W * 2.16, 4.5, 1.5);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(baseC.x - deck2W * 1.15, deck2Y - 2.5, deck2W * 2.3, 4, 1.5);
          ctx.fill();
          ctx.stroke();

          // Summit antenna & beacon
          ctx.beginPath();
          ctx.moveTo(baseC.x, tipY + 6);
          ctx.lineTo(baseC.x, tipY - 3);
          ctx.stroke();
          if (!isLightMode) {
            ctx.fillStyle = '#F2C14E';
            ctx.beginPath();
            ctx.arc(baseC.x, tipY - 3, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          continue;
        }

        const visualH = Math.min(b.height, R * 0.52);
        const rawBase = b.polygon.map((p) => projectIso(p.x, p.y, 0, cfg));
        const isClockwise = signedArea(rawBase) > 0;
        const orderedPoly = isClockwise ? b.polygon : [...b.polygon].reverse();

        const basePts = orderedPoly.map((p) => projectIso(p.x, p.y, 0, cfg));
        const topPts = orderedPoly.map((p) => projectIso(p.x, p.y, visualH, cfg));

        // Collect & depth-sort front-facing walls back-to-front (fixes concave/L-shaped overlaps)
        const walls: Array<{
          depth: number;
          p1: Point2D;
          p2: Point2D;
          t1: Point2D;
          t2: Point2D;
        }> = [];

        for (let i = 0; i < orderedPoly.length; i++) {
          const next = (i + 1) % orderedPoly.length;
          const p1 = basePts[i];
          const p2 = basePts[next];
          if (p2.x >= p1.x) continue; // Back-face cull

          const midX = (orderedPoly[i].x + orderedPoly[next].x) * 0.5;
          const midY = (orderedPoly[i].y + orderedPoly[next].y) * 0.5;
          walls.push({
            depth: isoDepth(midX, midY),
            p1,
            p2,
            t1: topPts[i],
            t2: topPts[next],
          });
        }
        walls.sort((w1, w2) => w1.depth - w2.depth);

        for (const w of walls) {
          const { p1, p2, t1, t2 } = w;
          const wallLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const isLeftLit = p2.y > p1.y;
          const wallFill = isLcars
            ? isLeftLit
              ? 'rgba(119, 181, 254, 0.22)'
              : 'rgba(119, 181, 254, 0.12)'
            : isLightMode
              ? isLeftLit
                ? b.color
                : shadeHex(b.color, 0.85)
              : isLeftLit
                ? '#38475C'
                : '#263244';

          drawPolygon(ctx, [p1, p2, t2, t1], wallFill, strokeInk, isLcars ? 1.0 : 1.15);

          if (!isLcars && wallLen > 12 && b.levels >= 1 && b.roofType !== 'tower') {
            const cols = Math.max(1, Math.min(7, Math.floor(wallLen / 9)));
            const rows = Math.max(1, Math.min(6, b.levels));
            const startRow = b.hasAwning && rows > 1 ? 1 : 0;

            for (let r = startRow; r < rows; r++) {
              const v0 = (r + 0.28) / (rows + 0.2);
              const v1 = (r + 0.72) / (rows + 0.2);
              for (let c = 0; c < cols; c++) {
                const u0 = (c + 0.24) / cols;
                const u1 = (c + 0.76) / cols;
                const lerpPt = (u: number, v: number): Point2D => ({
                  x: p1.x + (p2.x - p1.x) * u + (t1.x - p1.x) * v,
                  y: p1.y + (p2.y - p1.y) * u + (t1.y - p1.y) * v,
                });
                const winPoly = [lerpPt(u0, v0), lerpPt(u1, v0), lerpPt(u1, v1), lerpPt(u0, v1)];
                const litAtNight = !isLightMode && (r + c + b.levels) % 4 !== 0;
                const winFill = isLightMode ? '#9ec5e6' : litAtNight ? '#F2C14E' : '#131922';
                drawPolygon(ctx, winPoly, winFill, INK, 0.75);
              }
            }

            if (b.hasAwning && wallLen > 16) {
              const aColor = b.awningColor ?? '#d96b52';
              const uStart = 0.14;
              const uEnd = 0.86;
              const vTop = 0.24 / Math.max(2, rows);
              const vBot = 0.08;
              const topL = {
                x: p1.x + (p2.x - p1.x) * uStart + (t1.x - p1.x) * vTop,
                y: p1.y + (p2.y - p1.y) * uStart + (t1.y - p1.y) * vTop,
              };
              const topR = {
                x: p1.x + (p2.x - p1.x) * uEnd + (t1.x - p1.x) * vTop,
                y: p1.y + (p2.y - p1.y) * uEnd + (t1.y - p1.y) * vTop,
              };
              const botR = {
                x: p1.x + (p2.x - p1.x) * uEnd + (t1.x - p1.x) * vBot + (isLeftLit ? -2.5 : 2.5),
                y: p1.y + (p2.y - p1.y) * uEnd + (t1.y - p1.y) * vBot + 2,
              };
              const botL = {
                x: p1.x + (p2.x - p1.x) * uStart + (t1.x - p1.x) * vBot + (isLeftLit ? -2.5 : 2.5),
                y: p1.y + (p2.y - p1.y) * uStart + (t1.y - p1.y) * vBot + 2,
              };
              drawPolygon(ctx, [topL, topR, botR, botL], aColor, INK, 0.85);
            }
          }
        }

        // Concave-safe roof & landmark superstructure rendering
        const roofFill = isLcars
          ? 'rgba(119, 181, 254, 0.28)'
          : isSnowy
            ? '#f8fafc'
            : isLightMode
              ? b.roofColor
              : shadeHex(b.roofColor, 0.55);
        if (b.roofType === 'pitched') {
          const apex = projectIso(b.center.x, b.center.y, visualH + 3.4, cfg);
          for (let i = 0; i < topPts.length; i++) {
            const next = (i + 1) % topPts.length;
            const shade = isLcars ? roofFill : i % 2 === 0 ? roofFill : shadeHex(roofFill, 0.88);
            drawPolygon(ctx, [topPts[i], topPts[next], apex], shade, strokeInk, 1.05);
          }
        } else if (b.roofType === 'dome') {
          drawPolygon(ctx, topPts, roofFill, strokeInk, 1.15);
          const cTop = projectIso(b.center.x, b.center.y, visualH + 0.5, cfg);
          const domeR = Math.max(6, Math.min(18, (Math.abs(topPts[1].x - topPts[0].x) || 14) * 0.48));
          ctx.save();
          ctx.fillStyle = roofFill;
          ctx.strokeStyle = isLcars ? '#FF9933' : strokeInk;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.arc(cTop.x, cTop.y, domeR, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Finial
          ctx.beginPath();
          ctx.moveTo(cTop.x, cTop.y - domeR);
          ctx.lineTo(cTop.x, cTop.y - domeR - 4);
          ctx.stroke();
          ctx.restore();
        } else if (b.roofType === 'spire') {
          const apex = projectIso(b.center.x, b.center.y, visualH + 9.5, cfg);
          for (let i = 0; i < topPts.length; i++) {
            const next = (i + 1) % topPts.length;
            const shade = isLcars ? roofFill : i % 2 === 0 ? roofFill : shadeHex(roofFill, 0.82);
            drawPolygon(ctx, [topPts[i], topPts[next], apex], shade, isLcars ? '#FF9933' : strokeInk, 1.05);
          }
          if (b.hasClock) {
            const clockPt = projectIso(b.center.x, b.center.y, visualH - 2.2, cfg);
            ctx.save();
            ctx.fillStyle = isLcars ? '#FF9933' : isLightMode ? '#ffffff' : '#F2C14E';
            ctx.strokeStyle = strokeInk;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(clockPt.x, clockPt.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        } else if (b.roofType === 'tower') {
          drawPolygon(ctx, topPts, roofFill, strokeInk, 1.1);
          const midPts = orderedPoly.map((p) =>
            projectIso(
              b.center.x + (p.x - b.center.x) * 0.45,
              b.center.y + (p.y - b.center.y) * 0.45,
              visualH + 7,
              cfg,
            ),
          );
          const apex = projectIso(b.center.x, b.center.y, visualH + 16, cfg);
          for (let i = 0; i < topPts.length; i++) {
            const next = (i + 1) % topPts.length;
            drawPolygon(
              ctx,
              [topPts[i], topPts[next], midPts[next], midPts[i]],
              isLcars ? 'rgba(119, 181, 254, 0.2)' : b.color,
              strokeInk,
              0.9,
            );
            drawPolygon(ctx, [midPts[i], midPts[next], apex], roofFill, strokeInk, 0.9);
          }
          if (!isLightMode) {
            ctx.fillStyle = isLcars ? '#FF9933' : '#F2C14E';
            ctx.beginPath();
            ctx.arc(apex.x, apex.y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          drawPolygon(
            ctx,
            topPts,
            roofFill,
            isLcars ? 'rgba(119, 181, 254, 0.45)' : isLightMode ? '#f1f5f9' : '#475569',
            isLcars ? 1.8 : 3.2,
          );
          drawPolygon(ctx, topPts, 'transparent', strokeInk, 1.15);
        }
      }

      // 7. Tiny pedestrians (with umbrellas when raining!)
      if (scene.paths.length > 0) {
        const firstRoad = scene.paths[0].points;
        if (firstRoad.length >= 2) {
          const p0 = projectIso(firstRoad[0].x, firstRoad[0].y, 0.2, cfg);
          const p1 = projectIso(firstRoad[1].x, firstRoad[1].y, 0.2, cfg);
          const mx = (p0.x + p1.x) * 0.5;
          const my = (p0.y + p1.y) * 0.5;
          if (Math.hypot((mx - cfg.centerX) / rx, (my - cfg.centerY) / ry) < 0.85) {
            drawPedestrian(ctx, mx + 8, my - 5, isRainy, '#ef4444');
            drawPedestrian(ctx, mx - 12, my + 6, isRainy, '#facc15');
          }
        }
      }

      // 8. Stylized vector weather overlay
      drawWeatherEffects(
        ctx,
        width,
        height,
        weatherInfo.category,
        current.windSpeed,
        isLightMode,
        timeSec,
        particles,
        clouds,
        !ecoMode,
        strokeInk,
      );
    };

    if (ecoMode) {
      renderFrame(performance.now());
    } else {
      const loop = (now: number) => {
        rafId = requestAnimationFrame(loop);
        if (!isVisible || !isTabActive) return;
        if (now - lastFrameTime < 33) return;
        lastFrameTime = now;
        renderFrame(now);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', resize);
    };
  }, [scene, current, ecoMode, weatherInfo.category, isSnowy, isRainy, isLightMode, isLcars, design, lang, str.radiusBoundary]);

  const badgeLandmark =
    lang === 'ro' && scene?.landmarkNameRo ? scene.landmarkNameRo : scene?.landmarkName;

  return (
    <div ref={containerRef} className="relative overflow-hidden bg-[var(--bg-canvas)]">
      <canvas
        ref={canvasRef}
        className="block w-full"
        aria-label={`Isometric weather diorama for ${locationName}`}
      />

      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2 text-[11px] font-semibold">
        <span
          className={`rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)]/90 px-2.5 py-1 text-[var(--text-primary)] ${
            isLcars ? 'font-mono tracking-wider text-[#77B5FE] border-[#77B5FE]/60' : ''
          }`}
        >
          {isLcars
            ? `SCAN · ${scene?.sceneMode === 'landmark' ? (badgeLandmark ?? locationName).toUpperCase() : '50M GRID'}`
            : scene?.sceneMode === 'landmark'
              ? `${str.landmark} · ${badgeLandmark ?? locationName}`
              : scene?.isProceduralFallback
                ? `50m · ${str.stylized}`
                : '50m · OpenStreetMap'}
        </span>

        {onToggleEcoMode && (
          <button
            type="button"
            onClick={onToggleEcoMode}
            role="switch"
            aria-checked={!ecoMode}
            title={ecoMode ? 'Static Eco Mode (tap for Live 30fps)' : 'Live 30fps (tap for Eco Static)'}
            className={`pointer-events-auto inline-flex min-h-[30px] items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-ink)] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide shadow-[2px_2px_0_var(--shadow-ink)] transition ${
              ecoMode
                ? 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                : 'bg-[var(--accent-sage)] text-white'
            } ${isLcars ? 'font-mono shadow-none' : ''}`}
          >
            <span>{ecoMode ? 'STATIC' : isLcars ? 'LIVE SCAN' : 'LIVE'}</span>
            <span
              className={`h-3.5 w-3.5 rounded-full border border-[var(--border-ink)] bg-white transition-transform`}
            />
          </button>
        )}
      </div>
    </div>
  );
}
