// Simple test for document intelligence
import { describe, it, expect } from 'vitest';
import { MockAIProvider } from '../providers/mock.js';

describe('Simple Document Intelligence Test', () => {
  it('should create mock provider', () => {
    const provider = new MockAIProvider();
    expect(provider).toBeDefined();
  });

  it('should analyze transcript', async () => {
    const provider = new MockAIProvider();
    const result = await provider.analyzeTranscript('John: Hello world');
    
    expect(result).toBeDefined();
    expect(result.stakeholders).toBeDefined();
    expect(result.keyTopics).toBeDefined();
  });

  it('should generate document', async () => {
    const provider = new MockAIProvider();
    const transcriptData = {
      stakeholders: [],
      requirements: [],
      decisions: [],
      actionItems: [],
      keyTopics: ['test'],
      meetingType: 'requirements' as const,
      confidence: 0.8
    };
    
    const result = await provider.generateDocument(transcriptData, 'BRD');
    
    expect(result).toBeDefined();
    expect(result.title).toContain('Business Requirements Document');
    expect(result.sections).toBeDefined();
  });
});
