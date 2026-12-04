import type {
  AlertSettings,
  BillingEvent,
  CardBrand,
  CardMigration,
  CardMigrationItem,
  IntervalUnit,
  IsoDate,
  PaymentMethod,
  PaymentMethodKind,
  Service,
  ServiceKind,
  ServicePrice,
  ServiceStatus,
} from '@domain/types';
import type {
  CardExpiryAlert,
  PaymentMethodHealth,
} from '@domain/payment-methods';
import type { CurrencyCostSummary } from '@domain/pricing';
import type {
  EndingTrialAlert,
  UnhealthyServiceAlert,
  UpcomingPaymentAlert,
} from '@domain/alerts';

export interface AuthStatusResponse {
  authRequired: boolean;
  authenticated: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PaymentMethodWithHealth extends PaymentMethod {
  health: PaymentMethodHealth;
}

export interface ServiceWithDetails extends Service {
  currentPrice: ServicePrice | null;
  priceHistory: ServicePrice[];
  methodHealth: PaymentMethodHealth;
}

export interface MigrationDetail {
  migration: CardMigration;
  oldMethod: PaymentMethod | null;
  newMethod: PaymentMethod | null;
  items: Array<{
    item: CardMigrationItem;
    service: Service | null;
    intermediary: PaymentMethod | null;
    dependentServices: Service[];
  }>;
}

export interface EnrichedOpenMigration {
  migration: CardMigration;
  oldMethod: PaymentMethod | null;
  newMethod: PaymentMethod | null;
  totalItems: number;
  doneItems: number;
}

export interface DashboardResponse {
  today: IsoDate;
  cardExpiryAlerts: CardExpiryAlert[];
  openMigrations: CardMigration[];
  openMigrationsEnriched: EnrichedOpenMigration[];
  unhealthyServices: UnhealthyServiceAlert[];
  endingTrials: EndingTrialAlert[];
  upcomingPayments: UpcomingPaymentAlert[];
  costSummaries: CurrencyCostSummary[];
}

export interface BillingEventView extends BillingEvent {
  serviceName: string;
  serviceDeleted: boolean;
}

export interface SettingsResponse {
  alertSettings: AlertSettings;
  raw: Record<string, string>;
}

export interface BackupFileInfo {
  name: string;
  sizeBytes: number;
  createdAt: string;
}

export interface CreatePaymentMethodPayload {
  name: string;
  kind: PaymentMethodKind;
  cardBrand?: CardBrand | null;
  last4?: string | null;
  expiryMonth?: number | null;
  expiryYear?: number | null;
  fundedById?: string | null;
  replacesId?: string | null;
}

export interface CreateServicePayload {
  name: string;
  kind: ServiceKind;
  categoryId?: string | null;
  paymentMethodId?: string | null;
  status?: ServiceStatus;
  intervalUnit?: IntervalUnit | null;
  intervalCount?: number | null;
  billingAnchorDate?: IsoDate | null;
  trialEndsAt?: IsoDate | null;
  paidUntil?: IsoDate | null;
  notes?: string | null;
  initialPrice?: {
    amountMinor: number;
    currency: string;
    validFrom: IsoDate;
  } | null;
}

