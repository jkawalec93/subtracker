import type {
  CardBrand,
  IntervalUnit,
  PaymentMethodKind,
  ServiceStatus,
} from '@domain/types';
import type { PaymentMethodHealthIssue } from '@domain/payment-methods';

export function formatMoney(amountMinor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pl-PL', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

export function formatMinorToInput(amountMinor: number): string {
  return (amountMinor / 100).toFixed(2);
}

/**
 * Parses decimal string like "49.99" or "49,99" to integer minor units without float drift.
 */
export function parseMajorToMinor(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [wholePart = '0', fracPart = ''] = normalized.split('.');
  const minor = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));
  return Number.isSafeInteger(minor) ? minor : null;
}

export function formatCardExpiry(
  month: number | null,
  year: number | null,
): string {
  if (month === null || year === null) {
    return '—';
  }
  const mm = String(month).padStart(2, '0');
  const yy = String(year).slice(-2);
  return `${mm}/${yy}`;
}

export function formatInterval(
  unit: IntervalUnit | null,
  count: number | null,
): string {
  if (!unit || !count) {
    return 'On-demand';
  }
  const labels: Record<IntervalUnit, string> = {
    week: count === 1 ? 'tydz.' : 'tyg.',
    month: 'mies.',
    year: count === 1 ? 'rok' : 'lat',
  };
  return count === 1 ? `co ${labels[unit]}` : `co ${count} ${labels[unit]}`;
}

export function formatMethodKind(kind: PaymentMethodKind): string {
  const labels: Record<PaymentMethodKind, string> = {
    card: 'Karta',
    wallet: 'Portfel / pośrednik',
    store_account: 'Konto sklepu',
    bank_account: 'Rachunek bankowy',
    carrier_billing: 'Rachunek operatora',
    other: 'Inna',
  };
  return labels[kind];
}

export function formatCardBrand(brand: CardBrand | null): string {
  if (!brand) return '';
  const labels: Record<CardBrand, string> = {
    visa: 'Visa',
    mastercard: 'Mastercard',
    amex: 'Amex',
    other: 'Inna',
  };
  return labels[brand];
}

export function formatStatusLabel(status: ServiceStatus): string {
  const labels: Record<ServiceStatus, string> = {
    active: 'Aktywna',
    trial: 'Trial',
    paused: 'Wstrzymana',
    cancelled: 'Anulowana',
  };
  return labels[status];
}

export function formatHealthIssue(issue: PaymentMethodHealthIssue | null): string {
  switch (issue) {
    case 'missing_method':
      return 'Brak przypisanej metody płatności';
    case 'archived_method':
      return 'Metoda płatności w łańcuchu jest zarchiwizowana';
    case 'expired_card':
      return 'Karta w łańcuchu płatności wygasła';
    case 'broken_chain':
      return 'Przerwany łańcuch metod płatności';
    case 'cycle_in_chain':
      return 'Wykryto cykl w łańcuchu płatności';
    default:
      return 'Aktywna';
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

