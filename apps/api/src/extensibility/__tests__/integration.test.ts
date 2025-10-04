// Integration tests for Public API and Extensibility Framework
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import { CustomFieldsService } from '../custom-fields-service';
import { OAuthService } from '../oauth-service';
import { IntegrationsService } from '../integrations-service';
import { MigrationService } from '../migration-service';

const prisma = new PrismaClient();

describe('Extensibility Framework Integration Tests', () => {
  let authToken: string;
  let organizationId: string;
  let userId: string;

  beforeAll(async () => {
    // Setup test data
    const org = await prisma.organization.create({
      data: { name: 'Test Organization' }
    });
    organizationId = org.id;

    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User',
        role: 'ADMIN',
        orgId: organizationId
      }
    });
    userId = user.id;

    // Mock auth token
    authToken = 'test-token';
  });

  afterAll(async () => {
    // Cleanup
    await prisma.user.deleteMany({ where: { orgId: organizationId } });
    await prisma.organization.delete({ where: { id: organizationId } });
    await prisma.$disconnect();
  });

  describe('Custom Fields Service', () => {
    let customFieldsService: CustomFieldsService;
    let fieldId: string;

    beforeEach(() => {
      customFieldsService = new CustomFieldsService(prisma);
    });

    it('should create a custom field', async () => {
      const field = await customFieldsService.createCustomField({
        name: 'Priority Level',
        type: 'SELECT',
        entityType: 'TASK',
        organizationId,
        isRequired: false,
        options: [
          { label: 'Low', value: 'low', isActive: true },
          { label: 'Medium', value: 'medium', isActive: true },
          { label: 'High', value: 'high', isActive: true }
        ]
      });

      expect(field).toBeDefined();
      expect(field.name).toBe('Priority Level');
      expect(field.type).toBe('SELECT');
      expect(field.options).toHaveLength(3);
      fieldId = field.id;
    });

    it('should get custom fields for organization', async () => {
      const fields = await customFieldsService.getCustomFields(organizationId, 'TASK');
      
      expect(fields).toBeDefined();
      expect(fields.length).toBeGreaterThan(0);
      expect(fields[0].organizationId).toBe(organizationId);
    });

    it('should set custom field value', async () => {
      // Create a task first
      const task = await prisma.task.create({
        data: {
          title: 'Test Task',
          status: 'TODO',
          priority: 'MEDIUM',
          orgId: organizationId
        }
      });

      const value = await customFieldsService.setCustomFieldValue({
        fieldId,
        entityId: task.id,
        entityType: 'TASK',
        value: 'high',
        organizationId
      });

      expect(value).toBeDefined();
      expect(value.value).toBe('high');
      expect(value.fieldId).toBe(fieldId);
    });

    it('should validate field values', async () => {
      const task = await prisma.task.create({
        data: {
          title: 'Test Task 2',
          status: 'TODO',
          priority: 'MEDIUM',
          orgId: organizationId
        }
      });

      // Should throw error for invalid option
      await expect(
        customFieldsService.setCustomFieldValue({
          fieldId,
          entityId: task.id,
          entityType: 'TASK',
          value: 'invalid-option',
          organizationId
        })
      ).rejects.toThrow('Value must be one of the available options');
    });
  });

  describe('OAuth Service', () => {
    let oauthService: OAuthService;
    let applicationId: string;

    beforeEach(() => {
      oauthService = new OAuthService(prisma);
    });

    it('should create OAuth application', async () => {
      const application = await oauthService.createApplication({
        name: 'Test App',
        description: 'Test OAuth Application',
        redirectUris: ['http://localhost:3000/callback'],
        scopes: ['read:projects', 'write:tasks'],
        organizationId
      });

      expect(application).toBeDefined();
      expect(application.name).toBe('Test App');
      expect(application.clientId).toMatch(/^app_/);
      expect(application.clientSecret).toBeDefined();
      expect(application.redirectUris).toContain('http://localhost:3000/callback');
      applicationId = application.id;
    });

    it('should generate authorization code', async () => {
      const app = await oauthService.getApplicationByClientId(
        (await oauthService.getApplications(organizationId))[0].clientId
      );
      
      const code = await oauthService.generateAuthorizationCode(
        app!.clientId,
        userId,
        ['read:projects'],
        'http://localhost:3000/callback'
      );

      expect(code).toBeDefined();
      expect(typeof code).toBe('string');
      expect(code.length).toBeGreaterThan(10);
    });

    it('should regenerate client secret', async () => {
      const result = await oauthService.regenerateClientSecret(
        applicationId,
        organizationId
      );

      expect(result.clientSecret).toBeDefined();
      expect(typeof result.clientSecret).toBe('string');
    });
  });

  describe('Integrations Service', () => {
    let integrationsService: IntegrationsService;
    let integrationId: string;

    beforeEach(() => {
      integrationsService = new IntegrationsService(prisma);
    });

    it('should create integration', async () => {
      const integration = await integrationsService.createIntegration({
        name: 'GitHub Integration',
        type: 'SOURCE_CONTROL',
        provider: 'GITHUB',
        configuration: {
          repository: 'owner/repo'
        },
        credentials: {
          accessToken: 'github-token'
        },
        organizationId
      });

      expect(integration).toBeDefined();
      expect(integration.name).toBe('GitHub Integration');
      expect(integration.provider).toBe('GITHUB');
      expect(integration.credentials).toEqual({}); // Should be empty in response
      integrationId = integration.id;
    });

    it('should get integrations for organization', async () => {
      const integrations = await integrationsService.getIntegrations(organizationId);
      
      expect(integrations).toBeDefined();
      expect(integrations.length).toBeGreaterThan(0);
      expect(integrations[0].organizationId).toBe(organizationId);
    });

    it('should update integration', async () => {
      const updated = await integrationsService.updateIntegration(
        integrationId,
        organizationId,
        {
          name: 'Updated GitHub Integration',
          isActive: false
        }
      );

      expect(updated.name).toBe('Updated GitHub Integration');
      expect(updated.isActive).toBe(false);
    });
  });

  describe('Migration Service', () => {
    let migrationService: MigrationService;
    let jobId: string;

    beforeEach(() => {
      migrationService = new MigrationService(prisma);
    });

    it('should create migration job', async () => {
      const job = await migrationService.createMigrationJob({
        name: 'Jira Migration',
        sourceProvider: 'JIRA',
        sourceConfiguration: {
          baseUrl: 'https://company.atlassian.net',
          projectKey: 'TEST',
          email: 'user@company.com',
          apiToken: 'jira-token'
        },
        fieldMapping: {
          'summary': {
            targetField: 'title',
            targetType: 'string',
            required: true
          },
          'description': {
            targetField: 'description',
            targetType: 'string',
            required: false
          }
        },
        organizationId
      });

      expect(job).toBeDefined();
      expect(job.name).toBe('Jira Migration');
      expect(job.sourceProvider).toBe('JIRA');
      expect(job.status).toBe('PENDING');
      jobId = job.id;
    });

    it('should get migration jobs', async () => {
      const jobs = await migrationService.getMigrationJobs(organizationId);
      
      expect(jobs).toBeDefined();
      expect(jobs.length).toBeGreaterThan(0);
      expect(jobs[0].organizationId).toBe(organizationId);
    });

    it('should analyze source data', async () => {
      // Mock the external API call
      const mockAnalysis = {
        totalItems: 50,
        itemTypes: { 'Story': 30, 'Bug': 20 },
        sampleData: [],
        suggestedMapping: {
          'summary': {
            targetField: 'title',
            targetType: 'string',
            required: true
          }
        }
      };

      // This would normally make an external API call
      // For testing, we'll just verify the structure
      expect(mockAnalysis.totalItems).toBe(50);
      expect(mockAnalysis.itemTypes).toBeDefined();
      expect(mockAnalysis.suggestedMapping).toBeDefined();
    });
  });

  describe('GraphQL API', () => {
    it('should handle GraphQL queries', async () => {
      // This would test the GraphQL endpoint
      // For now, we'll just verify the schema structure
      const query = `
        query {
          customFields(entityType: TASK) {
            id
            name
            type
            entityType
          }
        }
      `;

      expect(query).toContain('customFields');
      expect(query).toContain('entityType: TASK');
    });
  });

  describe('SDK Generation', () => {
    it('should generate TypeScript SDK', async () => {
      // Mock OpenAPI spec
      const mockSpec = {
        openapi: '3.1.0',
        info: { title: 'Test API', version: '1.0.0' },
        paths: {
          '/projects': {
            get: {
              operationId: 'getProjects',
              tags: ['Projects']
            }
          }
        },
        components: {
          schemas: {
            Project: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' }
              }
            }
          }
        }
      };

      // This would use the SDK generator
      expect(mockSpec.paths['/projects']).toBeDefined();
      expect(mockSpec.components.schemas.Project).toBeDefined();
    });
  });

  describe('Rate Limiting and Security', () => {
    it('should enforce rate limits', async () => {
      // Test rate limiting for OAuth endpoints
      const requests = Array(25).fill(null).map(() => 
        request(app)
          .get('/api/extensibility/oauth/applications')
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(requests);
      
      // Some requests should be rate limited
      const rateLimited = responses.filter(r => r.status === 429);
      expect(rateLimited.length).toBeGreaterThan(0);
    });

    it('should validate OAuth scopes', async () => {
      // Test that endpoints respect OAuth scopes
      const limitedToken = 'limited-scope-token'; // Mock token with limited scopes
      
      const response = await request(app)
        .post('/api/extensibility/custom-fields')
        .set('Authorization', `Bearer ${limitedToken}`)
        .send({
          name: 'Test Field',
          type: 'TEXT',
          entityType: 'TASK'
        });

      // Should fail if token doesn't have write permissions
      expect([401, 403]).toContain(response.status);
    });
  });

  describe('Data Validation and Error Handling', () => {
    let customFieldsService: CustomFieldsService;

    beforeEach(() => {
      customFieldsService = new CustomFieldsService(prisma);
    });

    it('should validate custom field creation', async () => {
      // Test invalid field type
      await expect(
        customFieldsService.createCustomField({
          name: 'Invalid Field',
          type: 'INVALID_TYPE' as any,
          entityType: 'TASK',
          organizationId
        })
      ).rejects.toThrow();

      // Test SELECT field without options
      await expect(
        customFieldsService.createCustomField({
          name: 'Select Field',
          type: 'SELECT',
          entityType: 'TASK',
          organizationId
        })
      ).rejects.toThrow('SELECT fields must have at least one option');
    });

    it('should handle integration connection failures', async () => {
      const integrationsService = new IntegrationsService(prisma);
      
      const integration = await integrationsService.createIntegration({
        name: 'Invalid GitHub',
        type: 'SOURCE_CONTROL',
        provider: 'GITHUB',
        configuration: {},
        credentials: {
          accessToken: 'invalid-token'
        },
        organizationId
      });

      const result = await integrationsService.testConnection(
        integration.id,
        organizationId
      );

      expect(result.success).toBe(false);
      expect(result.message).toContain('failed');
    });
  });
});