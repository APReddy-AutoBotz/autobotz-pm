import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import request from 'supertest';
import { createServer } from '../../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../../apps/api/src/auth/utils';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

describe('OpenAPI Specification Validation', () => {
  let app: Express;
  let prisma: PrismaClient;
  let authToken: string;
  let orgId: string;
  let userId: string;
  let openApiSpec: any;
  let ajv: Ajv;

  beforeAll(async () => {
    // Setup test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'file:./test-openapi.db';
    process.env.JWT_SECRET = 'test-secret-key-openapi';
    process.env.ENABLE_AI = '1';
    process.env.AI_PROVIDER = 'mock';
    
    // Initialize database and server
    prisma = new PrismaClient();
    execSync('npx prisma migrate deploy', { 
      cwd: './packages/db',
      stdio: 'inherit' 
    });
    
    app = createServer();

    // Create test organization and user
    const org = await prisma.organization.create({
      data: {
        name: 'OpenAPI Test Org',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    orgId = org.id;

    const passwordHash = await hashPassword('testpassword123');
    const user = await prisma.user.create({
      data: {
        email: 'openapi@test.com',
        passwordHash,
        name: 'OpenAPI Tester',
        role: 'ADMIN',
        orgId,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });
    userId = user.id;

    // Get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'openapi@test.com',
        password: 'testpassword123'
      });
    
    authToken = loginResponse.body.token;

    // Load and validate OpenAPI specification
    try {
      const specResponse = await request(app).get('/api/openapi.json');
      expect(specResponse.status).toBe(200);
      openApiSpec = specResponse.body;
      
      // Validate OpenAPI spec structure
      await SwaggerParser.validate(openApiSpec);
      
      // Setup JSON schema validator
      ajv = new Ajv({ strict: false, validateFormats: true });
      addFormats(ajv);
      
    } catch (error) {
      console.error('Failed to load OpenAPI spec:', error);
      throw error;
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. OpenAPI Specification Structure', () => {
    it('should have valid OpenAPI 3.1 specification', async () => {
      expect(openApiSpec).toBeDefined();
      expect(openApiSpec.openapi).toBe('3.1.0');
      expect(openApiSpec.info).toBeDefined();
      expect(openApiSpec.info.title).toBe('AutoBotZ PM API');
      expect(openApiSpec.info.version).toBeDefined();
      expect(openApiSpec.paths).toBeDefined();
      expect(openApiSpec.components).toBeDefined();
      expect(openApiSpec.components.schemas).toBeDefined();
    });

    it('should have comprehensive endpoint coverage', async () => {
      const requiredEndpoints = [
        // Authentication
        'POST /api/auth/login',
        'POST /api/auth/register',
        'POST /api/auth/refresh',
        'POST /api/auth/logout',
        
        // Organizations
        'GET /api/organizations/current',
        'PUT /api/organizations/current',
        
        // Projects
        'GET /api/projects',
        'POST /api/projects',
        'GET /api/projects/{id}',
        'PUT /api/projects/{id}',
        'DELETE /api/projects/{id}',
        
        // Boards
        'GET /api/boards',
        'POST /api/boards',
        'GET /api/boards/{id}',
        'PUT /api/boards/{id}',
        'DELETE /api/boards/{id}',
        
        // Tasks
        'GET /api/tasks',
        'POST /api/tasks',
        'GET /api/tasks/{id}',
        'PUT /api/tasks/{id}',
        'DELETE /api/tasks/{id}',
        
        // AI Features
        'GET /api/ai/config',
        'POST /api/ai/documents/generate',
        'POST /api/ai/flows/generate',
        
        // Documents
        'GET /api/documents',
        'POST /api/documents',
        'GET /api/documents/{id}',
        'PUT /api/documents/{id}',
        'DELETE /api/documents/{id}',
        'POST /api/documents/{id}/export',
        
        // Templates
        'GET /api/templates',
        'POST /api/templates',
        'GET /api/templates/{id}',
        'PUT /api/templates/{id}',
        'DELETE /api/templates/{id}',
        
        // Files
        'POST /api/files/upload',
        'GET /api/files/{id}',
        'DELETE /api/files/{id}',
        
        // Import/Export
        'POST /api/import/csv',
        'POST /api/export/csv',
        'POST /api/export/json',
        
        // Health
        'GET /api/health'
      ];

      for (const endpoint of requiredEndpoints) {
        const [method, path] = endpoint.split(' ');
        const pathKey = path.replace(/{([^}]+)}/g, '{$1}'); // Normalize path parameters
        
        expect(openApiSpec.paths[pathKey]).toBeDefined();
        expect(openApiSpec.paths[pathKey][method.toLowerCase()]).toBeDefined();
      }
    });

    it('should have proper security schemes defined', async () => {
      expect(openApiSpec.components.securitySchemes).toBeDefined();
      expect(openApiSpec.components.securitySchemes.bearerAuth).toBeDefined();
      expect(openApiSpec.components.securitySchemes.bearerAuth.type).toBe('http');
      expect(openApiSpec.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
      expect(openApiSpec.components.securitySchemes.bearerAuth.bearerFormat).toBe('JWT');
    });

    it('should have comprehensive data model schemas', async () => {
      const requiredSchemas = [
        'User',
        'Organization',
        'Project',
        'Board',
        'Task',
        'Comment',
        'Attachment',
        'Document',
        'DocumentTemplate',
        'ProcessFlow',
        'ApiError',
        'ValidationError'
      ];

      for (const schema of requiredSchemas) {
        expect(openApiSpec.components.schemas[schema]).toBeDefined();
        expect(openApiSpec.components.schemas[schema].type).toBe('object');
        expect(openApiSpec.components.schemas[schema].properties).toBeDefined();
      }
    });
  });

  describe('2. Response Schema Validation', () => {
    it('should validate authentication responses', async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'openapi@test.com',
          password: 'testpassword123'
        });

      expect(loginResponse.status).toBe(200);
      
      // Validate response against schema
      const loginSchema = openApiSpec.paths['/api/auth/login'].post.responses['200'].content['application/json'].schema;
      const validate = ajv.compile(loginSchema);
      const isValid = validate(loginResponse.body);
      
      if (!isValid) {
        console.error('Login response validation errors:', validate.errors);
      }
      expect(isValid).toBe(true);
    });

    it('should validate project CRUD responses', async () => {
      // Create project
      const createResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'OpenAPI Test Project',
          description: 'Testing OpenAPI compliance'
        });

      expect(createResponse.status).toBe(201);
      
      const createSchema = openApiSpec.paths['/api/projects'].post.responses['201'].content['application/json'].schema;
      const createValidate = ajv.compile(createSchema);
      const createValid = createValidate(createResponse.body);
      
      if (!createValid) {
        console.error('Create project response validation errors:', createValidate.errors);
      }
      expect(createValid).toBe(true);

      const projectId = createResponse.body.id;

      // Get project
      const getResponse = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getResponse.status).toBe(200);
      
      const getSchema = openApiSpec.paths['/api/projects/{id}'].get.responses['200'].content['application/json'].schema;
      const getValidate = ajv.compile(getSchema);
      const getValid = getValidate(getResponse.body);
      
      if (!getValid) {
        console.error('Get project response validation errors:', getValidate.errors);
      }
      expect(getValid).toBe(true);

      // List projects
      const listResponse = await request(app)
        .get('/api/projects')
        .set('Authorization', `Bearer ${authToken}`);

      expect(listResponse.status).toBe(200);
      
      const listSchema = openApiSpec.paths['/api/projects'].get.responses['200'].content['application/json'].schema;
      const listValidate = ajv.compile(listSchema);
      const listValid = listValidate(listResponse.body);
      
      if (!listValid) {
        console.error('List projects response validation errors:', listValidate.errors);
      }
      expect(listValid).toBe(true);
    });

    it('should validate task management responses', async () => {
      // Create project and board first
      const project = await prisma.project.create({
        data: {
          name: 'Task Test Project',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      const board = await prisma.board.create({
        data: {
          name: 'Task Test Board',
          projectId: project.id,
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Create task
      const createTaskResponse = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'OpenAPI Test Task',
          description: 'Testing task API compliance',
          priority: 'medium',
          boardId: board.id,
          projectId: project.id
        });

      expect(createTaskResponse.status).toBe(201);
      
      const taskSchema = openApiSpec.paths['/api/tasks'].post.responses['201'].content['application/json'].schema;
      const taskValidate = ajv.compile(taskSchema);
      const taskValid = taskValidate(createTaskResponse.body);
      
      if (!taskValid) {
        console.error('Create task response validation errors:', taskValidate.errors);
      }
      expect(taskValid).toBe(true);
    });

    it('should validate AI feature responses', async () => {
      // Test AI config
      const configResponse = await request(app)
        .get('/api/ai/config')
        .set('Authorization', `Bearer ${authToken}`);

      expect(configResponse.status).toBe(200);
      
      const configSchema = openApiSpec.paths['/api/ai/config'].get.responses['200'].content['application/json'].schema;
      const configValidate = ajv.compile(configSchema);
      const configValid = configValidate(configResponse.body);
      
      if (!configValid) {
        console.error('AI config response validation errors:', configValidate.errors);
      }
      expect(configValid).toBe(true);

      // Test document generation
      const docResponse = await request(app)
        .post('/api/ai/documents/generate')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'BRD',
          notes: 'OpenAPI validation test document'
        });

      expect(docResponse.status).toBe(200);
      
      const docSchema = openApiSpec.paths['/api/ai/documents/generate'].post.responses['200'].content['application/json'].schema;
      const docValidate = ajv.compile(docSchema);
      const docValid = docValidate(docResponse.body);
      
      if (!docValid) {
        console.error('Document generation response validation errors:', docValidate.errors);
      }
      expect(docValid).toBe(true);
    });
  });

  describe('3. Error Response Validation', () => {
    it('should validate 400 Bad Request responses', async () => {
      const badResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // Missing required name field
          description: 'Invalid project'
        });

      expect(badResponse.status).toBe(400);
      
      const errorSchema = openApiSpec.components.schemas.ValidationError;
      const errorValidate = ajv.compile(errorSchema);
      const errorValid = errorValidate(badResponse.body.error);
      
      if (!errorValid) {
        console.error('400 error response validation errors:', errorValidate.errors);
      }
      expect(errorValid).toBe(true);
    });

    it('should validate 401 Unauthorized responses', async () => {
      const unauthorizedResponse = await request(app)
        .get('/api/projects');

      expect(unauthorizedResponse.status).toBe(401);
      
      const errorSchema = openApiSpec.components.schemas.ApiError;
      const errorValidate = ajv.compile(errorSchema);
      const errorValid = errorValidate(unauthorizedResponse.body.error);
      
      if (!errorValid) {
        console.error('401 error response validation errors:', errorValidate.errors);
      }
      expect(errorValid).toBe(true);
    });

    it('should validate 404 Not Found responses', async () => {
      const notFoundResponse = await request(app)
        .get('/api/projects/nonexistent-id')
        .set('Authorization', `Bearer ${authToken}`);

      expect(notFoundResponse.status).toBe(404);
      
      const errorSchema = openApiSpec.components.schemas.ApiError;
      const errorValidate = ajv.compile(errorSchema);
      const errorValid = errorValidate(notFoundResponse.body.error);
      
      if (!errorValid) {
        console.error('404 error response validation errors:', errorValidate.errors);
      }
      expect(errorValid).toBe(true);
    });

    it('should validate 429 Rate Limit responses', async () => {
      // Make multiple rapid requests to trigger rate limiting
      const requests = Array.from({ length: 30 }, () =>
        request(app)
          .post('/api/ai/documents/generate')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            type: 'BRD',
            notes: 'Rate limit test'
          })
      );

      const responses = await Promise.allSettled(requests);
      const rateLimitedResponse = responses.find(
        r => r.status === 'fulfilled' && r.value.status === 429
      );

      if (rateLimitedResponse && rateLimitedResponse.status === 'fulfilled') {
        const errorSchema = openApiSpec.components.schemas.ApiError;
        const errorValidate = ajv.compile(errorSchema);
        const errorValid = errorValidate(rateLimitedResponse.value.body.error);
        
        if (!errorValid) {
          console.error('429 error response validation errors:', errorValidate.errors);
        }
        expect(errorValid).toBe(true);
      }
    });
  });

  describe('4. Request Schema Validation', () => {
    it('should validate request body schemas', async () => {
      const endpoints = [
        {
          method: 'post',
          path: '/api/projects',
          body: {
            name: 'Schema Test Project',
            description: 'Testing request schema validation'
          }
        },
        {
          method: 'post',
          path: '/api/auth/login',
          body: {
            email: 'test@example.com',
            password: 'testpassword123'
          }
        },
        {
          method: 'post',
          path: '/api/ai/documents/generate',
          body: {
            type: 'BRD',
            notes: 'Request schema validation test'
          }
        }
      ];

      for (const endpoint of endpoints) {
        const spec = openApiSpec.paths[endpoint.path][endpoint.method];
        if (spec.requestBody && spec.requestBody.content['application/json']) {
          const requestSchema = spec.requestBody.content['application/json'].schema;
          const validate = ajv.compile(requestSchema);
          const isValid = validate(endpoint.body);
          
          if (!isValid) {
            console.error(`Request validation errors for ${endpoint.method.toUpperCase()} ${endpoint.path}:`, validate.errors);
          }
          expect(isValid).toBe(true);
        }
      }
    });
  });

  describe('5. Parameter Validation', () => {
    it('should validate path parameters', async () => {
      const project = await prisma.project.create({
        data: {
          name: 'Parameter Test Project',
          orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });

      // Valid UUID parameter
      const validResponse = await request(app)
        .get(`/api/projects/${project.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(validResponse.status).toBe(200);

      // Invalid parameter format
      const invalidResponse = await request(app)
        .get('/api/projects/invalid-id-format')
        .set('Authorization', `Bearer ${authToken}`);

      expect([400, 404]).toContain(invalidResponse.status);
    });

    it('should validate query parameters', async () => {
      // Valid query parameters
      const validQueryResponse = await request(app)
        .get('/api/tasks?page=1&limit=10&status=todo')
        .set('Authorization', `Bearer ${authToken}`);

      expect(validQueryResponse.status).toBe(200);

      // Invalid query parameters
      const invalidQueryResponse = await request(app)
        .get('/api/tasks?page=invalid&limit=-1')
        .set('Authorization', `Bearer ${authToken}`);

      // Should either handle gracefully or return validation error
      expect([200, 400]).toContain(invalidQueryResponse.status);
    });
  });

  describe('6. Content Type Validation', () => {
    it('should handle different content types correctly', async () => {
      // JSON content type
      const jsonResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'application/json')
        .send({
          name: 'JSON Content Type Test',
          description: 'Testing JSON content type'
        });

      expect(jsonResponse.status).toBe(201);

      // Unsupported content type
      const unsupportedResponse = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${authToken}`)
        .set('Content-Type', 'text/plain')
        .send('Invalid content type');

      expect([400, 415]).toContain(unsupportedResponse.status);
    });
  });

  describe('7. API Documentation Completeness', () => {
    it('should have descriptions for all endpoints', async () => {
      const paths = openApiSpec.paths;
      
      for (const [pathKey, pathValue] of Object.entries(paths)) {
        for (const [method, operation] of Object.entries(pathValue as any)) {
          if (typeof operation === 'object' && operation !== null) {
            expect(operation.summary || operation.description).toBeDefined();
            expect(operation.responses).toBeDefined();
            expect(operation.responses['200'] || operation.responses['201'] || operation.responses['204']).toBeDefined();
          }
        }
      }
    });

    it('should have proper tags for endpoint organization', async () => {
      const paths = openApiSpec.paths;
      const expectedTags = ['Authentication', 'Projects', 'Boards', 'Tasks', 'AI', 'Documents', 'Templates', 'Files', 'Import/Export', 'Health'];
      
      let foundTags = new Set();
      
      for (const [pathKey, pathValue] of Object.entries(paths)) {
        for (const [method, operation] of Object.entries(pathValue as any)) {
          if (typeof operation === 'object' && operation !== null && operation.tags) {
            operation.tags.forEach((tag: string) => foundTags.add(tag));
          }
        }
      }
      
      // Should have most expected tags
      const foundTagsArray = Array.from(foundTags);
      const commonTags = expectedTags.filter(tag => foundTagsArray.includes(tag));
      expect(commonTags.length).toBeGreaterThan(expectedTags.length * 0.7); // At least 70% of expected tags
    });
  });

  describe('8. Security Documentation', () => {
    it('should document security requirements for protected endpoints', async () => {
      const protectedPaths = [
        '/api/projects',
        '/api/tasks',
        '/api/documents',
        '/api/ai/documents/generate'
      ];

      for (const path of protectedPaths) {
        const pathSpec = openApiSpec.paths[path];
        if (pathSpec) {
          for (const [method, operation] of Object.entries(pathSpec)) {
            if (typeof operation === 'object' && operation !== null) {
              // Should have security requirements
              expect(operation.security || openApiSpec.security).toBeDefined();
            }
          }
        }
      }
    });
  });

  describe('9. Example Validation', () => {
    it('should have valid examples in schemas', async () => {
      const schemas = openApiSpec.components.schemas;
      
      for (const [schemaName, schema] of Object.entries(schemas)) {
        if (schema.example) {
          // Validate example against schema
          const validate = ajv.compile(schema);
          const isValid = validate(schema.example);
          
          if (!isValid) {
            console.error(`Example validation errors for ${schemaName}:`, validate.errors);
          }
          expect(isValid).toBe(true);
        }
      }
    });
  });

  describe('10. API Versioning', () => {
    it('should have consistent API versioning', async () => {
      expect(openApiSpec.info.version).toMatch(/^\d+\.\d+\.\d+$/); // Semantic versioning
      
      // All paths should be under /api
      const paths = Object.keys(openApiSpec.paths);
      paths.forEach(path => {
        expect(path).toMatch(/^\/api\//);
      });
    });
  });
});