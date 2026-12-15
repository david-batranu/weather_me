import { useCallback, useEffect, useState } from 'react';
import {
  CloudSun,
  GitCompareArrows,
  MapPin,
  Moon,
  Navigation,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Wind,
} from 'lucide-react';
import type {
  AggregatedForecast,
  AirQualityData,
  ForecastIndex,
  LocationItem,
  MicroMapScene,
  UserSettings,
} from './types/weather';
import {
  DEFAULT_LOCATIONS,
  dedupeLocations,
  getCachedAirQuality,
  getCachedForecast,
  getDefaultSettings,
  loadActiveLocationId,
  loadHasPickedLocation,
  loadLocations,
  loadSettings,
  saveActiveLocationId,
  saveHasPickedLocation,
  saveLocations,
  saveSettings,
  setCachedAirQuality,
  setCachedForecast,
} from './services/storage';
import { fetchAggregatedForecast } from './services/aggregator';
import { fetchAirQuality } from './services/providers/airQuality';
import { fetchMicroMapScene } from './services/overpass';
import { resolveCurrentLocationItem } from './services/geolocation';
import { getWeatherInfo } from './services/providers/wmo';
import { getStrings, localizeCityName } from './i18n/translations';
import { IsometricDiorama } from './components/diorama/IsometricDiorama';
import { CurrentHero } from './components/weather/CurrentHero';
import { HourlyStrip } from './components/weather/HourlyStrip';
import { AirQualityCard } from './components/weather/AirQualityCard';
import { TenDayList } from './components/weather/TenDayList';
import { CompareView } from './components/compare/CompareView';
import { LocationDrawer } from './components/locations/LocationDrawer';
import { SettingsModal } from './components/settings/SettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function pickDistinctCompareIds(locs: LocationItem[]): string[] {
  if (locs.length === 0) return [];
  const first = locs[0];
  const distKm = (a: LocationItem, b: LocationItem) => {
    const dLat = (b.lat - a.lat) * 110.54;
    const dLon = (b.lon - a.lon) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
    return Math.hypot(dLat, dLon);
  };
  const second = locs.slice(1).find((l) => distKm(first, l) > 15) ?? locs[1];
  return second ? [first.id, second.id] : [first.id];
}

export function App() {
  const [locations, setLocations] = useState<LocationItem[]>(DEFAULT_LOCATIONS);
  const [activeId, setActiveId] = useState<string>(DEFAULT_LOCATIONS[0].id);
  const [settings, setSettings] = useState<UserSettings>(getDefaultSettings);
  const [tab, setTab] = useState<'weather' | 'compare'>('weather');

  const [forecasts, setForecasts] = useState<Record<string, AggregatedForecast>>({});
  const [airQualities, setAirQualities] = useState<Record<string, AirQualityData | null>>({});
  const [scenes, setScenes] = useState<Record<string, MicroMapScene>>({});
  const [loadingIds, setLoadingIds] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([
    DEFAULT_LOCATIONS[0].id,
    DEFAULT_LOCATIONS[1].id,
  ]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGpsBanner, setShowGpsBanner] = useState(false);
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;
  const resolvedSettings: UserSettings = { ...settings, theme: resolvedTheme };

  // Hydrate locations & settings from IndexedDB, and auto-detect real location on first visit
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [locs, savedActive, savedSettings, hasPicked] = await Promise.all([
        loadLocations(),
        loadActiveLocationId(),
        loadSettings(),
        loadHasPickedLocation(),
      ]);
      if (cancelled) return;
      setLocations(locs);
      setSettings(savedSettings);
      const validActive = locs.find((l) => l.id === savedActive)?.id ?? locs[0].id;
      setActiveId(validActive);
      setCompareIds(pickDistinctCompareIds(locs));

      const hasGpsSaved = locs.some((l) => l.id === 'current-gps');
      if (!hasPicked && !hasGpsSaved) {
        setGpsDetecting(true);
        try {
          const gpsLoc = await resolveCurrentLocationItem(savedSettings.language);
          if (cancelled) return;
          const next = dedupeLocations([gpsLoc, ...locs.filter((l) => l.id !== 'current-gps')]);
          setLocations(next);
          setActiveId(gpsLoc.id);
          setCompareIds(pickDistinctCompareIds(next));
          void saveLocations(next);
          void saveActiveLocationId(gpsLoc.id);
          void saveHasPickedLocation();
        } catch {
          if (!cancelled) setShowGpsBanner(true);
        } finally {
          if (!cancelled) setGpsDetecting(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync document data-theme, data-design, lang & browser theme-color meta tag
  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.design = settings.design;
    document.documentElement.lang = settings.language;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        settings.design === 'lcars' ? '#060A10' : resolvedTheme === 'dark' ? '#131922' : '#EBF0F3',
      );
    }
  }, [resolvedTheme, settings.design, settings.language]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const loadWeatherForLocation = useCallback(
    async (loc: LocationItem, force = false, includeScene = false) => {
      setLoadingIds((prev) => ({ ...prev, [loc.id]: true }));
      setErrorMsg(null);

      try {
        const [cachedFc, cachedAq] = await Promise.all([
          getCachedForecast(loc.id),
          getCachedAirQuality(loc.id),
        ]);

        if (cachedFc) {
          setForecasts((prev) => ({ ...prev, [loc.id]: cachedFc.data }));
        }
        if (cachedAq) {
          setAirQualities((prev) => ({ ...prev, [loc.id]: cachedAq.data }));
        }

        const tasks: Array<Promise<void>> = [];

        if (force || !cachedFc || cachedFc.stale) {
          tasks.push(
            fetchAggregatedForecast(loc, settings.enabledSources).then(async (fc) => {
              setForecasts((prev) => ({ ...prev, [loc.id]: fc }));
              await setCachedForecast(loc.id, fc);
            }),
          );
        }

        if (force || !cachedAq || cachedAq.stale) {
          tasks.push(
            fetchAirQuality(loc.lat, loc.lon)
              .then(async (aq) => {
                setAirQualities((prev) => ({ ...prev, [loc.id]: aq }));
                await setCachedAirQuality(loc.id, aq);
              })
              .catch(() => {
                // Air quality is optional
              }),
          );
        }

        if (includeScene && (force || !scenes[loc.id])) {
          tasks.push(
            fetchMicroMapScene(loc.lat, loc.lon, { location: loc }).then((scene) => {
              setScenes((prev) => ({ ...prev, [loc.id]: scene }));
            }),
          );
        }

        await Promise.all(tasks);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load weather');
      } finally {
        setLoadingIds((prev) => ({ ...prev, [loc.id]: false }));
      }
    },
    [settings.enabledSources, scenes],
  );

  const activeLocation = locations.find((l) => l.id === activeId) ?? locations[0];

  useEffect(() => {
    if (activeLocation) {
      void loadWeatherForLocation(activeLocation, false, true);
    }
  }, [activeLocation, loadWeatherForLocation]);

  useEffect(() => {
    if (tab !== 'compare') return;
    for (const id of compareIds) {
      const loc = locations.find((l) => l.id === id);
      if (loc && !forecasts[id] && !loadingIds[id]) {
        void loadWeatherForLocation(loc, false, false);
      }
    }
  }, [tab, compareIds, locations, forecasts, loadingIds, loadWeatherForLocation]);

  const handleSelectLocation = (id: string) => {
    setActiveId(id);
    setShowGpsBanner(false);
    void saveActiveLocationId(id);
    void saveHasPickedLocation();
  };

  const handleAddLocation = (loc: LocationItem) => {
    const next = dedupeLocations([loc, ...locations]);
    setLocations(next);
    void saveLocations(next);
    const kept = next.find((l) => l.id === loc.id) ?? next[0];
    handleSelectLocation(kept.id);
  };

  const handleRemoveLocation = (id: string) => {
    const next = locations.filter((l) => l.id !== id);
    if (next.length === 0) return;
    setLocations(next);
    void saveLocations(next);
    setCompareIds((prev) => prev.filter((cid) => cid !== id));
    if (activeId === id) {
      handleSelectLocation(next[0].id);
    }
  };

  const handleUseGps = async () => {
    setGpsDetecting(true);
    setErrorMsg(null);
    try {
      const gpsLoc = await resolveCurrentLocationItem(settings.language);
      const filtered = locations.filter((l) => l.id !== 'current-gps');
      const next = dedupeLocations([gpsLoc, ...filtered]);
      setLocations(next);
      setCompareIds(pickDistinctCompareIds(next));
      setShowGpsBanner(false);
      setScenes((prev) => {
        const copy = { ...prev };
        delete copy[gpsLoc.id];
        return copy;
      });
      void saveLocations(next);
      handleSelectLocation(gpsLoc.id);
    } finally {
      setGpsDetecting(false);
    }
  };

  const handleToggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleSettingsChange = (next: UserSettings) => {
    setSettings(next);
    void saveSettings(next);
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const activeForecast = forecasts[activeLocation.id];
  const activeAq = airQualities[activeLocation.id] ?? null;
  const activeScene = scenes[activeLocation.id] ?? null;
  const isActiveLoading = Boolean(loadingIds[activeLocation.id]);

  const [activeBottomNav, setActiveBottomNav] = useState<'weather' | 'compare' | 'air'>('weather');
  const [hourlyIndex, setHourlyIndex] = useState<ForecastIndex>('temp');

  const handleSelectHeroIndex = (idx: ForecastIndex) => {
    setHourlyIndex(idx);
    document.getElementById('hourly-forecast-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBottomNav = (dest: 'weather' | 'compare' | 'air') => {
    setActiveBottomNav(dest);
    if (dest === 'compare') {
      setTab('compare');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (dest === 'air') {
      setTab('weather');
      setTimeout(() => {
        document.getElementById('air-quality-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      setTab('weather');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const str = getStrings(settings.language);
  const activeCityName = localizeCityName(activeLocation.name, settings.language);
  const statusTag = activeForecast
    ? `${
        resolvedTheme === 'dark'
          ? settings.language === 'ro'
            ? 'NOAPTE'
            : 'NIGHT'
          : settings.ecoMode
            ? 'STATIC'
            : 'LIVE'
      } · ${getWeatherInfo(activeForecast.current.weatherCode, settings.language).label.toUpperCase()}`
    : settings.language === 'ro'
      ? 'SE ÎNCARCĂ'
      : 'LOADING';

  const latStr = `${Math.abs(activeLocation.lat).toFixed(4)}° ${activeLocation.lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(activeLocation.lon).toFixed(4)}° ${activeLocation.lon >= 0 ? 'E' : 'W'}`;

  return (
    <div className="iso-paper-bg min-h-screen pb-24 text-[var(--text-primary)] md:pb-12">
      {/* Single-Row Mobile Header, Rich Desktop Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[var(--border-ink)] bg-[var(--bg-card)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {settings.design === 'lcars' && (
              <span className="hidden h-6 w-2.5 shrink-0 rounded-r-full bg-[#FF9933] sm:inline-block" />
            )}
            <span
              className={`hidden text-base font-extrabold tracking-tight text-[var(--text-primary)] sm:inline ${
                settings.design === 'lcars' ? 'lcars-heading text-[#77B5FE]' : ''
              }`}
            >
              {settings.design === 'lcars' ? 'WEATHER ME // LCARS' : 'Weather Me'}
            </span>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card)] md:flex-initial"
            >
              <span className="flex min-w-0 items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <span className="truncate">{activeCityName}</span>
              </span>
              <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
            </button>

            <button
              type="button"
              onClick={() => void handleUseGps().catch((e) => setErrorMsg(e.message))}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]"
              title="Use current GPS location"
              aria-label="Use current GPS location"
            >
              <Navigation
                className={`h-4 w-4 ${gpsDetecting ? 'animate-pulse text-[var(--accent-primary)]' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => void loadWeatherForLocation(activeLocation, true, true)}
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] md:inline-flex"
              title="Refresh forecast"
              aria-label="Refresh forecast"
            >
              <RefreshCw
                className={`h-4 w-4 ${isActiveLoading ? 'animate-spin text-[var(--accent-primary)]' : ''}`}
              />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {settings.design !== 'lcars' && (
              <>
                {/* Compact Sun/Moon Theme Toggle on Mobile */}
                <button
                  type="button"
                  onClick={() =>
                    handleSettingsChange({
                      ...settings,
                      theme: resolvedTheme === 'light' ? 'dark' : 'light',
                    })
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] md:hidden"
                  aria-label="Toggle Light/Dark theme"
                  title="Toggle Light/Dark theme"
                >
                  {resolvedTheme === 'light' ? (
                    <Moon className="h-4 w-4" />
                  ) : (
                    <Sun className="h-4 w-4 text-[var(--accent-warm)]" />
                  )}
                </button>

                {/* Full Auto / Light / Dark Theme Toggle on Desktop */}
                <div className="hidden overflow-hidden rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] text-xs md:flex">
                  <button
                    type="button"
                    onClick={() => handleSettingsChange({ ...settings, theme: 'system' })}
                    className={`px-2.5 py-1.5 font-bold transition ${
                      settings.theme === 'system'
                        ? 'bg-[var(--border-ink)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                    aria-label="Auto system theme"
                  >
                    {str.auto}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSettingsChange({ ...settings, theme: 'light' })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-bold transition ${
                      settings.theme === 'light'
                        ? 'bg-[var(--accent-warm)] text-[#2B2D31]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                    aria-label="Light mode"
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>{str.light}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSettingsChange({ ...settings, theme: 'dark' })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-bold transition ${
                      settings.theme === 'dark'
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                    aria-label="Dark mode"
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>{str.dark}</span>
                  </button>
                </div>
              </>
            )}

            {/* Desktop Weather / Compare Tabs */}
            <div className="hidden overflow-hidden rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] text-xs md:flex">
              <button
                type="button"
                onClick={() => handleBottomNav('weather')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 font-bold transition ${
                  tab === 'weather'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>{str.weather}</span>
              </button>
              <button
                type="button"
                onClick={() => handleBottomNav('compare')}
                className={`inline-flex items-center gap-1.5 border-l-[1.5px] border-[var(--border-ink)] px-3 py-2 font-bold transition ${
                  tab === 'compare'
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>{str.compare}</span>
              </button>
            </div>

            <span className="hidden items-center gap-1 rounded-md border-[1.5px] border-[var(--border-ink)] bg-[var(--accent-primary)] px-2.5 py-1 font-mono text-[10px] font-bold text-white lg:inline-flex">
              {statusTag}
              {resolvedTheme === 'dark' && <Moon className="h-2.5 w-2.5" />}
            </span>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] md:inline-flex"
              aria-label="Open settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-4">
        {showGpsBanner && (
          <div className="card-ink flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">
              {str.showingBanner(activeCityName)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleUseGps().catch((e) => setErrorMsg(e.message))}
                className="btn-primary-ink inline-flex items-center gap-1 px-3 py-1 font-bold"
              >
                <Navigation className="h-3 w-3" />
                {str.useMyLocation}
              </button>
              <button
                type="button"
                onClick={() => setShowGpsBanner(false)}
                className="font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {str.dismiss}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="card-ink border-[var(--accent-brick)] bg-[var(--accent-brick)]/10 px-4 py-3 text-xs font-semibold text-[var(--text-primary)]">
            {errorMsg}
          </div>
        )}

        {tab === 'weather' ? (
          activeForecast ? (
            <>
              {/* Unified Split Hero Dashboard Card */}
              <section className="card-ink overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
                  <IsometricDiorama
                    scene={activeScene}
                    current={activeForecast.current}
                    ecoMode={settings.ecoMode}
                    locationName={activeCityName}
                    theme={resolvedTheme}
                    design={settings.design}
                    lang={settings.language}
                    onToggleEcoMode={() =>
                      handleSettingsChange({ ...settings, ecoMode: !settings.ecoMode })
                    }
                  />
                  <CurrentHero
                    forecast={activeForecast}
                    settings={resolvedSettings}
                    uvIndex={activeAq?.current.uvIndex}
                    onSelectIndex={handleSelectHeroIndex}
                  />
                </div>
              </section>

              <HourlyStrip
                hourly={activeForecast.hourly}
                currentTime={activeForecast.current.time}
                settings={resolvedSettings}
                airQuality={activeAq}
                selectedIndex={hourlyIndex}
                onSelectIndex={setHourlyIndex}
              />
              <AirQualityCard airQuality={activeAq} settings={resolvedSettings} />
              <TenDayList
                daily={activeForecast.daily}
                settings={resolvedSettings}
                airQuality={activeAq}
              />

              <footer className="pt-2 text-center font-mono text-[11px] text-[var(--text-secondary)]">
                LOC: {latStr}, {lonStr} | RAD: 50M · OpenStreetMap · Open-Meteo · MET Norway
              </footer>
            </>
          ) : (
            <div className="card-ink p-12 text-center text-sm font-semibold text-[var(--text-secondary)]">
              {str.loadingScene(activeCityName)}
            </div>
          )
        ) : (
          <CompareView
            locations={locations}
            selectedIds={compareIds}
            onToggleLocation={handleToggleCompare}
            onOpenLocations={() => setDrawerOpen(true)}
            forecasts={forecasts}
            airQualities={airQualities}
            settings={resolvedSettings}
            loadingIds={loadingIds}
          />
        )}
      </main>

      {/* Fixed Thumb-Zone Bottom Navigation Bar (Mobile) */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--border-ink)] bg-[var(--bg-card)] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => handleBottomNav('weather')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-2 py-1 text-[11px] font-bold transition ${
              tab === 'weather' && activeBottomNav === 'weather'
                ? 'border-[var(--border-ink)] bg-[var(--accent-primary)]/20 text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            <CloudSun className="h-5 w-5" />
            <span>{str.weather}</span>
          </button>

          <button
            type="button"
            onClick={() => handleBottomNav('compare')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-2 py-1 text-[11px] font-bold transition ${
              tab === 'compare'
                ? 'border-[var(--border-ink)] bg-[var(--accent-primary)]/20 text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            <GitCompareArrows className="h-5 w-5" />
            <span>{str.compare}</span>
          </button>

          <button
            type="button"
            onClick={() => handleBottomNav('air')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-2 py-1 text-[11px] font-bold transition ${
              tab === 'weather' && activeBottomNav === 'air'
                ? 'border-[var(--border-ink)] bg-[var(--accent-primary)]/20 text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)]'
            }`}
          >
            <Wind className="h-5 w-5" />
            <span>{str.airAndPollen}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] border-transparent px-2 py-1 text-[11px] font-bold text-[var(--text-secondary)]"
          >
            <Settings className="h-5 w-5" />
            <span>{str.settings}</span>
          </button>
        </div>
      </nav>

      <LocationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        locations={locations}
        activeId={activeLocation.id}
        lang={settings.language}
        onSelect={handleSelectLocation}
        onAdd={handleAddLocation}
        onRemove={handleRemoveLocation}
        onUseGps={handleUseGps}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={handleSettingsChange}
        canInstall={Boolean(installPrompt)}
        onInstall={() => void handleInstall()}
      />
    </div>
  );
}

export default App;
