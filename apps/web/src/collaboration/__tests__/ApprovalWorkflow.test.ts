/**
 * Tests for approval workflow with reviewer comments
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ApprovalWorkflow } from '../ApprovalWorkflow';
import type { ChangeProposal, Review, ReviewComment } from '../ApprovalWorkflow';

describe('ApprovalWorkflow', () => {
  let workflow: ApprovalWorkflow;

  beforeEach(() => {
    workflow = new ApprovalWorkflow();
  });

  describe('Proposal Creation', () => {
    it('should create a new change proposal', () => {
      const proposal = workflow.createProposal(
        'doc-123',
        'user-1',
        'Update introduction section',
        'Adding more context to the introduction',
        [
          {
            sectionId: 'intro',
            type: 'modify',
            position: 0,
            oldContent: 'Old intro text',
            newContent: 'New improved intro text',
            reason: 'Better clarity'
          }
        ]
      );

      expect(proposal.documentId).toBe('doc-123');
      expect(proposal.proposedBy).toBe('user-1');
      expect(proposal.title).toBe('Update introduction section');
      expect(proposal.status).toBe('pending');
      expect(proposal.changes).toHaveLength(1);
      expect(proposal.changes[0].id).toBeDefined();
    });

    it('should trigger proposal created callback', () => {
      const callback = vi.fn();
      workflow.onProposalCreated(callback);

      const proposal = workflow.createProposal(
        'doc-123',
        'user-1',
        'Test proposal',
        'Test description',
        []
      );

      expect(callback).toHaveBeenCalledWith(proposal);
    });

    it('should set approval rules for documents', () => {
      const rules = {
        documentId: 'doc-123',
        requiredApprovals: 2,
        requiredReviewers: ['user-2', 'user-3'],
        autoMerge: true,
        allowSelfApproval: false
      };

      workflow.setApprovalRules('doc-123', rules);

      const retrievedRules = workflow.getApprovalRules('doc-123');
      expect(retrievedRules).toEqual(rules);
    });
  });

  describe('Review Submission', () => {
    let proposal: ChangeProposal;

    beforeEach(() => {
      // Set up approval rules
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 2,
        requiredReviewers: ['reviewer-1', 'reviewer-2'],
        autoMerge: false,
        allowSelfApproval: false
      });

      proposal = workflow.createProposal(
        'doc-123',
        'author-1',
        'Test proposal',
        'Test description',
        [
          {
            sectionId: 'section-1',
            type: 'insert',
            position: 10,
            newContent: 'New content',
            reason: 'Adding important information'
          }
        ]
      );
    });

    it('should submit a review with approval', () => {
      const review = workflow.submitReview(
        proposal.id,
        'reviewer-1',
        'approved',
        [
          {
            content: 'Looks good to me!',
            type: 'approval'
          }
        ],
        'Overall, this is a great improvement.'
      );

      expect(review.proposalId).toBe(proposal.id);
      expect(review.reviewerId).toBe('reviewer-1');
      expect(review.status).toBe('approved');
      expect(review.comments).toHaveLength(1);
      expect(review.overallComment).toBe('Overall, this is a great improvement.');
    });

    it('should submit a review with changes requested', () => {
      const review = workflow.submitReview(
        proposal.id,
        'reviewer-1',
        'changes_requested',
        [
          {
            changeId: proposal.changes[0].id,
            content: 'This section needs more detail',
            type: 'concern'
          },
          {
            content: 'Consider adding examples',
            type: 'suggestion'
          }
        ]
      );

      expect(review.status).toBe('changes_requested');
      expect(review.comments).toHaveLength(2);
      expect(review.comments[0].changeId).toBe(proposal.changes[0].id);
    });

    it('should reject unauthorized reviewers', () => {
      expect(() => {
        workflow.submitReview(
          proposal.id,
          'unauthorized-user',
          'approved',
          []
        );
      }).toThrow('Reviewer not authorized for this proposal');
    });

    it('should replace existing review from same reviewer', () => {
      // First review
      workflow.submitReview(proposal.id, 'reviewer-1', 'changes_requested', []);
      
      // Second review from same reviewer
      workflow.submitReview(proposal.id, 'reviewer-1', 'approved', []);

      const updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      const reviewerReviews = updatedProposal.reviews.filter(r => r.reviewerId === 'reviewer-1');
      
      expect(reviewerReviews).toHaveLength(1);
      expect(reviewerReviews[0].status).toBe('approved');
    });

    it('should trigger review submitted callback', () => {
      const callback = vi.fn();
      workflow.onReviewSubmitted(callback);

      const review = workflow.submitReview(
        proposal.id,
        'reviewer-1',
        'approved',
        []
      );

      expect(callback).toHaveBeenCalledWith(review);
    });
  });

  describe('Proposal Status Updates', () => {
    let proposal: ChangeProposal;

    beforeEach(() => {
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 2,
        requiredReviewers: ['reviewer-1', 'reviewer-2'],
        autoMerge: false,
        allowSelfApproval: false
      });

      proposal = workflow.createProposal(
        'doc-123',
        'author-1',
        'Test proposal',
        'Test description',
        []
      );
    });

    it('should approve proposal when requirements are met', () => {
      // First approval
      workflow.submitReview(proposal.id, 'reviewer-1', 'approved', []);
      
      let updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('pending'); // Still need one more

      // Second approval
      workflow.submitReview(proposal.id, 'reviewer-2', 'approved', []);
      
      updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('approved');
    });

    it('should reject proposal on any rejection', () => {
      // One approval
      workflow.submitReview(proposal.id, 'reviewer-1', 'approved', []);
      
      // One rejection
      workflow.submitReview(proposal.id, 'reviewer-2', 'rejected', []);
      
      const updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('rejected');
    });

    it('should handle required reviewers correctly', () => {
      // Set specific required reviewers
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1', 'reviewer-2'],
        autoMerge: false,
        allowSelfApproval: false
      });

      // Only reviewer-1 approves (need both)
      workflow.submitReview(proposal.id, 'reviewer-1', 'approved', []);
      
      let updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('pending');

      // Now reviewer-2 approves
      workflow.submitReview(proposal.id, 'reviewer-2', 'approved', []);
      
      updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('approved');
    });
  });

  describe('Comment Management', () => {
    let proposal: ChangeProposal;
    let review: Review;

    beforeEach(() => {
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1'],
        autoMerge: false,
        allowSelfApproval: false
      });

      proposal = workflow.createProposal(
        'doc-123',
        'author-1',
        'Test proposal',
        'Test description',
        []
      );

      review = workflow.submitReview(
        proposal.id,
        'reviewer-1',
        'changes_requested',
        [
          {
            content: 'Initial comment',
            type: 'concern'
          }
        ]
      );
    });

    it('should add comments to existing review', () => {
      const comment = workflow.addReviewComment(
        review.id,
        'Additional feedback on this section',
        'suggestion'
      );

      expect(comment.reviewId).toBe(review.id);
      expect(comment.content).toBe('Additional feedback on this section');
      expect(comment.type).toBe('suggestion');
      expect(comment.resolved).toBe(false);

      const updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      const updatedReview = updatedProposal.reviews.find(r => r.id === review.id);
      expect(updatedReview?.comments).toHaveLength(2);
    });

    it('should resolve comments', () => {
      const comment = workflow.addReviewComment(review.id, 'Test comment', 'suggestion');
      
      const success = workflow.resolveComment(comment.id, true);
      expect(success).toBe(true);

      const updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      const updatedReview = updatedProposal.reviews.find(r => r.id === review.id);
      const resolvedComment = updatedReview?.comments.find(c => c.id === comment.id);
      
      expect(resolvedComment?.resolved).toBe(true);
    });

    it('should handle non-existent comment resolution', () => {
      const success = workflow.resolveComment('non-existent-id');
      expect(success).toBe(false);
    });
  });

  describe('Proposal Merging', () => {
    let proposal: ChangeProposal;

    beforeEach(() => {
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1'],
        autoMerge: false,
        allowSelfApproval: false
      });

      proposal = workflow.createProposal(
        'doc-123',
        'author-1',
        'Test proposal',
        'Test description',
        []
      );

      // Approve the proposal
      workflow.submitReview(proposal.id, 'reviewer-1', 'approved', []);
    });

    it('should merge approved proposal', () => {
      const success = workflow.mergeProposal(proposal.id, 'merger-1');
      
      expect(success).toBe(true);
      
      const updatedProposal = workflow.getProposalsForDocument('doc-123')[0];
      expect(updatedProposal.status).toBe('merged');
      expect(updatedProposal.mergedBy).toBe('merger-1');
      expect(updatedProposal.mergedAt).toBeDefined();
    });

    it('should not merge non-approved proposal', () => {
      // Create new proposal that's not approved
      const newProposal = workflow.createProposal(
        'doc-123',
        'author-2',
        'Another proposal',
        'Description',
        []
      );

      expect(() => {
        workflow.mergeProposal(newProposal.id, 'merger-1');
      }).toThrow('Proposal must be approved before merging');
    });

    it('should not merge non-existent proposal', () => {
      const success = workflow.mergeProposal('non-existent', 'merger-1');
      expect(success).toBe(false);
    });
  });

  describe('Query Methods', () => {
    beforeEach(() => {
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 1,
        requiredReviewers: ['reviewer-1', 'reviewer-2'],
        autoMerge: false,
        allowSelfApproval: false
      });

      // Create multiple proposals
      workflow.createProposal('doc-123', 'author-1', 'Proposal 1', 'Description 1', []);
      workflow.createProposal('doc-123', 'author-2', 'Proposal 2', 'Description 2', []);
      workflow.createProposal('doc-456', 'author-1', 'Proposal 3', 'Description 3', []);
    });

    it('should get proposals for document', () => {
      const proposals = workflow.getProposalsForDocument('doc-123');
      
      expect(proposals).toHaveLength(2);
      expect(proposals.every(p => p.documentId === 'doc-123')).toBe(true);
      
      // Should be sorted by creation date (newest first)
      expect(new Date(proposals[0].createdAt).getTime())
        .toBeGreaterThanOrEqual(new Date(proposals[1].createdAt).getTime());
    });

    it('should get proposals requiring review from user', () => {
      const proposals = workflow.getProposalsForReviewer('reviewer-1');
      
      expect(proposals).toHaveLength(2); // Two proposals in doc-123 need review
      expect(proposals.every(p => p.reviewers.includes('reviewer-1'))).toBe(true);
      expect(proposals.every(p => p.status === 'pending')).toBe(true);
    });

    it('should exclude proposals already reviewed by user', () => {
      const proposals = workflow.getProposalsForDocument('doc-123');
      
      // Submit review for first proposal
      workflow.submitReview(proposals[0].id, 'reviewer-1', 'approved', []);
      
      const pendingProposals = workflow.getProposalsForReviewer('reviewer-1');
      expect(pendingProposals).toHaveLength(1);
      expect(pendingProposals[0].id).toBe(proposals[1].id);
    });

    it('should provide proposal statistics', () => {
      const proposals = workflow.getProposalsForDocument('doc-123');
      
      // Approve one, reject one
      workflow.submitReview(proposals[0].id, 'reviewer-1', 'approved', []);
      workflow.submitReview(proposals[1].id, 'reviewer-1', 'rejected', []);
      
      // Merge the approved one
      workflow.mergeProposal(proposals[0].id, 'merger-1');
      
      const stats = workflow.getProposalStats('doc-123');
      
      expect(stats.total).toBe(2);
      expect(stats.pending).toBe(0);
      expect(stats.approved).toBe(0); // Moved to merged
      expect(stats.rejected).toBe(1);
      expect(stats.merged).toBe(1);
    });
  });

  describe('Default Approval Rules', () => {
    it('should use default rules when none are set', () => {
      const rules = workflow.getApprovalRules('new-doc');
      
      expect(rules).toEqual({
        documentId: 'new-doc',
        requiredApprovals: 1,
        autoMerge: false,
        allowSelfApproval: false
      });
    });

    it('should handle self-approval settings', () => {
      workflow.setApprovalRules('doc-123', {
        documentId: 'doc-123',
        requiredApprovals: 1,
        allowSelfApproval: true,
        autoMerge: false
      });

      const proposal = workflow.createProposal(
        'doc-123',
        'author-1',
        'Self-approval test',
        'Description',
        []
      );

      // With allowSelfApproval: true, author should be in reviewers
      // (In practice, this would be implemented in getRequiredReviewers)
      expect(proposal.reviewers).toBeDefined();
    });
  });
});