import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  History,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import { getNextBillingDate } from '@domain/dates';
import type {
  IntervalUnit,
  ServiceKind,
  ServiceStatus,
} from '@domain/types';
import { api, ApiError } from '../api';
import { Modal } from '../components/Modal';
import {
  formatHealthIssue,
  formatInterval,
  formatMinorToInput,
  formatMoney,
  formatStatusLabel,
  parseMajorToMinor,
} from '../format';
import type {
  CategoryItem,
  PaymentMethodWithHealth,
  ServiceWithDetails,
} from '../types';

interface ServicesViewProps {
  services: ServiceWithDetails[];
  categories: CategoryItem[];
  paymentMethods: PaymentMethodWithHealth[];
  today: string;
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}

interface ServiceFormState {
  name: string;
  kind: ServiceKind;
  categoryId: string;
  paymentMethodId: string;
  status: ServiceStatus;
  intervalUnit: IntervalUnit;
  intervalCount: string;
  billingAnchorDate: string;
  trialEndsAt: string;
  paidUntil: string;
  notes: string;
  priceAmount: string;
  priceCurrency: string;
  priceValidFrom: string;
}

const STATUS_BADGES: Record<ServiceStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  trial: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  paused: 'bg-slate-700/60 text-slate-300 border-slate-600/40',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function ServicesView({
  services,
  categories,
  paymentMethods,
  today,
  onRefresh,
  onError,
  onNotice,
}: ServicesViewProps) {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ServiceKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ServiceStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceWithDetails | null>(
    null,
  );
  const [form, setForm] = useState<ServiceFormState>(() =>
    createEmptyForm(today),
  );
  const [saving, setSaving] = useState(false);

  const [priceModalService, setPriceModalService] =
    useState<ServiceWithDetails | null>(null);
  const [newPriceAmount, setNewPriceAmount] = useState('');
  const [newPriceCurrency, setNewPriceCurrency] = useState('PLN');
  const [newPriceValidFrom, setNewPriceValidFrom] = useState(today);

  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );
  const methodsById = useMemo(
    () => new Map(paymentMethods.map((m) => [m.id, m])),
    [paymentMethods],
  );

  const activeMethods = useMemo(
    () => paymentMethods.filter((m) => m.archivedAt === null),
    [paymentMethods],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((svc) => {
      if (q && !svc.name.toLowerCase().includes(q)) return false;
      if (kindFilter !== 'all' && svc.kind !== kindFilter) return false;
      if (statusFilter !== 'all' && svc.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && svc.categoryId !== categoryFilter)
        return false;
      return true;
    });
  }, [services, search, kindFilter, statusFilter, categoryFilter]);

  const openCreateModal = () => {
    setEditingService(null);
    setForm(createEmptyForm(today));
    setFormOpen(true);
  };

  const openEditModal = (svc: ServiceWithDetails) => {
    setEditingService(svc);
    setForm({
      name: svc.name,
      kind: svc.kind,
      categoryId: svc.categoryId ?? '',
      paymentMethodId: svc.paymentMethodId ?? '',
      status: svc.status,
      intervalUnit: svc.intervalUnit ?? 'month',
      intervalCount: String(svc.intervalCount ?? 1),
      billingAnchorDate: svc.billingAnchorDate ?? today,
      trialEndsAt: svc.trialEndsAt ?? today,
      paidUntil: svc.paidUntil ?? today,
      notes: svc.notes ?? '',
      priceAmount: svc.currentPrice
        ? formatMinorToInput(svc.currentPrice.amountMinor)
        : '',
      priceCurrency: svc.currentPrice?.currency ?? 'PLN',
      priceValidFrom: svc.currentPrice?.validFrom ?? today,
    });
    setFormOpen(true);
  };

  const openPriceModal = (svc: ServiceWithDetails) => {
    setPriceModalService(svc);
    setNewPriceAmount(
      svc.currentPrice ? formatMinorToInput(svc.currentPrice.amountMinor) : '',
    );
    setNewPriceCurrency(svc.currentPrice?.currency ?? 'PLN');
    setNewPriceValidFrom(today);
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (!editingService) {
        if (form.kind === 'on_demand') {
          await api.createService({
            name: form.name,
            kind: 'on_demand',
            categoryId: form.categoryId || null,
            paymentMethodId: form.paymentMethodId || null,
            status: form.status === 'cancelled' ? 'cancelled' : 'active',
            notes: form.notes.trim() || null,
          });
        } else {
          const amountMinor = parseMajorToMinor(form.priceAmount);
          if (amountMinor === null) {
            onError('Podaj poprawną kwotę (np. 49.99).');
            setSaving(false);
            return;
          }
          const intervalCount = Number(form.intervalCount);
          if (!Number.isInteger(intervalCount) || intervalCount < 1) {
            onError('Interwał cyklu musi być liczbą całkowitą >= 1.');
            setSaving(false);
            return;
          }
          await api.createService({
            name: form.name,
            kind: 'subscription',
            categoryId: form.categoryId || null,
            paymentMethodId: form.paymentMethodId || null,
            status: form.status,
            intervalUnit: form.intervalUnit,
            intervalCount,
            billingAnchorDate:
              form.status === 'trial' ? form.trialEndsAt : form.billingAnchorDate,
            trialEndsAt: form.status === 'trial' ? form.trialEndsAt : null,
            paidUntil: form.status === 'cancelled' ? form.paidUntil : null,
            notes: form.notes.trim() || null,
            initialPrice: {
              amountMinor,
              currency: form.priceCurrency.trim().toUpperCase() || 'PLN',
              validFrom: form.priceValidFrom,
            },
          });
        }
        onNotice('Usługa została dodana.');
      } else {
        const intervalCount = Number(form.intervalCount);
        await api.updateService(editingService.id, {
          name: form.name,
          categoryId: form.categoryId || null,
          paymentMethodId: form.paymentMethodId || null,
          status: form.status,
          intervalUnit:
            editingService.kind === 'subscription' ? form.intervalUnit : null,
          intervalCount:
            editingService.kind === 'subscription' &&
              Number.isInteger(intervalCount) &&
              intervalCount >= 1
              ? intervalCount
              : null,
          billingAnchorDate:
            editingService.kind === 'subscription'
              ? form.status === 'trial'
                ? form.trialEndsAt
                : form.billingAnchorDate
              : null,
          trialEndsAt:
            editingService.kind === 'subscription' && form.status === 'trial'
              ? form.trialEndsAt
              : null,
          paidUntil:
            form.status === 'cancelled' ? form.paidUntil : null,
          notes: form.notes.trim() || null,
        });
        onNotice('Zmiany zapisane.');
      }

      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd zapisu usługi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrice = async (e: FormEvent) => {
    e.preventDefault();
    if (!priceModalService) return;
    const amountMinor = parseMajorToMinor(newPriceAmount);
    if (amountMinor === null) {
      onError('Podaj poprawną kwotę (np. 59.99).');
      return;
    }
    setSaving(true);
    try {
      await api.upsertServicePrice(priceModalService.id, {
        amountMinor,
        currency: newPriceCurrency.trim().toUpperCase() || 'PLN',
        validFrom: newPriceValidFrom,
      });
      setPriceModalService(null);
      await onRefresh();
      onNotice('Cena zaktualizowana.');
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd zapisu ceny.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (svc: ServiceWithDetails) => {
    if (
      !window.confirm(
        `Usunąć usługę "${svc.name}"? Dotychczasowa historia płatności pozostanie w rejestrze.`,
      )
    ) {
      return;
    }
    try {
      await api.deleteService(svc.id);
      await onRefresh();
      onNotice(`Usunięto usługę "${svc.name}".`);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd usuwania usługi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            Usługi i subskrypcje
          </h1>
          <p className="text-sm text-slate-400">
            Subskrypcje cykliczne oraz aplikacje on-demand z monitorowaniem metod płatności.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Dodaj usługę
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj po nazwie..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 text-sm text-slate-100 outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as 'all' | ServiceKind)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="all">Wszystkie typy</option>
          <option value="subscription">Subskrypcje</option>
          <option value="on_demand">On-Demand</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | ServiceStatus)
          }
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="all">Wszystkie statusy</option>
          <option value="active">Aktywne</option>
          <option value="trial">Trial</option>
          <option value="paused">Wstrzymane</option>
          <option value="cancelled">Anulowane</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
        >
          <option value="all">Wszystkie kategorie</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Services List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
          Brak usług pasujących do wybranych filtrów.
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((svc) => {
            const categoryName = svc.categoryId
              ? categoriesById.get(svc.categoryId)
              : null;
            const method = svc.paymentMethodId
              ? methodsById.get(svc.paymentMethodId)
              : null;
            const showHealthWarn =
              svc.status !== 'cancelled' && !svc.methodHealth.healthy;

            return (
              <div
                key={svc.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-slate-700"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-medium text-slate-100">
                      {svc.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGES[svc.status]}`}
                    >
                      {formatStatusLabel(svc.status)}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      {svc.kind === 'on_demand' ? 'On-Demand' : 'Subskrypcja'}
                    </span>
                    {categoryName && (
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-300">
                        <Tag className="h-3 w-3" />
                        {categoryName}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    {svc.kind === 'subscription' && svc.currentPrice && (
                      <span className="font-mono font-medium text-slate-200">
                        {formatMoney(
                          svc.currentPrice.amountMinor,
                          svc.currentPrice.currency,
                        )}{' '}
                        <span className="font-sans font-normal text-slate-400">
                          / {formatInterval(svc.intervalUnit, svc.intervalCount)}
                        </span>
                      </span>
                    )}
                    {svc.kind === 'subscription' && svc.status === 'trial' && svc.trialEndsAt && (
                      <span className="text-amber-300">
                        Koniec trialu: {svc.trialEndsAt}
                      </span>
                    )}
                    {svc.kind === 'subscription' &&
                      svc.status === 'active' &&
                      svc.billingAnchorDate &&
                      svc.intervalUnit &&
                      svc.intervalCount && (
                        <span>
                          Następna płatność:{' '}
                          <span className="text-slate-300">
                            {getNextBillingDate(
                              svc.billingAnchorDate,
                              svc.intervalUnit,
                              svc.intervalCount,
                              today,
                              true,
                            )}
                          </span>
                        </span>
                      )}
                    {svc.status === 'cancelled' && svc.paidUntil && (
                      <span>Opłacone do: {svc.paidUntil}</span>
                    )}
                    <span>
                      Płatność:{' '}
                      <span className="text-slate-300">
                        {method ? method.name : 'Nie przypisano'}
                      </span>
                    </span>
                  </div>

                  {showHealthWarn && (
                    <div className="inline-flex items-center gap-1.5 pt-1 text-xs text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {formatHealthIssue(svc.methodHealth.issue)}
                    </div>
                  )}
                  {svc.notes && (
                    <p className="pt-0.5 text-xs text-slate-500">{svc.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {svc.kind === 'subscription' && (
                    <button
                      type="button"
                      onClick={() => openPriceModal(svc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                      title="Historia i zmiana ceny"
                    >
                      <History className="h-3.5 w-3.5 text-sky-400" />
                      Cena
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(svc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edytuj
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(svc)}
                    className="rounded-lg border border-slate-800 bg-slate-950 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    title="Usuń usługę"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editingService ? `Edytuj: ${editingService.name}` : 'Nowa usługa'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          {!editingService && (
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, kind: 'subscription', status: 'active' }))
                }
                className={`rounded-md py-1.5 text-xs font-medium transition ${form.kind === 'subscription'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                  }`}
              >
                Subskrypcja cykliczna
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, kind: 'on_demand', status: 'active' }))
                }
                className={`rounded-md py-1.5 text-xs font-medium transition ${form.kind === 'on_demand'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                  }`}
              >
                Usługa On-Demand
              </button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-400">Nazwa</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={
                form.kind === 'on_demand' ? 'np. Uber, Bolt, Glovo' : 'np. Netflix, Spotify'
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Kategoria</label>
              <select
                value={form.categoryId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, categoryId: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="">Brak kategorii</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Metoda płatności
              </label>
              <select
                value={form.paymentMethodId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, paymentMethodId: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="">Nie przypisano</option>
                {activeMethods.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.last4 ? ` (•••• ${m.last4})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as ServiceStatus,
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="active">Aktywna</option>
                {form.kind === 'subscription' && (
                  <>
                    <option value="trial">Okres próbny (Trial)</option>
                    <option value="paused">Wstrzymana (Paused)</option>
                  </>
                )}
                <option value="cancelled">Anulowana (Cancelled)</option>
              </select>
            </div>

            {form.kind === 'subscription' && form.status === 'trial' && (
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Koniec okresu próbnego (pierwsza płatność)
                </label>
                <input
                  type="date"
                  required
                  value={form.trialEndsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, trialEndsAt: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {form.kind === 'subscription' && form.status === 'cancelled' && (
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Opłacone do (włącznie)
                </label>
                <input
                  type="date"
                  required
                  value={form.paidUntil}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paidUntil: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {form.kind === 'subscription' && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Co ile
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.intervalCount}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, intervalCount: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Jednostka cyklu
                  </label>
                  <select
                    value={form.intervalUnit}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        intervalUnit: e.target.value as IntervalUnit,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="week">Tydzień / tygodnie</option>
                    <option value="month">Miesiąc / miesiące</option>
                    <option value="year">Rok / lata</option>
                  </select>
                </div>

                {form.status !== 'trial' && (
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      {editingService?.status === 'paused' &&
                        form.status === 'active'
                        ? 'Nowa data kolejnej płatności'
                        : 'Data kolejnej płatności'}
                    </label>
                    <input
                      type="date"
                      required
                      value={form.billingAnchorDate}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          billingAnchorDate: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                )}
              </div>

              {!editingService && (
                <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Kwota
                    </label>
                    <input
                      type="text"
                      required
                      value={form.priceAmount}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, priceAmount: e.target.value }))
                      }
                      placeholder="49.99"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Waluta (ISO)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={3}
                      value={form.priceCurrency}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          priceCurrency: e.target.value.toUpperCase(),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-sm text-slate-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Obowiązuje od
                    </label>
                    <input
                      type="date"
                      required
                      value={form.priceValidFrom}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          priceValidFrom: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Notatka (opcjonalnie)
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Anuluj
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Zapisywanie...' : editingService ? 'Zapisz zmiany' : 'Dodaj'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Price History & Update Modal */}
      <Modal
        open={priceModalService !== null}
        title={
          priceModalService ? `Ceny usługi: ${priceModalService.name}` : 'Ceny'
        }
        onClose={() => setPriceModalService(null)}
      >
        {priceModalService && (
          <div className="space-y-5">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Historia cen
              </h3>
              <ul className="space-y-1.5">
                {priceModalService.priceHistory.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-slate-400">
                      od {p.validFrom}
                    </span>
                    <span className="font-mono font-medium text-slate-100">
                      {formatMoney(p.amountMinor, p.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <form
              onSubmit={handleSavePrice}
              className="space-y-3 border-t border-slate-800 pt-4"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Nowa cena (lub korekta dla daty)
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Kwota
                  </label>
                  <input
                    type="text"
                    required
                    value={newPriceAmount}
                    onChange={(e) => setNewPriceAmount(e.target.value)}
                    placeholder="59.99"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Waluta
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={3}
                    value={newPriceCurrency}
                    onChange={(e) =>
                      setNewPriceCurrency(e.target.value.toUpperCase())
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Obowiązuje od
                  </label>
                  <input
                    type="date"
                    required
                    value={newPriceValidFrom}
                    onChange={(e) => setNewPriceValidFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPriceModalService(null)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Zamknij
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  Zapisz cenę
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}

function createEmptyForm(today: string): ServiceFormState {
  return {
    name: '',
    kind: 'subscription',
    categoryId: '',
    paymentMethodId: '',
    status: 'active',
    intervalUnit: 'month',
    intervalCount: '1',
    billingAnchorDate: today,
    trialEndsAt: today,
    paidUntil: today,
    notes: '',
    priceAmount: '',
    priceCurrency: 'PLN',
    priceValidFrom: today,
  };
}

