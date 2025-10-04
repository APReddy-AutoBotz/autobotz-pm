/**
 * Tests for Demo AI Provider
 */

import { DemoAIProvider } from '../demo-provider';

describe('DemoAIProvider', () => {
  let provider: DemoAIProvider;

  beforeEach(() => {
    provider = new DemoAIProvider({ provider: 'demo', apiKey: 'demo', model: 'demo' });
  });

  describe('complete', () => {
    it('should return contextual response for business requirements', async () => {
      const prompt = 'Generate business requirements for a project management system';
      const response = await provider.complete(prompt);
      
      expect(response).toContain('business requirements');
      expect(response).toContain('User Authentication');
      expect(response).toContain('Project Management');
      expect(typeof response).toBe('string');
      expect(response.length).toBeGreaterThan(100);
    });

    it('should return process analysis for flow-related prompts', async () => {
      const prompt = 'Analyze this process flow and suggest improvements';
      const response = await provider.complete(prompt);
      
      expect(response).toContain('Process Analysis');
      expect(response).toContain('As-Is');
      expect(response).toContain('To-Be');
      expect(response).toContain('improvements');
    });

    it('should return meeting summary for transcript prompts', async () => {
      const prompt = 'Summarize this meeting transcript and extract action items';
      const response = await provider.complete(prompt);
      
      expect(response).toContain('Meeting Summary');
      expect(response).toContain('Action Items');
      expect(response).toContain('Next Steps');
    });

    it('should return default response for generic prompts', async () => {
      const prompt = 'Hello, how are you?';
      const response = await provider.complete(prompt);
      
      expect(response).toContain('demo mode');
      expect(response).toContain('BYOK');
      expect(response).toContain('Key points addressed');
    });

    it('should simulate processing delay', async () => {
      const startTime = Date.now();
      await provider.complete('test prompt');
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThan(1000); // At least 1 second
      expect(endTime - startTime).toBeLessThan(5000); // Less than 5 seconds
    });
  });

  describe('generateDocument', () => {
    it('should generate BRD document with proper structure', async () => {
      const doc = await provider.generateDocument('BRD', 'Sample meeting notes about project requirements');
      
      expect(doc.type).toBe('BRD');
      expect(doc.title).toContain('Business Requirements Document');
      expect(doc.meta.organizationId).toBe('demo-org');
      expect(doc.meta.version).toBe('1.0.0');
      expect(doc.sections).toHaveLength(4);
      
      // Check section structure
      expect(doc.sections[0].title).toBe('Executive Summary');
      expect(doc.sections[1].title).toBe('Business Objectives');
      expect(doc.sections[2].title).toBe('Functional Requirements');
      expect(doc.sections[3].title).toBe('Non-Functional Requirements');
      
      // Check extracted tasks
      expect(doc.extractedTasks).toBeDefined();
      expect(doc.extractedTasks!.length).toBeGreaterThan(0);
      expect(doc.extractedTasks![0]).toHaveProperty('title');
      expect(doc.extractedTasks![0]).toHaveProperty('priority');
      expect(doc.extractedTasks![0]).toHaveProperty('estimatedHours');
    });

    it('should generate PDD document with proper structure', async () => {
      const doc = await provider.generateDocument('PDD', 'Process workflow notes');
      
      expect(doc.type).toBe('PDD');
      expect(doc.title).toContain('Process Definition Document');
      expect(doc.sections).toHaveLength(4);
      
      // Check for process-specific sections
      expect(doc.sections.some(s => s.title === 'Process Steps')).toBe(true);
      expect(doc.sections.some(s => s.title === 'Roles and Responsibilities')).toBe(true);
      
      // Check for tables in roles section
      const rolesSection = doc.sections.find(s => s.title === 'Roles and Responsibilities');
      expect(rolesSection?.tables).toBeDefined();
      expect(rolesSection?.tables![0].headers).toContain('Role');
      expect(rolesSection?.tables![0].headers).toContain('Responsibilities');
    });

    it('should generate PRD document with proper structure', async () => {
      const doc = await provider.generateDocument('PRD', 'Product feature requirements');
      
      expect(doc.type).toBe('PRD');
      expect(doc.title).toContain('Product Requirements Document');
      expect(doc.sections).toHaveLength(4);
      
      // Check for product-specific sections
      expect(doc.sections.some(s => s.title === 'User Stories')).toBe(true);
      expect(doc.sections.some(s => s.title === 'Feature Requirements')).toBe(true);
      expect(doc.sections.some(s => s.title === 'Success Metrics')).toBe(true);
      
      // Check for acceptance criteria
      expect(doc.acceptanceCriteria).toBeDefined();
      expect(doc.acceptanceCriteria!.length).toBeGreaterThan(0);
    });

    it('should simulate processing delay for document generation', async () => {
      const startTime = Date.now();
      await provider.generateDocument('BRD', 'test notes');
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThan(2000); // At least 2 seconds
      expect(endTime - startTime).toBeLessThan(8000); // Less than 8 seconds
    });
  });

  describe('generateFlow', () => {
    it('should generate flow from notes with As-Is and To-Be states', async () => {
      const flow = await provider.generateFlow('notes', 'Current manual approval process');
      
      expect(flow.asIs).toBeDefined();
      expect(flow.toBe).toBeDefined();
      expect(flow.rationale).toBeDefined();
      expect(flow.implementationPlan).toBeDefined();
      
      // Check As-Is flow structure
      expect(flow.asIs.nodes).toHaveLength(6);
      expect(flow.asIs.edges).toHaveLength(6);
      expect(flow.asIs.metadata.title).toContain('As-Is');
      
      // Check To-Be flow structure
      expect(flow.toBe.nodes).toHaveLength(7);
      expect(flow.toBe.edges).toHaveLength(7);
      expect(flow.toBe.metadata.title).toContain('To-Be');
      expect(flow.toBe.metadata.improvements).toBeDefined();
      expect(flow.toBe.metadata.estimatedSavings).toBeDefined();
      
      // Check implementation plan
      expect(flow.implementationPlan!.length).toBe(2);
      expect(flow.implementationPlan![0]).toHaveProperty('phase');
      expect(flow.implementationPlan![0]).toHaveProperty('tasks');
      expect(flow.implementationPlan![0]).toHaveProperty('timeline');
    });

    it('should generate project-based flow with development lifecycle', async () => {
      const flow = await provider.generateFlow('project', 'Software development project');
      
      expect(flow.asIs.nodes).toHaveLength(6);
      expect(flow.toBe.nodes).toHaveLength(6);
      
      // Check for development-specific nodes
      expect(flow.asIs.nodes.some(n => n.label.includes('Requirements'))).toBe(true);
      expect(flow.asIs.nodes.some(n => n.label.includes('Development'))).toBe(true);
      expect(flow.asIs.nodes.some(n => n.label.includes('Testing'))).toBe(true);
      
      // Check for agile improvements in To-Be
      expect(flow.toBe.nodes.some(n => n.label.includes('Agile'))).toBe(true);
      expect(flow.toBe.nodes.some(n => n.label.includes('Sprint'))).toBe(true);
    });

    it('should include proper node and edge structure', async () => {
      const flow = await provider.generateFlow('notes', 'test process');
      
      // Validate node structure
      flow.asIs.nodes.forEach(node => {
        expect(node).toHaveProperty('id');
        expect(node).toHaveProperty('label');
        expect(node).toHaveProperty('kind');
        expect(node).toHaveProperty('position');
        expect(node.position).toHaveProperty('x');
        expect(node.position).toHaveProperty('y');
        expect(['start', 'process', 'decision', 'end']).toContain(node.kind);
      });
      
      // Validate edge structure
      flow.asIs.edges.forEach(edge => {
        expect(edge).toHaveProperty('id');
        expect(edge).toHaveProperty('from');
        expect(edge).toHaveProperty('to');
        expect(edge).toHaveProperty('label');
      });
    });

    it('should simulate processing delay for flow generation', async () => {
      const startTime = Date.now();
      await provider.generateFlow('notes', 'test process');
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThan(1500); // At least 1.5 seconds
      expect(endTime - startTime).toBeLessThan(6000); // Less than 6 seconds
    });
  });

  describe('extractTasks', () => {
    it('should extract realistic tasks from specification', async () => {
      const tasks = await provider.extractTasks('Build a project management system with authentication and task tracking');
      
      expect(tasks).toHaveLength(8);
      
      // Check task structure
      tasks.forEach(task => {
        expect(task).toHaveProperty('title');
        expect(task).toHaveProperty('description');
        expect(task).toHaveProperty('priority');
        expect(task).toHaveProperty('estimatedHours');
        expect(['low', 'medium', 'high']).toContain(task.priority);
        expect(typeof task.estimatedHours).toBe('number');
        expect(task.estimatedHours).toBeGreaterThan(0);
      });
      
      // Check for expected tasks
      expect(tasks.some(t => t.title.includes('authentication'))).toBe(true);
      expect(tasks.some(t => t.title.includes('database'))).toBe(true);
      expect(tasks.some(t => t.title.includes('project'))).toBe(true);
    });

    it('should prioritize tasks appropriately', async () => {
      const tasks = await provider.extractTasks('test specification');
      
      const highPriorityTasks = tasks.filter(t => t.priority === 'high');
      const mediumPriorityTasks = tasks.filter(t => t.priority === 'medium');
      const lowPriorityTasks = tasks.filter(t => t.priority === 'low');
      
      expect(highPriorityTasks.length).toBeGreaterThan(0);
      expect(mediumPriorityTasks.length).toBeGreaterThan(0);
      expect(lowPriorityTasks.length).toBeGreaterThan(0);
      
      // Infrastructure tasks should be high priority
      expect(highPriorityTasks.some(t => t.title.includes('infrastructure'))).toBe(true);
      expect(highPriorityTasks.some(t => t.title.includes('authentication'))).toBe(true);
    });

    it('should provide realistic effort estimates', async () => {
      const tasks = await provider.extractTasks('test specification');
      
      tasks.forEach(task => {
        expect(task.estimatedHours).toBeGreaterThan(4); // Minimum reasonable estimate
        expect(task.estimatedHours).toBeLessThan(40); // Maximum reasonable estimate
        expect(task.estimatedHours % 2).toBe(0); // Should be even numbers
      });
    });

    it('should simulate processing delay for task extraction', async () => {
      const startTime = Date.now();
      await provider.extractTasks('test specification');
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThan(1000); // At least 1 second
      expect(endTime - startTime).toBeLessThan(4000); // Less than 4 seconds
    });
  });

  describe('Error Handling', () => {
    it('should handle empty inputs gracefully', async () => {
      const response = await provider.complete('');
      expect(typeof response).toBe('string');
      expect(response.length).toBeGreaterThan(0);
      
      const doc = await provider.generateDocument('BRD', '');
      expect(doc.type).toBe('BRD');
      expect(doc.sections.length).toBeGreaterThan(0);
      
      const flow = await provider.generateFlow('notes', '');
      expect(flow.asIs.nodes.length).toBeGreaterThan(0);
      
      const tasks = await provider.extractTasks('');
      expect(tasks.length).toBeGreaterThan(0);
    });

    it('should handle invalid document types gracefully', async () => {
      // TypeScript should prevent this, but test runtime behavior
      const doc = await provider.generateDocument('INVALID' as any, 'test');
      expect(doc.type).toBe('INVALID');
      expect(doc.sections).toBeDefined();
    });
  });

  describe('Consistency', () => {
    it('should generate consistent document structure across calls', async () => {
      const doc1 = await provider.generateDocument('BRD', 'test input');
      const doc2 = await provider.generateDocument('BRD', 'test input');
      
      expect(doc1.sections.length).toBe(doc2.sections.length);
      expect(doc1.sections.map(s => s.title)).toEqual(doc2.sections.map(s => s.title));
    });

    it('should generate consistent flow structure across calls', async () => {
      const flow1 = await provider.generateFlow('notes', 'test process');
      const flow2 = await provider.generateFlow('notes', 'test process');
      
      expect(flow1.asIs.nodes.length).toBe(flow2.asIs.nodes.length);
      expect(flow1.toBe.nodes.length).toBe(flow2.toBe.nodes.length);
    });

    it('should generate consistent task count across calls', async () => {
      const tasks1 = await provider.extractTasks('test specification');
      const tasks2 = await provider.extractTasks('test specification');
      
      expect(tasks1.length).toBe(tasks2.length);
    });
  });
});