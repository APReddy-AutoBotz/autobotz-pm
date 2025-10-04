-- Governance and Approval Workflow Schema Extensions

-- Governance Policies
CREATE TABLE IF NOT EXISTS governance_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  document_types TEXT[] NOT NULL DEFAULT '{}',
  requires_approval BOOLEAN NOT NULL DEFAULT false,
  approval_workflow JSONB NOT NULL DEFAULT '{}',
  compliance_rules JSONB NOT NULL DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT governance_policies_org_name_unique UNIQUE (organization_id, name)
);

-- Document Approvals
CREATE TABLE IF NOT EXISTS document_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  workflow_id UUID NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'draft',
  current_step INTEGER NOT NULL DEFAULT 0,
  submitted_by UUID NOT NULL REFERENCES users(id),
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  steps JSONB NOT NULL DEFAULT '[]',
  comments JSONB NOT NULL DEFAULT '[]',
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_approval_status CHECK (
    status IN ('draft', 'submitted', 'in_review', 'approved', 'rejected', 'needs_changes', 'withdrawn')
  )
);

-- Approval Decisions (for audit trail)
CREATE TABLE IF NOT EXISTS approval_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_id UUID NOT NULL REFERENCES document_approvals(id) ON DELETE CASCADE,
  step_id VARCHAR(255) NOT NULL,
  approver_id UUID NOT NULL REFERENCES users(id),
  decision VARCHAR(50) NOT NULL,
  comment TEXT,
  signature_data JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_decision CHECK (
    decision IN ('approved', 'rejected', 'needs_changes')
  )
);

-- Template Compliance Tracking
CREATE TABLE IF NOT EXISTS template_compliance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES document_templates(id) ON DELETE CASCADE,
  compliance_score DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  deviations JSONB NOT NULL DEFAULT '[]',
  last_checked TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT template_compliance_unique UNIQUE (document_id, template_id),
  CONSTRAINT valid_compliance_score CHECK (compliance_score >= 0 AND compliance_score <= 100)
);

-- Compliance Violations
CREATE TABLE IF NOT EXISTS compliance_violations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  rule_id VARCHAR(255) NOT NULL,
  rule_name VARCHAR(255) NOT NULL,
  severity VARCHAR(50) NOT NULL DEFAULT 'medium',
  description TEXT NOT NULL,
  detected_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolution TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  
  CONSTRAINT valid_violation_severity CHECK (
    severity IN ('low', 'medium', 'high', 'critical')
  )
);

-- Digital Signatures
CREATE TABLE IF NOT EXISTS digital_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  approval_id UUID REFERENCES document_approvals(id) ON DELETE CASCADE,
  signer_id UUID NOT NULL REFERENCES users(id),
  signature_provider VARCHAR(100) NOT NULL DEFAULT 'internal',
  external_signature_id VARCHAR(255),
  signature_data TEXT NOT NULL,
  certificate_id VARCHAR(255),
  signed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT,
  is_valid BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}',
  
  CONSTRAINT valid_signature_provider CHECK (
    signature_provider IN ('internal', 'docusign', 'adobe_sign')
  )
);

-- Governance Reports
CREATE TABLE IF NOT EXISTS governance_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  report_type VARCHAR(100) NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  data JSONB NOT NULL DEFAULT '{}',
  generated_by UUID NOT NULL REFERENCES users(id),
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_report_type CHECK (
    report_type IN ('compliance_summary', 'approval_metrics', 'template_usage', 'violation_trends')
  ),
  CONSTRAINT valid_period CHECK (period_start <= period_end)
);

-- Document Export History
CREATE TABLE IF NOT EXISTS document_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  exported_by UUID NOT NULL REFERENCES users(id),
  format VARCHAR(10) NOT NULL,
  options JSONB NOT NULL DEFAULT '{}',
  file_size BIGINT,
  signature_request_id VARCHAR(255),
  exported_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_export_format CHECK (
    format IN ('pdf', 'docx')
  )
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_governance_policies_org_id ON governance_policies(organization_id);
CREATE INDEX IF NOT EXISTS idx_governance_policies_document_types ON governance_policies USING GIN(document_types);
CREATE INDEX IF NOT EXISTS idx_document_approvals_document_id ON document_approvals(document_id);
CREATE INDEX IF NOT EXISTS idx_document_approvals_status ON document_approvals(status);
CREATE INDEX IF NOT EXISTS idx_document_approvals_submitted_by ON document_approvals(submitted_by);
CREATE INDEX IF NOT EXISTS idx_approval_decisions_approval_id ON approval_decisions(approval_id);
CREATE INDEX IF NOT EXISTS idx_approval_decisions_approver_id ON approval_decisions(approver_id);
CREATE INDEX IF NOT EXISTS idx_template_compliance_document_id ON template_compliance(document_id);
CREATE INDEX IF NOT EXISTS idx_template_compliance_template_id ON template_compliance(template_id);
CREATE INDEX IF NOT EXISTS idx_compliance_violations_document_id ON compliance_violations(document_id);
CREATE INDEX IF NOT EXISTS idx_compliance_violations_severity ON compliance_violations(severity);
CREATE INDEX IF NOT EXISTS idx_digital_signatures_document_id ON digital_signatures(document_id);
CREATE INDEX IF NOT EXISTS idx_digital_signatures_signer_id ON digital_signatures(signer_id);
CREATE INDEX IF NOT EXISTS idx_governance_reports_org_id ON governance_reports(organization_id);
CREATE INDEX IF NOT EXISTS idx_governance_reports_type ON governance_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_document_exports_document_id ON document_exports(document_id);
CREATE INDEX IF NOT EXISTS idx_document_exports_exported_by ON document_exports(exported_by);

-- Update triggers for updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_governance_policies_updated_at 
  BEFORE UPDATE ON governance_policies 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_document_approvals_updated_at 
  BEFORE UPDATE ON document_approvals 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_template_compliance_updated_at 
  BEFORE UPDATE ON template_compliance 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Row Level Security (RLS) policies
ALTER TABLE governance_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE template_compliance ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE digital_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE governance_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_exports ENABLE ROW LEVEL SECURITY;

-- RLS Policies for multi-tenancy
CREATE POLICY governance_policies_org_isolation ON governance_policies
  FOR ALL USING (organization_id = current_setting('app.current_org_id')::UUID);

CREATE POLICY document_approvals_org_isolation ON document_approvals
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents WHERE org_id = current_setting('app.current_org_id')::UUID
    )
  );

CREATE POLICY approval_decisions_org_isolation ON approval_decisions
  FOR ALL USING (
    approval_id IN (
      SELECT da.id FROM document_approvals da
      JOIN documents d ON da.document_id = d.id
      WHERE d.org_id = current_setting('app.current_org_id')::UUID
    )
  );

CREATE POLICY template_compliance_org_isolation ON template_compliance
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents WHERE org_id = current_setting('app.current_org_id')::UUID
    )
  );

CREATE POLICY compliance_violations_org_isolation ON compliance_violations
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents WHERE org_id = current_setting('app.current_org_id')::UUID
    )
  );

CREATE POLICY digital_signatures_org_isolation ON digital_signatures
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents WHERE org_id = current_setting('app.current_org_id')::UUID
    )
  );

CREATE POLICY governance_reports_org_isolation ON governance_reports
  FOR ALL USING (organization_id = current_setting('app.current_org_id')::UUID);

CREATE POLICY document_exports_org_isolation ON document_exports
  FOR ALL USING (
    document_id IN (
      SELECT id FROM documents WHERE org_id = current_setting('app.current_org_id')::UUID
    )
  );

-- Views for common queries
CREATE OR REPLACE VIEW governance_dashboard AS
SELECT 
  gp.organization_id,
  COUNT(DISTINCT gp.id) as total_policies,
  COUNT(DISTINCT da.id) as total_approvals,
  COUNT(DISTINCT CASE WHEN da.status = 'approved' THEN da.id END) as approved_documents,
  COUNT(DISTINCT CASE WHEN da.status = 'rejected' THEN da.id END) as rejected_documents,
  COUNT(DISTINCT CASE WHEN da.status = 'in_review' THEN da.id END) as pending_approvals,
  AVG(tc.compliance_score) as avg_compliance_score,
  COUNT(DISTINCT cv.id) as total_violations
FROM governance_policies gp
LEFT JOIN documents d ON d.org_id = gp.organization_id
LEFT JOIN document_approvals da ON da.document_id = d.id
LEFT JOIN template_compliance tc ON tc.document_id = d.id
LEFT JOIN compliance_violations cv ON cv.document_id = d.id
GROUP BY gp.organization_id;

CREATE OR REPLACE VIEW approval_metrics AS
SELECT 
  da.id,
  da.document_id,
  da.status,
  da.submitted_at,
  da.completed_at,
  EXTRACT(EPOCH FROM (da.completed_at - da.submitted_at))/3600 as approval_time_hours,
  COUNT(ad.id) as total_decisions,
  COUNT(CASE WHEN ad.decision = 'approved' THEN 1 END) as approvals,
  COUNT(CASE WHEN ad.decision = 'rejected' THEN 1 END) as rejections
FROM document_approvals da
LEFT JOIN approval_decisions ad ON ad.approval_id = da.id
GROUP BY da.id, da.document_id, da.status, da.submitted_at, da.completed_at;

-- Sample data for testing (optional)
-- INSERT INTO governance_policies (name, description, organization_id, document_types, requires_approval, approval_workflow)
-- VALUES (
--   'Standard BRD Approval',
--   'All Business Requirements Documents must be approved by stakeholders',
--   '00000000-0000-0000-0000-000000000001',
--   ARRAY['BRD'],
--   true,
--   '{"id": "workflow-1", "name": "BRD Approval", "steps": [{"id": "step-1", "name": "Manager Review", "approvers": [{"type": "role", "id": "manager"}]}]}'
-- );