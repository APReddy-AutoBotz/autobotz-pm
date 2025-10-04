/**
 * E-Signature System
 * Captures and validates electronic signatures for document approvals
 * Implements Requirement 7.3, 7.4
 */

export interface ESignature {
  id: string;
  documentId: string;
  userId: string;
  userName: string;
  signatureData: string; // Base64 encoded signature image or typed name
  signatureType: 'drawn' | 'typed' | 'uploaded';
  ipAddress: string;
  userAgent: string;
  timestamp: string;
  intent: string; // What the user is signing (e.g., "Approval of BRD v1.0")
  metadata?: Record<string, any>;
  verified: boolean;
  verificationMethod?: 'email' | 'sms' | '2fa';
}

export interface SignatureRequest {
  id: string;
  documentId: string;
  requestedBy: string;
  requestedFrom: string[];
  purpose: string;
  deadline?: string;
  status: 'pending' | 'completed' | 'expired' | 'cancelled';
  signatures: ESignature[];
  createdAt: string;
  completedAt?: string;
}

export interface SignatureValidation {
  isValid: boolean;
  signature: ESignature;
  errors: string[];
  warnings: string[];
  verifiedAt: string;
}

export class ESignatureManager {
  private signatures = new Map<string, ESignature[]>();
  private signatureRequests = new Map<string, SignatureRequest>();
  private callbacks: {
    onSignatureAdded: ((signature: ESignature) => void)[];
    onSignatureRequestCreated: ((request: SignatureRequest) => void)[];
    onSignatureRequestCompleted: ((request: SignatureRequest) => void)[];
  } = {
    onSignatureAdded: [],
    onSignatureRequestCreated: [],
    onSignatureRequestCompleted: []
  };

  /**
   * Create a signature request
   */
  createSignatureRequest(
    documentId: string,
    requestedBy: string,
    requestedFrom: string[],
    purpose: string,
    deadline?: string
  ): SignatureRequest {
    const request: SignatureRequest = {
      id: this.generateId(),
      documentId,
      requestedBy,
      requestedFrom,
      purpose,
      deadline,
      status: 'pending',
      signatures: [],
      createdAt: new Date().toISOString()
    };

    this.signatureRequests.set(request.id, request);
    this.callbacks.onSignatureRequestCreated.forEach(callback => callback(request));

    return request;
  }

  /**
   * Add a signature to a document
   */
  addSignature(
    documentId: string,
    userId: string,
    userName: string,
    signatureData: string,
    signatureType: ESignature['signatureType'],
    intent: string,
    ipAddress: string,
    userAgent: string,
    verificationMethod?: ESignature['verificationMethod']
  ): ESignature {
    const signature: ESignature = {
      id: this.generateId(),
      documentId,
      userId,
      userName,
      signatureData,
      signatureType,
      ipAddress,
      userAgent,
      timestamp: new Date().toISOString(),
      intent,
      verified: !!verificationMethod,
      verificationMethod
    };

    if (!this.signatures.has(documentId)) {
      this.signatures.set(documentId, []);
    }

    this.signatures.get(documentId)!.push(signature);
    this.callbacks.onSignatureAdded.forEach(callback => callback(signature));

    // Check if this completes any signature requests
    this.checkSignatureRequests(documentId, userId);

    return signature;
  }

  /**
   * Validate a signature
   */
  validateSignature(signatureId: string): SignatureValidation {
    let signature: ESignature | undefined;
    
    for (const sigs of this.signatures.values()) {
      signature = sigs.find(s => s.id === signatureId);
      if (signature) break;
    }

    if (!signature) {
      return {
        isValid: false,
        signature: {} as ESignature,
        errors: ['Signature not found'],
        warnings: [],
        verifiedAt: new Date().toISOString()
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate signature data
    if (!signature.signatureData || signature.signatureData.length === 0) {
      errors.push('Signature data is empty');
    }

    // Check if signature is too old (e.g., older than 1 year)
    const signatureAge = Date.now() - new Date(signature.timestamp).getTime();
    const oneYear = 365 * 24 * 60 * 60 * 1000;
    if (signatureAge > oneYear) {
      warnings.push('Signature is older than 1 year');
    }

    // Check verification
    if (!signature.verified) {
      warnings.push('Signature has not been verified');
    }

    // Validate signature format based on type
    if (signature.signatureType === 'drawn') {
      if (!signature.signatureData.startsWith('data:image/')) {
        errors.push('Invalid drawn signature format');
      }
    }

    return {
      isValid: errors.length === 0,
      signature,
      errors,
      warnings,
      verifiedAt: new Date().toISOString()
    };
  }

  /**
   * Get all signatures for a document
   */
  getSignatures(documentId: string): ESignature[] {
    return this.signatures.get(documentId) || [];
  }

  /**
   * Get signatures by user
   */
  getUserSignatures(documentId: string, userId: string): ESignature[] {
    const signatures = this.getSignatures(documentId);
    return signatures.filter(s => s.userId === userId);
  }

  /**
   * Check if a user has signed a document
   */
  hasSigned(documentId: string, userId: string): boolean {
    return this.getUserSignatures(documentId, userId).length > 0;
  }

  /**
   * Get signature request
   */
  getSignatureRequest(requestId: string): SignatureRequest | null {
    return this.signatureRequests.get(requestId) || null;
  }

  /**
   * Get all signature requests for a document
   */
  getDocumentSignatureRequests(documentId: string): SignatureRequest[] {
    return Array.from(this.signatureRequests.values())
      .filter(r => r.documentId === documentId);
  }

  /**
   * Get pending signature requests for a user
   */
  getPendingRequests(userId: string): SignatureRequest[] {
    return Array.from(this.signatureRequests.values())
      .filter(r => 
        r.status === 'pending' && 
        r.requestedFrom.includes(userId) &&
        !r.signatures.some(s => s.userId === userId)
      );
  }

  /**
   * Cancel a signature request
   */
  cancelSignatureRequest(requestId: string): boolean {
    const request = this.signatureRequests.get(requestId);
    if (!request || request.status !== 'pending') {
      return false;
    }

    request.status = 'cancelled';
    return true;
  }

  /**
   * Check and update signature request status
   */
  private checkSignatureRequests(documentId: string, userId: string): void {
    const requests = this.getDocumentSignatureRequests(documentId);
    
    for (const request of requests) {
      if (request.status !== 'pending') continue;
      if (!request.requestedFrom.includes(userId)) continue;

      // Add signature to request
      const signature = this.getUserSignatures(documentId, userId)[0];
      if (signature && !request.signatures.some(s => s.userId === userId)) {
        request.signatures.push(signature);
      }

      // Check if all required signatures are collected
      const allSigned = request.requestedFrom.every(reqUserId =>
        request.signatures.some(s => s.userId === reqUserId)
      );

      if (allSigned) {
        request.status = 'completed';
        request.completedAt = new Date().toISOString();
        this.callbacks.onSignatureRequestCompleted.forEach(callback => callback(request));
      }
    }
  }

  /**
   * Verify signature with additional authentication
   */
  verifySignature(
    signatureId: string,
    verificationMethod: ESignature['verificationMethod'],
    verificationCode?: string
  ): boolean {
    let signature: ESignature | undefined;
    
    for (const sigs of this.signatures.values()) {
      signature = sigs.find(s => s.id === signatureId);
      if (signature) break;
    }

    if (!signature) {
      return false;
    }

    // In a real implementation, this would verify the code
    // For now, we'll just mark it as verified
    signature.verified = true;
    signature.verificationMethod = verificationMethod;

    return true;
  }

  /**
   * Generate signature certificate (audit trail)
   */
  generateCertificate(signatureId: string): string {
    let signature: ESignature | undefined;
    
    for (const sigs of this.signatures.values()) {
      signature = sigs.find(s => s.id === signatureId);
      if (signature) break;
    }

    if (!signature) {
      throw new Error('Signature not found');
    }

    const certificate = {
      signatureId: signature.id,
      documentId: signature.documentId,
      signer: {
        userId: signature.userId,
        name: signature.userName
      },
      timestamp: signature.timestamp,
      intent: signature.intent,
      ipAddress: signature.ipAddress,
      userAgent: signature.userAgent,
      verified: signature.verified,
      verificationMethod: signature.verificationMethod,
      certificateId: this.generateId(),
      issuedAt: new Date().toISOString()
    };

    return JSON.stringify(certificate, null, 2);
  }

  /**
   * Export signatures to PDF-compatible format
   */
  exportSignatures(documentId: string): {
    documentId: string;
    signatures: Array<{
      signer: string;
      timestamp: string;
      intent: string;
      verified: boolean;
    }>;
    exportedAt: string;
  } {
    const signatures = this.getSignatures(documentId);
    
    return {
      documentId,
      signatures: signatures.map(s => ({
        signer: s.userName,
        timestamp: s.timestamp,
        intent: s.intent,
        verified: s.verified
      })),
      exportedAt: new Date().toISOString()
    };
  }

  /**
   * Get signature statistics
   */
  getStatistics(documentId: string) {
    const signatures = this.getSignatures(documentId);
    const requests = this.getDocumentSignatureRequests(documentId);
    
    return {
      totalSignatures: signatures.length,
      verifiedSignatures: signatures.filter(s => s.verified).length,
      drawnSignatures: signatures.filter(s => s.signatureType === 'drawn').length,
      typedSignatures: signatures.filter(s => s.signatureType === 'typed').length,
      uploadedSignatures: signatures.filter(s => s.signatureType === 'uploaded').length,
      uniqueSigners: new Set(signatures.map(s => s.userId)).size,
      pendingRequests: requests.filter(r => r.status === 'pending').length,
      completedRequests: requests.filter(r => r.status === 'completed').length
    };
  }

  /**
   * Event listeners
   */
  onSignatureAdded(callback: (signature: ESignature) => void): void {
    this.callbacks.onSignatureAdded.push(callback);
  }

  onSignatureRequestCreated(callback: (request: SignatureRequest) => void): void {
    this.callbacks.onSignatureRequestCreated.push(callback);
  }

  onSignatureRequestCompleted(callback: (request: SignatureRequest) => void): void {
    this.callbacks.onSignatureRequestCompleted.push(callback);
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `sig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const eSignatureManager = new ESignatureManager();
