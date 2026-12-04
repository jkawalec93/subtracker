import { useMemo, useState } from 'react';
import { Play, ReceiptText } from 'lucide-react';
import type { BillingEventView, ServiceWithDetails } from '../types';
import { formatMoney } from '../format';

interface HistoryViewProps {
  events: BillingEventView[];
  services: ServiceWithDetails[];
  onRunScheduler: () => Promise<void>;
}

export function HistoryView({
  events,
  services,
  onRunScheduler,
}: HistoryViewProps) {
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [running, setRunning] = useState(false);

  const filtered = useMemo(() => {
    if (serviceFilter === 'all') {
      return events;
    }
    return events.filter((e) => e.serviceId === serviceFilter);
  }, [events, serviceFilter]);

  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of filtered) {
      map.set(ev.currency, (map.get(ev.currency) ?? 0) + ev.amountMinor);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleRunScheduler = async () => {
    setRunning(true);
    try {
      await onRunScheduler();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            Historia płatności
          </h1>
          <p className="text-sm text-slate-400">
            Niezmienialny rejestr zdarzeń płatności generowanych przez scheduler.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRunScheduler()}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5 text-emerald-400" />
          {running ? 'Uruchamianie...' : 'Uruchom scheduler teraz'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center gap-3">
          <label
            htmlFor="history-service-filter"
            className="text-xs font-medium text-slate-400"
          >
            Usługa:
          </label>
          <select
            id="history-service-filter"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
          >
            <option value="all">Wszystkie usługi</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-slate-400">Suma widocznych ({filtered.length}):</span>
          {totalsByCurrency.length === 0 ? (
            <span className="font-mono text-slate-500">—</span>
          ) : (
            totalsByCurrency.map(([currency, total]) => (
              <span
                key={currency}
                className="rounded-md bg-slate-800 px-2.5 py-1 font-mono font-medium text-slate-100"
              >
                {formatMoney(total, currency)}
              </span>
            ))
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center">
          <ReceiptText className="h-8 w-8 text-slate-600" />
          <p className="mt-2 text-sm text-slate-400">
            Brak zarejestrowanych zdarzeń płatności dla wybranego filtra.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 bg-slate-900 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data naliczenia</th>
                <th className="px-4 py-3 font-medium">Usługa</th>
                <th className="px-4 py-3 text-right font-medium">Kwota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">
                    {ev.periodStart}
                  </td>
                  <td className="px-4 py-3 text-slate-100">
                    {ev.serviceName}
                    {ev.serviceDeleted && (
                      <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        usunięta
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-slate-100">
                    {formatMoney(ev.amountMinor, ev.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

