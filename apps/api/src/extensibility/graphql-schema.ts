// GraphQL Schema for Public API
import { gql } from 'apollo-server-express';

export const typeDefs = gql`
  scalar DateTime
  scalar JSON

  type Query {
    # Organizations
    organization(id: ID!): Organization
    
    # Projects
    projects(limit: Int = 20, offset: Int = 0, search: String): ProjectConnection
    project(id: ID!): Project
    
    # Tasks
    tasks(
      projectId: ID
      boardId: ID
      listId: ID
      assigneeId: ID
      status: [TaskStatus!]
      priority: [Priority!]
      limit: Int = 20
      offset: Int = 0
      search: String
    ): TaskConnection
    task(id: ID!): Task
    
    # Documents
    documents(limit: Int = 20, offset: Int = 0, search: String): DocumentConnection
    document(id: ID!): Document
    
    # Custom Fields
    customFields(entityType: EntityType): [CustomField!]!
    customField(id: ID!): CustomField
    
    # Integrations
    integrations(type: IntegrationType, provider: IntegrationProvider): [Integration!]!
    integration(id: ID!): Integration
    
    # Migration Jobs
    migrationJobs: [MigrationJob!]!
    migrationJob(id: ID!): MigrationJob
  }

  type Mutation {
    # Projects
    createProject(input: CreateProjectInput!): Project!
    updateProject(id: ID!, input: UpdateProjectInput!): Project!
    deleteProject(id: ID!): Boolean!
    
    # Tasks
    createTask(input: CreateTaskInput!): Task!
    updateTask(id: ID!, input: UpdateTaskInput!): Task!
    deleteTask(id: ID!): Boolean!
    moveTask(id: ID!, listId: ID!, position: Int!): Task!
    
    # Documents
    createDocument(input: CreateDocumentInput!): Document!
    updateDocument(id: ID!, input: UpdateDocumentInput!): Document!
    deleteDocument(id: ID!): Boolean!
    generateDocument(input: GenerateDocumentInput!): Document!
    
    # Custom Fields
    createCustomField(input: CreateCustomFieldInput!): CustomField!
    updateCustomField(id: ID!, input: UpdateCustomFieldInput!): CustomField!
    deleteCustomField(id: ID!): Boolean!
    setCustomFieldValue(input: SetCustomFieldValueInput!): CustomFieldValue!
    
    # Integrations
    createIntegration(input: CreateIntegrationInput!): Integration!
    updateIntegration(id: ID!, input: UpdateIntegrationInput!): Integration!
    deleteIntegration(id: ID!): Boolean!
    testIntegration(id: ID!): IntegrationTestResult!
    syncIntegration(id: ID!): IntegrationSyncResult!
    
    # Migration
    createMigrationJob(input: CreateMigrationJobInput!): MigrationJob!
    startMigration(id: ID!): Boolean!
    cancelMigration(id: ID!): Boolean!
  }

  type Subscription {
    # Real-time updates
    taskUpdated(projectId: ID): Task!
    documentUpdated(documentId: ID): Document!
    migrationProgress(jobId: ID!): MigrationProgress!
  }

  # Core Types
  type Organization {
    id: ID!
    name: String!
    createdAt: DateTime!
    updatedAt: DateTime!
    projects(limit: Int, offset: Int): ProjectConnection!
    members: [User!]!
    customFields: [CustomField!]!
  }

  type User {
    id: ID!
    email: String!
    name: String!
    role: UserRole!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Project {
    id: ID!
    name: String!
    description: String
    organizationId: ID!
    createdAt: DateTime!
    updatedAt: DateTime!
    boards: [Board!]!
    tasks: [Task!]!
    documents: [Document!]!
    customFieldValues: [CustomFieldValue!]!
  }

  type Board {
    id: ID!
    name: String!
    type: BoardType!
    projectId: ID!
    createdAt: DateTime!
    updatedAt: DateTime!
    lists: [List!]!
  }

  type List {
    id: ID!
    name: String!
    position: Int!
    boardId: ID!
    createdAt: DateTime!
    updatedAt: DateTime!
    tasks: [Task!]!
  }

  type Task {
    id: ID!
    title: String!
    description: String
    status: TaskStatus!
    priority: Priority!
    dueDate: DateTime
    assigneeId: ID
    assignee: User
    listId: ID!
    list: List!
    parentId: ID
    parent: Task
    subtasks: [Task!]!
    position: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
    comments: [Comment!]!
    attachments: [Attachment!]!
    customFieldValues: [CustomFieldValue!]!
  }

  type Comment {
    id: ID!
    content: String!
    taskId: ID!
    authorId: ID!
    author: User!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Attachment {
    id: ID!
    filename: String!
    mimetype: String!
    size: Int!
    taskId: ID!
    uploadedBy: ID!
    uploader: User!
    downloadUrl: String!
    createdAt: DateTime!
  }

  type Document {
    id: ID!
    title: String!
    content: String!
    type: DocumentType!
    projectId: ID
    project: Project
    organizationId: ID!
    createdBy: ID!
    author: User!
    version: Int!
    isPublished: Boolean!
    createdAt: DateTime!
    updatedAt: DateTime!
    customFieldValues: [CustomFieldValue!]!
  }

  type CustomField {
    id: ID!
    name: String!
    type: CustomFieldType!
    entityType: EntityType!
    organizationId: ID!
    isRequired: Boolean!
    defaultValue: JSON
    options: [CustomFieldOption!]
    validation: JSON
    metadata: JSON
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type CustomFieldOption {
    id: ID!
    label: String!
    value: String!
    color: String
    isActive: Boolean!
  }

  type CustomFieldValue {
    id: ID!
    fieldId: ID!
    field: CustomField!
    entityId: ID!
    entityType: EntityType!
    value: JSON!
    organizationId: ID!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Integration {
    id: ID!
    name: String!
    type: IntegrationType!
    provider: IntegrationProvider!
    configuration: JSON!
    organizationId: ID!
    isActive: Boolean!
    lastSyncAt: DateTime
    syncStatus: SyncStatus!
    errorMessage: String
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type IntegrationTestResult {
    success: Boolean!
    message: String!
    details: JSON
  }

  type IntegrationSyncResult {
    success: Boolean!
    message: String!
    syncedItems: Int!
    errors: [String!]!
  }

  type MigrationJob {
    id: ID!
    name: String!
    sourceProvider: IntegrationProvider!
    sourceConfiguration: JSON!
    fieldMapping: JSON!
    organizationId: ID!
    projectId: ID
    status: MigrationStatus!
    progress: Int!
    totalItems: Int!
    processedItems: Int!
    errorCount: Int!
    errors: [MigrationError!]!
    result: MigrationResult
    createdAt: DateTime!
    updatedAt: DateTime!
    completedAt: DateTime
  }

  type MigrationError {
    itemId: String!
    itemType: String!
    error: String!
    field: String
    value: JSON
  }

  type MigrationResult {
    summary: MigrationSummary!
    entities: EntityCounts!
    customFields: Int!
    duration: Int!
  }

  type MigrationSummary {
    totalItems: Int!
    successfulItems: Int!
    failedItems: Int!
    skippedItems: Int!
  }

  type EntityCounts {
    projects: Int!
    tasks: Int!
    users: Int!
    comments: Int!
    attachments: Int!
  }

  type MigrationProgress {
    jobId: ID!
    status: MigrationStatus!
    progress: Int!
    processedItems: Int!
    totalItems: Int!
    errors: [MigrationError!]!
  }

  # Connection Types for Pagination
  type ProjectConnection {
    nodes: [Project!]!
    totalCount: Int!
    pageInfo: PageInfo!
  }

  type TaskConnection {
    nodes: [Task!]!
    totalCount: Int!
    pageInfo: PageInfo!
  }

  type DocumentConnection {
    nodes: [Document!]!
    totalCount: Int!
    pageInfo: PageInfo!
  }

  type PageInfo {
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
    startCursor: String
    endCursor: String
  }

  # Enums
  enum UserRole {
    ADMIN
    MEMBER
    VIEWER
  }

  enum BoardType {
    KANBAN
    LIST
  }

  enum TaskStatus {
    TODO
    IN_PROGRESS
    DONE
    BLOCKED
  }

  enum Priority {
    LOW
    MEDIUM
    HIGH
    URGENT
  }

  enum DocumentType {
    BRD
    PDD
    PRD
    GENERAL
  }

  enum CustomFieldType {
    TEXT
    NUMBER
    DATE
    DATETIME
    BOOLEAN
    SELECT
    MULTI_SELECT
    URL
    EMAIL
    PHONE
    CURRENCY
    PERCENTAGE
    FORMULA
  }

  enum EntityType {
    TASK
    PROJECT
    DOCUMENT
    USER
    ORGANIZATION
  }

  enum IntegrationType {
    SOURCE_CONTROL
    COMMUNICATION
    FILE_STORAGE
    PROJECT_MANAGEMENT
    CI_CD
    MONITORING
    CUSTOM
  }

  enum IntegrationProvider {
    GITHUB
    GITLAB
    BITBUCKET
    SLACK
    TEAMS
    DISCORD
    GOOGLE_DRIVE
    SHAREPOINT
    DROPBOX
    JIRA
    LINEAR
    CLICKUP
    ASANA
    TRELLO
    JENKINS
    GITHUB_ACTIONS
    AZURE_DEVOPS
    DATADOG
    NEW_RELIC
    CUSTOM
  }

  enum SyncStatus {
    IDLE
    SYNCING
    SUCCESS
    ERROR
  }

  enum MigrationStatus {
    PENDING
    ANALYZING
    MAPPING
    MIGRATING
    COMPLETED
    FAILED
    CANCELLED
  }

  # Input Types
  input CreateProjectInput {
    name: String!
    description: String
  }

  input UpdateProjectInput {
    name: String
    description: String
  }

  input CreateTaskInput {
    title: String!
    description: String
    status: TaskStatus = TODO
    priority: Priority = MEDIUM
    dueDate: DateTime
    assigneeId: ID
    listId: ID!
    parentId: ID
    position: Int
  }

  input UpdateTaskInput {
    title: String
    description: String
    status: TaskStatus
    priority: Priority
    dueDate: DateTime
    assigneeId: ID
    position: Int
  }

  input CreateDocumentInput {
    title: String!
    content: String!
    type: DocumentType!
    projectId: ID
  }

  input UpdateDocumentInput {
    title: String
    content: String
    isPublished: Boolean
  }

  input GenerateDocumentInput {
    type: DocumentType!
    projectId: ID
    transcriptContent: String
    additionalContext: String
  }

  input CreateCustomFieldInput {
    name: String!
    type: CustomFieldType!
    entityType: EntityType!
    isRequired: Boolean = false
    defaultValue: JSON
    options: [CustomFieldOptionInput!]
    validation: JSON
    metadata: JSON
  }

  input UpdateCustomFieldInput {
    name: String
    isRequired: Boolean
    defaultValue: JSON
    options: [CustomFieldOptionInput!]
    validation: JSON
    metadata: JSON
  }

  input CustomFieldOptionInput {
    label: String!
    value: String!
    color: String
    isActive: Boolean = true
  }

  input SetCustomFieldValueInput {
    fieldId: ID!
    entityId: ID!
    entityType: EntityType!
    value: JSON!
  }

  input CreateIntegrationInput {
    name: String!
    type: IntegrationType!
    provider: IntegrationProvider!
    configuration: JSON!
    credentials: JSON!
  }

  input UpdateIntegrationInput {
    name: String
    configuration: JSON
    credentials: JSON
    isActive: Boolean
  }

  input CreateMigrationJobInput {
    name: String!
    sourceProvider: IntegrationProvider!
    sourceConfiguration: JSON!
    fieldMapping: JSON!
    projectId: ID
  }
`;

export default typeDefs;