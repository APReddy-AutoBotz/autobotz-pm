/**
 * Jira Integration Types
 * Defines interfaces for Jira API integration
 */

export interface JiraConfig {
  baseUrl: string;
  username?: string;
  apiToken?: string;
  accessToken?: string;
  cloudId?: string;
}

export interface JiraProject {
  id: string;
  key: string;
  name: string;
  projectTypeKey: string;
  simplified: boolean;
  style: string;
  isPrivate: boolean;
}

export interface JiraIssue {
  id: string;
  key: string;
  self: string;
  fields: JiraIssueFields;
}

export interface JiraIssueFields {
  summary: string;
  description?: any; // Can be string or ADF (Atlassian Document Format)
  issuetype: JiraIssueType;
  project: {
    id: string;
    key: string;
  };
  priority?: JiraPriority;
  labels?: string[];
  assignee?: JiraUser | null;
  reporter?: JiraUser;
  status?: JiraStatus;
  parent?: {
    id: string;
    key: string;
  };
  customfield_10016?: number; // Story points (common custom field)
  [key: string]: any; // Allow for custom fields
}

export interface JiraIssueType {
  id: string;
  name: string;
  subtask: boolean;
  hierarchyLevel?: number;
}

export interface JiraPriority {
  id: string;
  name: string;
  iconUrl?: string;
}

export interface JiraUser {
  accountId: string;
  displayName: string;
  emailAddress?: string;
  active: boolean;
}

export interface JiraStatus {
  id: string;
  name: string;
  statusCategory: {
    id: number;
    key: string;
    name: string;
  };
}

export interface JiraIssueCreateRequest {
  fields: {
    project: {
      key: string;
    };
    summary: string;
    description: any; // ADF format or string
    issuetype: {
      name: string;
    };
    priority?: {
      name: string;
    };
    labels?: string[];
    parent?: {
      key: string;
    };
    [key: string]: any;
  };
}

export interface JiraIssueUpdateRequest {
  fields?: Partial<JiraIssueFields>;
  update?: {
    [fieldName: string]: Array<{
      add?: any;
      set?: any;
      remove?: any;
    }>;
  };
}

export interface JiraExportOptions {
  projectKey: string;
  epicName?: string;
  createEpic?: boolean;
  priorityMapping?: PriorityMapping;
  labelPrefix?: string;
  assignee?: string;
  linkToDocument?: boolean;
  documentUrl?: string;
}

export interface PriorityMapping {
  CRITICAL: string;
  HIGH: string;
  MEDIUM: string;
  LOW: string;
}

export interface JiraExportResult {
  success: boolean;
  epicKey?: string;
  epicUrl?: string;
  storyKeys: string[];
  storyUrls: string[];
  issueLinks: IssueLink[];
  error?: string;
}

export interface IssueLink {
  requirementId: string;
  issueKey: string;
  issueUrl: string;
  issueType: string;
}

export interface JiraSyncStatus {
  documentId: string;
  jiraEpicKey?: string;
  jiraIssueKeys: string[];
  lastSyncedAt: Date;
  syncDirection: 'to_jira' | 'from_jira' | 'bidirectional';
  status: 'synced' | 'pending' | 'conflict' | 'error';
  conflictDetails?: {
    issueKey: string;
    conflictType: 'status' | 'content' | 'priority' | 'both';
    localValue: any;
    remoteValue: any;
  }[];
}

export interface RequirementToIssueMapping {
  requirementId: string;
  requirementType: string;
  issueType: 'Epic' | 'Story' | 'Task' | 'Bug';
  priority: string;
  labels: string[];
}

export interface GivenWhenThenCriteria {
  given: string[];
  when: string[];
  then: string[];
}

export interface JiraWebhookPayload {
  webhookEvent: string;
  issue: JiraIssue;
  changelog?: {
    items: Array<{
      field: string;
      fieldtype: string;
      from: any;
      fromString: string;
      to: any;
      toString: string;
    }>;
  };
  user: JiraUser;
  timestamp: number;
}

export interface JiraSearchRequest {
  jql: string;
  startAt?: number;
  maxResults?: number;
  fields?: string[];
  expand?: string[];
}

export interface JiraSearchResponse {
  startAt: number;
  maxResults: number;
  total: number;
  issues: JiraIssue[];
}

export interface JiraRemoteLink {
  id?: string;
  globalId?: string;
  application?: {
    type: string;
    name: string;
  };
  relationship?: string;
  object: {
    url: string;
    title: string;
    summary?: string;
    icon?: {
      url16x16: string;
      title: string;
    };
    status?: {
      resolved: boolean;
      icon?: {
        url16x16: string;
        title: string;
        link: string;
      };
    };
  };
}
