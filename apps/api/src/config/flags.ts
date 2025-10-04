/**
 * Feature flags configuration for API server
 * Environment-based feature toggles for safe deployment
 */

export const FLAGS = {
  // Demo mode - returns mock data without persistence
  DEMO_MODE: process.env.DEMO_MODE === 'true',
  
  // AI Features
  ENABLE_AI: process.env.ENABLE_AI === '1',
  AI_PROVIDER: process.env.AI_PROVIDER || 'mock', // openai, azure, mock
  
  // Enterprise Features
  ENABLE_SSO: process.env.ENABLE_SSO === 'true',
  ENABLE_SCIM: process.env.ENABLE_SCIM === 'true',
  ENABLE_WEBHOOKS: process.env.ENABLE_WEBHOOKS !== 'false',
  ENABLE_BACKGROUND_JOBS: process.env.ENABLE_BACKGROUND_JOBS !== 'false',
  ENABLE_ANALYTICS: process.env.ENABLE_ANALYTICS !== 'false',
  ENABLE_AUDIT_LOGGING: process.env.ENABLE_AUDIT_LOGGING !== 'false',
  
  // Security Features
  ENABLE_RATE_LIMITING: process.env.ENABLE_RATE_LIMITING !== 'false',
  ENABLE_CORS_VALIDATION: process.env.ENABLE_CORS_VALIDATION !== 'false',
  
  // Development Features
  ENABLE_DEBUG_LOGGING: process.env.NODE_ENV === 'development' || process.env.ENABLE_DEBUG_LOGGING === 'true',
  ENABLE_API_DOCS: process.env.ENABLE_API_DOCS !== 'false',
  ENABLE_HEALTH_CHECKS: process.env.ENABLE_HEALTH_CHECKS !== 'false'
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
 * Validate required environment variables for enabled features
 */
export function validateFeatureConfiguration(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // AI features require API keys
  if (FLAGS.ENABLE_AI) {
    if (FLAGS.AI_PROVIDER === 'openai' && !process.env.OPENAI_API_KEY) {
      errors.push('OPENAI_API_KEY is required when AI_PROVIDER=openai');
    }
    if (FLAGS.AI_PROVIDER === 'azure' && (!process.env.AZURE_OPENAI_API_KEY || !process.env.AZURE_OPENAI_ENDPOINT)) {
      errors.push('AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT are required when AI_PROVIDER=azure');
    }
  }
  
  // SSO requires configuration
  if (FLAGS.ENABLE_SSO && !process.env.SSO_ENTITY_ID) {
    errors.push('SSO_ENTITY_ID is required when ENABLE_SSO=true');
  }
  
  // Background jobs require Redis
  if (FLAGS.ENABLE_BACKGROUND_JOBS && !process.env.REDIS_URL) {
    errors.push('REDIS_URL is required when ENABLE_BACKGROUND_JOBS=true');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Log feature flag status on startup
 */
export function logFeatureStatus(): void {
  const enabled = getEnabledFeatures();
  const validation = validateFeatureConfiguration();
  
  console.log('🚀 Feature Flags Status:');
  console.log(`   Enabled: ${enabled.join(', ')}`);
  
  if (!validation.valid) {
    console.warn('⚠️  Configuration Issues:');
    validation.errors.forEach(error => console.warn(`   - ${error}`));
  }
  
  if (FLAGS.DEMO_MODE) {
    console.log('🎭 Demo Mode: All API calls will return mock data');
  }
}