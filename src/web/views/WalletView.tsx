import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRightLeft,
  CheckCircle2,
  Circle,
  CreditCard,
  GitBranch,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CardBrand, PaymentMethodKind } from '@domain/types';
import { api, ApiError } from '../api';
import { Modal } from '../components/Modal';
import {
  formatCardBrand,
  formatCardExpiry,
  formatHealthIssue,
  formatMethodKind,
} from '../format';
import type { MigrationDetail, PaymentMethodWithHealth } from '../types';

interface WalletViewProps {
  methods: PaymentMethodWithHealth[];
  migrations: MigrationDetail[];
  highlightedMigrationId?: string | null;
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
}

interface MethodFormState {
  name: string;
  kind: PaymentMethodKind;
  cardBrand: CardBrand;
  last4: string;
  expiryMonth: string;
  expiryYear: string;
  fundedById: string;
  replacesId: string;
}

const EMPTY_FORM: MethodFormState = {
  name: '',
  kind: 'card',
  cardBrand: 'visa',
  last4: '',
  expiryMonth: '12',
  expiryYear: '2028',
  fundedById: '',
  replacesId: '',
};

export function WalletView({
  methods,
  migrations,
  highlightedMigrationId,
  onRefresh,
  onError,
  onNotice,
}: WalletViewProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingMethod, setEditingMethod] =
    useState<PaymentMethodWithHealth | null>(null);
  const [form, setForm] = useState<MethodFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const visibleMethods = useMemo(
    () =>
      methods.filter((m) => showArchived || m.archivedAt === null),
    [methods, showArchived],
  );

  const cards = useMemo(
    () => methods.filter((m) => m.kind === 'card'),
    [methods],
  );

  const methodsById = useMemo(
    () => new Map(methods.map((m) => [m.id, m])),
    [methods],
  );

  const openMigrationOldIds = useMemo(
    () =>
      new Set(
        migrations
          .filter((d) => d.migration.completedAt === null)
          .map((d) => d.migration.oldMethodId),
      ),
    [migrations],
  );

  const openCreateModal = (replacesId = '') => {
    setEditingMethod(null);
    setForm({ ...EMPTY_FORM, replacesId });
    setFormOpen(true);
  };

  const openEditModal = (m: PaymentMethodWithHealth) => {
    setEditingMethod(m);
    setForm({
      name: m.name,
      kind: m.kind,
      cardBrand: m.cardBrand ?? 'other',
      last4: m.last4 ?? '',
      expiryMonth: m.expiryMonth !== null ? String(m.expiryMonth) : '12',
      expiryYear: m.expiryYear !== null ? String(m.expiryYear) : '2028',
      fundedById: m.fundedById ?? '',
      replacesId: '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isCard = form.kind === 'card';
      const expiryMonth = isCard ? Number(form.expiryMonth) : null;
      const expiryYear = isCard ? Number(form.expiryYear) : null;

      if (!editingMethod) {
        await api.createPaymentMethod({
          name: form.name,
          kind: form.kind,
          cardBrand: isCard ? form.cardBrand : null,
          last4: isCard && form.last4.trim() ? form.last4.trim() : null,
          expiryMonth,
          expiryYear,
          fundedById: !isCard && form.fundedById ? form.fundedById : null,
          replacesId: isCard && form.replacesId ? form.replacesId : null,
        });
        onNotice(
          isCard && form.replacesId
            ? 'Dodano nową kartę i uruchomiono/zaktualizowano migrację.'
            : 'Metoda płatności została dodana.',
        );
      } else {
        await api.updatePaymentMethod(editingMethod.id, {
          name: form.name,
          kind: form.kind,
          cardBrand: isCard ? form.cardBrand : null,
          last4: isCard && form.last4.trim() ? form.last4.trim() : null,
          expiryMonth,
          expiryYear,
          fundedById: !isCard && form.fundedById ? form.fundedById : null,
        });
        onNotice('Zaktualizowano metodę płatności.');
      }

      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd zapisu metody.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartMigration = async (oldMethodId: string) => {
    try {
      await api.startMigration(oldMethodId, null);
      await onRefresh();
      onNotice('Utworzono checklistę migracji karty.');
    } catch (err) {
      onError(
        err instanceof ApiError
          ? err.message
          : 'Nie udało się rozpocząć migracji.',
      );
    }
  };

  const handleToggleItem = async (itemId: string, done: boolean) => {
    try {
      const updated = await api.toggleMigrationItem(itemId, done);
      await onRefresh();
      if (updated.migration.completedAt) {
        onNotice(
          updated.migration.newMethodId
            ? 'Migracja zakończona — stara karta została automatycznie zarchiwizowana.'
            : 'Wszystkie pozycje migracji zostały odhaczone.',
        );
      }
    } catch (err) {
      onError(
        err instanceof ApiError
          ? err.message
          : 'Nie udało się zaktualizować pozycji.',
      );
    }
  };

  const handleArchiveToggle = async (m: PaymentMethodWithHealth) => {
    try {
      await api.archivePaymentMethod(m.id, m.archivedAt === null);
      await onRefresh();
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd archiwizacji.');
    }
  };

  const handleDelete = async (m: PaymentMethodWithHealth) => {
    if (!window.confirm(`Usunąć metodę "${m.name}"?`)) return;
    try {
      await api.deletePaymentMethod(m.id);
      await onRefresh();
      onNotice(`Usunięto metodę "${m.name}".`);
    } catch (err) {
      onError(err instanceof ApiError ? err.message : 'Błąd usuwania.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Wallet Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">
            Portfel i metody płatności
          </h1>
          <p className="text-sm text-slate-400">
            Karty, pośrednicy (Apple ID, PayPal…) oraz wielopoziomowe łańcuchy finansowania.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-indigo-600"
            />
            Pokaż zarchiwizowane
          </label>
          <button
            type="button"
            onClick={() => openCreateModal('')}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Dodaj metodę
          </button>
        </div>
      </div>

      {/* Payment Methods Grid */}
      {visibleMethods.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Brak metod płatności. Dodaj pierwszą kartę lub portfel.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleMethods.map((m) => {
            const parent = m.fundedById ? methodsById.get(m.fundedById) : null;
            const hasOpenMigration = openMigrationOldIds.has(m.id);
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-4 transition ${
                  m.archivedAt !== null
                    ? 'border-slate-800/70 bg-slate-900/35 opacity-70'
                    : m.health.healthy
                      ? 'border-slate-800 bg-slate-900/75'
                      : 'border-rose-500/30 bg-rose-500/5'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CreditCard className="h-4 w-4 text-indigo-400" />
                      <span className="font-medium text-slate-100">{m.name}</span>
                      {m.kind === 'card' && m.last4 && (
                        <span className="font-mono text-xs text-slate-400">
                          •••• {m.last4}
                        </span>
                      )}
                      {m.archivedAt !== null && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                          Zarchiwizowana
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                      <span>{formatMethodKind(m.kind)}</span>
                      {m.kind === 'card' && (
                        <>
                          <span>{formatCardBrand(m.cardBrand)}</span>
                          <span className="font-mono text-slate-300">
                            Ważna: {formatCardExpiry(m.expiryMonth, m.expiryYear)}
                          </span>
                        </>
                      )}
                      {parent && (
                        <span className="inline-flex items-center gap-1 text-sky-300">
                          <Link2 className="h-3 w-3" />
                          Finansowana przez: {parent.name}
                        </span>
                      )}
                    </div>
                    {!m.health.healthy && m.archivedAt === null && (
                      <div className="mt-1.5 text-xs text-rose-300">
                        {formatHealthIssue(m.health.issue)}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                      title="Edytuj"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleArchiveToggle(m)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                      title={m.archivedAt ? 'Przywróć z archiwum' : 'Archiwizuj'}
                    >
                      {m.archivedAt ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Usuń"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {m.archivedAt === null && m.kind === 'card' && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => openCreateModal(m.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <ArrowRightLeft className="h-3 w-3 text-emerald-400" />
                      Wymień kartę
                    </button>
                    {!hasOpenMigration && (
                      <button
                        type="button"
                        onClick={() => void handleStartMigration(m.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        <GitBranch className="h-3 w-3 text-amber-400" />
                        Otwórz checklistę migracji
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Card Migrations */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-100">
          Migracje kart i checklisty aktualizacji
        </h2>
        {migrations.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-sm text-slate-400">
            Brak migracji. Użyj przycisku „Wymień kartę” lub „Otwórz checklistę migracji” na karcie.
          </div>
        ) : (
          <div className="space-y-4">
            {migrations.map((detail) => {
              const total = detail.items.length;
              const done = detail.items.filter((i) => i.item.doneAt !== null).length;
              const isHighlighted = highlightedMigrationId === detail.migration.id;
              const isCompleted = detail.migration.completedAt !== null;

              return (
                <div
                  key={detail.migration.id}
                  className={`rounded-xl border p-5 ${
                    isHighlighted
                      ? 'border-indigo-500/60 bg-slate-900'
                      : 'border-slate-800 bg-slate-900/75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                        <GitBranch className="h-4 w-4 text-indigo-400" />
                        {detail.oldMethod?.name ?? 'Stara karta'}
                        <span className="text-slate-500">→</span>
                        {detail.newMethod ? (
                          <span className="text-emerald-300">
                            {detail.newMethod.name}
                            {detail.newMethod.last4
                              ? ` (•••• ${detail.newMethod.last4})`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-amber-300">
                            brak wskazanej nowej karty
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {isCompleted
                          ? 'Migracja zakończona.'
                          : detail.newMethod
                            ? 'Odhaczenie pozycji automatycznie przepina usługę lub pośrednika na nową kartę.'
                            : 'Możesz odhaczać pozycje ręcznie lub później dodać nową kartę jako zamiennik tej starej.'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-xs ${
                        isCompleted
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-indigo-500/15 text-indigo-300'
                      }`}
                    >
                      {done}/{total}
                    </span>
                  </div>

                  {detail.items.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Brak usług i pośredników wymagających aktualizacji dla tej karty.
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-2">
                      {detail.items.map((entry) => {
                        const checked = entry.item.doneAt !== null;
                        const label = entry.service
                          ? entry.service.name
                          : entry.intermediary
                            ? `${entry.intermediary.name} (pośrednik)`
                            : 'Pozycja';
                        return (
                          <li
                            key={entry.item.id}
                            className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleItem(entry.item.id, !checked)
                              }
                              className="flex w-full items-start gap-3 text-left"
                            >
                              {checked ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                              )}
                              <div className="flex-1">
                                <div
                                  className={`text-sm font-medium ${
                                    checked
                                      ? 'text-slate-400 line-through'
                                      : 'text-slate-100'
                                  }`}
                                >
                                  {label}
                                  {entry.service?.kind === 'on_demand' && (
                                    <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 no-underline">
                                      On-Demand
                                    </span>
                                  )}
                                </div>
                                {entry.intermediary && (
                                  <div className="mt-1 text-xs text-slate-400">
                                    Usługi za pośrednikiem:{' '}
                                    {entry.dependentServices.length > 0
                                      ? entry.dependentServices
                                          .map((s) => s.name)
                                          .join(', ')
                                      : 'brak aktywnych'}
                                  </div>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Method Modal */}
      <Modal
        open={formOpen}
        title={
          editingMethod
            ? `Edytuj metodę: ${editingMethod.name}`
            : form.replacesId
              ? 'Nowa karta (wymiana)'
              : 'Nowa metoda płatności'
        }
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Typ</label>
              <select
                value={form.kind}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    kind: e.target.value as PaymentMethodKind,
                  }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="card">Karta</option>
                <option value="wallet">Portfel / pośrednik (PayPal, Revolut…)</option>
                <option value="store_account">Konto sklepu (Apple ID, Google Play)</option>
                <option value="bank_account">Rachunek bankowy</option>
                <option value="carrier_billing">Rachunek operatora</option>
                <option value="other">Inna</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Nazwa</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="np. mBank Visa, Apple ID"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {form.kind === 'card' ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Organizacja
                  </label>
                  <select
                    value={form.cardBrand}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        cardBrand: e.target.value as CardBrand,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="visa">Visa</option>
                    <option value="mastercard">Mastercard</option>
                    <option value="amex">Amex</option>
                    <option value="other">Inna</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Ostatnie 4 cyfry (opcjonalnie)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    pattern="\d{4}"
                    value={form.last4}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, last4: e.target.value }))
                    }
                    placeholder="1234"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Miesiąc ważności (MM)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={form.expiryMonth}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, expiryMonth: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Rok ważności (RRRR)
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2099}
                    required
                    value={form.expiryYear}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, expiryYear: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {!editingMethod && cards.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Zastępuje kartę (opcjonalnie — uruchomi migrację)
                  </label>
                  <select
                    value={form.replacesId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, replacesId: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                  >
                    <option value="">Nowa karta (nie zastępuje żadnej)</option>
                    {cards
                      .filter((c) => c.archivedAt === null)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.last4 ? ` (•••• ${c.last4})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Finansowana przez (opcjonalnie, maks. głębokość łańcucha 5)
              </label>
              <select
                value={form.fundedById}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fundedById: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="">Brak nadrzędnej metody</option>
                {methods
                  .filter(
                    (m) => m.id !== editingMethod?.id && m.archivedAt === null,
                  )
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({formatMethodKind(m.kind)})
                    </option>
                  ))}
              </select>
            </div>
          )}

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
              {saving ? 'Zapisywanie...' : editingMethod ? 'Zapisz' : 'Dodaj'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

