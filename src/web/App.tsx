import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  LayoutDashboard,
  Layers,
  LogOut,
  ReceiptText,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, ApiError } from './api';
import type {
  AuthStatusResponse,
  BackupFileInfo,
  BillingEventView,
  CategoryItem,
  DashboardResponse,
  MigrationDetail,
  PaymentMethodWithHealth,
  ServiceWithDetails,
  SettingsResponse,
} from './types';
import { DashboardView } from './views/DashboardView';
import { HistoryView } from './views/HistoryView';
import { LoginView } from './views/LoginView';
import { ServicesView } from './views/ServicesView';
import { SettingsView } from './views/SettingsView';
import { WalletView } from './views/WalletView';

type TabKey = 'dashboard' | 'services' | 'wallet' | 'history' | 'settings';

export function App() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [highlightedMigrationId, setHighlightedMigrationId] = useState<
    string | null
  >(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [services, setServices] = useState<ServiceWithDetails[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<
    PaymentMethodWithHealth[]
  >([]);
  const [migrations, setMigrations] = useState<MigrationDetail[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [billingEvents, setBillingEvents] = useState<BillingEventView[]>([]);
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [backupFiles, setBackupFiles] = useState<BackupFileInfo[]>([]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setError(null);
  }, []);

  const showError = useCallback((msg: string) => {
    setError(msg);
    setNotice(null);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, svc, pm, mig, cat, ev, setRes, bak] = await Promise.all([
        api.getDashboard(),
        api.listServices(),
        api.listPaymentMethods(),
        api.listMigrations(),
        api.listCategories(),
        api.listBillingEvents(),
        api.getSettings(),
        api.listBackupFiles(),
      ]);
      setDashboard(dash);
      setServices(svc.items);
      setPaymentMethods(pm.items);
      setMigrations(mig.items);
      setCategories(cat.items);
      setBillingEvents(ev.items);
      setSettings(setRes);
      setBackupFiles(bak.items);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthStatus({ authRequired: true, authenticated: false });
        return;
      }
      showError(
        err instanceof ApiError
          ? err.message
          : 'Nie udało się pobrać danych z serwera.',
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const checkAuthAndLoad = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
      if (!status.authRequired || status.authenticated) {
        await loadAll();
      }
    } catch {
      showError('Brak połączenia z lokalnym serwerem SubTrack.');
    }
  }, [loadAll, showError]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    void checkAuthAndLoad();
  }, [checkAuthAndLoad]);

  const handleLogout = async () => {
    await api.logout();
    setAuthStatus({ authRequired: true, authenticated: false });
  };

  const handleStartMigrationFromDashboard = async (oldMethodId: string) => {
    try {
      const created = await api.startMigration(oldMethodId, null);
      await loadAll();
      setHighlightedMigrationId(created.migration.id);
      setActiveTab('wallet');
      showNotice('Utworzono checklistę migracji karty.');
    } catch (err) {
      showError(
        err instanceof ApiError
          ? err.message
          : 'Nie udało się rozpocząć migracji.',
      );
    }
  };

  const handleRunScheduler = async () => {
    try {
      const res = await api.runScheduler();
      await loadAll();
      showNotice(
        `Scheduler zakończony (${res.today}): dodano ${res.createdCount} zdarzeń płatności.`,
      );
    } catch (err) {
      showError(
        err instanceof ApiError
          ? err.message
          : 'Nie udało się uruchomić schedulera.',
      );
    }
  };

  if (authStatus === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Łączenie z SubTrack...
      </main>
    );
  }

  if (authStatus.authRequired && !authStatus.authenticated) {
    return <LoginView onSuccess={() => void checkAuthAndLoad()} />;
  }

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    {
      key: 'dashboard',
      label: 'Pulpit',
      icon: LayoutDashboard,
      badge:
        (dashboard?.cardExpiryAlerts.length ?? 0) +
        (dashboard?.unhealthyServices.length ?? 0),
    },
    { key: 'services', label: 'Usługi', icon: Layers },
    {
      key: 'wallet',
      label: 'Portfel i migracje',
      icon: CreditCard,
      badge: dashboard?.openMigrationsEnriched.length ?? 0,
    },
    { key: 'history', label: 'Historia', icon: ReceiptText },
    { key: 'settings', label: 'Ustawienia', icon: Settings },
  ];

  const today = dashboard?.today ?? new Date().toISOString().slice(0, 10);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 lg:flex">
      {/* Sidebar */}
      <aside className="border-b border-slate-800 bg-slate-900/70 lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-4 lg:border-b lg:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">SubTrack</div>
              <div className="text-[11px] text-slate-400">Lokalny MVP</div>
            </div>
          </div>
          {authStatus.authRequired && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
              title="Wyloguj"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  if (item.key !== 'wallet') {
                    setHighlightedMigrationId(null);
                  }
                }}
                className={`flex shrink-0 items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-200'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {authStatus.authRequired && (
          <div className="hidden border-t border-slate-800 p-3 lg:block">
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Wyloguj
            </button>
          </div>
        )}
      </aside>

      {/* Floating Notifications (above modals) */}
      {(error || notice) && (
        <div className="fixed right-4 top-4 z-[60] flex w-full max-w-md flex-col gap-2">
          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-slate-900/95 px-4 py-3 text-sm text-rose-200 shadow-2xl backdrop-blur">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span className="flex-1">{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="rounded-md p-0.5 text-rose-300/80 transition hover:bg-rose-500/20 hover:text-rose-100"
                aria-label="Zamknij komunikat błędu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-slate-900/95 px-4 py-3 text-sm text-emerald-200 shadow-2xl backdrop-blur">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span className="flex-1">{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="rounded-md p-0.5 text-emerald-300/80 transition hover:bg-emerald-500/20 hover:text-emerald-100"
                aria-label="Zamknij powiadomienie"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl space-y-5">

          {activeTab === 'dashboard' && (
            <DashboardView
              data={dashboard}
              loading={loading}
              onRefresh={() => void loadAll()}
              onNavigate={(tab, options) => {
                setHighlightedMigrationId(options?.migrationId ?? null);
                setActiveTab(tab);
              }}
              onStartMigration={handleStartMigrationFromDashboard}
            />
          )}

          {activeTab === 'services' && (
            <ServicesView
              services={services}
              categories={categories}
              paymentMethods={paymentMethods}
              today={today}
              onRefresh={loadAll}
              onError={showError}
              onNotice={showNotice}
            />
          )}

          {activeTab === 'wallet' && (
            <WalletView
              methods={paymentMethods}
              migrations={migrations}
              highlightedMigrationId={highlightedMigrationId}
              onRefresh={loadAll}
              onError={showError}
              onNotice={showNotice}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              events={billingEvents}
              services={services}
              onRunScheduler={handleRunScheduler}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              categories={categories}
              settings={settings}
              backupFiles={backupFiles}
              onRefresh={loadAll}
              onError={showError}
              onNotice={showNotice}
            />
          )}
        </div>
      </main>
    </div>
  );
}
