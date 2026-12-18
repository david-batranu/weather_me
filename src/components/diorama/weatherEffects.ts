import type { WeatherCategory } from '../../types/weather';

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export interface CloudPuff {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
}

export function createParticles(
  category: WeatherCategory,
  width: number,
  height: number,
): WeatherParticle[] {
  const count =
    category === 'rain' || category === 'thunderstorm'
      ? 60
      : category === 'drizzle'
        ? 34
        : category === 'snow'
          ? 55
          : 0;

  const list: WeatherParticle[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: category === 'snow' ? (Math.random() - 0.5) * 0.6 : -0.9 - Math.random() * 0.5,
      vy: category === 'snow' ? 0.8 + Math.random() * 1.0 : 5.2 + Math.random() * 3.5,
      size: category === 'snow' ? 2.2 + Math.random() * 2.2 : 6 + Math.random() * 5,
      alpha: 0.65 + Math.random() * 0.3,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return list;
}

export function createClouds(category: WeatherCategory, width: number): CloudPuff[] {
  if (category === 'clear') return [];
  const count = category === 'partly-cloudy' ? 3 : 4;
  const clouds: CloudPuff[] = [];
  const slots = [0.16, 0.84, 0.28, 0.72];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: width * slots[i % slots.length],
      y: 66 + (i % 2) * 22,
      r: 20 + (i % 2) * 5,
      speed: 0.14 + (i % 3) * 0.05,
      alpha: category === 'partly-cloudy' ? 0.92 : 0.96,
    });
  }
  return clouds;
}

function drawCloudPuffs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  expand: number,
) {
  const puffs = [
    { cx: x - r * 0.58, cy: y + r * 0.08, rad: r * 0.46 },
    { cx: x - r * 0.14, cy: y - r * 0.26, rad: r * 0.56 },
    { cx: x + r * 0.42, cy: y - r * 0.14, rad: r * 0.48 },
    { cx: x + r * 0.74, cy: y + r * 0.12, rad: r * 0.36 },
  ];
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, p.rad + expand, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(
    x - r * 1.04 - expand,
    y + r * 0.04 - expand,
    r * 2.14 + expand * 2,
    r * 0.5 + expand * 2,
    r * 0.25 + expand,
  );
  ctx.fill();
}

function drawOutlinedCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  isDark: boolean,
  isDay: boolean,
  inkColor: string,
) {
  ctx.save();
  const baseFill = isDark ? (isDay ? '#99B7C7' : '#475569') : isDay ? '#D8E4EC' : '#64748b';
  const shadowFill = isDark ? (isDay ? '#6A7B88' : '#334155') : isDay ? '#99B7C7' : '#475569';

  // Pass 1: seamless outer ink contour
  ctx.fillStyle = inkColor;
  drawCloudPuffs(ctx, x, y, r, 1.5);

  // Pass 2: crisp cloud fill
  ctx.fillStyle = baseFill;
  drawCloudPuffs(ctx, x, y, r, 0);

  // Pass 3: subtle bottom shadow band
  ctx.fillStyle = shadowFill;
  ctx.beginPath();
  ctx.roundRect(x - r * 0.95, y + r * 0.24, r * 1.96, r * 0.28, r * 0.14);
  ctx.fill();
  ctx.restore();
}

export function drawWeatherEffects(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  category: WeatherCategory,
  windSpeed: number,
  isDay: boolean,
  timeSec: number,
  particles: WeatherParticle[],
  clouds: CloudPuff[],
  animate: boolean,
  inkColor: string,
  hideCornerSun = false,
): void {
  const windPush = Math.min(2.5, windSpeed / 14);

  // Clear day warm sun in top-left corner with crisp rays
  if (!hideCornerSun && (category === 'clear' || category === 'partly-cloudy') && isDay) {
    const sx = width * 0.12;
    const sy = 48;
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (animate ? timeSec * 0.15 : 0);
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 20, sy + Math.sin(a) * 20);
      ctx.lineTo(sx + Math.cos(a) * 27, sy + Math.sin(a) * 27);
      ctx.stroke();
    }
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Cute outlined vector clouds
  const darkClouds = category === 'rain' || category === 'thunderstorm' || category === 'drizzle';
  for (const c of clouds) {
    if (animate) {
      c.x += c.speed * (1 + windPush * 0.35);
      if (c.x - c.r * 1.6 > width) c.x = -c.r * 1.6;
    }
    drawOutlinedCloud(ctx, c.x, c.y, c.r, darkClouds, isDay, inkColor);
  }

  // Soft fog veil
  if (category === 'fog') {
    ctx.save();
    const drift = animate ? Math.sin(timeSec * 0.45) * 14 : 0;
    const fogGrad = ctx.createLinearGradient(0, height * 0.35, 0, height);
    fogGrad.addColorStop(0, 'rgba(226, 232, 240, 0)');
    fogGrad.addColorStop(0.55, 'rgba(226, 232, 240, 0.32)');
    fogGrad.addColorStop(1, 'rgba(226, 232, 240, 0.48)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(drift - 20, height * 0.35, width + 40, height * 0.65);
    ctx.restore();
  }

  // Outlined vector rain teardrops / snow particles
  for (const p of particles) {
    if (animate) {
      if (category === 'snow') {
        p.x += p.vx + Math.sin(timeSec * 1.5 + p.phase) * 0.4 + windPush * 0.25;
        p.y += p.vy;
      } else {
        p.x += p.vx - windPush * 0.6;
        p.y += p.vy;
      }
      if (p.y > height + 10) {
        p.y = -10;
        p.x = Math.random() * (width + 40) - 20;
      }
      if (p.x < -20) p.x = width + 10;
      if (p.x > width + 20) p.x = -10;
    }

    ctx.save();
    if (category === 'snow') {
      ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Crisp vector raindrop in Electric Rain (#58A6C8) at night/dark, Raindrop Teal (#4D8296) in light
      ctx.fillStyle = isDay ? `rgba(77, 130, 150, ${p.alpha})` : `rgba(88, 166, 200, ${p.alpha})`;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 2.1, p.y + p.size * 0.72);
      ctx.arc(p.x - 0.5, p.y + p.size * 0.75, 1.8, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Subtle lightning flash
  if (category === 'thunderstorm' && animate) {
    const flashWindow = Math.sin(timeSec * 1.9) * Math.cos(timeSec * 4.7);
    if (flashWindow > 0.94) {
      ctx.save();
      ctx.fillStyle = isDay ? 'rgba(224, 242, 254, 0.22)' : 'rgba(242, 193, 78, 0.16)';
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
