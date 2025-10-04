/**
 * Jira Integration Module
 * Main entry point for Jira integration functionality
 */

export { JiraClient } from './client';
export { JiraIntegrationService } from './service';
export {
  markdownToADF,
  formatGivenWhenThen,
  createJiraDescription,
  mapPriority,
  determineIssueType,
  generateLabels,
  createRequirementMapping,
} from './converter';
export type {
  JiraConfig,
  JiraProject,
  JiraIssue,
  JiraIssueFields,
  JiraIssueType,
  JiraPriority,
  JiraUser,
  JiraStatus,
  JiraIssueCreateRequest,
  JiraIssueUpdateRequest,
  JiraExportOptions,
  JiraExportResult,
  JiraSyncStatus,
  IssueLink,
  RequirementToIssueMapping,
  GivenWhenThenCriteria,
  JiraSearchRequest,
  JiraSearchResponse,
  JiraRemoteLink,
  PriorityMapping,
} from './types';
export { default as jiraRoutes } from './routes';
