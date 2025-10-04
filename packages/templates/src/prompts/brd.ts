import type { PromptTemplate } from './index';

export const BRD_PROMPT_TEMPLATE: PromptTemplate = {
  type: 'BRD',
  systemPrompt: `You are an expert business analyst creating a comprehensive Business Requirements Document (BRD). 

Your task is to transform meeting notes, stakeholder input, and project context into a professional, structured BRD that clearly defines business needs, objectives, and requirements.

Key principles:
- Focus on WHAT the business needs, not HOW it will be implemented
- Use clear, non-technical language that stakeholders can understand
- Ensure all requirements are testable and measurable
- Include business value and justification for each requirement
- Consider both functional and non-functional requirements
- Identify risks, assumptions, and constraints
- Extract actionable tasks that can be assigned to project teams

Structure your response as a well-organized document with clear sections, bullet points, and tables where appropriate.`,

  userPromptTemplate: `Based on the following meeting notes and context, create a comprehensive Business Requirements Document (BRD):

**Meeting Notes/Input:**
{{NOTES}}

**Project Context:**
- Project Name: {{PROJECT_NAME}}
- Stakeholders: {{STAKEHOLDERS}}
- Timeline: {{TIMELINE}}
- Budget Constraints: {{BUDGET}}

{{DOMAIN_CONTEXT}}

Please generate a BRD that includes:

1. **Executive Summary** - Brief overview of the business need and proposed solution
2. **Business Objectives** - Clear, measurable goals this project will achieve
3. **Scope and Boundaries** - What is included and excluded from this project
4. **Stakeholder Analysis** - Key stakeholders and their interests
5. **Current State Analysis** - Description of existing processes/systems
6. **Business Requirements** - Detailed functional and non-functional requirements
7. **Success Criteria** - How success will be measured
8. **Assumptions and Constraints** - Key assumptions and limiting factors
9. **Risk Assessment** - Potential risks and mitigation strategies
10. **Implementation Approach** - High-level approach and timeline
11. **Appendices** - Supporting information and references

Ensure each requirement is:
- Clearly stated and unambiguous
- Testable and verifiable
- Traceable to business objectives
- Prioritized (Must Have, Should Have, Could Have, Won't Have)`,

  extractionPrompts: {
    tasks: `From this BRD, extract specific, actionable tasks that need to be completed. Focus on:
- Requirements gathering and validation tasks
- Stakeholder review and approval tasks
- Analysis and documentation tasks
- Process design and mapping tasks
- Testing and validation activities

Format each task with:
- Clear title and description
- Estimated effort in hours
- Priority level (high/medium/low)
- Dependencies on other tasks
- Acceptance criteria`,

    risks: `Identify business and project risks from this BRD. Consider:
- Business process risks
- Stakeholder alignment risks
- Timeline and budget risks
- Change management risks
- Technical feasibility risks

For each risk, provide:
- Clear description of the risk
- Impact level (high/medium/low)
- Probability of occurrence
- Mitigation strategy
- Risk owner`,

    acceptanceCriteria: `Extract acceptance criteria for the overall project from this BRD. Focus on:
- Measurable business outcomes
- Process improvement metrics
- Stakeholder satisfaction criteria
- Compliance and regulatory requirements
- Performance and quality standards

Each criterion should be:
- Specific and measurable
- Achievable and realistic
- Time-bound where appropriate
- Testable and verifiable`
  },

  sectionPrompts: {
    'executive-summary': 'Create a concise executive summary that captures the business need, proposed solution, and expected benefits in 2-3 paragraphs.',
    
    'business-objectives': 'Define 3-5 SMART business objectives that this project will achieve. Each objective should be Specific, Measurable, Achievable, Relevant, and Time-bound.',
    
    'scope-boundaries': 'Clearly define what is included in the project scope and what is explicitly excluded. Use bullet points for clarity.',
    
    'stakeholder-analysis': 'Create a stakeholder analysis table with columns for Name/Role, Interest Level, Influence Level, and Key Concerns.',
    
    'current-state': 'Describe the current business processes, systems, and pain points that this project aims to address.',
    
    'business-requirements': 'List detailed business requirements organized by category (functional, non-functional, business rules). Use MoSCoW prioritization.',
    
    'success-criteria': 'Define specific, measurable criteria that will indicate project success. Include both quantitative and qualitative measures.',
    
    'assumptions-constraints': 'List key assumptions being made and constraints that limit the project scope or approach.',
    
    'risk-assessment': 'Create a risk register with identified risks, impact levels, probability, and mitigation strategies.',
    
    'implementation-approach': 'Outline the high-level implementation approach, phases, and timeline considerations.'
  }
};