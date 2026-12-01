import { tutorialFlagEnabled } from './flags.js';
import { createTutorialOverlay, closeTutorialOverlay } from './overlay.js';
import type { TutorialOverlay } from './overlay.js';
import type { TutDocument, TutRect } from './dom-build.js';
import { defaultTutorialDocument, findStepTarget } from './dom-build.js';
import { stepsForRole, supportedRole } from './steps.js';
import type { TutorialRole, TutorialStep } from './steps.js';
import { TUTORIAL_STATE_KEY } from './state.js';
import {
  advanceTutorialState,
  completeTutorialState,
  loadTutorialState,
  setTutorialStore,
  skipTutorialState,
  startTutorialState,
  tutorialShouldAutoStart
} from './state.js';
import type { TutorialStore } from './state.js';

export interface TutorialUser {
  role?: string | null;
}

export interface TutorialDeps {
  doc: TutDocument | null;
  navigate: (hash: string) => void;
  store: TutorialStore;
  waitForView: () => Promise<void>;
}

function defaultStore(): TutorialStore {
  const ls = (globalThis as { localStorage?: TutorialStore }).localStorage;
  return ls ?? { getItem: () => null, setItem: () => {}, removeItem: () => {} };
}

const DEFAULT_DEPS: TutorialDeps = {
  doc: null,
  navigate(hash) {
    try {
      const loc = (globalThis as { location?: { hash: string } }).location;
      if (loc) loc.hash = hash;
    } catch {
    }
  },
  store: defaultStore(),
  waitForView: () => new Promise<void>((resolve) => {
    try {
      setTimeout(() => resolve(), 450);
    } catch {
      resolve();
    }
  })
};

export type TutorialStartResult =
  | 'flag_off'
  | 'no_dom'
  | 'already_done'
  | 'unsupported_role'
  | 'started'
  | 'resumed'
  | 'rerun';

export function setTutorialDepsForTests(deps: Partial<TutorialDeps> | null): void {
  if (deps) Object.assign(DEFAULT_DEPS, deps);
  else Object.assign(DEFAULT_DEPS, { doc: null, store: defaultStore() });
}

export interface RunOptions {
  force?: boolean;
  deps?: Partial<TutorialDeps>;
}

export async function maybeStartTutorial(
  user: TutorialUser | null | undefined,
  options: RunOptions = {}
): Promise<TutorialStartResult> {
  try {
    if (!tutorialFlagEnabled()) return 'flag_off';

    const deps: TutorialDeps = { ...DEFAULT_DEPS, ...(options.deps ?? {}) };
    const doc = deps.doc ?? defaultTutorialDocument();
    if (!doc) return 'no_dom';

    const role: TutorialRole | null = supportedRole(user?.role ?? null);
    if (!role) return 'unsupported_role';

    const steps: TutorialStep[] = stepsForRole(role);
    setTutorialStore(deps.store);

    if (options.force === true) {
      closeTutorialOverlay();
      try {
        deps.store.removeItem(TUTORIAL_STATE_KEY);
      } catch {
      }
      return await launch(doc, steps, role, 0, 'rerun', deps);
    }

    const state = loadTutorialState();
    if (!tutorialShouldAutoStart(role)) return 'already_done';

    if (state.status === 'active' && state.role === role) {
      const idx = Math.min(Math.max(0, state.stepIndex), steps.length - 1);
      return await launch(doc, steps, role, idx, 'resumed', deps);
    }
    return await launch(doc, steps, role, 0, 'started', deps);
  } catch {
    return 'flag_off';
  }
}

async function launch(
  doc: TutDocument,
  steps: TutorialStep[],
  role: TutorialRole,
  startIndex: number,
  code: 'started' | 'resumed' | 'rerun',
  deps: TutorialDeps
): Promise<TutorialStartResult> {
  let startIdx = 0;
  if (code === 'resumed') {
    startIdx = Math.min(Math.max(0, startIndex), steps.length - 1);
    startTutorialState(role);
    advanceTutorialState(startIdx);
  } else {
    startTutorialState(role);
  }

  let overlay: TutorialOverlay | null = null;
  let index = startIdx;

  const gotoStep = async (i: number, save: boolean) => {
    index = Math.max(0, Math.min(i, steps.length - 1));
    if (save) advanceTutorialState(index);
    const step = steps[index];
    if ((globalThis as { location?: { hash?: string } }).location?.hash !== step.path) {
      deps.navigate(step.path);
    }
    await deps.waitForView();
    overlay?.show(index);
  };

  overlay = createTutorialOverlay(doc, steps, {
    onNext(i: number) {
      if (i >= steps.length - 1) {
        completeTutorialState();
        overlay?.close();
        return;
      }
      void gotoStep(i + 1, true);
    },
    onPrev(i: number) {
      if (i <= 0) return;
      void gotoStep(i - 1, true);
    },
    onSkip() {
      skipTutorialState();
      overlay?.close();
    }
  });

  if (!overlay) return 'no_dom';
  await gotoStep(startIdx, false);
  return code;
}

export function tutorialTargetRect(doc: TutDocument, step: TutorialStep): TutRect | null {
  return findStepTarget(doc, step.selector);
}
