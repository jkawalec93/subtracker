import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Database,
  Download,
  FolderPlus,
  Pencil,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { formatBytes } from '../format';
import type { BackupFileInfo, CategoryItem, SettingsResponse } from '../types';

interface SettingsViewProps {
  categories: CategoryItem[];
  settings: SettingsResponse | null;
  backupFiles: BackupFileInfo[];
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}

export function SettingsView({
  categories,
  settings,
  backupFiles,
  onRefresh,
  onError,
  onNotice,
}: SettingsViewProps) {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  const [thresholds, setThresholds] = useState(
    settings?.alertSettings.cardExpiryThresholdsDays.join(', ') ?? '60, 30, 7',
  );
  const [trialDays, setTrialDays] = useState(
    String(settings?.alertSettings.trialAlertDays ?? 3),
  );
  const [upcomingDays, setUpcomingDays] = useState(
    String(settings?.alertSettings.upcomingPaymentsDays ?? 7),
  );
  const [timeZone, setTimeZone] = useState(
    settings?.alertSettings.timeZone ?? 'Europe/Warsaw',
  );
  const [retentionCount, setRetentionCount] = useState(
    settings?.raw.backupRetentionCount ?? '14',
  );
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await api.createCategory(newCategoryName.trim());
      setNewCategoryName('');
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd dodawania kategorii.');
    }
  };

  const handleSaveCategoryEdit = async (id: string) => {
    if (!editingCatName.trim()) return;
    try {
      await api.updateCategory(id, editingCatName.trim());
      setEditingCatId(null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd edycji kategorii.');
    }
  };

  const handleDeleteCategory = async (cat: CategoryItem) => {
    if (!window.confirm(`Usunąć kategorię "${cat.name}"?`)) return;
    try {
      await api.deleteCategory(cat.id);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd usuwania kategorii.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.updateSettings({
        cardExpiryThresholdsDays: thresholds,
        trialAlertDays: trialDays,
        upcomingPaymentsDays: upcomingDays,
        timeZone: timeZone.trim() || 'Europe/Warsaw',
        backupRetentionCount: retentionCount,
      });
      await onRefresh();
      onNotice('Ustawienia zapisane.');
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd zapisu ustawień.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunBackup = async () => {
    setBusy(true);
    try {
      const res = await api.runBackupNow();
      await onRefresh();
      onNotice(`Utworzono kopię SQLite: ${res.fileName}`);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Nie udało się utworzyć kopii.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (
      !window.confirm(
        'Import JSON nadpisze całą aktualną bazę danych (przed nadpisaniem zostanie utworzona automatyczna kopia zapasowa w backups/). Kontynuować?',
      )
    ) {
      return;
    }

    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      await api.importSnapshot(parsed);
      await onRefresh();
      onNotice('Baza została odtworzona z pliku JSON.');
    } catch (err) {
      onError(
        err instanceof ApiError
          ? err.message
          : 'Niepoprawny plik JSON lub błąd importu.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-100">
          Ustawienia, kategorie i kopie zapasowe
        </h1>
        <p className="text-sm text-slate-400">
          Konfiguracja alertów, lista kategorii oraz przenośny eksport/import bazy.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-slate-100">Kategorie usług</h2>
          <form onSubmit={handleAddCategory} className="mt-3 flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nowa kategoria (np. Rozrywka, Chmura)..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Dodaj
            </button>
          </form>

          <ul className="mt-4 space-y-2">
            {categories.length === 0 ? (
              <li className="text-xs text-slate-500">Brak kategorii.</li>
            ) : (
              categories.map((cat) => (
                <li
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2"
                >
                  {editingCatId === cat.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-slate-100 outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveCategoryEdit(cat.id)}
                        className="rounded bg-indigo-600 px-2.5 py-1 text-xs text-white"
                      >
                        Zapisz
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="rounded px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                      >
                        Anuluj
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm text-slate-200">{cat.name}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditingCatName(cat.name);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          title="Zmień nazwę"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          title="Usuń kategorię"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))
            )}
          </ul>
        </section>

        {/* Alert & Timezone Settings */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-slate-100">
            Progi alertów i strefa czasowa
          </h2>
          <form onSubmit={handleSaveSettings} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Progi alertów wygasania kart (dni przed końcem, po przecinku)
              </label>
              <input
                type="text"
                value={thresholds}
                onChange={(e) => setThresholds(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Alert przed końcem trialu (dni)
                </label>
                <input
                  type="number"
                  min={0}
                  value={trialDays}
                  onChange={(e) => setTrialDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Okno nadchodzących płatności (dni)
                </label>
                <input
                  type="number"
                  min={1}
                  value={upcomingDays}
                  onChange={(e) => setUpcomingDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Strefa czasowa (IANA)
                </label>
                <input
                  type="text"
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Retencja kopii SQLite (liczba plików)
                </label>
                <input
                  type="number"
                  min={1}
                  value={retentionCount}
                  onChange={(e) => setRetentionCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Zapisz ustawienia
            </button>
          </form>
        </section>
      </div>

      {/* Backups & JSON Export/Import */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Kopie zapasowe i przenośność danych
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Automatyczna kopia SQLite (`VACUUM INTO`) powstaje codziennie z retencją ostatnich kopii.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRunBackup()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              Utwórz kopię SQLite
            </button>
            <a
              href="/api/backup/export"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" />
              Eksportuj JSON
            </a>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
            >
              <Upload className="h-3.5 w-3.5" />
              Importuj JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
          </div>
        </div>

        <div className="mt-4">
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            Pliki w katalogu backups/ ({backupFiles.length})
          </h3>
          {backupFiles.length === 0 ? (
            <p className="text-xs text-slate-500">Brak plików kopii zapasowych.</p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/60">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Plik</th>
                    <th className="px-3 py-2 text-right font-medium">Rozmiar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {backupFiles.map((f) => (
                    <tr key={f.name}>
                      <td className="px-3 py-2 font-mono text-slate-200">{f.name}</td>
                      <td className="px-3 py-2 text-right font-mono text-slate-400">
                        {formatBytes(f.sizeBytes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

