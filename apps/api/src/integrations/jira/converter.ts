/**
 * Jira Content Converter
 * Converts between internal document format and Jira's Atlassian Document Format (ADF)
 */

import type { MeetingDocumentGenerator } from '@autobotz-pm/types';

type ExtractedRequirement = MeetingDocumentGenerator.ExtractedRequirement;
type AcceptanceCriterion = MeetingDocumentGenerator.AcceptanceCriterion;
type Priority = MeetingDocumentGenerator.Priority;
import type { GivenWhenThenCriteria, RequirementToIssueMapping } from './types';

/**
 * Convert markdown text to Atlassian Document Format (ADF)
 */
export function markdownToADF(markdown: string): any {
  const lines = markdown.split('\n');
  const content: any[] = [];

  let currentList: any = null;
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let codeBlockLanguage = '';

  for (const line of lines) {
    // Handle code blocks
    if (line.startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeBlockLanguage = line.slice(3).trim();
        codeBlockContent = [];
      } else {
        inCodeBlock = false;
        content.push({
          type: 'codeBlock',
          attrs: {
            language: codeBlockLanguage || 'text',
          },
          content: [
            {
              type: 'text',
              text: codeBlockContent.join('\n'),
            },
          ],
        });
        codeBlockContent = [];
        codeBlockLanguage = '';
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Handle headings
    if (line.startsWith('#')) {
      if (currentList) {
        content.push(currentList);
        currentList = null;
      }
      const level = line.match(/^#+/)?.[0].length || 1;
      const text = line.replace(/^#+\s*/, '');
      content.push({
        type: 'heading',
        attrs: {
          level: Math.min(level, 6),
        },
        content: [
          {
            type: 'text',
            text,
          },
        ],
      });
      continue;
    }

    // Handle bullet lists
    if (line.match(/^[\s]*[-*]\s/)) {
      const text = line.replace(/^[\s]*[-*]\s/, '');
      const listItem = {
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text,
              },
            ],
          },
        ],
      };

      if (!currentList || currentList.type !== 'bulletList') {
        if (currentList) {
          content.push(currentList);
        }
        currentList = {
          type: 'bulletList',
          content: [listItem],
        };
      } else {
        currentList.content.push(listItem);
      }
      continue;
    }

    // Handle numbered lists
    if (line.match(/^[\s]*\d+\.\s/)) {
      const text = line.replace(/^[\s]*\d+\.\s/, '');
      const listItem = {
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text,
              },
            ],
          },
        ],
      };

      if (!currentList || currentList.type !== 'orderedList') {
        if (currentList) {
          content.push(currentList);
        }
        currentList = {
          type: 'orderedList',
          content: [listItem],
        };
      } else {
        currentList.content.push(listItem);
      }
      continue;
    }

    // Handle empty lines
    if (line.trim() === '') {
      if (currentList) {
        content.push(currentList);
        currentList = null;
      }
      continue;
    }

    // Handle regular paragraphs
    if (currentList) {
      content.push(currentList);
      currentList = null;
    }

    content.push({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: line,
        },
      ],
    });
  }

  // Add any remaining list
  if (currentList) {
    content.push(currentList);
  }

  return {
    type: 'doc',
    version: 1,
    content,
  };
}

/**
 * Format acceptance criteria as Given/When/Then
 */
export function formatGivenWhenThen(criteria: AcceptanceCriterion[]): GivenWhenThenCriteria {
  const result: GivenWhenThenCriteria = {
    given: [],
    when: [],
    then: [],
  };

  for (const criterion of criteria) {
    const description = criterion.description.trim();
    
    // Parse EARS format (WHEN X THEN Y SHALL Z)
    if (description.match(/^WHEN\s+/i)) {
      const whenMatch = description.match(/^WHEN\s+(.+?)\s+THEN\s+(.+?)$/i);
      if (whenMatch && whenMatch[1] && whenMatch[2]) {
        result.when.push(whenMatch[1]);
        result.then.push(whenMatch[2]);
      }
    }
    // Parse IF-THEN format
    else if (description.match(/^IF\s+/i)) {
      const ifMatch = description.match(/^IF\s+(.+?)\s+THEN\s+(.+?)$/i);
      if (ifMatch && ifMatch[1] && ifMatch[2]) {
        result.given.push(ifMatch[1]);
        result.then.push(ifMatch[2]);
      }
    }
    // Parse explicit Given/When/Then format
    else if (description.match(/^GIVEN\s+/i)) {
      const givenMatch = description.match(/^GIVEN\s+(.+?)$/i);
      if (givenMatch && givenMatch[1]) {
        result.given.push(givenMatch[1]);
      }
    }
    // Default: treat as "Then" statement
    else {
      result.then.push(description);
    }
  }

  return result;
}

/**
 * Create Jira description with Given/When/Then acceptance criteria
 */
export function createJiraDescription(
  requirement: ExtractedRequirement,
  criteria: AcceptanceCriterion[],
  documentUrl?: string
): any {
  const gwtCriteria = formatGivenWhenThen(criteria);
  
  let markdown = `${requirement.description}\n\n`;
  
  // Add acceptance criteria
  if (gwtCriteria.given.length > 0 || gwtCriteria.when.length > 0 || gwtCriteria.then.length > 0) {
    markdown += `## Acceptance Criteria\n\n`;
    
    if (gwtCriteria.given.length > 0) {
      markdown += `**Given:**\n`;
      gwtCriteria.given.forEach(g => {
        markdown += `- ${g}\n`;
      });
      markdown += `\n`;
    }
    
    if (gwtCriteria.when.length > 0) {
      markdown += `**When:**\n`;
      gwtCriteria.when.forEach(w => {
        markdown += `- ${w}\n`;
      });
      markdown += `\n`;
    }
    
    if (gwtCriteria.then.length > 0) {
      markdown += `**Then:**\n`;
      gwtCriteria.then.forEach(t => {
        markdown += `- ${t}\n`;
      });
      markdown += `\n`;
    }
  }
  
  // Add document link
  if (documentUrl) {
    markdown += `\n---\n\n`;
    markdown += `**Source Document:** ${documentUrl}\n`;
  }
  
  return markdownToADF(markdown);
}

/**
 * Map internal priority to Jira priority
 */
export function mapPriority(priority: Priority, priorityMapping?: Record<string, string>): string {
  if (priorityMapping && priorityMapping[priority]) {
    return priorityMapping[priority];
  }
  
  // Default mapping
  const defaultMapping: Record<Priority, string> = {
    CRITICAL: 'Highest',
    HIGH: 'High',
    MEDIUM: 'Medium',
    LOW: 'Low',
  };
  
  return defaultMapping[priority] || 'Medium';
}

/**
 * Determine Jira issue type from requirement type
 */
export function determineIssueType(requirement: ExtractedRequirement): 'Epic' | 'Story' | 'Task' {
  // Business rules and high-level requirements become Epics
  if (
    requirement.type === 'BUSINESS_RULE' ||
    requirement.category === 'SCOPE' ||
    requirement.description.length > 500
  ) {
    return 'Epic';
  }
  
  // User stories become Stories
  if (requirement.type === 'USER_STORY') {
    return 'Story';
  }
  
  // Everything else becomes a Task
  return 'Task';
}

/**
 * Generate labels from requirement metadata
 */
export function generateLabels(
  requirement: ExtractedRequirement,
  labelPrefix?: string
): string[] {
  const labels: string[] = [];
  
  if (labelPrefix) {
    labels.push(labelPrefix);
  }
  
  // Add requirement type
  labels.push(requirement.type.toLowerCase().replace(/_/g, '-'));
  
  // Add category
  labels.push(requirement.category.toLowerCase().replace(/_/g, '-'));
  
  // Add confidence indicator
  if (requirement.confidence < 0.7) {
    labels.push('needs-review');
  } else if (requirement.confidence >= 0.9) {
    labels.push('high-confidence');
  }
  
  return labels;
}

/**
 * Create requirement to issue mapping
 */
export function createRequirementMapping(
  requirement: ExtractedRequirement,
  labelPrefix?: string
): RequirementToIssueMapping {
  return {
    requirementId: requirement.id,
    requirementType: requirement.type,
    issueType: determineIssueType(requirement),
    priority: mapPriority(requirement.priority),
    labels: generateLabels(requirement, labelPrefix),
  };
}
