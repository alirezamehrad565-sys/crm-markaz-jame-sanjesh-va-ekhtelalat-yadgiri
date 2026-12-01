import type { CloudVerifyOutcome } from './state.js';

export const CF_TOKEN_GUIDE_URL = 'https://dash.cloudflare.com/profile/api-tokens';

export const CF_TOKEN_SCOPES: readonly string[] = [
  'Workers Scripts:Edit',
  'D1:Edit',
  'Account Settings:Read'
];

export type CfTokenErrorKind = 'unauthorized' | 'insufficient_scope' | 'invalid_token';

export interface CfTokenGuide {
  kind: CfTokenErrorKind;
  whatHappened: string;
  action: string;
  text: string;
  url: string;
  scopes: readonly string[];
}

const KIND_GUIDES: Record<CfTokenErrorKind, { whatHappened: string }> = {
  unauthorized: {
    whatHappened: 'کلادفلر توکن را نشناخت (۴۰۱) — توکن حذف شده، باطل شده یا ناقص کپی شده است.'
  },
  insufficient_scope: {
    whatHappened: 'توکن پذیرفته شد ولی اجازهٔ کار لازم را ندارد (۴۰۳) — محدوده‌های توکن ناقص است.'
  },
  invalid_token: {
    whatHappened: 'توکن نامعتبر است (رد اعتبارسنجی) — باید از نو ساخته شود.'
  }
};

function guideOf(kind: CfTokenErrorKind): CfTokenGuide {
  const what = KIND_GUIDES[kind].whatHappened;
  const scopesFa = CF_TOKEN_SCOPES.map((s) => `«${s}»`).join(' و ');
  const action = `در صفحهٔ توکن‌های API کلادفلر یک توکن تازه بسازید و همین‌جا وارد کنید — محدوده‌های لازم: ${scopesFa}.`;
  return {
    kind,
    whatHappened: what,
    action,
    text: `${what} ${action} لینک مستقیم: ${CF_TOKEN_GUIDE_URL}`,
    url: CF_TOKEN_GUIDE_URL,
    scopes: CF_TOKEN_SCOPES
  };
}

function textHasStatus(message: string, status: 401 | 403): boolean {
  const re = new RegExp(`(^|[^0-9])${status}([^0-9]|$)`);
  return re.test(message);
}

const UNAUTHORIZED_WORDS = ['unauthorized', 'authentication', 'missing auth'];
const FORBIDDEN_WORDS = ['forbidden', 'permission', 'not allowed', 'authorization'];
const INVALID_WORDS = ['invalid', '9109', 'token is not valid', 'نامعتبر'];

export function mapCloudflareTokenError(input: {
  status?: number | null;
  message?: string | null;
  outcome?: CloudVerifyOutcome | null;
}): CfTokenGuide | null {
  const message = (input.message ?? '').toLowerCase();
  const status = typeof input.status === 'number' ? input.status : null;

  if (status === 401 || textHasStatus(message, 401) || UNAUTHORIZED_WORDS.some((w) => message.includes(w))) {
    return guideOf('unauthorized');
  }
  if (status === 403 || textHasStatus(message, 403) || FORBIDDEN_WORDS.some((w) => message.includes(w))) {
    return guideOf('insufficient_scope');
  }

  if (input.outcome === 'invalid_token') return guideOf('invalid_token');
  if (INVALID_WORDS.some((w) => message.includes(w))) return guideOf('invalid_token');

  return null;
}
