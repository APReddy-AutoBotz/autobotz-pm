/**
 * Feature flags configuration for web application
 * Environment-based feature toggles for safe deployment
 */

export const FLAGS = {
  // Demo mode - returns mock data without authentication
  DEMO_MODE: import.meta?.env?.VITE_DEMO_MODE === 'true' || process.env.DEMO_MODE === 'true',
  
  // AI Features
  ENABLE_DOC_GEN: import.meta?.env?.VITE_ENABLE_DOC_GEN !== 'false',
  ENABLE_FLOW_GEN: import.meta?.env?.VITE_ENABLE_FLOW_GEN !== 'false',
  ENABLE_AI_FEATURES: import.meta?.env?.VITE_ENABLE_AI_FEATURES !== 'false',
  
  // Enterprise Features
  ENABLE_SSO: import.meta?.env?.VITE_ENABLE_SSO === 'true',
  ENABLE_REAL_TIME: import.meta?.env?.VITE_ENABLE_REAL_TIME !== 'false',
  ENABLE_ANALYTICS: import.meta?.env?.VITE_ENABLE_ANALYTICS !== 'false',
  ENABLE_AUTOMATION: import.meta?.env?.VITE_ENABLE_AUTOMATION !== 'false',
  
  // Safety Features
  DISABLE_SHORTCUTS: import.meta?.env?.VITE_DISABLE_SHORTCUTS === 'true',
  ENABLE_ERROR_BOUNDARY: import.meta?.env?.VITE_ENABLE_ERROR_BOUNDARY !== 'false',
  
  // Development Features
  ENABLE_DEBUG_MODE: import.meta?.env?.VITE_ENABLE_DEBUG_MODE === 'true' || import.meta?.env?.DEV === true,
  ENABLE_PERFORMANCE_MONITORING: import.meta?.env?.VITE_ENABLE_PERFORMANCE_MONITORING !== 'false'
} as const;

export type FeatureFlag = keyof typeof FLAGS;

/**
 * Check if a feature flag is enabled
 */
export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return FLAGS[flag];
}

/**
 * Get all enabled features
 */
export function getEnabledFeatures(): FeatureFlag[] {
  return Object.entries(FLAGS)
    .filter(([, enabled]) => enabled)
    .map(([flag]) => flag as FeatureFlag);
}

/**
 * Feature flag context for React components
 */
export interface FeatureFlagContext {
  flags: typeof FLAGS;
  isEnabled: (flag: FeatureFlag) => boolean;
  getEnabled: () => FeatureFlag[];
}

/**
 * Create feature flag context
 */
export function createFeatureFlagContext(): FeatureFlagContext {
  return {
    flags: FLAGS,
    isEnabled: isFeatureEnabled,
    getEnabled: getEnabledFeatures
  };
}