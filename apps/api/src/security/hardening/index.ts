// Security Hardening Module
// This module provides comprehensive security hardening capabilities including:
// - Content Security Policy (CSP) and security headers
// - Secure cookie management and HTTPS enforcement
// - JWT token rotation and management
// - KMS integration and BYOK encryption
// - DLP guardrails for AI processing
// - Security auditing and penetration testing
// - Incident response and forensic logging

export { SecurityHardeningService } from './security-hardening-service';
export { CSPMiddleware } from './csp-middleware';
export { SecureCookieManager } from './secure-cookies';
export { JWTRotationManager } from './jwt-rotation';
export { KMSIntegration } from './kms-integration';
export { BYOKEncryptionService } from './byok-encryption';
export { DLPGuardrailService } from './dlp-guardrails';
export { SecurityAuditService } from './security-audit';
export { IncidentResponseService } from './incident-response';

// Export routes
export { default as securityHardeningRoutes } from './routes';

// Export types
export type {
  SecurityHardeningConfig,
  CSPConfig,
  SecureCookieConfig,
  JWTConfig,
  TokenPair,
  JWTPayload,
  KMSConfig,
  EncryptedData,
  BYOKConfig,
  EncryptedDocument,
  PIIPattern,
  DLPConfig,
  DLPResult,
  SecurityAuditConfig,
  VulnerabilityReport,
  PenetrationTestResult,
  SBOM,
  SecurityIncident,
  ForensicData,
  IncidentTimelineEntry
} from './security-hardening-service';

// Utility functions for easy integration
export const createSecurityHardeningService = (config?: any) => {
  return new SecurityHardeningService(config);
};

export const getSecurityMiddleware = (config?: any) => {
  const service = new SecurityHardeningService(config);
  return service.getSecurityMiddleware();
};

// Default configuration for common compliance requirements
export const COMPLIANCE_CONFIGS = {
  SOC2: {
    csp: { enabled: true, reportOnly: false },
    cookies: { secure: true, httpOnly: true, sameSite: 'strict' as const },
    jwt: { rotationEnabled: true, accessTokenExpiry: '15m' },
    dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true },
    audit: { enablePenetrationTesting: true, enableDependencyAudit: true }
  },
  GDPR: {
    csp: { enabled: true, reportOnly: false },
    cookies: { secure: true, httpOnly: true, sameSite: 'strict' as const },
    jwt: { rotationEnabled: true, accessTokenExpiry: '15m' },
    dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true, auditEnabled: true },
    audit: { enableDependencyAudit: true, enableSBOMGeneration: true }
  },
  HIPAA: {
    csp: { enabled: true, reportOnly: false },
    cookies: { secure: true, httpOnly: true, sameSite: 'strict' as const, maxAge: 8 * 60 * 60 * 1000 }, // 8 hours
    jwt: { rotationEnabled: true, accessTokenExpiry: '10m' }, // Shorter for healthcare
    dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true, auditEnabled: true },
    audit: { enablePenetrationTesting: true, enableDependencyAudit: true, enableSBOMGeneration: true },
    incidentResponse: { enabled: true, autoContainment: true, alertingEnabled: true }
  },
  PCI_DSS: {
    csp: { enabled: true, reportOnly: false },
    cookies: { secure: true, httpOnly: true, sameSite: 'strict' as const, maxAge: 15 * 60 * 1000 }, // 15 minutes
    jwt: { rotationEnabled: true, accessTokenExpiry: '5m' }, // Very short for payment systems
    dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true, auditEnabled: true },
    audit: { enablePenetrationTesting: true, enableDependencyAudit: true, enableVulnerabilityScanning: true },
    incidentResponse: { enabled: true, autoContainment: true, alertingEnabled: true }
  },
  ISO27001: {
    csp: { enabled: true, reportOnly: false },
    cookies: { secure: true, httpOnly: true, sameSite: 'strict' as const },
    jwt: { rotationEnabled: true, accessTokenExpiry: '15m' },
    dlp: { enabled: true, maskingEnabled: true, blockingEnabled: true, auditEnabled: true },
    audit: { enablePenetrationTesting: true, enableDependencyAudit: true, enableSBOMGeneration: true },
    incidentResponse: { enabled: true, autoContainment: false, alertingEnabled: true }
  }
};

// Helper function to create service with compliance preset
export const createComplianceService = (standard: keyof typeof COMPLIANCE_CONFIGS, customConfig?: any) => {
  const baseConfig = COMPLIANCE_CONFIGS[standard];
  const finalConfig = customConfig ? { ...baseConfig, ...customConfig } : baseConfig;
  return new SecurityHardeningService(finalConfig);
};