// Mock AI Provider for Meeting Document Generator
// Used for testing and development when no real AI provider is available

import type { 
  MeetingDocumentAIProvider,
  AIProviderConfig,
  RequirementExtractionResult,
  GeneratedDocument,
  PolishedDocument,
  ProcessFlowSet,
  QualityValidationResult,
  IdentifiedStakeholder,
  TraceabilityEntry,
  ExtractedRequirement,
  SourceContent,
  RequirementExtractionOptions,
  DocumentGenerationOptions,
  PolishingOptions,
  FlowGenerationOptions,
  StakeholderExtractionOptions,
  TraceabilityOptions
} from '../types.js';
import type { DocumentType } from '@autobotz-pm/types/meeting-document-generator';
import { RateLimiter } from '../rate-limiter.js';
import { CostTracker } from '../cost-tracker.js';
import { logger } from '../../../lib/logger.js';

export class MockProvider implements MeetingDocumentAIProvider {
  private readonly config: AIProviderConfig;
  private readonly rateLimiter?: RateLimiter;
  private readonly costTracker?: CostTracker;

  constructor(
    config: AIProviderConfig,
    rateLimiter?: RateLimiter,
    costTracker?: CostTracker
  ) {
    this.config = config;
    this.rateLimiter = rateLimiter;
    this.costTracker = costTracker;
  }

  async extractRequirements(
    content: string,
    documentType: DocumentType,
    options: RequirementExtractionOptions = {}
  ): Promise<RequirementExtractionResult> {
    logger.info('Mock: Extracting requirements', { documentType, contentLength: content.length });

    // Simulate processing delay
    await this.simulateDelay(1000, 3000);

    // Track usage if configured
    await this.trackMockUsage(500, 1500);

    return {
      requirements: [
        {
          id: 'REQ-001',
          title: 'User Authentication System',
          description: 'The system shall provide secure user authentication with multi-factor authentication support.',
          type: 'FUNCTIONAL',
          category: 'SCOPE',
          priority: 'HIGH',
          confidence: 0.92,
          status: 'DRAFT',
          documentId: undefined,
          transcriptId: undefined,
          extractedBy: 'mock-ai',
          orgId: 'mock-org',
          createdAt: new Date(),
          updatedAt: new Date()
        },
        {
          id: 'REQ-002',
          title: 'Data Encryption',
          description: 'All sensitive data must be encrypted at rest and in transit using industry-standard encryption.',
          type: 'NON_FUNCTIONAL',
          category: 'CONSTRAINT',
          priority: 'CRITICAL',
          confidence: 0.88,
          status: 'DRAFT',
          documentId: undefined,
          transcriptId: undefined,
          extractedBy: 'mock-ai',
          orgId: 'mock-org',
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ],
      stakeholders: [
        {
          name: 'John Smith',
          role: 'Product Manager',
          confidence: 0.95,
          mentions: 8,
          contact: 'john.smith@company.com'
        },
        {
          name: 'Sarah Johnson',
          role: 'Technical Lead',
          confidence: 0.87,
          mentions: 5
        }
      ],
      traceabilityMatrix: [
        {
          requirementId: 'REQ-001',
          sourceType: 'TRANSCRIPT',
          sourceId: 'mock-transcript-1',
          linkType: 'DERIVES_FROM',
          confidence: 0.9,
          createdAt: new Date()
        }
      ],
      ambiguities: [
        {
          type: 'MISSING_INFO',
          description: 'Authentication method preferences not clearly specified',
          affectedRequirements: ['REQ-001'],
          suggestions: ['Clarify preferred authentication methods (OAuth, SAML, etc.)'],
          confidence: 0.8
        }
      ],
      confidence: 0.89
    };
  }

  async generateDocument(
    requirements: ExtractedRequirement[],
    documentType: DocumentType,
    templateStructure?: any,
    options: DocumentGenerationOptions = {}
  ): Promise<GeneratedDocument> {
    logger.info('Mock: Generating document', { documentType, requirementCount: requirements.length });

    await this.simulateDelay(2000, 5000);
    await this.trackMockUsage(800, 2000);

    const mockSections = [
      {
        id: 'section-1',
        title: 'Executive Summary',
        content: `This ${documentType} document outlines the requirements and specifications for the proposed system. Based on the analysis of ${requirements.length} requirements, this document provides a comprehensive overview of the project scope, objectives, and implementation approach.`,
        order: 1,
        citations: [
          {
            id: 'citation-1',
            sourceType: 'TRANSCRIPT' as const,
            sourceId: 'mock-transcript-1',
            textSpan: 'system requirements discussion',
            startTime: 120,
            endTime: 180,
            confidence: 0.9,
            requirementId: requirements[0]?.id,
            createdAt: new Date()
          }
        ],
        confidence: 0.91,
        wordCount: 45
      },
      {
        id: 'section-2',
        title: 'Requirements Overview',
        content: requirements.map(req => 
          `**${req.title}** (${req.priority}): ${req.description}`
        ).join('\n\n') || 'No specific requirements provided.',
        order: 2,
        citations: [],
        confidence: 0.88,
        wordCount: requirements.reduce((sum, req) => sum + req.description.split(' ').length, 0)
      }
    ];

    return {
      title: `${documentType} - Generated Document`,
      documentType,
      sections: mockSections,
      metadata: {
        author: 'Mock AI Assistant',
        createdAt: new Date(),
        documentType,
        version: '1.0',
        processingTime: 2500,
        aiModel: this.config.model,
        confidence: 0.89
      },
      citations: mockSections.flatMap(s => s.citations),
      confidence: 0.89,
      processingTime: 2500
    };
  }

  async polishDocument(
    draft: any,
    options: PolishingOptions = {}
  ): Promise<PolishedDocument> {
    logger.info('Mock: Polishing document', { documentId: draft.documentId });

    await this.simulateDelay(1500, 3000);
    await this.trackMockUsage(400, 800);

    return {
      documentId: draft.documentId,
      content: draft.content + '\n\n[Document has been polished for clarity and consistency]',
      sections: draft.sections.map((section: any) => ({
        ...section,
        content: section.content + ' [Polished]'
      })),
      improvements: [
        {
          type: 'CLARITY',
          description: 'Improved sentence structure and readability',
          before: 'Original complex sentence structure',
          after: 'Simplified and clearer sentence structure',
          confidence: 0.92
        },
        {
          type: 'CONSISTENCY',
          description: 'Standardized terminology throughout document',
          before: 'Inconsistent term usage',
          after: 'Consistent terminology',
          confidence: 0.88
        }
      ],
      qualityScore: 0.91,
      processingTime: 2000
    };
  }

  async generateProcessFlows(
    requirements: ExtractedRequirement[],
    options: FlowGenerationOptions = {}
  ): Promise<ProcessFlowSet> {
    logger.info('Mock: Generating process flows', { requirementCount: requirements.length });

    await this.simulateDelay(2000, 4000);
    await this.trackMockUsage(600, 1200);

    const mockFlow = {
      id: 'mock-flow',
      name: 'Mock Process Flow',
      type: 'AS_IS' as const,
      documentId: undefined,
      orgId: 'mock-org',
      nodes: [
        {
          id: 'start',
          type: 'START' as const,
          label: 'Start Process',
          position: { x: 100, y: 100 },
          properties: { color: '#4CAF50' },
          automated: false,
          systemInteraction: false
        },
        {
          id: 'process-1',
          type: 'PROCESS' as const,
          label: 'User Authentication',
          position: { x: 300, y: 100 },
          properties: { color: '#2196F3' },
          automated: true,
          systemInteraction: true
        },
        {
          id: 'end',
          type: 'END' as const,
          label: 'End Process',
          position: { x: 500, y: 100 },
          properties: { color: '#F44336' },
          automated: false,
          systemInteraction: false
        }
      ],
      edges: [
        {
          id: 'edge-1',
          sourceNodeId: 'start',
          targetNodeId: 'process-1',
          label: 'Initiate',
          type: 'SEQUENCE' as const
        },
        {
          id: 'edge-2',
          sourceNodeId: 'process-1',
          targetNodeId: 'end',
          label: 'Complete',
          type: 'SEQUENCE' as const
        }
      ],
      swimlanes: [],
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    return {
      asIsFlow: options.includeAsIs !== false ? mockFlow : undefined,
      toBeFlow: options.includeToBe !== false ? {
        ...mockFlow,
        id: 'mock-flow-tobe',
        name: 'Mock To-Be Process Flow',
        type: 'TO_BE' as const
      } : undefined,
      improvements: [
        {
          type: 'AUTOMATION',
          description: 'Automated user authentication process',
          impact: 'HIGH',
          effort: 'MEDIUM'
        },
        {
          type: 'EFFICIENCY',
          description: 'Reduced manual verification steps',
          impact: 'MEDIUM',
          effort: 'LOW'
        }
      ],
      confidence: 0.85
    };
  }

  async validateQuality(
    document: GeneratedDocument,
    requirements: ExtractedRequirement[]
  ): Promise<QualityValidationResult> {
    logger.info('Mock: Validating document quality');

    await this.simulateDelay(1000, 2000);
    await this.trackMockUsage(300, 600);

    return {
      overallScore: 0.87,
      validations: [
        {
          type: 'COMPLETENESS',
          score: 0.9,
          passed: true,
          details: 'All required sections are present',
          suggestions: ['Consider adding more detailed examples']
        },
        {
          type: 'CONSISTENCY',
          score: 0.85,
          passed: true,
          details: 'Terminology is mostly consistent',
          suggestions: ['Standardize technical terms in glossary']
        }
      ],
      recommendations: [
        {
          priority: 'MEDIUM',
          category: 'CONTENT',
          description: 'Add more detailed acceptance criteria',
          actionItems: ['Review each requirement for completeness', 'Add specific test scenarios'],
          estimatedImpact: 0.1
        }
      ],
      criticalIssues: [],
      processingTime: 1500
    };
  }

  async extractStakeholders(
    content: string,
    options: StakeholderExtractionOptions = {}
  ): Promise<IdentifiedStakeholder[]> {
    logger.info('Mock: Extracting stakeholders');

    await this.simulateDelay(500, 1000);
    await this.trackMockUsage(200, 400);

    return [
      {
        name: 'Alice Cooper',
        role: 'Business Analyst',
        confidence: 0.93,
        mentions: 12,
        contact: 'alice.cooper@company.com'
      },
      {
        name: 'Bob Wilson',
        role: 'System Architect',
        confidence: 0.87,
        mentions: 8
      },
      {
        name: 'Carol Davis',
        role: 'QA Manager',
        confidence: 0.91,
        mentions: 6,
        contact: 'carol.davis@company.com'
      }
    ];
  }

  async generateTraceability(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    options: TraceabilityOptions = {}
  ): Promise<TraceabilityEntry[]> {
    logger.info('Mock: Generating traceability matrix');

    await this.simulateDelay(800, 1500);
    await this.trackMockUsage(250, 500);

    return requirements.map((req, index) => ({
      requirementId: req.id,
      sourceType: 'TRANSCRIPT' as const,
      sourceId: sources[index % sources.length]?.id || 'mock-source',
      linkType: 'DERIVES_FROM' as const,
      confidence: 0.85 + Math.random() * 0.1,
      createdAt: new Date()
    }));
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private async simulateDelay(minMs: number, maxMs: number): Promise<void> {
    const delay = Math.floor(Math.random() * (maxMs - minMs)) + minMs;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  private async trackMockUsage(minTokens: number, maxTokens: number): Promise<void> {
    if (this.costTracker) {
      const tokens = Math.floor(Math.random() * (maxTokens - minTokens)) + minTokens;
      const tokenUsage = {
        promptTokens: Math.floor(tokens * 0.7),
        completionTokens: Math.floor(tokens * 0.3),
        totalTokens: tokens
      };

      await this.costTracker.trackUsage(
        'mock',
        this.config.model,
        tokenUsage,
        1000 // Mock processing time
      );
    }

    if (this.rateLimiter) {
      const tokens = Math.floor(Math.random() * (maxTokens - minTokens)) + minTokens;
      this.rateLimiter.updateActualUsage(tokens, tokens);
    }
  }
}