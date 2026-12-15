import { useState } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { MapPin, Navigation, Plus, Search, Trash2, X } from 'lucide-react';
import { getStrings, localizeCityName, localizeCountryName, type Lang } from '../../i18n/translations';
import type { LocationItem } from '../../types/weather';
import { ROMANIA_QUICK_CITIES, searchLocations } from '../../services/geocoding';

interface LocationDrawerProps {
  open: boolean;
  onClose: () => void;
  locations: LocationItem[];
  activeId: string;
  lang: Lang;
  onSelect: (id: string) => void;
  onAdd: (loc: LocationItem) => void;
  onRemove: (id: string) => void;
  onUseGps: () => Promise<void>;
}

export function LocationDrawer({
  open,
  onClose,
  locations,
  activeId,
  lang,
  onSelect,
  onAdd,
  onRemove,
  onUseGps,
}: LocationDrawerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const str = getStrings(lang);

  if (!open) return null;

  const handleSearch = async (val: string) => {
    setQuery(val);
    setError(null);
    if (val.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const found = await searchLocations(val, lang);
      setResults(found);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleGps = async () => {
    setGpsLoading(true);
    setError(null);
    try {
      await onUseGps();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to get GPS location');
    } finally {
      setGpsLoading(false);
    }
  };

  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      isDismissable
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center"
    >
      <Modal className="card-ink max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 outline-none sm:rounded-2xl">
        <Dialog aria-label={str.locationsTitle} className="outline-none">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--text-primary)]">{str.locationsTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
            aria-label="Close locations"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={str.searchPlaceholder}
              className="w-full rounded-lg border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:bg-[var(--bg-card)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleGps}
            disabled={gpsLoading}
            className="btn-primary-ink inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold disabled:opacity-50"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>{gpsLoading ? str.locating : str.gps}</span>
          </button>
        </div>

        {error && <p className="mt-2 text-xs font-semibold text-[var(--accent-brick)]">{error}</p>}

        {searching && <p className="mt-3 text-xs text-[var(--text-secondary)]">{str.searching}</p>}

        {results.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {str.searchResults}
            </p>
            {results.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onAdd(r);
                  setQuery('');
                  setResults([]);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-left text-xs hover:bg-[var(--bg-card)]"
              >
                <div>
                  <span className="font-bold text-[var(--text-primary)]">
                    {localizeCityName(r.name, lang)}
                  </span>
                  <span className="ml-1.5 text-[var(--text-secondary)]">
                    {[r.region, localizeCountryName(r.country, lang)].filter(Boolean).join(', ')}
                  </span>
                </div>
                <Plus className="h-4 w-4 text-[var(--accent-primary)]" />
              </button>
            ))}
          </div>
        )}

        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {str.savedLocations}
          </p>
          <div className="space-y-2">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className={`flex items-center justify-between rounded-xl border-[1.5px] border-[var(--border-ink)] px-3.5 py-2.5 text-xs ${
                  loc.id === activeId ? 'bg-[var(--accent-primary)]/20' : 'bg-[var(--bg-inset)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelect(loc.id);
                    onClose();
                  }}
                  className="flex flex-1 items-center gap-2.5 text-left"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                  <div>
                    <p className="font-bold text-[var(--text-primary)]">
                      {localizeCityName(loc.name, lang)}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {[loc.region, localizeCountryName(loc.country, lang)].filter(Boolean).join(', ')}
                    </p>
                  </div>
                </button>
                {locations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemove(loc.id)}
                    className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--accent-brick)]"
                    aria-label={`Remove ${loc.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            {str.quickAddRomania}
          </p>
          <div className="flex flex-wrap gap-2">
            {ROMANIA_QUICK_CITIES.map((city) => {
              const already = locations.some((l) => l.id === city.id);
              return (
                <button
                  key={city.id}
                  type="button"
                  disabled={already}
                  onClick={() => {
                    onAdd(city);
                    onClose();
                  }}
                  className="rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-card)] disabled:opacity-40"
                >
                  {localizeCityName(city.name, lang)}
                </button>
              );
            })}
          </div>
        </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
