/**
 * Template Registry
 * Central registry for managing template definitions
 */

import { TemplateDefinition, DocumentType } from './types';
import { BRD_TEMPLATE } from './definitions/brd-template';
import { PRD_TEMPLATE } from './definitions/prd-template';
import { PDD_TEMPLATE } from './definitions/pdd-template';
import { SDD_TEMPLATE } from './definitions/sdd-template';
import { ADLC_TEMPLATE } from './definitions/adlc-template';

export class TemplateRegistry {
  private templates: Map<string, TemplateDefinition> = new Map();
  private defaultTemplates: Map<DocumentType, string> = new Map();

  constructor() {
    this.initializeDefaultTemplates();
  }

  /**
   * Initialize default templates
   */
  private initializeDefaultTemplates(): void {
    this.registerTemplate(BRD_TEMPLATE);
    this.registerTemplate(PRD_TEMPLATE);
    this.registerTemplate(PDD_TEMPLATE);
    this.registerTemplate(SDD_TEMPLATE);
    this.registerTemplate(ADLC_TEMPLATE);

    // Set default templates
    this.defaultTemplates.set('BRD', BRD_TEMPLATE.id);
    this.defaultTemplates.set('PRD', PRD_TEMPLATE.id);
    this.defaultTemplates.set('PDD', PDD_TEMPLATE.id);
    this.defaultTemplates.set('SDD', SDD_TEMPLATE.id);
    this.defaultTemplates.set('ADLC', ADLC_TEMPLATE.id);
  }

  /**
   * Register a new template
   */
  registerTemplate(template: TemplateDefinition): void {
    this.templates.set(template.id, template);
  }

  /**
   * Get a template by ID
   */
  getTemplate(templateId: string): TemplateDefinition | undefined {
    return this.templates.get(templateId);
  }

  /**
   * Get default template for a document type
   */
  getDefaultTemplate(documentType: DocumentType): TemplateDefinition | undefined {
    const templateId = this.defaultTemplates.get(documentType);
    if (!templateId) return undefined;
    return this.templates.get(templateId);
  }

  /**
   * List all templates
   */
  listTemplates(): TemplateDefinition[] {
    return Array.from(this.templates.values());
  }

  /**
   * List templates by document type
   */
  listTemplatesByType(documentType: DocumentType): TemplateDefinition[] {
    return Array.from(this.templates.values())
      .filter(t => t.type === documentType);
  }

  /**
   * List templates by organization
   */
  listTemplatesByOrganization(organizationId: string): TemplateDefinition[] {
    return Array.from(this.templates.values())
      .filter(t => t.metadata.organizationId === organizationId);
  }

  /**
   * List public templates
   */
  listPublicTemplates(): TemplateDefinition[] {
    return Array.from(this.templates.values())
      .filter(t => t.metadata.isPublic);
  }

  /**
   * Update a template
   */
  updateTemplate(templateId: string, updates: Partial<TemplateDefinition>): boolean {
    const template = this.templates.get(templateId);
    if (!template) return false;

    const updatedTemplate = {
      ...template,
      ...updates,
      updatedAt: new Date()
    };

    this.templates.set(templateId, updatedTemplate);
    return true;
  }

  /**
   * Delete a template
   */
  deleteTemplate(templateId: string): boolean {
    return this.templates.delete(templateId);
  }

  /**
   * Set default template for a document type
   */
  setDefaultTemplate(documentType: DocumentType, templateId: string): boolean {
    const template = this.templates.get(templateId);
    if (!template || template.type !== documentType) return false;

    this.defaultTemplates.set(documentType, templateId);
    return true;
  }

  /**
   * Clone a template
   */
  cloneTemplate(
    templateId: string,
    newName: string,
    organizationId?: string
  ): TemplateDefinition | null {
    const template = this.templates.get(templateId);
    if (!template) return null;

    const clonedTemplate: TemplateDefinition = {
      ...template,
      id: `${template.id}-clone-${Date.now()}`,
      name: newName,
      metadata: {
        ...template.metadata,
        organizationId,
        isDefault: false
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.registerTemplate(clonedTemplate);
    return clonedTemplate;
  }

  /**
   * Search templates by name or tags
   */
  searchTemplates(query: string): TemplateDefinition[] {
    const lowerQuery = query.toLowerCase();
    
    return Array.from(this.templates.values()).filter(template => {
      const nameMatch = template.name.toLowerCase().includes(lowerQuery);
      const descMatch = template.description.toLowerCase().includes(lowerQuery);
      const tagMatch = template.metadata.tags?.some(tag => 
        tag.toLowerCase().includes(lowerQuery)
      );
      
      return nameMatch || descMatch || tagMatch;
    });
  }

  /**
   * Validate template structure
   */
  validateTemplate(template: TemplateDefinition): ValidationResult {
    const errors: string[] = [];

    if (!template.id) errors.push('Template ID is required');
    if (!template.name) errors.push('Template name is required');
    if (!template.type) errors.push('Template type is required');
    if (!template.version) errors.push('Template version is required');
    if (!template.sections || template.sections.length === 0) {
      errors.push('Template must have at least one section');
    }

    // Validate section structure
    if (template.sections) {
      this.validateSections(template.sections, errors);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate sections recursively
   */
  private validateSections(sections: any[], errors: string[], path: string = ''): void {
    sections.forEach((section, index) => {
      const sectionPath = path ? `${path}.${section.id}` : section.id;

      if (!section.id) {
        errors.push(`Section at ${sectionPath} is missing ID`);
      }
      if (!section.title) {
        errors.push(`Section ${sectionPath} is missing title`);
      }
      if (section.order === undefined) {
        errors.push(`Section ${sectionPath} is missing order`);
      }
      if (section.mandatory === undefined) {
        errors.push(`Section ${sectionPath} is missing mandatory flag`);
      }

      if (section.subsections) {
        this.validateSections(section.subsections, errors, sectionPath);
      }
    });
  }
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
}
