/**
 * Template Engine
 * Core engine for template rendering, validation, and variable substitution
 */

import {
  TemplateDefinition,
  TemplateSection,
  RenderContext,
  RenderedDocument,
  RenderedSection,
  TOCEntry,
  ValidationResult,
  ValidationError,
  ValidationWarning,
  DocumentMetadata
} from './types';

export class TemplateEngine {
  /**
   * Render a template with the provided context
   */
  render(template: TemplateDefinition, context: RenderContext): RenderedDocument {
    const renderedSections = this.renderSections(template.sections, context);
    const tableOfContents = this.generateTableOfContents(renderedSections);
    const metadata = this.generateMetadata(template, renderedSections, context);

    return {
      templateId: template.id,
      templateVersion: template.version,
      content: renderedSections,
      tableOfContents,
      metadata,
      generatedAt: new Date()
    };
  }

  /**
   * Render template sections recursively
   */
  private renderSections(
    sections: TemplateSection[],
    context: RenderContext,
    parentId?: string
  ): RenderedSection[] {
    return sections.map(section => {
      const sectionId = parentId ? `${parentId}.${section.id}` : section.id;
      const content = this.renderSectionContent(section, context);
      
      const renderedSection: RenderedSection = {
        sectionId,
        title: section.title,
        content,
        order: section.order
      };

      if (section.subsections && section.subsections.length > 0) {
        renderedSection.subsections = this.renderSections(
          section.subsections,
          context,
          sectionId
        );
      }

      return renderedSection;
    });
  }

  /**
   * Render content for a single section
   */
  private renderSectionContent(section: TemplateSection, context: RenderContext): string {
    // Get content from context variables
    const sectionData = context.variables[section.id];
    
    if (!sectionData) {
      return section.placeholder || '';
    }

    // Handle different content types
    switch (section.contentType) {
      case 'text':
        return this.substituteVariables(String(sectionData), context.variables);
      
      case 'list':
        return this.renderList(sectionData);
      
      case 'table':
        return this.renderTable(sectionData);
      
      case 'diagram':
        return this.renderDiagram(sectionData);
      
      case 'mixed':
        return this.renderMixed(sectionData, context.variables);
      
      default:
        return String(sectionData);
    }
  }

  /**
   * Substitute variables in text content
   */
  private substituteVariables(text: string, variables: Record<string, any>): string {
    return text.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return variables[key] !== undefined ? String(variables[key]) : match;
    });
  }

  /**
   * Render list content
   */
  private renderList(data: any): string {
    if (Array.isArray(data)) {
      return data.map((item, index) => `${index + 1}. ${item}`).join('\n');
    }
    return String(data);
  }

  /**
   * Render table content
   */
  private renderTable(data: any): string {
    if (!Array.isArray(data) || data.length === 0) {
      return '';
    }

    const headers = Object.keys(data[0]);
    const headerRow = `| ${headers.join(' | ')} |`;
    const separatorRow = `| ${headers.map(() => '---').join(' | ')} |`;
    const dataRows = data.map(row => 
      `| ${headers.map(h => row[h] || '').join(' | ')} |`
    );

    return [headerRow, separatorRow, ...dataRows].join('\n');
  }

  /**
   * Render diagram content (Mermaid syntax)
   */
  private renderDiagram(data: any): string {
    if (typeof data === 'string') {
      return `\`\`\`mermaid\n${data}\n\`\`\``;
    }
    return '';
  }

  /**
   * Render mixed content
   */
  private renderMixed(data: any, variables: Record<string, any>): string {
    if (typeof data === 'string') {
      return this.substituteVariables(data, variables);
    }
    if (typeof data === 'object') {
      return JSON.stringify(data, null, 2);
    }
    return String(data);
  }

  /**
   * Generate table of contents from rendered sections
   */
  private generateTableOfContents(sections: RenderedSection[], level: number = 1): TOCEntry[] {
    const toc: TOCEntry[] = [];

    for (const section of sections) {
      toc.push({
        title: section.title,
        level,
        sectionId: section.sectionId
      });

      if (section.subsections) {
        toc.push(...this.generateTableOfContents(section.subsections, level + 1));
      }
    }

    return toc;
  }

  /**
   * Generate document metadata
   */
  private generateMetadata(
    template: TemplateDefinition,
    sections: RenderedSection[],
    context: RenderContext
  ): DocumentMetadata {
    const wordCount = this.calculateWordCount(sections);
    
    return {
      title: context.metadata?.title || `${template.name}`,
      documentType: template.type,
      version: '1.0.0',
      author: context.metadata?.author,
      createdDate: new Date(),
      lastModified: new Date(),
      status: 'draft',
      wordCount
    };
  }

  /**
   * Calculate total word count
   */
  private calculateWordCount(sections: RenderedSection[]): number {
    let count = 0;
    
    for (const section of sections) {
      count += section.content.split(/\s+/).length;
      if (section.subsections) {
        count += this.calculateWordCount(section.subsections);
      }
    }
    
    return count;
  }

  /**
   * Validate template content against section rules
   */
  validate(template: TemplateDefinition, context: RenderContext): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    this.validateSections(template.sections, context, errors, warnings);

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Validate sections recursively
   */
  private validateSections(
    sections: TemplateSection[],
    context: RenderContext,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    for (const section of sections) {
      const sectionData = context.variables[section.id];

      // Check mandatory sections
      if (section.mandatory && !sectionData) {
        errors.push({
          sectionId: section.id,
          field: 'content',
          message: `Section "${section.title}" is mandatory but missing`,
          rule: 'required'
        });
      }

      // Apply validation rules
      if (section.validationRules && sectionData) {
        for (const rule of section.validationRules) {
          const validationError = this.applyValidationRule(
            section,
            sectionData,
            rule
          );
          if (validationError) {
            errors.push(validationError);
          }
        }
      }

      // Validate subsections
      if (section.subsections) {
        this.validateSections(section.subsections, context, errors, warnings);
      }

      // Add warnings for optional but recommended sections
      if (!section.mandatory && !sectionData && section.description) {
        warnings.push({
          sectionId: section.id,
          message: `Optional section "${section.title}" is empty`,
          suggestion: section.description
        });
      }
    }
  }

  /**
   * Apply a single validation rule
   */
  private applyValidationRule(
    section: TemplateSection,
    data: any,
    rule: any
  ): ValidationError | null {
    const content = String(data);

    switch (rule.type) {
      case 'required':
        if (!content || content.trim().length === 0) {
          return {
            sectionId: section.id,
            field: 'content',
            message: rule.message,
            rule: 'required'
          };
        }
        break;

      case 'minLength':
        if (content.length < rule.value) {
          return {
            sectionId: section.id,
            field: 'content',
            message: rule.message,
            rule: 'minLength'
          };
        }
        break;

      case 'maxLength':
        if (content.length > rule.value) {
          return {
            sectionId: section.id,
            field: 'content',
            message: rule.message,
            rule: 'maxLength'
          };
        }
        break;

      case 'pattern':
        const regex = new RegExp(rule.value);
        if (!regex.test(content)) {
          return {
            sectionId: section.id,
            field: 'content',
            message: rule.message,
            rule: 'pattern'
          };
        }
        break;

      case 'custom':
        if (rule.validator && !rule.validator(content)) {
          return {
            sectionId: section.id,
            field: 'content',
            message: rule.message,
            rule: 'custom'
          };
        }
        break;
    }

    return null;
  }
}
