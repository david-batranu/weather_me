import type { Point2D } from '../../types/weather';

export interface IsoConfig {
  centerX: number;
  centerY: number;
  scale: number;
}

/**
 * Converts local meters (x, y) and elevation z (meters) into 2.5D isometric screen coordinates.
 */
export function projectIso(x: number, y: number, z: number, cfg: IsoConfig): Point2D {
  const isoX = (x - y) * 0.866;
  const isoY = (x + y) * 0.45 - z * 1.15;
  return {
    x: cfg.centerX + isoX * cfg.scale,
    y: cfg.centerY + isoY * cfg.scale,
  };
}

export function isoDepth(x: number, y: number): number {
  return x + y;
}
