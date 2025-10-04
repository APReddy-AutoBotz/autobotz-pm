import { CSPMiddleware } from './csp-middleware';
import { SecureCookieManager } from './secure-cookies';
import { JWTRotationManager } from './jwt-rotation';
import { KMSIntegration } from './kms-integration';
import { BYOKEncryptionService } from './byok-encryption';
import { DLPGuardrailService } from './dlp-guardrails';
import { SecurityAuditService } from './security-audit';
import { IncidentResponseService } from './incident-response';

export interface SecurityHardeningConfig {
  csp: {
    enabled: boolean;
    reportOnly: boolean;
    reportUri?: string;
  };
  cookies: {
    secure: boolean;
    httpOnly: boolean;
    sameSite: 'strict' | 'lax' | 'none';
    maxAge: number;
  };
  jwt: {
    accessTokenExpiry: string;
    refreshTokenExpiry: string;
    rotationEnabled: boolean;
  };
  kms: {
    provider: 'aws' | 'azure' | 'gcp' | 'vault' | 'local';
    keyId?: string;
    region?: string;
  };
  dlp: {
    enabled: boolean;
    maskingEnabled: boolean;
    blockingEnabled: boolean;
    auditEnabled: boolean;
  };
  audit: {
    enablePenetrationTesting: boolean;
    enableDependencyAudit: boolean;
    enableSBOMGeneration: boolean;
    reportFormat: 'json' | 'html' | 'pdf';
  };
  incidentResponse: {
    enabled: boolean;
    autoContainment: boolean;
    alertingEnabled: boolean;
  };
}

export class SecurityHardeningService {
  private config: SecurityHardeningConfig;
  private jwtManager!: JWTRotationManager;
  private kmsIntegration!: KMSIntegration;
  private byokEncryption!: BYOKEncryptionService;
  private dlpService!: DLPGuardrailService;
  private auditService!: SecurityAuditService;
  private incidentResponse!: IncidentResponseService;

  constructor(config?: Partial<SecurityHardeningConfig>) {
    this.config = {
      csp: {
        enabled: true,
        reportOnly: process.env.NODE_ENV === 'development',
        ...(process.env.CSP_REPORT_URI && { reportUri: process.env.CSP_REPORT_URI })
      },
      cookies: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'strict',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      },
      jwt: {
        accessTokenExpiry: '15m',
        refreshTokenExpiry: '7d',
        rotationEnabled: true
      },
      kms: {
        provider: (process.env.KMS_PROVIDER as any) || 'local',
        ...(process.env.KMS_KEY_ID && { keyId: process.env.KMS_KEY_ID }),
        ...(process.env.KMS_REGION && { region: process.env.KMS_REGION })
      },
      dlp: {
        enabled: true,
        maskingEnabled: true,
        blockingEnabled: process.env.NODE_ENV === 'production',
        auditEnabled: true
      },
      audit: {
        enablePenetrationTesting: true,
        enableDependencyAudit: true,
        enableSBOMGeneration: true,
        reportFormat: 'json'
      },
      incidentResponse: {
        enabled: true,
        autoContainment: false,
        alertingEnabled: true
      },
      ...config
    };

    this.initializeServices();
  }

  private initializeServices(): void {
    // Initialize JWT rotation manager
    this.jwtManager = new JWTRotationManager({
      accessTokenExpiry: this.config.jwt.accessTokenExpiry,
      refreshTokenExpiry: this.config.jwt.refreshTokenExpiry
    });

    // Initialize KMS integration
    this.kmsIntegration = new KMSIntegration(this.config.kms);

    // Initialize BYOK encryption
    this.byokEncryption = new BYOKEncryptionService(this.kmsIntegration);

    // Initialize DLP service
    this.dlpService = new DLPGuardrailService(this.config.dlp);

    // Initialize audit service
    this.auditService = new SecurityAuditService(this.config.audit);

    // Initialize incident response
    this.incidentResponse = new IncidentResponseService();
  }

  // Security middleware setup
  getSecurityMiddleware() {
    const middleware = [];

    // CSP middleware
    if (this.config.csp.enabled) {
      const cspConfig: any = {
        reportOnly: this.config.csp.reportOnly
      };
      if (this.config.csp.reportUri) {
        cspConfig.reportUri = this.config.csp.reportUri;
      }
      middleware.push(CSPMiddleware.create(cspConfig));
      middleware.push(CSPMiddleware.reportViolation);
    }

    // Secure headers and cookies
    middleware.push(SecureCookieManager.secureHeaders);
    middleware.push(SecureCookieManager.cookieParser);
    middleware.push(SecureCookieManager.createSessionMiddleware(this.config.cookies));

    return middleware;
  }

  // JWT token management
  async generateTokens(payload: any) {
    return this.jwtManager.generateTokenPair(payload);
  }

  async verifyToken(token: string) {
    return this.jwtManager.verifyAccessToken(token);
  }

  async refreshTokens(refreshToken: string, userPayload: any) {
    return this.jwtManager.refreshTokens(refreshToken, userPayload);
  }

  async revokeUserTokens(userId: string) {
    this.jwtManager.revokeAllUserTokens(userId);
  }

  // BYOK encryption
  async configureBYOK(organizationId: string, keyId: string) {
    return this.byokEncryption.configureBYOK({
      organizationId,
      keyId,
      rotationPolicy: {
        enabled: true,
        intervalDays: 90,
        maxKeyAge: 365
      },
      encryptionAlgorithm: 'aes-256-gcm'
    });
  }

  async encryptDocument(organizationId: string, content: string, documentId?: string) {
    return this.byokEncryption.encryptDocument(organizationId, content, documentId);
  }

  async decryptDocument(encryptedDoc: any) {
    return this.byokEncryption.decryptDocument(encryptedDoc);
  }

  async rotateEncryptionKeys(organizationId: string) {
    return this.byokEncryption.bulkRotateKeys(organizationId);
  }

  // DLP guardrails
  async processAIPrompt(text: string, organizationId: string, modelName?: string) {
    return this.dlpService.processAIPrompt(text, organizationId, modelName);
  }

  async validateModelCompliance(modelName: string) {
    return this.dlpService.validateModelCompliance(modelName);
  }

  getDLPMetrics(organizationId: string) {
    return this.dlpService.getDLPMetrics(organizationId);
  }

  // Security auditing
  async runSecurityAudit() {
    return this.auditService.runComprehensiveAudit();
  }

  async runDependencyAudit() {
    return this.auditService.runDependencyAudit();
  }

  async runPenetrationTests() {
    return this.auditService.runPenetrationTests();
  }

  async generateSBOM() {
    return this.auditService.generateSBOM();
  }

  // Incident response
  async createSecurityIncident(
    title: string,
    description: string,
    severity: 'critical' | 'high' | 'medium' | 'low',
    category: string,
    source: string
  ) {
    return this.incidentResponse.createIncident(title, description, severity, category as any, source);
  }

  async updateIncident(incidentId: string, updates: any) {
    return this.incidentResponse.updateIncident(incidentId, updates);
  }

  async containIncident(incidentId: string, actions: string[], actor: string) {
    return this.incidentResponse.containIncident(incidentId, actions, actor);
  }

  async collectForensicEvidence(incidentId: string, type: string, data: any) {
    return this.incidentResponse.collectForensicEvidence(incidentId, type as any, data);
  }

  async generateIncidentReport(incidentId: string) {
    return this.incidentResponse.generateIncidentReport(incidentId);
  }

  // Health checks and monitoring
  async performSecurityHealthCheck(): Promise<{
    overall: 'healthy' | 'warning' | 'critical';
    checks: Array<{
      name: string;
      status: 'pass' | 'fail' | 'warning';
      message: string;
      details?: any;
    }>;
  }> {
    const checks = [];

    // Check JWT rotation
    checks.push({
      name: 'JWT Rotation',
      status: this.config.jwt.rotationEnabled ? 'pass' as const : 'warning' as const,
      message: this.config.jwt.rotationEnabled ? 'JWT rotation enabled' : 'JWT rotation disabled'
    });

    // Check DLP service
    checks.push({
      name: 'DLP Guardrails',
      status: this.config.dlp.enabled ? 'pass' as const : 'warning' as const,
      message: this.config.dlp.enabled ? 'DLP guardrails active' : 'DLP guardrails disabled'
    });

    // Check encryption
    try {
      const testEncryption = await this.kmsIntegration.encrypt('test', 'health-check');
      await this.kmsIntegration.decrypt(testEncryption);
      checks.push({
        name: 'Encryption Service',
        status: 'pass' as const,
        message: 'Encryption service operational'
      });
    } catch (error) {
      checks.push({
        name: 'Encryption Service',
        status: 'fail' as const,
        message: `Encryption service error: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }

    // Check CSP
    checks.push({
      name: 'Content Security Policy',
      status: this.config.csp.enabled ? 'pass' as const : 'warning' as const,
      message: this.config.csp.enabled ? 'CSP enabled' : 'CSP disabled'
    });

    // Determine overall status
    const failedChecks = checks.filter(c => c.status === 'fail').length;
    const warningChecks = checks.filter(c => c.status === 'warning').length;

    let overall: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (failedChecks > 0) {
      overall = 'critical';
    } else if (warningChecks > 0) {
      overall = 'warning';
    }

    return { overall, checks };
  }

  // Maintenance and cleanup
  async performMaintenance(): Promise<void> {
    // Cleanup JWT tokens
    this.jwtManager.cleanup();

    // Cleanup KMS cache
    this.kmsIntegration.cleanup();

    // Perform BYOK maintenance
    await this.byokEncryption.performMaintenance();

    console.log('Security hardening maintenance completed');
  }

  // Configuration updates
  async updateConfig(newConfig: Partial<SecurityHardeningConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    
    // Reinitialize services with new config
    this.initializeServices();
  }

  // Get security metrics
  getSecurityMetrics(): {
    jwt: { tokensIssued: number; tokensRevoked: number };
    dlp: { requestsProcessed: number; piiDetected: number; requestsBlocked: number };
    encryption: { documentsEncrypted: number; keysRotated: number };
    incidents: { activeIncidents: number; resolvedIncidents: number };
  } {
    // In a real implementation, these would be actual metrics
    return {
      jwt: { tokensIssued: 0, tokensRevoked: 0 },
      dlp: { requestsProcessed: 0, piiDetected: 0, requestsBlocked: 0 },
      encryption: { documentsEncrypted: 0, keysRotated: 0 },
      incidents: { activeIncidents: 0, resolvedIncidents: 0 }
    };
  }
}