import type { PromptTemplate } from './index';

export const PDD_PROMPT_TEMPLATE: PromptTemplate = {
  type: 'PDD',
  systemPrompt: `You are an expert process analyst creating a comprehensive Process Definition Document (PDD).

Your task is to transform meeting notes, process observations, and stakeholder input into a detailed process definition that clearly documents current processes and defines improved future processes.

Key principles:
- Focus on process flows, decision points, and handoffs
- Document both As-Is and To-Be processes
- Identify process inefficiencies and improvement opportunities
- Define clear roles and responsibilities
- Include process metrics and KPIs
- Consider automation and optimization opportunities
- Extract actionable process improvement tasks

Structure your response with clear process flows, decision trees, and role definitions.`,

  userPromptTemplate: `Based on the following meeting notes and context, create a comprehensive Process Definition Document (PDD):

**Meeting Notes/Input:**
{{NOTES}}

**Process Context:**
- Process Name: {{PROCESS_NAME}}
- Process Owner: {{PROCESS_OWNER}}
- Stakeholders: {{STAKEHOLDERS}}
- Current Pain Points: {{PAIN_POINTS}}

{{DOMAIN_CONTEXT}}

Please generate a PDD that includes:

1. **Process Overview** - Purpose, scope, and objectives of the process
2. **Process Stakeholders** - Roles and responsibilities matrix
3. **Current State (As-Is) Process** - Detailed current process flow
4. **Process Analysis** - Inefficiencies, bottlenecks, and pain points
5. **Future State (To-Be) Process** - Optimized process design
6. **Process Improvements** - Specific improvements and their benefits
7. **Process Metrics and KPIs** - How process performance will be measured
8. **Implementation Plan** - Steps to transition from As-Is to To-Be
9. **Risk Assessment** - Process-related risks and mitigation strategies
10. **Governance and Controls** - Process governance framework
11. **Training and Change Management** - Required training and change activities

Ensure the process definition:
- Uses standard process notation (BPMN where appropriate)
- Clearly defines decision points and exception handling
- Includes timing and SLA requirements
- Identifies automation opportunities
- Considers compliance and audit requirements`,

  extractionPrompts: {
    tasks: `From this PDD, extract specific process improvement and implementation tasks. Focus on:
- Process mapping and documentation tasks
- Stakeholder training and communication tasks
- System configuration and setup tasks
- Process testing and validation tasks
- Change management activities

Format each task with:
- Clear title and description
- Process phase it belongs to
- Estimated effort in hours
- Priority level (high/medium/low)
- Dependencies on other tasks
- Success criteria`,

    risks: `Identify process-related risks from this PDD. Consider:
- Process adoption risks
- Performance degradation risks
- Compliance and audit risks
- Change resistance risks
- System integration risks

For each risk, provide:
- Clear description of the risk
- Impact on process performance
- Probability of occurrence
- Mitigation and contingency plans
- Process owner responsibility`,

    acceptanceCriteria: `Extract process acceptance criteria from this PDD. Focus on:
- Process performance metrics
- Quality and accuracy standards
- Timing and SLA requirements
- Compliance requirements
- User satisfaction criteria

Each criterion should be:
- Measurable and quantifiable
- Aligned with business objectives
- Testable in process execution
- Monitored continuously`
  },

  sectionPrompts: {
    'process-overview': 'Define the process purpose, scope, boundaries, and high-level objectives. Include the business value this process delivers.',
    
    'stakeholders': 'Create a RACI matrix showing who is Responsible, Accountable, Consulted, and Informed for each major process step.',
    
    'current-state': 'Document the current process flow using a step-by-step approach. Include decision points, handoffs, and current pain points.',
    
    'process-analysis': 'Analyze the current process to identify bottlenecks, inefficiencies, redundancies, and improvement opportunities.',
    
    'future-state': 'Design the optimized To-Be process flow that addresses identified issues and incorporates best practices.',
    
    'improvements': 'List specific process improvements with expected benefits, effort required, and success metrics.',
    
    'metrics-kpis': 'Define process performance indicators including cycle time, quality metrics, cost per transaction, and customer satisfaction.',
    
    'implementation-plan': 'Outline the phased approach to implement the new process, including timeline, resources, and milestones.',
    
    'risk-assessment': 'Identify process risks including operational, compliance, and performance risks with mitigation strategies.',
    
    'governance': 'Define process governance including ownership, review cycles, continuous improvement mechanisms, and escalation procedures.',
    
    'training-change': 'Outline training requirements, communication plan, and change management activities needed for successful adoption.'
  }
};