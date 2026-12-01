export const CONTENT_KINDS = ['exercise', 'card', 'document', 'plan', 'doc', 'clearbook'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  exercise: 'تمرین / کارت آماده',
  card: 'بازی آماده',
  document: 'سند خام',
  plan: 'طرح درمان',
  doc: 'سند خام',
  clearbook: 'کلر بوک مرکز'
};

export interface NetworkScore {
  score: number;
  refs: number;
  uses: number;
  refScore: number;
  useScore: number;
  formulaVersion: number;
  source: string;
  generatedAt?: string | null;
}

export type ContentStatus = 'draft' | 'queued' | 'submitted' | 'withdrawn' | 'published';

export interface NetworkContentRecord {
  id: string;
  kind: ContentKind;
  kindLabel: string;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  subcategory: string | null;
  authorName: string | null;
  coAuthorName: string | null;
  fileName: string | null;
  fileSize: number | null;
  externalUrl: string | null;
  quality: Record<string, unknown> | null;
  score: NetworkScore | null;
  origin: 'local' | 'cp';
  status: ContentStatus;
  sourceCenter: string | null;
  sourceRef: string | null;
  active: boolean;
  submittedAt: string | null;
  syncedAt: string | null;
  createdBy: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentListOpts {
  kind?: ContentKind;
  origin?: 'local' | 'cp';
  q?: string;
  limit: number;
  offset: number;
}

export interface NewContentInput {
  kind: ContentKind;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  sourceRef?: string | null;
  queueNow?: boolean;
}

export interface ContentListResult {
  items: NetworkContentRecord[];
  hasMore: boolean;
  counts: { local: number; network: number };
}

export interface NetworkContentDeps {
  db: import('@core/db').DbClient;
  audit: import('@core/audit').AuditWriter;
}

export interface NetworkContentService {
  list(opts: ContentListOpts): Promise<ContentListResult>;
  get(id: string): Promise<NetworkContentRecord | null>;
  create(actor: { id: string }, input: NewContentInput): Promise<NetworkContentRecord>;
  queue(actor: { id: string }, id: string): Promise<NetworkContentRecord>;
  withdraw(actor: { id: string }, id: string): Promise<NetworkContentRecord>;
  installFromNetwork(actor: { id: string }, id: string): Promise<{ localExerciseId: string; title: string }>;
  cpFile(id: string): Promise<{ bytes: ArrayBuffer; mime: string; fileName: string } | undefined>;
}
