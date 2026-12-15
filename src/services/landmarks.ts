import type { LocationItem } from '../types/weather';

export interface CityLandmark {
  landmarkName: string;
  landmarkNameRo: string;
  lat: number;
  lon: number;
  radiusMeters: number;
}

interface LandmarkEntry extends CityLandmark {
  names: string[];
  cityLat: number;
  cityLon: number;
}

const LANDMARKS: LandmarkEntry[] = [
  {
    names: ['bucharest', 'bucuresti', 'bucurești'],
    cityLat: 44.4323,
    cityLon: 26.1014,
    landmarkName: 'Palace of the Parliament',
    landmarkNameRo: 'Palatul Parlamentului',
    lat: 44.4275,
    lon: 26.0874,
    radiusMeters: 210,
  },
  {
    names: ['brasov', 'brașov'],
    cityLat: 45.6427,
    cityLon: 25.5887,
    landmarkName: 'Black Church & Council Square',
    landmarkNameRo: 'Biserica Neagră și Piața Sfatului',
    lat: 45.641,
    lon: 25.588,
    radiusMeters: 80,
  },
  {
    names: ['cluj-napoca', 'cluj napoca', 'cluj'],
    cityLat: 46.7712,
    cityLon: 23.6236,
    landmarkName: "St. Michael's Church",
    landmarkNameRo: 'Biserica Sf. Mihail',
    lat: 46.7699,
    lon: 23.5899,
    radiusMeters: 80,
  },
  {
    names: ['timisoara', 'timișoara'],
    cityLat: 45.7489,
    cityLon: 21.2087,
    landmarkName: 'Metropolitan Cathedral',
    landmarkNameRo: 'Catedrala Mitropolitană',
    lat: 45.7506,
    lon: 21.2244,
    radiusMeters: 80,
  },
  {
    names: ['iasi', 'iași'],
    cityLat: 47.1585,
    cityLon: 27.6014,
    landmarkName: 'Palace of Culture',
    landmarkNameRo: 'Palatul Culturii',
    lat: 47.1574,
    lon: 27.5869,
    radiusMeters: 95,
  },
  {
    names: ['constanta', 'constanța'],
    cityLat: 44.1598,
    cityLon: 28.6348,
    landmarkName: 'Constanța Casino',
    landmarkNameRo: 'Cazinoul din Constanța',
    lat: 44.1706,
    lon: 28.6635,
    radiusMeters: 75,
  },
  {
    names: ['sibiu'],
    cityLat: 45.7983,
    cityLon: 24.1256,
    landmarkName: 'Council Tower & Big Square',
    landmarkNameRo: 'Turnul Sfatului și Piața Mare',
    lat: 45.7975,
    lon: 24.152,
    radiusMeters: 70,
  },
  {
    names: ['oradea'],
    cityLat: 47.0465,
    cityLon: 21.9189,
    landmarkName: 'Black Eagle Palace',
    landmarkNameRo: 'Palatul Vulturul Negru',
    lat: 47.0558,
    lon: 21.9286,
    radiusMeters: 75,
  },
  {
    names: ['paris'],
    cityLat: 48.8566,
    cityLon: 2.3522,
    landmarkName: 'Eiffel Tower',
    landmarkNameRo: 'Turnul Eiffel',
    lat: 48.8584,
    lon: 2.2945,
    radiusMeters: 100,
  },
  {
    names: ['london'],
    cityLat: 51.5074,
    cityLon: -0.1278,
    landmarkName: 'Big Ben & Westminster',
    landmarkNameRo: 'Big Ben și Westminster',
    lat: 51.5007,
    lon: -0.1246,
    radiusMeters: 90,
  },
  {
    names: ['rome', 'roma'],
    cityLat: 41.9028,
    cityLon: 12.4964,
    landmarkName: 'Colosseum',
    landmarkNameRo: 'Colosseum',
    lat: 41.8902,
    lon: 12.4922,
    radiusMeters: 115,
  },
  {
    names: ['vienna', 'wien'],
    cityLat: 48.2082,
    cityLon: 16.3738,
    landmarkName: "St. Stephen's Cathedral",
    landmarkNameRo: 'Catedrala Sf. Ștefan',
    lat: 48.2085,
    lon: 16.3731,
    radiusMeters: 85,
  },
  {
    names: ['new york', 'nyc'],
    cityLat: 40.7128,
    cityLon: -74.006,
    landmarkName: 'Empire State Building',
    landmarkNameRo: 'Empire State Building',
    lat: 40.7484,
    lon: -73.9857,
    radiusMeters: 90,
  },
];

function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function approxDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * 110.54;
  const dLon = (lon2 - lon1) * 111.32 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

export function findCityLandmark(location: LocationItem): CityLandmark | null {
  const norm = normalizeName(location.name);
  for (const lm of LANDMARKS) {
    if (lm.names.some((n) => normalizeName(n) === norm)) {
      return {
        landmarkName: lm.landmarkName,
        landmarkNameRo: lm.landmarkNameRo,
        lat: lm.lat,
        lon: lm.lon,
        radiusMeters: lm.radiusMeters,
      };
    }
    if (approxDistanceKm(location.lat, location.lon, lm.cityLat, lm.cityLon) <= 25) {
      return {
        landmarkName: lm.landmarkName,
        landmarkNameRo: lm.landmarkNameRo,
        lat: lm.lat,
        lon: lm.lon,
        radiusMeters: lm.radiusMeters,
      };
    }
  }
  return null;
}
