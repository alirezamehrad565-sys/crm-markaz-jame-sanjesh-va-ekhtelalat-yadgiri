import type { SendResult } from '../types';

export interface SendDocumentOptions {
  token: string;
  chatId: string;
  filename: string;
  bytes: Uint8Array;
  mime?: string;
  caption?: string;
  apiBase?: string;
  fetchImpl?: typeof fetch;
}

export interface BaleApiResponse {
  ok?: boolean;
  result?: { message_id?: number | string };
  description?: string;
  error_code?: number;
}

export type { SendResult };
