import { OpenAPIV3_1 } from 'openapi-types';

export const openApiSpec: OpenAPIV3_1.Document = {
  openapi: '3.1.0',
  info: {
    title: 'AutoBotZ PM API',
    version: '1.0.0',
    description: 'A lightweight, business analyst-first project management platform API',
    contact: {
      name: 'AutoBotZ PM Support',
      email: 'support@autobotz-pm.com'
    },
    license: {
      name: 'Commercial License',
      url: 'https://autobotz-pm.com/license'
    }
  },
  servers: [
    {
      url: 'http://localhost:3001',
      description: 'Development server'
    },
    {
      url: 'https://api.autobotz-pm.com',
      description: 'Production server'
    }
  ],
  security: [
    {
      bearerAuth: []
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT token obtained from /auth/login endpoint'
      }
    },
    schemas: {
      // Error Response Schema
      ErrorResponse: {
        type: 'object',
        required: ['error'],
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message', 'timestamp', 'requestId'],
            properties: {
              code: {
                type: 'string',
                description: 'Error code identifier'
              },
              message: {
                type: 'string',
                description: 'Human-readable error message'
              },
              details: {
                type: 'object',
                description: 'Additional error details'
              },
              timestamp: {
                type: 'string',
                format: 'date-time',
                description: 'ISO timestamp when error occurred'
              },
              requestId: {
                type: 'string',
                description: 'Unique request identifier for tracking'
              }
            }
          }
        }
      },

      // User Schemas
      User: {
        type: 'object',
        required: ['id', 'email', 'name', 'role', 'orgId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique user identifier'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'User email address'
          },
          name: {
            type: 'string',
            description: 'User display name'
          },
          role: {
            $ref: '#/components/schemas/UserRole'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID the user belongs to'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      UserRole: {
        type: 'string',
        enum: ['ADMIN', 'MEMBER', 'VIEWER'],
        description: 'User role within organization'
      },

      // Organization Schemas
      Organization: {
        type: 'object',
        required: ['id', 'name', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique organization identifier'
          },
          name: {
            type: 'string',
            description: 'Organization name'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Project Schemas
      Project: {
        type: 'object',
        required: ['id', 'name', 'orgId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique project identifier'
          },
          name: {
            type: 'string',
            description: 'Project name'
          },
          description: {
            type: 'string',
            nullable: true,
            description: 'Project description'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Board Schemas
      Board: {
        type: 'object',
        required: ['id', 'name', 'type', 'projectId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique board identifier'
          },
          name: {
            type: 'string',
            description: 'Board name'
          },
          type: {
            $ref: '#/components/schemas/BoardType'
          },
          projectId: {
            type: 'string',
            description: 'Project ID this board belongs to'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      BoardType: {
        type: 'string',
        enum: ['KANBAN', 'LIST'],
        description: 'Board display type'
      },

      // List Schemas
      List: {
        type: 'object',
        required: ['id', 'name', 'position', 'boardId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique list identifier'
          },
          name: {
            type: 'string',
            description: 'List name'
          },
          position: {
            type: 'integer',
            description: 'List position on board'
          },
          boardId: {
            type: 'string',
            description: 'Board ID this list belongs to'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Task Schemas
      Task: {
        type: 'object',
        required: ['id', 'title', 'status', 'priority', 'listId', 'position', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique task identifier'
          },
          title: {
            type: 'string',
            description: 'Task title'
          },
          description: {
            type: 'string',
            nullable: true,
            description: 'Task description in markdown'
          },
          status: {
            $ref: '#/components/schemas/TaskStatus'
          },
          priority: {
            $ref: '#/components/schemas/Priority'
          },
          dueDate: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Task due date'
          },
          assigneeId: {
            type: 'string',
            nullable: true,
            description: 'Assigned user ID'
          },
          listId: {
            type: 'string',
            description: 'List ID this task belongs to'
          },
          parentId: {
            type: 'string',
            nullable: true,
            description: 'Parent task ID for subtasks'
          },
          position: {
            type: 'integer',
            description: 'Task position in list'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      TaskStatus: {
        type: 'string',
        enum: ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'],
        description: 'Task status'
      },

      // Saved View Schemas
      SavedView: {
        type: 'object',
        required: ['id', 'name', 'filters', 'isShared', 'createdBy', 'orgId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique saved view identifier'
          },
          name: {
            type: 'string',
            description: 'Saved view name'
          },
          description: {
            type: 'string',
            nullable: true,
            description: 'Saved view description'
          },
          filters: {
            type: 'object',
            description: 'Filter criteria as JSON object'
          },
          isShared: {
            type: 'boolean',
            description: 'Whether the view is shared with organization members'
          },
          createdBy: {
            type: 'string',
            description: 'User ID who created the view'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          },
          creator: {
            $ref: '#/components/schemas/UserSummary'
          }
        }
      },

      Priority: {
        type: 'string',
        enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
        description: 'Task priority level'
      },

      // Comment Schemas
      Comment: {
        type: 'object',
        required: ['id', 'content', 'taskId', 'authorId', 'createdAt', 'updatedAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique comment identifier'
          },
          content: {
            type: 'string',
            description: 'Comment content in markdown'
          },
          taskId: {
            type: 'string',
            description: 'Task ID this comment belongs to'
          },
          authorId: {
            type: 'string',
            description: 'Author user ID'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Attachment Schemas
      Attachment: {
        type: 'object',
        required: ['id', 'filename', 'filepath', 'mimetype', 'size', 'taskId', 'uploadedBy', 'createdAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique attachment identifier'
          },
          filename: {
            type: 'string',
            description: 'Original filename'
          },
          filepath: {
            type: 'string',
            description: 'Server file path'
          },
          mimetype: {
            type: 'string',
            description: 'File MIME type'
          },
          size: {
            type: 'integer',
            description: 'File size in bytes'
          },
          taskId: {
            type: 'string',
            description: 'Task ID this attachment belongs to'
          },
          uploadedBy: {
            type: 'string',
            description: 'User ID who uploaded the file'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Custom Field Schemas
      CustomField: {
        type: 'object',
        required: ['id', 'name', 'type', 'orgId'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique custom field identifier'
          },
          name: {
            type: 'string',
            description: 'Custom field name'
          },
          type: {
            $ref: '#/components/schemas/CustomFieldType'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID'
          }
        }
      },

      CustomFieldType: {
        type: 'string',
        enum: ['TEXT', 'NUMBER', 'DATE', 'SELECT', 'MULTI_SELECT'],
        description: 'Custom field data type'
      },

      CustomValue: {
        type: 'object',
        required: ['id', 'value', 'fieldId', 'taskId'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique custom value identifier'
          },
          value: {
            type: 'string',
            description: 'Custom field value as string'
          },
          fieldId: {
            type: 'string',
            description: 'Custom field ID'
          },
          taskId: {
            type: 'string',
            description: 'Task ID'
          }
        }
      },

      // API Token Schemas
      ApiToken: {
        type: 'object',
        required: ['id', 'name', 'permissions', 'orgId', 'createdAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique token identifier'
          },
          name: {
            type: 'string',
            description: 'Token name/description'
          },
          token: {
            type: 'string',
            description: 'Token value (only shown on creation)'
          },
          permissions: {
            type: 'object',
            description: 'Token permissions object'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          },
          expiresAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Token expiration date'
          },
          lastUsed: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            description: 'Last usage timestamp'
          }
        }
      },

      // Audit Log Schemas
      AuditLog: {
        type: 'object',
        required: ['id', 'action', 'entityType', 'entityId', 'userId', 'orgId', 'createdAt'],
        properties: {
          id: {
            type: 'string',
            description: 'Unique audit log identifier'
          },
          action: {
            type: 'string',
            description: 'Action performed'
          },
          entityType: {
            type: 'string',
            description: 'Type of entity affected'
          },
          entityId: {
            type: 'string',
            description: 'ID of affected entity'
          },
          changes: {
            type: 'object',
            nullable: true,
            description: 'JSON object of changes made'
          },
          userId: {
            type: 'string',
            description: 'User who performed the action'
          },
          orgId: {
            type: 'string',
            description: 'Organization ID'
          },
          createdAt: {
            type: 'string',
            format: 'date-time'
          }
        }
      },

      // Health Check Schema
      HealthStatus: {
        type: 'object',
        required: ['status', 'timestamp', 'service', 'version', 'uptime', 'checks'],
        properties: {
          status: {
            type: 'string',
            enum: ['healthy', 'unhealthy', 'degraded'],
            description: 'Overall system health status'
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            description: 'Health check timestamp'
          },
          service: {
            type: 'string',
            description: 'Service name'
          },
          version: {
            type: 'string',
            description: 'Service version'
          },
          uptime: {
            type: 'number',
            description: 'Service uptime in seconds'
          },
          checks: {
            type: 'object',
            required: ['database', 'storage', 'memory'],
            properties: {
              database: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['healthy', 'unhealthy']
                  },
                  responseTime: {
                    type: 'number',
                    description: 'Database response time in milliseconds'
                  },
                  error: {
                    type: 'string',
                    description: 'Error message if unhealthy'
                  }
                }
              },
              storage: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['healthy', 'unhealthy']
                  },
                  freeSpace: {
                    type: 'number',
                    description: 'Available storage space'
                  },
                  error: {
                    type: 'string',
                    description: 'Error message if unhealthy'
                  }
                }
              },
              memory: {
                type: 'object',
                required: ['status', 'usage', 'percentage'],
                properties: {
                  status: {
                    type: 'string',
                    enum: ['healthy', 'degraded']
                  },
                  usage: {
                    type: 'object',
                    required: ['rss', 'heapTotal', 'heapUsed', 'external'],
                    properties: {
                      rss: { type: 'number' },
                      heapTotal: { type: 'number' },
                      heapUsed: { type: 'number' },
                      external: { type: 'number' }
                    }
                  },
                  percentage: {
                    type: 'number',
                    description: 'Memory usage percentage'
                  }
                }
              }
            }
          }
        }
      }
    },

    parameters: {
      OrgId: {
        name: 'orgId',
        in: 'path',
        required: true,
        schema: {
          type: 'string'
        },
        description: 'Organization identifier'
      },
      ProjectId: {
        name: 'projectId',
        in: 'path',
        required: true,
        schema: {
          type: 'string'
        },
        description: 'Project identifier'
      },
      BoardId: {
        name: 'boardId',
        in: 'path',
        required: true,
        schema: {
          type: 'string'
        },
        description: 'Board identifier'
      },
      TaskId: {
        name: 'taskId',
        in: 'path',
        required: true,
        schema: {
          type: 'string'
        },
        description: 'Task identifier'
      },
      Limit: {
        name: 'limit',
        in: 'query',
        schema: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          default: 20
        },
        description: 'Number of items to return'
      },
      Offset: {
        name: 'offset',
        in: 'query',
        schema: {
          type: 'integer',
          minimum: 0,
          default: 0
        },
        description: 'Number of items to skip'
      }
    },

    responses: {
      BadRequest: {
        description: 'Bad Request',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Unauthorized: {
        description: 'Unauthorized',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Forbidden: {
        description: 'Forbidden',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      NotFound: {
        description: 'Not Found',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      Conflict: {
        description: 'Conflict',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      },
      InternalServerError: {
        description: 'Internal Server Error',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            }
          }
        }
      }
    }
  },
  paths: {
    // Organization endpoints
    '/organizations': {
      post: {
        summary: 'Create organization',
        tags: ['Organizations'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Organization created successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Organization'
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },
    '/organizations/{orgId}': {
      get: {
        summary: 'Get organization details',
        tags: ['Organizations'],
        parameters: [
          { $ref: '#/components/parameters/OrgId' }
        ],
        responses: {
          '200': {
            description: 'Organization details',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Organization' },
                    {
                      type: 'object',
                      properties: {
                        _count: {
                          type: 'object',
                          properties: {
                            users: { type: 'integer' },
                            projects: { type: 'integer' }
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      put: {
        summary: 'Update organization',
        tags: ['Organizations'],
        parameters: [
          { $ref: '#/components/parameters/OrgId' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  }
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Organization updated successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Organization'
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' }
        }
      },
      delete: {
        summary: 'Delete organization',
        tags: ['Organizations'],
        parameters: [
          { $ref: '#/components/parameters/OrgId' }
        ],
        responses: {
          '204': {
            description: 'Organization deleted successfully'
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '409': { $ref: '#/components/responses/Conflict' }
        }
      }
    },
    '/organizations/{orgId}/members': {
      get: {
        summary: 'Get organization members',
        tags: ['Organizations'],
        parameters: [
          { $ref: '#/components/parameters/OrgId' },
          { $ref: '#/components/parameters/Limit' },
          { $ref: '#/components/parameters/Offset' },
          {
            name: 'role',
            in: 'query',
            schema: {
              $ref: '#/components/schemas/UserRole'
            },
            description: 'Filter by user role'
          }
        ],
        responses: {
          '200': {
            description: 'Organization members',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    members: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/User'
                      }
                    },
                    pagination: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer' },
                        limit: { type: 'integer' },
                        offset: { type: 'integer' },
                        hasMore: { type: 'boolean' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' }
        }
      },
      post: {
        summary: 'Invite member to organization',
        tags: ['Organizations'],
        parameters: [
          { $ref: '#/components/parameters/OrgId' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'name'],
                properties: {
                  email: {
                    type: 'string',
                    format: 'email'
                  },
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  role: {
                    $ref: '#/components/schemas/UserRole',
                    default: 'MEMBER'
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Member invited successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: {
                      $ref: '#/components/schemas/User'
                    },
                    tempPassword: {
                      type: 'string',
                      description: 'Temporary password (remove in production)'
                    }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '409': { $ref: '#/components/responses/Conflict' }
        }
      }
    },
    // Project endpoints
    '/projects': {
      get: {
        summary: 'Get projects',
        tags: ['Projects'],
        parameters: [
          { $ref: '#/components/parameters/Limit' },
          { $ref: '#/components/parameters/Offset' },
          {
            name: 'search',
            in: 'query',
            schema: {
              type: 'string'
            },
            description: 'Search projects by name or description'
          }
        ],
        responses: {
          '200': {
            description: 'Projects list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    projects: {
                      type: 'array',
                      items: {
                        allOf: [
                          { $ref: '#/components/schemas/Project' },
                          {
                            type: 'object',
                            properties: {
                              _count: {
                                type: 'object',
                                properties: {
                                  boards: { type: 'integer' }
                                }
                              }
                            }
                          }
                        ]
                      }
                    },
                    pagination: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer' },
                        limit: { type: 'integer' },
                        offset: { type: 'integer' },
                        hasMore: { type: 'boolean' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      },
      post: {
        summary: 'Create project',
        tags: ['Projects'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  description: {
                    type: 'string',
                    maxLength: 500
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Project created successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Project'
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' }
        }
      }
    },
    '/projects/{projectId}': {
      get: {
        summary: 'Get project details',
        tags: ['Projects'],
        parameters: [
          { $ref: '#/components/parameters/ProjectId' }
        ],
        responses: {
          '200': {
            description: 'Project details',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Project' },
                    {
                      type: 'object',
                      properties: {
                        _count: {
                          type: 'object',
                          properties: {
                            boards: { type: 'integer' }
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      put: {
        summary: 'Update project',
        tags: ['Projects'],
        parameters: [
          { $ref: '#/components/parameters/ProjectId' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  description: {
                    type: 'string',
                    maxLength: 500
                  }
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Project updated successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Project'
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      delete: {
        summary: 'Delete project',
        tags: ['Projects'],
        parameters: [
          { $ref: '#/components/parameters/ProjectId' }
        ],
        responses: {
          '204': {
            description: 'Project deleted successfully'
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' },
          '409': { $ref: '#/components/responses/Conflict' }
        }
      }
    },
    '/projects/{projectId}/boards': {
      get: {
        summary: 'Get project boards',
        tags: ['Boards'],
        parameters: [
          { $ref: '#/components/parameters/ProjectId' },
          { $ref: '#/components/parameters/Limit' },
          { $ref: '#/components/parameters/Offset' },
          {
            name: 'type',
            in: 'query',
            schema: {
              $ref: '#/components/schemas/BoardType'
            },
            description: 'Filter by board type'
          }
        ],
        responses: {
          '200': {
            description: 'Project boards',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    boards: {
                      type: 'array',
                      items: {
                        allOf: [
                          { $ref: '#/components/schemas/Board' },
                          {
                            type: 'object',
                            properties: {
                              _count: {
                                type: 'object',
                                properties: {
                                  lists: { type: 'integer' }
                                }
                              }
                            }
                          }
                        ]
                      }
                    },
                    pagination: {
                      type: 'object',
                      properties: {
                        total: { type: 'integer' },
                        limit: { type: 'integer' },
                        offset: { type: 'integer' },
                        hasMore: { type: 'boolean' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      post: {
        summary: 'Create board in project',
        tags: ['Boards'],
        parameters: [
          { $ref: '#/components/parameters/ProjectId' }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  type: {
                    $ref: '#/components/schemas/BoardType',
                    default: 'KANBAN'
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Board created successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Board' },
                    {
                      type: 'object',
                      properties: {
                        lists: {
                          type: 'array',
                          items: {
                            $ref: '#/components/schemas/List'
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    // Comment endpoints
    '/comments': {
      post: {
        summary: 'Create a new comment',
        tags: ['Comments'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content', 'taskId'],
                properties: {
                  content: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 10000,
                    description: 'Comment content in markdown'
                  },
                  taskId: {
                    type: 'string',
                    description: 'Task ID this comment belongs to'
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Comment created successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Comment' },
                    {
                      type: 'object',
                      properties: {
                        author: {
                          $ref: '#/components/schemas/UserSummary'
                        },
                        task: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            title: { type: 'string' }
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      get: {
        summary: 'Get comments with pagination',
        tags: ['Comments'],
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 1000,
              default: 1
            }
          },
          {
            name: 'limit',
            in: 'query',
            schema: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 50
            }
          },
          {
            name: 'taskId',
            in: 'query',
            schema: {
              type: 'string'
            },
            description: 'Filter comments by task ID'
          }
        ],
        responses: {
          '200': {
            description: 'Comments retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    comments: {
                      type: 'array',
                      items: {
                        allOf: [
                          { $ref: '#/components/schemas/Comment' },
                          {
                            type: 'object',
                            properties: {
                              author: {
                                $ref: '#/components/schemas/UserSummary'
                              },
                              task: {
                                type: 'object',
                                properties: {
                                  id: { type: 'string' },
                                  title: { type: 'string' }
                                }
                              }
                            }
                          }
                        ]
                      }
                    },
                    pagination: {
                      $ref: '#/components/schemas/PaginationInfo'
                    }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },
    '/comments/{commentId}': {
      get: {
        summary: 'Get comment by ID',
        tags: ['Comments'],
        parameters: [
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: {
              type: 'string'
            }
          }
        ],
        responses: {
          '200': {
            description: 'Comment retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Comment' },
                    {
                      type: 'object',
                      properties: {
                        author: {
                          $ref: '#/components/schemas/UserSummary'
                        },
                        task: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            title: { type: 'string' }
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      put: {
        summary: 'Update comment (author only)',
        tags: ['Comments'],
        parameters: [
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: {
              type: 'string'
            }
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['content'],
                properties: {
                  content: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 10000,
                    description: 'Updated comment content in markdown'
                  }
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Comment updated successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/Comment' },
                    {
                      type: 'object',
                      properties: {
                        author: {
                          $ref: '#/components/schemas/UserSummary'
                        },
                        task: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            title: { type: 'string' }
                          }
                        }
                      }
                    }
                  ]
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      delete: {
        summary: 'Delete comment (author or admin only)',
        tags: ['Comments'],
        parameters: [
          {
            name: 'commentId',
            in: 'path',
            required: true,
            schema: {
              type: 'string'
            }
          }
        ],
        responses: {
          '200': {
            description: 'Comment deleted successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    message: { type: 'string' }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    // Filter endpoints
    '/filters/tasks': {
      get: {
        summary: 'Filter tasks',
        tags: ['Filters'],
        parameters: [
          {
            name: 'assigneeId',
            in: 'query',
            schema: { type: 'string' },
            description: 'Filter by assignee ID'
          },
          {
            name: 'status',
            in: 'query',
            schema: { 
              type: 'string',
              enum: ['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED']
            },
            description: 'Filter by task status'
          },
          {
            name: 'priority',
            in: 'query',
            schema: { 
              type: 'string',
              enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
            },
            description: 'Filter by task priority'
          },
          {
            name: 'dueDateFrom',
            in: 'query',
            schema: { 
              type: 'string',
              format: 'date-time'
            },
            description: 'Filter tasks due after this date'
          },
          {
            name: 'dueDateTo',
            in: 'query',
            schema: { 
              type: 'string',
              format: 'date-time'
            },
            description: 'Filter tasks due before this date'
          },
          {
            name: 'projectId',
            in: 'query',
            schema: { type: 'string' },
            description: 'Filter by project ID'
          },
          {
            name: 'boardId',
            in: 'query',
            schema: { type: 'string' },
            description: 'Filter by board ID'
          },
          {
            name: 'listId',
            in: 'query',
            schema: { type: 'string' },
            description: 'Filter by list ID'
          },
          {
            name: 'search',
            in: 'query',
            schema: { type: 'string' },
            description: 'Search in task title and description'
          },
          {
            name: 'hasSubtasks',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'Filter tasks that have subtasks'
          },
          {
            name: 'isSubtask',
            in: 'query',
            schema: { type: 'boolean' },
            description: 'Filter tasks that are subtasks'
          },
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, default: 1 },
            description: 'Page number for pagination'
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            description: 'Number of items per page'
          },
          {
            name: 'sortBy',
            in: 'query',
            schema: { 
              type: 'string',
              enum: ['title', 'status', 'priority', 'dueDate', 'createdAt', 'updatedAt'],
              default: 'createdAt'
            },
            description: 'Field to sort by'
          },
          {
            name: 'sortOrder',
            in: 'query',
            schema: { 
              type: 'string',
              enum: ['asc', 'desc'],
              default: 'desc'
            },
            description: 'Sort order'
          }
        ],
        responses: {
          '200': {
            description: 'Filtered tasks',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    tasks: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Task' }
                    },
                    pagination: {
                      type: 'object',
                      properties: {
                        page: { type: 'integer' },
                        limit: { type: 'integer' },
                        total: { type: 'integer' },
                        pages: { type: 'integer' }
                      }
                    }
                  }
                }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },

    '/filters/views': {
      get: {
        summary: 'Get saved views',
        tags: ['Filters'],
        parameters: [
          {
            name: 'includeShared',
            in: 'query',
            schema: { type: 'boolean', default: true },
            description: 'Include shared views from other users'
          }
        ],
        responses: {
          '200': {
            description: 'List of saved views',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    views: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/SavedView' }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      },
      post: {
        summary: 'Create saved view',
        tags: ['Filters'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'filters'],
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  description: {
                    type: 'string',
                    maxLength: 500
                  },
                  filters: {
                    type: 'object',
                    description: 'Filter criteria object'
                  },
                  isShared: {
                    type: 'boolean',
                    default: false
                  }
                }
              }
            }
          }
        },
        responses: {
          '201': {
            description: 'Saved view created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SavedView' }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },

    '/filters/views/{id}': {
      get: {
        summary: 'Get saved view',
        tags: ['Filters'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Saved view ID'
          }
        ],
        responses: {
          '200': {
            description: 'Saved view details',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SavedView' }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      put: {
        summary: 'Update saved view',
        tags: ['Filters'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Saved view ID'
          }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 100
                  },
                  description: {
                    type: 'string',
                    maxLength: 500
                  },
                  filters: {
                    type: 'object',
                    description: 'Filter criteria object'
                  },
                  isShared: {
                    type: 'boolean'
                  }
                }
              }
            }
          }
        },
        responses: {
          '200': {
            description: 'Saved view updated',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SavedView' }
              }
            }
          },
          '400': { $ref: '#/components/responses/BadRequest' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      },
      delete: {
        summary: 'Delete saved view',
        tags: ['Filters'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Saved view ID'
          }
        ],
        responses: {
          '204': {
            description: 'Saved view deleted'
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '403': { $ref: '#/components/responses/Forbidden' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      }
    },

    '/filters/views/{id}/tasks': {
      get: {
        summary: 'Apply saved view to get filtered tasks',
        tags: ['Filters'],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
            description: 'Saved view ID'
          },
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, default: 1 },
            description: 'Page number for pagination'
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            description: 'Number of items per page'
          }
        ],
        responses: {
          '200': {
            description: 'Filtered tasks using saved view',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    tasks: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Task' }
                    },
                    pagination: {
                      type: 'object',
                      properties: {
                        page: { type: 'integer' },
                        limit: { type: 'integer' },
                        total: { type: 'integer' },
                        pages: { type: 'integer' }
                      }
                    }
                  }
                }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      }
    }
  }
};
