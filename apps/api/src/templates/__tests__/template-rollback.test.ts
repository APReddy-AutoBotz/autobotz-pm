import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { TemplateService } from '../service';

const prisma = new PrismaClient();
const templateService = new TemplateService();

describe('Template Rollback and Versioning', () => {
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

  describe('Template Versioning', () => {
    it('should create version history when template is updated', async () => {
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

      // Update template to create version history
      await templateService.updateTemplate(
        template.id,
        { name: 'Updated Template' },
        testOrgId,
        testUserId
      );

      const versions = await templateService.getTemplateVersions(template.id, testOrgId);
      expect(versions).toHaveLength(1);
      expect(versions[0].changes).toContain('Renamed');
    });

    it('should get template usage analytics', async () => {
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

      const analytics = await templateService.getTemplateUsageAnalytics(template.id, testOrgId);
      expect(analytics.totalDocuments).toBe(0);
      expect(analytics.usageByMonth).toHaveLength(12);
    });

    it('should export and import templates', async () => {
      const template = await templateService.createTemplate({
        name: 'Export Template',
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

      // Export template
      const exportData = await templateService.exportTemplateWithBranding(template.id, testOrgId, 'json');
      expect(exportData).toBeDefined();
      
      const parsed = JSON.parse(exportData);
      expect(parsed.template.name).toBe('Export Template');
      expect(parsed.template.type).toBe('BRD');

      // Import template
      const importedTemplate = await templateService.importTemplateWithBranding(
        exportData,
        testOrgId,
        testUserId,
        { overrideName: 'Imported Template' }
      );

      expect(importedTemplate.name).toBe('Imported Template');
      expect(importedTemplate.type).toBe('BRD');
    });
  });
});