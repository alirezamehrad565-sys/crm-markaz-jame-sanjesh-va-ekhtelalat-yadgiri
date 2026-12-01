export type TutorialStatus = 'not_started' | 'active' | 'completed' | 'skipped';

export interface TutorialStateRecord {
  status: TutorialStatus;
  stepIndex: number;
  role: string | null;
  updatedAt: string | null;
}

export const TUTORIAL_STATE_KEY = 'tutorial_state';

export interface TutorialStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const localStorageStore: TutorialStore = {
  getItem(key) {
    try {
      const ls = (globalThis as { localStorage?: TutorialStore }).localStorage;
      return ls ? ls.getItem(key) : null;
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      const ls = (globalThis as { localStorage?: TutorialStore }).localStorage;
      if (ls) ls.setItem(key, value);
    } catch {
    }
  },
  removeItem(key) {
    try {
      const ls = (globalThis as { localStorage?: TutorialStore }).localStorage;
      if (ls) ls.removeItem(key);
    } catch {
    }
  }
};

let activeStore: TutorialStore = localStorageStore;

export function setTutorialStore(store: TutorialStore | null): void {
  activeStore = store ?? localStorageStore;
}

export function emptyTutorialState(): TutorialStateRecord {
  return { status: 'not_started', stepIndex: 0, role: null, updatedAt: null };
}

export function loadTutorialState(): TutorialStateRecord {
  let raw: string | null = null;
  try {
    raw = activeStore.getItem(TUTORIAL_STATE_KEY);
  } catch {
    return emptyTutorialState();
  }
  if (!raw) return emptyTutorialState();
  try {
    const parsed = JSON.parse(raw) as Partial<TutorialStateRecord> | null;
    if (!parsed || typeof parsed !== 'object') return emptyTutorialState();
    const status = parsed.status;
    if (status !== 'not_started' && status !== 'active' && status !== 'completed' && status !== 'skipped') {
      return emptyTutorialState();
    }
    const stepIndex = typeof parsed.stepIndex === 'number' && Number.isFinite(parsed.stepIndex) && parsed.stepIndex >= 0
      ? Math.trunc(parsed.stepIndex)
      : 0;
    const role = typeof parsed.role === 'string' ? parsed.role : null;
    const updatedAt = typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null;
    return { status, stepIndex, role, updatedAt };
  } catch {
    return emptyTutorialState();
  }
}

function persist(rec: TutorialStateRecord): TutorialStateRecord {
  const withTime: TutorialStateRecord = { ...rec, updatedAt: new Date().toISOString() };
  try {
    activeStore.setItem(TUTORIAL_STATE_KEY, JSON.stringify(withTime));
  } catch {
  }
  return withTime;
}

export function startTutorialState(role: string | null): TutorialStateRecord {
  const cur = loadTutorialState();
  if (cur.status === 'active') return cur;
  return persist({ status: 'active', stepIndex: 0, role, updatedAt: cur.updatedAt });
}

export function advanceTutorialState(stepIndex: number): TutorialStateRecord {
  const cur = loadTutorialState();
  if (cur.status !== 'active') return cur;
  return persist({ ...cur, stepIndex: Math.max(0, Math.trunc(stepIndex)) });
}

export function completeTutorialState(): TutorialStateRecord {
  const cur = loadTutorialState();
  if (cur.status !== 'active') return cur;
  return persist({ ...cur, status: 'completed', stepIndex: 0 });
}

export function skipTutorialState(): TutorialStateRecord {
  const cur = loadTutorialState();
  if (cur.status !== 'active') return cur;
  return persist({ ...cur, status: 'skipped', stepIndex: 0 });
}

export function resetTutorialState(): TutorialStateRecord {
  return persist(emptyTutorialState());
}

export function tutorialShouldAutoStart(role: string | null): boolean {
  const cur = loadTutorialState();
  if (cur.status === 'not_started') return true;
  if (cur.status === 'active' && (cur.role === null || cur.role === role)) return true;
  return false;
}
