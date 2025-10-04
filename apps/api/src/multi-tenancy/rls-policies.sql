-- Row Level Security (RLS) Policies for Multi-Tenant Data Isolation
-- This file contains PostgreSQL RLS policies to enforce tenant isolation

-- Enable RLS on all tenant-scoped tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE process_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE cost_alerts ENABLE ROW LEVEL SECURITY;

-- Create function to get current tenant context
CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS TEXT AS $$
BEGIN
  RETURN current_setting('app.current_tenant_id', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to check if user has access to organization
CREATE OR REPLACE FUNCTION user_has_org_access(org_id TEXT) RETURNS BOOLEAN AS $$
BEGIN
  -- Check if current user belongs to the organization
  RETURN EXISTS (
    SELECT 1 FROM users 
    WHERE id = current_setting('app.current_user_id', true)::TEXT 
    AND "orgId" = org_id
    AND "isDeleted" = false
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Organization policies
CREATE POLICY org_isolation_policy ON organizations
  FOR ALL
  USING (id = current_tenant_id() OR user_has_org_access(id));

-- User policies
CREATE POLICY user_org_isolation ON users
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Project policies
CREATE POLICY project_org_isolation ON projects
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Board policies (inherit from project)
CREATE POLICY board_org_isolation ON boards
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM projects p 
    WHERE p.id = boards."projectId" 
    AND p."orgId" = current_tenant_id()
  ));

-- List policies (inherit from board -> project)
CREATE POLICY list_org_isolation ON lists
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM boards b
    JOIN projects p ON p.id = b."projectId"
    WHERE b.id = lists."boardId"
    AND p."orgId" = current_tenant_id()
  ));

-- Task policies (inherit from list -> board -> project)
CREATE POLICY task_org_isolation ON tasks
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM lists l
    JOIN boards b ON b.id = l."boardId"
    JOIN projects p ON p.id = b."projectId"
    WHERE l.id = tasks."listId"
    AND p."orgId" = current_tenant_id()
  ));

-- Comment policies (inherit from task)
CREATE POLICY comment_org_isolation ON comments
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM tasks t
    JOIN lists l ON l.id = t."listId"
    JOIN boards b ON b.id = l."boardId"
    JOIN projects p ON p.id = b."projectId"
    WHERE t.id = comments."taskId"
    AND p."orgId" = current_tenant_id()
  ));

-- Attachment policies (inherit from task)
CREATE POLICY attachment_org_isolation ON attachments
  FOR ALL
  USING (
    "taskId" IS NULL OR EXISTS (
      SELECT 1 FROM tasks t
      JOIN lists l ON l.id = t."listId"
      JOIN boards b ON b.id = l."boardId"
      JOIN projects p ON p.id = b."projectId"
      WHERE t.id = attachments."taskId"
      AND p."orgId" = current_tenant_id()
    )
  );

-- Custom field policies
CREATE POLICY custom_field_org_isolation ON custom_fields
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Custom value policies (inherit from custom field and task)
CREATE POLICY custom_value_org_isolation ON custom_values
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM custom_fields cf
    WHERE cf.id = custom_values."fieldId"
    AND cf."orgId" = current_tenant_id()
  ) AND EXISTS (
    SELECT 1 FROM tasks t
    JOIN lists l ON l.id = t."listId"
    JOIN boards b ON b.id = l."boardId"
    JOIN projects p ON p.id = b."projectId"
    WHERE t.id = custom_values."taskId"
    AND p."orgId" = current_tenant_id()
  ));

-- Audit log policies
CREATE POLICY audit_log_org_isolation ON audit_logs
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- API token policies
CREATE POLICY api_token_org_isolation ON api_tokens
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Saved view policies
CREATE POLICY saved_view_org_isolation ON saved_views
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Document policies
CREATE POLICY document_org_isolation ON documents
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Document template policies
CREATE POLICY document_template_org_isolation ON document_templates
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Document version policies (inherit from document)
CREATE POLICY document_version_org_isolation ON document_versions
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_versions."documentId"
    AND d."orgId" = current_tenant_id()
  ));

-- Meeting transcript policies
CREATE POLICY meeting_transcript_org_isolation ON meeting_transcripts
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Process metrics policies (inherit from board)
CREATE POLICY process_metrics_org_isolation ON process_metrics
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM boards b
    JOIN projects p ON p.id = b."projectId"
    WHERE b.id = process_metrics."boardId"
    AND p."orgId" = current_tenant_id()
  ));

-- Webhook policies
CREATE POLICY webhook_org_isolation ON webhooks
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Webhook delivery policies (inherit from webhook)
CREATE POLICY webhook_delivery_org_isolation ON webhook_deliveries
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM webhooks w
    WHERE w.id = webhook_deliveries."webhookId"
    AND w."orgId" = current_tenant_id()
  ));

-- Integration policies
CREATE POLICY integration_org_isolation ON integrations
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Document permission policies (inherit from document)
CREATE POLICY document_permission_org_isolation ON document_permissions
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_permissions."documentId"
    AND d."orgId" = current_tenant_id()
  ));

-- Document access log policies (inherit from document)
CREATE POLICY document_access_log_org_isolation ON document_access_logs
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_access_logs."documentId"
    AND d."orgId" = current_tenant_id()
  ));

-- Document approval policies (inherit from document)
CREATE POLICY document_approval_org_isolation ON document_approvals
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_approvals."documentId"
    AND d."orgId" = current_tenant_id()
  ));

-- Compliance template policies
CREATE POLICY compliance_template_org_isolation ON compliance_templates
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- AI usage policies
CREATE POLICY ai_usage_org_isolation ON ai_usage
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Cost threshold policies
CREATE POLICY cost_threshold_org_isolation ON cost_thresholds
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Cost alert policies
CREATE POLICY cost_alert_org_isolation ON cost_alerts
  FOR ALL
  USING ("orgId" = current_tenant_id());

-- Create indexes for performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_org_id ON users("orgId") WHERE "isDeleted" = false;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_projects_org_id ON projects("orgId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_documents_org_id ON documents("orgId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_org_id ON audit_logs("orgId");
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_region ON organizations("dataRegion");
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_organizations_deleted ON organizations("isDeleted", "deletedAt");

-- Create function to set tenant context
CREATE OR REPLACE FUNCTION set_tenant_context(tenant_id TEXT, user_id TEXT DEFAULT NULL) RETURNS VOID AS $$
BEGIN
  PERFORM set_config('app.current_tenant_id', tenant_id, true);
  IF user_id IS NOT NULL THEN
    PERFORM set_config('app.current_user_id', user_id, true);
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to clear tenant context
CREATE OR REPLACE FUNCTION clear_tenant_context() RETURNS VOID AS $$
BEGIN
  PERFORM set_config('app.current_tenant_id', '', true);
  PERFORM set_config('app.current_user_id', '', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;