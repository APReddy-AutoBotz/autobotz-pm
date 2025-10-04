// Usage Metering Types
export interface UsageMetric {
  id: string;
  organizationId: string;
  metric: UsageMetricType;
  value: number;
  period: UsagePeriod;
  date: Date;
  metadata: Record<string, any>;
  createdAt: Date;
}

export type UsageMetricType = 
  | 'seats'
  | 'projects' 
  | 'ai_tokens'
  | 'storage_mb'
  | 'documents'
  | 'api_calls'
  | 'exports'
  | 'imports';

export type UsagePeriod = 'daily' | 'weekly' | 'monthly';

export type PlanType = 'starter' | 'pro' | 'enterprise';

export interface PlanLimits {
  seats: number;
  projects: number;
  aiTokensPerMonth: number;
  storageMB: number;
  documentsPerMonth: number;
  apiCallsPerMonth: number;
  features: string[];
}

export interface UsageThreshold {
  id: string;
  organizationId: string;
  metric: UsageMetricType;
  threshold: number;
  period: UsagePeriod;
  alertPercentage: number; // Alert at 80% = 0.8
  autoThrottle: boolean;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UsageDashboardData {
  organizationId: string;
  currentPlan: PlanType;
  billingPeriod: {
    start: Date;
    end: Date;
  };
  usage: {
    [K in UsageMetricType]: {
      current: number;
      limit: number;
      percentage: number;
      trend: 'up' | 'down' | 'stable';
    };
  };
  alerts: UsageAlert[];
  costs: {
    current: number;
    projected: number;
    currency: string;
  };
}

export interface UsageAlert {
  id: string;
  organizationId: string;
  metric: UsageMetricType;
  threshold: number;
  currentValue: number;
  severity: 'warning' | 'critical';
  message: string;
  createdAt: Date;
  acknowledged: boolean;
}

export interface BillingExportData {
  organizationId: string;
  organizationName: string;
  plan: PlanType;
  billingPeriod: {
    start: string;
    end: string;
  };
  usage: {
    [K in UsageMetricType]: number;
  };
  costs: {
    base: number;
    overages: number;
    total: number;
    currency: string;
  };
  details: Array<{
    date: string;
    metric: UsageMetricType;
    value: number;
    cost: number;
  }>;
}

export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  starter: {
    seats: 5,
    projects: 3,
    aiTokensPerMonth: 10000,
    storageMB: 1000,
    documentsPerMonth: 50,
    apiCallsPerMonth: 1000,
    features: ['basic_kanban', 'basic_documents', 'csv_export']
  },
  pro: {
    seats: 25,
    projects: 15,
    aiTokensPerMonth: 100000,
    storageMB: 10000,
    documentsPerMonth: 500,
    apiCallsPerMonth: 10000,
    features: ['advanced_kanban', 'ai_documents', 'process_flows', 'templates', 'api_access']
  },
  enterprise: {
    seats: -1, // unlimited
    projects: -1, // unlimited
    aiTokensPerMonth: 1000000,
    storageMB: 100000,
    documentsPerMonth: -1, // unlimited
    apiCallsPerMonth: 100000,
    features: ['all_features', 'sso', 'scim', 'advanced_security', 'custom_branding', 'priority_support']
  }
};