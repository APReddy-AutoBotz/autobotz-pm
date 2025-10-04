import type { 
  GeneratedDoc, 
  DocumentTemplate, 
  DocType, 
  DocumentSection,
  ExtractedTask,
  Risk 
} from './docSchemas';
import type { RoleContext } from './prompts';
import type { RawDocumentInput } from './parsing';
import type { ITemplateService } from './templateService';
import { getPromptTemplate, formatPrompt } from './prompts';
import { DocumentParser } from './parsing';

// Document generation input
export interface DocumentGenerationInput {
  type: DocType;
  title: string;
  notes: string;
  organizationId: string;
  projectId?: string;
  author?: string;
  templateId?: string;
  roleContext?: RoleContext;
  customPrompts?: Record<string, string>;
  extractTasks?: boolean;
  extractRisks?: boolean;
}

// Generation options
export interface GenerationOptions {
  useTemplate?: boolean;
  validateOutput?: boolean;
  maxRetries?: number;
  customSectionPrompts?: Record<string, string>;
}

// AI provider interface for document generation
export interface AIProvider {
  generateText(prompt: string, options?: {
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
  }): Promise<string>;
}

// Document generation result
export interface GenerationResult {
  success: boolean;
  document?: GeneratedDoc;
  errors?: string[];
  warnings?: string[];
  metadata?: {
    tokensUsed?: number;
    generationTime?: number;
    templateUsed?: string;
    aiProvider?: string;
  };
}

// Document generator class
export class DocumentGenerator {
  constructor(
    private aiProvider: AIProvider,
    private templateService: ITemplateService
  ) {}

  /**
   * Generate a document from input notes and context
   */
  async generateDocument(
    input: DocumentGenerationInput,
    options: GenerationOptions = {}
  ): Promise<GenerationResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Validate input
      if (!input.notes?.trim()) {
        return {
          success: false,
          errors: ['Notes are required for document generation']
        };
      }

      if (!input.organizationId?.trim()) {
        return {
          success: false,
          errors: ['Organization ID is required']
        };
      }

      // Get template if specified or use default
      let template: DocumentTemplate | null = null;
      if (options.useTemplate !== false) {
        if (input.templateId) {
          template = await this.templateService.getTemplate(input.templateId, input.organizationId);
          if (!template) {
            warnings.push(`Template ${input.templateId} not found, using default template`);
          }
        }
        
        if (!template) {
          template = await this.templateService.getDefaultTemplate(input.type, input.organizationId);
        }
      }

      // Generate document content using AI
      const generatedContent = await this.generateContentWithAI(input, template, options);
      
      if (!generatedContent.success) {
        return {
          success: false,
          errors: generatedContent.errors || ['Failed to generate document content']
        };
      }

      // Parse the generated content into structured document
      const rawInput: RawDocumentInput = {
        type: input.type,
        title: input.title,
        content: generatedContent.content!,
        organizationId: input.organizationId,
        ...(input.author && { author: input.author }),
        ...(input.projectId && { projectId: input.projectId })
      };

      const parseResult = DocumentParser.parseDocument(rawInput, {
        validateSections: options.validateOutput !== false,
        extractTasks: input.extractTasks !== false,
        extractRisks: input.extractRisks !== false
      });

      if (!parseResult.success) {
        return {
          success: false,
          errors: parseResult.errors || ['Failed to parse generated content']
        };
      }

      // Apply template styling if available
      let finalDocument = parseResult.data!;
      if (template) {
        finalDocument = await this.applyTemplate(finalDocument, template);
      }

      // Add generation metadata
      const generationTime = Date.now() - startTime;
      
      return {
        success: true,
        document: finalDocument,
        warnings: [...warnings, ...(parseResult.warnings || [])],
        metadata: {
          generationTime,
          ...(template?.id && { templateUsed: template.id }),
          aiProvider: 'configured-provider',
          ...(generatedContent.tokensUsed && { tokensUsed: generatedContent.tokensUsed })
        }
      };

    } catch (error) {
      return {
        success: false,
        errors: [`Document generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Generate document content using AI provider
   */
  private async generateContentWithAI(
    input: DocumentGenerationInput,
    template: DocumentTemplate | null,
    options: GenerationOptions
  ): Promise<{ success: boolean; content?: string; errors?: string[]; tokensUsed?: number }> {
    try {
      // Get appropriate prompt template
      const promptTemplate = getPromptTemplate(input.type, input.roleContext);
      
      // Prepare variables for prompt formatting
      const variables: Record<string, string> = {
        NOTES: input.notes,
        PROJECT_NAME: input.title,
        STAKEHOLDERS: 'To be defined',
        TIMELINE: 'To be defined',
        BUDGET: 'To be defined',
        PROCESS_NAME: input.title,
        PROCESS_OWNER: input.author || 'To be defined',
        PAIN_POINTS: 'See notes for details',
        PRODUCT_NAME: input.title,
        TARGET_USERS: 'To be defined',
        MARKET_OPPORTUNITY: 'To be defined',
        BUSINESS_GOALS: 'To be defined',
        DOMAIN_CONTEXT: input.roleContext?.domain ? 
          `Consider the specific context of the ${input.roleContext.domain} domain when generating this document.` : ''
      };

      // Format the user prompt
      const userPrompt = formatPrompt(promptTemplate.userPromptTemplate, variables);
      
      // Add template-specific instructions if template is available
      let enhancedPrompt = userPrompt;
      if (template) {
        enhancedPrompt += this.generateTemplateInstructions(template);
      }

      // Generate content using AI provider
      const generatedText = await this.aiProvider.generateText(enhancedPrompt, {
        systemPrompt: promptTemplate.systemPrompt,
        temperature: 0.7,
        maxTokens: 4000
      });

      // Post-process the generated content
      const processedContent = this.postProcessContent(generatedText, input.type, template);

      return {
        success: true,
        content: processedContent,
        tokensUsed: this.estimateTokens(userPrompt + generatedText)
      };

    } catch (error) {
      return {
        success: false,
        errors: [`AI generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Generate template-specific instructions for AI
   */
  private generateTemplateInstructions(template: DocumentTemplate): string {
    let instructions = '\n\n**Template Instructions:**\n';
    instructions += `Use the following template structure for the ${template.type} document:\n\n`;

    template.structure.sections
      .sort((a, b) => a.order - b.order)
      .forEach(section => {
        instructions += `## ${section.title}\n`;
        if (section.placeholder) {
          instructions += `${section.placeholder}\n`;
        }
        if (section.aiPrompt) {
          instructions += `AI Guidance: ${section.aiPrompt}\n`;
        }
        instructions += '\n';
      });

    return instructions;
  }

  /**
   * Post-process generated content based on document type
   */
  private postProcessContent(content: string, type: DocType, template: DocumentTemplate | null): string {
    let processed = content;

    // Add document type-specific formatting
    switch (type) {
      case 'BRD':
        processed = this.formatBRDContent(processed);
        break;
      case 'PDD':
        processed = this.formatPDDContent(processed);
        break;
      case 'PRD':
        processed = this.formatPRDContent(processed);
        break;
    }

    // Apply template-specific formatting if available
    if (template) {
      processed = this.applyTemplateFormatting(processed, template);
    }

    return processed;
  }

  /**
   * Format BRD-specific content
   */
  private formatBRDContent(content: string): string {
    // Ensure proper BRD structure and formatting
    let formatted = content;

    // Add MoSCoW prioritization if not present
    if (!formatted.includes('Must Have') && !formatted.includes('Should Have')) {
      formatted = formatted.replace(
        /(?:Requirements?|Functional Requirements?):/gi,
        'Requirements (MoSCoW Prioritization):\n\n**Must Have:**'
      );
    }

    // Ensure business value is emphasized
    formatted = formatted.replace(
      /(?:Business Value|Value|Benefits?):\s*(.+)/gi,
      '**Business Value:** $1'
    );

    return formatted;
  }

  /**
   * Format PDD-specific content
   */
  private formatPDDContent(content: string): string {
    // Ensure proper process flow formatting
    let formatted = content;

    // Add process flow indicators
    formatted = formatted.replace(
      /(?:Current Process|As-Is Process):/gi,
      '## Current State (As-Is) Process\n\n**Process Flow:**'
    );

    formatted = formatted.replace(
      /(?:Future Process|To-Be Process|Improved Process):/gi,
      '## Future State (To-Be) Process\n\n**Optimized Process Flow:**'
    );

    return formatted;
  }

  /**
   * Format PRD-specific content
   */
  private formatPRDContent(content: string): string {
    // Ensure proper user story formatting
    let formatted = content;

    // Format user stories
    formatted = formatted.replace(
      /(?:User Story|Story):\s*(.+)/gi,
      '**User Story:** As a [user], I want [goal] so that [benefit]\n\n$1'
    );

    // Add acceptance criteria formatting
    formatted = formatted.replace(
      /(?:Acceptance Criteria|AC):/gi,
      '**Acceptance Criteria:**\n- Given [context]\n- When [action]\n- Then [outcome]'
    );

    return formatted;
  }

  /**
   * Apply template-specific formatting
   */
  private applyTemplateFormatting(content: string, template: DocumentTemplate): string {
    let formatted = content;

    // Add branding elements if specified
    if (template.styling.branding.companyName) {
      formatted = `# ${template.styling.branding.companyName}\n\n${formatted}`;
    }

    if (template.styling.branding.header) {
      formatted = `${template.styling.branding.header}\n\n${formatted}`;
    }

    if (template.styling.branding.footer) {
      formatted = `${formatted}\n\n---\n${template.styling.branding.footer}`;
    }

    return formatted;
  }

  /**
   * Apply template structure to generated document
   */
  private async applyTemplate(document: GeneratedDoc, template: DocumentTemplate): Promise<GeneratedDoc> {
    // This would apply template-specific styling and structure
    // For now, we'll just return the document as-is since meta doesn't have templateId field
    return document;
  }

  /**
   * Estimate token usage (simple heuristic)
   */
  private estimateTokens(text: string): number {
    // Rough estimate: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  /**
   * Generate document with specific section focus
   */
  async generateSection(
    sectionId: string,
    input: DocumentGenerationInput,
    template?: DocumentTemplate
  ): Promise<{ success: boolean; section?: DocumentSection; errors?: string[] }> {
    try {
      const promptTemplate = getPromptTemplate(input.type, input.roleContext);
      const sectionPrompt = promptTemplate.sectionPrompts[sectionId];
      
      if (!sectionPrompt) {
        return {
          success: false,
          errors: [`No prompt found for section: ${sectionId}`]
        };
      }

      const fullPrompt = `${sectionPrompt}\n\nBased on these notes: ${input.notes}`;
      
      const generatedText = await this.aiProvider.generateText(fullPrompt, {
        systemPrompt: promptTemplate.systemPrompt,
        temperature: 0.7,
        maxTokens: 1000
      });

      const section: DocumentSection = {
        id: sectionId,
        title: this.getSectionTitle(sectionId, template),
        body: generatedText.trim()
      };

      return {
        success: true,
        section
      };

    } catch (error) {
      return {
        success: false,
        errors: [`Section generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  /**
   * Get section title from template or default
   */
  private getSectionTitle(sectionId: string, template?: DocumentTemplate): string {
    if (template) {
      const section = template.structure.sections.find(s => s.id === sectionId);
      if (section) {
        return section.title;
      }
    }

    // Default titles
    const defaultTitles: Record<string, string> = {
      'executive-summary': 'Executive Summary',
      'business-objectives': 'Business Objectives',
      'scope-boundaries': 'Scope and Boundaries',
      'requirements': 'Requirements',
      'process-overview': 'Process Overview',
      'current-state': 'Current State',
      'future-state': 'Future State',
      'product-overview': 'Product Overview',
      'user-stories': 'User Stories',
      'success-metrics': 'Success Metrics'
    };

    return defaultTitles[sectionId] || sectionId.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Extract tasks from generated document using AI
   */
  async extractTasks(document: GeneratedDoc, roleContext?: RoleContext): Promise<ExtractedTask[]> {
    try {
      const promptTemplate = getPromptTemplate(document.type, roleContext);
      const extractionPrompt = promptTemplate.extractionPrompts.tasks;
      
      const documentText = document.sections.map(s => `${s.title}\n${s.body}`).join('\n\n');
      const fullPrompt = `${extractionPrompt}\n\nDocument content:\n${documentText}`;
      
      const tasksText = await this.aiProvider.generateText(fullPrompt, {
        temperature: 0.3,
        maxTokens: 1500
      });

      // Parse the AI response into structured tasks
      return this.parseTasksFromText(tasksText);

    } catch (error) {
      console.error('Task extraction failed:', error);
      return [];
    }
  }

  /**
   * Extract risks from generated document using AI
   */
  async extractRisks(document: GeneratedDoc, roleContext?: RoleContext): Promise<Risk[]> {
    try {
      const promptTemplate = getPromptTemplate(document.type, roleContext);
      const extractionPrompt = promptTemplate.extractionPrompts.risks;
      
      const documentText = document.sections.map(s => `${s.title}\n${s.body}`).join('\n\n');
      const fullPrompt = `${extractionPrompt}\n\nDocument content:\n${documentText}`;
      
      const risksText = await this.aiProvider.generateText(fullPrompt, {
        temperature: 0.3,
        maxTokens: 1500
      });

      // Parse the AI response into structured risks
      return this.parseRisksFromText(risksText);

    } catch (error) {
      console.error('Risk extraction failed:', error);
      return [];
    }
  }

  // Helper methods for parsing AI responses
  private parseTasksFromText(text: string): ExtractedTask[] {
    const tasks: ExtractedTask[] = [];
    const lines = text.split('\n').filter(line => line.trim());
    
    let currentTask: Partial<ExtractedTask> | null = null;
    
    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed.startsWith('**') && trimmed.includes('**')) {
        // Save previous task
        if (currentTask && currentTask.title && currentTask.description) {
          tasks.push(currentTask as ExtractedTask);
        }
        
        // Start new task
        const title = trimmed.replace(/\*\*/g, '').replace(/^\d+\.\s*/, '');
        currentTask = {
          title,
          description: '',
          priority: 'medium'
        };
      } else if (currentTask && trimmed) {
        // Add to current task description
        currentTask.description += (currentTask.description ? ' ' : '') + trimmed;
        
        // Extract priority and effort from description
        if (trimmed.toLowerCase().includes('high priority')) {
          currentTask.priority = 'high';
        } else if (trimmed.toLowerCase().includes('low priority')) {
          currentTask.priority = 'low';
        }
        
        const hoursMatch = trimmed.match(/(\d+)\s*hours?/i);
        if (hoursMatch && hoursMatch[1]) {
          currentTask.estimatedHours = parseInt(hoursMatch[1]);
        }
      }
    }
    
    // Add the last task
    if (currentTask && currentTask.title && currentTask.description) {
      tasks.push(currentTask as ExtractedTask);
    }
    
    return tasks;
  }

  private parseRisksFromText(text: string): Risk[] {
    const risks: Risk[] = [];
    const lines = text.split('\n').filter(line => line.trim());
    
    let currentRisk: Partial<Risk> | null = null;
    
    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed.startsWith('**') && trimmed.includes('**')) {
        // Save previous risk
        if (currentRisk && currentRisk.description && currentRisk.mitigation) {
          risks.push(currentRisk as Risk);
        }
        
        // Start new risk
        const description = trimmed.replace(/\*\*/g, '').replace(/^\d+\.\s*/, '');
        currentRisk = {
          description,
          impact: 'medium',
          mitigation: ''
        };
      } else if (currentRisk && trimmed) {
        // Look for mitigation
        if (trimmed.toLowerCase().includes('mitigation') || trimmed.toLowerCase().includes('solution')) {
          currentRisk.mitigation = trimmed.replace(/^.*?mitigation:?\s*/i, '').replace(/^.*?solution:?\s*/i, '');
        }
        
        // Extract impact level
        if (trimmed.toLowerCase().includes('high impact')) {
          currentRisk.impact = 'high';
        } else if (trimmed.toLowerCase().includes('low impact')) {
          currentRisk.impact = 'low';
        }
      }
    }
    
    // Add the last risk
    if (currentRisk && currentRisk.description && currentRisk.mitigation) {
      risks.push(currentRisk as Risk);
    }
    
    return risks;
  }
}