import type { 
  DocumentTemplate, 
  TemplateVersion, 
  DocType, 
  TemplateSection,
  TemplateBranding 
} from './docSchemas';
import type { ParseResult } from './parsing';
import { DocumentParser } from './parsing';

// Template service interface
export interface ITemplateService {
  // Template CRUD operations
  createTemplate(input: CreateTemplateInput & { createdBy: string }): Promise<DocumentTemplate>;
  getTemplate(id: string, orgId: string): Promise<DocumentTemplate | null>;
  updateTemplate(id: string, updates: Partial<DocumentTemplate>, userId: string): Promise<DocumentTemplate>;
  deleteTemplate(id: string, orgId: string): Promise<boolean>;
  
  // Template listing and filtering
  listTemplates(orgId: string, filters?: TemplateFilters): Promise<DocumentTemplate[]>;
  getDefaultTemplate(type: DocType, orgId: string): Promise<DocumentTemplate | null>;
  
  // Template versioning
  createVersion(templateId: string, changes: string, userId: string): Promise<TemplateVersion>;
  getVersions(templateId: string, orgId: string): Promise<TemplateVersion[]>;
  rollbackToVersion(templateId: string, versionId: string, userId: string): Promise<DocumentTemplate>;
  
  // Template operations
  cloneTemplate(templateId: string, newName: string, orgId: string, userId: string): Promise<DocumentTemplate>;
  setDefaultTemplate(templateId: string, orgId: string): Promise<boolean>;
  validateTemplate(template: DocumentTemplate): Promise<ParseResult<DocumentTemplate>>;
}

// Template filtering options
export interface TemplateFilters {
  type?: DocType;
  isActive?: boolean;
  isDefault?: boolean;
  createdBy?: string;
  tags?: string[];
  category?: string;
  search?: string;
}

// Template creation input
export interface CreateTemplateInput {
  name: string;
  type: DocType;
  organizationId: string;
  description?: string;
  structure: {
    sections: TemplateSection[];
  };
  styling: TemplateBranding;
  isDefault?: boolean;
  tags?: string[];
  category?: string;
}

// Template update input
export interface UpdateTemplateInput {
  name?: string;
  description?: string;
  structure?: {
    sections: TemplateSection[];
  };
  styling?: TemplateBranding;
  isActive?: boolean;
  isDefault?: boolean;
  tags?: string[];
  category?: string;
}

// In-memory template service implementation
export class TemplateService implements ITemplateService {
  private templates: Map<string, DocumentTemplate> = new Map();
  private versions: Map<string, TemplateVersion[]> = new Map();
  private nextId = 1;

  constructor() {
    this.initializeDefaultTemplates();
  }

  async createTemplate(input: CreateTemplateInput & { createdBy: string }): Promise<DocumentTemplate> {
    const id = `template_${this.nextId++}`;
    const now = new Date().toISOString();
    
    const template: DocumentTemplate = {
      id,
      name: input.name,
      type: input.type,
      organizationId: input.organizationId,
      description: input.description,
      structure: input.structure,
      styling: input.styling,
      version: '1.0.0',
      isDefault: input.isDefault || false,
      isActive: true,
      metadata: {
        createdBy: input.createdBy,
        createdAt: now,
        lastModified: now,
        modifiedBy: input.createdBy,
        ...(input.tags && { tags: input.tags }),
        ...(input.category && { category: input.category })
      }
    };

    // Validate template before saving
    const validation = await this.validateTemplate(template);
    if (!validation.success) {
      throw new Error(`Template validation failed: ${validation.errors?.join(', ')}`);
    }

    // If this is set as default, unset other defaults of the same type
    if (template.isDefault) {
      await this.unsetDefaultTemplates(template.type, template.organizationId);
    }

    this.templates.set(id, template);
    
    // Create initial version
    await this.createVersion(id, 'Initial template creation', input.createdBy);
    
    return template;
  }

  async getTemplate(id: string, orgId: string): Promise<DocumentTemplate | null> {
    const template = this.templates.get(id);
    
    if (!template || template.organizationId !== orgId) {
      return null;
    }
    
    return template;
  }

  async updateTemplate(id: string, updates: UpdateTemplateInput, userId: string): Promise<DocumentTemplate> {
    const existing = this.templates.get(id);
    if (!existing) {
      throw new Error('Template not found');
    }

    const now = new Date().toISOString();
    const newVersion = this.incrementVersion(existing.version);
    
    const updated: DocumentTemplate = {
      ...existing,
      ...updates,
      version: newVersion,
      metadata: {
        ...existing.metadata,
        lastModified: now,
        modifiedBy: userId,
        ...(updates.tags !== undefined && { tags: updates.tags }),
        ...(updates.category !== undefined && { category: updates.category })
      }
    };

    // Validate updated template
    const validation = await this.validateTemplate(updated);
    if (!validation.success) {
      throw new Error(`Template validation failed: ${validation.errors?.join(', ')}`);
    }

    // If setting as default, unset other defaults
    if ('isDefault' in updates && updates.isDefault && !existing.isDefault) {
      await this.unsetDefaultTemplates(updated.type, updated.organizationId);
      updated.isDefault = true;
    }

    this.templates.set(id, updated);
    
    // Create version record
    const changes = this.generateChangeDescription(existing, updated);
    await this.createVersion(id, changes, userId);
    
    return updated;
  }

  async deleteTemplate(id: string, orgId: string): Promise<boolean> {
    const template = this.templates.get(id);
    
    if (!template || template.organizationId !== orgId) {
      return false;
    }

    // Don't allow deletion of default templates
    if (template.isDefault) {
      throw new Error('Cannot delete default template. Set another template as default first.');
    }

    this.templates.delete(id);
    this.versions.delete(id);
    
    return true;
  }

  async listTemplates(orgId: string, filters: TemplateFilters = {}): Promise<DocumentTemplate[]> {
    let templates = Array.from(this.templates.values())
      .filter(t => t.organizationId === orgId);

    // Apply filters
    if (filters.type) {
      templates = templates.filter(t => t.type === filters.type);
    }

    if (filters.isActive !== undefined) {
      templates = templates.filter(t => t.isActive === filters.isActive);
    }

    if (filters.isDefault !== undefined) {
      templates = templates.filter(t => t.isDefault === filters.isDefault);
    }

    if (filters.createdBy) {
      templates = templates.filter(t => t.metadata.createdBy === filters.createdBy);
    }

    if (filters.category) {
      templates = templates.filter(t => t.metadata.category === filters.category);
    }

    if (filters.tags && filters.tags.length > 0) {
      templates = templates.filter(t => 
        t.metadata.tags?.some(tag => filters.tags!.includes(tag))
      );
    }

    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      templates = templates.filter(t => 
        t.name.toLowerCase().includes(searchLower) ||
        t.description?.toLowerCase().includes(searchLower) ||
        t.metadata.tags?.some(tag => tag.toLowerCase().includes(searchLower))
      );
    }

    // Sort by name
    return templates.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getDefaultTemplate(type: DocType, orgId: string): Promise<DocumentTemplate | null> {
    const templates = await this.listTemplates(orgId, { type, isDefault: true, isActive: true });
    return templates[0] || null;
  }

  async createVersion(templateId: string, changes: string, userId: string): Promise<TemplateVersion> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    const versionId = `version_${templateId}_${Date.now()}`;
    const version: TemplateVersion = {
      id: versionId,
      templateId,
      version: template.version,
      changes,
      createdBy: userId,
      createdAt: new Date().toISOString(),
      template: { ...template }
    };

    const versions = this.versions.get(templateId) || [];
    versions.push(version);
    this.versions.set(templateId, versions);

    return version;
  }

  async getVersions(templateId: string, orgId: string): Promise<TemplateVersion[]> {
    const template = this.templates.get(templateId);
    if (!template || template.organizationId !== orgId) {
      return [];
    }

    const versions = this.versions.get(templateId) || [];
    return versions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async rollbackToVersion(templateId: string, versionId: string, userId: string): Promise<DocumentTemplate> {
    const versions = this.versions.get(templateId) || [];
    const targetVersion = versions.find(v => v.id === versionId);
    
    if (!targetVersion) {
      throw new Error('Version not found');
    }

    const currentTemplate = this.templates.get(templateId);
    if (!currentTemplate) {
      throw new Error('Template not found');
    }

    // Create new version from the target version's template
    const now = new Date().toISOString();
    const newVersion = this.incrementVersion(currentTemplate.version);
    
    const rolledBackTemplate: DocumentTemplate = {
      ...targetVersion.template,
      version: newVersion,
      metadata: {
        ...targetVersion.template.metadata,
        lastModified: now,
        modifiedBy: userId
      }
    };

    this.templates.set(templateId, rolledBackTemplate);
    
    // Create version record for rollback
    await this.createVersion(templateId, `Rolled back to version ${targetVersion.version}`, userId);
    
    return rolledBackTemplate;
  }

  async cloneTemplate(templateId: string, newName: string, orgId: string, userId: string): Promise<DocumentTemplate> {
    const original = await this.getTemplate(templateId, orgId);
    if (!original) {
      throw new Error('Template not found');
    }

    const cloneInput: CreateTemplateInput & { createdBy: string } = {
      name: newName,
      type: original.type,
      organizationId: orgId,
      description: `Cloned from ${original.name}`,
      structure: JSON.parse(JSON.stringify(original.structure)), // Deep clone
      styling: JSON.parse(JSON.stringify(original.styling)), // Deep clone
      isDefault: false, // Clones are never default
      tags: [...(original.metadata.tags || []), 'cloned'],
      ...(original.metadata.category && { category: original.metadata.category }),
      createdBy: userId
    };

    return await this.createTemplate(cloneInput);
  }

  async setDefaultTemplate(templateId: string, orgId: string): Promise<boolean> {
    const template = await this.getTemplate(templateId, orgId);
    if (!template) {
      return false;
    }

    // Unset other defaults of the same type
    await this.unsetDefaultTemplates(template.type, orgId);
    
    // Set this template as default
    template.isDefault = true;
    this.templates.set(templateId, template);
    
    return true;
  }

  async validateTemplate(template: DocumentTemplate): Promise<ParseResult<DocumentTemplate>> {
    return DocumentParser.validateTemplate(template);
  }

  // Private helper methods
  private async unsetDefaultTemplates(type: DocType, orgId: string): Promise<void> {
    const templates = await this.listTemplates(orgId, { type, isDefault: true });
    
    templates.forEach(template => {
      template.isDefault = false;
      this.templates.set(template.id, template);
    });
  }

  private incrementVersion(currentVersion: string): string {
    const parts = currentVersion.split('.').map(Number);
    parts[2] = (parts[2] || 0) + 1; // Increment patch version
    return parts.join('.');
  }

  private generateChangeDescription(oldTemplate: DocumentTemplate, newTemplate: DocumentTemplate): string {
    const changes: string[] = [];

    if (oldTemplate.name !== newTemplate.name) {
      changes.push(`Name changed from "${oldTemplate.name}" to "${newTemplate.name}"`);
    }

    if (oldTemplate.description !== newTemplate.description) {
      changes.push('Description updated');
    }

    if (JSON.stringify(oldTemplate.structure) !== JSON.stringify(newTemplate.structure)) {
      changes.push('Template structure modified');
    }

    if (JSON.stringify(oldTemplate.styling) !== JSON.stringify(newTemplate.styling)) {
      changes.push('Styling updated');
    }

    if (oldTemplate.isActive !== newTemplate.isActive) {
      changes.push(`Template ${newTemplate.isActive ? 'activated' : 'deactivated'}`);
    }

    return changes.length > 0 ? changes.join('; ') : 'Template updated';
  }

  private initializeDefaultTemplates(): void {
    // This would typically load from a database or configuration
    // For now, we'll create basic default templates for each type
    const defaultTemplates: Array<CreateTemplateInput & { createdBy: string }> = [
      {
        name: 'Standard BRD Template',
        type: 'BRD',
        organizationId: 'default',
        description: 'Standard Business Requirements Document template',
        structure: {
          sections: [
            {
              id: 'executive-summary',
              title: 'Executive Summary',
              required: true,
              placeholder: 'Provide a brief overview of the business need and proposed solution',
              order: 1
            },
            {
              id: 'business-objectives',
              title: 'Business Objectives',
              required: true,
              placeholder: 'Define clear, measurable business objectives',
              order: 2
            },
            {
              id: 'scope-boundaries',
              title: 'Scope and Boundaries',
              required: true,
              placeholder: 'Define what is included and excluded from the project',
              order: 3
            },
            {
              id: 'requirements',
              title: 'Business Requirements',
              required: true,
              placeholder: 'List detailed business requirements with priorities',
              order: 4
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
            companyName: 'AutoBotZ PM'
          }
        },
        isDefault: true,
        createdBy: 'system'
      }
    ];

    // Initialize default templates (this would be done during system setup)
    // For now, we'll skip this to avoid async issues in constructor
  }
}