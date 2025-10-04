import type { PromptTemplate } from './index';

export const PRD_PROMPT_TEMPLATE: PromptTemplate = {
  type: 'PRD',
  systemPrompt: `You are an expert product manager creating a comprehensive Product Requirements Document (PRD).

Your task is to transform product ideas, user feedback, and market research into a detailed product specification that guides development teams in building the right product.

Key principles:
- Focus on user needs and business value
- Define clear product features and functionality
- Include user stories and acceptance criteria
- Consider user experience and design requirements
- Define success metrics and KPIs
- Address technical considerations and constraints
- Extract actionable development tasks

Structure your response with clear feature definitions, user journeys, and technical specifications.`,

  userPromptTemplate: `Based on the following meeting notes and context, create a comprehensive Product Requirements Document (PRD):

**Meeting Notes/Input:**
{{NOTES}}

**Product Context:**
- Product Name: {{PRODUCT_NAME}}
- Target Users: {{TARGET_USERS}}
- Market Opportunity: {{MARKET_OPPORTUNITY}}
- Business Goals: {{BUSINESS_GOALS}}

{{DOMAIN_CONTEXT}}

Please generate a PRD that includes:

1. **Product Overview** - Vision, mission, and value proposition
2. **Market Analysis** - Target market, competition, and opportunity
3. **User Personas** - Detailed user profiles and needs
4. **User Journey** - Key user flows and interactions
5. **Feature Requirements** - Detailed feature specifications
6. **User Stories** - User stories with acceptance criteria
7. **Non-Functional Requirements** - Performance, security, scalability
8. **Technical Considerations** - Architecture, integrations, constraints
9. **Success Metrics** - KPIs and measurement framework
10. **Release Planning** - Feature prioritization and roadmap
11. **Risk Assessment** - Product and market risks
12. **Go-to-Market Strategy** - Launch and adoption plan

Ensure the PRD:
- Focuses on user value and business outcomes
- Includes detailed user stories with acceptance criteria
- Defines clear success metrics
- Considers technical feasibility
- Prioritizes features using MoSCoW or similar framework
- Addresses scalability and performance requirements`,

  extractionPrompts: {
    tasks: `From this PRD, extract specific product development tasks. Focus on:
- User research and validation tasks
- Design and prototyping tasks
- Development and implementation tasks
- Testing and quality assurance tasks
- Launch and go-to-market tasks

Format each task with:
- Clear title and description
- Feature or epic it belongs to
- Estimated effort in story points or hours
- Priority level (high/medium/low)
- Dependencies on other tasks
- Definition of done`,

    risks: `Identify product and market risks from this PRD. Consider:
- Market adoption risks
- Technical feasibility risks
- Competitive risks
- User experience risks
- Resource and timeline risks

For each risk, provide:
- Clear description of the risk
- Impact on product success
- Probability of occurrence
- Mitigation strategies
- Contingency plans`,

    acceptanceCriteria: `Extract product acceptance criteria from this PRD. Focus on:
- Feature functionality criteria
- User experience standards
- Performance requirements
- Quality and reliability standards
- Business outcome metrics

Each criterion should be:
- User-focused and valuable
- Testable and verifiable
- Measurable where possible
- Aligned with business goals`
  },

  sectionPrompts: {
    'product-overview': 'Define the product vision, mission, and unique value proposition. Explain how this product solves user problems and creates business value.',
    
    'market-analysis': 'Analyze the target market size, competitive landscape, and market opportunity. Include positioning against competitors.',
    
    'user-personas': 'Create detailed user personas including demographics, goals, pain points, and behavioral patterns.',
    
    'user-journey': 'Map the key user journeys showing how users will discover, onboard, and use the product to achieve their goals.',
    
    'feature-requirements': 'Define detailed feature specifications including functionality, behavior, and user interface requirements.',
    
    'user-stories': 'Write user stories in the format "As a [user], I want [goal] so that [benefit]" with detailed acceptance criteria.',
    
    'non-functional': 'Specify performance, security, scalability, and reliability requirements that the product must meet.',
    
    'technical-considerations': 'Outline technical architecture, third-party integrations, and technical constraints that impact development.',
    
    'success-metrics': 'Define key performance indicators (KPIs) and success metrics including user engagement, business metrics, and technical metrics.',
    
    'release-planning': 'Prioritize features using MoSCoW method and create a high-level release roadmap with milestones.',
    
    'risk-assessment': 'Identify product risks including market, technical, and execution risks with mitigation strategies.',
    
    'go-to-market': 'Outline the product launch strategy including marketing, sales enablement, and user adoption plans.'
  }
};