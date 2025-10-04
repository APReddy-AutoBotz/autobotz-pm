/**
 * Approval workflow for document changes with reviewer comments
 */

export interface ChangeProposal {
  id: string;
  documentId: string;
  proposedBy: string;
  title: string;
  description: string;
  changes: ProposedChange[];
  status: 'pending' | 'approved' | 'rejected' | 'merged';
  reviewers: string[];
  reviews: Review[];
  createdAt: string;
  updatedAt: string;
  mergedAt?: string;
  mergedBy?: string;
}

export interface ProposedChange {
  id: string;
  sectionId: string;
  type: 'insert' | 'delete' | 'modify';
  position: number;
  oldContent?: string;
  newContent?: string;
  length?: number;
  reason?: string;
}

export interface Review {
  id: string;
  proposalId: string;
  reviewerId: string;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  comments: ReviewComment[];
  overallComment?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewComment {
  id: string;
  reviewId: string;
  changeId?: string; // Specific to a change, or general if null
  content: string;
  type: 'suggestion' | 'question' | 'concern' | 'approval';
  resolved: boolean;
  createdAt: string;
  replies?: ReviewComment[];
}

export interface ApprovalRule {
  documentId: string;
  requiredApprovals: number;
  requiredReviewers?: string[];
  autoMerge: boolean;
  allowSelfApproval: boolean;
}

export class ApprovalWorkflow {
  private proposals = new Map<string, ChangeProposal>();
  private approvalRules = new Map<string, ApprovalRule>();
  private callbacks: {
    onProposalCreated: ((proposal: ChangeProposal) => void)[];
    onProposalUpdated: ((proposal: ChangeProposal) => void)[];
    onReviewSubmitted: ((review: Review) => void)[];
  } = {
    onProposalCreated: [],
    onProposalUpdated: [],
    onReviewSubmitted: []
  };

  /**
   * Create a new change proposal
   */
  createProposal(
    documentId: string,
    proposedBy: string,
    title: string,
    description: string,
    changes: Omit<ProposedChange, 'id'>[]
  ): ChangeProposal {
    const proposal: ChangeProposal = {
      id: this.generateId(),
      documentId,
      proposedBy,
      title,
      description,
      changes: changes.map(change => ({
        ...change,
        id: this.generateId()
      })),
      status: 'pending',
      reviewers: this.getRequiredReviewers(documentId, proposedBy),
      reviews: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.proposals.set(proposal.id, proposal);
    this.callbacks.onProposalCreated.forEach(callback => callback(proposal));

    return proposal;
  }

  /**
   * Submit a review for a proposal
   */
  submitReview(
    proposalId: string,
    reviewerId: string,
    status: Review['status'],
    comments: Omit<ReviewComment, 'id' | 'reviewId' | 'createdAt' | 'resolved'>[],
    overallComment?: string
  ): Review {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      throw new Error('Proposal not found');
    }

    // Check if reviewer is authorized
    if (!proposal.reviewers.includes(reviewerId)) {
      throw new Error('Reviewer not authorized for this proposal');
    }

    // Remove existing review from this reviewer
    proposal.reviews = proposal.reviews.filter(r => r.reviewerId !== reviewerId);

    const review: Review = {
      id: this.generateId(),
      proposalId,
      reviewerId,
      status,
      comments: comments.map(comment => ({
        ...comment,
        id: this.generateId(),
        reviewId: this.generateId(),
        createdAt: new Date().toISOString(),
        resolved: false
      })),
      overallComment,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    proposal.reviews.push(review);
    proposal.updatedAt = new Date().toISOString();

    // Check if proposal should be auto-approved or rejected
    this.updateProposalStatus(proposal);

    this.callbacks.onReviewSubmitted.forEach(callback => callback(review));
    this.callbacks.onProposalUpdated.forEach(callback => callback(proposal));

    return review;
  }

  /**
   * Add a comment to an existing review
   */
  addReviewComment(
    reviewId: string,
    content: string,
    type: ReviewComment['type'] = 'suggestion',
    changeId?: string
  ): ReviewComment {
    const proposal = Array.from(this.proposals.values())
      .find(p => p.reviews.some(r => r.id === reviewId));
    
    if (!proposal) {
      throw new Error('Review not found');
    }

    const review = proposal.reviews.find(r => r.id === reviewId)!;
    
    const comment: ReviewComment = {
      id: this.generateId(),
      reviewId,
      changeId,
      content,
      type,
      resolved: false,
      createdAt: new Date().toISOString()
    };

    review.comments.push(comment);
    review.updatedAt = new Date().toISOString();
    proposal.updatedAt = new Date().toISOString();

    this.callbacks.onProposalUpdated.forEach(callback => callback(proposal));

    return comment;
  }

  /**
   * Resolve a review comment
   */
  resolveComment(commentId: string, resolved = true): boolean {
    for (const proposal of this.proposals.values()) {
      for (const review of proposal.reviews) {
        const comment = review.comments.find(c => c.id === commentId);
        if (comment) {
          comment.resolved = resolved;
          proposal.updatedAt = new Date().toISOString();
          this.callbacks.onProposalUpdated.forEach(callback => callback(proposal));
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Merge an approved proposal
   */
  mergeProposal(proposalId: string, mergedBy: string): boolean {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      return false;
    }

    if (proposal.status !== 'approved') {
      throw new Error('Proposal must be approved before merging');
    }

    proposal.status = 'merged';
    proposal.mergedAt = new Date().toISOString();
    proposal.mergedBy = mergedBy;
    proposal.updatedAt = new Date().toISOString();

    this.callbacks.onProposalUpdated.forEach(callback => callback(proposal));

    return true;
  }

  /**
   * Get proposals for a document
   */
  getProposalsForDocument(documentId: string): ChangeProposal[] {
    return Array.from(this.proposals.values())
      .filter(p => p.documentId === documentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Get proposals requiring review from a user
   */
  getProposalsForReviewer(reviewerId: string): ChangeProposal[] {
    return Array.from(this.proposals.values())
      .filter(p => 
        p.status === 'pending' && 
        p.reviewers.includes(reviewerId) &&
        !p.reviews.some(r => r.reviewerId === reviewerId)
      );
  }

  /**
   * Set approval rules for a document
   */
  setApprovalRules(documentId: string, rules: ApprovalRule): void {
    this.approvalRules.set(documentId, rules);
  }

  /**
   * Get approval rules for a document
   */
  getApprovalRules(documentId: string): ApprovalRule {
    return this.approvalRules.get(documentId) || {
      documentId,
      requiredApprovals: 1,
      autoMerge: false,
      allowSelfApproval: false
    };
  }

  /**
   * Update proposal status based on reviews
   */
  private updateProposalStatus(proposal: ChangeProposal): void {
    const rules = this.getApprovalRules(proposal.documentId);
    const approvals = proposal.reviews.filter(r => r.status === 'approved').length;
    const rejections = proposal.reviews.filter(r => r.status === 'rejected').length;

    // Check for rejection
    if (rejections > 0) {
      proposal.status = 'rejected';
      return;
    }

    // Check for approval
    if (approvals >= rules.requiredApprovals) {
      // Check if all required reviewers have approved
      if (rules.requiredReviewers) {
        const requiredApprovals = rules.requiredReviewers.filter(reviewerId =>
          proposal.reviews.some(r => r.reviewerId === reviewerId && r.status === 'approved')
        );
        
        if (requiredApprovals.length === rules.requiredReviewers.length) {
          proposal.status = 'approved';
        }
      } else {
        proposal.status = 'approved';
      }
    }
  }

  /**
   * Get required reviewers for a document
   */
  private getRequiredReviewers(documentId: string, proposedBy: string): string[] {
    const rules = this.getApprovalRules(documentId);
    
    if (rules.requiredReviewers) {
      return rules.allowSelfApproval 
        ? rules.requiredReviewers 
        : rules.requiredReviewers.filter(id => id !== proposedBy);
    }

    // Default: require at least one reviewer (not the proposer)
    return []; // In practice, this would be populated from document collaborators
  }

  /**
   * Event listeners
   */
  onProposalCreated(callback: (proposal: ChangeProposal) => void): void {
    this.callbacks.onProposalCreated.push(callback);
  }

  onProposalUpdated(callback: (proposal: ChangeProposal) => void): void {
    this.callbacks.onProposalUpdated.push(callback);
  }

  onReviewSubmitted(callback: (review: Review) => void): void {
    this.callbacks.onReviewSubmitted.push(callback);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get proposal statistics
   */
  getProposalStats(documentId: string) {
    const proposals = this.getProposalsForDocument(documentId);
    
    return {
      total: proposals.length,
      pending: proposals.filter(p => p.status === 'pending').length,
      approved: proposals.filter(p => p.status === 'approved').length,
      rejected: proposals.filter(p => p.status === 'rejected').length,
      merged: proposals.filter(p => p.status === 'merged').length
    };
  }
}

export const approvalWorkflow = new ApprovalWorkflow();