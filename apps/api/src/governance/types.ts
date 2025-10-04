// Governance and Approval Workflow Types

export interface GovernancePolicy {
  id: string;
  name: string;
  description: string;
  organizationId: string;
  documentTypes: DocumentType[];
  requiresApproval: boolean;
  approvalWorkflow: ApprovalWorkflow;
  complianceRules: ComplianceRule[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalWorkflow {
  id: string;
  name: string;
  steps: ApprovalStep[];
  parallelApproval: boolean;
  requireAllApprovers: boolean;
  escalationRules: EscalationRule[];
}

export interface ApprovalStep {
  id: string;
  order: number;
  name: string;
  approvers: ApproverConfig[];
  requiredApprovals: number;
  timeoutHours?: number;
  conditions?: ApprovalCondition[];
}

export interface ApproverConfig {
  type: 'user' | 'role' | 'group';
  id: string;
  name: string;
  isRequired: boolean;
}

export interface ApprovalCondition {
  field: string;
  operator: 'equals' | 'contains' | 'greater_than' | 'less_than';
  value: any;
}

export interface EscalationRule {
  id: string;
  triggerAfterHours: number;
  escalateTo: ApproverConfig[];
  notificationTemplate: string;
}

export interface DocumentApproval {
  id: string;
  documentId: string;
  workflowId: string;
  status: ApprovalStatus;
  currentStep: number;
  submittedBy: string;
  submittedAt: string;
  completedAt?: string;
  steps: ApprovalStepExecution[];
  comments: ApprovalComment[];
  metadata: Record<string, any>;
}

export interface ApprovalStepExecution {
  stepId: string;
  status: ApprovalStepStatus;
  approvals: ApprovalDecision[];
  startedAt: string;
  completedAt?: string;
  escalatedAt?: string;
}

export interface ApprovalDecision {
  id: string;
  approverId: string;
  approverName: string;
  decision: 'approved' | 'rejected' | 'needs_changes';
  comment?: string;
  timestamp: string;
  signature?: DigitalSignature;
}

export interface ApprovalComment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  timestamp: string;
  isInternal: boolean;
  attachments?: string[];
}

export interface DigitalSignature {
  signatureId: string;
  signerEmail: string;
  signedAt: string;
  ipAddress: string;
  certificateId?: string;
  signatureData: string;
}

export interface ComplianceRule {
  id: string;
  name: string;
  description: string;
  ruleType: 'template_compliance' | 'content_validation' | 'approval_required' | 'retention_policy';
  configuration: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  isActive: boolean;
}

export interface ComplianceViolation {
  id: string;
  documentId: string;
  ruleId: string;
  ruleName: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  detectedAt: string;
  resolvedAt?: string;
  resolution?: string;
  metadata: Record<string, any>;
}

export interface TemplateCompliance {
  templateId: string;
  documentId: string;
  complianceScore: number;
  deviations: TemplateDeviation[];
  lastChecked: string;
}

export interface TemplateDeviation {
  sectionId: string;
  sectionName: string;
  deviationType: 'missing_section' | 'modified_structure' | 'content_mismatch' | 'formatting_change';
  description: string;
  severity: 'low' | 'medium' | 'high';
  suggestion?: string;
}

export interface GovernanceReport {
  id: string;
  organizationId: string;
  reportType: 'compliance_summary' | 'approval_metrics' | 'template_usage' | 'violation_trends';
  period: {
    startDate: string;
    endDate: string;
  };
  data: Record<string, any>;
  generatedAt: string;
  generatedBy: string;
}

export type DocumentType = 'BRD' | 'PDD' | 'PRD' | 'SRS' | 'FRD' | 'TRD';
export type ApprovalStatus = 'draft' | 'submitted' | 'in_review' | 'approved' | 'rejected' | 'needs_changes' | 'withdrawn';
export type ApprovalStepStatus = 'pending' | 'in_progress' | 'completed' | 'skipped' | 'escalated';

// Request/Response types
export interface CreateGovernancePolicyRequest {
  name: string;
  description: string;
  documentTypes: DocumentType[];
  requiresApproval: boolean;
  approvalWorkflow: Omit<ApprovalWorkflow, 'id'>;
  complianceRules: Omit<ComplianceRule, 'id'>[];
}

export interface SubmitForApprovalRequest {
  documentId: string;
  workflowId?: string;
  comments?: string;
  urgency?: 'low' | 'normal' | 'high' | 'urgent';
}

export interface ApprovalDecisionRequest {
  decision: 'approved' | 'rejected' | 'needs_changes';
  comment?: string;
  signature?: {
    signatureData: string;
    certificateId?: string;
  };
}

export interface BrandingConfig {
  organizationId: string;
  logo?: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  watermark?: {
    text: string;
    opacity: number;
    position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  };
  header?: string;
  footer?: string;
  confidentialityLevel?: 'public' | 'internal' | 'confidential' | 'restricted';
}

export interface ExportOptions {
  format: 'pdf' | 'docx';
  includeComments: boolean;
  includeApprovalHistory: boolean;
  applyBranding: boolean;
  addWatermark: boolean;
  requireSignature: boolean;
  signatureProvider?: 'docusign' | 'adobe_sign' | 'internal';
}