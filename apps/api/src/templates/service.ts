import { db } from '../lib/db';
import type { DocumentTemplate } from '@autobotz-pm/types';
import { brandingService } from '../branding/service';

const prisma = db;

export interface CreateTemplateData {
  name: string;
  type: string;
  structure: any;
  styling: any;
  isDefault?: boolean;
}

export interface UpdateTemplateData {
  name?: string;
  structure?: any;
  styling?: any;
  isDefault?: boolean;
}

export interface TemplateVersionData {
  templateId: string;
  changes: string;
  previousStructure: any;
  previousStyling: any;
}

export class TemplateService {
  // Create a new template with organization scoping and branding
  async createTemplate(
    data: CreateTemplateData,
    orgId: string,
    createdBy: string
  ): Promise<DocumentTemplate> {
    // If setting as default, unset other defaults of the same type
    if (data.isDefault) {
      await prisma.documentTemplate.updateMany({
        where: {
          orgId,
          type: data.type,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    // Apply organization branding to template styling
    const brandedStyling = await brandingService.applyBrandingToTemplate(orgId, data.styling);

    const template = await prisma.documentTemplate.create({
      data: {
        name: data.name,
        type: data.type,
        structure: JSON.stringify(data.structure),
        styling: JSON.stringify(brandedStyling),
        orgId,
        createdBy,
        isDefault: data.isDefault || false,
      },
    });

    return this.formatTemplate(template);
  }

  // Get templates for an organization with optional filtering
  async getTemplates(
    orgId: string,
    options: {
      type?: string;
      isDefault?: boolean;
      createdBy?: string;
    } = {}
  ): Promise<DocumentTemplate[]> {
    const templates = await prisma.documentTemplate.findMany({
      where: {
        orgId,
        ...(options.type && { type: options.type }),
        ...(options.isDefault !== undefined && { isDefault: options.isDefault }),
        ...(options.createdBy && { createdBy: options.createdBy }),
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            documents: true,
          },
        },
      },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return templates.map(template => this.formatTemplate(template));
  }

  // Get a specific template by ID with organization scoping
  async getTemplate(id: string, orgId: string): Promise<DocumentTemplate | null> {
    const template = await prisma.documentTemplate.findFirst({
      where: {
        id,
        orgId,
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            documents: true,
          },
        },
      },
    });

    return template ? this.formatTemplate(template) : null;
  }

  // Update a template with versioning support
  async updateTemplate(
    id: string,
    data: UpdateTemplateData,
    orgId: string,
    updatedBy: string
  ): Promise<DocumentTemplate> {
    // Get current template for versioning
    const currentTemplate = await prisma.documentTemplate.findFirst({
      where: { id, orgId },
    });

    if (!currentTemplate) {
      throw new Error('Template not found');
    }

    // Create version history entry if structure or styling changed
    if (data.structure || data.styling) {
      await this.createTemplateVersion({
        templateId: id,
        changes: this.generateChangesSummary(currentTemplate, data),
        previousStructure: JSON.parse(currentTemplate.structure),
        previousStyling: JSON.parse(currentTemplate.styling),
      }, updatedBy);
    }

    // If setting as default, unset other defaults of the same type
    if (data.isDefault) {
      await prisma.documentTemplate.updateMany({
        where: {
          orgId,
          type: currentTemplate.type,
          isDefault: true,
          id: { not: id },
        },
        data: {
          isDefault: false,
        },
      });
    }

    const updatedTemplate = await prisma.documentTemplate.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.structure && { structure: JSON.stringify(data.structure) }),
        ...(data.styling && { styling: JSON.stringify(data.styling) }),
        ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
        updatedAt: new Date(),
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            documents: true,
          },
        },
      },
    });

    return this.formatTemplate(updatedTemplate);
  }

  // Delete a template (only if not used by documents)
  async deleteTemplate(id: string, orgId: string): Promise<void> {
    const template = await prisma.documentTemplate.findFirst({
      where: { id, orgId },
      include: {
        _count: {
          select: {
            documents: true,
          },
        },
      },
    });

    if (!template) {
      throw new Error('Template not found');
    }

    if (template._count.documents > 0) {
      throw new Error('Cannot delete template that is used by documents');
    }

    await prisma.documentTemplate.delete({
      where: { id },
    });
  }

  // Clone a template for customization
  async cloneTemplate(
    id: string,
    newName: string,
    orgId: string,
    createdBy: string
  ): Promise<DocumentTemplate> {
    const originalTemplate = await prisma.documentTemplate.findFirst({
      where: { id, orgId },
    });

    if (!originalTemplate) {
      throw new Error('Template not found');
    }

    const clonedTemplate = await prisma.documentTemplate.create({
      data: {
        name: newName,
        type: originalTemplate.type,
        structure: originalTemplate.structure,
        styling: originalTemplate.styling,
        orgId,
        createdBy,
        isDefault: false, // Clones are never default
      },
    });

    return this.formatTemplate(clonedTemplate);
  }

  // Get template inheritance chain (for future use)
  async getTemplateInheritance(id: string, orgId: string): Promise<DocumentTemplate[]> {
    // For now, return just the template itself
    // Future enhancement: implement template inheritance
    const template = await this.getTemplate(id, orgId);
    return template ? [template] : [];
  }

  // Apply organization branding to template
  async applyBrandingToTemplate(
    id: string,
    orgId: string,
    updatedBy: string
  ): Promise<DocumentTemplate> {
    const template = await this.getTemplate(id, orgId);
    if (!template) {
      throw new Error('Template not found');
    }

    // Apply branding to template styling
    const brandedStyling = await brandingService.applyBrandingToTemplate(orgId, template.styling);

    // Update template with branded styling
    const updatedTemplate = await this.updateTemplate(
      id,
      { styling: brandedStyling },
      orgId,
      updatedBy
    );

    return updatedTemplate;
  }

  // Refresh all templates with current branding
  async refreshAllTemplatesWithBranding(orgId: string, updatedBy: string): Promise<DocumentTemplate[]> {
    const templates = await this.getTemplates(orgId);
    const updatedTemplates: DocumentTemplate[] = [];

    for (const template of templates) {
      try {
        const updatedTemplate = await this.applyBrandingToTemplate(template.id, orgId, updatedBy);
        updatedTemplates.push(updatedTemplate);
      } catch (error) {
        console.error(`Error updating template ${template.id} with branding:`, error);
      }
    }

    return updatedTemplates;
  }

  // Validate template structure
  validateTemplateStructure(structure: any, type: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!structure || typeof structure !== 'object') {
      errors.push('Template structure must be an object');
      return { isValid: false, errors };
    }

    // Basic structure validation
    if (!structure.sections || !Array.isArray(structure.sections)) {
      errors.push('Template must have a sections array');
    }

    if (!structure.metadata || typeof structure.metadata !== 'object') {
      errors.push('Template must have metadata object');
    }

    // Type-specific validation
    switch (type) {
      case 'PDD':
        this.validatePDDStructure(structure, errors);
        break;
      case 'BRD':
        this.validateBRDStructure(structure, errors);
        break;
      case 'PRD':
        this.validatePRDStructure(structure, errors);
        break;
    }

    return { isValid: errors.length === 0, errors };
  }

  // Get template version history
  async getTemplateVersions(
    templateId: string,
    orgId: string
  ): Promise<Array<{
    id: string;
    version: string;
    changes: string;
    createdBy: string;
    createdAt: Date;
    previousStructure: any;
    previousStyling: any;
  }>> {
    const versions = await prisma.auditLog.findMany({
      where: {
        entityType: 'DocumentTemplate',
        entityId: templateId,
        action: 'TEMPLATE_VERSION_CREATED',
        orgId,
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return versions.map((version, index) => {
      const changes = version.changes ? JSON.parse(version.changes) : {};
      return {
        id: version.id,
        version: `v${versions.length - index}`,
        changes: changes.changes || 'Template updated',
        createdBy: version.user?.name || 'Unknown',
        createdAt: version.createdAt,
        previousStructure: changes.previousStructure,
        previousStyling: changes.previousStyling,
      };
    });
  }

  // Rollback template to a previous version
  async rollbackTemplate(
    templateId: string,
    versionId: string,
    orgId: string,
    rolledBackBy: string
  ): Promise<DocumentTemplate> {
    // Get the version to rollback to
    const version = await prisma.auditLog.findFirst({
      where: {
        id: versionId,
        entityType: 'DocumentTemplate',
        entityId: templateId,
        action: 'TEMPLATE_VERSION_CREATED',
        orgId,
      },
    });

    if (!version || !version.changes) {
      throw new Error('Version not found');
    }

    const versionData = JSON.parse(version.changes);
    
    // Get current template for creating a new version entry
    const currentTemplate = await prisma.documentTemplate.findFirst({
      where: { id: templateId, orgId },
    });

    if (!currentTemplate) {
      throw new Error('Template not found');
    }

    // Create version entry for current state before rollback
    await this.createTemplateVersion({
      templateId,
      changes: `Rollback to version ${version.createdAt.toISOString()}`,
      previousStructure: JSON.parse(currentTemplate.structure),
      previousStyling: JSON.parse(currentTemplate.styling),
    }, rolledBackBy);

    // Update template with previous version data
    const rolledBackTemplate = await prisma.documentTemplate.update({
      where: { id: templateId },
      data: {
        structure: JSON.stringify(versionData.previousStructure),
        styling: JSON.stringify(versionData.previousStyling),
        updatedAt: new Date(),
      },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            documents: true,
          },
        },
      },
    });

    // Create audit log for rollback action
    await prisma.auditLog.create({
      data: {
        action: 'TEMPLATE_ROLLED_BACK',
        entityType: 'DocumentTemplate',
        entityId: templateId,
        changes: JSON.stringify({
          rolledBackToVersion: versionId,
          rolledBackToDate: version.createdAt,
        }),
        userId: rolledBackBy,
        orgId,
      },
    });

    return this.formatTemplate(rolledBackTemplate);
  }

  // Get template usage analytics
  async getTemplateUsageAnalytics(
    templateId: string,
    orgId: string
  ): Promise<{
    totalDocuments: number;
    recentUsage: Array<{
      documentId: string;
      documentTitle: string;
      createdAt: Date;
      authorName: string;
    }>;
    usageByType: Record<string, number>;
    usageByMonth: Array<{
      month: string;
      count: number;
    }>;
  }> {
    const template = await prisma.documentTemplate.findFirst({
      where: { id: templateId, orgId },
    });

    if (!template) {
      throw new Error('Template not found');
    }

    // Get all documents using this template
    const documents = await prisma.document.findMany({
      where: {
        templateId,
        orgId,
      },
      include: {
        author: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Calculate usage by type
    const usageByType = documents.reduce((acc, doc) => {
      acc[doc.type] = (acc[doc.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Calculate usage by month (last 12 months)
    const usageByMonth = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      
      const count = documents.filter(doc => 
        doc.createdAt >= date && doc.createdAt < nextMonth
      ).length;

      usageByMonth.push({
        month: date.toISOString().substring(0, 7), // YYYY-MM format
        count,
      });
    }

    return {
      totalDocuments: documents.length,
      recentUsage: documents.slice(0, 10).map(doc => ({
        documentId: doc.id,
        documentTitle: doc.title,
        createdAt: doc.createdAt,
        authorName: doc.author.name,
      })),
      usageByType,
      usageByMonth,
    };
  }

  // Export template with branding for sharing
  async exportTemplateWithBranding(
    templateId: string,
    orgId: string,
    format: 'json' | 'yaml' = 'json'
  ): Promise<string> {
    const template = await this.getTemplate(templateId, orgId);
    if (!template) {
      throw new Error('Template not found');
    }

    const branding = await brandingService.getBranding(orgId);
    
    const exportData = {
      template: {
        name: template.name,
        type: template.type,
        structure: template.structure,
        styling: template.styling,
        version: '1.0.0', // Templates don't have version field in current schema
        metadata: {
          exportedAt: new Date().toISOString(),
          exportedBy: 'AutoBotZ PM',
          originalId: template.id,
        },
      },
      branding: branding ? {
        colors: branding.colors,
        typography: branding.typography,
        companyInfo: branding.companyInfo,
        logo: branding.logo,
      } : null,
    };

    if (format === 'yaml') {
      // Simple YAML-like format (could use a proper YAML library)
      return this.convertToYaml(exportData);
    }

    return JSON.stringify(exportData, null, 2);
  }

  // Import template from exported data
  async importTemplateWithBranding(
    exportData: string,
    orgId: string,
    importedBy: string,
    options: {
      applyBranding?: boolean;
      overrideName?: string;
    } = {}
  ): Promise<DocumentTemplate> {
    let data;
    try {
      data = JSON.parse(exportData);
    } catch (error) {
      throw new Error('Invalid template export format');
    }

    if (!data.template) {
      throw new Error('Invalid template export data');
    }

    const templateData = data.template;
    
    // Apply branding if requested and available
    let styling = templateData.styling;
    if (options.applyBranding && data.branding) {
      styling = await brandingService.applyBrandingToTemplate(orgId, styling);
    }

    // Create the imported template
    const importedTemplate = await this.createTemplate({
      name: options.overrideName || `${templateData.name} (Imported)`,
      type: templateData.type,
      structure: templateData.structure,
      styling,
      isDefault: false, // Imported templates are never default
    }, orgId, importedBy);

    // Create audit log for import
    await prisma.auditLog.create({
      data: {
        action: 'TEMPLATE_IMPORTED',
        entityType: 'DocumentTemplate',
        entityId: importedTemplate.id,
        changes: JSON.stringify({
          originalId: templateData.metadata?.originalId,
          importedFrom: templateData.metadata?.exportedBy,
          appliedBranding: options.applyBranding,
        }),
        userId: importedBy,
        orgId,
      },
    });

    return importedTemplate;
  }

  // Private helper methods
  private async createTemplateVersion(
    data: TemplateVersionData,
    createdBy: string
  ): Promise<void> {
    // Create a simple version tracking entry
    // This could be expanded to a full TemplateVersion model in the future
    await prisma.auditLog.create({
      data: {
        action: 'TEMPLATE_VERSION_CREATED',
        entityType: 'DocumentTemplate',
        entityId: data.templateId,
        changes: JSON.stringify({
          changes: data.changes,
          previousStructure: data.previousStructure,
          previousStyling: data.previousStyling,
        }),
        userId: createdBy,
        orgId: (await prisma.documentTemplate.findUnique({
          where: { id: data.templateId },
          select: { orgId: true },
        }))?.orgId || '',
      },
    });
  }

  private convertToYaml(data: any, indent = 0): string {
    const spaces = '  '.repeat(indent);
    let yaml = '';

    for (const [key, value] of Object.entries(data)) {
      if (value === null || value === undefined) {
        yaml += `${spaces}${key}: null\n`;
      } else if (typeof value === 'object' && !Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        yaml += this.convertToYaml(value, indent + 1);
      } else if (Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        value.forEach(item => {
          if (typeof item === 'object') {
            yaml += `${spaces}  -\n`;
            yaml += this.convertToYaml(item, indent + 2);
          } else {
            yaml += `${spaces}  - ${item}\n`;
          }
        });
      } else {
        yaml += `${spaces}${key}: ${JSON.stringify(value)}\n`;
      }
    }

    return yaml;
  }

  private generateChangesSummary(
    currentTemplate: any,
    updates: UpdateTemplateData
  ): string {
    const changes: string[] = [];

    if (updates.structure) {
      changes.push('Updated template structure');
    }
    if (updates.styling) {
      changes.push('Updated template styling');
    }
    if (updates.name && updates.name !== currentTemplate.name) {
      changes.push(`Renamed from "${currentTemplate.name}" to "${updates.name}"`);
    }

    return changes.join(', ');
  }

  private validatePDDStructure(structure: any, errors: string[]): void {
    const requiredSections = ['process_overview', 'current_state', 'future_state', 'automation_requirements'];
    const sections = structure.sections?.map((s: any) => s.type) || [];

    requiredSections.forEach(required => {
      if (!sections.includes(required)) {
        errors.push(`PDD template missing required section: ${required}`);
      }
    });
  }

  private validateBRDStructure(structure: any, errors: string[]): void {
    const requiredSections = ['executive_summary', 'business_requirements', 'functional_requirements', 'acceptance_criteria'];
    const sections = structure.sections?.map((s: any) => s.type) || [];

    requiredSections.forEach(required => {
      if (!sections.includes(required)) {
        errors.push(`BRD template missing required section: ${required}`);
      }
    });
  }

  private validatePRDStructure(structure: any, errors: string[]): void {
    const requiredSections = ['product_overview', 'user_stories', 'features', 'success_metrics'];
    const sections = structure.sections?.map((s: any) => s.type) || [];

    requiredSections.forEach(required => {
      if (!sections.includes(required)) {
        errors.push(`PRD template missing required section: ${required}`);
      }
    });
  }

  private formatTemplate(template: any): DocumentTemplate {
    return {
      id: template.id,
      name: template.name,
      type: template.type,
      structure: JSON.parse(template.structure),
      styling: JSON.parse(template.styling),
      orgId: template.orgId,
      isDefault: template.isDefault,
      createdBy: template.createdBy,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
      creator: template.creator,
      documentCount: template._count?.documents || 0,
    };
  }
}

export const templateService = new TemplateService();
