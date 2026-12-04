import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  GitBranch,
  Hourglass,
  RefreshCw,
} from 'lucide-react';
import type { DashboardResponse } from '../types';
import { formatHealthIssue, formatMoney } from '../format';

interface DashboardViewProps {
  data: DashboardResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (tab: 'services' | 'wallet', options?: { migrationId?: string }) => void;
  onStartMigration: (oldMethodId: string) => Promise<void>;
}

export function DashboardView({
  data,
  loading,
  onRefresh,
  onNavigate,
  onStartMigration,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
        Ładowanie pulpitu...
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const openMigrationOldIds = new Set(
    data.openMigrationsEnriched.map((m) => m.migration.oldMethodId),
  );

  const hasAlerts =
    data.cardExpiryAlerts.length > 0 ||
    data.openMigrationsEnriched.length > 0 ||
    data.unhealthyServices.length > 0 ||
    data.endingTrials.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            Pulpit „Wymaga uwagi”
          </h1>
          <p className="text-sm text-slate-400">
            Stan na dzień <span className="font-mono text-slate-300">{data.today}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Odśwież
        </button>
      </div>

      {/* Cost Summary Cards */}
      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Stałe koszty subskrypcji (aktywne)
        </h2>
        {data.costSummaries.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 text-sm text-slate-400">
            Brak aktywnych subskrypcji z ceną. Dodaj pierwszą usługę w zakładce{' '}
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="text-indigo-400 underline hover:text-indigo-300"
            >
              Usługi i subskrypcje
            </button>
            .
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.costSummaries.map((sum) => (
              <div
                key={sum.currency}
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-300">
                    {sum.currency}
                  </span>
                  <span className="text-xs text-slate-400">
                    {sum.activeCount} aktyw.
                    {sum.trialCount > 0 ? ` · ${sum.trialCount} trial` : ''}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <div className="text-xs text-slate-400">Miesięcznie</div>
                    <div className="mt-0.5 text-lg font-semibold text-slate-100">
                      {formatMoney(sum.activeMonthlyMinor, sum.currency)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Rocznie</div>
                    <div className="mt-0.5 text-lg font-semibold text-slate-100">
                      {formatMoney(sum.activeAnnualMinor, sum.currency)}
                    </div>
                  </div>
                </div>
                {sum.trialCount > 0 && (
                  <div className="mt-3 border-t border-slate-800 pt-2.5 text-xs text-amber-300/90">
                    Po zakończeniu trial dojdzie:{' '}
                    {formatMoney(sum.trialMonthlyMinor, sum.currency)} / mies.
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {!hasAlerts && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          Wszystkie karty i metody płatności są zdrowe, brak pilnych migracji i kończących się okresów próbnych.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card Expiry Alerts */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-3 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Wygasające i wygasłe karty ({data.cardExpiryAlerts.length})
            </h2>
          </div>
          {data.cardExpiryAlerts.length === 0 ? (
            <p className="text-xs text-slate-500">Brak kart wymagających wymiany.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.cardExpiryAlerts.map((alert) => {
                const hasMigration = openMigrationOldIds.has(alert.method.id);
                return (
                  <li
                    key={alert.method.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                        {alert.method.name}
                        {alert.method.last4 && (
                          <span className="font-mono text-xs text-slate-400">
                            •••• {alert.method.last4}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs">
                        {alert.isExpired ? (
                          <span className="text-rose-400">
                            Wygasła {alert.expiryDate} ({Math.abs(alert.daysRemaining)} dni temu)
                          </span>
                        ) : (
                          <span className="text-amber-300">
                            Ważna do {alert.expiryDate} (pozostało {alert.daysRemaining} dni)
                          </span>
                        )}
                      </div>
                    </div>
                    {hasMigration ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('wallet')}
                        className="shrink-0 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
                      >
                        Otwarta migracja
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onStartMigration(alert.method.id)}
                        className="shrink-0 rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/30"
                      >
                        Rozpocznij migrację
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Open Migrations */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-3 flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Otwarte migracje kart ({data.openMigrationsEnriched.length})
            </h2>
          </div>
          {data.openMigrationsEnriched.length === 0 ? (
            <p className="text-xs text-slate-500">Brak otwartych checklist migracji.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.openMigrationsEnriched.map((entry) => {
                const pct =
                  entry.totalItems > 0
                    ? Math.round((entry.doneItems / entry.totalItems) * 100)
                    : 0;
                return (
                  <li
                    key={entry.migration.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-medium text-slate-100">
                        {entry.oldMethod?.name ?? 'Stara karta'}{' '}
                        <span className="text-slate-500">→</span>{' '}
                        {entry.newMethod ? (
                          <span className="text-emerald-300">{entry.newMethod.name}</span>
                        ) : (
                          <span className="text-amber-300">brak nowej karty</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('wallet', { migrationId: entry.migration.id })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                      >
                        Checklista <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-indigo-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-slate-400">
                        {entry.doneItems}/{entry.totalItems}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Unhealthy Services */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Usługi bez sprawnej metody płatności ({data.unhealthyServices.length})
            </h2>
          </div>
          {data.unhealthyServices.length === 0 ? (
            <p className="text-xs text-slate-500">
              Wszystkie aktywne usługi mają sprawny łańcuch płatności.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {data.unhealthyServices.map((entry) => (
                <li
                  key={entry.service.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                      {entry.service.name}
                      {entry.service.kind === 'on_demand' && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          On-Demand
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-rose-300">
                      {formatHealthIssue(entry.health.issue)}
                      {entry.health.chain.length > 0 && (
                        <span className="text-slate-400">
                          {' '}
                          ({entry.health.chain.map((m) => m.name).join(' → ')})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('services')}
                    className="shrink-0 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                  >
                    Napraw
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Ending Trials & Upcoming Payments */}
        <section className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Kończące się okresy próbne ({data.endingTrials.length})
              </h2>
            </div>
            {data.endingTrials.length === 0 ? (
              <p className="text-xs text-slate-500">Brak kończących się trialów.</p>
            ) : (
              <ul className="space-y-2">
                {data.endingTrials.map((trial) => (
                  <li
                    key={trial.service.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        {trial.service.name}
                      </div>
                      <div className="text-xs text-amber-300">
                        Koniec: {trial.trialEndsAt} (
                        {trial.daysRemaining === 0
                          ? 'dzisiaj'
                          : trial.daysRemaining < 0
                            ? `${Math.abs(trial.daysRemaining)} dni po terminie`
                            : `za ${trial.daysRemaining} dni`}
                        )
                      </div>
                    </div>
                    {trial.amountMinor !== null && trial.currency && (
                      <span className="font-mono text-xs text-slate-200">
                        {formatMoney(trial.amountMinor, trial.currency)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-slate-100">
                Nadchodzące płatności w ciągu 7 dni ({data.upcomingPayments.length})
              </h2>
            </div>
            {data.upcomingPayments.length === 0 ? (
              <p className="text-xs text-slate-500">
                Brak zaplanowanych płatności w najbliższym tygodniu.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.upcomingPayments.map((payment) => (
                  <li
                    key={`${payment.service.id}-${payment.dueDate}`}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-100">
                        {payment.service.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {payment.dueDate}{' '}
                        {payment.daysRemaining === 0
                          ? '(dzisiaj)'
                          : `(za ${payment.daysRemaining} dni)`}
                      </div>
                    </div>
                    {payment.amountMinor !== null && payment.currency && (
                      <span className="font-mono text-sm font-medium text-slate-100">
                        {formatMoney(payment.amountMinor, payment.currency)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

