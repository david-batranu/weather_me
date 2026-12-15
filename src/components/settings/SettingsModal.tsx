import { Dialog, Modal, ModalOverlay, Switch } from 'react-aria-components';
import { BatteryCharging, Download, Languages, Moon, Sun, X } from 'lucide-react';
import { getStrings } from '../../i18n/translations';
import type { SourceId, UserSettings } from '../../types/weather';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: UserSettings;
  onChange: (next: UserSettings) => void;
  canInstall: boolean;
  onInstall: () => void;
}

const SOURCE_LABELS: Array<{ id: SourceId; label: string }> = [
  { id: 'ecmwf_ifs025', label: 'ECMWF IFS (Europe)' },
  { id: 'icon_seamless', label: 'DWD ICON-EU' },
  { id: 'meteofrance_seamless', label: 'Météo-France ARPEGE' },
  { id: 'gfs_seamless', label: 'NOAA GFS' },
  { id: 'met_no', label: 'MET Norway (yr.no)' },
  { id: 'nws', label: 'US NWS (US only)' },
];

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  canInstall,
  onInstall,
}: SettingsModalProps) {
  if (!open) return null;
  const str = getStrings(settings.language);

  const toggleSource = (id: SourceId) => {
    onChange({
      ...settings,
      enabledSources: {
        ...settings.enabledSources,
        [id]: settings.enabledSources[id] === false,
      },
    });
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
      <Modal className="card-ink max-h-[88vh] w-full max-w-md overflow-y-auto rounded-b-none p-5 outline-none sm:rounded-2xl">
        <Dialog aria-label={str.settings} className="outline-none">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--text-primary)]">{str.settings}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-card)]"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          {canInstall && (
            <button
              type="button"
              onClick={onInstall}
              className="btn-primary-ink flex w-full items-center justify-center gap-2 px-4 py-2.5 font-bold"
            >
              <Download className="h-4 w-4" />
              {str.installApp}
            </button>
          )}

          {/* Language Selector */}
          <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Languages className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <div className="min-w-0">
                  <p className="font-bold text-[var(--text-primary)]">{str.language}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">{str.languageDesc}</p>
                </div>
              </div>
              <div className="flex shrink-0 overflow-hidden rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)]">
                {(['en', 'ro'] as const).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    onClick={() => onChange({ ...settings, language: lng })}
                    className={`whitespace-nowrap px-3 py-1 font-bold uppercase ${
                      settings.language === lng
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lng}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Design System Toggle */}
          <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[var(--text-primary)]">{str.designStyle}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{str.designStyleDesc}</p>
              </div>
              <div className="flex shrink-0 overflow-hidden rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)]">
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, design: 'classic' })}
                  className={`whitespace-nowrap px-3 py-1 font-bold transition ${
                    settings.design === 'classic'
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {str.designClassic}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, design: 'lcars' })}
                  className={`whitespace-nowrap px-3 py-1 font-mono font-bold tracking-wider transition ${
                    settings.design === 'lcars'
                      ? 'bg-[#FF9933] text-[#060A10]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {str.designLcars}
                </button>
              </div>
            </div>
          </div>

          {/* Theme Toggle */}
          <div
            className={`rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5 transition-opacity ${
              settings.design === 'lcars' ? 'pointer-events-none opacity-45' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[var(--text-primary)]">{str.appearance}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">{str.appearanceDesc}</p>
              </div>
              <div className="flex shrink-0 overflow-hidden rounded-full border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-card)]">
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, theme: 'system' })}
                  className={`whitespace-nowrap px-2.5 py-1 font-bold ${
                    settings.theme === 'system'
                      ? 'bg-[var(--border-ink)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {str.auto}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, theme: 'light' })}
                  className={`inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1 font-bold ${
                    settings.theme === 'light'
                      ? 'bg-[var(--accent-warm)] text-[#2B2D31]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Sun className="h-3 w-3 shrink-0" />
                  {str.light}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...settings, theme: 'dark' })}
                  className={`inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1 font-bold ${
                    settings.theme === 'dark'
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Moon className="h-3 w-3 shrink-0" />
                  {str.dark}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BatteryCharging className="h-4 w-4 shrink-0 text-[var(--accent-sage)]" />
                <div>
                  <p className="font-bold text-[var(--text-primary)]">{str.ecoMode}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">{str.ecoModeDesc}</p>
                </div>
              </div>
              <Switch
                isSelected={settings.ecoMode}
                onChange={(val) => onChange({ ...settings, ecoMode: val })}
                aria-label={str.ecoMode}
                className="group inline-flex cursor-pointer items-center"
              >
                <span
                  className={`flex h-6 w-11 items-center rounded-full border-[1.5px] border-[var(--border-ink)] p-0.5 transition ${
                    settings.ecoMode ? 'bg-[var(--accent-sage)]' : 'bg-[var(--bg-card)]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full border border-[var(--border-ink)] bg-white transition-transform ${
                      settings.ecoMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </Switch>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
              <p className="font-semibold text-[var(--text-secondary)]">{str.tempUnit}</p>
              <div className="mt-2 flex gap-1">
                {(['C', 'F'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChange({ ...settings, tempUnit: u })}
                    className={`flex-1 rounded-md border border-[var(--border-ink)] py-1 font-bold ${
                      settings.tempUnit === u
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    °{u}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
              <p className="font-semibold text-[var(--text-secondary)]">{str.windUnit}</p>
              <div className="mt-2 flex gap-1">
                {(['kmh', 'mph'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChange({ ...settings, windUnit: u })}
                    className={`flex-1 rounded-md border border-[var(--border-ink)] py-1 font-bold ${
                      settings.windUnit === u
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3">
              <p className="font-semibold text-[var(--text-secondary)]">{str.aqiUnit}</p>
              <div className="mt-2 flex gap-1">
                {(['eu', 'us'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChange({ ...settings, aqiScale: u })}
                    className={`flex-1 rounded-md border border-[var(--border-ink)] py-1 font-bold uppercase ${
                      settings.aqiScale === u
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--bg-inset)] p-3.5">
            <p className="mb-2.5 font-bold text-[var(--text-primary)]">{str.weatherSources}</p>
            <div className="space-y-2">
              {SOURCE_LABELS.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center justify-between font-medium text-[var(--text-primary)]"
                >
                  <span>{s.label}</span>
                  <input
                    type="checkbox"
                    checked={settings.enabledSources[s.id] !== false}
                    onChange={() => toggleSource(s.id)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
