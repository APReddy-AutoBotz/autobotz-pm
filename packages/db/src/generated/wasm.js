
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  Serializable: 'Serializable'
});

exports.Prisma.OrganizationScalarFieldEnum = {
  id: 'id',
  name: 'name',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  email: 'email',
  passwordHash: 'passwordHash',
  name: 'name',
  role: 'role',
  orgId: 'orgId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProjectScalarFieldEnum = {
  id: 'id',
  name: 'name',
  description: 'description',
  orgId: 'orgId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BoardScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  projectId: 'projectId',
  viewConfig: 'viewConfig',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ListScalarFieldEnum = {
  id: 'id',
  name: 'name',
  position: 'position',
  boardId: 'boardId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TaskScalarFieldEnum = {
  id: 'id',
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'dueDate',
  assigneeId: 'assigneeId',
  listId: 'listId',
  parentId: 'parentId',
  position: 'position',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CommentScalarFieldEnum = {
  id: 'id',
  content: 'content',
  taskId: 'taskId',
  authorId: 'authorId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.AttachmentScalarFieldEnum = {
  id: 'id',
  filename: 'filename',
  originalName: 'originalName',
  filepath: 'filepath',
  mimetype: 'mimetype',
  size: 'size',
  taskId: 'taskId',
  uploadedBy: 'uploadedBy',
  description: 'description',
  createdAt: 'createdAt'
};

exports.Prisma.CustomFieldScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  orgId: 'orgId'
};

exports.Prisma.CustomValueScalarFieldEnum = {
  id: 'id',
  value: 'value',
  fieldId: 'fieldId',
  taskId: 'taskId'
};

exports.Prisma.AuditLogScalarFieldEnum = {
  id: 'id',
  action: 'action',
  entityType: 'entityType',
  entityId: 'entityId',
  changes: 'changes',
  userId: 'userId',
  orgId: 'orgId',
  createdAt: 'createdAt'
};

exports.Prisma.ApiTokenScalarFieldEnum = {
  id: 'id',
  name: 'name',
  token: 'token',
  permissions: 'permissions',
  orgId: 'orgId',
  createdAt: 'createdAt',
  expiresAt: 'expiresAt',
  lastUsed: 'lastUsed'
};

exports.Prisma.SavedViewScalarFieldEnum = {
  id: 'id',
  name: 'name',
  description: 'description',
  filters: 'filters',
  isShared: 'isShared',
  createdBy: 'createdBy',
  orgId: 'orgId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentScalarFieldEnum = {
  id: 'id',
  title: 'title',
  type: 'type',
  content: 'content',
  status: 'status',
  templateId: 'templateId',
  projectId: 'projectId',
  authorId: 'authorId',
  orgId: 'orgId',
  version: 'version',
  securityLevel: 'securityLevel',
  isEncrypted: 'isEncrypted',
  encryptionKey: 'encryptionKey',
  watermark: 'watermark',
  accessLevel: 'accessLevel',
  retentionPolicy: 'retentionPolicy',
  complianceFlags: 'complianceFlags',
  approvalRequired: 'approvalRequired',
  digitalSignature: 'digitalSignature',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentTemplateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  structure: 'structure',
  styling: 'styling',
  orgId: 'orgId',
  isDefault: 'isDefault',
  createdBy: 'createdBy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentVersionScalarFieldEnum = {
  id: 'id',
  documentId: 'documentId',
  version: 'version',
  content: 'content',
  changes: 'changes',
  createdBy: 'createdBy',
  createdAt: 'createdAt'
};

exports.Prisma.MeetingTranscriptScalarFieldEnum = {
  id: 'id',
  filename: 'filename',
  content: 'content',
  extractedData: 'extractedData',
  documentId: 'documentId',
  uploadedBy: 'uploadedBy',
  orgId: 'orgId',
  createdAt: 'createdAt'
};

exports.Prisma.ProcessMetricsScalarFieldEnum = {
  id: 'id',
  boardId: 'boardId',
  taskId: 'taskId',
  metric: 'metric',
  value: 'value',
  period: 'period',
  date: 'date',
  createdAt: 'createdAt'
};

exports.Prisma.WebhookScalarFieldEnum = {
  id: 'id',
  url: 'url',
  events: 'events',
  secret: 'secret',
  active: 'active',
  orgId: 'orgId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WebhookDeliveryScalarFieldEnum = {
  id: 'id',
  webhookId: 'webhookId',
  eventType: 'eventType',
  payload: 'payload',
  success: 'success',
  statusCode: 'statusCode',
  responseBody: 'responseBody',
  error: 'error',
  deliveredAt: 'deliveredAt',
  duration: 'duration'
};

exports.Prisma.IntegrationScalarFieldEnum = {
  id: 'id',
  type: 'type',
  name: 'name',
  config: 'config',
  events: 'events',
  active: 'active',
  orgId: 'orgId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DocumentPermissionScalarFieldEnum = {
  id: 'id',
  documentId: 'documentId',
  userId: 'userId',
  role: 'role',
  permission: 'permission',
  grantedBy: 'grantedBy',
  grantedAt: 'grantedAt',
  expiresAt: 'expiresAt'
};

exports.Prisma.DocumentAccessLogScalarFieldEnum = {
  id: 'id',
  documentId: 'documentId',
  userId: 'userId',
  action: 'action',
  ipAddress: 'ipAddress',
  userAgent: 'userAgent',
  metadata: 'metadata',
  timestamp: 'timestamp'
};

exports.Prisma.DocumentApprovalScalarFieldEnum = {
  id: 'id',
  documentId: 'documentId',
  approverId: 'approverId',
  status: 'status',
  comments: 'comments',
  signature: 'signature',
  approvedAt: 'approvedAt',
  createdAt: 'createdAt'
};

exports.Prisma.ComplianceTemplateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  requirements: 'requirements',
  retention: 'retention',
  orgId: 'orgId',
  isActive: 'isActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};


exports.Prisma.ModelName = {
  Organization: 'Organization',
  User: 'User',
  Project: 'Project',
  Board: 'Board',
  List: 'List',
  Task: 'Task',
  Comment: 'Comment',
  Attachment: 'Attachment',
  CustomField: 'CustomField',
  CustomValue: 'CustomValue',
  AuditLog: 'AuditLog',
  ApiToken: 'ApiToken',
  SavedView: 'SavedView',
  Document: 'Document',
  DocumentTemplate: 'DocumentTemplate',
  DocumentVersion: 'DocumentVersion',
  MeetingTranscript: 'MeetingTranscript',
  ProcessMetrics: 'ProcessMetrics',
  Webhook: 'Webhook',
  WebhookDelivery: 'WebhookDelivery',
  Integration: 'Integration',
  DocumentPermission: 'DocumentPermission',
  DocumentAccessLog: 'DocumentAccessLog',
  DocumentApproval: 'DocumentApproval',
  ComplianceTemplate: 'ComplianceTemplate'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
