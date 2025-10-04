-- Usage Metering Database Schema Updates

-- Usage metrics table
CREATE TABLE IF NOT EXISTS usage_metrics (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  org_id TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports')),
  value REAL NOT NULL DEFAULT 0,
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly')),
  date DATE NOT NULL,
  metadata JSON DEFAULT '{}',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  UNIQUE(org_id, metric, period, date)
);

-- Usage thresholds table
CREATE TABLE IF NOT EXISTS usage_thresholds (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  org_id TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports')),
  threshold REAL NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly')),
  alert_percentage REAL NOT NULL DEFAULT 0.8 CHECK (alert_percentage >= 0 AND alert_percentage <= 1),
  auto_throttle BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  UNIQUE(org_id, metric)
);

-- Usage alerts table
CREATE TABLE IF NOT EXISTS usage_alerts (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  org_id TEXT NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('seats', 'projects', 'ai_tokens', 'storage_mb', 'documents', 'api_calls', 'exports', 'imports')),
  threshold REAL NOT NULL,
  current_value REAL NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('warning', 'critical')),
  message TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at DATETIME,
  acknowledged_by TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (acknowledged_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Add plan column to organizations table if it doesn't exist
ALTER TABLE organizations ADD COLUMN plan TEXT DEFAULT 'starter' CHECK (plan IN ('starter', 'pro', 'enterprise'));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_usage_metrics_org_metric_date ON usage_metrics(org_id, metric, date);
CREATE INDEX IF NOT EXISTS idx_usage_metrics_date ON usage_metrics(date);
CREATE INDEX IF NOT EXISTS idx_usage_thresholds_org_metric ON usage_thresholds(org_id, metric);
CREATE INDEX IF NOT EXISTS idx_usage_alerts_org_acknowledged ON usage_alerts(org_id, acknowledged);
CREATE INDEX IF NOT EXISTS idx_usage_alerts_created_at ON usage_alerts(created_at);

-- Triggers to update updated_at timestamps
CREATE TRIGGER IF NOT EXISTS update_usage_metrics_updated_at
  AFTER UPDATE ON usage_metrics
  FOR EACH ROW
  BEGIN
    UPDATE usage_metrics SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;

CREATE TRIGGER IF NOT EXISTS update_usage_thresholds_updated_at
  AFTER UPDATE ON usage_thresholds
  FOR EACH ROW
  BEGIN
    UPDATE usage_thresholds SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;