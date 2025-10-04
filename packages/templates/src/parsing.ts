import { z } from 'zod';
import type { 
  GeneratedDoc, 
  DocumentTemplate, 
  DocType,
  ExtractedTask,
  Risk,
  DocumentSection
} from './docSchemas';
import {
  GeneratedDocSchema,
  DocumentTemplateSchema
} from './docSchemas';

// Parsing result interface
export interface ParseResult<T> {
  success: boolean;
  data?: T;
  errors?: string[];
  warnings?: string[];
}

// Document parsing options
export interface ParseOptions {
  strict?: boolean;
  validateSections?: boolean;
  extractTasks?: boolean;
  extractRisks?: boolean;
  maxSections?: number;
}

// Raw document input for parsing
export interface RawDocumentInput {
  type: DocType;
  title: string;
  content: string;
  metadata?: Record<string, any>;
  organizationId: string;
  author?: string;
  projectId?: string;
}

// Document parser class
export class DocumentParser {
  private static readonly DEFAULT_OPTIONS: ParseOptions = {
    strict: false,
    validateSections: true,
    extractTasks: true,
    extractRisks: true,
    maxSections: 50
  };

  /**
   * Parse raw document content into a structured GeneratedDoc
   */
  static parseDocument(input: RawDocumentInput, options: ParseOptions = {}): ParseResult<GeneratedDoc> {
    const opts = { ...this.DEFAULT_OPTIONS, ...options };
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Basic validation
      if (!input.title?.trim()) {
        errors.push('Document title is required');
      }

      if (!input.content?.trim()) {
        errors.push('Document content is required');
      }

      if (!input.organizationId?.trim()) {
        errors.push('Organization ID is required');
      }

      if (errors.length > 0) {
        return { success: false, errors };
      }

      // Parse sections from content
      const sections = this.parseSections(input.content, opts);
      
      if (sections.length === 0) {
        warnings.push('No sections found in document content');
      }

      if (opts.maxSections && sections.length > opts.maxSections) {
        warnings.push(`Document has ${sections.length} sections, which exceeds the recommended maximum of ${opts.maxSections}`);
      }

      // Extract tasks and risks if requested
      const extractedTasks = opts.extractTasks ? this.extractTasks(input.content) : undefined;
      const risks = opts.extractRisks ? this.extractRisks(input.content) : undefined;

      // Build the document
      const doc: GeneratedDoc = {
        type: input.type,
        title: input.title.trim(),
        meta: {
          organizationId: input.organizationId,
          createdAt: new Date().toISOString(),
          version: '1.0.0',
          ...(input.author && { author: input.author }),
          ...(input.projectId && { projectId: input.projectId }),
          status: 'draft'
        },
        sections,
        ...(extractedTasks && { extractedTasks }),
        ...(risks && { risks }),
        acceptanceCriteria: this.extractAcceptanceCriteria(input.content)
      };

      // Validate the final document
      if (opts.validateSections) {
        const validationResult = this.validateDocument(doc, opts.strict);
        if (!validationResult.success) {
          return {
            success: false,
            errors: validationResult.errors,
            warnings: [...warnings, ...(validationResult.warnings || [])]
          };
        }
      }

      return {
        success: true,
        data: doc,
        warnings: warnings.length > 0 ? warnings : undefined
      };

    } catch (error) {
      return {
        success: false,
        errors: [`Parsing failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Parse sections from document content
   */
  private static parseSections(content: string, options: ParseOptions): DocumentSection[] {
    const sections: DocumentSection[] = [];
    
    // Split content by headers (# ## ###)
    const headerRegex = /^(#{1,6})\s+(.+)$/gm;
    const parts = content.split(headerRegex);
    
    let currentSection: Partial<DocumentSection> | null = null;
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]?.trim();
      if (!part) continue;
      
      // Check if this is a header level indicator
      if (/^#{1,6}$/.test(part)) {
        // Save previous section if exists
        if (currentSection && currentSection.title && currentSection.body) {
          sections.push({
            id: this.generateSectionId(currentSection.title),
            title: currentSection.title,
            body: currentSection.body,
            ...(currentSection.bullets && currentSection.bullets.length > 0 && { bullets: currentSection.bullets }),
            ...(currentSection.tables && currentSection.tables.length > 0 && { tables: currentSection.tables })
          });
        }
        
        // Start new section with next part as title
        const title = parts[i + 1]?.trim();
        if (title) {
          currentSection = {
            title,
            body: '',
            bullets: [],
            tables: []
          };
          i++; // Skip the title part
        }
      } else if (currentSection) {
        // Add content to current section
        const processedContent = this.processContent(part);
        currentSection.body += (currentSection.body ? '\n\n' : '') + processedContent.text;
        
        if (processedContent.bullets.length > 0) {
          currentSection.bullets = [...(currentSection.bullets || []), ...processedContent.bullets];
        }
        
        if (processedContent.tables.length > 0) {
          currentSection.tables = [...(currentSection.tables || []), ...processedContent.tables];
        }
      }
    }
    
    // Add the last section
    if (currentSection && currentSection.title && currentSection.body) {
      sections.push({
        id: this.generateSectionId(currentSection.title),
        title: currentSection.title,
        body: currentSection.body,
        ...(currentSection.bullets && currentSection.bullets.length > 0 && { bullets: currentSection.bullets }),
        ...(currentSection.tables && currentSection.tables.length > 0 && { tables: currentSection.tables })
      });
    }
    
    // If no sections found, create a single section with all content
    if (sections.length === 0 && content.trim()) {
      const processedContent = this.processContent(content);
      sections.push({
        id: 'main-content',
        title: 'Main Content',
        body: processedContent.text,
        bullets: processedContent.bullets,
        tables: processedContent.tables
      });
    }
    
    return sections;
  }

  /**
   * Process content to extract bullets and tables
   */
  private static processContent(content: string): {
    text: string;
    bullets: string[];
    tables: Array<{ headers: string[]; rows: string[][] }>;
  } {
    const bullets: string[] = [];
    const tables: Array<{ headers: string[]; rows: string[][] }> = [];
    let processedText = content;

    // Extract bullet points
    const bulletRegex = /^[\s]*[-*+]\s+(.+)$/gm;
    let bulletMatch;
    while ((bulletMatch = bulletRegex.exec(content)) !== null) {
      if (bulletMatch[1]) {
        bullets.push(bulletMatch[1].trim());
      }
    }

    // Extract tables (simple markdown tables)
    const tableRegex = /^\|(.+)\|$/gm;
    const tableLines: string[] = [];
    let tableMatch;
    while ((tableMatch = tableRegex.exec(content)) !== null) {
      if (tableMatch[1]) {
        tableLines.push(tableMatch[1]);
      }
    }

    if (tableLines.length > 1 && tableLines[0]) {
      const headers = tableLines[0].split('|').map(h => h.trim()).filter(h => h);
      const rows: string[][] = [];
      
      for (let i = 2; i < tableLines.length; i++) { // Skip separator line
        const line = tableLines[i];
        if (line) {
          const row = line.split('|').map(c => c.trim()).filter(c => c);
          if (row.length > 0) {
            rows.push(row);
          }
        }
      }
      
      if (headers.length > 0 && rows.length > 0) {
        tables.push({ headers, rows });
      }
    }

    return { text: processedText, bullets, tables };
  }

  /**
   * Extract tasks from document content
   */
  private static extractTasks(content: string): ExtractedTask[] {
    const tasks: ExtractedTask[] = [];
    
    // Look for task-like patterns
    const taskPatterns = [
      /(?:task|todo|action item|deliverable):\s*(.+)/gi,
      /^[\s]*[-*+]\s*(?:implement|create|develop|build|design)\s+(.+)/gmi,
      /(?:must|should|need to)\s+(implement|create|develop|build|design)\s+(.+)/gi
    ];

    taskPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const description = match[1] || match[2];
        if (description && description.length > 10) {
          tasks.push({
            title: this.generateTaskTitle(description),
            description: description.trim(),
            priority: this.inferPriority(description),
            estimatedHours: this.estimateEffort(description)
          });
        }
      }
    });

    return tasks;
  }

  /**
   * Extract risks from document content
   */
  private static extractRisks(content: string): Risk[] {
    const risks: Risk[] = [];
    
    // Look for risk-like patterns
    const riskPatterns = [
      /(?:risk|concern|issue|challenge):\s*(.+)/gi,
      /(?:potential|possible)\s+(?:risk|issue|problem)\s*:?\s*(.+)/gi,
      /(?:if|unless|without)\s+(.+?),?\s+(?:then|we|it)\s+(?:may|might|could|will)\s+(.+)/gi
    ];

    riskPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const description = match[1] || `${match[1]} - ${match[2]}`;
        if (description && description.length > 10) {
          risks.push({
            description: description.trim(),
            impact: this.inferImpact(description),
            mitigation: this.generateMitigation(description)
          });
        }
      }
    });

    return risks;
  }

  /**
   * Extract acceptance criteria from document content
   */
  private static extractAcceptanceCriteria(content: string): string[] {
    const criteria: string[] = [];
    
    const criteriaPatterns = [
      /(?:acceptance criteria|success criteria|definition of done):\s*(.+)/gi,
      /(?:given|when|then)\s+(.+)/gi,
      /(?:the system|user|application)\s+(?:must|should|shall)\s+(.+)/gi
    ];

    criteriaPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const criterion = match[1];
        if (criterion && criterion.length > 5) {
          criteria.push(criterion.trim());
        }
      }
    });

    return criteria;
  }

  /**
   * Validate a parsed document
   */
  static validateDocument(doc: GeneratedDoc, strict: boolean = false): ParseResult<GeneratedDoc> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Use Zod schema validation
      GeneratedDocSchema.parse(doc);
      
      // Additional business logic validation
      if (doc.sections.length === 0) {
        if (strict) {
          errors.push('Document must have at least one section');
        } else {
          warnings.push('Document has no sections');
        }
      }

      // Validate section content
      doc.sections.forEach((section, index) => {
        if (!section.body?.trim()) {
          if (strict) {
            errors.push(`Section ${index + 1} (${section.title}) has no content`);
          } else {
            warnings.push(`Section ${index + 1} (${section.title}) has no content`);
          }
        }

        if (section.body && section.body.length > 10000) {
          warnings.push(`Section ${index + 1} (${section.title}) is very long (${section.body.length} characters)`);
        }
      });

      return {
        success: errors.length === 0,
        data: doc,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined
      };

    } catch (error) {
      if (error instanceof z.ZodError) {
        const zodErrors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
        return {
          success: false,
          errors: zodErrors
        };
      }

      return {
        success: false,
        errors: [`Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Validate a document template
   */
  static validateTemplate(template: DocumentTemplate): ParseResult<DocumentTemplate> {
    try {
      DocumentTemplateSchema.parse(template);
      
      const warnings: string[] = [];
      
      // Additional validation
      if (template.structure.sections.length === 0) {
        return {
          success: false,
          errors: ['Template must have at least one section']
        };
      }

      // Check for duplicate section IDs
      const sectionIds = template.structure.sections.map(s => s.id);
      const duplicates = sectionIds.filter((id, index) => sectionIds.indexOf(id) !== index);
      if (duplicates.length > 0) {
        return {
          success: false,
          errors: [`Duplicate section IDs found: ${duplicates.join(', ')}`]
        };
      }

      return {
        success: true,
        data: template,
        warnings: warnings.length > 0 ? warnings : undefined
      };

    } catch (error) {
      if (error instanceof z.ZodError) {
        const zodErrors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
        return {
          success: false,
          errors: zodErrors
        };
      }

      return {
        success: false,
        errors: [`Template validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  // Helper methods
  private static generateSectionId(title: string): string {
    return title.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 50);
  }

  private static generateTaskTitle(description: string): string {
    const words = description.split(' ').slice(0, 8);
    return words.join(' ').replace(/[^\w\s]/g, '').trim();
  }

  private static inferPriority(text: string): 'low' | 'medium' | 'high' {
    const highPriorityWords = ['critical', 'urgent', 'must', 'required', 'essential'];
    const lowPriorityWords = ['nice', 'optional', 'could', 'might', 'consider'];
    
    const lowerText = text.toLowerCase();
    
    if (highPriorityWords.some(word => lowerText.includes(word))) {
      return 'high';
    }
    
    if (lowPriorityWords.some(word => lowerText.includes(word))) {
      return 'low';
    }
    
    return 'medium';
  }

  private static inferImpact(text: string): 'low' | 'medium' | 'high' {
    const highImpactWords = ['critical', 'severe', 'major', 'significant', 'catastrophic'];
    const lowImpactWords = ['minor', 'small', 'negligible', 'minimal'];
    
    const lowerText = text.toLowerCase();
    
    if (highImpactWords.some(word => lowerText.includes(word))) {
      return 'high';
    }
    
    if (lowImpactWords.some(word => lowerText.includes(word))) {
      return 'low';
    }
    
    return 'medium';
  }

  private static estimateEffort(description: string): number {
    // Simple heuristic based on description length and complexity
    const words = description.split(' ').length;
    const complexityWords = ['implement', 'develop', 'design', 'integrate', 'test'];
    const hasComplexity = complexityWords.some(word => description.toLowerCase().includes(word));
    
    let baseHours = Math.min(Math.max(words / 10, 1), 40);
    
    if (hasComplexity) {
      baseHours *= 1.5;
    }
    
    return Math.round(baseHours);
  }

  private static generateMitigation(riskDescription: string): string {
    // Simple mitigation suggestions based on risk type
    const lowerRisk = riskDescription.toLowerCase();
    
    if (lowerRisk.includes('timeline') || lowerRisk.includes('schedule')) {
      return 'Add buffer time to project schedule and identify critical path dependencies';
    }
    
    if (lowerRisk.includes('resource') || lowerRisk.includes('staff')) {
      return 'Identify backup resources and cross-train team members';
    }
    
    if (lowerRisk.includes('technical') || lowerRisk.includes('technology')) {
      return 'Conduct proof of concept and technical feasibility assessment';
    }
    
    if (lowerRisk.includes('stakeholder') || lowerRisk.includes('approval')) {
      return 'Establish clear communication plan and regular stakeholder reviews';
    }
    
    return 'Monitor risk indicators and develop contingency plans';
  }
}