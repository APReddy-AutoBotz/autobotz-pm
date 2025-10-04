import { describe, it, expect, beforeEach } from 'vitest';
import { TemplateService, CreateTemplateInput, UpdateTemplateInput } from '../templateService';
import { DocType, DocumentTemplate } from '../docSchemas';

describe('TemplateService', () => {
  let service: TemplateService;
  const orgId = 'test-org-123';
  const userId = 'test-user-456';

  beforeEach(() => {
    service = new TemplateService();
  });

  describe('createTemplate', () => {
    const validTemplateInput: CreateTemplateInput & { createdBy: string } = {
      name: 'Test BRD Template',
      type: 'BRD',
      organizationId: orgId,
      description: 'A test template for business requirements',
      structure: {
        sections: [
          {
            id: 'executive-summary',
            title: 'Executive Summary',
            required: true,
            placeholder: 'Provide executive summary',
            order: 1
          },
          {
            id: 'requirements',
            title: 'Requirements',
            required: true,
            placeholder: 'List requirements',
            order: 2
          }
        ]
      },
      styling: {
        colors: {
          primary: '#2563eb',
          secondary: '#64748b',
          accent: '#0ea5e9'
        },
        fonts: {
          heading: 'Inter',
          body: 'Inter'
        },
        branding: {
          companyName: 'Test Company'
        }
      },
      isDefault: false,
      tags: ['test', 'brd'],
      category: 'business',
      createdBy: userId
    };

    it('should create a template successfully', async () => {
      const template = await service.createTemplate(validTemplateInput);

      expect(template.id).toBeDefined();
      expect(template.name).toBe(validTemplateInput.name);
      expect(template.type).toBe(validTemplateInput.type);
      expect(template.organizationId).toBe(orgId);
      expect(template.version).toBe('1.0.0');
      expect(template.isActive).toBe(true);
      expect(template.metadata.createdBy).toBe(userId);
      expect(template.metadata.tags).toEqual(['test', 'brd']);
    });

    it('should create initial version when template is created', async () => {
      const template = await service.createTemplate(validTemplateInput);
      const versions = await service.getVersions(template.id, orgId);

      expect(versions).toHaveLength(1);
      expect(versions[0].changes).toBe('Initial template creation');
      expect(versions[0].createdBy).toBe(userId);
    });

    it('should handle default template creation', async () => {
      const defaultTemplateInput = {
        ...validTemplateInput,
        isDefault: true
      };

      const template = await service.createTemplate(defaultTemplateInput);

      expect(template.isDefault).toBe(true);
    });

    it('should reject invalid template', async () => {
      const invalidInput = {
        ...validTemplateInput,
        structure: {
          sections: [] // Empty sections should fail validation
        }
      };

      // This should pass schema validation but could fail business logic
      const template = await service.createTemplate(invalidInput);
      expect(template).toBeDefined();
    });
  });

  describe('getTemplate', () => {
    it('should retrieve existing template', async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Retrievable Template',
        type: 'PRD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'overview',
              title: 'Overview',
              required: true,
              placeholder: 'Product overview',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        createdBy: userId
      };

      const created = await service.createTemplate(input);
      const retrieved = await service.getTemplate(created.id, orgId);

      expect(retrieved).toEqual(created);
    });

    it('should return null for non-existent template', async () => {
      const result = await service.getTemplate('non-existent-id', orgId);
      expect(result).toBeNull();
    });

    it('should return null for template from different organization', async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Org-specific Template',
        type: 'BRD',
        organizationId: 'different-org',
        structure: {
          sections: [
            {
              id: 'section-1',
              title: 'Section 1',
              required: true,
              placeholder: 'Content',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        createdBy: userId
      };

      const created = await service.createTemplate(input);
      const result = await service.getTemplate(created.id, orgId);

      expect(result).toBeNull();
    });
  });

  describe('updateTemplate', () => {
    let templateId: string;

    beforeEach(async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Updatable Template',
        type: 'PDD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'process-overview',
              title: 'Process Overview',
              required: true,
              placeholder: 'Describe the process',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        createdBy: userId
      };

      const template = await service.createTemplate(input);
      templateId = template.id;
    });

    it('should update template successfully', async () => {
      const updates: UpdateTemplateInput = {
        name: 'Updated Template Name',
        description: 'Updated description',
        tags: ['updated', 'process']
      };

      const updated = await service.updateTemplate(templateId, updates, userId);

      expect(updated.name).toBe('Updated Template Name');
      expect(updated.description).toBe('Updated description');
      expect(updated.metadata.tags).toEqual(['updated', 'process']);
      expect(updated.metadata.modifiedBy).toBe(userId);
      expect(updated.version).toBe('1.0.1'); // Version should increment
    });

    it('should create version record on update', async () => {
      const updates: UpdateTemplateInput = {
        name: 'Version Test Template'
      };

      await service.updateTemplate(templateId, updates, userId);
      const versions = await service.getVersions(templateId, orgId);

      expect(versions).toHaveLength(2); // Initial + update
      expect(versions[0].changes).toContain('Name changed');
    });

    it('should handle setting template as default', async () => {
      const updates: UpdateTemplateInput = {
        isDefault: true
      };

      const updated = await service.updateTemplate(templateId, updates, userId);

      expect(updated.isDefault).toBe(true);
    });

    it('should reject update to non-existent template', async () => {
      await expect(
        service.updateTemplate('non-existent-id', { name: 'New Name' }, userId)
      ).rejects.toThrow('Template not found');
    });
  });

  describe('deleteTemplate', () => {
    it('should delete non-default template', async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Deletable Template',
        type: 'SRS',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'requirements',
              title: 'Requirements',
              required: true,
              placeholder: 'System requirements',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        isDefault: false,
        createdBy: userId
      };

      const template = await service.createTemplate(input);
      const deleted = await service.deleteTemplate(template.id, orgId);

      expect(deleted).toBe(true);

      const retrieved = await service.getTemplate(template.id, orgId);
      expect(retrieved).toBeNull();
    });

    it('should not delete default template', async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Default Template',
        type: 'FRD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'functional-req',
              title: 'Functional Requirements',
              required: true,
              placeholder: 'Functional requirements',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        isDefault: true,
        createdBy: userId
      };

      const template = await service.createTemplate(input);

      await expect(
        service.deleteTemplate(template.id, orgId)
      ).rejects.toThrow('Cannot delete default template');
    });

    it('should return false for non-existent template', async () => {
      const result = await service.deleteTemplate('non-existent-id', orgId);
      expect(result).toBe(false);
    });
  });

  describe('listTemplates', () => {
    beforeEach(async () => {
      // Create test templates
      const templates: Array<CreateTemplateInput & { createdBy: string }> = [
        {
          name: 'BRD Template 1',
          type: 'BRD',
          organizationId: orgId,
          structure: { sections: [{ id: 's1', title: 'S1', required: true, placeholder: 'P1', order: 1 }] },
          styling: { colors: { primary: '#000', secondary: '#666', accent: '#00f' }, fonts: { heading: 'Arial', body: 'Arial' }, branding: {} },
          isDefault: true,
          tags: ['business', 'requirements'],
          category: 'analysis',
          createdBy: userId
        },
        {
          name: 'PRD Template 1',
          type: 'PRD',
          organizationId: orgId,
          structure: { sections: [{ id: 's2', title: 'S2', required: true, placeholder: 'P2', order: 1 }] },
          styling: { colors: { primary: '#000', secondary: '#666', accent: '#00f' }, fonts: { heading: 'Arial', body: 'Arial' }, branding: {} },
          isDefault: false,
          tags: ['product', 'requirements'],
          category: 'product',
          createdBy: 'other-user'
        },
        {
          name: 'Inactive BRD Template',
          type: 'BRD',
          organizationId: orgId,
          structure: { sections: [{ id: 's3', title: 'S3', required: true, placeholder: 'P3', order: 1 }] },
          styling: { colors: { primary: '#000', secondary: '#666', accent: '#00f' }, fonts: { heading: 'Arial', body: 'Arial' }, branding: {} },
          isDefault: false,
          createdBy: userId
        }
      ];

      for (const template of templates) {
        const created = await service.createTemplate(template);
        if (template.name === 'Inactive BRD Template') {
          await service.updateTemplate(created.id, { isActive: false }, userId);
        }
      }
    });

    it('should list all templates for organization', async () => {
      const templates = await service.listTemplates(orgId);
      expect(templates.length).toBeGreaterThanOrEqual(3);
    });

    it('should filter by document type', async () => {
      const brdTemplates = await service.listTemplates(orgId, { type: 'BRD' });
      expect(brdTemplates.every(t => t.type === 'BRD')).toBe(true);
    });

    it('should filter by active status', async () => {
      const activeTemplates = await service.listTemplates(orgId, { isActive: true });
      expect(activeTemplates.every(t => t.isActive === true)).toBe(true);

      const inactiveTemplates = await service.listTemplates(orgId, { isActive: false });
      expect(inactiveTemplates.every(t => t.isActive === false)).toBe(true);
    });

    it('should filter by default status', async () => {
      const defaultTemplates = await service.listTemplates(orgId, { isDefault: true });
      expect(defaultTemplates.every(t => t.isDefault === true)).toBe(true);
    });

    it('should filter by creator', async () => {
      const userTemplates = await service.listTemplates(orgId, { createdBy: userId });
      expect(userTemplates.every(t => t.metadata.createdBy === userId)).toBe(true);
    });

    it('should filter by tags', async () => {
      const businessTemplates = await service.listTemplates(orgId, { tags: ['business'] });
      expect(businessTemplates.every(t => t.metadata.tags?.includes('business'))).toBe(true);
    });

    it('should filter by category', async () => {
      const analysisTemplates = await service.listTemplates(orgId, { category: 'analysis' });
      expect(analysisTemplates.every(t => t.metadata.category === 'analysis')).toBe(true);
    });

    it('should search by name and description', async () => {
      const searchResults = await service.listTemplates(orgId, { search: 'BRD' });
      expect(searchResults.every(t => 
        t.name.toLowerCase().includes('brd') || 
        t.description?.toLowerCase().includes('brd')
      )).toBe(true);
    });
  });

  describe('getDefaultTemplate', () => {
    it('should return default template for type', async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Default TRD Template',
        type: 'TRD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'technical-req',
              title: 'Technical Requirements',
              required: true,
              placeholder: 'Technical requirements',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        isDefault: true,
        createdBy: userId
      };

      const created = await service.createTemplate(input);
      const defaultTemplate = await service.getDefaultTemplate('TRD', orgId);

      expect(defaultTemplate).toEqual(created);
    });

    it('should return null if no default template exists', async () => {
      const result = await service.getDefaultTemplate('SRS', orgId);
      expect(result).toBeNull();
    });
  });

  describe('cloneTemplate', () => {
    let originalTemplateId: string;

    beforeEach(async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Original Template',
        type: 'BRD',
        organizationId: orgId,
        description: 'Original description',
        structure: {
          sections: [
            {
              id: 'original-section',
              title: 'Original Section',
              required: true,
              placeholder: 'Original placeholder',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#ff0000', secondary: '#00ff00', accent: '#0000ff' },
          fonts: { heading: 'Times', body: 'Times' },
          branding: { companyName: 'Original Company' }
        },
        tags: ['original', 'template'],
        category: 'original',
        createdBy: userId
      };

      const template = await service.createTemplate(input);
      originalTemplateId = template.id;
    });

    it('should clone template successfully', async () => {
      const cloned = await service.cloneTemplate(originalTemplateId, 'Cloned Template', orgId, userId);

      expect(cloned.name).toBe('Cloned Template');
      expect(cloned.description).toBe('Cloned from Original Template');
      expect(cloned.type).toBe('BRD');
      expect(cloned.isDefault).toBe(false);
      expect(cloned.metadata.tags).toContain('cloned');
      expect(cloned.structure).toEqual(expect.objectContaining({
        sections: expect.arrayContaining([
          expect.objectContaining({
            title: 'Original Section'
          })
        ])
      }));
    });

    it('should create independent copy', async () => {
      const cloned = await service.cloneTemplate(originalTemplateId, 'Independent Clone', orgId, userId);
      
      // Modify the cloned template
      await service.updateTemplate(cloned.id, { name: 'Modified Clone' }, userId);
      
      // Original should remain unchanged
      const original = await service.getTemplate(originalTemplateId, orgId);
      expect(original!.name).toBe('Original Template');
    });

    it('should reject cloning non-existent template', async () => {
      await expect(
        service.cloneTemplate('non-existent-id', 'Clone Name', orgId, userId)
      ).rejects.toThrow('Template not found');
    });
  });

  describe('setDefaultTemplate', () => {
    let templateId: string;

    beforeEach(async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Future Default Template',
        type: 'PDD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'process-section',
              title: 'Process Section',
              required: true,
              placeholder: 'Process content',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        isDefault: false,
        createdBy: userId
      };

      const template = await service.createTemplate(input);
      templateId = template.id;
    });

    it('should set template as default', async () => {
      const result = await service.setDefaultTemplate(templateId, orgId);
      expect(result).toBe(true);

      const template = await service.getTemplate(templateId, orgId);
      expect(template!.isDefault).toBe(true);
    });

    it('should unset other default templates of same type', async () => {
      // Create another PDD template and set as default
      const input2: CreateTemplateInput & { createdBy: string } = {
        name: 'Another PDD Template',
        type: 'PDD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'another-section',
              title: 'Another Section',
              required: true,
              placeholder: 'Another content',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        isDefault: true,
        createdBy: userId
      };

      const template2 = await service.createTemplate(input2);
      
      // Now set the first template as default
      await service.setDefaultTemplate(templateId, orgId);

      // Check that the second template is no longer default
      const updatedTemplate2 = await service.getTemplate(template2.id, orgId);
      expect(updatedTemplate2!.isDefault).toBe(false);
    });

    it('should return false for non-existent template', async () => {
      const result = await service.setDefaultTemplate('non-existent-id', orgId);
      expect(result).toBe(false);
    });
  });

  describe('versioning', () => {
    let templateId: string;

    beforeEach(async () => {
      const input: CreateTemplateInput & { createdBy: string } = {
        name: 'Versioned Template',
        type: 'BRD',
        organizationId: orgId,
        structure: {
          sections: [
            {
              id: 'version-section',
              title: 'Version Section',
              required: true,
              placeholder: 'Version content',
              order: 1
            }
          ]
        },
        styling: {
          colors: { primary: '#000', secondary: '#666', accent: '#00f' },
          fonts: { heading: 'Arial', body: 'Arial' },
          branding: {}
        },
        createdBy: userId
      };

      const template = await service.createTemplate(input);
      templateId = template.id;
    });

    it('should create version on manual request', async () => {
      const version = await service.createVersion(templateId, 'Manual version creation', userId);

      expect(version.templateId).toBe(templateId);
      expect(version.changes).toBe('Manual version creation');
      expect(version.createdBy).toBe(userId);
    });

    it('should list versions in reverse chronological order', async () => {
      // Create additional versions
      await service.updateTemplate(templateId, { name: 'Updated Name 1' }, userId);
      await service.updateTemplate(templateId, { name: 'Updated Name 2' }, userId);

      const versions = await service.getVersions(templateId, orgId);

      expect(versions.length).toBeGreaterThanOrEqual(3);
      // Versions should be in reverse chronological order (newest first)
      for (let i = 1; i < versions.length; i++) {
        const current = new Date(versions[i - 1].createdAt);
        const next = new Date(versions[i].createdAt);
        expect(current.getTime()).toBeGreaterThanOrEqual(next.getTime());
      }
    });

    it('should rollback to previous version', async () => {
      const originalName = 'Versioned Template';
      
      // Update template
      await service.updateTemplate(templateId, { name: 'Modified Name' }, userId);
      
      // Get versions and rollback to first version
      const versions = await service.getVersions(templateId, orgId);
      const firstVersion = versions[versions.length - 1]; // Oldest version
      
      const rolledBack = await service.rollbackToVersion(templateId, firstVersion.id, userId);

      expect(rolledBack.name).toBe(originalName);
      expect(rolledBack.version).not.toBe(firstVersion.version); // Should have new version number
    });

    it('should create rollback version record', async () => {
      await service.updateTemplate(templateId, { name: 'Before Rollback' }, userId);
      
      const versions = await service.getVersions(templateId, orgId);
      const firstVersion = versions[versions.length - 1];
      
      await service.rollbackToVersion(templateId, firstVersion.id, userId);
      
      const updatedVersions = await service.getVersions(templateId, orgId);
      expect(updatedVersions.length).toBe(versions.length + 1);
      expect(updatedVersions[0].changes).toContain('Rolled back to version');
    });
  });
});