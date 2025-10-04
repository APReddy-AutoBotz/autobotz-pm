// Public API and Extensibility Framework Types
export interface CustomField {
  id: string;
  name: string;
  type: CustomFieldType;
  entityType: EntityType;
  organizationId: string;
  isRequired: boolean;
  defaultValue?: any;
  options?: CustomFieldOption[];
  validation?: CustomFieldValidation;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type CustomFieldType = 
  | 'TEXT' 
  | 'NUMBER' 
  | 'DATE' 
  | 'DATETIME'
  | 'BOOLEAN'
  | 'SELECT'
  | 'MULTI_SELECT'
  | 'URL'
  | 'EMAIL'
  | 'PHONE'
  | 'CURRENCY'
  | 'PERCENTAGE'
  | 'FORMULA';

export type EntityType = 'TASK' | 'PROJECT' | 'DOCUMENT' | 'USER' | 'ORGANIZATION';

export interface CustomFieldOption {
  id: string;
  label: string;
  value: string;
  color?: string;
  isActive: boolean;
}

export interface CustomFieldValidation {
  min?: number;
  max?: number;
  pattern?: string;
  required?: boolean;
  unique?: boolean;
}

export interface CustomFieldValue {
  id: string;
  fieldId: string;
  entityId: string;
  entityType: EntityType;
  value: any;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}

// OAuth Application Types
export interface OAuthApplication {
  id: string;
  name: string;
  description?: string;
  clientId: string;
  clientSecret: string;
  redirectUris: string[];
  scopes: OAuthScope[];
  organizationId: string;
  isActive: boolean;
  webhookUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type OAuthScope = 
  | 'read:projects'
  | 'write:projects'
  | 'read:tasks'
  | 'write:tasks'
  | 'read:documents'
  | 'write:documents'
  | 'read:users'
  | 'write:users'
  | 'read:organizations'
  | 'write:organizations'
  | 'admin';

export interface OAuthToken {
  id: string;
  applicationId: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
  scopes: OAuthScope[];
  expiresAt: Date;
  createdAt: Date;
}

// Integration Types
export interface Integration {
  id: string;
  name: string;
  type: IntegrationType;
  provider: IntegrationProvider;
  configuration: Record<string, any>;
  credentials: Record<string, any>;
  organizationId: string;
  isActive: boolean;
  lastSyncAt?: Date;
  syncStatus: SyncStatus;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type IntegrationType = 
  | 'SOURCE_CONTROL'
  | 'COMMUNICATION'
  | 'FILE_STORAGE'
  | 'PROJECT_MANAGEMENT'
  | 'CI_CD'
  | 'MONITORING'
  | 'CUSTOM';

export type IntegrationProvider = 
  | 'GITHUB'
  | 'GITLAB'
  | 'BITBUCKET'
  | 'SLACK'
  | 'TEAMS'
  | 'DISCORD'
  | 'GOOGLE_DRIVE'
  | 'SHAREPOINT'
  | 'DROPBOX'
  | 'JIRA'
  | 'LINEAR'
  | 'CLICKUP'
  | 'ASANA'
  | 'TRELLO'
  | 'JENKINS'
  | 'GITHUB_ACTIONS'
  | 'AZURE_DEVOPS'
  | 'DATADOG'
  | 'NEW_RELIC'
  | 'CUSTOM';

export type SyncStatus = 'IDLE' | 'SYNCING' | 'SUCCESS' | 'ERROR';

// Data Migration Types
export interface MigrationJob {
  id: string;
  name: string;
  sourceProvider: IntegrationProvider;
  sourceConfiguration: Record<string, any>;
  fieldMapping: FieldMapping;
  organizationId: string;
  projectId?: string;
  status: MigrationStatus;
  progress: number;
  totalItems: number;
  processedItems: number;
  errorCount: number;
  errors: MigrationError[];
  result?: MigrationResult;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export type MigrationStatus = 
  | 'PENDING'
  | 'ANALYZING'
  | 'MAPPING'
  | 'MIGRATING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface FieldMapping {
  [sourceField: string]: {
    targetField: string;
    targetType: string;
    transformation?: string;
    defaultValue?: any;
    required: boolean;
  };
}

export interface MigrationError {
  itemId: string;
  itemType: string;
  error: string;
  field?: string;
  value?: any;
}

export interface MigrationResult {
  summary: {
    totalItems: number;
    successfulItems: number;
    failedItems: number;
    skippedItems: number;
  };
  entities: {
    projects: number;
    tasks: number;
    users: number;
    comments: number;
    attachments: number;
  };
  customFields: number;
  duration: number;
}

// GraphQL Types
export interface GraphQLContext {
  user?: {
    id: string;
    email: string;
    organizationId: string;
    role: string;
  };
  organizationId: string;
  scopes: OAuthScope[];
  rateLimit: {
    remaining: number;
    resetTime: Date;
  };
}

// SDK Generation Types
export interface SDKConfig {
  language: SDKLanguage;
  packageName: string;
  version: string;
  author?: string;
  description?: string;
  repository?: string;
  license?: string;
}

export type SDKLanguage = 
  | 'typescript'
  | 'javascript'
  | 'python'
  | 'go'
  | 'java'
  | 'csharp'
  | 'php'
  | 'ruby';

// Webhook Types for Integrations
export interface WebhookEvent {
  id: string;
  type: string;
  data: Record<string, any>;
  organizationId: string;
  timestamp: Date;
  source: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventId: string;
  url: string;
  payload: Record<string, any>;
  status: WebhookDeliveryStatus;
  responseCode?: number;
  responseBody?: string;
  attempts: number;
  nextRetryAt?: Date;
  createdAt: Date;
  deliveredAt?: Date;
}

export type WebhookDeliveryStatus = 
  | 'PENDING'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETRYING'
  | 'ABANDONED';