import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TemplateService } from '../service';

const prisma = new PrismaClient();
const templateService = new TemplateService();

describe('Template Integration Tests', () => {
  let testOrgId: string;
  let testUserId: string;
  let testUser2Id: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      },
    });
    testOrgId = org.id;

    // Create test users
    const user1 = await prisma.user.create({
      data: {
        email: 'user1@example.com',
        passwordHash: 'hashed_password',
        name: 'Test User 1',
        orgId: testOrgId,
        role: 'ADMIN',
      },
    });
    testUserId = user1.id;

    const user2 = await prisma.user.create({
      data: {
        email: 'user2@example.com',
        passwordHash: 'hashed_password',
        name: 'Test User 2',
        orgId: testOrgId,
        role: 'MEMBER',
      },
    });
    testUser2Id = user2.id;
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.documentTemplate.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.document.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.auditLog.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.user.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.organization.delete({
      where: { id: testOrgId },
    });
  });

  describe('Template Lifecycle Management', () => {
    it('should handle complete template lifecycle', async () => {
      // 1. Create template
      const templateData = {
        name: 'Complete Lifecycle Template',
        type: 'PDD',
        structure: {
          metadata: { version: '1.0', description: 'Initial version' },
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

      const createdTemplate = await templateService.createTemplate(templateData, testOrgId, testUserId);
      expect(createdTemplate.name).toBe('Complete Lifecycle Template');
      expect(createdTemplate.isDefault).toBe(true);

      // 2. Update template (should create version history)
      const updatedTemplate = await templateService.updateTemplate(
        createdTemplate.id,
        {
          name: 'Updated Lifecycle Template',
          structure: {
            ...templateData.structure,
            metadata: { version: '2.0', description: 'Updated version' },
          },
        },
        testOrgId,
        testUserId
      );
      expect(updatedTemplate.name).toBe('Updated Lifecycle Template');
      expect(updatedTemplate.structure.metadata.version).toBe('2.0');

      // 3. Clone template
      const clonedTemplate = await templateService.cloneTemplate(
        updatedTemplate.id,
        'Cloned Lifecycle Template',
        testOrgId,
        testUser2Id
      );
      expect(clonedTemplate.name).toBe('Cloned Lifecycle Template');
      expect(clonedTemplate.createdBy).toBe(testUser2Id);
      expect(clonedTemplate.isDefault).toBe(false);

      // 4. Verify audit logs were created
      const auditLogs = await prisma.auditLog.findMany({
        where: {
          entityType: 'DocumentTemplate',
          entityId: updatedTemplate.id,
          action: 'TEMPLATE_VERSION_CREATED',
        },
      });
      expect(auditLogs.length).toBeGreaterThan(0);

      // 5. Get all templates and verify ordering
      const allTemplates = await templateService.getTemplates(testOrgId);
      expect(allTemplates).toHaveLength(2);
      expect(allTemplates[0].isDefault).toBe(true); // Default should be first

      // 6. Delete cloned template (should succeed)
      await templateService.deleteTemplate(clonedTemplate.id, testOrgId);
      const remainingTemplates = await templateService.getTemplates(testOrgId);
      expect(remainingTemplates).toHaveLength(1);
    });
  });

  describe('Multi-tenant Data Isolation', () => {
    it('should isolate templates between organizations', async () => {
      // Create second organization
      const org2 = await prisma.organization.create({
        data: {
          name: 'Second Organization',
        },
      });

      const user2 = await prisma.user.create({
        data: {
          email: 'user@org2.com',
          passwordHash: 'hashed_password',
          name: 'User from Org 2',
          orgId: org2.id,
        },
      });

      // Create template in first organization
      const template1 = await templateService.createTemplate({
        name: 'Org 1 Template',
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

      // Create template in second organization
      const template2 = await templateService.createTemplate({
        name: 'Org 2 Template',
        type: 'BRD',
        structure: {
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
      }, org2.id, user2.id);

      // Verify organization 1 can only see its template
      const org1Templates = await templateService.getTemplates(testOrgId);
      expect(org1Templates).toHaveLength(1);
      expect(org1Templates[0].name).toBe('Org 1 Template');

      // Verify organization 2 can only see its template
      const org2Templates = await templateService.getTemplates(org2.id);
      expect(org2Templates).toHaveLength(1);
      expect(org2Templates[0].name).toBe('Org 2 Template');

      // Verify cross-organization access is denied
      const crossOrgTemplate = await templateService.getTemplate(template1.id, org2.id);
      expect(crossOrgTemplate).toBeNull();

      // Clean up second organization
      await prisma.documentTemplate.deleteMany({ where: { orgId: org2.id } });
      await prisma.user.deleteMany({ where: { orgId: org2.id } });
      await prisma.organization.delete({ where: { id: org2.id } });
    });
  });

  describe('Template Usage Tracking', () => {
    it('should prevent deletion of templates used by documents', async () => {
      // Create template
      const template = await templateService.createTemplate({
        name: 'Template Used by Document',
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

      // Create document using the template
      const document = await prisma.document.create({
        data: {
          title: 'Document Using Template',
          type: 'PDD',
          content: JSON.stringify({
            sections: [
              {
                id: 'overview',
                content: 'Process overview content',
              },
            ],
          }),
          templateId: template.id,
          authorId: testUserId,
          orgId: testOrgId,
        },
      });

      // Verify template shows document count
      const templateWithCount = await templateService.getTemplate(template.id, testOrgId);
      expect(templateWithCount?.documentCount).toBe(1);

      // Attempt to delete template should fail
      await expect(
        templateService.deleteTemplate(template.id, testOrgId)
      ).rejects.toThrow('Cannot delete template that is used by documents');

      // Delete document first
      await prisma.document.delete({ where: { id: document.id } });

      // Now template deletion should succeed
      await templateService.deleteTemplate(template.id, testOrgId);
      const deletedTemplate = await templateService.getTemplate(template.id, testOrgId);
      expect(deletedTemplate).toBeNull();
    });
  });

  describe('Default Template Management', () => {
    it('should handle default template switching correctly', async () => {
      // Create first template as default
      const template1 = await templateService.createTemplate({
        name: 'First Default Template',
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

      // Create second template as default (should unset first)
      const template2 = await templateService.createTemplate({
        name: 'Second Default Template',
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

      // Verify only second template is default
      const updatedTemplate1 = await templateService.getTemplate(template1.id, testOrgId);
      const updatedTemplate2 = await templateService.getTemplate(template2.id, testOrgId);

      expect(updatedTemplate1?.isDefault).toBe(false);
      expect(updatedTemplate2?.isDefault).toBe(true);

      // Create BRD template as default (should not affect PDD defaults)
      const brdTemplate = await templateService.createTemplate({
        name: 'BRD Default Template',
        type: 'BRD',
        structure: {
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

      // Verify PDD default is still template2
      const stillDefaultTemplate2 = await templateService.getTemplate(template2.id, testOrgId);
      expect(stillDefaultTemplate2?.isDefault).toBe(true);

      // Verify BRD template is default for its type
      expect(brdTemplate.isDefault).toBe(true);

      // Get default templates
      const defaultTemplates = await templateService.getTemplates(testOrgId, { isDefault: true });
      expect(defaultTemplates).toHaveLength(2);
      expect(defaultTemplates.some(t => t.type === 'PDD' && t.isDefault)).toBe(true);
      expect(defaultTemplates.some(t => t.type === 'BRD' && t.isDefault)).toBe(true);
    });
  });
});
