// Generated TypeScript types from Prisma schema
// This file is auto-generated. Do not edit manually.

// Enums from Prisma schema
export enum UserRole {
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
  VIEWER = 'VIEWER',
}

export enum BoardType {
  KANBAN = 'KANBAN',
  LIST = 'LIST',
  PROCESS_FLOW = 'PROCESS_FLOW',
  TIMELINE = 'TIMELINE',
  SWIMLANES = 'SWIMLANES',
}

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
  BLOCKED = 'BLOCKED',
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum CustomFieldType {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  DATE = 'DATE',
  SELECT = 'SELECT',
  MULTI_SELECT = 'MULTI_SELECT',
}

export enum DocumentType {
  PDD = 'PDD', // Process Definition Document (RPA)
  BRD = 'BRD', // Business Requirements Document (Traditional)
  PRD = 'PRD', // Product Requirements Document (Agentic/AI)
  SRS = 'SRS', // Software Requirements Specification
  FRD = 'FRD', // Functional Requirements Document
  TRD = 'TRD', // Technical Requirements Document
}

export enum DocumentStatus {
  DRAFT = 'DRAFT',
  REVIEW = 'REVIEW',
  APPROVED = 'APPROVED',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export interface Organization {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationWithRelations extends Organization {
  model: Organization;
  users: User[];
  projects: Project[];
  auditLogs: AuditLog[];
  apiTokens: ApiToken[];
  customFields: CustomField[];
}

export interface CreateOrganization {
  name: string;
}

export interface UpdateOrganization {
  name?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithRelations extends User {
  model: User;
  organization: Organization;
  assignedTasks: Task[];
  comments: Comment[];
  auditLogs: AuditLog[];
}

export interface CreateUser {
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  orgId?: string;
}

export interface UpdateUser {
  email?: string;
  passwordHash?: string;
  name?: string;
  role?: string;
  orgId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectWithRelations extends Project {
  model: Project;
  organization: Organization;
  boards: Board[];
}

export interface CreateProject {
  name: string;
  description?: string;
  orgId?: string;
}

export interface UpdateProject {
  name?: string;
  description?: string;
  orgId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Board {
  id: string;
  name: string;
  type: string;
  projectId: string;
  viewConfig?: string; // JSON string containing BoardViewConfig
  createdAt: Date;
  updatedAt: Date;
}

export interface BoardWithRelations extends Board {
  model: Board;
  project: Project;
  lists: List[];
  processMetrics?: ProcessMetrics[];
  analytics?: BoardAnalytics;
  parsedViewConfig?: BoardViewConfig;
}

export interface CreateBoard {
  name: string;
  type: string;
  projectId?: string;
  viewConfig?: string;
}

export interface UpdateBoard {
  name?: string;
  type?: string;
  projectId?: string;
  viewConfig?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface List {
  id: string;
  name: string;
  position: number;
  boardId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListWithRelations extends List {
  model: List;
  board: Board;
  tasks: Task[];
}

export interface CreateList {
  name: string;
  position: number;
  boardId?: string;
}

export interface UpdateList {
  name?: string;
  position?: number;
  boardId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  dueDate?: Date;
  assigneeId?: string;
  listId: string;
  parentId?: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskWithRelations extends Task {
  model: Task;
  list: List;
  assignee?: User | null;
  parent?: Task | null;
  subtasks: Task[];
  comments: Comment[];
  attachments: Attachment[];
  customValues: CustomValue[];
}

export interface CreateTask {
  title: string;
  description?: string;
  status: string;
  priority: string;
  dueDate?: Date;
  assigneeId?: string;
  listId?: string;
  parentId?: string;
  position: number;
}

export interface UpdateTask {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: Date;
  assigneeId?: string;
  listId?: string;
  parentId?: string;
  position?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Comment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentWithRelations extends Comment {
  model: Comment;
  task: Task;
  author: User;
}

export interface CreateComment {
  content: string;
  taskId?: string;
  authorId?: string;
}

export interface UpdateComment {
  content?: string;
  taskId?: string;
  authorId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Attachment {
  id: string;
  filename: string;
  filepath: string;
  mimetype: string;
  size: number;
  taskId: string;
  uploadedBy: string;
  createdAt: Date;
}

export interface AttachmentWithRelations extends Attachment {
  model: Attachment;
  task: Task;
}

export interface CreateAttachment {
  filename: string;
  filepath: string;
  mimetype: string;
  size: number;
  taskId?: string;
  uploadedBy: string;
}

export interface UpdateAttachment {
  filename?: string;
  filepath?: string;
  mimetype?: string;
  size?: number;
  taskId?: string;
  uploadedBy?: string;
  createdAt?: Date;
}

export interface CustomField {
  id: string;
  name: string;
  type: string;
  orgId: string;
}

export interface CustomFieldWithRelations extends CustomField {
  model: CustomField;
  organization: Organization;
  values: CustomValue[];
}

export interface CreateCustomField {
  name: string;
  type: string;
  orgId?: string;
}

export interface UpdateCustomField {
  name?: string;
  type?: string;
  orgId?: string;
}

export interface CustomValue {
  id: string;
  value: string;
  fieldId: string;
  taskId: string;
}

export interface CustomValueWithRelations extends CustomValue {
  model: CustomValue;
  field: CustomField;
  task: Task;
}

export interface CreateCustomValue {
  value: string;
  fieldId?: string;
  taskId?: string;
}

export interface UpdateCustomValue {
  value?: string;
  fieldId?: string;
  taskId?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: string;
  userId: string;
  orgId: string;
  createdAt: Date;
}

export interface AuditLogWithRelations extends AuditLog {
  model: AuditLog;
  user: User;
  organization: Organization;
}

export interface CreateAuditLog {
  action: string;
  entityType: string;
  entityId?: string;
  changes?: string;
  userId?: string;
  orgId?: string;
}

export interface UpdateAuditLog {
  action?: string;
  entityType?: string;
  entityId?: string;
  changes?: string;
  userId?: string;
  orgId?: string;
  createdAt?: Date;
}

export interface ApiToken {
  id: string;
  name: string;
  token: string;
  permissions: string;
  orgId: string;
  createdAt: Date;
  expiresAt?: Date;
  lastUsed?: Date;
}

export interface ApiTokenWithRelations extends ApiToken {
  model: ApiToken;
  organization: Organization;
}

export interface CreateApiToken {
  name: string;
  token: string;
  permissions: string;
  orgId?: string;
  expiresAt?: Date;
  lastUsed?: Date;
}

export interface UpdateApiToken {
  name?: string;
  token?: string;
  permissions?: string;
  orgId?: string;
  createdAt?: Date;
  expiresAt?: Date;
  lastUsed?: Date;
}

export interface Document {
  id: string;
  title: string;
  type: string;
  content: string; // JSON string with rich content and sections
  status: string;
  templateId?: string;
  projectId?: string;
  authorId: string;
  orgId: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentWithRelations extends Document {
  model: Document;
  template?: DocumentTemplate | null;
  project?: Project | null;
  author: User;
  organization: Organization;
  versions: DocumentVersion[];
  tasks: Task[];
  meetingTranscripts: MeetingTranscript[];
}

export interface CreateDocument {
  title: string;
  type: string;
  content: string;
  status?: string;
  templateId?: string;
  projectId?: string;
  authorId: string;
  orgId: string;
  version?: number;
}

export interface UpdateDocument {
  title?: string;
  type?: string;
  content?: string;
  status?: string;
  templateId?: string;
  projectId?: string;
  authorId?: string;
  orgId?: string;
  version?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  type: string;
  structure: any; // Parsed template structure and sections
  styling: any; // Parsed colors, fonts, branding
  orgId: string;
  isDefault: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  creator?: {
    id: string;
    name: string;
    email: string;
  };
  documentCount?: number;
}

export interface DocumentTemplateWithRelations extends DocumentTemplate {
  model: DocumentTemplate;
  organization: Organization;
  creator: User;
  documents: Document[];
}

export interface CreateDocumentTemplate {
  name: string;
  type: string;
  structure: string;
  styling: string;
  orgId: string;
  isDefault?: boolean;
  createdBy: string;
}

export interface UpdateDocumentTemplate {
  name?: string;
  type?: string;
  structure?: string;
  styling?: string;
  orgId?: string;
  isDefault?: boolean;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  content: string; // JSON string
  changes?: string; // Summary of changes
  createdBy: string;
  createdAt: Date;
}

export interface DocumentVersionWithRelations extends DocumentVersion {
  model: DocumentVersion;
  document: Document;
  author: User;
}

export interface CreateDocumentVersion {
  documentId: string;
  version: number;
  content: string;
  changes?: string;
  createdBy: string;
}

export interface UpdateDocumentVersion {
  documentId?: string;
  version?: number;
  content?: string;
  changes?: string;
  createdBy?: string;
  createdAt?: Date;
}

export interface MeetingTranscript {
  id: string;
  filename: string;
  content: string; // Raw transcript content
  extractedData: string; // JSON string with parsed stakeholders, requirements, decisions
  documentId?: string;
  uploadedBy: string;
  orgId: string;
  createdAt: Date;
}

export interface MeetingTranscriptWithRelations extends MeetingTranscript {
  model: MeetingTranscript;
  document?: Document | null;
  uploader: User;
  organization: Organization;
}

export interface CreateMeetingTranscript {
  filename: string;
  content: string;
  extractedData: string;
  documentId?: string;
  uploadedBy: string;
  orgId: string;
}

export interface UpdateMeetingTranscript {
  filename?: string;
  content?: string;
  extractedData?: string;
  documentId?: string;
  uploadedBy?: string;
  orgId?: string;
  createdAt?: Date;
}

export interface ProcessMetrics {
  id: string;
  boardId: string;
  taskId?: string;
  metric: string; // cycle_time, lead_time, throughput, bottleneck_score
  value: number;
  period: string; // daily, weekly, monthly
  date: Date;
  createdAt: Date;
}

export interface ProcessMetricsWithRelations extends ProcessMetrics {
  model: ProcessMetrics;
  board: Board;
  task?: Task | null;
}

export interface CreateProcessMetrics {
  boardId: string;
  taskId?: string;
  metric: string;
  value: number;
  period: string;
  date: Date;
}

export interface UpdateProcessMetrics {
  boardId?: string;
  taskId?: string;
  metric?: string;
  value?: number;
  period?: string;
  date?: Date;
  createdAt?: Date;
}

// Document content structure types
export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  order: number;
  type: 'text' | 'table' | 'list' | 'image' | 'chart';
}

export interface DocumentContent {
  sections: DocumentSection[];
  metadata: {
    stakeholders?: string[];
    requirements?: string[];
    decisions?: string[];
    risks?: string[];
  };
}

// Template structure types
export interface TemplateSection {
  id: string;
  title: string;
  description: string;
  required: boolean;
  order: number;
  type: 'text' | 'table' | 'list' | 'image' | 'chart';
  placeholder?: string;
}

export interface TemplateStructure {
  sections: TemplateSection[];
  metadata: {
    documentType: DocumentType;
    version: string;
    author: string;
  };
}

// Extracted transcript data types
export interface ExtractedTranscriptData {
  stakeholders: {
    name: string;
    role: string;
    organization?: string;
  }[];
  requirements: {
    id: string;
    description: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    category: string;
    source: string; // Who mentioned it
  }[];
  decisions: {
    id: string;
    description: string;
    rationale: string;
    decisionMaker: string;
    timestamp: string;
  }[];
  actionItems: {
    id: string;
    description: string;
    assignee?: string;
    dueDate?: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
  }[];
  risks: {
    id: string;
    description: string;
    impact: 'HIGH' | 'MEDIUM' | 'LOW';
    probability: 'HIGH' | 'MEDIUM' | 'LOW';
    mitigation?: string;
  }[];
}

// Process Flow and Analytics Types
export interface ProcessFlowNode {
  id: string;
  listId: string;
  name: string;
  position: { x: number; y: number };
  type: 'start' | 'process' | 'decision' | 'end';
  bottleneckScore?: number;
  avgCycleTime?: number;
  taskCount?: number;
}

export interface ProcessFlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  throughput?: number;
}

export interface ProcessFlowData {
  nodes: ProcessFlowNode[];
  edges: ProcessFlowEdge[];
  bottlenecks: string[]; // List IDs that are bottlenecks
}

export interface SwimlaneConfig {
  id: string;
  name: string;
  type: 'user' | 'department' | 'priority' | 'custom';
  field?: string; // For custom swimlanes
  color?: string;
}

export interface TimelineTask {
  id: string;
  title: string;
  startDate: Date;
  endDate?: Date;
  duration?: number; // in days
  dependencies?: string[]; // Task IDs this depends on
  progress?: number; // 0-100
  assigneeId?: string;
  priority: string;
  status: string;
}

export interface BoardViewConfig {
  type: BoardType;
  swimlanes?: SwimlaneConfig[];
  processFlow?: ProcessFlowData;
  timeline?: {
    startDate: Date;
    endDate: Date;
    viewMode: 'day' | 'week' | 'month';
  };
  filters?: {
    assignee?: string[];
    priority?: string[];
    status?: string[];
    dueDate?: { start?: Date; end?: Date };
  };
}

export interface BoardAnalytics {
  cycleTime: {
    average: number;
    median: number;
    trend: 'up' | 'down' | 'stable';
  };
  leadTime: {
    average: number;
    median: number;
    trend: 'up' | 'down' | 'stable';
  };
  throughput: {
    daily: number;
    weekly: number;
    monthly: number;
    trend: 'up' | 'down' | 'stable';
  };
  bottlenecks: {
    listId: string;
    listName: string;
    score: number;
    reason: string;
  }[];
  efficiency: {
    score: number; // 0-100
    suggestions: string[];
  };
}

// Utility types
export type EntityId = string;
export type Timestamp = Date;

// Common database operations
export interface DatabaseEntity {
  id: EntityId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// Pagination types
export interface PaginationOptions {
  skip?: number;
  take?: number;
  orderBy?: Record<string, 'asc' | 'desc'>;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  hasMore: boolean;
}
