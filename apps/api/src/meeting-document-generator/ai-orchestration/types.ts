// AI Orchestration Types for Meeting Document Generator
// Specialized types for AI-powered requirement extraction and document generation

import type { 
  DocumentType, 
  RequirementExtractionResult, 
  ProcessFlowModel, 
  TraceabilityEntry,
  ExtractedRequirement,
  AcceptanceCriterion,
  Citation,
  IdentifiedStakeholder,
  AmbiguityFlag
} from '@autobotz-pm/types/meeting-document-generator';

// ============================================================================
// Core AI Provider Interface
// ============================================================================

export interface MeetingDocumentAIProvider {
  /**
   * Extract structured requirements from transcript content
   */
  extractRequirements(
    content: string, 
    documentType: DocumentType,
    options?: RequirementExtractionOptions
  ): Promise<RequirementExtractionResult>;

  /**
   * Generate professional document from extracted requirements
   */
  generateDocument(
    requirements: ExtractedRequirement[],
    documentType: DocumentType,
    templateStructure?: DocumentTemplate,
    options?: DocumentGenerationOptions
  ): Promise<GeneratedDocument>;

  /**
   * Polish and refine generated document content
   */
  polishDocument(
    draft: DocumentDraft,
    options?: PolishingOptions
  ): Promise<PolishedDocument>;

  /**
   * Generate process flows from requirements
   */
  generateProcessFlows(
    requirements: ExtractedRequirement[],
    options?: FlowGenerationOptions
  ): Promise<ProcessFlowSet>;

  /**
   * Validate document quality and consistency
   */
  validateQuality(
    document: GeneratedDocument,
    requirements: ExtractedRequirement[]
  ): Promise<QualityValidationResult>;

  /**
   * Extract stakeholders from transcript content
   */
  extractStakeholders(
    content: string,
    options?: StakeholderExtractionOptions
  ): Promise<IdentifiedStakeholder[]>;

  /**
   * Generate traceability matrix
   */
  generateTraceability(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    options?: TraceabilityOptions
  ): Promise<TraceabilityEntry[]>;
}

// ============================================================================
// Provider Configuration
// ============================================================================

export interface AIProviderConfig {
  provider: AIProviderType;
  apiKey: string;
  model: string;
  baseUrl?: string;
  orgId?: string;
  temperature?: number;
  maxTokens?: number;
  timeout?: number;
  retryAttempts?: number;
  rateLimits?: RateLimitConfig;
  costTracking?: CostTrackingConfig;
}

export type AIProviderType = 
  | 'openai' 
  | 'azure-openai' 
  | 'gemini' 
  | 'claude' 
  | 'mock';

export interface RateLimitConfig {
  requestsPerMinute: number;
  tokensPerMinute: number;
  requestsPerDay: number;
  tokensPerDay: number;
}

export interface CostTrackingConfig {
  enabled: boolean;
  budgetLimit?: number;
  alertThreshold?: number;
  trackByOrganization: boolean;
}

// ============================================================================
// Request/Response Options
// ============================================================================

export interface RequirementExtractionOptions {
  confidenceThreshold?: number;
  includeStakeholders?: boolean;
  includeTraceability?: boolean;
  extractAmbiguities?: boolean;
  documentTypes?: DocumentType[];
  customPrompts?: Record<string, string>;
}

export interface DocumentGenerationOptions {
  useTemplate?: boolean;
  includeExecutiveSummary?: boolean;
  includeDiagrams?: boolean;
  branding?: BrandingOptions;
  formatting?: FormattingOptions;
  confidenceThreshold?: number;
}

export interface PolishingOptions {
  focusAreas?: PolishingFocus[];
  qualityChecks?: QualityCheck[];
  consistencyRules?: ConsistencyRule[];
  styleGuide?: StyleGuideConfig;
}

export interface FlowGenerationOptions {
  includeAsIs?: boolean;
  includeToBe?: boolean;
  swimlanesByRole?: boolean;
  includeDecisionPoints?: boolean;
  automationOpportunities?: boolean;
}

export interface StakeholderExtractionOptions {
  confidenceThreshold?: number;
  includeRoles?: boolean;
  includeContactInfo?: boolean;
  groupBySimilarity?: boolean;
}

export interface TraceabilityOptions {
  linkTypes?: LinkType[];
  confidenceThreshold?: number;
  includeTimestamps?: boolean;
  groupByRequirement?: boolean;
}

// ============================================================================
// Document Structure Types
// ============================================================================

export interface DocumentTemplate {
  id: string;
  name: string;
  documentType: DocumentType;
  sections: TemplateSection[];
  metadata: TemplateMetadata;
  version: string;
}

export interface TemplateSection {
  id: string;
  title: string;
  order: number;
  required: boolean;
  contentType: SectionContentType;
  prompt?: string;
  validation?: SectionValidation;
}

export interface GeneratedDocument {
  title: string;
  documentType: DocumentType;
  sections: DocumentSection[];
  metadata: DocumentMetadata;
  citations: Citation[];
  confidence: number;
  processingTime: number;
}

export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  order: number;
  citations: Citation[];
  confidence: number;
  wordCount: number;
}

export interface DocumentDraft {
  documentId: string;
  content: string;
  sections: DocumentSection[];
  metadata: DocumentMetadata;
  issues?: DocumentIssue[];
}

export interface PolishedDocument {
  documentId: string;
  content: string;
  sections: DocumentSection[];
  improvements: DocumentImprovement[];
  qualityScore: number;
  processingTime: number;
}

export interface ProcessFlowSet {
  asIsFlow?: ProcessFlowModel;
  toBeFlow?: ProcessFlowModel;
  improvements: FlowImprovement[];
  confidence: number;
}

// ============================================================================
// Quality and Validation Types
// ============================================================================

export interface QualityValidationResult {
  overallScore: number;
  validations: QualityValidation[];
  recommendations: QualityRecommendation[];
  criticalIssues: QualityIssue[];
  processingTime: number;
}

export interface QualityValidation {
  type: QualityValidationType;
  score: number;
  passed: boolean;
  details: string;
  suggestions: string[];
}

export interface QualityRecommendation {
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  category: RecommendationCategory;
  description: string;
  actionItems: string[];
  estimatedImpact: number;
}

export interface QualityIssue {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  type: IssueType;
  description: string;
  location: IssueLocation;
  suggestedFix: string;
}

// ============================================================================
// Cost and Performance Tracking
// ============================================================================

export interface UsageMetrics {
  organizationId: string;
  provider: AIProviderType;
  model: string;
  requestCount: number;
  tokenUsage: TokenUsage;
  cost: CostBreakdown;
  processingTime: number;
  timestamp: Date;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface CostBreakdown {
  promptCost: number;
  completionCost: number;
  totalCost: number;
  currency: string;
}

export interface ProviderFallback {
  primaryProvider: AIProviderType;
  fallbackProviders: AIProviderType[];
  fallbackTriggers: FallbackTrigger[];
  maxRetries: number;
}

export interface FallbackTrigger {
  type: 'RATE_LIMIT' | 'ERROR' | 'TIMEOUT' | 'COST_LIMIT';
  threshold?: number;
  cooldownPeriod?: number;
}

// ============================================================================
// Supporting Enums and Types
// ============================================================================

export type SectionContentType = 
  | 'TEXT' 
  | 'LIST' 
  | 'TABLE' 
  | 'DIAGRAM' 
  | 'REQUIREMENTS';

export type PolishingFocus = 
  | 'CLARITY' 
  | 'CONSISTENCY' 
  | 'COMPLETENESS' 
  | 'ACCURACY' 
  | 'FORMATTING';

export type QualityCheck = 
  | 'GRAMMAR' 
  | 'SPELLING' 
  | 'STRUCTURE' 
  | 'CITATIONS' 
  | 'REQUIREMENTS_COVERAGE';

export type QualityValidationType = 
  | 'COMPLETENESS' 
  | 'CONSISTENCY' 
  | 'ACCURACY' 
  | 'TRACEABILITY' 
  | 'FORMATTING';

export type RecommendationCategory = 
  | 'CONTENT' 
  | 'STRUCTURE' 
  | 'QUALITY' 
  | 'COMPLIANCE';

export type IssueType = 
  | 'MISSING_SECTION' 
  | 'INCONSISTENT_DATA' 
  | 'POOR_CITATION' 
  | 'FORMATTING_ERROR';

export type LinkType = 
  | 'DERIVES_FROM' 
  | 'SUPPORTS' 
  | 'CONFLICTS_WITH' 
  | 'REFINES';

// ============================================================================
// Utility Types
// ============================================================================

export interface SourceContent {
  id: string;
  type: 'TRANSCRIPT' | 'DOCUMENT' | 'NOTES';
  content: string;
  metadata: SourceMetadata;
}

export interface SourceMetadata {
  filename?: string;
  duration?: number;
  speakers?: string[];
  timestamp?: Date;
  confidence?: number;
}

export interface DocumentMetadata {
  author: string;
  createdAt: Date;
  documentType: DocumentType;
  version: string;
  templateId?: string;
  processingTime: number;
  aiModel: string;
  confidence: number;
}

export interface TemplateMetadata {
  author: string;
  createdAt: Date;
  updatedAt: Date;
  version: string;
  description: string;
  tags: string[];
}

export interface SectionValidation {
  minWordCount?: number;
  maxWordCount?: number;
  requiredElements?: string[];
  forbiddenElements?: string[];
}

export interface DocumentIssue {
  type: 'WARNING' | 'ERROR';
  section: string;
  description: string;
  suggestion: string;
}

export interface DocumentImprovement {
  type: 'CLARITY' | 'STRUCTURE' | 'CONTENT' | 'FORMATTING';
  description: string;
  before: string;
  after: string;
  confidence: number;
}

export interface FlowImprovement {
  type: 'AUTOMATION' | 'EFFICIENCY' | 'CLARITY' | 'COMPLIANCE';
  description: string;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  effort: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface IssueLocation {
  sectionId: string;
  paragraph?: number;
  line?: number;
  character?: number;
}

export interface BrandingOptions {
  logo?: string;
  primaryColor?: string;
  companyName?: string;
  watermark?: string;
}

export interface FormattingOptions {
  fontSize?: number;
  fontFamily?: string;
  lineSpacing?: number;
  includeTableOfContents?: boolean;
}

export interface StyleGuideConfig {
  toneOfVoice: 'FORMAL' | 'PROFESSIONAL' | 'CONVERSATIONAL';
  writingStyle: 'CONCISE' | 'DETAILED' | 'TECHNICAL';
  terminologyGuidelines: Record<string, string>;
  forbiddenWords: string[];
}

export interface ConsistencyRule {
  type: 'TERMINOLOGY' | 'FORMATTING' | 'STRUCTURE';
  rule: string;
  examples: string[];
}