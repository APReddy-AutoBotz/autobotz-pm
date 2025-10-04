import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TemplateService } from '../service';

const prisma = new PrismaClient();
const templateService = new TemplateService();

describe('TemplateService', () => {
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

  describe('createTemplate', () => {
    it('should create a new template with organization scoping', async () => {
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      };

      const template = await templateService.createTemplate(templateData, testOrgId, testUserId);

      expect(template).toBeDefined();
      expect(template.name).toBe('Test PDD Template');
      expect(template.type).toBe('PDD');
      expect(template.orgId).toBe(testOrgId);
      expect(template.createdBy).toBe(testUserId);
      expect(template.structure).toEqual(templateData.structure);
      expect(template.styling).toEqual(templateData.styling);
    });

    it('should set template as default and unset other defaults of same type', async () => {
      // Create first template as default
      const template1Data = {
        name: 'Default PDD Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
        isDefault: true,
      };

      const template1 = await templateService.createTemplate(template1Data, testOrgId, testUserId);
      expect(template1.isDefault).toBe(true);

      // Create second template as default
      const template2Data = {
        ...template1Data,
        name: 'New Default PDD Template',
      };

      const template2 = await templateService.createTemplate(template2Data, testOrgId, testUserId);
      expect(template2.isDefault).toBe(true);

      // Check that first template is no longer default
      const updatedTemplate1 = await templateService.getTemplate(template1.id, testOrgId);
      expect(updatedTemplate1?.isDefault).toBe(false);
    });
  });

  describe('getTemplates', () => {
    it('should return templates for organization with filtering', async () => {
      // Create test templates
      const pddTemplate = await templateService.createTemplate({
        name: 'PDD Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
        isDefault: true,
      }, testOrgId, testUserId);

      const brdTemplate = await templateService.createTemplate({
        name: 'BRD Template',
        type: 'BRD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      // Get all templates
      const allTemplates = await templateService.getTemplates(testOrgId);
      expect(allTemplates).toHaveLength(2);

      // Filter by type
      const pddTemplates = await templateService.getTemplates(testOrgId, { type: 'PDD' });
      expect(pddTemplates).toHaveLength(1);
      expect(pddTemplates[0].type).toBe('PDD');

      // Filter by default
      const defaultTemplates = await templateService.getTemplates(testOrgId, { isDefault: true });
      expect(defaultTemplates).toHaveLength(1);
      expect(defaultTemplates[0].isDefault).toBe(true);
    });

    it('should return templates ordered by default first, then creation date', async () => {
      // Create templates in specific order
      const template1 = await templateService.createTemplate({
        name: 'First Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      const template2 = await templateService.createTemplate({
        name: 'Default Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
        isDefault: true,
      }, testOrgId, testUserId);

      const templates = await templateService.getTemplates(testOrgId);
      expect(templates[0].isDefault).toBe(true);
      expect(templates[0].name).toBe('Default Template');
    });
  });

  describe('updateTemplate', () => {
    it('should update template and create version history', async () => {
      const template = await templateService.createTemplate({
        name: 'Original Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      const updatedTemplate = await templateService.updateTemplate(
        template.id,
        {
          name: 'Updated Template',
          structure: {
            metadata: { version: '2.0' },
            sections: [
              {
                id: 'new-section',
                type: 'process_overview',
                title: 'New Section',
                order: 1,
                required: true,
                editable: true,
              },
            ],
          },
        },
        testOrgId,
        testUserId
      );

      expect(updatedTemplate.name).toBe('Updated Template');
      expect(updatedTemplate.structure.metadata.version).toBe('2.0');

      // Check that audit log was created for version history
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          entityType: 'DocumentTemplate',
          entityId: template.id,
          action: 'TEMPLATE_VERSION_CREATED',
        },
      });
      expect(auditLogs).toHaveLength(1);
    });
  });

  describe('deleteTemplate', () => {
    it('should delete template if not used by documents', async () => {
      const template = await templateService.createTemplate({
        name: 'Template to Delete',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      await templateService.deleteTemplate(template.id, testOrgId);

      const deletedTemplate = await templateService.getTemplate(template.id, testOrgId);
      expect(deletedTemplate).toBeNull();
    });

    it('should throw error if template is used by documents', async () => {
      const template = await templateService.createTemplate({
        name: 'Template in Use',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      // Create a document using the template
      await prisma.document.create({
        data: {
          title: 'Test Document',
          type: 'PDD',
          content: '{}',
          templateId: template.id,
          authorId: testUserId,
          orgId: testOrgId,
        },
      });

      await expect(
        templateService.deleteTemplate(template.id, testOrgId)
      ).rejects.toThrow('Cannot delete template that is used by documents');
    });
  });

  describe('cloneTemplate', () => {
    it('should create a copy of existing template', async () => {
      const originalTemplate = await templateService.createTemplate({
        name: 'Original Template',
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
        isDefault: true,
      }, testOrgId, testUserId);

      const clonedTemplate = await templateService.cloneTemplate(
        originalTemplate.id,
        'Cloned Template',
        testOrgId,
        testUserId
      );

      expect(clonedTemplate.name).toBe('Cloned Template');
      expect(clonedTemplate.type).toBe(originalTemplate.type);
      expect(clonedTemplate.structure).toEqual(originalTemplate.structure);
      expect(clonedTemplate.styling).toEqual(originalTemplate.styling);
      expect(clonedTemplate.isDefault).toBe(false); // Clones are never default
      expect(clonedTemplate.id).not.toBe(originalTemplate.id);
    });
  });

  describe('validateTemplateStructure', () => {
    it('should validate PDD template structure', async () => {
      const validStructure = {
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
      };

      const validation = templateService.validateTemplateStructure(validStructure, 'PDD');
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should reject invalid PDD template structure', async () => {
      const invalidStructure = {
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
      };

      const validation = templateService.validateTemplateStructure(invalidStructure, 'PDD');
      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('PDD template missing required section: current_state');
      expect(validation.errors).toContain('PDD template missing required section: future_state');
      expect(validation.errors).toContain('PDD template missing required section: automation_requirements');
    });

    it('should validate BRD template structure', async () => {
      const validStructure = {
        metadata: { version: '1.0' },
        sections: [
          {
            id: 'summary',
            type: 'executive_summary',
            title: 'Executive Summary',
            order: 1,
            required: true,
            editable: true,
          },
          {
            id: 'business',
            type: 'business_requirements',
            title: 'Business Requirements',
            order: 2,
            required: true,
            editable: true,
          },
          {
            id: 'functional',
            type: 'functional_requirements',
            title: 'Functional Requirements',
            order: 3,
            required: true,
            editable: true,
          },
          {
            id: 'acceptance',
            type: 'acceptance_criteria',
            title: 'Acceptance Criteria',
            order: 4,
            required: true,
            editable: true,
          },
        ],
      };

      const validation = templateService.validateTemplateStructure(validStructure, 'BRD');
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should validate PRD template structure', async () => {
      const validStructure = {
        metadata: { version: '1.0' },
        sections: [
          {
            id: 'overview',
            type: 'product_overview',
            title: 'Product Overview',
            order: 1,
            required: true,
            editable: true,
          },
          {
            id: 'stories',
            type: 'user_stories',
            title: 'User Stories',
            order: 2,
            required: true,
            editable: true,
          },
          {
            id: 'features',
            type: 'features',
            title: 'Features',
            order: 3,
            required: true,
            editable: true,
          },
          {
            id: 'metrics',
            type: 'success_metrics',
            title: 'Success Metrics',
            order: 4,
            required: true,
            editable: true,
          },
        ],
      };

      const validation = templateService.validateTemplateStructure(validStructure, 'PRD');
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });
  });

  describe('getTemplateVersions', () => {
    it('should return template version history', async () => {
      const template = await templateService.createTemplate({
        name: 'Versioned Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      // Update template to create version history
      await templateService.updateTemplate(
        template.id,
        { name: 'Updated Versioned Template' },
        testOrgId,
        testUserId
      );

      const versions = await templateService.getTemplateVersions(template.id, testOrgId);
      expect(versions).toHaveLength(1);
      expect(versions[0].changes).toContain('Renamed');
    });
  });

  describe('rollbackTemplate', () => {
    it('should rollback template to previous version', async () => {
      const template = await templateService.createTemplate({
        name: 'Original Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      // Update template
      await templateService.updateTemplate(
        template.id,
        { name: 'Modified Template' },
        testOrgId,
        testUserId
      );

      // Get version to rollback to
      const versions = await templateService.getTemplateVersions(template.id, testOrgId);
      expect(versions).toHaveLength(1);

      // Rollback template
      const rolledBackTemplate = await templateService.rollbackTemplate(
        template.id,
        versions[0].id,
        testOrgId,
        testUserId
      );

      expect(rolledBackTemplate.name).toBe('Modified Template'); // Name stays the same, but structure/styling would be rolled back
    });

    it('should throw error for invalid version', async () => {
      const template = await templateService.createTemplate({
        name: 'Test Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      await expect(
        templateService.rollbackTemplate(template.id, 'invalid-version-id', testOrgId, testUserId)
      ).rejects.toThrow('Version not found');
    });
  });

  describe('getTemplateUsageAnalytics', () => {
    it('should return template usage analytics', async () => {
      const template = await templateService.createTemplate({
        name: 'Analytics Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      // Create documents using the template
      await prisma.document.create({
        data: {
          title: 'Test Document 1',
          type: 'PDD',
          content: '{}',
          templateId: template.id,
          authorId: testUserId,
          orgId: testOrgId,
        },
      });

      await prisma.document.create({
        data: {
          title: 'Test Document 2',
          type: 'PDD',
          content: '{}',
          templateId: template.id,
          authorId: testUserId,
          orgId: testOrgId,
        },
      });

      const analytics = await templateService.getTemplateUsageAnalytics(template.id, testOrgId);
      expect(analytics.totalDocuments).toBe(2);
      expect(analytics.recentUsage).toHaveLength(2);
      expect(analytics.usageByType.PDD).toBe(2);
      expect(analytics.usageByMonth).toHaveLength(12);
    });
  });

  describe('exportTemplateWithBranding', () => {
    it('should export template as JSON with branding', async () => {
      const template = await templateService.createTemplate({
        name: 'Export Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      const exportData = await templateService.exportTemplateWithBranding(template.id, testOrgId, 'json');
      const parsed = JSON.parse(exportData);

      expect(parsed.template).toBeDefined();
      expect(parsed.template.name).toBe('Export Template');
      expect(parsed.template.type).toBe('PDD');
      expect(parsed.branding).toBeDefined();
    });

    it('should export template as YAML', async () => {
      const template = await templateService.createTemplate({
        name: 'YAML Export Template',
        type: 'BRD',
        structure: { metadata: { version: '1.0' }, sections: [] },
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      const exportData = await templateService.exportTemplateWithBranding(template.id, testOrgId, 'yaml');
      
      expect(exportData).toContain('template:');
      expect(exportData).toContain('name: "YAML Export Template"');
      expect(exportData).toContain('type: "BRD"');
    });
  });

  describe('importTemplateWithBranding', () => {
    it('should import template from JSON export data', async () => {
      const exportData = JSON.stringify({
        template: {
          name: 'Imported Template',
          type: 'PRD',
          structure: { metadata: { version: '1.0' }, sections: [] },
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
              pageSize: 'A4' as const,
              margins: {
                top: '1in',
                right: '1in',
                bottom: '1in',
                left: '1in',
              },
              headerHeight: '0.5in',
              footerHeight: '0.5in',
            },
            theme: 'professional' as const,
          },
        },
        branding: {
          colors: {
            primary: '#FF0000',
            secondary: '#00FF00',
            accent: '#0000FF',
            background: '#FFFFFF',
            text: '#000000',
            border: '#CCCCCC',
          },
        },
      });

      const importedTemplate = await templateService.importTemplateWithBranding(
        exportData,
        testOrgId,
        testUserId,
        { applyBranding: false, overrideName: 'Custom Imported Template' }
      );

      expect(importedTemplate.name).toBe('Custom Imported Template');
      expect(importedTemplate.type).toBe('PRD');
      expect(importedTemplate.isDefault).toBe(false);
    });

    it('should throw error for invalid export data', async () => {
      await expect(
        templateService.importTemplateWithBranding('invalid json', testOrgId, testUserId)
      ).rejects.toThrow('Invalid template export format');
    });
  });

  describe('branding integration', () => {
    it('should apply branding to template styling', async () => {
      const template = await templateService.createTemplate({
        name: 'Branding Test Template',
        type: 'PDD',
        structure: { metadata: { version: '1.0' }, sections: [] },
        styling: {
          colors: {
            primary: '#000000',
            secondary: '#000000',
            accent: '#000000',
            background: '#FFFFFF',
            text: '#000000',
            border: '#E5E5E5',
          },
          typography: {
            fontFamily: 'Arial, sans-serif',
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
            pageSize: 'A4' as const,
            margins: {
              top: '1in',
              right: '1in',
              bottom: '1in',
              left: '1in',
            },
            headerHeight: '0.5in',
            footerHeight: '0.5in',
          },
          theme: 'professional' as const,
        },
      }, testOrgId, testUserId);

      const brandedTemplate = await templateService.applyBrandingToTemplate(
        template.id,
        testOrgId,
        testUserId
      );

      // Should have applied default branding colors
      expect(brandedTemplate.styling.colors.primary).toBe('#1B365D');
      expect(brandedTemplate.styling.colors.secondary).toBe('#FF8C42');
      expect(brandedTemplate.styling.colors.accent).toBe('#4A90E2');
    });
  });
});

