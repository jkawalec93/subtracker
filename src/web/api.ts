import type {
  AuthStatusResponse,
  BackupFileInfo,
  BillingEventView,
  CategoryItem,
  CreatePaymentMethodPayload,
  CreateServicePayload,
  DashboardResponse,
  MigrationDetail,
  PaymentMethodWithHealth,
  ServiceWithDetails,
  SettingsResponse,
} from './types';
import type { IntervalUnit, IsoDate, PaymentMethodKind, ServiceStatus, CardBrand } from '@domain/types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) {
        message = data.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

export const api = {
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),
  login: (password: string) =>
    request<{ ok: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getDashboard: () => request<DashboardResponse>('/api/dashboard'),

  listPaymentMethods: () =>
    request<{ items: PaymentMethodWithHealth[] }>('/api/payment-methods'),
  createPaymentMethod: (payload: CreatePaymentMethodPayload) =>
    request<{ item: PaymentMethodWithHealth }>('/api/payment-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePaymentMethod: (
    id: string,
    payload: {
      name?: string;
      kind?: PaymentMethodKind;
      cardBrand?: CardBrand | null;
      last4?: string | null;
      expiryMonth?: number | null;
      expiryYear?: number | null;
      fundedById?: string | null;
    },
  ) =>
    request<{ item: PaymentMethodWithHealth }>(`/api/payment-methods/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  archivePaymentMethod: (id: string, archived: boolean) =>
    request<{ item: PaymentMethodWithHealth }>(
      `/api/payment-methods/${id}/archive`,
      {
        method: 'POST',
        body: JSON.stringify({ archived }),
      },
    ),
  deletePaymentMethod: (id: string) =>
    request<{ ok: boolean }>(`/api/payment-methods/${id}`, {
      method: 'DELETE',
    }),

  listMigrations: () =>
    request<{ items: MigrationDetail[] }>('/api/migrations'),
  startMigration: (oldMethodId: string, newMethodId?: string | null) =>
    request<MigrationDetail>('/api/migrations', {
      method: 'POST',
      body: JSON.stringify({ oldMethodId, newMethodId: newMethodId ?? null }),
    }),
  toggleMigrationItem: (itemId: string, done: boolean) =>
    request<MigrationDetail>(`/api/migrations/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ done }),
    }),

  listCategories: () => request<{ items: CategoryItem[] }>('/api/categories'),
  createCategory: (name: string) =>
    request<{ item: CategoryItem }>('/api/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  updateCategory: (id: string, name: string) =>
    request<{ item: CategoryItem }>(`/api/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  deleteCategory: (id: string) =>
    request<{ ok: boolean }>(`/api/categories/${id}`, {
      method: 'DELETE',
    }),

  listServices: () => request<{ items: ServiceWithDetails[] }>('/api/services'),
  createService: (payload: CreateServicePayload) =>
    request<{ item: ServiceWithDetails }>('/api/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateService: (
    id: string,
    payload: {
      name?: string;
      categoryId?: string | null;
      paymentMethodId?: string | null;
      status?: ServiceStatus;
      intervalUnit?: IntervalUnit | null;
      intervalCount?: number | null;
      billingAnchorDate?: IsoDate | null;
      trialEndsAt?: IsoDate | null;
      paidUntil?: IsoDate | null;
      notes?: string | null;
    },
  ) =>
    request<{ item: ServiceWithDetails }>(`/api/services/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteService: (id: string) =>
    request<{ ok: boolean }>(`/api/services/${id}`, {
      method: 'DELETE',
    }),
  upsertServicePrice: (
    id: string,
    payload: { amountMinor: number; currency: string; validFrom: IsoDate },
  ) =>
    request<{ ok?: boolean }>(`/api/services/${id}/prices`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listBillingEvents: (serviceId?: string) =>
    request<{ items: BillingEventView[] }>(
      serviceId
        ? `/api/billing-events?serviceId=${encodeURIComponent(serviceId)}`
        : '/api/billing-events',
    ),
  runScheduler: () =>
    request<{
      today: string;
      createdCount: number;
      transitionedServiceIds: string[];
    }>('/api/scheduler/run', {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getSettings: () => request<SettingsResponse>('/api/settings'),
  updateSettings: (payload: Record<string, string>) =>
    request<SettingsResponse>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listBackupFiles: () => request<{ items: BackupFileInfo[] }>('/api/backup/files'),
  runBackupNow: () =>
    request<{ ok: boolean; fileName: string; items: BackupFileInfo[] }>(
      '/api/backup/run',
      { method: 'POST', body: JSON.stringify({}) },
    ),
  importSnapshot: (snapshot: unknown) =>
    request<{ ok: boolean }>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(snapshot),
    }),
};

