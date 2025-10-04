// Unified LLM Provider for Meeting Document Generator
// Leverages existing BYOK system with specialized meeting document functionality

import { BaseAIProvider, AIResponse, RequestOptions } from './base-provider.js';
import type { 
  AIProviderConfig,
  RequirementExtractionResult,
  GeneratedDocument,
  PolishedDocument,
  ProcessFlowSet,
  QualityValidationResult,
  IdentifiedStakeholder,
  TraceabilityEntry,
  DocumentDraft,
  ExtractedRequirement,
  SourceContent,
  RequirementExtractionOptions,
  DocumentGenerationOptions,
  PolishingOptions,
  FlowGenerationOptions,
  StakeholderExtractionOptions,
  TraceabilityOptions,
  TokenUsage,
  AIProviderType
} from '../types.js';
import type { DocumentType } from '@autobotz-pm/types/meeting-document-generator';
import { makeLLM, type LLMConfig, type LLM } from '../../../ai/providers/llm.js';
import { RateLimiter } from '../rate-limiter.js';
import { CostTracker } from '../cost-tracker.js';
import { logger } from '../../../lib/logger.js';

/**
 * Unified LLM Provider that leverages the existing BYOK system
 * Provides specialized functionality for meeting document generation
 */
export class UnifiedLLMProvider extends BaseAIProvider {
  private llm: LLM;

  constructor(
    config: AIProviderConfig,
    rateLimiter?: RateLimiter,
    costTracker?: CostTracker
  ) {
    super(config, rateLimiter, costTracker);
    
    // Convert our config to BYOK LLM config
    const llmConfig: LLMConfig = {
      provider: this.mapProviderType(config.provider),
      apiKey: config.apiKey,
      model: config.model,
      baseUrl: config.baseUrl,
      orgId: config.orgId,
      azureDeployment: config.provider === 'azure-openai' ? config.model : undefined,
      temperature: config.temperature,
      maxTokens: config.maxTokens
    };

    this.llm = makeLLM(llmConfig);
  }

  protected async makeRequest(
    prompt: string,
    systemPrompt?: string,
    options: RequestOptions = {}
  ): Promise<AIResponse> {
    try {
      const response = await this.llm.complete(prompt, {
        systemPrompt,
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        stream: options.stream
      });

      return {
        content: response.content,
        tokenUsage: {
          promptTokens: response.usage.promptTokens,
          completionTokens: response.usage.completionTokens,
          totalTokens: response.usage.totalTokens
        },
        model: response.model,
        finishReason: response.finishReason
      };
    } catch (error) {
      logger.error('LLM request failed:', error);
      throw error;
    }
  }

  protected estimateTokens(text: string): number {
    // Rough estimation: ~4 characters per token for English text
    return Math.ceil(text.length / 4);
  }

  protected getProviderType(): AIProviderType {
    return this.config.provider;
  }

  // ============================================================================
  // Prompt Building Methods
  // ============================================================================

  protected buildRequirementExtractionSystemPrompt(
    documentType: DocumentType,
    options: RequirementExtractionOptions
  ): string {
    const basePrompt = `You are an expert business analyst specializing in requirement extraction from meeting transcripts and documents.

Your task is to extract structured requirements for ${documentType} documents with high accuracy and confidence.

Extract the following information:
- Functional requirements (what the system should do)
- Non-functional requirements (performance, security, usability)
- Business rules and constraints
- User stories with acceptance criteria
- Stakeholder roles and responsibilities
- Key decisions and assumptions

Format your response as a JSON object with this structure:
{
  "requirements": [
    {
      "id": "REQ-001",
      "title": "Brief requirement title",
      "description": "Detailed requirement description",
      "type": "FUNCTIONAL|NON_FUNCTIONAL|BUSINESS_RULE|USER_STORY",
      "category": "SCOPE|STAKEHOLDER|CONSTRAINT|ASSUMPTION|RISK|KPI",
      "priority": "LOW|MEDIUM|HIGH|CRITICAL",
      "confidence": 0.95,
      "acceptanceCriteria": ["Given X when Y then Z"]
    }
  ],
  "stakeholders": [
    {
      "name": "Stakeholder Name",
      "role": "Business Analyst",
      "confidence": 0.9,
      "mentions": 5
    }
  ],
  "traceabilityMatrix": [
    {
      "requirementId": "REQ-001",
      "sourceType": "TRANSCRIPT",
      "sourceId": "transcript-123",
      "linkType": "DERIVES_FROM",
      "confidence": 0.9
    }
  ],
  "ambiguities": [
    {
      "type": "CONTRADICTION|MISSING_INFO|UNCLEAR_REQUIREMENT",
      "description": "Description of the ambiguity",
      "affectedRequirements": ["REQ-001"],
      "suggestions": ["Suggestion for resolution"]
    }
  ],
  "confidence": 0.85
}`;

    if (options.confidenceThreshold) {
      return basePrompt + `\n\nOnly include requirements with confidence >= ${options.confidenceThreshold}`;
    }

    return basePrompt;
  }

  protected buildRequirementExtractionPrompt(
    content: string,
    documentType: DocumentType,
    options: RequirementExtractionOptions
  ): string {
    let prompt = `Extract requirements for a ${documentType} document from the following content:\n\n${content}`;

    if (options.documentTypes && options.documentTypes.length > 0) {
      prompt += `\n\nFocus on requirements relevant to: ${options.documentTypes.join(', ')}`;
    }

    if (options.customPrompts && options.customPrompts[documentType]) {
      prompt += `\n\nAdditional instructions: ${options.customPrompts[documentType]}`;
    }

    return prompt;
  }

  protected buildDocumentGenerationSystemPrompt(
    documentType: DocumentType,
    options: DocumentGenerationOptions
  ): string {
    const documentSpecs = {
      BRD: 'Business Requirements Document with executive summary, business objectives, stakeholder analysis, functional requirements, and success criteria',
      PRD: 'Product Requirements Document with product overview, user personas, feature specifications, user stories, and acceptance criteria',
      PDD: 'Process Definition Document with current state analysis, process flows, improvement opportunities, and implementation roadmap',
      SDD: 'Solution Design Document with technical architecture, system components, integration points, and implementation details',
      ADLC: 'Application Development Lifecycle Document with development phases, deliverables, quality gates, and project timeline'
    };

    let prompt = `You are an expert technical writer specializing in ${documentSpecs[documentType]}.

Create a professional, comprehensive ${documentType} document with the following structure:
- Executive Summary (if requested)
- Clear section hierarchy
- Professional formatting
- Proper citations and references
- Consistent terminology

Return a JSON object with this structure:
{
  "title": "Document Title",
  "sections": [
    {
      "id": "section-1",
      "title": "Section Title",
      "content": "Section content with proper formatting",
      "order": 1,
      "citations": [
        {
          "sourceType": "TRANSCRIPT",
          "sourceId": "source-id",
          "textSpan": "relevant text",
          "confidence": 0.9
        }
      ],
      "confidence": 0.9,
      "wordCount": 250
    }
  ],
  "metadata": {
    "author": "AI Assistant",
    "createdAt": "${new Date().toISOString()}",
    "documentType": "${documentType}",
    "version": "1.0",
    "processingTime": 0,
    "aiModel": "${this.config.model}",
    "confidence": 0.85
  },
  "citations": [],
  "confidence": 0.85,
  "processingTime": 0
}`;

    if (options.includeExecutiveSummary) {
      prompt += '\n\nInclude a comprehensive executive summary as the first section.';
    }

    if (options.branding) {
      prompt += `\n\nApply branding: Company: ${options.branding.companyName || 'N/A'}`;
    }

    return prompt;
  }

  protected buildDocumentGenerationPrompt(
    requirements: ExtractedRequirement[],
    documentType: DocumentType,
    templateStructure: any,
    options: DocumentGenerationOptions
  ): string {
    const requirementsText = requirements.map(req => 
      `${req.type}: ${req.title}\n${req.description}\nPriority: ${req.priority}\nCategory: ${req.category}`
    ).join('\n\n');

    let prompt = `Generate a ${documentType} document based on these requirements:\n\n${requirementsText}`;

    if (templateStructure) {
      prompt += `\n\nFollow this template structure:\n${JSON.stringify(templateStructure, null, 2)}`;
    }

    if (options.confidenceThreshold) {
      prompt += `\n\nOnly include content with confidence >= ${options.confidenceThreshold}`;
    }

    return prompt;
  }

  protected buildPolishingSystemPrompt(options: PolishingOptions): string {
    const focusAreas = options.focusAreas || ['CLARITY', 'CONSISTENCY', 'COMPLETENESS'];
    
    return `You are an expert technical editor specializing in document polishing and quality improvement.

Focus on these areas: ${focusAreas.join(', ')}

Improve the document by:
- Enhancing clarity and readability
- Ensuring consistency in terminology and formatting
- Checking completeness of information
- Improving structure and flow
- Correcting grammar and style issues

Return a JSON object with this structure:
{
  "documentId": "document-id",
  "content": "polished content",
  "sections": [/* polished sections */],
  "improvements": [
    {
      "type": "CLARITY|STRUCTURE|CONTENT|FORMATTING",
      "description": "What was improved",
      "before": "original text",
      "after": "improved text",
      "confidence": 0.9
    }
  ],
  "qualityScore": 0.92,
  "processingTime": 0
}`;
  }

  protected buildPolishingPrompt(draft: DocumentDraft, options: PolishingOptions): string {
    let prompt = `Polish this document draft:\n\n${draft.content}`;

    if (draft.issues && draft.issues.length > 0) {
      prompt += `\n\nAddress these specific issues:\n${draft.issues.map(issue => 
        `- ${issue.type}: ${issue.description}`
      ).join('\n')}`;
    }

    if (options.styleGuide) {
      prompt += `\n\nFollow this style guide:\n- Tone: ${options.styleGuide.toneOfVoice}\n- Style: ${options.styleGuide.writingStyle}`;
    }

    return prompt;
  }

  protected buildFlowGenerationSystemPrompt(options: FlowGenerationOptions): string {
    return `You are a process analyst expert. Generate process flows based on requirements.

Create ${options.includeAsIs ? 'As-Is and ' : ''}${options.includeToBe ? 'To-Be ' : ''}process flows.

Return a JSON object with this structure:
{
  ${options.includeAsIs ? '"asIsFlow": { "id": "as-is", "name": "Current Process", "type": "AS_IS", "nodes": [], "edges": [] },' : ''}
  ${options.includeToBe ? '"toBeFlow": { "id": "to-be", "name": "Future Process", "type": "TO_BE", "nodes": [], "edges": [] },' : ''}
  "improvements": [
    {
      "type": "AUTOMATION|EFFICIENCY|CLARITY|COMPLIANCE",
      "description": "Improvement description",
      "impact": "HIGH|MEDIUM|LOW",
      "effort": "HIGH|MEDIUM|LOW"
    }
  ],
  "confidence": 0.85
}`;
  }

  protected buildFlowGenerationPrompt(requirements: ExtractedRequirement[], options: FlowGenerationOptions): string {
    const requirementsText = this.serializeRequirements(requirements);
    
    let prompt = `Generate process flows based on these requirements:\n\n${requirementsText}`;

    if (options.swimlanesByRole) {
      prompt += '\n\nOrganize the process using swimlanes by stakeholder roles.';
    }

    if (options.automationOpportunities) {
      prompt += '\n\nIdentify and highlight automation opportunities in the process.';
    }

    return prompt;
  }

  protected buildQualityValidationSystemPrompt(): string {
    return `You are a quality assurance expert specializing in document validation.

Validate the document against these criteria:
- Completeness: All required sections present
- Consistency: Terminology and formatting consistent
- Accuracy: Information is correct and well-sourced
- Traceability: Requirements properly linked to sources
- Formatting: Professional presentation

Return a JSON object with this structure:
{
  "overallScore": 0.85,
  "validations": [
    {
      "type": "COMPLETENESS|CONSISTENCY|ACCURACY|TRACEABILITY|FORMATTING",
      "score": 0.9,
      "passed": true,
      "details": "Validation details",
      "suggestions": ["Improvement suggestions"]
    }
  ],
  "recommendations": [
    {
      "priority": "HIGH|MEDIUM|LOW",
      "category": "CONTENT|STRUCTURE|QUALITY|COMPLIANCE",
      "description": "Recommendation description",
      "actionItems": ["Action item 1"],
      "estimatedImpact": 0.1
    }
  ],
  "criticalIssues": [
    {
      "severity": "CRITICAL|HIGH|MEDIUM|LOW",
      "type": "MISSING_SECTION|INCONSISTENT_DATA|POOR_CITATION|FORMATTING_ERROR",
      "description": "Issue description",
      "location": {
        "sectionId": "section-1",
        "paragraph": 2
      },
      "suggestedFix": "How to fix this issue"
    }
  ],
  "processingTime": 0
}`;
  }

  protected buildQualityValidationPrompt(document: GeneratedDocument, requirements: ExtractedRequirement[]): string {
    const documentText = document.sections.map(s => s.content).join('\n\n');
    const requirementsText = this.serializeRequirements(requirements);

    return `Validate this document against the original requirements:

DOCUMENT:
${documentText}

REQUIREMENTS:
${requirementsText}

Check for completeness, accuracy, consistency, and proper traceability.`;
  }

  protected buildStakeholderExtractionSystemPrompt(options: StakeholderExtractionOptions): string {
    return `You are an expert in stakeholder analysis. Extract stakeholder information from the content.

Return a JSON array of stakeholders:
[
  {
    "name": "Stakeholder Name",
    "role": "Business Analyst",
    "confidence": 0.9,
    "mentions": 5,
    "contact": "email@company.com"
  }
]

${options.confidenceThreshold ? `Only include stakeholders with confidence >= ${options.confidenceThreshold}` : ''}`;
  }

  protected buildStakeholderExtractionPrompt(content: string, options: StakeholderExtractionOptions): string {
    let prompt = `Extract stakeholder information from this content:\n\n${content}`;

    if (options.includeRoles) {
      prompt += '\n\nInclude detailed role information for each stakeholder.';
    }

    if (options.includeContactInfo) {
      prompt += '\n\nExtract contact information when available.';
    }

    return prompt;
  }

  protected buildTraceabilitySystemPrompt(options: TraceabilityOptions): string {
    return `You are an expert in requirements traceability. Create a traceability matrix linking requirements to their sources.

Return a JSON array of traceability entries:
[
  {
    "requirementId": "REQ-001",
    "sourceType": "TRANSCRIPT|DOCUMENT|NOTES",
    "sourceId": "source-123",
    "linkType": "DERIVES_FROM|SUPPORTS|CONFLICTS_WITH|REFINES",
    "confidence": 0.9,
    "createdAt": "${new Date().toISOString()}"
  }
]`;
  }

  protected buildTraceabilityPrompt(requirements: ExtractedRequirement[], sources: SourceContent[], options: TraceabilityOptions): string {
    const requirementsText = this.serializeRequirements(requirements);
    const sourcesText = sources.map(s => `${s.type}: ${s.id}\n${s.content}`).join('\n\n');

    return `Create traceability links between these requirements and sources:

REQUIREMENTS:
${requirementsText}

SOURCES:
${sourcesText}`;
  }

  // ============================================================================
  // Response Parsing Methods
  // ============================================================================

  protected parseRequirementExtractionResponse(content: string, options: RequirementExtractionOptions): RequirementExtractionResult {
    try {
      const parsed = JSON.parse(content);
      return {
        requirements: parsed.requirements || [],
        stakeholders: parsed.stakeholders || [],
        traceabilityMatrix: parsed.traceabilityMatrix || [],
        ambiguities: parsed.ambiguities || [],
        confidence: parsed.confidence || 0.8
      };
    } catch (error) {
      logger.error('Failed to parse requirement extraction response:', error);
      // Return minimal structure on parse failure
      return {
        requirements: [],
        stakeholders: [],
        traceabilityMatrix: [],
        ambiguities: [],
        confidence: 0.5
      };
    }
  }

  protected parseDocumentGenerationResponse(content: string, documentType: DocumentType, requirements: ExtractedRequirement[]): GeneratedDocument {
    try {
      const parsed = JSON.parse(content);
      return {
        title: parsed.title || `Generated ${documentType}`,
        documentType,
        sections: parsed.sections || [],
        metadata: parsed.metadata || {
          author: 'AI Assistant',
          createdAt: new Date(),
          documentType,
          version: '1.0',
          processingTime: 0,
          aiModel: this.config.model,
          confidence: 0.8
        },
        citations: parsed.citations || [],
        confidence: parsed.confidence || 0.8,
        processingTime: parsed.processingTime || 0
      };
    } catch (error) {
      logger.error('Failed to parse document generation response:', error);
      // Return fallback structure
      return {
        title: `Generated ${documentType}`,
        documentType,
        sections: [{
          id: 'section-1',
          title: 'Generated Content',
          content,
          order: 1,
          citations: [],
          confidence: 0.7,
          wordCount: content.length / 5 // rough word count
        }],
        metadata: {
          author: 'AI Assistant',
          createdAt: new Date(),
          documentType,
          version: '1.0',
          processingTime: 0,
          aiModel: this.config.model,
          confidence: 0.7
        },
        citations: [],
        confidence: 0.7,
        processingTime: 0
      };
    }
  }

  protected parsePolishingResponse(content: string, draft: DocumentDraft): PolishedDocument {
    try {
      const parsed = JSON.parse(content);
      return {
        documentId: parsed.documentId || draft.documentId,
        content: parsed.content || content,
        sections: parsed.sections || draft.sections,
        improvements: parsed.improvements || [],
        qualityScore: parsed.qualityScore || 0.8,
        processingTime: parsed.processingTime || 0
      };
    } catch (error) {
      logger.error('Failed to parse polishing response:', error);
      return {
        documentId: draft.documentId,
        content,
        sections: draft.sections,
        improvements: [],
        qualityScore: 0.7,
        processingTime: 0
      };
    }
  }

  protected parseFlowGenerationResponse(content: string, options: FlowGenerationOptions): ProcessFlowSet {
    try {
      const parsed = JSON.parse(content);
      return {
        asIsFlow: parsed.asIsFlow,
        toBeFlow: parsed.toBeFlow,
        improvements: parsed.improvements || [],
        confidence: parsed.confidence || 0.8
      };
    } catch (error) {
      logger.error('Failed to parse flow generation response:', error);
      return {
        improvements: [],
        confidence: 0.5
      };
    }
  }

  protected parseQualityValidationResponse(content: string): QualityValidationResult {
    try {
      const parsed = JSON.parse(content);
      return {
        overallScore: parsed.overallScore || 0.8,
        validations: parsed.validations || [],
        recommendations: parsed.recommendations || [],
        criticalIssues: parsed.criticalIssues || [],
        processingTime: parsed.processingTime || 0
      };
    } catch (error) {
      logger.error('Failed to parse quality validation response:', error);
      return {
        overallScore: 0.7,
        validations: [],
        recommendations: [],
        criticalIssues: [],
        processingTime: 0
      };
    }
  }

  protected parseStakeholderExtractionResponse(content: string, options: StakeholderExtractionOptions): IdentifiedStakeholder[] {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      logger.error('Failed to parse stakeholder extraction response:', error);
      return [];
    }
  }

  protected parseTraceabilityResponse(content: string, requirements: ExtractedRequirement[], sources: SourceContent[]): TraceabilityEntry[] {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      logger.error('Failed to parse traceability response:', error);
      return [];
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private mapProviderType(provider: AIProviderType): 'openai' | 'azure' | 'mock' {
    switch (provider) {
      case 'openai':
        return 'openai';
      case 'azure-openai':
        return 'azure';
      case 'mock':
        return 'mock';
      default:
        // For other providers like Gemini, Claude, etc., we'll use OpenAI-compatible interface
        return 'openai';
    }
  }
}