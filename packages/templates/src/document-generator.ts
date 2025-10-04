/**
 * Document Generation Service
 * Assembles professional documents from extracted requirements
 */

import { TemplateEngine } from './template-engine';
import { TemplateRegistry } from './template-registry';
import {
  DocumentType,
  TemplateDefinition,
  RenderContext,
  RenderedDocument,
  RenderedSection
} from './types';

export interface ExtractedRequirement {
  id: string;
  type: string;
  category: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  sources: any[];
  acceptanceCriteria?: string[];
  stakeholders?: string[];
}

export interface DocumentGenerationRequest {
  documentType: DocumentType;
  templateId?: string;
  requirements: ExtractedRequirement[];
  stakeholders?: any[];
  metadata?: Record<string, any>;
  customVariables?: Record<string, any>;
}

export interface DocumentGenerationResult {
  document: RenderedDocument;
  statistics: DocumentStatistics;
  warnings: string[];
}

export interface DocumentStatistics {
  totalRequirements: number;
  requirementsByType: Record<string, number>;
  requirementsByPriority: Record<string, number>;
  averageConfidence: number;
  sectionsPopulated: number;
  totalSections: number;
  completionPercentage: number;
}


export class DocumentGenerator {
  private templateEngine: TemplateEngine;
  private templateRegistry: TemplateRegistry;

  constructor() {
    this.templateEngine = new TemplateEngine();
    this.templateRegistry = new TemplateRegistry();
  }

  /**
   * Generate a professional document from extracted requirements
   */
  async generateDocument(request: DocumentGenerationRequest): Promise<DocumentGenerationResult> {
    const warnings: string[] = [];

    // Get template
    const template = await this.getTemplate(request.documentType, request.templateId);
    
    // Build render context from requirements
    const context = this.buildRenderContext(request, warnings);
    
    // Validate context
    const validation = this.templateEngine.validate(template, context);
    if (!validation.isValid) {
      warnings.push(...validation.errors.map(e => `${e.sectionId}: ${e.message}`));
    }
    warnings.push(...validation.warnings.map(w => `${w.sectionId}: ${w.message}`));

    // Render document
    const document = this.templateEngine.render(template, context);
    
    // Add cross-references
    this.addCrossReferences(document);
    
    // Calculate statistics
    const statistics = this.calculateStatistics(request.requirements, document, template);

    return {
      document,
      statistics,
      warnings
    };
  }

  /**
   * Get template by type and optional ID
   */
  private async getTemplate(
    documentType: DocumentType,
    templateId?: string
  ): Promise<TemplateDefinition> {
    if (templateId) {
      const template = await this.templateRegistry.getTemplate(templateId);
      if (template) {
        return template;
      }
    }
    
    // Get default template for document type
    const defaultTemplate = await this.templateRegistry.getDefaultTemplate(documentType);
    if (!defaultTemplate) {
      throw new Error(`No default template found for document type: ${documentType}`);
    }
    return defaultTemplate;
  }

  /**
   * Build render context from requirements and metadata
   */
  private buildRenderContext(
    request: DocumentGenerationRequest,
    warnings: string[]
  ): RenderContext {
    const variables: Record<string, any> = {
      ...request.customVariables
    };

    // Populate sections based on document type
    switch (request.documentType) {
      case 'BRD':
        this.populateBRDSections(variables, request, warnings);
        break;
      case 'PRD':
        this.populatePRDSections(variables, request, warnings);
        break;
      case 'PDD':
        this.populatePDDSections(variables, request, warnings);
        break;
      case 'SDD':
        this.populateSDDSections(variables, request, warnings);
        break;
      case 'ADLC':
        this.populateADLCSections(variables, request, warnings);
        break;
    }

    return {
      variables,
      requirements: request.requirements,
      stakeholders: request.stakeholders,
      metadata: request.metadata
    };
  }


  /**
   * Populate BRD-specific sections
   */
  private populateBRDSections(
    variables: Record<string, any>,
    request: DocumentGenerationRequest,
    warnings: string[]
  ): void {
    const reqs = request.requirements;

    // Executive Summary
    variables['executive_summary'] = this.generateExecutiveSummary(reqs);

    // Problem Statement
    const problemReqs = reqs.filter(r => r.type === 'problem' || r.category === 'problem');
    variables['problem_statement'] = this.formatRequirementsList(problemReqs);

    // Business Objectives
    const objectiveReqs = reqs.filter(r => r.type === 'objective' || r.category === 'goal');
    variables['objectives'] = this.formatRequirementsList(objectiveReqs);

    // Stakeholders
    variables['stakeholders'] = this.formatStakeholders(request.stakeholders || []);

    // Scope
    const scopeInReqs = reqs.filter(r => r.category === 'scope-in');
    const scopeOutReqs = reqs.filter(r => r.category === 'scope-out');
    variables['scope'] = this.formatScope(scopeInReqs, scopeOutReqs);

    // Business Rules
    const businessRules = reqs.filter(r => r.type === 'business-rule');
    variables['business_rules'] = this.formatRequirementsList(businessRules);

    // User Stories
    const userStories = reqs.filter(r => r.type === 'user-story');
    variables['user_stories'] = this.formatUserStories(userStories);

    // Non-Functional Requirements
    const nfrs = reqs.filter(r => r.category === 'nfr');
    variables['nfrs'] = this.formatRequirementsList(nfrs);

    // Risks
    const risks = reqs.filter(r => r.type === 'risk');
    variables['risks'] = this.formatRisks(risks);

    // Assumptions
    const assumptions = reqs.filter(r => r.type === 'assumption');
    variables['assumptions'] = this.formatRequirementsList(assumptions);

    // Dependencies
    const dependencies = reqs.filter(r => r.type === 'dependency');
    variables['dependencies'] = this.formatRequirementsList(dependencies);

    // Timeline
    variables['timeline'] = this.generateTimeline(request.metadata);

    // Add warnings for missing critical sections
    if (problemReqs.length === 0) {
      warnings.push('No problem statement requirements found');
    }
    if (objectiveReqs.length === 0) {
      warnings.push('No business objectives found');
    }
  }

  /**
   * Populate PRD-specific sections
   */
  private populatePRDSections(
    variables: Record<string, any>,
    request: DocumentGenerationRequest,
    warnings: string[]
  ): void {
    const reqs = request.requirements;

    // Product Vision
    const visionReqs = reqs.filter(r => r.category === 'vision' || r.type === 'vision');
    variables['vision'] = this.formatRequirementsList(visionReqs);

    // User Personas
    const personas = reqs.filter(r => r.type === 'persona');
    variables['personas'] = this.formatPersonas(personas);

    // Feature List
    const features = reqs.filter(r => r.type === 'feature');
    variables['features'] = this.formatFeatureList(features);

    // Detailed Requirements
    variables['detailed_requirements'] = this.formatDetailedRequirements(reqs);

    // Non-Functional Requirements
    const nfrs = reqs.filter(r => r.category === 'nfr');
    variables['nfrs'] = this.formatRequirementsList(nfrs);

    // Analytics Plan
    const kpis = reqs.filter(r => r.type === 'kpi');
    variables['analytics'] = this.formatAnalyticsPlan(kpis);

    // Rollout Plan
    variables['rollout'] = this.generateRolloutPlan(request.metadata);

    // Risks
    const risks = reqs.filter(r => r.type === 'risk');
    variables['risks'] = this.formatRisks(risks);

    if (features.length === 0) {
      warnings.push('No features found in requirements');
    }
  }

  /**
   * Populate PDD-specific sections
   */
  private populatePDDSections(
    variables: Record<string, any>,
    request: DocumentGenerationRequest,
    warnings: string[]
  ): void {
    const reqs = request.requirements;

    // Process Overview
    variables['process_overview'] = this.generateProcessOverview(reqs);

    // Applications
    const systems = reqs.filter(r => r.type === 'system' || r.category === 'system');
    variables['applications'] = this.formatSystemsList(systems);

    // Detailed Steps
    const steps = reqs.filter(r => r.type === 'process-step');
    variables['detailed_steps'] = this.formatProcessSteps(steps);

    // Business Rules
    const businessRules = reqs.filter(r => r.type === 'business-rule');
    variables['business_rules'] = this.formatRequirementsList(businessRules);

    // Exception Handling
    const exceptions = reqs.filter(r => r.type === 'exception' || r.category === 'error');
    variables['exception_handling'] = this.formatExceptions(exceptions);

    // Data I/O
    const dataEntities = reqs.filter(r => r.type === 'data-entity');
    variables['data_io'] = this.formatDataIO(dataEntities);

    // Security
    const securityReqs = reqs.filter(r => r.category === 'security');
    variables['security'] = this.formatRequirementsList(securityReqs);

    // Performance
    const performanceReqs = reqs.filter(r => r.category === 'performance');
    variables['performance'] = this.formatRequirementsList(performanceReqs);

    if (steps.length === 0) {
      warnings.push('No process steps found');
    }
  }

  /**
   * Populate SDD-specific sections
   */
  private populateSDDSections(
    variables: Record<string, any>,
    request: DocumentGenerationRequest,
    warnings: string[]
  ): void {
    const reqs = request.requirements;

    // Architecture Overview
    variables['architecture'] = this.generateArchitectureOverview(reqs);

    // Components
    const components = reqs.filter(r => r.type === 'component');
    variables['components'] = this.formatComponents(components);

    // Sequence Diagrams
    variables['sequence_diagrams'] = this.generateSequenceDiagrams(reqs);

    // API Contracts
    const apiReqs = reqs.filter(r => r.type === 'api' || r.category === 'api');
    variables['api_contracts'] = this.formatAPIContracts(apiReqs);

    // Data Model
    const dataEntities = reqs.filter(r => r.type === 'data-entity');
    variables['data_model'] = this.formatDataModel(dataEntities);

    // Observability
    const monitoringReqs = reqs.filter(r => r.category === 'monitoring');
    variables['observability'] = this.formatRequirementsList(monitoringReqs);

    // Security
    const securityReqs = reqs.filter(r => r.category === 'security');
    variables['security'] = this.formatRequirementsList(securityReqs);

    // Deployment
    const deploymentReqs = reqs.filter(r => r.category === 'deployment');
    variables['deployment'] = this.formatRequirementsList(deploymentReqs);

    if (components.length === 0) {
      warnings.push('No components found in requirements');
    }
  }

  /**
   * Populate ADLC-specific sections
   */
  private populateADLCSections(
    variables: Record<string, any>,
    request: DocumentGenerationRequest,
    warnings: string[]
  ): void {
    const reqs = request.requirements;

    // Problem Frame
    variables['problem_frame'] = this.generateProblemFrame(reqs);

    // Agent Roles
    const agentRoles = reqs.filter(r => r.type === 'agent-role');
    variables['agent_roles'] = this.formatAgentRoles(agentRoles);

    // Tool Schema
    const tools = reqs.filter(r => r.type === 'tool');
    variables['tool_schema'] = this.formatToolSchema(tools);

    // Knowledge Policy
    const knowledgeReqs = reqs.filter(r => r.category === 'knowledge');
    variables['knowledge_policy'] = this.formatRequirementsList(knowledgeReqs);

    // Guardrails
    const guardrails = reqs.filter(r => r.type === 'guardrail');
    variables['guardrails'] = this.formatGuardrails(guardrails);

    // Autonomy Tier
    variables['autonomy_tier'] = this.determineAutonomyTier(reqs);

    // Reasoning Strategy
    variables['reasoning_strategy'] = this.generateReasoningStrategy(reqs);

    // KPIs
    const kpis = reqs.filter(r => r.type === 'kpi');
    variables['kpis'] = this.formatRequirementsList(kpis);

    // Failure Modes
    const failures = reqs.filter(r => r.type === 'failure-mode');
    variables['failure_modes'] = this.formatFailureModes(failures);

    // Compliance
    const complianceReqs = reqs.filter(r => r.category === 'compliance');
    variables['compliance'] = this.formatRequirementsList(complianceReqs);
  }


  /**
   * Add cross-references between sections
   */
  private addCrossReferences(document: RenderedDocument): void {
    const sectionMap = new Map<string, RenderedSection>();
    
    // Build section map
    const buildMap = (sections: RenderedSection[]) => {
      for (const section of sections) {
        sectionMap.set(section.sectionId, section);
        if (section.subsections) {
          buildMap(section.subsections);
        }
      }
    };
    buildMap(document.content);

    // Add cross-references
    for (const section of document.content) {
      this.processCrossReferences(section, sectionMap);
    }
  }

  /**
   * Process cross-references in a section
   */
  private processCrossReferences(
    section: RenderedSection,
    sectionMap: Map<string, RenderedSection>
  ): void {
    // Replace section references with links
    section.content = section.content.replace(
      /\[ref:([^\]]+)\]/g,
      (match, sectionId) => {
        const targetSection = sectionMap.get(sectionId);
        if (targetSection) {
          return `[${targetSection.title}](#${sectionId})`;
        }
        return match;
      }
    );

    // Process subsections
    if (section.subsections) {
      for (const subsection of section.subsections) {
        this.processCrossReferences(subsection, sectionMap);
      }
    }
  }

  /**
   * Calculate document statistics
   */
  private calculateStatistics(
    requirements: ExtractedRequirement[],
    document: RenderedDocument,
    template: TemplateDefinition
  ): DocumentStatistics {
    const requirementsByType: Record<string, number> = {};
    const requirementsByPriority: Record<string, number> = {};
    let totalConfidence = 0;

    for (const req of requirements) {
      requirementsByType[req.type] = (requirementsByType[req.type] || 0) + 1;
      requirementsByPriority[req.priority] = (requirementsByPriority[req.priority] || 0) + 1;
      totalConfidence += req.confidence;
    }

    const totalSections = this.countSections(template.sections);
    const sectionsPopulated = this.countPopulatedSections(document.content);

    return {
      totalRequirements: requirements.length,
      requirementsByType,
      requirementsByPriority,
      averageConfidence: requirements.length > 0 ? totalConfidence / requirements.length : 0,
      sectionsPopulated,
      totalSections,
      completionPercentage: totalSections > 0 ? (sectionsPopulated / totalSections) * 100 : 0
    };
  }

  /**
   * Count total sections in template
   */
  private countSections(sections: any[]): number {
    let count = sections.length;
    for (const section of sections) {
      if (section.subsections) {
        count += this.countSections(section.subsections);
      }
    }
    return count;
  }

  /**
   * Count populated sections in rendered document
   */
  private countPopulatedSections(sections: RenderedSection[]): number {
    let count = 0;
    for (const section of sections) {
      if (section.content && section.content.trim().length > 0) {
        count++;
      }
      if (section.subsections) {
        count += this.countPopulatedSections(section.subsections);
      }
    }
    return count;
  }

  // Formatting helper methods

  private generateExecutiveSummary(requirements: ExtractedRequirement[]): string {
    const objectives = requirements.filter(r => r.category === 'goal');
    const scope = requirements.filter(r => r.category === 'scope-in');
    
    let summary = 'This document outlines the business requirements for the proposed solution.\n\n';
    
    if (objectives.length > 0) {
      summary += `**Key Objectives:**\n${objectives.map(o => `- ${o.description}`).join('\n')}\n\n`;
    }
    
    if (scope.length > 0) {
      summary += `**Scope:**\n${scope.map(s => `- ${s.description}`).join('\n')}`;
    }
    
    return summary;
  }

  private formatRequirementsList(requirements: ExtractedRequirement[]): string {
    if (requirements.length === 0) {
      return '_No requirements specified._';
    }
    
    return requirements
      .map((req, index) => {
        let text = `${index + 1}. **${req.title}**\n   ${req.description}`;
        if (req.acceptanceCriteria && req.acceptanceCriteria.length > 0) {
          text += `\n   **Acceptance Criteria:**\n${req.acceptanceCriteria.map(ac => `   - ${ac}`).join('\n')}`;
        }
        return text;
      })
      .join('\n\n');
  }

  private formatStakeholders(stakeholders: any[]): string {
    if (stakeholders.length === 0) {
      return '_No stakeholders identified._';
    }
    
    const rows = stakeholders.map(s => ({
      Name: s.name || 'Unknown',
      Role: s.role || 'Unknown',
      Responsibility: s.responsibility || 'TBD'
    }));
    
    return this.formatTable(rows, ['Name', 'Role', 'Responsibility']);
  }

  private formatScope(scopeIn: ExtractedRequirement[], scopeOut: ExtractedRequirement[]): string {
    let text = '**In Scope:**\n';
    text += scopeIn.length > 0 
      ? scopeIn.map((s, i) => `${i + 1}. ${s.description}`).join('\n')
      : '_No items specified._';
    
    text += '\n\n**Out of Scope:**\n';
    text += scopeOut.length > 0
      ? scopeOut.map((s, i) => `${i + 1}. ${s.description}`).join('\n')
      : '_No items specified._';
    
    return text;
  }

  private formatUserStories(userStories: ExtractedRequirement[]): string {
    if (userStories.length === 0) {
      return '_No user stories defined._';
    }
    
    return userStories
      .map((story, index) => {
        let text = `### User Story ${index + 1}: ${story.title}\n\n`;
        text += `${story.description}\n\n`;
        if (story.acceptanceCriteria && story.acceptanceCriteria.length > 0) {
          text += `**Acceptance Criteria:**\n${story.acceptanceCriteria.map(ac => `- ${ac}`).join('\n')}`;
        }
        return text;
      })
      .join('\n\n');
  }

  private formatRisks(risks: ExtractedRequirement[]): string {
    if (risks.length === 0) {
      return '_No risks identified._';
    }
    
    const rows = risks.map(r => ({
      Risk: r.title,
      Description: r.description,
      Priority: r.priority.toUpperCase(),
      Mitigation: 'TBD'
    }));
    
    return this.formatTable(rows, ['Risk', 'Description', 'Priority', 'Mitigation']);
  }

  private generateTimeline(metadata?: Record<string, any>): string {
    const startDate = metadata?.startDate || 'TBD';
    const endDate = metadata?.endDate || 'TBD';
    const milestones = metadata?.milestones || [];
    
    let text = `**Project Timeline:**\n`;
    text += `- Start Date: ${startDate}\n`;
    text += `- End Date: ${endDate}\n\n`;
    
    if (milestones.length > 0) {
      text += `**Key Milestones:**\n`;
      text += milestones.map((m: any) => `- ${m.name}: ${m.date}`).join('\n');
    }
    
    return text;
  }

  private formatPersonas(personas: ExtractedRequirement[]): string {
    if (personas.length === 0) {
      return '_No personas defined._';
    }
    
    return personas
      .map(p => `### ${p.title}\n\n${p.description}`)
      .join('\n\n');
  }

  private formatFeatureList(features: ExtractedRequirement[]): string {
    if (features.length === 0) {
      return '_No features defined._';
    }
    
    const byPriority = {
      high: features.filter(f => f.priority === 'high'),
      medium: features.filter(f => f.priority === 'medium'),
      low: features.filter(f => f.priority === 'low')
    };
    
    let text = '';
    if (byPriority.high.length > 0) {
      text += '**High Priority:**\n' + byPriority.high.map(f => `- ${f.title}: ${f.description}`).join('\n') + '\n\n';
    }
    if (byPriority.medium.length > 0) {
      text += '**Medium Priority:**\n' + byPriority.medium.map(f => `- ${f.title}: ${f.description}`).join('\n') + '\n\n';
    }
    if (byPriority.low.length > 0) {
      text += '**Low Priority:**\n' + byPriority.low.map(f => `- ${f.title}: ${f.description}`).join('\n');
    }
    
    return text;
  }

  private formatDetailedRequirements(requirements: ExtractedRequirement[]): string {
    const functional = requirements.filter(r => r.category !== 'nfr');
    return this.formatRequirementsList(functional);
  }

  private formatAnalyticsPlan(kpis: ExtractedRequirement[]): string {
    if (kpis.length === 0) {
      return '_No KPIs defined._';
    }
    
    const rows = kpis.map(k => ({
      KPI: k.title,
      Description: k.description,
      Target: 'TBD',
      Measurement: 'TBD'
    }));
    
    return this.formatTable(rows, ['KPI', 'Description', 'Target', 'Measurement']);
  }

  private generateRolloutPlan(metadata?: Record<string, any>): string {
    const phases = metadata?.rolloutPhases || [];
    
    if (phases.length === 0) {
      return '_Rollout plan to be determined._';
    }
    
    return phases.map((p: any, i: number) => 
      `**Phase ${i + 1}: ${p.name}**\n- Timeline: ${p.timeline}\n- Scope: ${p.scope}`
    ).join('\n\n');
  }

  private generateProcessOverview(requirements: ExtractedRequirement[]): string {
    const processReqs = requirements.filter(r => r.type === 'process-step');
    return `This document describes the process with ${processReqs.length} main steps.`;
  }

  private formatSystemsList(systems: ExtractedRequirement[]): string {
    if (systems.length === 0) {
      return '_No systems identified._';
    }
    
    return systems.map((s, i) => `${i + 1}. **${s.title}**: ${s.description}`).join('\n');
  }

  private formatProcessSteps(steps: ExtractedRequirement[]): string {
    if (steps.length === 0) {
      return '_No process steps defined._';
    }
    
    return steps
      .map((step, index) => {
        let text = `### Step ${index + 1}: ${step.title}\n\n`;
        text += `${step.description}\n\n`;
        if (step.acceptanceCriteria && step.acceptanceCriteria.length > 0) {
          text += `**Validation:**\n${step.acceptanceCriteria.map(ac => `- ${ac}`).join('\n')}`;
        }
        return text;
      })
      .join('\n\n');
  }

  private formatExceptions(exceptions: ExtractedRequirement[]): string {
    if (exceptions.length === 0) {
      return '_No exceptions defined._';
    }
    
    const rows = exceptions.map(e => ({
      Exception: e.title,
      Description: e.description,
      Handling: 'TBD',
      Recovery: 'TBD'
    }));
    
    return this.formatTable(rows, ['Exception', 'Description', 'Handling', 'Recovery']);
  }

  private formatDataIO(dataEntities: ExtractedRequirement[]): string {
    if (dataEntities.length === 0) {
      return '_No data entities defined._';
    }
    
    return dataEntities
      .map(d => `**${d.title}**\n${d.description}`)
      .join('\n\n');
  }

  private generateArchitectureOverview(requirements: ExtractedRequirement[]): string {
    const components = requirements.filter(r => r.type === 'component');
    return `The solution architecture consists of ${components.length} main components.`;
  }

  private formatComponents(components: ExtractedRequirement[]): string {
    if (components.length === 0) {
      return '_No components defined._';
    }
    
    return components
      .map(c => `### ${c.title}\n\n${c.description}`)
      .join('\n\n');
  }

  private generateSequenceDiagrams(requirements: ExtractedRequirement[]): string {
    return '_Sequence diagrams to be generated from process flows._';
  }

  private formatAPIContracts(apiReqs: ExtractedRequirement[]): string {
    if (apiReqs.length === 0) {
      return '_No API contracts defined._';
    }
    
    return apiReqs
      .map(api => `### ${api.title}\n\n${api.description}`)
      .join('\n\n');
  }

  private formatDataModel(dataEntities: ExtractedRequirement[]): string {
    if (dataEntities.length === 0) {
      return '_No data model defined._';
    }
    
    return dataEntities
      .map(e => `**${e.title}**\n${e.description}`)
      .join('\n\n');
  }

  private generateProblemFrame(requirements: ExtractedRequirement[]): string {
    const problemReqs = requirements.filter(r => r.type === 'problem');
    if (problemReqs.length === 0) {
      return '_Problem frame to be defined._';
    }
    return problemReqs.map(p => p.description).join('\n\n');
  }

  private formatAgentRoles(agentRoles: ExtractedRequirement[]): string {
    if (agentRoles.length === 0) {
      return '_No agent roles defined._';
    }
    
    return agentRoles
      .map(r => `### ${r.title}\n\n${r.description}`)
      .join('\n\n');
  }

  private formatToolSchema(tools: ExtractedRequirement[]): string {
    if (tools.length === 0) {
      return '_No tools defined._';
    }
    
    return tools
      .map(t => `**${t.title}**\n${t.description}`)
      .join('\n\n');
  }

  private formatGuardrails(guardrails: ExtractedRequirement[]): string {
    if (guardrails.length === 0) {
      return '_No guardrails defined._';
    }
    
    return guardrails.map((g, i) => `${i + 1}. ${g.description}`).join('\n');
  }

  private determineAutonomyTier(requirements: ExtractedRequirement[]): string {
    return '_Autonomy tier to be determined based on requirements._';
  }

  private generateReasoningStrategy(requirements: ExtractedRequirement[]): string {
    return '_Reasoning strategy to be defined._';
  }

  private formatFailureModes(failures: ExtractedRequirement[]): string {
    if (failures.length === 0) {
      return '_No failure modes identified._';
    }
    
    const rows = failures.map(f => ({
      'Failure Mode': f.title,
      Description: f.description,
      Impact: f.priority.toUpperCase(),
      Mitigation: 'TBD'
    }));
    
    return this.formatTable(rows, ['Failure Mode', 'Description', 'Impact', 'Mitigation']);
  }

  private formatTable(rows: any[], headers: string[]): string {
    if (rows.length === 0) {
      return '';
    }
    
    const headerRow = `| ${headers.join(' | ')} |`;
    const separatorRow = `| ${headers.map(() => '---').join(' | ')} |`;
    const dataRows = rows.map(row => 
      `| ${headers.map(h => row[h] || '').join(' | ')} |`
    );
    
    return [headerRow, separatorRow, ...dataRows].join('\n');
  }
}
