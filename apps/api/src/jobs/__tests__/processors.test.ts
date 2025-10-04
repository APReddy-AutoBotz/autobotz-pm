import { JobProcessors } from '../processors';
import { Job, DocumentGenerationJob, FlowGenerationJob, ExportJob, ImportJob, AIProcessingJob } from '../types';

// Mock logger
jest.mock('../lib/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  },
}));

describe('JobProcessors', () => {
  const mockJob = (data: any): Job<any> => ({
    id: 'test-job-123',
    name: 'test-job',
    data,
    opts: {},
    progress: 0,
    returnvalue: null,
    failedReason: '',
    stacktrace: [],
    attemptsMade: 0,
    delay: 0,
    timestamp: Date.now(),
    processedOn: Date.now(),
    finishedOn: 0,
    retry: jest.fn(),
    remove: jest.fn(),
    updateProgress: jest.fn().mockResolvedValue(undefined),
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('processDocumentGeneration', () => {
    it('should process document generation job successfully', async () => {
      const jobData: DocumentGenerationJob = {
        type: 'BRD',
        notes: 'Test meeting notes for BRD generation',
        templateId: 'template-123',
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processDocumentGeneration(job);

      expect(job.updateProgress).toHaveBeenCalledWith(10);
      expect(job.updateProgress).toHaveBeenCalledWith(50);
      expect(job.updateProgress).toHaveBeenCalledWith(80);
      expect(job.updateProgress).toHaveBeenCalledWith(100);

      expect(result).toEqual({
        documentId: expect.any(String),
        title: 'Generated BRD Document',
        status: 'completed',
        sections: expect.any(Array),
      });

      expect(result.sections).toHaveLength(2);
      expect(result.sections[0]).toEqual({
        id: 'intro',
        title: 'Introduction',
        content: 'Generated content...',
      });
    });

    it('should handle document generation errors', async () => {
      const jobData: DocumentGenerationJob = {
        type: 'PRD',
        notes: 'Test notes',
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      job.updateProgress = jest.fn().mockRejectedValue(new Error('Progress update failed'));

      await expect(JobProcessors.processDocumentGeneration(job)).rejects.toThrow('Progress update failed');
    });

    it('should process different document types', async () => {
      const types: Array<'BRD' | 'PDD' | 'PRD'> = ['BRD', 'PDD', 'PRD'];

      for (const type of types) {
        const jobData: DocumentGenerationJob = {
          type,
          notes: `Test notes for ${type}`,
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: `req-${type}`,
        };

        const job = mockJob(jobData);
        const result = await JobProcessors.processDocumentGeneration(job);

        expect(result.title).toBe(`Generated ${type} Document`);
      }
    });
  });

  describe('processFlowGeneration', () => {
    it('should process flow generation from notes', async () => {
      const jobData: FlowGenerationJob = {
        source: 'notes',
        input: 'Process flow: Start -> Review -> Approve -> End',
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processFlowGeneration(job);

      expect(job.updateProgress).toHaveBeenCalledWith(10);
      expect(job.updateProgress).toHaveBeenCalledWith(50);
      expect(job.updateProgress).toHaveBeenCalledWith(80);
      expect(job.updateProgress).toHaveBeenCalledWith(100);

      expect(result).toEqual({
        flowId: expect.any(String),
        asIsFlow: {
          nodes: expect.any(Array),
          edges: expect.any(Array),
        },
        toBeFlow: {
          nodes: expect.any(Array),
          edges: expect.any(Array),
        },
      });

      expect(result.asIsFlow.nodes).toHaveLength(3);
      expect(result.asIsFlow.edges).toHaveLength(2);
      expect(result.toBeFlow.nodes).toHaveLength(3);
      expect(result.toBeFlow.edges).toHaveLength(2);
    });

    it('should process flow generation from project data', async () => {
      const jobData: FlowGenerationJob = {
        source: 'project',
        input: 'project-123',
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processFlowGeneration(job);

      expect(result.flowId).toBeDefined();
      expect(result.asIsFlow).toBeDefined();
      expect(result.toBeFlow).toBeDefined();
    });

    it('should handle flow generation errors', async () => {
      const jobData: FlowGenerationJob = {
        source: 'notes',
        input: 'Invalid input',
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      // Simulate processing delay failure
      jest.spyOn(global, 'setTimeout').mockImplementation((callback: any) => {
        throw new Error('Processing timeout');
      });

      await expect(JobProcessors.processFlowGeneration(job)).rejects.toThrow('Processing timeout');

      jest.restoreAllMocks();
    });
  });

  describe('processExport', () => {
    it('should process PDF export successfully', async () => {
      const jobData: ExportJob = {
        format: 'pdf',
        resourceType: 'document',
        resourceId: 'doc-123',
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processExport(job);

      expect(job.updateProgress).toHaveBeenCalledWith(10);
      expect(job.updateProgress).toHaveBeenCalledWith(30);
      expect(job.updateProgress).toHaveBeenCalledWith(70);
      expect(job.updateProgress).toHaveBeenCalledWith(100);

      expect(result).toEqual({
        exportId: expect.any(String),
        format: 'pdf',
        resourceType: 'document',
        resourceId: 'doc-123',
        fileUrl: expect.stringContaining('https://storage.example.com/exports/'),
        fileSize: 51200, // 50KB
        status: 'completed',
      });
    });

    it('should process different export formats', async () => {
      const formats: Array<'pdf' | 'docx' | 'csv' | 'json'> = ['pdf', 'docx', 'csv', 'json'];

      for (const format of formats) {
        const jobData: ExportJob = {
          format,
          resourceType: 'project',
          resourceId: 'project-123',
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: `req-${format}`,
        };

        const job = mockJob(jobData);
        const result = await JobProcessors.processExport(job);

        expect(result.format).toBe(format);
        expect(result.fileUrl).toContain(`.${format}`);
      }
    });

    it('should process different resource types', async () => {
      const resourceTypes: Array<'document' | 'project' | 'tasks'> = ['document', 'project', 'tasks'];

      for (const resourceType of resourceTypes) {
        const jobData: ExportJob = {
          format: 'pdf',
          resourceType,
          resourceId: `${resourceType}-123`,
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: `req-${resourceType}`,
        };

        const job = mockJob(jobData);
        const result = await JobProcessors.processExport(job);

        expect(result.resourceType).toBe(resourceType);
        expect(result.resourceId).toBe(`${resourceType}-123`);
      }
    });
  });

  describe('processImport', () => {
    it('should process CSV import successfully', async () => {
      const csvData = Buffer.from('title,description,priority\nTask 1,Description 1,high\nTask 2,Description 2,medium').toString('base64');
      
      const jobData: ImportJob = {
        format: 'csv',
        sourceType: 'csv',
        fileData: csvData,
        mapping: { title: 'name', description: 'desc' },
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processImport(job);

      expect(job.updateProgress).toHaveBeenCalledWith(10);
      expect(job.updateProgress).toHaveBeenCalledWith(30);
      expect(job.updateProgress).toHaveBeenCalledWith(50);
      expect(job.updateProgress).toHaveBeenCalledWith(70);
      expect(job.updateProgress).toHaveBeenCalledWith(100);

      expect(result).toEqual({
        importId: expect.any(String),
        totalRecords: 2,
        successfulRecords: expect.any(Number),
        failedRecords: expect.any(Number),
        errors: expect.any(Array),
        warnings: expect.any(Array),
        status: 'completed',
      });
    });

    it('should process JSON import successfully', async () => {
      const jsonData = Buffer.from(JSON.stringify([
        { title: 'Task 1', description: 'Description 1', priority: 'high' },
        { title: 'Task 2', description: 'Description 2', priority: 'medium' },
      ])).toString('base64');
      
      const jobData: ImportJob = {
        format: 'json',
        sourceType: 'jira',
        fileData: jsonData,
        userId: 'user-123',
        organizationId: 'org-123',
        projectId: 'project-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processImport(job);

      expect(result.totalRecords).toBe(2);
      expect(result.status).toBe('completed');
    });

    it('should handle import validation errors', async () => {
      const csvData = Buffer.from('title,description,priority\n,Description 1,invalid_priority\nTask 2,,medium').toString('base64');
      
      const jobData: ImportJob = {
        format: 'csv',
        sourceType: 'csv',
        fileData: csvData,
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processImport(job);

      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.failedRecords).toBeGreaterThan(0);
    });

    it('should handle invalid file data', async () => {
      const jobData: ImportJob = {
        format: 'json',
        sourceType: 'jira',
        fileData: 'invalid-base64-data',
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);

      await expect(JobProcessors.processImport(job)).rejects.toThrow('Failed to parse import data');
    });
  });

  describe('processAIOperation', () => {
    it('should process AI operation successfully', async () => {
      const jobData: AIProcessingJob = {
        operation: 'document_generation',
        input: { notes: 'Test input for AI processing' },
        config: {
          provider: 'openai',
          model: 'gpt-4',
          temperature: 0.7,
          maxTokens: 1000,
        },
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      const result = await JobProcessors.processAIOperation(job);

      expect(job.updateProgress).toHaveBeenCalledWith(10);
      expect(job.updateProgress).toHaveBeenCalledWith(20);
      expect(job.updateProgress).toHaveBeenCalledWith(80);
      expect(job.updateProgress).toHaveBeenCalledWith(100);

      expect(result).toEqual({
        operation: 'document_generation',
        result: 'AI processed result for document_generation',
        tokensUsed: 150,
        cost: 0.003,
        model: 'gpt-4',
        provider: 'openai',
        processingTime: 2500,
      });
    });

    it('should process different AI operations', async () => {
      const operations: Array<'document_generation' | 'flow_generation' | 'task_extraction'> = [
        'document_generation',
        'flow_generation', 
        'task_extraction'
      ];

      for (const operation of operations) {
        const jobData: AIProcessingJob = {
          operation,
          input: { test: 'input' },
          config: {
            provider: 'azure',
            model: 'gpt-3.5-turbo',
          },
          userId: 'user-123',
          organizationId: 'org-123',
          requestId: `req-${operation}`,
        };

        const job = mockJob(jobData);
        const result = await JobProcessors.processAIOperation(job);

        expect(result.operation).toBe(operation);
        expect(result.provider).toBe('azure');
        expect(result.model).toBe('gpt-3.5-turbo');
      }
    });

    it('should handle AI processing errors', async () => {
      const jobData: AIProcessingJob = {
        operation: 'document_generation',
        input: { notes: 'Test input' },
        config: {
          provider: 'openai',
          model: 'gpt-4',
        },
        userId: 'user-123',
        organizationId: 'org-123',
        requestId: 'req-123',
      };

      const job = mockJob(jobData);
      job.updateProgress = jest.fn().mockRejectedValueOnce(new Error('AI service unavailable'));

      await expect(JobProcessors.processAIOperation(job)).rejects.toThrow('AI service unavailable');
    });
  });
});