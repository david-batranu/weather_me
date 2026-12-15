export type WeatherCategory =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunderstorm';

export interface WeatherCodeInfo {
  code: number;
  label: string;
  category: WeatherCategory;
}

export interface LocationItem {
  id: string;
  name: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
  timezone?: string;
  isCurrentLocation?: boolean;
  accuracyMeters?: number;
  isAccurateLocation?: boolean;
}

export interface CurrentConditions {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  precipitation: number;
  cloudCover: number;
  pressure?: number;
  uvIndex?: number;
  isDay: boolean;
  weatherCode: number;
}

export type ForecastIndex = 'temp' | 'rain' | 'wind' | 'uv' | 'humidity' | 'aqi';

export interface HourlyPoint {
  time: string;
  temperature: number;
  precipitationProbability: number;
  precipitation: number;
  windSpeed: number;
  windDirection?: number;
  humidity?: number;
  uvIndex?: number;
  weatherCode: number;
  isDay: boolean;
}

export interface DailyPoint {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationSum: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
  uvIndexMax?: number;
  humidityMean?: number;
  sunrise?: string;
  sunset?: string;
  weatherCode: number;
}

export type SourceId =
  | 'ecmwf_ifs025'
  | 'icon_seamless'
  | 'meteofrance_seamless'
  | 'gfs_seamless'
  | 'met_no'
  | 'nws';

export interface SourceForecast {
  sourceId: SourceId;
  sourceName: string;
  fetchedAt: number;
  timezone: string;
  current: CurrentConditions;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
}

export interface AggregatedDailyPoint extends DailyPoint {
  tempMaxSpread: { min: number; max: number };
  tempMinSpread: { min: number; max: number };
}

export interface AggregatedForecast {
  locationId: string;
  fetchedAt: number;
  timezone: string;
  sources: SourceForecast[];
  current: CurrentConditions;
  hourly: HourlyPoint[];
  daily: AggregatedDailyPoint[];
  agreement: 'high' | 'medium' | 'low';
  tempSpread: { min: number; max: number };
}

export type PollenType = 'ragweed' | 'grass' | 'birch' | 'alder' | 'mugwort' | 'olive';

export interface AirQualityHourlyPoint {
  time: string;
  europeanAqi: number | null;
  usAqi: number | null;
  ozone: number | null;
  pm25: number | null;
  pm10: number | null;
  no2?: number | null;
  uvIndex: number | null;
}

export interface AirQualityData {
  fetchedAt: number;
  current: {
    europeanAqi: number | null;
    usAqi: number | null;
    pm25: number | null;
    pm10: number | null;
    ozone: number | null;
    no2: number | null;
    so2: number | null;
    co: number | null;
    uvIndex: number | null;
    pollen: Record<PollenType, number | null>;
  };
  hourly: AirQualityHourlyPoint[];
}

export interface Point2D {
  x: number;
  y: number;
}

export interface DioramaBuilding {
  id: string;
  polygon: Point2D[];
  height: number;
  levels: number;
  color: string;
  roofColor: string;
  roofType: 'flat' | 'pitched' | 'dome' | 'spire' | 'tower' | 'eiffel';
  center: Point2D;
  hasAwning?: boolean;
  awningColor?: string;
  hasClock?: boolean;
}

export interface DioramaPath {
  id: string;
  points: Point2D[];
  width: number;
  kind: 'road' | 'footpath' | 'waterway';
}

export interface DioramaArea {
  id: string;
  polygon: Point2D[];
  kind: 'water' | 'green';
}

export interface DioramaTree {
  id: string;
  x: number;
  y: number;
  scale: number;
  kind: 'round' | 'pine';
}

export interface MicroMapScene {
  centerLat: number;
  centerLon: number;
  radiusMeters: number;
  fetchedAt: number;
  isProceduralFallback: boolean;
  sceneMode?: 'osm-50m' | 'landmark' | 'stylized';
  landmarkName?: string;
  landmarkNameRo?: string;
  buildings: DioramaBuilding[];
  paths: DioramaPath[];
  areas: DioramaArea[];
  trees: DioramaTree[];
}

export interface UserSettings {
  design: 'classic' | 'lcars';
  theme: 'system' | 'light' | 'dark';
  language: 'en' | 'ro';
  tempUnit: 'C' | 'F';
  windUnit: 'kmh' | 'mph';
  aqiScale: 'eu' | 'us';
  ecoMode: boolean;
  enabledSources: Record<SourceId, boolean>;
}
