// AI service layer that handles business logic and provider coordination
import type { 
  AIProvider, 
  AIConfig, 
  AIResponse, 
  TaskSuggestion, 
  StandupSynthesis,
  TranscriptData,
  DocumentContent,
  DocumentCategorization,
  ProjectAnalysisData,
  ProcessAnalysisData,
  TimelinePrediction,
  BottleneckAnalysis,
  RiskAssessment,
  TaskPrioritization,
  PrioritizationContext
} from './types';
import { AIProviderFactory } from './factory';
import type { Task, AuditLog } from '@autobotz-pm/db/src/generated/index.js';

/**
 * AI service that coordinates between different AI providers and handles business logic
 */
export class AIService {
  private provider: AIProvider;
  private config: AIConfig;

  constructor(config?: AIConfig) {
    this.config = config || AIProviderFactory.createConfigFromEnv();
    this.provider = AIProviderFactory.createProvider(this.config);
  }

  /**
   * Check if AI features are enabled
   * @returns true if AI features are available
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Convert specification to task suggestions
   * @param specification - The specification text to convert
   * @param orgId - Organization ID for context
   * @returns AI response with task suggestions
   */
  async convertSpecToTasks(specification: string, orgId: string): Promise<AIResponse<TaskSuggestion[]>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const tasks = await this.provider.specToTasks(specification);
      
      // Convert to task suggestions with confidence scores
      const suggestions: TaskSuggestion[] = tasks.map((task, index) => ({
        ...task,
        confidence: 0.8, // Mock confidence score
        reasoning: `Generated from specification analysis (item ${index + 1})`
      }));

      return {
        data: suggestions,
        confidence: 0.8,
        editable: true,
        suggestions: [
          'Review and modify task titles as needed',
          'Adjust priorities based on project requirements',
          'Add specific assignees and due dates'
        ]
      };
    } catch (error) {
      console.error('Error converting spec to tasks:', error);
      throw new Error('Failed to convert specification to tasks');
    }
  }

  /**
   * Convert email content to task
   * @param emailContent - The email content to parse
   * @param orgId - Organization ID for context
   * @returns AI response with task suggestion
   */
  async convertEmailToTask(emailContent: string, orgId: string): Promise<AIResponse<TaskSuggestion>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const task = await this.provider.emailToTask(emailContent);
      
      const suggestion: TaskSuggestion = {
        ...task,
        confidence: 0.75,
        reasoning: 'Extracted from email content analysis'
      };

      return {
        data: suggestion,
        confidence: 0.75,
        editable: true,
        suggestions: [
          'Verify extracted due date is correct',
          'Confirm priority level matches urgency',
          'Add relevant project and assignee'
        ]
      };
    } catch (error) {
      console.error('Error converting email to task:', error);
      throw new Error('Failed to convert email to task');
    }
  }

  /**
   * Generate standup synthesis from activities
   * @param activities - Recent audit log activities
   * @param orgId - Organization ID for context
   * @returns AI response with standup synthesis
   */
  async generateStandupSynthesis(activities: AuditLog[], orgId: string): Promise<AIResponse<StandupSynthesis>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const synthesis = await this.provider.standupSynthesis(activities);
      
      // Parse synthesis into structured format
      const standupData: StandupSynthesis = {
        summary: synthesis,
        keyActivities: this.extractKeyActivities(activities),
        blockers: this.extractBlockers(activities),
        upcomingTasks: this.extractUpcomingTasks(activities)
      };

      return {
        data: standupData,
        confidence: 0.85,
        editable: true,
        suggestions: [
          'Review and add any missing context',
          'Highlight important blockers or achievements',
          'Customize format for your team preferences'
        ]
      };
    } catch (error) {
      console.error('Error generating standup synthesis:', error);
      throw new Error('Failed to generate standup synthesis');
    }
  }

  /**
   * Extract key activities from audit logs
   * @private
   */
  private extractKeyActivities(activities: AuditLog[]): string[] {
    const actionCounts: Record<string, number> = {};
    
    activities.forEach(activity => {
      actionCounts[activity.action] = (actionCounts[activity.action] || 0) + 1;
    });

    return Object.entries(actionCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([action, count]) => `${action} (${count} times)`);
  }

  /**
   * Extract potential blockers from audit logs
   * @private
   */
  private extractBlockers(activities: AuditLog[]): string[] {
    // Look for activities that might indicate blockers
    const blockerActivities = activities.filter(activity => 
      activity.action.toLowerCase().includes('block') ||
      activity.action.toLowerCase().includes('error') ||
      activity.action.toLowerCase().includes('fail')
    );

    return blockerActivities.slice(0, 3).map(activity => 
      `${activity.entityType} ${activity.action}`
    );
  }

  /**
   * Extract upcoming tasks from audit logs
   * @private
   */
  private extractUpcomingTasks(activities: AuditLog[]): string[] {
    // Look for recently created or updated tasks
    const taskActivities = activities.filter(activity => 
      activity.entityType === 'Task' && 
      (activity.action === 'CREATE' || activity.action === 'UPDATE')
    );

    return taskActivities.slice(0, 5).map(activity => 
      `${activity.action} ${activity.entityType} (${activity.entityId})`
    );
  }

  /**
   * Generate document from transcript data
   * @param transcriptData - Structured transcript data
   * @param documentType - Type of document to generate
   * @param templateStructure - Optional template structure
   * @param orgId - Organization ID for context
   * @returns AI response with generated document
   */
  async generateDocument(
    transcriptData: any, 
    documentType: string, 
    templateStructure: any, 
    orgId: string
  ): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const documentContent = await this.provider.generateDocument(
        transcriptData, 
        documentType as any, 
        templateStructure
      );

      return {
        data: documentContent,
        confidence: 0.85,
        editable: true,
        suggestions: [
          'Review generated sections for accuracy',
          'Add specific details where needed',
          'Validate requirements against stakeholder needs',
          'Customize formatting and branding'
        ]
      };
    } catch (error) {
      console.error('Error generating document:', error);
      throw new Error('Failed to generate document from transcript');
    }
  }

  /**
   * Analyze transcript and extract structured data
   * @param transcriptContent - Raw transcript content
   * @param orgId - Organization ID for context
   * @returns AI response with structured transcript data
   */
  async analyzeTranscript(transcriptContent: string, orgId: string): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const transcriptData = await this.provider.analyzeTranscript(transcriptContent);

      return {
        data: transcriptData,
        confidence: 0.8,
        editable: true,
        suggestions: [
          'Verify stakeholder roles and departments',
          'Review extracted requirements for completeness',
          'Confirm action items and assignments',
          'Add missing context or clarifications'
        ]
      };
    } catch (error) {
      console.error('Error analyzing transcript:', error);
      throw new Error('Failed to analyze transcript content');
    }
  }

  /**
   * Extract tasks from document content
   * @param documentContent - Document content to analyze
   * @param documentType - Type of document
   * @param orgId - Organization ID for context
   * @returns AI response with extracted tasks
   */
  async extractTasksFromDocument(
    documentContent: any, 
    documentType: string, 
    orgId: string
  ): Promise<AIResponse<TaskSuggestion[]>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const tasks = await this.provider.extractTasksFromDocument(
        documentContent, 
        documentType as any
      );

      const suggestions: TaskSuggestion[] = tasks.map((task, index) => ({
        ...task,
        confidence: 0.75,
        reasoning: `Extracted from ${documentType} document section ${index + 1}`
      }));

      return {
        data: suggestions,
        confidence: 0.75,
        editable: true,
        suggestions: [
          'Review task descriptions for clarity',
          'Assign appropriate team members',
          'Set realistic due dates and priorities',
          'Link tasks to project boards'
        ]
      };
    } catch (error) {
      console.error('Error extracting tasks from document:', error);
      throw new Error('Failed to extract tasks from document');
    }
  }

  /**
   * Categorize document intelligently
   * @param documentContent - Document content to categorize
   * @param existingTags - Existing organizational tags
   * @param orgId - Organization ID for context
   * @returns AI response with categorization suggestions
   */
  async categorizeDocument(
    documentContent: any, 
    existingTags: string[], 
    orgId: string
  ): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const categorization = await this.provider.categorizeDocument(documentContent, existingTags);

      return {
        data: categorization,
        confidence: 0.8,
        editable: true,
        suggestions: [
          'Review suggested categories for accuracy',
          'Add custom tags specific to your organization',
          'Consider creating new categories if needed'
        ]
      };
    } catch (error) {
      console.error('Error categorizing document:', error);
      throw new Error('Failed to categorize document');
    }
  }

  /**
   * Predict project timeline with AI analysis
   * @param projectData - Project data for analysis
   * @param orgId - Organization ID for context
   * @returns AI response with timeline predictions
   */
  async predictProjectTimeline(projectData: any, orgId: string): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const prediction = await this.provider.predictProjectTimeline(projectData);

      return {
        data: prediction,
        confidence: 0.7,
        editable: true,
        suggestions: [
          'Review critical path dependencies',
          'Validate resource allocation assumptions',
          'Consider external factors and risks',
          'Update estimates based on team feedback'
        ]
      };
    } catch (error) {
      console.error('Error predicting project timeline:', error);
      throw new Error('Failed to predict project timeline');
    }
  }

  /**
   * Analyze process bottlenecks
   * @param processData - Process flow and performance data
   * @param orgId - Organization ID for context
   * @returns AI response with bottleneck analysis
   */
  async analyzeProcessBottlenecks(processData: any, orgId: string): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const analysis = await this.provider.analyzeProcessBottlenecks(processData);

      return {
        data: analysis,
        confidence: 0.8,
        editable: true,
        suggestions: [
          'Validate identified bottlenecks with team',
          'Prioritize optimization suggestions by impact',
          'Consider resource constraints in implementation',
          'Monitor metrics after implementing changes'
        ]
      };
    } catch (error) {
      console.error('Error analyzing process bottlenecks:', error);
      throw new Error('Failed to analyze process bottlenecks');
    }
  }

  /**
   * Assess project risks with AI analysis
   * @param projectData - Project data for risk assessment
   * @param orgId - Organization ID for context
   * @returns AI response with risk assessment
   */
  async assessProjectRisks(projectData: any, orgId: string): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const assessment = await this.provider.assessProjectRisks(projectData);

      return {
        data: assessment,
        confidence: 0.75,
        editable: true,
        suggestions: [
          'Review risk probabilities with stakeholders',
          'Customize mitigation strategies for your context',
          'Set up monitoring for identified triggers',
          'Regular risk assessment updates recommended'
        ]
      };
    } catch (error) {
      console.error('Error assessing project risks:', error);
      throw new Error('Failed to assess project risks');
    }
  }

  /**
   * Prioritize tasks intelligently
   * @param tasks - Tasks to prioritize
   * @param context - Prioritization context
   * @param orgId - Organization ID for context
   * @returns AI response with task prioritization
   */
  async prioritizeTasks(tasks: any[], context: any, orgId: string): Promise<AIResponse<any>> {
    if (!this.isEnabled()) {
      throw new Error('AI features are not enabled');
    }

    try {
      const prioritization = await this.provider.prioritizeTasks(tasks, context);

      return {
        data: prioritization,
        confidence: 0.8,
        editable: true,
        suggestions: [
          'Review prioritization reasoning',
          'Adjust based on changing business needs',
          'Consider team capacity and skills',
          'Validate with stakeholder priorities'
        ]
      };
    } catch (error) {
      console.error('Error prioritizing tasks:', error);
      throw new Error('Failed to prioritize tasks');
    }
  }

  /**
   * Update AI configuration
   * @param newConfig - New configuration to apply
   */
  updateConfig(newConfig: Partial<AIConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.provider = AIProviderFactory.createProvider(this.config);
  }
}
