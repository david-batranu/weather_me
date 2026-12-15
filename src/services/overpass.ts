import type {
  DioramaArea,
  DioramaBuilding,
  DioramaPath,
  DioramaTree,
  LocationItem,
  MicroMapScene,
  Point2D,
} from '../types/weather';
import { findCityLandmark } from './landmarks';
import { getCachedScene, setCachedScene } from './storage';

interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  members?: Array<{ type: string; ref: number; role: string }>;
  tags?: Record<string, string>;
  geometry?: Array<{ lat: number; lon: number }>;
}

const BUILDING_PALETTES = [
  { wall: '#F3E5D0', roof: '#99B7C7', awning: '#C96A53' },
  { wall: '#C96A53', roof: '#6A7B88', awning: '#4D8296' },
  { wall: '#D8E4EC', roof: '#6A7B88', awning: '#C96A53' },
  { wall: '#E6DCC8', roof: '#C96A53', awning: '#4D8296' },
  { wall: '#DCE7D6', roof: '#99B7C7', awning: '#7DA67B' },
];

function toLocalMeters(lat: number, lon: number, centerLat: number, centerLon: number): Point2D {
  const latRad = (centerLat * Math.PI) / 180;
  const x = (lon - centerLon) * 111_320 * Math.cos(latRad);
  const y = -(lat - centerLat) * 110_540;
  return { x, y };
}

function polygonCenter(pts: Point2D[]): Point2D {
  if (pts.length === 0) return { x: 0, y: 0 };
  const sum = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / pts.length, y: sum.y / pts.length };
}

function seededRandom(seed: number): () => number {
  let s = Math.floor(Math.abs(seed) * 1_000_000) % 2147483647 || 1337;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildProceduralScene(lat: number, lon: number, radiusMeters = 50): MicroMapScene {
  const rand = seededRandom(lat * 31.7 + lon * 17.3);
  const pick = (i: number) => BUILDING_PALETTES[i % BUILDING_PALETTES.length];

  const buildings: DioramaBuilding[] = [
    {
      id: 'proc-b1',
      polygon: [
        { x: -20, y: -22 },
        { x: -4, y: -22 },
        { x: -4, y: -8 },
        { x: -20, y: -8 },
      ],
      height: 11.5,
      levels: 3,
      color: pick(0).wall,
      roofColor: pick(0).roof,
      roofType: 'flat',
      center: { x: -12, y: -15 },
      hasAwning: true,
      awningColor: pick(0).awning,
    },
    {
      id: 'proc-b2',
      polygon: [
        { x: 6, y: -24 },
        { x: 22, y: -24 },
        { x: 22, y: -10 },
        { x: 6, y: -10 },
      ],
      height: 9.2,
      levels: 2,
      color: pick(1).wall,
      roofColor: pick(1).roof,
      roofType: 'pitched',
      center: { x: 14, y: -17 },
      hasAwning: true,
      awningColor: pick(1).awning,
    },
    {
      id: 'proc-b3',
      polygon: [
        { x: -26, y: 6 },
        { x: -10, y: 6 },
        { x: -10, y: 20 },
        { x: -26, y: 20 },
      ],
      height: 8.4,
      levels: 2,
      color: pick(2).wall,
      roofColor: pick(2).roof,
      roofType: 'flat',
      center: { x: -18, y: 13 },
      hasAwning: false,
    },
    {
      id: 'proc-b4',
      polygon: [
        { x: 12, y: 8 },
        { x: 26, y: 8 },
        { x: 26, y: 22 },
        { x: 12, y: 22 },
      ],
      height: 10.5,
      levels: 3,
      color: pick(3).wall,
      roofColor: pick(3).roof,
      roofType: 'flat',
      center: { x: 19, y: 15 },
      hasAwning: true,
      awningColor: pick(3).awning,
    },
  ];

  const paths: DioramaPath[] = [
    {
      id: 'proc-road-h',
      points: [
        { x: -48, y: 0 },
        { x: 48, y: 0 },
      ],
      width: 6.2,
      kind: 'road',
    },
    {
      id: 'proc-road-v',
      points: [
        { x: 0, y: -48 },
        { x: 0, y: 48 },
      ],
      width: 5.8,
      kind: 'road',
    },
  ];

  const areas: DioramaArea[] = [
    {
      id: 'proc-park',
      kind: 'green',
      polygon: [
        { x: -8, y: 8 },
        { x: 8, y: 8 },
        { x: 8, y: 34 },
        { x: -8, y: 34 },
      ],
    },
    {
      id: 'proc-pond',
      kind: 'water',
      polygon: [
        { x: -4, y: 16 },
        { x: 5, y: 15 },
        { x: 6, y: 24 },
        { x: -3, y: 25 },
      ],
    },
  ];

  const trees: DioramaTree[] = [
    { id: 'pt-1', x: -34, y: -12, scale: 1.05, kind: 'round' },
    { id: 'pt-2', x: 32, y: -14, scale: 0.95, kind: 'pine' },
    { id: 'pt-3', x: -34, y: 18, scale: 0.9, kind: 'round' },
    { id: 'pt-4', x: 34, y: 16, scale: 1.0, kind: 'pine' },
    { id: 'pt-5', x: -12, y: 32, scale: 0.85, kind: 'round' },
    { id: 'pt-6', x: 12, y: 30, scale: 0.9, kind: 'round' },
    { id: 'pt-7', x: 0, y: -32, scale: 0.8 + rand() * 0.25, kind: 'round' },
  ];

  return {
    centerLat: lat,
    centerLon: lon,
    radiusMeters,
    fetchedAt: Date.now(),
    isProceduralFallback: true,
    sceneMode: 'stylized',
    buildings,
    paths,
    areas,
    trees,
  };
}

function addBuildingFromPolygon(
  buildings: DioramaBuilding[],
  id: string,
  pts: Point2D[],
  tags: Record<string, string>,
  numericId: number,
  radiusMeters: number,
) {
  const cleanPts =
    pts.length > 3 &&
    Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.2
      ? pts.slice(0, -1)
      : pts;
  if (cleanPts.length < 3) return;

  const center = polygonCenter(cleanPts);
  if (Math.hypot(center.x, center.y) > radiusMeters + 16) return;

  const parsedHeight = Number(String(tags.height ?? '').replace(/[^\d.]/g, ''));
  const hasParsedHeight = Number.isFinite(parsedHeight) && parsedHeight > 2;
  const levels =
    Number(tags['building:levels']) ||
    (hasParsedHeight ? Math.max(1, Math.min(8, Math.round(parsedHeight / 4.5))) : tags.building === 'house' ? 2 : 3);
  const height = hasParsedHeight
    ? Math.min(95, parsedHeight)
    : Math.min(26, Math.max(5.5, levels * 3.1));
  const palette = BUILDING_PALETTES[Math.abs(numericId) % BUILDING_PALETTES.length];
  const rawColour = tags['building:colour']?.trim();
  const wallColor = rawColour && /^#[0-9a-fA-F]{6}$/.test(rawColour) ? rawColour : palette.wall;

  const roofShape = tags['roof:shape'] ?? '';
  let roofType: DioramaBuilding['roofType'] = 'flat';
  if (tags.man_made === 'tower' && height > 28) {
    roofType = 'tower';
  } else if (
    tags.building === 'church' ||
    tags.man_made === 'tower' ||
    tags['tower:type'] === 'bell_tower' ||
    roofShape === 'pyramidal'
  ) {
    roofType = 'spire';
  } else if (
    roofShape === 'dome' ||
    roofShape === 'onion' ||
    tags.building === 'cathedral' ||
    tags.amenity === 'theatre'
  ) {
    roofType = 'dome';
  } else if (roofShape === 'gabled' || roofShape === 'hipped' || (!hasParsedHeight && levels <= 2)) {
    roofType = 'pitched';
  }

  const hasClock = Boolean(
    tags.amenity === 'clock' || tags['tower:type'] === 'clock' || tags.building === 'church',
  );

  const hasAwning =
    height <= 24 &&
    Boolean(
      tags.shop ||
        tags.amenity ||
        tags.building === 'commercial' ||
        tags.building === 'retail' ||
        numericId % 3 === 0,
    );

  buildings.push({
    id,
    polygon: cleanPts,
    height,
    levels,
    color: wallColor,
    roofColor: palette.roof,
    roofType,
    center,
    hasAwning,
    awningColor: palette.awning,
    hasClock,
  });
}

function stitchSegments(segments: Point2D[][]): Point2D[][] {
  const closed: Point2D[][] = [];
  const open: Point2D[][] = [];
  const near = (a: Point2D, b: Point2D) => Math.hypot(a.x - b.x, a.y - b.y) < 0.5;

  for (const seg of segments) {
    if (seg.length < 2) continue;
    if (seg.length > 3 && near(seg[0], seg[seg.length - 1])) {
      closed.push(seg);
    } else {
      open.push([...seg]);
    }
  }

  while (open.length > 0) {
    const chain = open.shift()!;
    let merged = true;
    while (merged && !near(chain[0], chain[chain.length - 1])) {
      merged = false;
      for (let i = 0; i < open.length; i++) {
        const cand = open[i];
        if (near(chain[chain.length - 1], cand[0])) {
          chain.push(...cand.slice(1));
          open.splice(i, 1);
          merged = true;
          break;
        }
        if (near(chain[chain.length - 1], cand[cand.length - 1])) {
          chain.push(...[...cand].reverse().slice(1));
          open.splice(i, 1);
          merged = true;
          break;
        }
      }
    }
    if (chain.length >= 3) closed.push(chain);
  }

  return closed;
}

function parseOsmElements(
  elements: OsmElement[],
  centerLat: number,
  centerLon: number,
  radiusMeters: number,
): MicroMapScene | null {
  const nodeMap = new Map<number, { lat: number; lon: number }>();
  for (const el of elements) {
    if (el.type === 'node' && el.lat != null && el.lon != null) {
      nodeMap.set(el.id, { lat: el.lat, lon: el.lon });
    }
  }

  const wayMap = new Map<number, Point2D[]>();
  const buildings: DioramaBuilding[] = [];
  const paths: DioramaPath[] = [];
  const areas: DioramaArea[] = [];
  const trees: DioramaTree[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};

    if (el.type === 'node' && tags.natural === 'tree' && el.lat != null && el.lon != null) {
      const pt = toLocalMeters(el.lat, el.lon, centerLat, centerLon);
      if (Math.hypot(pt.x, pt.y) <= radiusMeters - 2) {
        trees.push({
          id: `t-${el.id}`,
          x: pt.x,
          y: pt.y,
          scale: 0.9 + (el.id % 5) * 0.08,
          kind: el.id % 3 === 0 ? 'pine' : 'round',
        });
      }
      continue;
    }

    if (el.type !== 'way') continue;

    let rawCoords: Array<{ lat: number; lon: number }> = [];
    if (el.geometry && el.geometry.length >= 2) {
      rawCoords = el.geometry;
    } else if (el.nodes && el.nodes.length >= 2) {
      for (const nid of el.nodes) {
        const n = nodeMap.get(nid);
        if (n) rawCoords.push(n);
      }
    }
    if (rawCoords.length < 2) continue;

    const pts = rawCoords.map((g) => toLocalMeters(g.lat, g.lon, centerLat, centerLon));
    wayMap.set(el.id, pts);

    if (tags.building || tags['building:part']) {
      addBuildingFromPolygon(buildings, `b-${el.id}`, pts, tags, el.id, radiusMeters);
    } else if (tags.highway) {
      const isFoot = ['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'service'].includes(
        tags.highway,
      );
      if (pts.every((p) => Math.hypot(p.x, p.y) > radiusMeters + 20)) continue;
      paths.push({
        id: `r-${el.id}`,
        points: pts,
        width: isFoot ? 2.6 : 5.6,
        kind: isFoot ? 'footpath' : 'road',
      });
    } else if (tags.waterway) {
      if (pts.every((p) => Math.hypot(p.x, p.y) > radiusMeters + 20)) continue;
      paths.push({
        id: `w-${el.id}`,
        points: pts,
        width: 5.5,
        kind: 'waterway',
      });
    } else if (tags.natural === 'water') {
      if (pts.every((p) => Math.hypot(p.x, p.y) > radiusMeters + 20)) continue;
      areas.push({ id: `aw-${el.id}`, polygon: pts, kind: 'water' });
    } else if (
      tags.landuse === 'grass' ||
      tags.landuse === 'forest' ||
      tags.landuse === 'meadow' ||
      tags.landuse === 'park' ||
      tags.leisure === 'park' ||
      tags.leisure === 'garden' ||
      tags.natural === 'wood'
    ) {
      if (pts.every((p) => Math.hypot(p.x, p.y) > radiusMeters + 20)) continue;
      areas.push({ id: `ag-${el.id}`, polygon: pts, kind: 'green' });
    }
  }

  // Resolve multipolygon building relations (e.g., Palatul Parlamentului, Colosseum)
  for (const el of elements) {
    if (el.type !== 'relation' || !el.members) continue;
    const tags = el.tags ?? {};
    if (!tags.building && !tags['building:part']) continue;

    const outerSegments: Point2D[][] = [];
    for (const m of el.members) {
      if (m.type === 'way' && (m.role === 'outer' || m.role === '')) {
        const seg = wayMap.get(m.ref);
        if (seg) outerSegments.push(seg);
      }
    }
    const rings = stitchSegments(outerSegments);
    rings.forEach((ring, idx) => {
      addBuildingFromPolygon(buildings, `rel-${el.id}-${idx}`, ring, tags, el.id + idx, radiusMeters);
    });
  }

  if (buildings.length === 0 && paths.length === 0 && areas.length === 0) {
    return null;
  }

  if (trees.length === 0 && areas.length > 0) {
    areas
      .filter((a) => a.kind === 'green')
      .slice(0, 5)
      .forEach((a, idx) => {
        const c = polygonCenter(a.polygon);
        if (Math.hypot(c.x, c.y) <= radiusMeters - 4) {
          trees.push({
            id: `auto-t-${idx}`,
            x: c.x,
            y: c.y,
            scale: 1,
            kind: idx % 2 === 0 ? 'round' : 'pine',
          });
        }
      });
  }

  return {
    centerLat,
    centerLon,
    radiusMeters,
    fetchedAt: Date.now(),
    isProceduralFallback: false,
    sceneMode: 'osm-50m',
    buildings,
    paths,
    areas,
    trees,
  };
}

export async function fetchMicroMapScene(
  lat: number,
  lon: number,
  options?: { location?: LocationItem },
): Promise<MicroMapScene> {
  const landmark =
    options?.location && !options.location.isAccurateLocation
      ? findCityLandmark(options.location)
      : null;

  const targetLat = landmark ? landmark.lat : lat;
  const targetLon = landmark ? landmark.lon : lon;
  const displayRadius = landmark ? landmark.radiusMeters : 50;
  const fetchRadius = Math.min(260, displayRadius + 15);
  const sceneMode: MicroMapScene['sceneMode'] = landmark ? 'landmark' : 'osm-50m';

  const cached = await getCachedScene(targetLat, targetLon, displayRadius);
  if (cached && !cached.isProceduralFallback) {
    return {
      ...cached,
      sceneMode,
      landmarkName: landmark?.landmarkName,
      landmarkNameRo: landmark?.landmarkNameRo,
    };
  }

  let elements: OsmElement[] | null = null;

  // 1. Try Cloudflare Worker / Vite dev edge proxy
  try {
    const res = await fetch(
      `/api/overpass?lat=${targetLat.toFixed(4)}&lon=${targetLon.toFixed(4)}&radius=${fetchRadius}`,
    );
    if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
      const json = (await res.json()) as { elements?: OsmElement[] };
      if (json.elements) elements = json.elements;
    }
  } catch {
    // Fallback below
  }

  // 2. Direct official OSM 0.6 map.json fallback
  if (!elements) {
    try {
      const dLat = fetchRadius / 110_540;
      const dLon = fetchRadius / (111_320 * Math.max(0.2, Math.cos((targetLat * Math.PI) / 180)));
      const bbox = `${(targetLon - dLon).toFixed(6)},${(targetLat - dLat).toFixed(6)},${(targetLon + dLon).toFixed(6)},${(targetLat + dLat).toFixed(6)}`;
      const res = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${bbox}`, {
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = (await res.json()) as { elements?: OsmElement[] };
        if (json.elements) elements = json.elements;
      }
    } catch {
      // Fall back to procedural scene
    }
  }

  const parsed = elements ? parseOsmElements(elements, targetLat, targetLon, displayRadius) : null;
  if (parsed && landmark?.landmarkName === 'Eiffel Tower') {
    // Replace raw OSM Eiffel Tower building:part bunkers with a crisp 2.5D Eiffel Tower silhouette
    // while keeping all real Champ de Mars paths, gardens, ponds, and trees around it.
    parsed.buildings = parsed.buildings.filter((b) => Math.hypot(b.center.x, b.center.y) > 75);
    parsed.buildings.push({
      id: 'eiffel-tower-landmark',
      polygon: [
        { x: -16, y: -16 },
        { x: 16, y: -16 },
        { x: 16, y: 16 },
        { x: -16, y: 16 },
      ],
      height: 68,
      levels: 3,
      color: '#8C7A6B',
      roofColor: '#6E5F53',
      roofType: 'eiffel',
      center: { x: 0, y: 0 },
      hasAwning: false,
    });
  }
  const scene: MicroMapScene = parsed
    ? {
        ...parsed,
        sceneMode,
        landmarkName: landmark?.landmarkName,
        landmarkNameRo: landmark?.landmarkNameRo,
      }
    : buildProceduralScene(targetLat, targetLon, displayRadius);

  // Never persist procedural fallback or 0-building scenes to IndexedDB
  if (!scene.isProceduralFallback && scene.buildings.length > 0) {
    await setCachedScene(scene);
  }
  return scene;
}
