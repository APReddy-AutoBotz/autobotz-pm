import { LLM, LLMConfig, LLMResponse, LLMCompletionOptions, GeneratedDoc, FlowPair, TaskSuggestion, LLMProviderError } from './llm.js';

export class OpenAIProvider extends LLM {
  private baseUrl: string;

  constructor(config: LLMConfig) {
    super(config);
    this.validateConfig();
    this.baseUrl = config.baseUrl || 'https://api.openai.com/v1';
  }

  async complete(prompt: string, opts: LLMCompletionOptions = {}): Promise<LLMResponse> {
    try {
      const messages = [];
      
      if (opts.systemPrompt) {
        messages.push({ role: 'system', content: opts.systemPrompt });
      }
      
      messages.push({ role: 'user', content: prompt });

      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
          ...(this.config.orgId && { 'OpenAI-Organization': this.config.orgId }),
        },
        body: JSON.stringify({
          model: this.config.model,
          messages,
          temperature: opts.temperature ?? this.config.temperature ?? 0.7,
          max_tokens: opts.maxTokens ?? this.config.maxTokens ?? 2048,
          stream: opts.stream ?? false,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new LLMProviderError(
          `OpenAI API error: ${errorData.error?.message || response.statusText}`,
          'openai',
          response.status,
          new Error(JSON.stringify(errorData))
        );
      }

      const data = await response.json();
      
      return {
        content: data.choices[0]?.message?.content || '',
        usage: {
          promptTokens: data.usage?.prompt_tokens || 0,
          completionTokens: data.usage?.completion_tokens || 0,
          totalTokens: data.usage?.total_tokens || 0,
        },
        model: data.model,
        finishReason: data.choices[0]?.finish_reason || 'stop',
      };
    } catch (error) {
      if (error instanceof LLMProviderError) {
        throw error;
      }
      throw new LLMProviderError(
        `Failed to complete OpenAI request: ${error.message}`,
        'openai',
        undefined,
        error
      );
    }
  }

  async generateDocument(type: 'BRD' | 'PDD' | 'PRD', notes: string, hints: string[] = []): Promise<GeneratedDoc> {
    const systemPrompt = this.getDocumentSystemPrompt(type);
    const userPrompt = this.buildDocumentPrompt(type, notes, hints);

    const response = await this.complete(userPrompt, { 
      systemPrompt,
      temperature: 0.3,
      maxTokens: 4000 
    });

    return this.parseDocumentResponse(type, response.content);
  }

  async generateFlow(source: 'notes' | 'project', input: string): Promise<FlowPair> {
    const systemPrompt = `You are a process analyst expert. Generate As-Is and To-Be process flows based on the provided ${source}.
    
    Return a JSON object with this structure:
    {
      "asIs": {
        "nodes": [{"id": "1", "label": "Start", "type": "start", "position": {"x": 0, "y": 0}}],
        "edges": [{"id": "e1", "from": "1", "to": "2", "label": ""}]
      },
      "toBe": {
        "nodes": [{"id": "1", "label": "Start", "type": "start", "position": {"x": 0, "y": 0}}],
        "edges": [{"id": "e1", "from": "1", "to": "2", "label": ""}]
      },
      "improvements": ["Automated approval process", "Reduced manual steps"]
    }`;

    const userPrompt = `Generate process flows from this ${source}:\n\n${input}`;

    const response = await this.complete(userPrompt, { 
      systemPrompt,
      temperature: 0.4,
      maxTokens: 3000 
    });

    try {
      return JSON.parse(response.content);
    } catch (error) {
      throw new LLMProviderError(
        'Failed to parse flow generation response',
        'openai',
        undefined,
        error
      );
    }
  }

  async extractTasks(specification: string): Promise<TaskSuggestion[]> {
    const systemPrompt = `You are a project manager. Extract actionable tasks from the specification.
    
    Return a JSON array of tasks with this structure:
    [
      {
        "title": "Task title",
        "description": "Detailed description",
        "priority": "high|medium|low",
        "estimatedHours": 8
      }
    ]`;

    const userPrompt = `Extract tasks from this specification:\n\n${specification}`;

    const response = await this.complete(userPrompt, { 
      systemPrompt,
      temperature: 0.2,
      maxTokens: 2000 
    });

    try {
      return JSON.parse(response.content);
    } catch (error) {
      throw new LLMProviderError(
        'Failed to parse task extraction response',
        'openai',
        undefined,
        error
      );
    }
  }

  private getDocumentSystemPrompt(type: 'BRD' | 'PDD' | 'PRD'): string {
    const prompts = {
      BRD: 'You are a business analyst expert. Create comprehensive Business Requirements Documents with clear sections for business objectives, stakeholder needs, functional requirements, and success criteria.',
      PDD: 'You are a process analyst expert. Create detailed Process Definition Documents that map current processes, identify inefficiencies, and propose optimized workflows.',
      PRD: 'You are a product manager expert. Create thorough Product Requirements Documents with user stories, acceptance criteria, technical specifications, and implementation priorities.'
    };

    return prompts[type] + '\n\nReturn a JSON object with: title, content, sections (array of {id, title, body}), and extractedTasks (array of {title, description, priority}).';
  }

  private buildDocumentPrompt(type: string, notes: string, hints: string[]): string {
    let prompt = `Create a ${type} document based on these notes:\n\n${notes}`;
    
    if (hints.length > 0) {
      prompt += `\n\nAdditional context and hints:\n${hints.join('\n')}`;
    }

    return prompt;
  }

  private parseDocumentResponse(type: 'BRD' | 'PDD' | 'PRD', content: string): GeneratedDoc {
    try {
      const parsed = JSON.parse(content);
      return {
        type,
        title: parsed.title || `Generated ${type}`,
        content: parsed.content || content,
        sections: parsed.sections || [
          { id: '1', title: 'Overview', body: content }
        ],
        extractedTasks: parsed.extractedTasks || []
      };
    } catch (error) {
      // Fallback if JSON parsing fails
      return {
        type,
        title: `Generated ${type}`,
        content,
        sections: [
          { id: '1', title: 'Generated Content', body: content }
        ],
        extractedTasks: []
      };
    }
  }
}