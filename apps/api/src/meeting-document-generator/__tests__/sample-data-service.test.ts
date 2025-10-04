/**
 * Sample Data Service Tests
 */

import { describe, it, expect } from 'vitest';
import { SampleDataService } from '../sample-data-service';

describe('SampleDataService', () => {
  const service = new SampleDataService();

  describe('getSampleTranscript', () => {
    it('should return a valid sample transcript', () => {
      const transcript = service.getSampleTranscript();

      expect(transcript).toBeDefined();
      expect(transcript.id).toBe('sample-transcript-1');
      expect(transcript.filename).toContain('ecommerce');
      expect(transcript.content).toContain('Meeting Transcript');
      expect(transcript.duration).toBe(45);
      expect(transcript.speakers).toHaveLength(4);
      expect(transcript.speakers).toContain('Sarah Chen');
      expect(transcript.speakers).toContain('Mike Rodriguez');
    });

    it('should include realistic meeting content', () => {
      const transcript = service.getSampleTranscript();

      expect(transcript.content).toContain('WHEN');
      expect(transcript.content).toContain('THEN');
      expect(transcript.content).toContain('SHALL');
      expect(transcript.content).toContain('[00:');
      expect(transcript.content).toContain('checkout');
      expect(transcript.content).toContain('requirements');
    });

    it('should include metadata', () => {
      const transcript = service.getSampleTranscript();

      expect(transcript.metadata).toBeDefined();
      expect(transcript.metadata.meetingType).toBe('Requirements Gathering');
      expect(transcript.metadata.date).toBe('2024-01-15');
      expect(transcript.metadata.participants).toBe(4);
    });
  });

  describe('getSampleBRD', () => {
    it('should return a valid sample BRD', () => {
      const brd = service.getSampleBRD();

      expect(brd).toBeDefined();
      expect(brd.id).toBe('sample-brd-1');
      expect(brd.type).toBe('BRD');
      expect(brd.title).toContain('Business Requirements Document');
      expect(brd.content).toBeDefined();
      expect(brd.content.sections).toBeInstanceOf(Array);
    });

    it('should include all required BRD sections', () => {
      const brd = service.getSampleBRD();
      const sectionIds = brd.content.sections.map((s: any) => s.id);

      expect(sectionIds).toContain('executive-summary');
      expect(sectionIds).toContain('business-objectives');
      expect(sectionIds).toContain('stakeholders');
      expect(sectionIds).toContain('functional-requirements');
      expect(sectionIds).toContain('non-functional-requirements');
      expect(sectionIds).toContain('constraints');
      expect(sectionIds).toContain('risks');
    });

    it('should include citations with confidence scores', () => {
      const brd = service.getSampleBRD();
      const executiveSummary = brd.content.sections.find(
        (s: any) => s.id === 'executive-summary'
      );

      expect(executiveSummary.citations).toBeDefined();
      expect(executiveSummary.citations).toBeInstanceOf(Array);
      expect(executiveSummary.citations.length).toBeGreaterThan(0);

      const citation = executiveSummary.citations[0];
      expect(citation.source).toBeDefined();
      expect(citation.timestamp).toBeDefined();
      expect(citation.text).toBeDefined();
      expect(citation.confidence).toBeGreaterThan(0);
      expect(citation.confidence).toBeLessThanOrEqual(1);
    });

    it('should include functional requirements in proper format', () => {
      const brd = service.getSampleBRD();
      const functionalReqs = brd.content.sections.find(
        (s: any) => s.id === 'functional-requirements'
      );

      expect(functionalReqs.content).toContain('FR-1');
      expect(functionalReqs.content).toContain('WHEN');
      expect(functionalReqs.content).toContain('THEN');
      expect(functionalReqs.content).toContain('SHALL');
      expect(functionalReqs.content).toContain('Priority:');
    });

    it('should include metadata', () => {
      const brd = service.getSampleBRD();

      expect(brd.metadata).toBeDefined();
      expect(brd.metadata.author).toBe('Mike Rodriguez');
      expect(brd.metadata.version).toBe('1.0');
      expect(brd.metadata.created).toBeInstanceOf(Date);
    });
  });

  describe('getAllSampleDocuments', () => {
    it('should return an array of sample documents', () => {
      const documents = service.getAllSampleDocuments();

      expect(documents).toBeInstanceOf(Array);
      expect(documents.length).toBeGreaterThan(0);
    });

    it('should include BRD in the list', () => {
      const documents = service.getAllSampleDocuments();
      const brd = documents.find(doc => doc.type === 'BRD');

      expect(brd).toBeDefined();
      expect(brd?.id).toBe('sample-brd-1');
    });
  });

  describe('getQuickStartWorkflow', () => {
    it('should return workflow with steps', () => {
      const workflow = service.getQuickStartWorkflow();

      expect(workflow).toBeDefined();
      expect(workflow.steps).toBeInstanceOf(Array);
      expect(workflow.steps.length).toBeGreaterThan(0);
      expect(workflow.totalEstimatedTime).toBeDefined();
    });

    it('should include all required workflow steps', () => {
      const workflow = service.getQuickStartWorkflow();
      const stepIds = workflow.steps.map(s => s.id);

      expect(stepIds).toContain('upload');
      expect(stepIds).toContain('template');
      expect(stepIds).toContain('generate');
      expect(stepIds).toContain('edit');
      expect(stepIds).toContain('export');
    });

    it('should have proper step structure', () => {
      const workflow = service.getQuickStartWorkflow();
      const firstStep = workflow.steps[0];

      expect(firstStep.id).toBeDefined();
      expect(firstStep.title).toBeDefined();
      expect(firstStep.description).toBeDefined();
      expect(firstStep.action).toBeDefined();
      expect(firstStep.estimatedTime).toBeDefined();
    });

    it('should have realistic time estimates', () => {
      const workflow = service.getQuickStartWorkflow();

      expect(workflow.totalEstimatedTime).toContain('minutes');
      workflow.steps.forEach(step => {
        expect(step.estimatedTime).toBeTruthy();
      });
    });
  });

  describe('getOnboardingTour', () => {
    it('should return onboarding tour with tours', () => {
      const tour = service.getOnboardingTour();

      expect(tour).toBeDefined();
      expect(tour.tours).toBeInstanceOf(Array);
      expect(tour.tours.length).toBeGreaterThan(0);
    });

    it('should include welcome tour', () => {
      const tour = service.getOnboardingTour();
      const welcome = tour.tours.find(t => t.id === 'welcome');

      expect(welcome).toBeDefined();
      expect(welcome?.title).toContain('Welcome');
      expect(welcome?.highlights).toBeInstanceOf(Array);
      expect(welcome?.highlights.length).toBeGreaterThan(0);
    });

    it('should have tours with proper structure', () => {
      const tour = service.getOnboardingTour();
      const firstTour = tour.tours[0];

      expect(firstTour.id).toBeDefined();
      expect(firstTour.title).toBeDefined();
      expect(firstTour.description).toBeDefined();
    });

    it('should include target selectors for UI tours', () => {
      const tour = service.getOnboardingTour();
      const uiTours = tour.tours.filter(t => t.target);

      expect(uiTours.length).toBeGreaterThan(0);
      uiTours.forEach(t => {
        expect(t.target).toMatch(/^#/); // Should start with #
        expect(t.position).toBeDefined();
      });
    });
  });

  describe('Sample Data Quality', () => {
    it('should have realistic business context', () => {
      const transcript = service.getSampleTranscript();
      const brd = service.getSampleBRD();

      // Check for business terms
      expect(transcript.content.toLowerCase()).toContain('business');
      expect(transcript.content.toLowerCase()).toContain('requirement');
      expect(brd.content.sections[0].content.toLowerCase()).toContain('objective');
    });

    it('should demonstrate key platform features', () => {
      const brd = service.getSampleBRD();
      const content = JSON.stringify(brd.content).toLowerCase();

      // Should demonstrate citations
      expect(content).toContain('citation');
      expect(content).toContain('timestamp');
      expect(content).toContain('confidence');

      // Should demonstrate requirements format
      expect(content).toContain('when');
      expect(content).toContain('then');
      expect(content).toContain('shall');
    });

    it('should be suitable for 3-minute processing demo', () => {
      const transcript = service.getSampleTranscript();

      // Transcript should be substantial but not too long
      const wordCount = transcript.content.split(/\s+/).length;
      expect(wordCount).toBeGreaterThan(1000);
      expect(wordCount).toBeLessThan(10000);

      // Should have reasonable duration
      expect(transcript.duration).toBeGreaterThan(30);
      expect(transcript.duration).toBeLessThan(60);
    });
  });
});
