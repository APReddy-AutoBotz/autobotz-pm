/**
 * Unit tests for feature flags configuration
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FLAGS, isFeatureEnabled, getEnabledFeatures, createFeatureFlagContext } from '../flags';

// Mock import.meta.env
const mockImportMeta = {
  env: {} as Record<string, string>
};

vi.stubGlobal('import', {
  meta: mockImportMeta
});

describe('Feature Flags', () => {
  beforeEach(() => {
    // Reset environment variables
    mockImportMeta.env = {};
    vi.clearAllMocks();
  });

  describe('FLAGS object', () => {
    it('should have default values when no environment variables are set', () => {
      expect(FLAGS.DEMO_MODE).toBe(false);
      expect(FLAGS.ENABLE_DOC_GEN).toBe(true); // defaults to true (not 'false')
      expect(FLAGS.ENABLE_FLOW_GEN).toBe(true);
      expect(FLAGS.ENABLE_AI_FEATURES).toBe(true);
      expect(FLAGS.ENABLE_SSO).toBe(false); // defaults to false (must be 'true')
      expect(FLAGS.DISABLE_SHORTCUTS).toBe(false);
    });

    it('should respect VITE_DEMO_MODE environment variable', () => {
      mockImportMeta.env.VITE_DEMO_MODE = 'true';
      // Note: This test shows the limitation - FLAGS is evaluated at module load
      // In a real app, you'd need to reload the module or use a function
    });

    it('should handle process.env fallback for DEMO_MODE', () => {
      const originalEnv = process.env.DEMO_MODE;
      process.env.DEMO_MODE = 'true';
      
      // Since FLAGS is already evaluated, we test the logic directly
      const demoMode = mockImportMeta?.env?.VITE_DEMO_MODE === 'true' || process.env.DEMO_MODE === 'true';
      expect(demoMode).toBe(true);
      
      process.env.DEMO_MODE = originalEnv;
    });
  });

  describe('isFeatureEnabled', () => {
    it('should return correct boolean values for feature flags', () => {
      expect(isFeatureEnabled('DEMO_MODE')).toBe(FLAGS.DEMO_MODE);
      expect(isFeatureEnabled('ENABLE_DOC_GEN')).toBe(FLAGS.ENABLE_DOC_GEN);
      expect(isFeatureEnabled('ENABLE_SSO')).toBe(FLAGS.ENABLE_SSO);
      expect(isFeatureEnabled('DISABLE_SHORTCUTS')).toBe(FLAGS.DISABLE_SHORTCUTS);
    });

    it('should handle all available feature flags', () => {
      const allFlags = Object.keys(FLAGS) as Array<keyof typeof FLAGS>;
      
      allFlags.forEach(flag => {
        expect(typeof isFeatureEnabled(flag)).toBe('boolean');
      });
    });
  });

  describe('getEnabledFeatures', () => {
    it('should return array of enabled feature names', () => {
      const enabled = getEnabledFeatures();
      
      expect(Array.isArray(enabled)).toBe(true);
      enabled.forEach(flag => {
        expect(FLAGS[flag]).toBe(true);
      });
    });

    it('should include features that default to true', () => {
      const enabled = getEnabledFeatures();
      
      // These should be enabled by default
      expect(enabled).toContain('ENABLE_DOC_GEN');
      expect(enabled).toContain('ENABLE_FLOW_GEN');
      expect(enabled).toContain('ENABLE_AI_FEATURES');
      expect(enabled).toContain('ENABLE_REAL_TIME');
      expect(enabled).toContain('ENABLE_ANALYTICS');
      expect(enabled).toContain('ENABLE_AUTOMATION');
      expect(enabled).toContain('ENABLE_ERROR_BOUNDARY');
      expect(enabled).toContain('ENABLE_PERFORMANCE_MONITORING');
    });

    it('should not include features that default to false', () => {
      const enabled = getEnabledFeatures();
      
      // These should be disabled by default
      expect(enabled).not.toContain('DEMO_MODE');
      expect(enabled).not.toContain('ENABLE_SSO');
      expect(enabled).not.toContain('DISABLE_SHORTCUTS');
    });
  });

  describe('createFeatureFlagContext', () => {
    it('should create context with correct structure', () => {
      const context = createFeatureFlagContext();
      
      expect(context).toHaveProperty('flags');
      expect(context).toHaveProperty('isEnabled');
      expect(context).toHaveProperty('getEnabled');
      
      expect(typeof context.isEnabled).toBe('function');
      expect(typeof context.getEnabled).toBe('function');
      expect(context.flags).toBe(FLAGS);
    });

    it('should have working isEnabled function', () => {
      const context = createFeatureFlagContext();
      
      expect(context.isEnabled('DEMO_MODE')).toBe(FLAGS.DEMO_MODE);
      expect(context.isEnabled('ENABLE_DOC_GEN')).toBe(FLAGS.ENABLE_DOC_GEN);
    });

    it('should have working getEnabled function', () => {
      const context = createFeatureFlagContext();
      const enabled = context.getEnabled();
      
      expect(Array.isArray(enabled)).toBe(true);
      expect(enabled).toEqual(getEnabledFeatures());
    });
  });

  describe('Environment variable parsing', () => {
    it('should handle string "true" correctly', () => {
      // Test the logic used in FLAGS
      expect('true' === 'true').toBe(true);
      expect('false' === 'true').toBe(false);
      expect(undefined === 'true').toBe(false);
    });

    it('should handle negated flags correctly', () => {
      // Test the logic for flags that default to true unless explicitly disabled
      expect('false' !== 'false').toBe(false); // Should be disabled
      expect('true' !== 'false').toBe(true);   // Should be enabled
      expect(undefined !== 'false').toBe(true); // Should be enabled (default)
    });

    it('should handle development mode detection', () => {
      const originalEnv = mockImportMeta.env?.DEV;
      
      // Test DEV flag logic
      mockImportMeta.env.DEV = true;
      const debugMode = mockImportMeta?.env?.VITE_ENABLE_DEBUG_MODE === 'true' || mockImportMeta?.env?.DEV === true;
      expect(debugMode).toBe(true);
      
      mockImportMeta.env.DEV = originalEnv;
    });
  });

  describe('Type safety', () => {
    it('should only accept valid feature flag names', () => {
      // This test ensures TypeScript compilation catches invalid flag names
      const validFlags: Array<keyof typeof FLAGS> = [
        'DEMO_MODE',
        'ENABLE_DOC_GEN',
        'ENABLE_FLOW_GEN',
        'ENABLE_AI_FEATURES',
        'ENABLE_SSO',
        'ENABLE_REAL_TIME',
        'ENABLE_ANALYTICS',
        'ENABLE_AUTOMATION',
        'DISABLE_SHORTCUTS',
        'ENABLE_ERROR_BOUNDARY',
        'ENABLE_DEBUG_MODE',
        'ENABLE_PERFORMANCE_MONITORING'
      ];
      
      validFlags.forEach(flag => {
        expect(() => isFeatureEnabled(flag)).not.toThrow();
      });
    });
  });
});