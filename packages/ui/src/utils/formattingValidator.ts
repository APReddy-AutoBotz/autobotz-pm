/**
 * Formatting Consistency Validator
 * Validates document formatting consistency and provides recommendations
 * Implements Requirement 5.3 - Formatting consistency validation
 */

import type { DocumentSection } from '../components/DocumentEditor';

export interface FormattingIssue {
  type: 'error' | 'warning' | 'info';
  section: string;
  sectionId: string;
  message: string;
  suggestion?: string;
}

export interface FormattingValidationResult {
  isValid: boolean;
  issues: FormattingIssue[];
  score: number; // 0-100
  summary: {
    totalSections: number;
    headingCount: number;
    paragraphCount: number;
    listCount: number;
    tableCount: number;
    codeBlockCount: number;
    diagramCount: number;
  };
}

export class FormattingValidator {
  private sections: DocumentSection[];

  constructor(sections: DocumentSection[]) {
    this.sections = sections;
  }

  /**
   * Validate all formatting rules
   */
  validate(): FormattingValidationResult {
    const issues: FormattingIssue[] = [];

    // Run all validation checks
    issues.push(...this.validateHeadingHierarchy());
    issues.push(...this.validateEmptySections());
    issues.push(...this.validateHeadingCapitalization());
    issues.push(...this.validateListFormatting());
    issues.push(...this.validateTableStructure());
    issues.push(...this.validateCodeBlocks());
    issues.push(...this.validateContentLength());

    // Calculate score
    const errorCount = issues.filter(i => i.type === 'error').length;
    const warningCount = issues.filter(i => i.type === 'warning').length;
    const score = Math.max(0, 100 - (errorCount * 10) - (warningCount * 5));

    // Generate summary
    const summary = this.generateSummary();

    return {
      isValid: errorCount === 0,
      issues,
      score,
      summary,
    };
  }

  /**
   * Validate heading hierarchy (H1 -> H2 -> H3 -> H4)
   */
  private validateHeadingHierarchy(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];
    let previousLevel = 0;

    this.sections.forEach((section, index) => {
      if (section.type === 'heading') {
        const level = section.level || 2;

        // Check if heading level jumps more than 1
        if (previousLevel > 0 && level > previousLevel + 1) {
          issues.push({
            type: 'warning',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `Heading level jumps from H${previousLevel} to H${level}`,
            suggestion: `Use H${previousLevel + 1} instead to maintain proper hierarchy`,
          });
        }

        // Check for multiple H1s
        if (level === 1 && previousLevel === 1) {
          issues.push({
            type: 'warning',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Multiple H1 headings found',
            suggestion: 'Consider using only one H1 for the document title',
          });
        }

        previousLevel = level;
      }
    });

    return issues;
  }

  /**
   * Validate empty sections
   */
  private validateEmptySections(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      const isEmpty = !section.content?.trim() && 
                     (!section.items || section.items.length === 0) &&
                     (!section.rows || section.rows.length === 0);

      if (isEmpty) {
        issues.push({
          type: 'warning',
          section: `Section ${index + 1}`,
          sectionId: section.id,
          message: `Empty ${section.type} section`,
          suggestion: 'Add content or remove this section',
        });
      }
    });

    return issues;
  }

  /**
   * Validate heading capitalization
   */
  private validateHeadingCapitalization(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      if (section.type === 'heading' && section.content) {
        const content = section.content.trim();
        
        // Check if heading is all lowercase
        if (content === content.toLowerCase() && content.length > 0) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Heading is all lowercase',
            suggestion: 'Consider using title case for headings',
          });
        }

        // Check if heading is all uppercase
        if (content === content.toUpperCase() && content.length > 3) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Heading is all uppercase',
            suggestion: 'Consider using title case instead of all caps',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Validate list formatting
   */
  private validateListFormatting(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      if (section.type === 'list' && section.items) {
        // Check for empty list items
        const emptyItems = section.items.filter(item => !item.trim());
        if (emptyItems.length > 0) {
          issues.push({
            type: 'warning',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `List contains ${emptyItems.length} empty item(s)`,
            suggestion: 'Remove empty list items or add content',
          });
        }

        // Check for single-item lists
        if (section.items.length === 1) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'List contains only one item',
            suggestion: 'Consider using a paragraph instead of a single-item list',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Validate table structure
   */
  private validateTableStructure(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      if (section.type === 'table' && section.rows) {
        // Check for empty tables
        if (section.rows.length === 0) {
          issues.push({
            type: 'error',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Table has no rows',
            suggestion: 'Add rows to the table or remove it',
          });
          return;
        }

        // Check for inconsistent column counts
        const columnCounts = section.rows.map(row => row.length);
        const uniqueCounts = [...new Set(columnCounts)];
        
        if (uniqueCounts.length > 1) {
          issues.push({
            type: 'error',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Table has inconsistent column counts',
            suggestion: 'Ensure all rows have the same number of columns',
          });
        }

        // Check for empty cells
        const emptyCells = section.rows.flat().filter(cell => !cell.trim()).length;
        if (emptyCells > 0) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `Table contains ${emptyCells} empty cell(s)`,
            suggestion: 'Fill in empty cells or use "-" for intentionally empty cells',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Validate code blocks
   */
  private validateCodeBlocks(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      if (section.type === 'code' && section.content) {
        // Check for very long code blocks
        const lineCount = section.content.split('\n').length;
        if (lineCount > 50) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `Code block is very long (${lineCount} lines)`,
            suggestion: 'Consider splitting into smaller code blocks or using an attachment',
          });
        }

        // Check for empty code blocks
        if (!section.content.trim()) {
          issues.push({
            type: 'warning',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: 'Empty code block',
            suggestion: 'Add code or remove this block',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Validate content length
   */
  private validateContentLength(): FormattingIssue[] {
    const issues: FormattingIssue[] = [];

    this.sections.forEach((section, index) => {
      if (section.type === 'paragraph' && section.content) {
        const wordCount = section.content.trim().split(/\s+/).length;

        // Check for very long paragraphs
        if (wordCount > 300) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `Very long paragraph (${wordCount} words)`,
            suggestion: 'Consider breaking into multiple paragraphs for better readability',
          });
        }

        // Check for very short paragraphs
        if (wordCount < 5 && wordCount > 0) {
          issues.push({
            type: 'info',
            section: `Section ${index + 1}`,
            sectionId: section.id,
            message: `Very short paragraph (${wordCount} words)`,
            suggestion: 'Consider expanding or combining with adjacent paragraphs',
          });
        }
      }
    });

    return issues;
  }

  /**
   * Generate document summary
   */
  private generateSummary() {
    return {
      totalSections: this.sections.length,
      headingCount: this.sections.filter(s => s.type === 'heading').length,
      paragraphCount: this.sections.filter(s => s.type === 'paragraph').length,
      listCount: this.sections.filter(s => s.type === 'list').length,
      tableCount: this.sections.filter(s => s.type === 'table').length,
      codeBlockCount: this.sections.filter(s => s.type === 'code').length,
      diagramCount: this.sections.filter(s => s.metadata?.type === 'mermaid').length,
    };
  }

  /**
   * Get formatting recommendations
   */
  static getRecommendations(sections: DocumentSection[]): string[] {
    const recommendations: string[] = [];
    const validator = new FormattingValidator(sections);
    const result = validator.validate();

    if (result.summary.headingCount === 0) {
      recommendations.push('Add headings to structure your document');
    }

    if (result.summary.totalSections > 50) {
      recommendations.push('Consider splitting this document into multiple documents');
    }

    if (result.summary.paragraphCount === 0 && result.summary.totalSections > 0) {
      recommendations.push('Add paragraph content to provide context');
    }

    const headingRatio = result.summary.headingCount / result.summary.totalSections;
    if (headingRatio > 0.5) {
      recommendations.push('Too many headings relative to content - consider consolidating');
    }

    return recommendations;
  }
}

export default FormattingValidator;
