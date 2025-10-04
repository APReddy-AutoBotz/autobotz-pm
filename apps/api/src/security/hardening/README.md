# Security Hardening Implementation

This module provides comprehensive security hardening capabilities for AutoBotZ PM, implementing enterprise-grade security controls that meet SOC2, GDPR, HIPAA, PCI DSS, and ISO 27001 compliance requirements.

## Features

### 1. Content Security Policy (CSP) and Security Headers
- **CSP Middleware**: Configurable Content Security Policy with violation reporting
- **Security Headers**: HSTS, X-Frame-Options, X-Content-Type-Options, etc.
- **HTTPS Enforcement**: Automatic HTTPS redirect in production
- **Secure Cookies**: HttpOnly, Secure, SameSite configuration

### 2. JWT Token Rotation and Management
- **Automatic Token Rotation**: Configurable access and refresh token expiry
- **Token Revocation**: Individual and bulk token revocation
- **Secure Storage**: Token blacklisting and validation
- **Role-Based Permissions**: Fine-grained permission management

### 3. KMS Integration and BYOK Encryption
- **Multi-Provider Support**: AWS KMS, Azure Key Vault, HashiCorp Vault, local development
- **BYOK (Bring Your Own Key)**: Organization-specific encryption keys
- **Key Rotation**: Automated and manual key rotation policies
- **Document Encryption**: End-to-end encryption for sensitive documents

### 4. DLP (Data Loss Prevention) Guardrails
- **PII Detection**: Email, phone, SSN, credit card, API key detection
- **Data Masking**: Automatic PII masking in AI prompts
- **Risk Assessment**: Configurable risk scoring and blocking
- **Model Compliance**: Validation of AI model data retention policies

### 5. Security Auditing and Penetration Testing
- **Dependency Auditing**: Automated vulnerability scanning
- **SBOM Generation**: Software Bill of Materials for compliance
- **Penetration Testing**: Automated security testing
- **Compliance Reporting**: SOC2, GDPR, HIPAA, PCI DSS reports

### 6. Incident Response and Forensic Logging
- **Incident Management**: Create, track, and resolve security incidents
- **Automated Playbooks**: Predefined response procedures
- **Forensic Evidence**: Secure evidence collection and chain of custody
- **Escalation Rules**: Automatic escalation based on severity and time

## Quick Start

### Basic Setup

```typescript
import { SecurityHardeningService, getSecurityMiddleware } from './security/hardening';

// Create security service with default configuration
const securityService = new SecurityHardeningService();

// Get security middleware for Express app
const middleware = getSecurityMiddleware();
middleware.forEach(mw => app.use(mw));

// Add security routes
app.use('/api/security', securityHardeningRoutes);
```

### Compliance Presets

```typescript
import { createComplianceService, COMPLIANCE_CONFIGS } from './security/hardening';

// Create service with SOC2 compliance preset
const soc2Service = createComplianceService('SOC2');

// Create service with HIPAA compliance preset
const hipaaService = createComplianceService('HIPAA');

// Create service with custom configuration
const customService = createComplianceService('GDPR', {
  jwt: { accessTokenExpiry: '10m' }, // Override default
  dlp: { blockingEnabled: false }    // Custom DLP settings
});
```

## Configuration

### Environment Variables

```bash
# KMS Configuration
KMS_PROVIDER=aws|azure|vault|local
KMS_KEY_ID=your-key-id
KMS_REGION=us-east-1
VAULT_URL=https://vault.example.com
VAULT_TOKEN=your-vault-token

# JWT Configuration
JWT_ACCESS_SECRET=your-access-secret
JWT_REFRESH_SECRET=your-refresh-secret

# Session Configuration
SESSION_SECRET=your-session-secret
REDIS_URL=redis://localhost:6379

# CSP Configuration
CSP_REPORT_URI=https://your-domain.com/api/security/csp-report

# Cookie Configuration
COOKIE_DOMAIN=.your-domain.com
```

### Service Configuration

```typescript
const config = {
  csp: {
    enabled: true,
    reportOnly: false,
    reportUri: 'https://your-domain.com/api/security/csp-report'
  },
  cookies: {
    secure: true,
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
    provider: 'aws',
    keyId: 'your-key-id',
    region: 'us-east-1'
  },
  dlp: {
    enabled: true,
    maskingEnabled: true,
    blockingEnabled: true,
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
  }
};

const securityService = new SecurityHardeningService(config);
```

## API Endpoints

### Health and Metrics
- `GET /api/security/health` - Security health check
- `GET /api/security/metrics` - Security metrics (admin only)

### BYOK Encryption
- `POST /api/security/byok/configure` - Configure BYOK for organization
- `POST /api/security/encrypt/document` - Encrypt document
- `POST /api/security/decrypt/document` - Decrypt document
- `POST /api/security/encryption/rotate-keys` - Rotate encryption keys

### DLP Guardrails
- `POST /api/security/dlp/process-prompt` - Process AI prompt with DLP
- `POST /api/security/dlp/validate-model` - Validate model compliance
- `GET /api/security/dlp/metrics` - Get DLP metrics

### Security Auditing
- `POST /api/security/audit/run` - Run comprehensive security audit
- `POST /api/security/audit/dependencies` - Run dependency audit
- `GET /api/security/audit/sbom` - Generate SBOM

### Incident Response
- `POST /api/security/incidents` - Create security incident
- `PUT /api/security/incidents/:id` - Update incident
- `POST /api/security/incidents/:id/contain` - Contain incident
- `POST /api/security/incidents/:id/evidence` - Collect forensic evidence
- `GET /api/security/incidents/:id/report` - Generate incident report

### Maintenance
- `POST /api/security/maintenance` - Perform security maintenance
- `POST /api/security/csp-report` - CSP violation reporting endpoint

## Usage Examples

### JWT Token Management

```typescript
// Generate tokens
const tokens = await securityService.generateTokens({
  userId: 'user123',
  orgId: 'org123',
  role: 'user',
  permissions: ['read', 'write']
});

// Verify token
const payload = await securityService.verifyToken(tokens.accessToken);

// Refresh tokens
const newTokens = await securityService.refreshTokens(
  tokens.refreshToken,
  payload
);

// Revoke user tokens
await securityService.revokeUserTokens('user123');
```

### BYOK Encryption

```typescript
// Configure BYOK
await securityService.configureBYOK('org123', 'encryption-key-123');

// Encrypt document
const encrypted = await securityService.encryptDocument(
  'org123',
  'This is sensitive content',
  'doc123'
);

// Decrypt document
const decrypted = await securityService.decryptDocument(encrypted);

// Rotate keys
const result = await securityService.rotateEncryptionKeys('org123');
console.log(`Rotated: ${result.rotated}, Failed: ${result.failed}`);
```

### DLP Processing

```typescript
// Process AI prompt
const result = await securityService.processAIPrompt(
  'Analyze customer data for john.doe@example.com',
  'org123',
  'gpt-4'
);

if (result.blocked) {
  console.log('Request blocked:', result.reason);
} else {
  console.log('Masked text:', result.maskedText);
  console.log('Detected PII:', result.detectedPII);
  console.log('Risk score:', result.riskScore);
}

// Validate model compliance
const validation = await securityService.validateModelCompliance('gpt-4');
console.log('No retention:', validation.noRetention);
console.log('Compliant:', validation.compliant);
```

### Security Auditing

```typescript
// Run comprehensive audit
const audit = await securityService.runSecurityAudit();
console.log('Overall score:', audit.overallScore);
console.log('Recommendations:', audit.recommendations);

// Generate SBOM
const sbom = await securityService.generateSBOM();
console.log('Components:', sbom.components.length);

// Run dependency audit
const depAudit = await securityService.runDependencyAudit();
console.log('Vulnerabilities:', depAudit.summary.total);
```

### Incident Response

```typescript
// Create incident
const incident = await securityService.createSecurityIncident(
  'Data Breach Detected',
  'Unauthorized access to customer database',
  'critical',
  'data_breach',
  'security-monitoring'
);

// Contain incident
await securityService.containIncident(
  incident.id,
  ['Isolate affected systems', 'Reset user passwords'],
  'security-team'
);

// Collect evidence
await securityService.collectForensicEvidence(
  incident.id,
  'logs',
  {
    timestamp: new Date().toISOString(),
    source: 'database-logs',
    event: 'unauthorized_access',
    details: { ip: '192.168.1.100', user: 'unknown' }
  }
);

// Generate report
const report = await securityService.generateIncidentReport(incident.id);
console.log('Forensic summary:', report.forensicSummary);
console.log('Recommendations:', report.recommendations);
```

## Compliance Features

### SOC2 Type II
- Access controls and authentication
- Data encryption at rest and in transit
- Audit logging and monitoring
- Incident response procedures
- Security awareness and training

### GDPR
- Data minimization through PII detection
- Right to be forgotten (data deletion)
- Data portability (export capabilities)
- Consent management
- Privacy by design

### HIPAA
- Administrative safeguards (RBAC)
- Physical safeguards (encryption)
- Technical safeguards (DLP)
- Audit controls
- Assigned security responsibility

### PCI DSS
- Secure network architecture
- Cardholder data protection
- Vulnerability management
- Access control measures
- Security testing

### ISO 27001
- Information security management system
- Risk management
- Business continuity
- Supplier relationship security
- Continuous improvement

## Testing

### Unit Tests
```bash
npm test apps/api/src/security/hardening/__tests__/security-hardening.test.ts
```

### Integration Tests
```bash
npm test apps/api/src/security/hardening/__tests__/routes.test.ts
```

### Compliance Tests
```bash
npm test apps/api/src/security/hardening/__tests__/compliance-validation.test.ts
```

### Run All Security Tests
```bash
npm test apps/api/src/security/hardening/__tests__/
```

## Monitoring and Alerting

### Health Checks
The security service provides comprehensive health checks:

```typescript
const health = await securityService.performSecurityHealthCheck();
console.log('Overall status:', health.overall); // healthy, warning, critical
console.log('Individual checks:', health.checks);
```

### Security Metrics
Track security metrics across all components:

```typescript
const metrics = securityService.getSecurityMetrics();
console.log('JWT tokens issued:', metrics.jwt.tokensIssued);
console.log('DLP requests processed:', metrics.dlp.requestsProcessed);
console.log('Documents encrypted:', metrics.encryption.documentsEncrypted);
console.log('Active incidents:', metrics.incidents.activeIncidents);
```

### Maintenance
Regular maintenance tasks:

```typescript
// Perform maintenance (cleanup, key rotation checks, etc.)
await securityService.performMaintenance();
```

## Best Practices

1. **Environment-Specific Configuration**: Use different security settings for development, staging, and production
2. **Regular Key Rotation**: Implement automated key rotation policies
3. **Monitoring and Alerting**: Set up monitoring for security events and metrics
4. **Incident Response**: Have clear procedures for security incident handling
5. **Regular Audits**: Schedule regular security audits and penetration testing
6. **Compliance Documentation**: Maintain documentation for compliance requirements
7. **Staff Training**: Ensure team members understand security procedures

## Troubleshooting

### Common Issues

1. **KMS Connection Errors**: Check KMS provider configuration and credentials
2. **JWT Verification Failures**: Verify JWT secrets and token expiry settings
3. **DLP False Positives**: Adjust PII detection patterns and risk thresholds
4. **CSP Violations**: Review and update CSP directives for your application
5. **Audit Failures**: Ensure required tools (npm audit) are available

### Debug Mode
Enable debug logging:

```bash
DEBUG=security:* npm start
```

### Health Check Endpoint
Monitor system health:

```bash
curl http://localhost:3002/api/security/health
```

## Contributing

1. Follow the existing code structure and patterns
2. Add comprehensive tests for new features
3. Update documentation for any API changes
4. Ensure compliance requirements are met
5. Test with multiple compliance presets

## License

This security hardening module is part of AutoBotZ PM and follows the same licensing terms.