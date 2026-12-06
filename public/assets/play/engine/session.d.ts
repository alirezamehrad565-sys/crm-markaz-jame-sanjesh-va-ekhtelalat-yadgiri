export function calmDebriefMarkup(): string;
export function runSession(ctx: {
  root: HTMLElement;
  stage: HTMLElement;
  bubble?: HTMLElement | null;
  bar?: HTMLElement | null;
  basketEl?: HTMLElement | null;
  countEl?: HTMLElement | null;
  api: {
    nextItem(): Promise<unknown>;
    submit(payload: Record<string, unknown>): Promise<unknown>;
    finish(payload: Record<string, unknown>): Promise<unknown>;
  };
  protocol: Record<string, unknown>;
  kind: Record<string, unknown>;
  hint: Record<string, unknown> | null;
  stageMeta?: Record<string, unknown> | null;
  resume?: Record<string, unknown> | null;
  onNetworkFail(): void;
}): Promise<{ summary: Record<string, unknown>; starCount: number; machine: unknown }>;
