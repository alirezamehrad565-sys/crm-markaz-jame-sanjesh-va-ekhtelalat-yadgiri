import type { AuthContext } from '@core/shared';
import type { DbClient } from '@core/db';
import type { AuditWriter } from '@core/audit';
import type { Logger } from '@core/logger';
import type { ObjectStore } from '@core/storage';


export interface FinanceDeps {
  db: DbClient;
  audit: AuditWriter;
  logger: Logger;
  storage: ObjectStore;
}

export interface FinanceSummary {
  budgetTotal: number;
  donationsTotal: number;
  invoicesTotal: number;
  balance: number;
}

export interface BudgetRecord {
  id: string;
  title: string;
  amount: number;
  periodFrom: string | null;
  periodTo: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceAttachmentMeta {
  id: string;
  filename: string;
  mime: string;
  size: number;
}

export interface InvoiceRecord {
  id: string;
  title: string;
  amount: number;
  invoiceDate: string;
  category: string;
  description: string;
  attachment: InvoiceAttachmentMeta | null;
  createdAt: string;
  updatedAt: string;
}

export interface DonationRecord {
  id: string;
  donorName: string;
  amount: number;
  donationDate: string;
  studentId: string | null;
  studentName: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceListOpts {
  from?: string;
  to?: string;
  q?: string;
  studentId?: string;
}

// یافتهٔ ۴ دور ۶: سطرهای صفحه با سقف LIST_LIMIT کنار جمع/تعداد کل دامنهٔ فیلترشده (نه فقط صفحه)
// برمی‌گردد تا گزارش چاپی/CSV نتواند جمعی چاپ کند که با سطرهایش نخواند.
export interface FinanceListPage<T> {
  items: T[];
  totalAmount: number;
  totalCount: number;
}

export interface FinanceFileBytesInput {
  filename: string;
  mimeType: string;
  segments: Uint8Array[];
  size: number;
}

export interface FinanceAttachmentFile {
  attachmentId: string;
  bytes: Uint8Array;
  filename: string;
  mime: string;
}

export interface NewBudgetInput {
  title: string;
  amount: number;
  periodFrom: string | null;
  periodTo: string | null;
  notes: string;
}

export interface UpdateBudgetInput {
  title?: string;
  amount?: number;
  periodFrom?: string | null;
  periodTo?: string | null;
  notes?: string;
  // گارد رقابتی (یافتهٔ ۵ دور ۶): اگر کلاینت updated_at رکورد را بفرستد، UPDATE فقط با همان نسخه انجام می‌شود
  // و بی‌مقایسه‌بودن یعنی ۴۰۹ — ارسال‌نکردنش رفتار قدیمی (بدون گارد) را می‌ماند
  expectedUpdatedAt?: string;
}

export interface NewInvoiceInput {
  title: string;
  amount: number;
  invoiceDate: string;
  category: string;
  description: string;
}

export interface UpdateInvoiceInput {
  title?: string;
  amount?: number;
  invoiceDate?: string;
  category?: string;
  description?: string;
  // گارد رقابتی (یافتهٔ ۵ دور ۶) — CAS روی updated_at
  expectedUpdatedAt?: string;
}

export interface NewDonationInput {
  donorName: string;
  amount: number;
  donationDate: string;
  studentId: string | null;
  note: string;
}

export interface UpdateDonationInput {
  donorName?: string;
  amount?: number;
  donationDate?: string;
  studentId?: string | null;
  note?: string;
  // گارد رقابتی (یافتهٔ ۵ دور ۶) — CAS روی updated_at
  expectedUpdatedAt?: string;
}

export interface FinanceService {
  summary(opts: { from?: string; to?: string }): Promise<FinanceSummary>;

  listBudgets(): Promise<BudgetRecord[]>;
  createBudget(input: NewBudgetInput, actor: AuthContext): Promise<BudgetRecord>;
  updateBudget(id: string, input: UpdateBudgetInput, actor: AuthContext): Promise<BudgetRecord>;
  removeBudget(id: string, actor: AuthContext, expectedUpdatedAt?: string): Promise<{ id: string }>;

  listInvoices(opts: FinanceListOpts): Promise<FinanceListPage<InvoiceRecord>>;
  createInvoice(input: NewInvoiceInput, actor: AuthContext): Promise<InvoiceRecord>;
  updateInvoice(id: string, input: UpdateInvoiceInput, actor: AuthContext): Promise<InvoiceRecord>;
  removeInvoice(id: string, actor: AuthContext, expectedUpdatedAt?: string): Promise<{ id: string }>;

  setInvoiceAttachment(id: string, file: FinanceFileBytesInput, actor: AuthContext): Promise<InvoiceRecord>;
  getInvoiceAttachmentFile(id: string): Promise<FinanceAttachmentFile | null>;
  removeInvoiceAttachment(id: string, actor: AuthContext): Promise<InvoiceRecord>;

  listDonations(opts: FinanceListOpts): Promise<FinanceListPage<DonationRecord>>;
  createDonation(input: NewDonationInput, actor: AuthContext): Promise<DonationRecord>;
  updateDonation(id: string, input: UpdateDonationInput, actor: AuthContext): Promise<DonationRecord>;
  removeDonation(id: string, actor: AuthContext, expectedUpdatedAt?: string): Promise<{ id: string }>;
}
