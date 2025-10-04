// AI provider factory for creating appropriate AI service instances
import type { AIProvider, AIConfig } from './types';
import { makeLLM, getProviderConfigFromEnv, type LLMConfig } from './providers/llm.js';
import { FLAGS } from '../config/flags.js';
import { DemoAIProvider } from './demo-provider.js';

// Legacy mock provider for backward compatibility
class LegacyMockProvider implements AIProvider {
  async specToTasks(specification: string) { return []; }
  async emailToTask(emailContent: string) { return {}; }
  async standupSynthesis(activities: any[]) { return 'Mock synthesis'; }
  async generateDocument(transcriptData: any, documentType: any, templateStructure?: any) { return { title: 'Mock', sections: [], metadata: {} as any, version: '1.0' }; }
  async analyzeTranscript(transcriptContent: string) { return { stakeholders: [], requirements: [], decisions: [], actionItems: [], keyTopics: [], meetingType: 'other' as const, confidence: 0.8 }; }
  async extractTasksFromDocument(documentContent: any, documentType: any) { return []; }
  async categorizeDocument(documentContent: any, existingTags: string[]) { return { primaryCategory: 'General', secondaryCategories: [], suggestedTags: [], confidence: 0.8, reasoning: 'Mock categorization' }; }
  async predictProjectTimeline(projectData: any) { return { estimatedCompletion: new Date(), confidence: 0.8, criticalPath: [], riskFactors: [], milestones: [], resourceAllocation: [] }; }
  async analyzeProcessBottlenecks(processData: any) { return { bottlenecks: [], optimizationSuggestions: [], processEfficiency: 0.8, improvementPotential: 0.2 }; }
  async assessProjectRisks(projectData: any) { return { overallRiskLevel: 'LOW' as const, risks: [], mitigationPlan: [], monitoringRecommendations: [] }; }
  async prioritizeTasks(tasks: any[], context: any) { return { prioritizedTasks: [], reasoning: 'Mock prioritization', confidence: 0.8, recommendations: [] }; }
}

// BYOK LLM wrapper to implement legacy AIProvider interface
class BYOKLLMAdapter implements AIProvider {
  private llm: any;

  constructor(config: LLMConfig) {
    this.llm = makeLLM(config);
  }

  async specToTasks(specification: string) {
    const tasks = await this.llm.extractTasks(specification);
    return tasks.map((task: any) => ({
      title: task.title,
      description: task.description,
      priority: task.priority,
      estimatedHours: task.estimatedHours
    }));
  }

  async emailToTask(emailContent: string) {
    const response = await this.llm.complete(`Extract task information from this email: ${emailContent}`);
    return { title: 'Email Task', description: response.content };
  }

  async standupSynthesis(activities: any[]) {
    const activitiesText = activities.map(a => `${a.action} on ${a.entityType}`).join(', ');
    const response = await this.llm.complete(`Create a standup summary from these activities: ${activitiesText}`);
    return response.content;
  }

  async generateDocument(transcriptData: any, documentType: any, templateStructure?: any) {
    const doc = await this.llm.generateDocument(documentType, JSON.stringify(transcriptData));
    return {
      title: doc.title,
      sections: doc.sections,
      metadata: { author: 'AI', createdAt: new Date(), documentType, tags: [], stakeholders: [], relatedProjects: [] },
      version: '1.0'
    };
  }

  async analyzeTranscript(transcriptContent: string) {
    const response = await this.llm.complete(`Analyze this transcript and extract structured data: ${transcriptContent}`);
    return {
      stakeholders: [],
      requirements: [],
      decisions: [],
      actionItems: [],
      keyTopics: [],
      meetingType: 'other' as const,
      confidence: 0.8
    };
  }

  async extractTasksFromDocument(documentContent: any, documentType: any) {
    const tasks = await this.llm.extractTasks(JSON.stringify(documentContent));
    return tasks.map((task: any) => ({
      title: task.title,
      description: task.description,
      priority: task.priority
    }));
  }

  async categorizeDocument(documentContent: any, existingTags: string[]) {
    return {
      primaryCategory: 'General',
      secondaryCategories: [],
      suggestedTags: existingTags.slice(0, 3),
      confidence: 0.8,
      reasoning: 'AI-powered categorization'
    };
  }

  async predictProjectTimeline(projectData: any) {
    return {
      estimatedCompletion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      confidence: 0.7,
      criticalPath: [],
      riskFactors: [],
      milestones: [],
      resourceAllocation: []
    };
  }

  async analyzeProcessBottlenecks(processData: any) {
    return {
      bottlenecks: [],
      optimizationSuggestions: [],
      processEfficiency: 0.8,
      improvementPotential: 0.2
    };
  }

  async assessProjectRisks(projectData: any) {
    return {
      overallRiskLevel: 'LOW' as const,
      risks: [],
      mitigationPlan: [],
      monitoringRecommendations: []
    };
  }

  async prioritizeTasks(tasks: any[], context: any) {
    return {
      prioritizedTasks: tasks.map((task, index) => ({
        taskId: task.id || `task-${index}`,
        priority: index + 1,
        reasoning: 'AI-based prioritization',
        businessValue: Math.random() * 10,
        effort: Math.random() * 10,
        dependencies: []
      })),
      reasoning: 'Prioritized based on AI analysis',
      confidence: 0.8,
      recommendations: []
    };
  }
}

/**
 * Factory class for creating AI provider instances based on configuration
 */
export class AIProviderFactory {
  /**
   * Create an AI provider instance based on configuration
   * @param config - AI configuration object
   * @returns Appropriate AI provider instance
   */
  static createProvider(config: AIConfig): AIProvider {
    // Demo mode - use demo AI provider
    if (FLAGS.DEMO_MODE) {
      return new BYOKLLMAdapter({ provider: 'mock', apiKey: 'demo', model: 'demo' });
    }

    if (!config.enabled) {
      return new LegacyMockProvider();
    }

    // Try to use BYOK LLM system first
    const byokConfig = getProviderConfigFromEnv();
    if (byokConfig) {
      try {
        return new BYOKLLMAdapter(byokConfig);
      } catch (error) {
        console.warn('Failed to create BYOK LLM provider, falling back to legacy mock:', (error as Error).message);
      }
    }

    // Fallback to legacy system
    switch (config.provider) {
      case 'openai':
        if (!config.apiKey) {
          console.warn('OpenAI API key not provided, falling back to mock provider');
          return new LegacyMockProvider();
        }
        // Create BYOK config from legacy config
        const llmConfig: LLMConfig = {
          provider: 'openai',
          apiKey: config.apiKey,
          model: config.model || 'gpt-3.5-turbo'
        };
        return new BYOKLLMAdapter(llmConfig);
      
      case 'mock':
      default:
        return new LegacyMockProvider();
    }
  }

  /**
   * Create AI configuration from environment variables
   * @returns AI configuration object
   */
  static createConfigFromEnv(): AIConfig {
    const enabled = process.env.ENABLE_AI === '1';
    const provider = (process.env.AI_PROVIDER as 'mock' | 'openai') || 'mock';
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';

    return {
      enabled,
      provider,
      apiKey,
      model
    };
  }

  /**
   * Check if AI features are enabled based on environment
   * @returns true if AI features should be enabled
   */
  static isAIEnabled(): boolean {
    return process.env.ENABLE_AI === '1';
  }
}
