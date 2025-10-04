-- Security and Privacy Database Schema Updates
-- Add these tables to your existing Prisma schema

-- API Key Management
CREATE TABLE IF NOT EXISTS api_keys (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    provider VARCHAR(50) NOT NULL,
    key_name VARCHAR(255) NOT NULL,
    encrypted_key TEXT NOT NULL,
    base_url VARCHAR(500),
    model VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    restrictions TEXT, -- JSON
    usage_count INTEGER DEFAULT 0,
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_used TIMESTAMP,
    revoked_at TIMESTAMP,
    revoked_by VARCHAR(255),
    
    INDEX idx_api_keys_org (organization_id),
    INDEX idx_api_keys_provider (provider),
    INDEX idx_api_keys_active (is_active)
);

-- Consent Records
CREATE TABLE IF NOT EXISTS consent_records (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    organization_id VARCHAR(255) NOT NULL,
    consent_type ENUM('ai_processing', 'data_analytics', 'marketing', 'third_party_sharing') NOT NULL,
    granted BOOLEAN NOT NULL,
    version VARCHAR(50) NOT NULL DEFAULT '1.0',
    granted_at TIMESTAMP,
    revoked_at TIMESTAMP,
    expires_at TIMESTAMP,
    metadata TEXT, -- JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_consent_user_org (user_id, organization_id),
    INDEX idx_consent_type (consent_type),
    INDEX idx_consent_active (granted, revoked_at, expires_at)
);

-- AI Usage Logs
CREATE TABLE IF NOT EXISTS ai_usage_logs (
    id VARCHAR(255) PRIMARY KEY,
    event_type ENUM('document_generation', 'flow_generation', 'task_extraction', 'ai_completion', 'prompt_validation') NOT NULL,
    organization_id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255),
    session_id VARCHAR(255),
    provider VARCHAR(50) NOT NULL,
    model VARCHAR(100) NOT NULL,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    cost DECIMAL(10, 6) DEFAULT 0,
    duration INTEGER NOT NULL, -- milliseconds
    success BOOLEAN NOT NULL,
    error_message TEXT,
    metadata TEXT, -- JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_ai_usage_org (organization_id),
    INDEX idx_ai_usage_user (user_id),
    INDEX idx_ai_usage_provider (provider),
    INDEX idx_ai_usage_date (created_at),
    INDEX idx_ai_usage_success (success)
);

-- Organization Settings (extend existing or create new)
CREATE TABLE IF NOT EXISTS organization_settings (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) UNIQUE NOT NULL,
    privacy_settings TEXT, -- JSON
    security_settings TEXT, -- JSON
    ai_settings TEXT, -- JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_org_settings_org (organization_id)
);

-- Enhanced Audit Logs (extend existing audit_logs table)
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45);
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS user_agent TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS session_id VARCHAR(255);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_date ON audit_logs (organization_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);

-- Data Retention Policies
CREATE TABLE IF NOT EXISTS data_retention_policies (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    data_type ENUM('documents', 'audit_logs', 'ai_usage', 'user_data', 'consent_records') NOT NULL,
    retention_days INTEGER NOT NULL,
    auto_delete BOOLEAN DEFAULT false,
    last_cleanup TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    UNIQUE KEY unique_org_data_type (organization_id, data_type),
    INDEX idx_retention_org (organization_id),
    INDEX idx_retention_cleanup (auto_delete, last_cleanup)
);

-- PII Detection Patterns (for custom patterns)
CREATE TABLE IF NOT EXISTS pii_patterns (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    pattern_name VARCHAR(255) NOT NULL,
    regex_pattern TEXT NOT NULL,
    replacement_text VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    severity ENUM('low', 'medium', 'high') NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_pii_patterns_org (organization_id),
    INDEX idx_pii_patterns_category (category),
    INDEX idx_pii_patterns_active (is_active)
);

-- Security Incidents
CREATE TABLE IF NOT EXISTS security_incidents (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    incident_type ENUM('unauthorized_access', 'data_breach', 'pii_exposure', 'api_abuse', 'consent_violation') NOT NULL,
    severity ENUM('low', 'medium', 'high', 'critical') NOT NULL,
    description TEXT NOT NULL,
    affected_users TEXT, -- JSON array of user IDs
    detection_method VARCHAR(255),
    status ENUM('open', 'investigating', 'resolved', 'closed') DEFAULT 'open',
    assigned_to VARCHAR(255),
    resolution_notes TEXT,
    detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    metadata TEXT, -- JSON
    
    INDEX idx_incidents_org (organization_id),
    INDEX idx_incidents_type (incident_type),
    INDEX idx_incidents_severity (severity),
    INDEX idx_incidents_status (status),
    INDEX idx_incidents_date (detected_at)
);

-- Compliance Reports
CREATE TABLE IF NOT EXISTS compliance_reports (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    report_type ENUM('gdpr', 'ccpa', 'hipaa', 'sox', 'custom') NOT NULL,
    report_period_start DATE NOT NULL,
    report_period_end DATE NOT NULL,
    compliance_score DECIMAL(5, 2), -- 0-100
    findings TEXT, -- JSON
    recommendations TEXT, -- JSON
    generated_by VARCHAR(255) NOT NULL,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    INDEX idx_compliance_org (organization_id),
    INDEX idx_compliance_type (report_type),
    INDEX idx_compliance_period (report_period_start, report_period_end)
);

-- Data Processing Activities (GDPR Article 30)
CREATE TABLE IF NOT EXISTS data_processing_activities (
    id VARCHAR(255) PRIMARY KEY,
    organization_id VARCHAR(255) NOT NULL,
    activity_name VARCHAR(255) NOT NULL,
    purpose TEXT NOT NULL,
    legal_basis ENUM('consent', 'contract', 'legal_obligation', 'vital_interests', 'public_task', 'legitimate_interests') NOT NULL,
    data_categories TEXT, -- JSON array
    data_subjects TEXT, -- JSON array
    recipients TEXT, -- JSON array
    retention_period INTEGER, -- days
    security_measures TEXT, -- JSON
    cross_border_transfers BOOLEAN DEFAULT false,
    transfer_safeguards TEXT,
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    INDEX idx_processing_org (organization_id),
    INDEX idx_processing_legal_basis (legal_basis)
);

-- Insert default data retention policies
INSERT IGNORE INTO data_retention_policies (id, organization_id, data_type, retention_days, auto_delete) VALUES
('default-documents', 'default', 'documents', 2555, false), -- 7 years
('default-audit', 'default', 'audit_logs', 2555, false), -- 7 years
('default-ai', 'default', 'ai_usage', 365, true), -- 1 year
('default-user', 'default', 'user_data', 2555, false), -- 7 years
('default-consent', 'default', 'consent_records', 2555, false); -- 7 years

-- Create views for common queries
CREATE OR REPLACE VIEW ai_usage_summary AS
SELECT 
    organization_id,
    DATE(created_at) as usage_date,
    provider,
    COUNT(*) as request_count,
    SUM(total_tokens) as total_tokens,
    SUM(cost) as total_cost,
    AVG(duration) as avg_duration,
    SUM(CASE WHEN success = true THEN 1 ELSE 0 END) / COUNT(*) * 100 as success_rate
FROM ai_usage_logs
GROUP BY organization_id, DATE(created_at), provider;

CREATE OR REPLACE VIEW consent_status AS
SELECT 
    user_id,
    organization_id,
    consent_type,
    granted,
    granted_at,
    revoked_at,
    expires_at,
    CASE 
        WHEN revoked_at IS NOT NULL THEN 'revoked'
        WHEN expires_at IS NOT NULL AND expires_at < NOW() THEN 'expired'
        WHEN granted = true THEN 'active'
        ELSE 'not_granted'
    END as status
FROM consent_records
WHERE id IN (
    SELECT MAX(id) 
    FROM consent_records 
    GROUP BY user_id, organization_id, consent_type
);

CREATE OR REPLACE VIEW security_dashboard AS
SELECT 
    organization_id,
    COUNT(CASE WHEN incident_type = 'unauthorized_access' THEN 1 END) as unauthorized_access_count,
    COUNT(CASE WHEN incident_type = 'data_breach' THEN 1 END) as data_breach_count,
    COUNT(CASE WHEN incident_type = 'pii_exposure' THEN 1 END) as pii_exposure_count,
    COUNT(CASE WHEN severity = 'critical' THEN 1 END) as critical_incidents,
    COUNT(CASE WHEN status = 'open' THEN 1 END) as open_incidents,
    MAX(detected_at) as last_incident_date
FROM security_incidents
WHERE detected_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
GROUP BY organization_id;