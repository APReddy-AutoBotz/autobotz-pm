# Governance and Approval Workflows System

This module implements comprehensive governance and approval workflows for AutoBotZ PM Enterprise, providing organization-level template libraries, approval workflows, document export with branding, and compliance tracking.

## Features

### 1. Organization-Level Template Library
- **Versioned Templates**: Create and manage BRD/PDD/PRD template variants with semantic versioning
- **Template Rollback**: Ability to rollback to previous template versions
- **Branding Integration**: Templates support organization branding (colors, fonts, logos)
- **Template Compliance**: Track document compliance against approved templates

### 2. Approval Workflows
- **Configurable Workflows**: Define multi-step approval processes with parallel or sequential approval
- **Role-Based Approvers**: Support for user, role, and group-based approvers
- **Digital Signatures**: Integration with DocuSign, Adobe Sign, and internal signature providers
- **Escalation Rules**: Automatic escalation when approvals timeout
- **Approval History**: Complete audit trail of all approval decisions

### 3. Document Export with Branding
- **Professional Export**: Export to PDF and DOCX with organization branding
- **Watermarking**: Add confidentiality watermarks to exported documents
- **E-Signature Integration**: Seamless integration with digital signature providers
- **Approval History**: Include complete approval history in exported documents

### 4. Governance Policy Enforcement
- **Publication Prevention**: Prevent document publication without required approvals
- **Compliance Rules**: Define and enforce compliance rules across document types
- **Violation Tracking**: Track and report compliance violations
- **Governance Reports**: Generate compliance, approval metrics, and template usage reports

### 5. Template Compliance Tracking
- **Deviation Detection**: Automatically detect deviations from approved templates
- **Compliance Scoring**: Calculate compliance scores based on template adherence
- **Violation Reporting**: Track and report template compliance violations
- **Trend Analysis**: Analyze compliance trends over time

## API Endpoints

### Governance Policies
```
POST   /api/governance/policies              - Create governance policy
GET    /api/governance/policies              - List organization policies
PUT    /api/governance/policies/:id          - Update governance policy
```

### Organization Templates
```
POST   /api/governance/templates             - Create organization template
GET    /api/governance/templates             - List organization templates
POST   /api/governance/templates/:id/version - Create new template version
```

### Approval Workflows
```
POST   /api/governance/approvals/submit      - Submit document for approval
POST   /api/governance/approvals/:id/decision - Process approval decision
```

### Compliance Tracking
```
POST   /api/governance/compliance/check      - Check template compliance
```

### Governance Reports
```
GET    /api/governance/reports/:type         - Generate governance reports
```

## Usage Examples

### 1. Create Governance Policy

```typescript
const policy = await governanceService.createPolicy(orgId, {
  name: 'BRD Approval Policy',
  description: 'All BRD documents require stakeholder approval',
  documentTypes: ['BRD'],
  requiresApproval: true,
  approvalWorkflow: {
    name: 'BRD Approval Workflow',
    steps: [
      {
        id: 'step-1',
        order: 1,
        name: 'Manager Review',
        approvers: [
          { type: 'role', id: 'manager', name: 'Manager', isRequired: true }
        ],
        requiredApprovals: 1,
        timeoutHours: 48
      }
    ],
    parallelApproval: false,
    requireAllApprovers: true,
    escalationRules: []
  },
  complianceRules: [
    {
      name: 'Template Compliance',
      description: 'Document must follow approved template',
      ruleType: 'template_compliance',
      configuration: { minComplianceScore: 85 },
      severity: 'high',
      isActive: true
    }
  ]
});
```

### 2. Submit Document for Approval

```typescript
const approval = await governanceService.submitForApproval(userId, orgId, {
  documentId: 'doc-123',
  comments: 'Please review this BRD document',
  urgency: 'normal'
});
```

### 3. Process Approval Decision

```typescript
const result = await governanceService.processApprovalDecision(
  approvalId,
  userId,
  orgId,
  {
    decision: 'approved',
    comment: 'Document looks good',
    signature: {
      signatureData: 'base64-signature-data',
      certificateId: 'cert-123'
    }
  }
);
```

### 4. Export Document with Branding

```typescript
const exportResult = await exportService.exportDocument(
  documentId,
  document,
  brandingConfig,
  {
    format: 'pdf',
    includeComments: true,
    includeApprovalHistory: true,
    applyBranding: true,
    addWatermark: true,
    requireSignature: true,
    signatureProvider: 'docusign'
  }
);
```

### 5. Check Template Compliance

```typescript
const compliance = await governanceService.checkTemplateCompliance(
  documentId,
  templateId
);

console.log(`Compliance Score: ${compliance.complianceScore}%`);
console.log(`Deviations: ${compliance.deviations.length}`);
```

## Database Schema

The governance system uses the following database tables:

- `governance_policies` - Organization governance policies
- `document_approvals` - Document approval records
- `approval_decisions` - Individual approval decisions
- `template_compliance` - Template compliance tracking
- `compliance_violations` - Compliance violation records
- `digital_signatures` - Digital signature records
- `governance_reports` - Generated governance reports
- `document_exports` - Document export history

## Configuration

### Environment Variables

```bash
# Digital Signature Providers
DOCUSIGN_API_KEY=your_docusign_api_key
ADOBE_SIGN_API_KEY=your_adobe_sign_api_key

# Governance Features
ENABLE_GOVERNANCE=true
ENABLE_DIGITAL_SIGNATURES=true
ENABLE_COMPLIANCE_TRACKING=true

# Export Configuration
MAX_EXPORT_SIZE_MB=50
EXPORT_TIMEOUT_SECONDS=300
```

### Feature Flags

```typescript
const FLAGS = {
  ENABLE_GOVERNANCE: process.env.ENABLE_GOVERNANCE === 'true',
  ENABLE_DIGITAL_SIGNATURES: process.env.ENABLE_DIGITAL_SIGNATURES === 'true',
  ENABLE_COMPLIANCE_TRACKING: process.env.ENABLE_COMPLIANCE_TRACKING === 'true'
};
```

## Security Considerations

1. **Multi-Tenancy**: All governance data is scoped to organizations with Row Level Security
2. **Digital Signatures**: Signature data is encrypted and stored securely
3. **Audit Trail**: Complete audit trail for all governance activities
4. **Access Control**: Role-based access control for governance operations
5. **Data Privacy**: PII is masked in governance reports and logs

## Testing

The governance system includes comprehensive tests:

- **Unit Tests**: Test individual service methods and business logic
- **Integration Tests**: Test complete governance workflows
- **API Tests**: Test REST API endpoints
- **Compliance Tests**: Test template compliance detection
- **Workflow Tests**: Test approval workflow execution

Run tests:
```bash
npm test -- src/governance/__tests__/ --run
```

## Performance Considerations

1. **Template Compliance**: Compliance checking is optimized for large documents
2. **Export Performance**: Document exports are processed asynchronously for large files
3. **Signature Integration**: Signature requests are handled asynchronously
4. **Database Indexing**: Proper indexing for governance queries
5. **Caching**: Template and policy data is cached for performance

## Monitoring and Observability

The governance system provides:

- **Metrics**: Approval times, compliance scores, export success rates
- **Alerts**: Failed approvals, compliance violations, export failures
- **Dashboards**: Governance overview, approval metrics, compliance trends
- **Audit Logs**: Complete audit trail for all governance activities

## Future Enhancements

1. **Advanced Workflows**: Support for conditional approval workflows
2. **AI-Powered Compliance**: Use AI to detect compliance issues
3. **Mobile Approvals**: Mobile app support for approval workflows
4. **Advanced Analytics**: Predictive analytics for governance metrics
5. **Integration Marketplace**: Pre-built integrations with common tools

## Support

For questions or issues with the governance system:

1. Check the test files for usage examples
2. Review the API documentation
3. Check the troubleshooting guide
4. Contact the development team

## License

This governance system is part of AutoBotZ PM Enterprise and is subject to the enterprise license agreement.