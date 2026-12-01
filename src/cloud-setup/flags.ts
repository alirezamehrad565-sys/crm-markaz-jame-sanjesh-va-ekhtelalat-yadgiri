export interface SetupFeatureFlags {
  enabled: boolean;
}

export const SETUP_FEATURE: SetupFeatureFlags = { enabled: false };

export function desktopShellChannel(): boolean {
  return (globalThis as Record<string, unknown>)['__DESKTOP_SHELL__'] === true;
}

interface ShellFeatures {
  tutorial?: boolean;
  setup?: boolean;
}

export function shellFeatureEnabled(key: 'tutorial' | 'setup'): boolean {
  if (!desktopShellChannel()) return false;
  const features = (globalThis as Record<string, unknown>)['__DESKTOP_FEATURES__'] as
    | ShellFeatures
    | undefined;
  return features?.[key] === true;
}

export function setupFlagEnabled(): boolean {
  return SETUP_FEATURE.enabled === true || shellFeatureEnabled('setup');
}
