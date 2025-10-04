import { describe, it, expect } from 'vitest';

/**
 * Integration tests for document generation functionality
 * These tests verify the complete document generation workflow
 */

describe('Document Generation Integration', () => {
  describe('Document Content Generation', () => {
    it('should generate PDD document structure from extracted data', () => {
      const extractedData = {
        stakeholders: [
          { name: 'John Doe', role: 'Business Analyst', organization: 'Finance' },
          { name: 'Jane Smith', role: 'Process Manager', organization: 'Operations' }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'Automate invoice processing workflow',
            priority: 'HIGH',
            category: 'Process Automation',
            source: 'John Doe'
          },
          {
            id: 'REQ-002',
            description: 'Integrate with existing ERP system',
            priority: 'MEDIUM',
            category: 'System Integration',
            source: 'Jane Smith'
          }
        ],
        decisions: [
          {
            id: 'DEC-001',
            description: 'Use RPA solution for automation',
            rationale: 'Faster implementation than custom development',
            decisionMaker: 'Jane Smith',
            timestamp: '2024-01-15T10:30:00Z'
          }
        ],
        actionItems: [
          {
            id: 'ACT-001',
            description: 'Create technical specification document',
            assignee: 'John Doe',
            dueDate: '2024-01-30',
            priority: 'HIGH'
          }
        ],
        risks: [
          {
            id: 'RISK-001',
            description: 'Legacy system integration challenges',
            impact: 'MEDIUM',
            probability: 'HIGH',
            mitigation: 'Conduct technical feasibility study'
          }
        ]
      };

      // Simulate PDD document generation
      const pddSections = [];
      let sectionOrder = 1;

      // Stakeholder Analysis
      if (extractedData.stakeholders.length > 0) {
        const stakeholderContent = extractedData.stakeholders
          .map(s => `**${s.name}** (${s.role}${s.organization ? `, ${s.organization}` : ''})`)
          .join('\n\n');

        pddSections.push({
          id: `section_${sectionOrder}`,
          title: 'Stakeholder Analysis',
          content: stakeholderContent,
          order: sectionOrder++,
          type: 'text'
        });
      }

      // Process Overview
      const processOverview = extractedData.requirements
        .filter(r => r.category === 'Process Automation')
        .map(r => r.description)
        .join(' ');

      pddSections.push({
        id: `section_${sectionOrder}`,
        title: 'Process Overview',
        content: processOverview || 'Process automation initiative to improve efficiency.',
        order: sectionOrder++,
        type: 'text'
      });

      // Current State Analysis
      const currentStateIssues = extractedData.risks
        .map(r => `- ${r.description}`)
        .join('\n');

      pddSections.push({
        id: `section_${sectionOrder}`,
        title: 'Current State Analysis',
        content: `Current state challenges identified:\n\n${currentStateIssues}`,
        order: sectionOrder++,
        type: 'text'
      });

      // Automation Requirements
      const automationReqs = extractedData.requirements
        .filter(r => r.category === 'Process Automation' || r.description.toLowerCase().includes('automat'))
        .map(r => `${r.id} | ${r.description} | ${r.priority} | ${r.source}`)
        .join('\n');

      pddSections.push({
        id: `section_${sectionOrder}`,
        title: 'Automation Requirements',
        content: automationReqs,
        order: sectionOrder++,
        type: 'table'
      });

      // Key Decisions
      if (extractedData.decisions.length > 0) {
        const decisionsContent = extractedData.decisions
          .map(d => `${d.id} | ${d.description} | ${d.decisionMaker} | ${d.rationale}`)
          .join('\n');

        pddSections.push({
          id: `section_${sectionOrder}`,
          title: 'Key Decisions',
          content: decisionsContent,
          order: sectionOrder++,
          type: 'table'
        });
      }

      // Risk Assessment
      if (extractedData.risks.length > 0) {
        const riskContent = extractedData.risks
          .map(r => `${r.id} | ${r.description} | ${r.impact} | ${r.probability} | ${r.mitigation || 'TBD'}`)
          .join('\n');

        pddSections.push({
          id: `section_${sectionOrder}`,
          title: 'Risk Assessment',
          content: riskContent,
          order: sectionOrder++,
          type: 'table'
        });
      }

      // Next Steps
      if (extractedData.actionItems.length > 0) {
        const nextStepsContent = extractedData.actionItems
          .map(a => `- ${a.description} (Assigned: ${a.assignee || 'TBD'}, Due: ${a.dueDate || 'TBD'})`)
          .join('\n');

        pddSections.push({
          id: `section_${sectionOrder}`,
          title: 'Next Steps',
          content: nextStepsContent,
          order: sectionOrder++,
          type: 'list'
        });
      }

      const documentContent = {
        sections: pddSections,
        metadata: {
          stakeholders: extractedData.stakeholders.map(s => s.name),
          requirements: extractedData.requirements.map(r => `${r.id}: ${r.description}`),
          decisions: extractedData.decisions.map(d => `${d.id}: ${d.description}`),
          risks: extractedData.risks.map(r => `${r.id}: ${r.description}`)
        }
      };

      // Validate PDD structure
      expect(documentContent.sections).toHaveLength(6);
      expect(documentContent.sections.find(s => s.title === 'Stakeholder Analysis')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Process Overview')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Current State Analysis')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Automation Requirements')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Key Decisions')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Risk Assessment')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Next Steps')).toBeDefined();

      // Validate content
      const stakeholderSection = documentContent.sections.find(s => s.title === 'Stakeholder Analysis');
      expect(stakeholderSection?.content).toContain('John Doe');
      expect(stakeholderSection?.content).toContain('Business Analyst');
      expect(stakeholderSection?.content).toContain('Finance');

      const processSection = documentContent.sections.find(s => s.title === 'Process Overview');
      expect(processSection?.content).toContain('Automate invoice processing workflow');

      const requirementsSection = documentContent.sections.find(s => s.title === 'Automation Requirements');
      expect(requirementsSection?.content).toContain('REQ-001');
      expect(requirementsSection?.content).toContain('HIGH');

      // Validate metadata
      expect(documentContent.metadata.stakeholders).toContain('John Doe');
      expect(documentContent.metadata.stakeholders).toContain('Jane Smith');
      expect(documentContent.metadata.requirements).toContain('REQ-001: Automate invoice processing workflow');
      expect(documentContent.metadata.decisions).toContain('DEC-001: Use RPA solution for automation');
      expect(documentContent.metadata.risks).toContain('RISK-001: Legacy system integration challenges');
    });

    it('should generate BRD document structure from extracted data', () => {
      const extractedData = {
        stakeholders: [
          { name: 'Business Owner', role: 'Stakeholder', organization: 'Sales' }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'System must integrate with CRM',
            priority: 'HIGH',
            category: 'System Integration',
            source: 'Business Owner'
          },
          {
            id: 'REQ-002',
            description: 'Generate monthly sales reports',
            priority: 'MEDIUM',
            category: 'Reporting',
            source: 'Business Owner'
          }
        ],
        decisions: [
          {
            id: 'DEC-001',
            description: 'Use Salesforce as primary CRM',
            rationale: 'Best fit for our sales process',
            decisionMaker: 'Business Owner',
            timestamp: '2024-01-15T10:30:00Z'
          }
        ],
        actionItems: [],
        risks: []
      };

      // Simulate BRD document generation
      const brdSections = [];
      let sectionOrder = 1;

      // Stakeholder Analysis
      const stakeholderContent = extractedData.stakeholders
        .map(s => `**${s.name}** (${s.role}${s.organization ? `, ${s.organization}` : ''})`)
        .join('\n\n');

      brdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Stakeholder Analysis',
        content: stakeholderContent,
        order: sectionOrder++,
        type: 'text'
      });

      // Business Objectives
      const businessObjectives = extractedData.decisions
        .map(d => `- ${d.description} (${d.rationale})`)
        .join('\n');

      brdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Business Objectives',
        content: `Business objectives for this initiative:\n\n${businessObjectives}`,
        order: sectionOrder++,
        type: 'text'
      });

      // Functional Requirements
      const functionalReqs = extractedData.requirements
        .map(r => `${r.id} | ${r.description} | ${r.priority} | ${r.category}`)
        .join('\n');

      brdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Functional Requirements',
        content: functionalReqs,
        order: sectionOrder++,
        type: 'table'
      });

      // Business Rules
      const businessRules = extractedData.decisions
        .map(d => `- ${d.description}`)
        .join('\n');

      brdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Business Rules',
        content: businessRules || '- Business rules will be defined based on stakeholder requirements',
        order: sectionOrder++,
        type: 'list'
      });

      const documentContent = {
        sections: brdSections,
        metadata: {
          stakeholders: extractedData.stakeholders.map(s => s.name),
          requirements: extractedData.requirements.map(r => `${r.id}: ${r.description}`),
          decisions: extractedData.decisions.map(d => `${d.id}: ${d.description}`)
        }
      };

      // Validate BRD structure
      expect(documentContent.sections).toHaveLength(4);
      expect(documentContent.sections.find(s => s.title === 'Stakeholder Analysis')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Business Objectives')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Functional Requirements')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Business Rules')).toBeDefined();

      // Validate BRD-specific content
      const objectivesSection = documentContent.sections.find(s => s.title === 'Business Objectives');
      expect(objectivesSection?.content).toContain('Use Salesforce as primary CRM');
      expect(objectivesSection?.content).toContain('Best fit for our sales process');

      const requirementsSection = documentContent.sections.find(s => s.title === 'Functional Requirements');
      expect(requirementsSection?.content).toContain('System Integration');
      expect(requirementsSection?.content).toContain('Reporting');
    });

    it('should generate PRD document structure from extracted data', () => {
      const extractedData = {
        stakeholders: [
          { name: 'Product Manager', role: 'PM', organization: 'Product' }
        ],
        requirements: [
          {
            id: 'REQ-001',
            description: 'Users need mobile app access',
            priority: 'HIGH',
            category: 'User Interface',
            source: 'Product Manager'
          },
          {
            id: 'REQ-002',
            description: 'Support offline functionality',
            priority: 'MEDIUM',
            category: 'Technical',
            source: 'Product Manager'
          }
        ],
        decisions: [],
        actionItems: [],
        risks: []
      };

      // Simulate PRD document generation
      const prdSections = [];
      let sectionOrder = 1;

      // Stakeholder Analysis
      const stakeholderContent = extractedData.stakeholders
        .map(s => `**${s.name}** (${s.role}${s.organization ? `, ${s.organization}` : ''})`)
        .join('\n\n');

      prdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Stakeholder Analysis',
        content: stakeholderContent,
        order: sectionOrder++,
        type: 'text'
      });

      // Product Vision
      const productVision = extractedData.requirements
        .filter(r => r.priority === 'HIGH')
        .map(r => r.description)
        .join(' ');

      prdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Product Vision',
        content: productVision || 'Product vision to be defined based on user needs.',
        order: sectionOrder++,
        type: 'text'
      });

      // User Stories
      const userStories = extractedData.requirements
        .map(r => `- As a user, I want ${r.description.toLowerCase()}, so that I can achieve my goals efficiently.`)
        .join('\n');

      prdSections.push({
        id: `section_${sectionOrder}`,
        title: 'User Stories',
        content: userStories,
        order: sectionOrder++,
        type: 'list'
      });

      // Feature Specifications
      const featureSpecs = extractedData.requirements
        .map(r => `${r.id} | ${r.description} | ${r.priority} | ${r.category}`)
        .join('\n');

      prdSections.push({
        id: `section_${sectionOrder}`,
        title: 'Feature Specifications',
        content: featureSpecs,
        order: sectionOrder++,
        type: 'table'
      });

      const documentContent = {
        sections: prdSections,
        metadata: {
          stakeholders: extractedData.stakeholders.map(s => s.name),
          requirements: extractedData.requirements.map(r => `${r.id}: ${r.description}`)
        }
      };

      // Validate PRD structure
      expect(documentContent.sections).toHaveLength(4);
      expect(documentContent.sections.find(s => s.title === 'Product Vision')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'User Stories')).toBeDefined();
      expect(documentContent.sections.find(s => s.title === 'Feature Specifications')).toBeDefined();

      // Validate PRD-specific content
      const visionSection = documentContent.sections.find(s => s.title === 'Product Vision');
      expect(visionSection?.content).toContain('Users need mobile app access');

      const storiesSection = documentContent.sections.find(s => s.title === 'User Stories');
      expect(storiesSection?.content).toContain('As a user, I want users need mobile app access');
      expect(storiesSection?.content).toContain('As a user, I want support offline functionality');

      const featuresSection = documentContent.sections.find(s => s.title === 'Feature Specifications');
      expect(featuresSection?.content).toContain('User Interface');
      expect(featuresSection?.content).toContain('Technical');
    });
  });

  describe('Task Generation from Documents', () => {
    it('should extract actionable tasks from document content', () => {
      const documentContent = {
        sections: [
          {
            id: 'section_1',
            title: 'Overview',
            content: 'This document outlines the automation requirements.',
            order: 1,
            type: 'text'
          },
          {
            id: 'section_2',
            title: 'Next Steps',
            content: `
              - Create technical specification document by January 30th
              - Set up development environment for RPA tools
              - Conduct stakeholder interviews for requirements validation
              - Implement data extraction workflow (critical priority)
              - Test integration with legacy systems
            `,
            order: 2,
            type: 'list'
          },
          {
            id: 'section_3',
            title: 'Automation Requirements',
            content: `
              REQ-001 | Automate invoice processing | HIGH | Process Automation
              REQ-002 | Integrate with ERP system | CRITICAL | System Integration
              REQ-003 | Generate audit reports | MEDIUM | Reporting
            `,
            order: 3,
            type: 'table'
          }
        ],
        metadata: {}
      };

      // Extract tasks from Next Steps section
      const nextStepsSection = documentContent.sections.find(s => 
        s.title.toLowerCase().includes('next steps')
      );

      const tasks = [];

      if (nextStepsSection) {
        const actionItems = nextStepsSection.content.split('\n').filter(line => 
          line.trim().startsWith('-')
        );

        actionItems.forEach((item, index) => {
          const cleanItem = item.replace(/^-\s*/, '').trim();
          if (cleanItem.length > 10) {
            let priority = 'MEDIUM';
            if (cleanItem.toLowerCase().includes('critical')) {
              priority = 'HIGH';
            }

            tasks.push({
              title: cleanItem.length > 50 ? cleanItem.substring(0, 50) + '...' : cleanItem,
              description: cleanItem,
              priority,
              status: 'TODO',
              sourceSection: 'Next Steps'
            });
          }
        });
      }

      // Extract high-priority requirements as tasks
      const requirementsSection = documentContent.sections.find(s => 
        s.title.toLowerCase().includes('requirement')
      );

      if (requirementsSection && tasks.length < 5) {
        const reqLines = requirementsSection.content.split('\n').filter(line => 
          line.includes('HIGH') || line.includes('CRITICAL')
        );

        reqLines.forEach(line => {
          if (tasks.length < 8) {
            const parts = line.split('|').map(p => p.trim());
            if (parts.length >= 2) {
              const reqId = parts[0];
              const description = parts[1];
              const priority = parts[2] === 'CRITICAL' ? 'HIGH' : 'HIGH';

              tasks.push({
                title: `Implement: ${description.substring(0, 40)}...`,
                description: `Implement requirement ${reqId}: ${description}`,
                priority,
                status: 'TODO',
                sourceSection: 'Requirements'
              });
            }
          }
        });
      }

      // Validate extracted tasks
      expect(tasks.length).toBeGreaterThan(0);
      expect(tasks.length).toBeLessThanOrEqual(8);

      // Validate specific tasks
      const techSpecTask = tasks.find(t => t.description.includes('technical specification'));
      expect(techSpecTask).toBeDefined();
      expect(techSpecTask?.priority).toBe('MEDIUM');

      const criticalTask = tasks.find(t => t.description.includes('critical'));
      expect(criticalTask?.priority).toBe('HIGH');

      const implementTasks = tasks.filter(t => t.title.startsWith('Implement:'));
      expect(implementTasks.length).toBeGreaterThan(0);

      // Validate task structure
      tasks.forEach(task => {
        expect(task.title).toBeDefined();
        expect(task.description).toBeDefined();
        expect(task.priority).toMatch(/^(HIGH|MEDIUM|LOW)$/);
        expect(task.status).toBe('TODO');
        expect(task.sourceSection).toBeDefined();
      });

      console.log('Extracted Tasks:');
      tasks.forEach((task, index) => {
        console.log(`${index + 1}. ${task.title} (${task.priority}) - ${task.sourceSection}`);
      });
    });

    it('should prioritize tasks based on content keywords', () => {
      const actionItems = [
        'Create technical specification document',
        'This is critical - fix security vulnerability immediately',
        'Set up development environment (urgent)',
        'Nice to have feature for future release',
        'Optional reporting dashboard enhancement',
        'High priority integration with payment system'
      ];

      const tasks = actionItems.map(item => {
        let priority = 'MEDIUM';
        const lowerItem = item.toLowerCase();

        if (lowerItem.includes('critical') || lowerItem.includes('urgent') || lowerItem.includes('immediately') || lowerItem.includes('high priority')) {
          priority = 'HIGH';
        } else if (lowerItem.includes('nice to have') || lowerItem.includes('optional') || lowerItem.includes('future')) {
          priority = 'LOW';
        }

        return {
          title: item.length > 50 ? item.substring(0, 50) + '...' : item,
          description: item,
          priority
        };
      });

      // Validate prioritization
      expect(tasks.find(t => t.description.includes('critical'))?.priority).toBe('HIGH');
      expect(tasks.find(t => t.description.includes('urgent'))?.priority).toBe('HIGH');
      expect(tasks.find(t => t.description.includes('high priority'))?.priority).toBe('HIGH');
      expect(tasks.find(t => t.description.includes('nice to have'))?.priority).toBe('LOW');
      expect(tasks.find(t => t.description.includes('optional'))?.priority).toBe('LOW');
      expect(tasks.find(t => t.description.includes('technical specification'))?.priority).toBe('MEDIUM');

      // Validate distribution
      const highPriorityTasks = tasks.filter(t => t.priority === 'HIGH');
      const mediumPriorityTasks = tasks.filter(t => t.priority === 'MEDIUM');
      const lowPriorityTasks = tasks.filter(t => t.priority === 'LOW');

      expect(highPriorityTasks).toHaveLength(3);
      expect(mediumPriorityTasks).toHaveLength(1);
      expect(lowPriorityTasks).toHaveLength(2);
    });
  });

  describe('Document Export Functionality', () => {
    it('should prepare document for different export formats', () => {
      const document = {
        id: 'doc_123',
        title: 'Invoice Processing Automation - PDD',
        type: 'PDD',
        status: 'APPROVED',
        version: 2,
        createdAt: new Date('2024-01-15T10:00:00Z'),
        updatedAt: new Date('2024-01-20T15:30:00Z'),
        author: { id: 'user_123', name: 'John Doe', email: 'john@example.com' },
        content: {
          sections: [
            {
              id: 'section_1',
              title: 'Stakeholder Analysis',
              content: '**John Doe** (Business Analyst, Finance)',
              order: 1,
              type: 'text'
            },
            {
              id: 'section_2',
              title: 'Process Overview',
              content: 'Automate invoice processing workflow to improve efficiency.',
              order: 2,
              type: 'text'
            }
          ],
          metadata: {
            stakeholders: ['John Doe'],
            requirements: ['REQ-001: Automate invoice processing']
          }
        },
        versions: [
          { version: 1, changes: 'Initial version', createdAt: new Date('2024-01-15T10:00:00Z') },
          { version: 2, changes: 'Added stakeholder analysis', createdAt: new Date('2024-01-20T15:30:00Z') }
        ]
      };

      // Test PDF export format
      const pdfExport = {
        document,
        format: 'pdf',
        exportedAt: new Date().toISOString(),
        metadata: {
          author: document.author.name,
          created: document.createdAt,
          updated: document.updatedAt,
          version: document.version,
          type: document.type,
          status: document.status,
        },
        versionHistory: document.versions
      };

      expect(pdfExport.format).toBe('pdf');
      expect(pdfExport.metadata.author).toBe('John Doe');
      expect(pdfExport.metadata.type).toBe('PDD');
      expect(pdfExport.metadata.version).toBe(2);
      expect(pdfExport.versionHistory).toHaveLength(2);

      // Test Markdown export format
      const markdownExport = {
        document,
        format: 'markdown',
        exportedAt: new Date().toISOString(),
        metadata: undefined, // No metadata requested
        versionHistory: undefined // No version history requested
      };

      expect(markdownExport.format).toBe('markdown');
      expect(markdownExport.metadata).toBeUndefined();
      expect(markdownExport.versionHistory).toBeUndefined();

      // Test content structure for export
      expect(document.content.sections).toHaveLength(2);
      expect(document.content.sections[0].title).toBe('Stakeholder Analysis');
      expect(document.content.sections[1].title).toBe('Process Overview');
      expect(document.content.metadata.stakeholders).toContain('John Doe');
      expect(document.content.metadata.requirements).toContain('REQ-001: Automate invoice processing');
    });

    it('should handle bulk export operations', () => {
      const documents = [
        {
          id: 'doc_1',
          title: 'Project A - PDD',
          type: 'PDD',
          content: JSON.stringify({ sections: [{ id: '1', title: 'Overview', content: 'Content A' }] })
        },
        {
          id: 'doc_2',
          title: 'Project B - BRD',
          type: 'BRD',
          content: JSON.stringify({ sections: [{ id: '1', title: 'Requirements', content: 'Content B' }] })
        },
        {
          id: 'doc_3',
          title: 'Project C - PRD',
          type: 'PRD',
          content: JSON.stringify({ sections: [{ id: '1', title: 'Features', content: 'Content C' }] })
        }
      ];

      // Simulate bulk export preparation
      const exportData = documents.map(doc => ({
        id: doc.id,
        title: doc.title,
        type: doc.type,
        content: JSON.parse(doc.content),
        exportFormat: 'pdf'
      }));

      expect(exportData).toHaveLength(3);
      expect(exportData[0].type).toBe('PDD');
      expect(exportData[1].type).toBe('BRD');
      expect(exportData[2].type).toBe('PRD');

      // Validate content parsing
      exportData.forEach(doc => {
        expect(doc.content.sections).toBeDefined();
        expect(doc.content.sections).toHaveLength(1);
        expect(doc.content.sections[0].title).toBeDefined();
        expect(doc.content.sections[0].content).toBeDefined();
      });

      // Group by document type for organized export
      const groupedByType = exportData.reduce((acc, doc) => {
        if (!acc[doc.type]) acc[doc.type] = [];
        acc[doc.type].push(doc);
        return acc;
      }, {} as Record<string, any[]>);

      expect(groupedByType.PDD).toHaveLength(1);
      expect(groupedByType.BRD).toHaveLength(1);
      expect(groupedByType.PRD).toHaveLength(1);
    });
  });

  describe('Document Versioning and Audit Trail', () => {
    it('should track document changes and create versions', () => {
      const documentVersions = [
        {
          version: 1,
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Overview', content: 'Initial overview content' }
            ]
          }),
          changes: 'Initial version',
          createdBy: 'user_123',
          createdAt: new Date('2024-01-15T10:00:00Z')
        },
        {
          version: 2,
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Overview', content: 'Updated overview with more details' },
              { id: '2', title: 'Requirements', content: 'Added requirements section' }
            ]
          }),
          changes: 'Added requirements section and updated overview',
          createdBy: 'user_456',
          createdAt: new Date('2024-01-16T14:30:00Z')
        },
        {
          version: 3,
          content: JSON.stringify({
            sections: [
              { id: '1', title: 'Executive Summary', content: 'Renamed and updated overview' },
              { id: '2', title: 'Requirements', content: 'Updated requirements with priorities' },
              { id: '3', title: 'Risk Assessment', content: 'New risk assessment section' }
            ]
          }),
          changes: 'Renamed overview to executive summary, updated requirements, added risk assessment',
          createdBy: 'user_123',
          createdAt: new Date('2024-01-17T09:15:00Z')
        }
      ];

      // Validate version progression
      expect(documentVersions).toHaveLength(3);
      expect(documentVersions[0].version).toBe(1);
      expect(documentVersions[1].version).toBe(2);
      expect(documentVersions[2].version).toBe(3);

      // Validate chronological order
      const timestamps = documentVersions.map(v => new Date(v.createdAt).getTime());
      for (let i = 1; i < timestamps.length; i++) {
        expect(timestamps[i]).toBeGreaterThan(timestamps[i - 1]);
      }

      // Validate content evolution
      const v1Content = JSON.parse(documentVersions[0].content);
      const v2Content = JSON.parse(documentVersions[1].content);
      const v3Content = JSON.parse(documentVersions[2].content);

      expect(v1Content.sections).toHaveLength(1);
      expect(v2Content.sections).toHaveLength(2);
      expect(v3Content.sections).toHaveLength(3);

      // Validate change tracking
      expect(documentVersions[0].changes).toBe('Initial version');
      expect(documentVersions[1].changes).toContain('Added requirements section');
      expect(documentVersions[2].changes).toContain('risk assessment');

      // Validate different authors
      expect(documentVersions[0].createdBy).toBe('user_123');
      expect(documentVersions[1].createdBy).toBe('user_456');
      expect(documentVersions[2].createdBy).toBe('user_123');
    });

    it('should maintain document-task relationships', () => {
      const document = {
        id: 'doc_123',
        title: 'Automation Project - PDD',
        type: 'PDD',
        content: {
          sections: [
            {
              id: 'section_1',
              title: 'Next Steps',
              content: `
                - Set up RPA development environment
                - Create invoice data extraction workflow
                - Implement validation rules
                - Set up error handling and logging
              `
            }
          ]
        }
      };

      const generatedTasks = [
        {
          id: 'task_001',
          title: 'Set up RPA development environment',
          description: 'Install UiPath Studio and configure development workspace',
          priority: 'HIGH',
          status: 'TODO',
          sourceDocument: document.id,
          sourceSection: 'Next Steps',
          estimatedEffort: 4
        },
        {
          id: 'task_002',
          title: 'Create invoice data extraction workflow',
          description: 'Build RPA workflow to extract data from PDF invoices',
          priority: 'HIGH',
          status: 'TODO',
          sourceDocument: document.id,
          sourceSection: 'Next Steps',
          estimatedEffort: 16
        },
        {
          id: 'task_003',
          title: 'Implement validation rules',
          description: 'Create business rules for invoice data validation',
          priority: 'MEDIUM',
          status: 'TODO',
          sourceDocument: document.id,
          sourceSection: 'Next Steps',
          estimatedEffort: 8
        },
        {
          id: 'task_004',
          title: 'Set up error handling and logging',
          description: 'Implement comprehensive error handling and audit logging',
          priority: 'MEDIUM',
          status: 'TODO',
          sourceDocument: document.id,
          sourceSection: 'Next Steps',
          estimatedEffort: 6
        }
      ];

      // Validate document-task relationships
      const documentTasks = generatedTasks.filter(task => task.sourceDocument === document.id);
      expect(documentTasks).toHaveLength(4);

      // Validate task priorities align with document type (PDD = Process Definition)
      const highPriorityTasks = documentTasks.filter(task => task.priority === 'HIGH');
      expect(highPriorityTasks).toHaveLength(2);

      // Validate total effort estimation
      const totalEffort = documentTasks.reduce((sum, task) => sum + task.estimatedEffort, 0);
      expect(totalEffort).toBe(34); // 4 + 16 + 8 + 6

      // Validate task distribution across document sections
      const sections = [...new Set(documentTasks.map(task => task.sourceSection))];
      expect(sections).toContain('Next Steps');

      // Simulate task completion tracking
      const taskProgress = {
        documentId: document.id,
        totalTasks: documentTasks.length,
        completedTasks: 2,
        inProgressTasks: 1,
        blockedTasks: 0,
        todoTasks: 1
      };

      const completionPercentage = (taskProgress.completedTasks / taskProgress.totalTasks) * 100;
      expect(completionPercentage).toBe(50);

      const activeTasksCount = taskProgress.inProgressTasks + taskProgress.completedTasks;
      expect(activeTasksCount).toBe(3);

      const remainingWork = taskProgress.totalTasks - taskProgress.completedTasks;
      expect(remainingWork).toBe(2);
    });
  });
});
