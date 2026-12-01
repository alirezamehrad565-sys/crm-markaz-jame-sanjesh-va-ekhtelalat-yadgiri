export interface TutorialFeatureFlags {
  enabled: boolean;
}

export const TUTORIAL_FEATURE: TutorialFeatureFlags = { enabled: false };

export function desktopShellChannel(): boolean {
  return (globalThis as Record<string, unknown>)['__DESKTOP_SHELL__'] === true;
}

export function shellFeatureEnabled(key: 'tutorial' | 'setup'): boolean {
  if (!desktopShellChannel()) return false;
  const features = (globalThis as Record<string, unknown>)['__DESKTOP_FEATURES__'] as
    | { tutorial?: boolean; setup?: boolean }
    | undefined;
  return features?.[key] === true;
}

export function tutorialFlagEnabled(): boolean {
  return TUTORIAL_FEATURE.enabled === true || shellFeatureEnabled('tutorial');
}
