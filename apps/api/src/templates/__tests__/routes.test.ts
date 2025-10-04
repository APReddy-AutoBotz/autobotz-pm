import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import templateRoutes from '../routes';

const app = express();
app.use(express.json());

// Mock middleware
app.use((req, res, next) => {
  req.user = {
    userId: 'test-user-id',
    orgId: 'test-org-id',
    email: 'test@example.com',
    role: 'ADMIN',
  };
  next();
});

app.use('/templates', templateRoutes);

const prisma = new PrismaClient();

describe('Template Routes', () => {
  let testOrgId: string;
  let testUserId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      },
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed_password',
        name: 'Test User',
        orgId: testOrgId,
      },
    });
    testUserId = user.id;

    // Update mock middleware to use real IDs
    app.use((req, res, next) => {
      req.user = {
        userId: testUserId,
        orgId: testOrgId,
        email: 'test@example.com',
        role: 'ADMIN',
      };
      next();
    });
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.documentTemplate.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.user.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.organization.delete({
      where: { id: testOrgId },
    });
  });

  describe('POST /templates', () => {
    it('should create a new template', async () => {
      const templateData = {
        name: 'Test PDD Template',
        type: 'PDD',
        structure: {
          metadata: { version: '1.0' },
          sections: [
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
            {
              id: 'current',
              type: 'current_state',
              title: 'Current State',
              order: 2,
              required: true,
              editable: true,
            },
            {
              id: 'future',
              type: 'future_state',
              title: 'Future State',
              order: 3,
              required: true,
              editable: true,
            },
            {
              id: 'requirements',
              type: 'automation_requirements',
              title: 'Automation Requirements',
              order: 4,
              required: true,
              editable: true,
            },
          ],
        },
        styling: {
          colors: {
            primary: '#1B365D',
            secondary: '#FF8C42',
            accent: '#4A90E2',
            background: '#FFFFFF',
            text: '#000000',
            border: '#E5E5E5',
          },
          typography: {
            fontFamily: 'Inter, sans-serif',
            fontSize: {
              base: '14px',
              small: '12px',
              large: '16px',
              heading1: '24px',
              heading2: '20px',
              heading3: '18px',
            },
            lineHeight: {
              tight: '1.25',
              normal: '1.5',
              relaxed: '1.75',
            },
          },
          layout: {
            pageSize: 'A4',
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional',
        },
      };

      const response = await request(app)
        .post('/templates')
        .send(templateData)
        .expect(201);

      expect(response.body).toMatchObject({
        name: 'Test PDD Template',
        type: 'PDD',
        orgId: testOrgId,
        createdBy: testUserId,
      });
      expect(response.body.structure).toEqual(templateData.structure);
      expect(response.body.styling).toEqual(templateData.styling);
    });

    it('should return 400 for invalid template structure', async () => {
      const invalidTemplateData = {
        name: 'Invalid Template',
        type: 'PDD',
        structure: {
          metadata: { version: '1.0' },
          sections: [
            // Missing required sections for PDD
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
          ],
        },
        styling: {
          colors: {
            primary: '#1B365D',
            secondary: '#FF8C42',
            accent: '#4A90E2',
            background: '#FFFFFF',
            text: '#000000',
            border: '#E5E5E5',
          },
          typography: {
            fontFamily: 'Inter, sans-serif',
            fontSize: {
              base: '14px',
              small: '12px',
              large: '16px',
              heading1: '24px',
              heading2: '20px',
              heading3: '18px',
            },
            lineHeight: {
              tight: '1.25',
              normal: '1.5',
              relaxed: '1.75',
            },
          },
          layout: {
            pageSize: 'A4',
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional',
        },
      };

      const response = await request(app)
        .post('/templates')
        .send(invalidTemplateData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_TEMPLATE_STRUCTURE');
      expect(response.body.error.details).toContain('PDD template missing required section: current_state');
    });
  });

  describe('GET /templates', () => {
    beforeEach(async () => {
      // Create test templates
      await prisma.documentTemplate.createMany({
        data: [
          {
            name: 'PDD Template',
            type: 'PDD',
            structure: JSON.stringify({ metadata: { version: '1.0' }, sections: [] }),
            styling: JSON.stringify({
              colors: {
                primary: '#1B365D',
                secondary: '#FF8C42',
                accent: '#4A90E2',
                background: '#FFFFFF',
                text: '#000000',
                border: '#E5E5E5',
              },
              typography: {
                fontFamily: 'Inter, sans-serif',
                fontSize: {
                  base: '14px',
                  small: '12px',
                  large: '16px',
                  heading1: '24px',
                  heading2: '20px',
                  heading3: '18px',
                },
                lineHeight: {
                  tight: '1.25',
                  normal: '1.5',
                  relaxed: '1.75',
                },
              },
              layout: {
                pageSize: 'A4',
                margins: {
                  top: '1in',
                  right: '1in',
                  bottom: '1in',
                  left: '1in',
                },
                headerHeight: '0.5in',
                footerHeight: '0.5in',
              },
              theme: 'professional',
            }),
            orgId: testOrgId,
            createdBy: testUserId,
            isDefault: true,
          },
          {
            name: 'BRD Template',
            type: 'BRD',
            structure: JSON.stringify({ metadata: { version: '1.0' }, sections: [] }),
            styling: JSON.stringify({
              colors: {
                primary: '#1B365D',
                secondary: '#FF8C42',
                accent: '#4A90E2',
                background: '#FFFFFF',
                text: '#000000',
                border: '#E5E5E5',
              },
              typography: {
                fontFamily: 'Inter, sans-serif',
                fontSize: {
                  base: '14px',
                  small: '12px',
                  large: '16px',
                  heading1: '24px',
                  heading2: '20px',
                  heading3: '18px',
                },
                lineHeight: {
                  tight: '1.25',
                  normal: '1.5',
                  relaxed: '1.75',
                },
              },
              layout: {
                pageSize: 'A4',
                margins: {
                  top: '1in',
                  right: '1in',
                  bottom: '1in',
                  left: '1in',
                },
                headerHeight: '0.5in',
                footerHeight: '0.5in',
              },
              theme: 'professional',
            }),
            orgId: testOrgId,
            createdBy: testUserId,
          },
        ],
      });
    });

    it('should return all templates for organization', async () => {
      const response = await request(app)
        .get('/templates')
        .expect(200);

      expect(response.body.templates).toHaveLength(2);
      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 20,
        total: 2,
        pages: 1,
      });
    });

    it('should filter templates by type', async () => {
      const response = await request(app)
        .get('/templates?type=PDD')
        .expect(200);

      expect(response.body.templates).toHaveLength(1);
      expect(response.body.templates[0].type).toBe('PDD');
    });

    it('should filter templates by default status', async () => {
      const response = await request(app)
        .get('/templates?isDefault=true')
        .expect(200);

      expect(response.body.templates).toHaveLength(1);
      expect(response.body.templates[0].isDefault).toBe(true);
    });
  });

  describe('GET /templates/:id', () => {
    let templateId: string;

    beforeEach(async () => {
      const template = await prisma.documentTemplate.create({
        data: {
          name: 'Test Template',
          type: 'PDD',
          structure: JSON.stringify({ metadata: { version: '1.0' }, sections: [] }),
          styling: JSON.stringify({
            colors: {
              primary: '#1B365D',
              secondary: '#FF8C42',
              accent: '#4A90E2',
              background: '#FFFFFF',
              text: '#000000',
              border: '#E5E5E5',
            },
            typography: {
              fontFamily: 'Inter, sans-serif',
              fontSize: {
                base: '14px',
                small: '12px',
                large: '16px',
                heading1: '24px',
                heading2: '20px',
                heading3: '18px',
              },
              lineHeight: {
                tight: '1.25',
                normal: '1.5',
                relaxed: '1.75',
              },
            },
            layout: {
              pageSize: 'A4',
              margins: {
                top: '1in',
                right: '1in',
                bottom: '1in',
                left: '1in',
              },
              headerHeight: '0.5in',
              footerHeight: '0.5in',
            },
            theme: 'professional',
          }),
          orgId: testOrgId,
          createdBy: testUserId,
        },
      });
      templateId = template.id;
    });

    it('should return specific template', async () => {
      const response = await request(app)
        .get(`/templates/${templateId}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: templateId,
        name: 'Test Template',
        type: 'PDD',
        orgId: testOrgId,
      });
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .get('/templates/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('TEMPLATE_NOT_FOUND');
    });
  });

  describe('PUT /templates/:id', () => {
    let templateId: string;

    beforeEach(async () => {
      const template = await prisma.documentTemplate.create({
        data: {
          name: 'Original Template',
          type: 'PDD',
          structure: JSON.stringify({ metadata: { version: '1.0' }, sections: [] }),
          styling: JSON.stringify({
            colors: {
              primary: '#1B365D',
              secondary: '#FF8C42',
              accent: '#4A90E2',
              background: '#FFFFFF',
              text: '#000000',
              border: '#E5E5E5',
            },
            typography: {
              fontFamily: 'Inter, sans-serif',
              fontSize: {
                base: '14px',
                small: '12px',
                large: '16px',
                heading1: '24px',
                heading2: '20px',
                heading3: '18px',
              },
              lineHeight: {
                tight: '1.25',
                normal: '1.5',
                relaxed: '1.75',
              },
            },
            layout: {
              pageSize: 'A4',
              margins: {
                top: '1in',
                right: '1in',
                bottom: '1in',
                left: '1in',
              },
              headerHeight: '0.5in',
              footerHeight: '0.5in',
            },
            theme: 'professional',
          }),
          orgId: testOrgId,
          createdBy: testUserId,
        },
      });
      templateId = template.id;
    });

    it('should update template', async () => {
      const updateData = {
        name: 'Updated Template',
        structure: {
          metadata: { version: '2.0' },
          sections: [
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
            {
              id: 'current',
              type: 'current_state',
              title: 'Current State',
              order: 2,
              required: true,
              editable: true,
            },
            {
              id: 'future',
              type: 'future_state',
              title: 'Future State',
              order: 3,
              required: true,
              editable: true,
            },
            {
              id: 'requirements',
              type: 'automation_requirements',
              title: 'Automation Requirements',
              order: 4,
              required: true,
              editable: true,
            },
          ],
        },
      };

      const response = await request(app)
        .put(`/templates/${templateId}`)
        .send(updateData)
        .expect(200);

      expect(response.body.name).toBe('Updated Template');
      expect(response.body.structure.metadata.version).toBe('2.0');
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .put('/templates/non-existent-id')
        .send({ name: 'Updated Name' })
        .expect(404);

      expect(response.body.error.code).toBe('TEMPLATE_NOT_FOUND');
    });
  });

  describe('DELETE /templates/:id', () => {
    let templateId: string;

    beforeEach(async () => {
      const template = await prisma.documentTemplate.create({
        data: {
          name: 'Template to Delete',
          type: 'PDD',
          structure: JSON.stringify({ metadata: { version: '1.0' }, sections: [] }),
          styling: JSON.stringify({
            colors: {
              primary: '#1B365D',
              secondary: '#FF8C42',
              accent: '#4A90E2',
              background: '#FFFFFF',
              text: '#000000',
              border: '#E5E5E5',
            },
            typography: {
              fontFamily: 'Inter, sans-serif',
              fontSize: {
                base: '14px',
                small: '12px',
                large: '16px',
                heading1: '24px',
                heading2: '20px',
                heading3: '18px',
              },
              lineHeight: {
                tight: '1.25',
                normal: '1.5',
                relaxed: '1.75',
              },
            },
            layout: {
              pageSize: 'A4',
              margins: {
                top: '1in',
                right: '1in',
                bottom: '1in',
                left: '1in',
              },
              headerHeight: '0.5in',
              footerHeight: '0.5in',
            },
            theme: 'professional',
          }),
          orgId: testOrgId,
          createdBy: testUserId,
        },
      });
      templateId = template.id;
    });

    it('should delete template', async () => {
      await request(app)
        .delete(`/templates/${templateId}`)
        .expect(204);

      // Verify template is deleted
      const deletedTemplate = await prisma.documentTemplate.findUnique({
        where: { id: templateId },
      });
      expect(deletedTemplate).toBeNull();
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .delete('/templates/non-existent-id')
        .expect(404);

      expect(response.body.error.code).toBe('TEMPLATE_NOT_FOUND');
    });
  });

  describe('POST /templates/:id/clone', () => {
    let templateId: string;

    beforeEach(async () => {
      const template = await prisma.documentTemplate.create({
        data: {
          name: 'Template to Clone',
          type: 'PDD',
          structure: JSON.stringify({
            metadata: { version: '1.0' },
            sections: [
              {
                id: 'overview',
                type: 'process_overview',
                title: 'Process Overview',
                order: 1,
                required: true,
                editable: true,
              },
            ],
          }),
          styling: JSON.stringify({
            colors: {
              primary: '#1B365D',
              secondary: '#FF8C42',
              accent: '#4A90E2',
              background: '#FFFFFF',
              text: '#000000',
              border: '#E5E5E5',
            },
            typography: {
              fontFamily: 'Inter, sans-serif',
              fontSize: {
                base: '14px',
                small: '12px',
                large: '16px',
                heading1: '24px',
                heading2: '20px',
                heading3: '18px',
              },
              lineHeight: {
                tight: '1.25',
                normal: '1.5',
                relaxed: '1.75',
              },
            },
            layout: {
              pageSize: 'A4',
              margins: {
                top: '1in',
                right: '1in',
                bottom: '1in',
                left: '1in',
              },
              headerHeight: '0.5in',
              footerHeight: '0.5in',
            },
            theme: 'professional',
          }),
          orgId: testOrgId,
          createdBy: testUserId,
          isDefault: true,
        },
      });
      templateId = template.id;
    });

    it('should clone template', async () => {
      const response = await request(app)
        .post(`/templates/${templateId}/clone`)
        .send({ name: 'Cloned Template' })
        .expect(201);

      expect(response.body.name).toBe('Cloned Template');
      expect(response.body.type).toBe('PDD');
      expect(response.body.isDefault).toBe(false); // Clones are never default
      expect(response.body.id).not.toBe(templateId);
    });

    it('should return 404 for non-existent template', async () => {
      const response = await request(app)
        .post('/templates/non-existent-id/clone')
        .send({ name: 'Cloned Template' })
        .expect(404);

      expect(response.body.error.code).toBe('TEMPLATE_NOT_FOUND');
    });
  });

  describe('POST /templates/validate', () => {
    it('should validate template structure', async () => {
      const validationData = {
        type: 'PDD',
        structure: {
          metadata: { version: '1.0' },
          sections: [
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
            {
              id: 'current',
              type: 'current_state',
              title: 'Current State',
              order: 2,
              required: true,
              editable: true,
            },
            {
              id: 'future',
              type: 'future_state',
              title: 'Future State',
              order: 3,
              required: true,
              editable: true,
            },
            {
              id: 'requirements',
              type: 'automation_requirements',
              title: 'Automation Requirements',
              order: 4,
              required: true,
              editable: true,
            },
          ],
        },
      };

      const response = await request(app)
        .post('/templates/validate')
        .send(validationData)
        .expect(200);

      expect(response.body.isValid).toBe(true);
      expect(response.body.errors).toHaveLength(0);
    });

    it('should return validation errors for invalid structure', async () => {
      const invalidValidationData = {
        type: 'PDD',
        structure: {
          metadata: { version: '1.0' },
          sections: [
            {
              id: 'overview',
              type: 'process_overview',
              title: 'Process Overview',
              order: 1,
              required: true,
              editable: true,
            },
            // Missing required sections
          ],
        },
      };

      const response = await request(app)
        .post('/templates/validate')
        .send(invalidValidationData)
        .expect(200);

      expect(response.body.isValid).toBe(false);
      expect(response.body.errors).toContain('PDD template missing required section: current_state');
    });
  });
});
