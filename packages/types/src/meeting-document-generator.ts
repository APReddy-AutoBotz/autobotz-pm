// Meeting Document Generator Types
// Core types for the meeting document generator feature

// ============================================================================
// Core Entity Types
// ============================================================================

export interface MeetingTranscript {
  id: string;
  filename: string;
  originalName: string;
  content: string;
  extractedData: string;
  documentId?: string;
  uploadedBy: string;
  orgId: string;
  fileSize?: number;
  mimeType?: string;
  duration?: number;
  speakers?: SpeakerSegment[];
  confidence?: number;
  processingStatus: ProcessingStatus;
  processingError?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpeakerSegment {
  speaker: string;
  startTime: number;
  endTime: number;
  text: string;
  confidence: number;
}

export interface DocumentModel {
  id: string;
  title: string;
  type: DocumentType;
  content: string;
  status: DocumentStatus;
  templateId?: string;
  projectId?: string;
  authorId: string;
  orgId: string;
  version: number;
  securityLevel: SecurityLevel;
  isEncrypted: boolean;
  encryptionKey?: string;
  watermark?: string;
  accessLevel: AccessLevel;
  retentionPolicy?: string;
  complianceFlags?: string;
  approvalRequired: boolean;
  digitalSignature?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExtractedRequirement {
  id: string;
  title: string;
  description: string;
  type: RequirementType;
  category: RequirementCategory;
  priority: Priority;
  confidence: number;
  status: RequirementStatus;
  documentId?: string;
  transcriptId?: string;
  extractedBy: string;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AcceptanceCriterion {
  id: string;
  description: string;
  type: AcceptanceCriterionType;
  confidence: number;
  requirementId: string;
  createdAt: Date;
}

export interface Citation {
  id: string;
  sourceType: SourceType;
  sourceId: string;
  textSpan: string;
  startTime?: number;
  endTime?: number;
  pageNumber?: number;
  confidence: number;
  requirementId?: string;
  criterionId?: string;
  documentId?: string;
  transcriptId?: string;
  createdAt: Date;
}

export interface ProcessFlowModel {
  id: string;
  name: string;
  type: FlowType;
  documentId?: string;
  orgId: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  swimlanes?: Swimlane[];
  metadata?: FlowMetadata;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FlowNode {
  id: string;
  type: NodeType;
  label: string;
  description?: string;
  position: Position;
  properties: NodeProperties;
  swimlaneId?: string;
  automated: boolean;
  systemInteraction: boolean;
}

export interface FlowEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  label?: string;
  condition?: string;
  type: EdgeType;
}

export interface ProcessingJob {
  id: string;
  type: ProcessingJobType;
  status: ProcessingStatus;
  progress: number;
  inputData: string;
  outputData?: string;
  error?: string;
  estimatedTime?: number;
  actualTime?: number;
  orgId: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

// ============================================================================
// Enums and Constants
// ============================================================================

export type DocumentType = 
  | 'BRD' 
  | 'PRD' 
  | 'PDD' 
  | 'SDD' 
  | 'ADLC';

export type DocumentStatus = 
  | 'DRAFT' 
  | 'REVIEW' 
  | 'APPROVED' 
  | 'PUBLISHED' 
  | 'ARCHIVED';

export type ProcessingStatus = 
  | 'PENDING' 
  | 'PROCESSING' 
  | 'COMPLETED' 
  | 'FAILED';

export type RequirementType = 
  | 'FUNCTIONAL' 
  | 'NON_FUNCTIONAL' 
  | 'BUSINESS_RULE' 
  | 'USER_STORY' 
  | 'ACCEPTANCE_CRITERIA';

export type RequirementCategory = 
  | 'SCOPE' 
  | 'STAKEHOLDER' 
  | 'CONSTRAINT' 
  | 'ASSUMPTION' 
  | 'RISK' 
  | 'KPI';

export type RequirementStatus = 
  | 'DRAFT' 
  | 'REVIEW' 
  | 'APPROVED' 
  | 'REJECTED';

export type Priority = 
  | 'LOW' 
  | 'MEDIUM' 
  | 'HIGH' 
  | 'CRITICAL';

export type AcceptanceCriterionType = 
  | 'GIVEN_WHEN_THEN' 
  | 'SCENARIO' 
  | 'RULE';

export type SourceType = 
  | 'TRANSCRIPT' 
  | 'DOCUMENT' 
  | 'MEETING_NOTES';

export type FlowType = 
  | 'AS_IS' 
  | 'TO_BE';

export type NodeType = 
  | 'START' 
  | 'END' 
  | 'PROCESS' 
  | 'DECISION' 
  | 'SUBPROCESS' 
  | 'GATEWAY';

export type EdgeType = 
  | 'SEQUENCE' 
  | 'CONDITIONAL' 
  | 'DEFAULT';

export type ProcessingJobType = 
  | 'TRANSCRIPTION' 
  | 'REQUIREMENT_EXTRACTION' 
  | 'DOCUMENT_GENERATION' 
  | 'FLOW_GENERATION';

export type SecurityLevel = 
  | 'PUBLIC' 
  | 'INTERNAL' 
  | 'CONFIDENTIAL' 
  | 'RESTRICTED';

export type AccessLevel = 
  | 'ORGANIZATION' 
  | 'PROJECT' 
  | 'AUTHOR_ONLY' 
  | 'CUSTOM';

// ============================================================================
// Supporting Types
// ============================================================================

export interface Position {
  x: number;
  y: number;
}

export interface NodeProperties {
  width?: number;
  height?: number;
  color?: string;
  icon?: string;
  [key: string]: any;
}

export interface Swimlane {
  id: string;
  name: string;
  role: string;
  color?: string;
  order: number;
}

export interface FlowMetadata {
  description?: string;
  tags?: string[];
  estimatedDuration?: number;
  complexity?: 'LOW' | 'MEDIUM' | 'HIGH';
  [key: string]: any;
}

// ============================================================================
// Service Interface Types
// ============================================================================

export interface FileUploadResult {
  uploadId: string;
  files: UploadedFile[];
  status: ProcessingStatus;
  estimatedProcessingTime?: number;
  errors?: string[];
}

export interface UploadedFile {
  id: string;
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
  status: ProcessingStatus;
}

export interface FileMetadata {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  processingStatus: ProcessingStatus;
  processingError?: string;
  uploadedBy: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FileContent {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  data: Buffer;
  processingStatus: ProcessingStatus;
}

export interface UploadProgress {
  uploadId: string;
  status: ProcessingStatus;
  progress: number;
  totalFiles: number;
  completedFiles: number;
  processingFiles: number;
  failedFiles: number;
  errors: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TranscriptionResult {
  text: string;
  speakers: SpeakerSegment[];
  confidence: number;
  duration: number;
  language?: string;
}

export interface RequirementExtractionResult {
  requirements: ExtractedRequirement[];
  stakeholders: IdentifiedStakeholder[];
  traceabilityMatrix: TraceabilityEntry[];
  ambiguities: AmbiguityFlag[];
  confidence: number;
}

export interface IdentifiedStakeholder {
  name: string;
  role: string;
  confidence: number;
  mentions: number;
  contact?: string;
}

export interface TraceabilityEntry {
  requirementId: string;
  sourceType: SourceType;
  sourceId: string;
  linkType: LinkType;
  confidence: number;
  createdAt: Date;
}

export interface AmbiguityFlag {
  type: 'CONTRADICTION' | 'MISSING_INFO' | 'UNCLEAR_REQUIREMENT';
  description: string;
  affectedRequirements: string[];
  suggestions: string[];
  confidence: number;
}

export type LinkType = 
  | 'DERIVES_FROM' 
  | 'SUPPORTS' 
  | 'CONFLICTS_WITH' 
  | 'REFINES';

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CreateDocumentRequest {
  title: string;
  type: DocumentType;
  templateId?: string;
  projectId?: string;
  transcriptIds?: string[];
  fileIds?: string[];
}

export interface CreateDocumentResponse {
  documentId: string;
  processingJobId: string;
  estimatedCompletionTime: Date;
}

export interface ProcessingStatusResponse {
  jobId: string;
  status: ProcessingStatus;
  progress: number;
  currentStage: ProcessingStage;
  estimatedTimeRemaining?: number;
  error?: string;
}

export type ProcessingStage = 
  | 'INGEST' 
  | 'SEGMENT' 
  | 'EXTRACT' 
  | 'DRAFT' 
  | 'POLISH' 
  | 'RENDER';

export interface DocumentGenerationConfig {
  aiModel: 'GEMINI_FLASH' | 'GEMINI_PRO' | 'GPT4' | 'CLAUDE';
  confidenceThreshold: number;
  includeAmbiguities: boolean;
  generateFlows: boolean;
  templateCustomizations?: TemplateCustomization;
}

export interface TemplateCustomization {
  branding?: BrandingConfig;
  sections?: SectionConfig[];
  formatting?: FormattingConfig;
}

export interface BrandingConfig {
  logo?: string;
  primaryColor?: string;
  secondaryColor?: string;
  companyName?: string;
  watermark?: string;
}

export interface SectionConfig {
  id: string;
  title: string;
  required: boolean;
  order: number;
  template?: string;
}

export interface FormattingConfig {
  fontSize: number;
  fontFamily: string;
  lineSpacing: number;
  margins: MarginConfig;
}

export interface MarginConfig {
  top: number;
  bottom: number;
  left: number;
  right: number;
}