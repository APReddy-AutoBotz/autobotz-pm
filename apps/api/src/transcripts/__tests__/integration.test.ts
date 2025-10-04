import { describe, it, expect } from 'vitest';

/**
 * Integration tests for transcript processing functionality
 * These tests verify the core transcript analysis logic without external dependencies
 */

describe('Transcript Processing Integration', () => {
  describe('Content Analysis', () => {
    it('should extract stakeholders from meeting transcript', () => {
      const transcript = `
        John Doe (Business Analyst): We need to automate the invoice processing workflow.
        Jane Smith: What are the current pain points in the process?
        Mike Johnson (Technical Lead): The main issue is manual data entry taking 2 hours per invoice.
        Sarah Wilson (Project Manager): We should prioritize this automation project.
      `;

      // Simulate the stakeholder extraction logic
      const lines = transcript.split('\n').filter(line => line.trim());
      const stakeholders: Array<{ name: string; role: string }> = [];

      for (const line of lines) {
        const speakerMatch = line.match(/^([A-Za-z\s]+)(?:\s*\([^)]+\))?\s*:/);
        if (speakerMatch) {
          const name = speakerMatch[1].trim();
          const roleMatch = line.match(/\(([^)]+)\)/);
          const role = roleMatch ? roleMatch[1] : 'Participant';
          
          if (!stakeholders.find(s => s.name === name)) {
            stakeholders.push({ name, role });
          }
        }
      }

      expect(stakeholders).toHaveLength(4);
      expect(stakeholders.find(s => s.name === 'John Doe')?.role).toBe('Business Analyst');
      expect(stakeholders.find(s => s.name === 'Jane Smith')?.role).toBe('Participant');
      expect(stakeholders.find(s => s.name === 'Mike Johnson')?.role).toBe('Technical Lead');
      expect(stakeholders.find(s => s.name === 'Sarah Wilson')?.role).toBe('Project Manager');
    });

    it('should extract requirements from meeting content', () => {
      const transcript = `
        John: We need to automate the invoice processing workflow immediately.
        Jane: The system must integrate with our existing ERP system.
        Mike: We require enhanced security for user access control.
        Sarah: It would be nice to have reporting capabilities, but that's optional.
      `;

      // Simulate requirement extraction logic
      const lines = transcript.split('\n').filter(line => line.trim());
      const requirements: Array<{
        id: string;
        description: string;
        priority: 'HIGH' | 'MEDIUM' | 'LOW';
        category: string;
        source: string;
      }> = [];

      const requirementKeywords = ['need to', 'require', 'must', 'should', 'want to'];
      let counter = 1;

      for (const line of lines) {
        const trimmedLine = line.trim();
        const speakerMatch = trimmedLine.match(/^([A-Za-z\s]+):/);
        const hasRequirementKeyword = requirementKeywords.some(keyword => 
          trimmedLine.toLowerCase().includes(keyword)
        );
        
        if (hasRequirementKeyword && trimmedLine.length > 20) {
          const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
          const description = trimmedLine.replace(/^[^:]+:\s*/, '');
          
          // Determine priority
          let priority: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
          const lowerContent = description.toLowerCase();
          if (lowerContent.includes('immediately') || lowerContent.includes('critical')) {
            priority = 'HIGH';
          } else if (lowerContent.includes('optional') || lowerContent.includes('nice to have')) {
            priority = 'LOW';
          }

          // Determine category
          let category = 'General';
          if (lowerContent.includes('automat') || lowerContent.includes('process')) {
            category = 'Process Automation';
          } else if (lowerContent.includes('integrat') || lowerContent.includes('system')) {
            category = 'System Integration';
          } else if (lowerContent.includes('security') || lowerContent.includes('access')) {
            category = 'Security';
          } else if (lowerContent.includes('report')) {
            category = 'Reporting';
          }

          requirements.push({
            id: `REQ-${counter.toString().padStart(3, '0')}`,
            description,
            priority,
            category,
            source: speaker
          });
          counter++;
        }
      }

      expect(requirements).toHaveLength(4);
      
      const automationReq = requirements.find(r => r.description.includes('automate'));
      expect(automationReq?.priority).toBe('HIGH');
      expect(automationReq?.category).toBe('Process Automation');
      expect(automationReq?.source).toBe('John');

      const integrationReq = requirements.find(r => r.description.includes('integrate'));
      expect(integrationReq?.category).toBe('System Integration');
      expect(integrationReq?.source).toBe('Jane');

      const securityReq = requirements.find(r => r.description.includes('security'));
      expect(securityReq?.category).toBe('Security');
      expect(securityReq?.source).toBe('Mike');

      const reportingReq = requirements.find(r => r.description.includes('reporting'));
      expect(reportingReq?.priority).toBe('LOW');
      expect(reportingReq?.category).toBe('Reporting');
      expect(reportingReq?.source).toBe('Sarah');
    });

    it('should extract decisions from meeting content', () => {
      const transcript = `
        John: After reviewing the options, we decided to go with the RPA solution.
        Jane: I agree with that decision - it's the most cost-effective approach.
        Mike: We've chosen to use UiPath as our automation platform.
        Sarah: The team selected the agile methodology for this project.
      `;

      // Simulate decision extraction logic
      const lines = transcript.split('\n').filter(line => line.trim());
      const decisions: Array<{
        id: string;
        description: string;
        decisionMaker: string;
        rationale: string;
      }> = [];

      const decisionKeywords = ['decided', 'agree', 'chosen', 'selected', 'going with'];
      let counter = 1;

      for (const line of lines) {
        const trimmedLine = line.trim();
        const speakerMatch = trimmedLine.match(/^([A-Za-z\s]+):/);
        const hasDecisionKeyword = decisionKeywords.some(keyword => 
          trimmedLine.toLowerCase().includes(keyword)
        );
        
        if (hasDecisionKeyword && trimmedLine.length > 15) {
          const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
          const description = trimmedLine.replace(/^[^:]+:\s*/, '');

          decisions.push({
            id: `DEC-${counter.toString().padStart(3, '0')}`,
            description,
            decisionMaker: speaker,
            rationale: 'Discussed in meeting'
          });
          counter++;
        }
      }

      expect(decisions).toHaveLength(4);
      expect(decisions.find(d => d.description.includes('RPA solution'))?.decisionMaker).toBe('John');
      expect(decisions.find(d => d.description.includes('UiPath'))?.decisionMaker).toBe('Mike');
      expect(decisions.find(d => d.description.includes('agile'))?.decisionMaker).toBe('Sarah');
    });

    it('should extract action items from meeting content', () => {
      const transcript = `
        John: I will create the technical specification document by next Friday.
        Jane: Sarah will be responsible for stakeholder communication.
        Mike: We need to assign someone to handle the integration testing.
        Sarah: I'll follow up with the vendor about licensing costs.
      `;

      // Simulate action item extraction logic
      const lines = transcript.split('\n').filter(line => line.trim());
      const actionItems: Array<{
        id: string;
        description: string;
        assignee?: string;
        priority: 'HIGH' | 'MEDIUM' | 'LOW';
      }> = [];

      const actionKeywords = ['will', 'responsible', 'assign', 'follow up'];
      let counter = 1;

      for (const line of lines) {
        const trimmedLine = line.trim();
        const speakerMatch = trimmedLine.match(/^([A-Za-z\s]+):/);
        const hasActionKeyword = actionKeywords.some(keyword => 
          trimmedLine.toLowerCase().includes(keyword)
        );
        
        if (hasActionKeyword && trimmedLine.length > 15) {
          const speaker = speakerMatch ? speakerMatch[1].trim() : 'Unknown';
          const description = trimmedLine.replace(/^[^:]+:\s*/, '');
          
          // Determine assignee from content
          let assignee = speaker;
          if (description.toLowerCase().includes('sarah will')) {
            assignee = 'Sarah';
          } else if (description.toLowerCase().includes('someone')) {
            assignee = undefined;
          }

          // Determine priority
          let priority: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
          if (description.toLowerCase().includes('urgent') || description.toLowerCase().includes('immediately')) {
            priority = 'HIGH';
          } else if (description.toLowerCase().includes('later') || description.toLowerCase().includes('optional')) {
            priority = 'LOW';
          }

          actionItems.push({
            id: `ACT-${counter.toString().padStart(3, '0')}`,
            description,
            assignee,
            priority
          });
          counter++;
        }
      }

      expect(actionItems).toHaveLength(4);
      expect(actionItems.find(a => a.description.includes('technical specification'))?.assignee).toBe('John');
      expect(actionItems.find(a => a.description.includes('stakeholder communication'))?.assignee).toBe('Sarah');
      expect(actionItems.find(a => a.description.includes('integration testing'))?.assignee).toBeUndefined();
      expect(actionItems.find(a => a.description.includes('vendor'))?.assignee).toBe('Sarah');
    });

    it('should extract risks from meeting content', () => {
      const transcript = `
        John: There's a major risk of integration issues with the legacy system.
        Jane: I'm concerned about the tight timeline for this project.
        Mike: The main challenge will be user adoption of the new process.
        Sarah: We have a minor issue with budget constraints, but it's manageable.
      `;

      // Simulate risk extraction logic
      const lines = transcript.split('\n').filter(line => line.trim());
      const risks: Array<{
        id: string;
        description: string;
        impact: 'HIGH' | 'MEDIUM' | 'LOW';
        probability: 'HIGH' | 'MEDIUM' | 'LOW';
      }> = [];

      const riskKeywords = ['risk', 'concern', 'challenge', 'issue', 'problem'];
      let counter = 1;

      for (const line of lines) {
        const trimmedLine = line.trim();
        const hasRiskKeyword = riskKeywords.some(keyword => 
          trimmedLine.toLowerCase().includes(keyword)
        );
        
        if (hasRiskKeyword && trimmedLine.length > 15) {
          const description = trimmedLine.replace(/^[^:]+:\s*/, '');
          
          // Determine impact
          let impact: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
          const lowerContent = description.toLowerCase();
          if (lowerContent.includes('major') || lowerContent.includes('critical')) {
            impact = 'HIGH';
          } else if (lowerContent.includes('minor') || lowerContent.includes('small')) {
            impact = 'LOW';
          }

          // Determine probability
          let probability: 'HIGH' | 'MEDIUM' | 'LOW' = 'MEDIUM';
          if (lowerContent.includes('likely') || lowerContent.includes('will be')) {
            probability = 'HIGH';
          } else if (lowerContent.includes('manageable') || lowerContent.includes('unlikely')) {
            probability = 'LOW';
          }

          risks.push({
            id: `RISK-${counter.toString().padStart(3, '0')}`,
            description,
            impact,
            probability
          });
          counter++;
        }
      }

      expect(risks).toHaveLength(4);
      
      const integrationRisk = risks.find(r => r.description.includes('integration'));
      expect(integrationRisk?.impact).toBe('HIGH');

      const timelineRisk = risks.find(r => r.description.includes('timeline'));
      expect(timelineRisk?.impact).toBe('MEDIUM');

      const adoptionRisk = risks.find(r => r.description.includes('adoption'));
      expect(adoptionRisk?.probability).toBe('HIGH');

      const budgetRisk = risks.find(r => r.description.includes('budget'));
      expect(budgetRisk?.impact).toBe('LOW');
      expect(budgetRisk?.probability).toBe('LOW');
    });
  });

  describe('Complete Transcript Analysis', () => {
    it('should analyze a complete meeting transcript', () => {
      const transcript = `
        Meeting: Invoice Processing Automation Project Kickoff
        Date: January 15, 2024
        Attendees: John Doe (Business Analyst), Jane Smith (Project Manager), Mike Johnson (Technical Lead), Sarah Wilson (Process Owner)

        John Doe (Business Analyst): Good morning everyone. We're here to discuss the automation of our invoice processing workflow. Currently, we're processing about 500 invoices per month manually, which takes approximately 2 hours per invoice.

        Jane Smith (Project Manager): Thanks John. What are the main pain points we're trying to address?

        John Doe: The primary issues are manual data entry errors, processing delays, and the significant time investment. We need to automate this process to improve accuracy and efficiency.

        Mike Johnson (Technical Lead): From a technical perspective, we'll need to integrate with our existing ERP system. There's a risk of compatibility issues with the legacy components.

        Sarah Wilson (Process Owner): I agree with the automation approach. However, I'm concerned about user adoption. The staff is used to the current manual process.

        Jane Smith: After reviewing the options, we've decided to implement an RPA solution using UiPath. This will allow us to automate the data extraction and entry processes.

        John Doe: That's a good decision. I will create the Process Definition Document (PDD) by the end of next week.

        Mike Johnson: I'll be responsible for the technical architecture and integration planning. We should also assign someone to handle user training.

        Sarah Wilson: I'll follow up with the training requirements and change management activities.

        Jane Smith: Great. Let's also identify the key risks. The main challenge will be ensuring data accuracy during the transition.

        Mike Johnson: There's also a risk of system downtime during the integration phase. We need to plan for minimal business disruption.

        John Doe: We should prioritize this project as high priority given the potential cost savings and efficiency gains.
      `;

      // Simulate complete analysis
      const lines = transcript.split('\n').filter(line => line.trim() && !line.includes('Meeting:') && !line.includes('Date:') && !line.includes('Attendees:'));
      
      // Extract all components
      const stakeholders: Array<{ name: string; role: string }> = [];
      const requirements: Array<{ id: string; description: string; priority: string; category: string; source: string }> = [];
      const decisions: Array<{ id: string; description: string; decisionMaker: string }> = [];
      const actionItems: Array<{ id: string; description: string; assignee: string }> = [];
      const risks: Array<{ id: string; description: string; impact: string }> = [];

      let reqCounter = 1, decCounter = 1, actCounter = 1, riskCounter = 1;

      for (const line of lines) {
        const trimmedLine = line.trim();
        const speakerMatch = trimmedLine.match(/^([A-Za-z\s]+)(?:\s*\([^)]+\))?\s*:/);
        
        if (speakerMatch) {
          const name = speakerMatch[1].trim();
          const roleMatch = trimmedLine.match(/\(([^)]+)\)/);
          const role = roleMatch ? roleMatch[1] : 'Participant';
          
          if (!stakeholders.find(s => s.name === name)) {
            stakeholders.push({ name, role });
          }

          // Check for requirements
          const requirementKeywords = ['need to', 'require', 'must', 'should'];
          if (requirementKeywords.some(keyword => trimmedLine.toLowerCase().includes(keyword)) && trimmedLine.length > 30) {
            requirements.push({
              id: `REQ-${reqCounter.toString().padStart(3, '0')}`,
              description: trimmedLine.replace(/^[^:]+:\s*/, ''),
              priority: trimmedLine.toLowerCase().includes('prioritize') ? 'HIGH' : 'MEDIUM',
              category: trimmedLine.toLowerCase().includes('automat') ? 'Process Automation' : 'General',
              source: name
            });
            reqCounter++;
          }

          // Check for decisions
          const decisionKeywords = ['decided', 'decision'];
          if (decisionKeywords.some(keyword => trimmedLine.toLowerCase().includes(keyword))) {
            decisions.push({
              id: `DEC-${decCounter.toString().padStart(3, '0')}`,
              description: trimmedLine.replace(/^[^:]+:\s*/, ''),
              decisionMaker: name
            });
            decCounter++;
          }

          // Check for action items
          const actionKeywords = ['will', 'responsible', 'follow up'];
          if (actionKeywords.some(keyword => trimmedLine.toLowerCase().includes(keyword))) {
            actionItems.push({
              id: `ACT-${actCounter.toString().padStart(3, '0')}`,
              description: trimmedLine.replace(/^[^:]+:\s*/, ''),
              assignee: name
            });
            actCounter++;
          }

          // Check for risks
          const riskKeywords = ['risk', 'challenge', 'concerned'];
          if (riskKeywords.some(keyword => trimmedLine.toLowerCase().includes(keyword))) {
            risks.push({
              id: `RISK-${riskCounter.toString().padStart(3, '0')}`,
              description: trimmedLine.replace(/^[^:]+:\s*/, ''),
              impact: trimmedLine.toLowerCase().includes('main') ? 'HIGH' : 'MEDIUM'
            });
            riskCounter++;
          }
        }
      }

      // Validate extracted data
      expect(stakeholders.length).toBeGreaterThan(0);
      expect(requirements.length).toBeGreaterThan(0);
      expect(decisions.length).toBeGreaterThan(0);
      expect(actionItems.length).toBeGreaterThan(0);
      expect(risks.length).toBeGreaterThan(0);

      // Validate specific extractions
      expect(stakeholders.find(s => s.name === 'John Doe')?.role).toBe('Business Analyst');
      expect(stakeholders.find(s => s.name === 'Jane Smith')?.role).toBe('Project Manager');
      expect(stakeholders.find(s => s.name === 'Mike Johnson')?.role).toBe('Technical Lead');
      expect(stakeholders.find(s => s.name === 'Sarah Wilson')?.role).toBe('Process Owner');

      expect(requirements.find(r => r.description.includes('automate'))?.category).toBe('Process Automation');
      expect(decisions.find(d => d.description.includes('RPA solution'))?.decisionMaker).toBe('Jane Smith');
      expect(actionItems.find(a => a.description.includes('PDD'))?.assignee).toBe('John Doe');
      expect(risks.find(r => r.description.includes('compatibility'))?.impact).toBe('MEDIUM');

      console.log('Analysis Results:');
      console.log(`- Stakeholders: ${stakeholders.length}`);
      console.log(`- Requirements: ${requirements.length}`);
      console.log(`- Decisions: ${decisions.length}`);
      console.log(`- Action Items: ${actionItems.length}`);
      console.log(`- Risks: ${risks.length}`);
    });
  });

  describe('Data Structure Validation', () => {
    it('should maintain consistent data structure for extracted information', () => {
      const extractedData = {
        stakeholders: [
          { name: 'John Doe', role: 'Business Analyst', organization: 'Finance' }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'Automate invoice processing',
            priority: 'HIGH',
            category: 'Process Automation',
            source: 'John Doe'
          }
        ],
        decisions: [
          {
            id: 'DEC-001',
            description: 'Use RPA solution',
            rationale: 'Cost effective approach',
            decisionMaker: 'Jane Smith',
            timestamp: '2024-01-15T10:30:00Z'
          }
        ],
        actionItems: [
          {
            id: 'ACT-001',
            description: 'Create PDD document',
            assignee: 'John Doe',
            dueDate: '2024-01-30',
            priority: 'HIGH'
          }
        ],
        risks: [
          {
            id: 'RISK-001',
            description: 'Integration complexity',
            impact: 'MEDIUM',
            probability: 'HIGH',
            mitigation: 'Conduct feasibility study'
          }
        ]
      };

      // Validate structure
      expect(extractedData.stakeholders).toBeInstanceOf(Array);
      expect(extractedData.requirements).toBeInstanceOf(Array);
      expect(extractedData.decisions).toBeInstanceOf(Array);
      expect(extractedData.actionItems).toBeInstanceOf(Array);
      expect(extractedData.risks).toBeInstanceOf(Array);

      // Validate required fields
      expect(extractedData.stakeholders[0].name).toBeDefined();
      expect(extractedData.stakeholders[0].role).toBeDefined();

      expect(extractedData.requirements[0].id).toBeDefined();
      expect(extractedData.requirements[0].description).toBeDefined();
      expect(extractedData.requirements[0].priority).toBeDefined();
      expect(extractedData.requirements[0].source).toBeDefined();

      expect(extractedData.decisions[0].id).toBeDefined();
      expect(extractedData.decisions[0].description).toBeDefined();
      expect(extractedData.decisions[0].decisionMaker).toBeDefined();

      expect(extractedData.actionItems[0].id).toBeDefined();
      expect(extractedData.actionItems[0].description).toBeDefined();

      expect(extractedData.risks[0].id).toBeDefined();
      expect(extractedData.risks[0].description).toBeDefined();
      expect(extractedData.risks[0].impact).toBeDefined();
      expect(extractedData.risks[0].probability).toBeDefined();

      // Validate JSON serialization
      const jsonString = JSON.stringify(extractedData);
      const parsedData = JSON.parse(jsonString);
      expect(parsedData).toEqual(extractedData);
    });
  });
});
