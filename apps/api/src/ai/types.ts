// AI service types and interfaces
import type { Task, AuditLog, Document, DocumentType, Project, Board } from '@autobotz-pm/db/src/generated/index';

/**
 * Core AI provider interface that all AI implementations must follow
 */
export interface AIProvider {
  /**
   * Convert a specification document into task suggestions
   * @param specification - The specification text to parse
   * @returns Array of task objects with suggested structure
   */
  specToTasks(specification: string): Promise<Partial<Task>[]>;

  /**
   * Extract task information from email content
   * @param emailContent - The email content to parse
   * @returns Partial task object with extracted information
   */
  emailToTask(emailContent: string): Promise<Partial<Task>>;

  /**
   * Generate standup synthesis from recent activities
   * @param activities - Array of audit log entries to summarize
   * @returns Summary text for standup meetings
   */
  standupSynthesis(activities: AuditLog[]): Promise<string>;

  /**
   * Generate document content from transcript data
   * @param transcriptData - Parsed transcript data with stakeholders, requirements, decisions
   * @param documentType - Type of document to generate (PDD, BRD, PRD)
   * @param templateStructure - Template structure to follow
   * @returns Generated document content
   */
  generateDocument(transcriptData: TranscriptData, documentType: DocumentType, templateStructure?: any): Promise<DocumentContent>;

  /**
   * Analyze transcript and extract structured data
   * @param transcriptContent - Raw transcript content
   * @returns Structured data extracted from transcript
   */
  analyzeTranscript(transcriptContent: string): Promise<TranscriptData>;

  /**
   * Extract tasks from generated document content
   * @param documentContent - Document content to analyze
   * @param documentType - Type of document being analyzed
   * @returns Array of task suggestions extracted from document
   */
  extractTasksFromDocument(documentContent: DocumentContent, documentType: DocumentType): Promise<Partial<Task>[]>;

  /**
   * Categorize and tag documents intelligently
   * @param documentContent - Document content to analyze
   * @param existingTags - Existing tags in the organization
   * @returns Suggested categories and tags
   */
  categorizeDocument(documentContent: DocumentContent, existingTags: string[]): Promise<DocumentCategorization>;

  /**
   * Analyze project timeline and predict delivery dates
   * @param projectData - Project data including tasks, dependencies, team capacity
   * @returns Timeline predictions and insights
   */
  predictProjectTimeline(projectData: ProjectAnalysisData): Promise<TimelinePrediction>;

  /**
   * Identify bottlenecks and optimization opportunities
   * @param processData - Process flow and performance data
   * @returns Bottleneck analysis and optimization suggestions
   */
  analyzeProcessBottlenecks(processData: ProcessAnalysisData): Promise<BottleneckAnalysis>;

  /**
   * Assess project risks and suggest mitigation strategies
   * @param projectData - Project data for risk assessment
   * @returns Risk assessment with mitigation recommendations
   */
  assessProjectRisks(projectData: ProjectAnalysisData): Promise<RiskAssessment>;

  /**
   * Prioritize tasks intelligently based on multiple factors
   * @param tasks - Tasks to prioritize
   * @param context - Project and organizational context
   * @returns Prioritized task list with reasoning
   */
  prioritizeTasks(tasks: Task[], context: PrioritizationContext): Promise<TaskPrioritization>;
}

/**
 * AI service configuration
 */
export interface AIConfig {
  enabled: boolean;
  provider: 'mock' | 'openai';
  apiKey?: string;
  model?: string;
}

/**
 * AI response wrapper for editable outputs
 */
export interface AIResponse<T> {
  data: T;
  confidence: number;
  editable: boolean;
  suggestions?: string[];
}

/**
 * Task creation suggestion from AI
 */
export interface TaskSuggestion extends Partial<Task> {
  confidence: number;
  reasoning?: string;
}

/**
 * Standup synthesis result
 */
export interface StandupSynthesis {
  summary: string;
  keyActivities: string[];
  blockers: string[];
  upcomingTasks: string[];
}

/**
 * Structured data extracted from meeting transcripts
 */
export interface TranscriptData {
  stakeholders: Stakeholder[];
  requirements: Requirement[];
  decisions: Decision[];
  actionItems: ActionItem[];
  keyTopics: string[];
  meetingType: 'requirements' | 'planning' | 'review' | 'standup' | 'other';
  confidence: number;
}

/**
 * Stakeholder information from transcript
 */
export interface Stakeholder {
  name: string;
  role: string;
  department?: string;
  keyContributions: string[];
}

/**
 * Requirement extracted from transcript
 */
export interface Requirement {
  id: string;
  description: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'functional' | 'non-functional' | 'business' | 'technical';
  stakeholder: string;
  acceptanceCriteria?: string[];
}

/**
 * Decision made during meeting
 */
export interface Decision {
  description: string;
  rationale: string;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  stakeholders: string[];
  followUpRequired: boolean;
}

/**
 * Action item from meeting
 */
export interface ActionItem {
  description: string;
  assignee?: string;
  dueDate?: Date;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  dependencies?: string[];
}

/**
 * Generated document content structure
 */
export interface DocumentContent {
  title: string;
  sections: DocumentSection[];
  metadata: DocumentMetadata;
  version: string;
}

/**
 * Document section structure
 */
export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  subsections?: DocumentSection[];
  type: 'text' | 'table' | 'list' | 'diagram' | 'requirements';
}

/**
 * Document metadata
 */
export interface DocumentMetadata {
  author: string;
  createdAt: Date;
  documentType: DocumentType;
  tags: string[];
  stakeholders: string[];
  relatedProjects: string[];
}

/**
 * Document categorization result
 */
export interface DocumentCategorization {
  primaryCategory: string;
  secondaryCategories: string[];
  suggestedTags: string[];
  confidence: number;
  reasoning: string;
}

/**
 * Project analysis data for AI insights
 */
export interface ProjectAnalysisData {
  project: Project;
  tasks: Task[];
  boards: Board[];
  teamMembers: TeamMember[];
  historicalData: HistoricalMetrics;
  dependencies: TaskDependency[];
}

/**
 * Team member information for analysis
 */
export interface TeamMember {
  id: string;
  name: string;
  role: string;
  capacity: number; // hours per week
  skills: string[];
  currentWorkload: number;
}

/**
 * Historical metrics for analysis
 */
export interface HistoricalMetrics {
  averageCycleTime: number;
  averageLeadTime: number;
  completionRate: number;
  velocityTrend: number[];
  qualityMetrics: QualityMetrics;
}

/**
 * Quality metrics
 */
export interface QualityMetrics {
  defectRate: number;
  reworkRate: number;
  customerSatisfaction: number;
}

/**
 * Task dependency information
 */
export interface TaskDependency {
  taskId: string;
  dependsOn: string[];
  blockedBy: string[];
  criticalPath: boolean;
}

/**
 * Timeline prediction result
 */
export interface TimelinePrediction {
  estimatedCompletion: Date;
  confidence: number;
  criticalPath: string[];
  riskFactors: RiskFactor[];
  milestones: Milestone[];
  resourceAllocation: ResourceAllocation[];
}

/**
 * Risk factor in timeline prediction
 */
export interface RiskFactor {
  description: string;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  probability: number;
  mitigation: string;
}

/**
 * Project milestone
 */
export interface Milestone {
  name: string;
  targetDate: Date;
  dependencies: string[];
  deliverables: string[];
}

/**
 * Resource allocation recommendation
 */
export interface ResourceAllocation {
  resource: string;
  allocation: number; // percentage
  timeframe: string;
  justification: string;
}

/**
 * Process analysis data
 */
export interface ProcessAnalysisData {
  boardId: string;
  tasks: Task[];
  flowMetrics: FlowMetrics;
  teamCapacity: TeamCapacity;
  historicalTrends: HistoricalTrends;
}

/**
 * Flow metrics for process analysis
 */
export interface FlowMetrics {
  cycleTime: number[];
  leadTime: number[];
  throughput: number[];
  workInProgress: number[];
  blockedTime: number[];
}

/**
 * Team capacity information
 */
export interface TeamCapacity {
  totalCapacity: number;
  utilization: number;
  skillDistribution: Record<string, number>;
  availabilityTrend: number[];
}

/**
 * Historical trends data
 */
export interface HistoricalTrends {
  performanceTrend: number[];
  qualityTrend: number[];
  velocityTrend: number[];
  satisfactionTrend: number[];
}

/**
 * Bottleneck analysis result
 */
export interface BottleneckAnalysis {
  bottlenecks: Bottleneck[];
  optimizationSuggestions: OptimizationSuggestion[];
  processEfficiency: number;
  improvementPotential: number;
}

/**
 * Identified bottleneck
 */
export interface Bottleneck {
  location: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  impact: string;
  rootCause: string;
  affectedTasks: string[];
}

/**
 * Process optimization suggestion
 */
export interface OptimizationSuggestion {
  description: string;
  expectedImpact: string;
  effort: 'HIGH' | 'MEDIUM' | 'LOW';
  priority: number;
  implementation: string[];
}

/**
 * Risk assessment result
 */
export interface RiskAssessment {
  overallRiskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  risks: ProjectRisk[];
  mitigationPlan: MitigationStrategy[];
  monitoringRecommendations: string[];
}

/**
 * Identified project risk
 */
export interface ProjectRisk {
  id: string;
  description: string;
  category: 'technical' | 'resource' | 'schedule' | 'quality' | 'external';
  probability: number;
  impact: number;
  riskScore: number;
  triggers: string[];
}

/**
 * Risk mitigation strategy
 */
export interface MitigationStrategy {
  riskId: string;
  strategy: string;
  actions: string[];
  owner: string;
  timeline: string;
  successCriteria: string[];
}

/**
 * Task prioritization context
 */
export interface PrioritizationContext {
  projectGoals: string[];
  deadlines: Record<string, Date>;
  resourceConstraints: ResourceConstraint[];
  stakeholderPriorities: StakeholderPriority[];
  businessValue: Record<string, number>;
}

/**
 * Resource constraint information
 */
export interface ResourceConstraint {
  resource: string;
  availability: number;
  skills: string[];
  timeframe: string;
}

/**
 * Stakeholder priority information
 */
export interface StakeholderPriority {
  stakeholder: string;
  priorities: string[];
  weight: number;
}

/**
 * Task prioritization result
 */
export interface TaskPrioritization {
  prioritizedTasks: PrioritizedTask[];
  reasoning: string;
  confidence: number;
  recommendations: string[];
}

/**
 * Prioritized task with reasoning
 */
export interface PrioritizedTask {
  taskId: string;
  priority: number;
  reasoning: string;
  businessValue: number;
  effort: number;
  dependencies: string[];
}
