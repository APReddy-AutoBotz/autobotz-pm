/**
 * Basic tests for collaboration system
 */
import { describe, it, expect } from 'vitest';
import { PresenceManager } from '../PresenceManager';
import { DocumentVersioning } from '../DocumentVersioning';
import { ApprovalWorkflow } from '../ApprovalWorkflow';
import { TaskLinking } from '../TaskLinking';

describe('Collaboration System Basic Tests', () => {
  describe('PresenceManager', () => {
    it('should create presence manager instance', () => {
      const manager = new PresenceManager();
      expect(manager).toBeDefined();
    });

    it('should update user presence', () => {
      const manager = new PresenceManager();
      
      manager.updatePresence('user-1', {
        userName: 'Alice',
        isActive: true
      });

      const states = manager.getPresenceStates();
      expect(states).toHaveLength(1);
      expect(states[0].userId).toBe('user-1');
      expect(states[0].userName).toBe('Alice');
    });

    it('should get active users', () => {
      const manager = new PresenceManager();
      
      manager.updatePresence('user-1', {
        userName: 'Alice',
        isActive: true
      });

      manager.updatePresence('user-2', {
        userName: 'Bob',
        isActive: false
      });

      const activeUsers = manager.getActiveUsers();
      expect(activeUsers).toHaveLength(1);
      expect(activeUsers[0].userName).toBe('Alice');
    });
  });

  describe('DocumentVersioning', () => {
    it('should create document versions', () => {
      const versioning = new DocumentVersioning();
      
      const content = { title: 'Test Document', body: 'Content' };
      const version = versioning.createVersion(
        'doc-1',
        content,
        'user-1',
        'major',
        'Initial version'
      );

      expect(version.version).toBe('1.0.0');
      expect(version.documentId).toBe('doc-1');
      expect(version.createdBy).toBe('user-1');
    });

    it('should increment version numbers correctly', () => {
      const versioning = new DocumentVersioning();
      
      const content1 = { title: 'Version 1' };
      const content2 = { title: 'Version 2' };
      const content3 = { title: 'Version 3' };

      const v1 = versioning.createVersion('doc-1', content1, 'user-1', 'major');
      const v2 = versioning.createVersion('doc-1', content2, 'user-1', 'minor');
      const v3 = versioning.createVersion('doc-1', content3, 'user-1', 'patch');

      expect(v1.version).toBe('1.0.0');
      expect(v2.version).toBe('1.1.0');
      expect(v3.version).toBe('1.1.1');
    });

    it('should compare versions and generate diffs', () => {
      const versioning = new DocumentVersioning();
      
      const content1 = { section1: 'Original text' };
      const content2 = { section1: 'Modified text', section2: 'New section' };

      versioning.createVersion('doc-1', content1, 'user-1', 'major');
      versioning.createVersion('doc-1', content2, 'user-1', 'minor');

      const diff = versioning.compareVersions('doc-1', '1.0.0', '1.1.0');
      
      expect(diff.additions.length).toBeGreaterThan(0);
      expect(diff.summary.addedLines).toBeGreaterThan(0);
    });
  });

  describe('ApprovalWorkflow', () => {
    it('should create change proposals', () => {
      const workflow = new ApprovalWorkflow();
      
      const proposal = workflow.createProposal(
        'doc-1',
        'author-1',
        'Test Change',
        'Description',
        [
          {
            sectionId: 'intro',
            type: 'modify',
            position: 0,
            oldContent: 'old',
            newContent: 'new'
          }
        ]
      );

      expect(proposal.documentId).toBe('doc-1');
      expect(proposal.proposedBy).toBe('author-1');
      expect(proposal.status).toBe('pending');
      expect(proposal.changes).toHaveLength(1);
    });

    it('should handle approval workflow', () => {
      const workflow = new ApprovalWorkflow();
      
      // Set approval rules
      workflow.setApprovalRules('doc-1', {
        documentId: 'doc-1',
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1'],
        autoMerge: false,
        allowSelfApproval: false
      });

      // Create proposal
      const proposal = workflow.createProposal(
        'doc-1',
        'author-1',
        'Test Change',
        'Description',
        []
      );

      // Submit review
      workflow.submitReview(
        proposal.id,
        'reviewer-1',
        'approved',
        [{ content: 'Looks good', type: 'approval' }]
      );

      // Check status
      const updatedProposal = workflow.getProposalsForDocument('doc-1')[0];
      expect(updatedProposal.status).toBe('approved');
    });
  });

  describe('TaskLinking', () => {
    it('should extract task suggestions from content', () => {
      const taskLinking = new TaskLinking();
      
      const content = {
        requirements: 'TODO: Implement user authentication. Need to create login form.',
        notes: 'Action item: Set up database schema'
      };

      const suggestions = taskLinking.extractTaskSuggestions(
        'doc-1',
        content,
        'user-1'
      );

      expect(suggestions.length).toBeGreaterThan(0);
      
      const todoSuggestion = suggestions.find(s => 
        s.title.toLowerCase().includes('authentication')
      );
      expect(todoSuggestion).toBeDefined();
    });

    it('should create task links', () => {
      const taskLinking = new TaskLinking();
      
      const link = taskLinking.linkTask(
        'doc-1',
        'section-1',
        0,
        'task-123',
        'reference',
        true,
        'user-1'
      );

      expect(link.documentId).toBe('doc-1');
      expect(link.taskId).toBe('task-123');
      expect(link.linkType).toBe('reference');
      expect(link.bidirectional).toBe(true);
    });

    it('should get document task links', () => {
      const taskLinking = new TaskLinking();
      
      taskLinking.linkTask('doc-1', 'section-1', 0, 'task-1', 'reference', true, 'user-1');
      taskLinking.linkTask('doc-1', 'section-2', 0, 'task-2', 'embedded', true, 'user-1');
      taskLinking.linkTask('doc-2', 'section-1', 0, 'task-3', 'reference', true, 'user-1');

      const doc1Links = taskLinking.getDocumentTaskLinks('doc-1');
      expect(doc1Links).toHaveLength(2);
      
      const doc2Links = taskLinking.getDocumentTaskLinks('doc-2');
      expect(doc2Links).toHaveLength(1);
    });
  });
});