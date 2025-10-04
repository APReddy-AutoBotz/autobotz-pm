/**
 * FormattingValidator Tests
 * Tests for document formatting validation
 */

import { describe, it, expect } from 'vitest';
import { FormattingValidator } from '../formattingValidator';
import { DocumentSection } from '../../components/DocumentEditor';

describe('FormattingValidator', () => {
  describe('validate', () => {
    it('validates empty document', () => {
      const validator = new FormattingValidator([]);
      const result = validator.validate();

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
      expect(result.score).toBe(100);
    });

    it('detects heading hierarchy issues', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 1, content: 'Title' },
        { id: '2', type: 'heading', level: 3, content: 'Skipped H2' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const hierarchyIssue = result.issues.find(i => i.message.includes('jumps from'));
      expect(hierarchyIssue).toBeDefined();
      expect(hierarchyIssue?.type).toBe('warning');
    });

    it('detects multiple H1 headings', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 1, content: 'First Title' },
        { id: '2', type: 'heading', level: 1, content: 'Second Title' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const multipleH1Issue = result.issues.find(i => i.message.includes('Multiple H1'));
      expect(multipleH1Issue).toBeDefined();
    });

    it('detects empty sections', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'paragraph', content: '' },
        { id: '2', type: 'heading', content: '' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const emptyIssues = result.issues.filter(i => i.message.includes('Empty'));
      expect(emptyIssues.length).toBeGreaterThan(0);
    });

    it('detects lowercase headings', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 2, content: 'lowercase heading' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const lowercaseIssue = result.issues.find(i => i.message.includes('lowercase'));
      expect(lowercaseIssue).toBeDefined();
      expect(lowercaseIssue?.type).toBe('info');
    });

    it('detects uppercase headings', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 2, content: 'UPPERCASE HEADING' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const uppercaseIssue = result.issues.find(i => i.message.includes('uppercase'));
      expect(uppercaseIssue).toBeDefined();
    });

    it('detects empty list items', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'list', items: ['Item 1', '', 'Item 3'] },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const emptyItemIssue = result.issues.find(i => i.message.includes('empty item'));
      expect(emptyItemIssue).toBeDefined();
    });

    it('detects single-item lists', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'list', items: ['Only one item'] },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const singleItemIssue = result.issues.find(i => i.message.includes('only one item'));
      expect(singleItemIssue).toBeDefined();
      expect(singleItemIssue?.type).toBe('info');
    });

    it('detects empty tables', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'table', rows: [] },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const emptyTableIssue = result.issues.find(i => i.message.includes('no rows'));
      expect(emptyTableIssue).toBeDefined();
      expect(emptyTableIssue?.type).toBe('error');
    });

    it('detects inconsistent table columns', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'table', rows: [['A', 'B'], ['C', 'D', 'E']] },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const inconsistentIssue = result.issues.find(i => i.message.includes('inconsistent column'));
      expect(inconsistentIssue).toBeDefined();
      expect(inconsistentIssue?.type).toBe('error');
    });

    it('detects empty table cells', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'table', rows: [['A', ''], ['C', 'D']] },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const emptyCellIssue = result.issues.find(i => i.message.includes('empty cell'));
      expect(emptyCellIssue).toBeDefined();
    });

    it('detects very long code blocks', () => {
      const longCode = Array(60).fill('line').join('\n');
      const sections: DocumentSection[] = [
        { id: '1', type: 'code', content: longCode },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const longCodeIssue = result.issues.find(i => i.message.includes('very long'));
      expect(longCodeIssue).toBeDefined();
    });

    it('detects empty code blocks', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'code', content: '' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const emptyCodeIssue = result.issues.find(i => i.message.includes('Empty code'));
      expect(emptyCodeIssue).toBeDefined();
    });

    it('detects very long paragraphs', () => {
      const longParagraph = Array(350).fill('word').join(' ');
      const sections: DocumentSection[] = [
        { id: '1', type: 'paragraph', content: longParagraph },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const longParaIssue = result.issues.find(i => i.message.includes('Very long paragraph'));
      expect(longParaIssue).toBeDefined();
    });

    it('detects very short paragraphs', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'paragraph', content: 'Too short' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      const shortParaIssue = result.issues.find(i => i.message.includes('Very short paragraph'));
      expect(shortParaIssue).toBeDefined();
    });

    it('calculates score correctly', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'table', rows: [] }, // Error: -10 points
        { id: '2', type: 'paragraph', content: '' }, // Warning: -5 points
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      expect(result.score).toBe(85); // 100 - 10 - 5
      expect(result.isValid).toBe(false); // Has errors
    });

    it('generates accurate summary', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 1, content: 'Title' },
        { id: '2', type: 'paragraph', content: 'Content' },
        { id: '3', type: 'list', items: ['A', 'B'] },
        { id: '4', type: 'table', rows: [['X', 'Y']] },
        { id: '5', type: 'code', content: 'code' },
      ];

      const validator = new FormattingValidator(sections);
      const result = validator.validate();

      expect(result.summary.totalSections).toBe(5);
      expect(result.summary.headingCount).toBe(1);
      expect(result.summary.paragraphCount).toBe(1);
      expect(result.summary.listCount).toBe(1);
      expect(result.summary.tableCount).toBe(1);
      expect(result.summary.codeBlockCount).toBe(1);
    });
  });

  describe('getRecommendations', () => {
    it('recommends adding headings when none exist', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'paragraph', content: 'Content' },
      ];

      const recommendations = FormattingValidator.getRecommendations(sections);
      
      expect(recommendations).toContain('Add headings to structure your document');
    });

    it('recommends splitting large documents', () => {
      const sections: DocumentSection[] = Array(60).fill(null).map((_, i) => ({
        id: `${i}`,
        type: 'paragraph' as const,
        content: 'Content',
      }));

      const recommendations = FormattingValidator.getRecommendations(sections);
      
      expect(recommendations.some(r => r.includes('splitting'))).toBe(true);
    });

    it('recommends adding paragraph content', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 1, content: 'Title' },
        { id: '2', type: 'list', items: ['A', 'B'] },
      ];

      const recommendations = FormattingValidator.getRecommendations(sections);
      
      expect(recommendations.some(r => r.includes('paragraph content'))).toBe(true);
    });

    it('recommends consolidating when too many headings', () => {
      const sections: DocumentSection[] = [
        { id: '1', type: 'heading', level: 1, content: 'H1' },
        { id: '2', type: 'heading', level: 2, content: 'H2' },
        { id: '3', type: 'heading', level: 3, content: 'H3' },
      ];

      const recommendations = FormattingValidator.getRecommendations(sections);
      
      expect(recommendations.some(r => r.includes('consolidating'))).toBe(true);
    });
  });
});
