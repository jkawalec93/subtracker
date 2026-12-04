import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class HttpError extends Error {
  constructor(
    public readonly status: ContentfulStatusCode,
    message: string,
  ) {
    super(message);
  }
}

export async function readJsonBody<T>(c: Context): Promise<T> {
  try {
    const data = await c.req.json();
    if (typeof data !== 'object' || data === null) {
      throw new HttpError(400, 'Treść żądania musi być obiektem JSON.');
    }
    return data as T;
  } catch (err) {
    if (err instanceof HttpError) {
      throw err;
    }
    throw new HttpError(400, 'Nieprawidłowy format JSON.');
  }
}

const EXACT_TRANSLATIONS: Record<string, string> = {
  'Invalid password.': 'Nieprawidłowe hasło.',
  'Authentication required.': 'Wymagane uwierzytelnienie.',
  'Payment method name is required.': 'Nazwa metody płatności jest wymagana.',
  'last4 must be exactly 4 digits.':
    'Ostatnie 4 cyfry karty muszą składać się dokładnie z 4 cyfr.',
  'Invalid card expiry month or year.':
    'Niepoprawny miesiąc lub rok ważności karty.',
  'Replaced payment method not found.':
    'Nie znaleziono karty wskazanej do wymiany.',
  'Payment method not found.': 'Nie znaleziono metody płatności.',
  'Service name is required.': 'Nazwa usługi jest wymagana.',
  'Service not found.': 'Nie znaleziono usługi.',
  'Subscription requires a valid intervalUnit and positive intervalCount.':
    'Subskrypcja wymaga poprawnego cyklu rozliczeniowego (co N tygodni/miesięcy/lat).',
  'Trial subscription requires a valid trialEndsAt date.':
    'Subskrypcja w okresie próbnym wymaga poprawnej daty końca trialu.',
  'Subscription requires a valid billingAnchorDate.':
    'Subskrypcja wymaga poprawnej daty płatności.',
  'Subscription requires an initial price.':
    'Subskrypcja wymaga podania początkowej ceny.',
  'Resuming a paused subscription requires a new billingAnchorDate.':
    'Wznowienie wstrzymanej subskrypcji wymaga podania nowej daty kolejnej płatności.',
  'An open migration already exists for this payment method.':
    'Dla tej karty istnieje już otwarta migracja.',
  'Invalid funding chain: card_cannot_be_funded':
    'Karta nie może być finansowana przez inną metodę.',
  'Invalid funding chain: self_reference':
    'Metoda płatności nie może finansować samej siebie.',
  'Invalid funding chain: target_not_found':
    'Wybrana metoda finansująca nie istnieje.',
  'Invalid funding chain: cycle_detected':
    'Wybrana konfiguracja tworzy cykl w łańcuchu metod płatności.',
  'Invalid funding chain: max_depth_exceeded':
    'Łańcuch metod płatności może mieć maksymalnie 5 poziomów.',
};

function translateErrorMessage(raw: string): string {
  if (EXACT_TRANSLATIONS[raw]) {
    return EXACT_TRANSLATIONS[raw];
  }
  if (raw.includes('UNIQUE constraint failed: categories.name')) {
    return 'Kategoria o takiej nazwie już istnieje.';
  }
  if (raw.includes('UNIQUE constraint failed')) {
    return 'Taki rekord już istnieje w bazie.';
  }
  if (raw.includes('FOREIGN KEY constraint failed')) {
    return 'Wybrany powiązany obiekt nie istnieje lub został usunięty.';
  }
  if (raw.startsWith('Invalid ISO 4217 currency code')) {
    return 'Kod waluty musi składać się z 3 wielkich liter (np. PLN, EUR, USD).';
  }
  return raw;
}

export function mapErrorToResponse(c: Context, err: unknown): Response {
  if (err instanceof HttpError) {
    return c.json({ error: translateErrorMessage(err.message) }, err.status);
  }

  if (err instanceof Error) {
    const raw = err.message;
    const msg = translateErrorMessage(raw);
    const lowerRaw = raw.toLowerCase();
    const lowerMsg = msg.toLowerCase();

    if (lowerRaw.includes('not found') || lowerMsg.includes('nie znaleziono')) {
      return c.json({ error: msg }, 404);
    }
    if (
      lowerRaw.includes('already exists') ||
      raw.includes('UNIQUE constraint') ||
      lowerMsg.includes('już istnieje')
    ) {
      return c.json({ error: msg }, 409);
    }
    return c.json({ error: msg }, 400);
  }

  return c.json({ error: 'Wystąpił nieoczekiwany błąd serwera.' }, 500);
}
