import { createHash } from 'crypto';

export interface PIIPattern {
  name: string;
  pattern: RegExp;
  replacement: string;
  severity: 'low' | 'medium' | 'high';
  category: 'email' | 'phone' | 'ssn' | 'credit_card' | 'ip_address' | 'custom';
}

export interface DLPConfig {
  enabled: boolean;
  maskingEnabled: boolean;
  blockingEnabled: boolean;
  auditEnabled: boolean;
  customPatterns: PIIPattern[];
  allowedDomains: string[];
  noRetentionModels: string[];
}

export interface DLPResult {
  originalText: string;
  maskedText: string;
  detectedPII: Array<{
    type: string;
    value: string;
    position: number;
    severity: string;
  }>;
  riskScore: number;
  blocked: boolean;
  reason?: string;
}

export class DLPGuardrailService {
  private config: DLPConfig;
  private defaultPatterns: PIIPattern[];

  constructor(config?: Partial<DLPConfig>) {
    this.config = {
      enabled: true,
      maskingEnabled: true,
      blockingEnabled: false,
      auditEnabled: true,
      customPatterns: [],
      allowedDomains: [],
      noRetentionModels: ['gpt-4', 'gpt-3.5-turbo', 'claude-3'],
      ...config
    };

    this.defaultPatterns = this.initializeDefaultPatterns();
  }

  private initializeDefaultPatterns(): PIIPattern[] {
    return [
      {
        name: 'Email Address',
        pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
        replacement: '[EMAIL_REDACTED]',
        severity: 'medium',
        category: 'email'
      },
      {
        name: 'Phone Number',
        pattern: /(\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g,
        replacement: '[PHONE_REDACTED]',
        severity: 'medium',
        category: 'phone'
      },
      {
        name: 'Social Security Number',
        pattern: /\b\d{3}-?\d{2}-?\d{4}\b/g,
        replacement: '[SSN_REDACTED]',
        severity: 'high',
        category: 'ssn'
      },
      {
        name: 'Credit Card Number',
        pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
        replacement: '[CARD_REDACTED]',
        severity: 'high',
        category: 'credit_card'
      },
      {
        name: 'IP Address',
        pattern: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
        replacement: '[IP_REDACTED]',
        severity: 'low',
        category: 'ip_address'
      },
      {
        name: 'API Key Pattern',
        pattern: /\b[A-Za-z0-9]{32,}\b/g,
        replacement: '[API_KEY_REDACTED]',
        severity: 'high',
        category: 'custom'
      }
    ];
  }

  async processAIPrompt(
    text: string,
    organizationId: string,
    modelName?: string
  ): Promise<DLPResult> {
    if (!this.config.enabled) {
      return {
        originalText: text,
        maskedText: text,
        detectedPII: [],
        riskScore: 0,
        blocked: false
      };
    }

    const detectedPII = this.detectPII(text);
    const riskScore = this.calculateRiskScore(detectedPII);
    
    // Check if request should be blocked
    const blocked = this.shouldBlockRequest(detectedPII, riskScore, modelName);
    
    if (blocked) {
      await this.auditDLPEvent(organizationId, 'BLOCKED', text, detectedPII, riskScore);
      return {
        originalText: text,
        maskedText: '',
        detectedPII,
        riskScore,
        blocked: true,
        reason: 'High-risk PII detected in prompt'
      };
    }

    // Mask PII if enabled
    const maskedText = this.config.maskingEnabled ? this.maskPII(text, detectedPII) : text;
    
    if (detectedPII.length > 0) {
      await this.auditDLPEvent(organizationId, 'PROCESSED', text, detectedPII, riskScore);
    }

    return {
      originalText: text,
      maskedText,
      detectedPII,
      riskScore,
      blocked: false
    };
  }

  private detectPII(text: string): Array<{
    type: string;
    value: string;
    position: number;
    severity: string;
  }> {
    const detected = [];
    const allPatterns = [...this.defaultPatterns, ...this.config.customPatterns];

    for (const pattern of allPatterns) {
      let match;
      const regex = new RegExp(pattern.pattern.source, pattern.pattern.flags);
      
      while ((match = regex.exec(text)) !== null) {
        detected.push({
          type: pattern.name,
          value: match[0],
          position: match.index,
          severity: pattern.severity
        });
      }
    }

    return detected;
  }

  private calculateRiskScore(detectedPII: Array<{ severity: string }>): number {
    let score = 0;
    
    for (const pii of detectedPII) {
      switch (pii.severity) {
        case 'low': score += 1; break;
        case 'medium': score += 3; break;
        case 'high': score += 5; break;
      }
    }

    return Math.min(score, 10); // Cap at 10
  }

  private shouldBlockRequest(
    detectedPII: Array<{ severity: string }>,
    riskScore: number,
    modelName?: string
  ): boolean {
    if (!this.config.blockingEnabled) {
      return false;
    }

    // Block high-risk requests
    if (riskScore >= 8) {
      return true;
    }

    // Block if high-severity PII detected with non-no-retention models
    const hasHighSeverityPII = detectedPII.some(pii => pii.severity === 'high');
    const isNoRetentionModel = modelName && this.config.noRetentionModels.includes(modelName);
    
    if (hasHighSeverityPII && !isNoRetentionModel) {
      return true;
    }

    return false;
  }

  private maskPII(
    text: string,
    detectedPII: Array<{ type: string; value: string; position: number }>
  ): string {
    let maskedText = text;
    const allPatterns = [...this.defaultPatterns, ...this.config.customPatterns];

    // Sort by position (descending) to avoid index shifting
    const sortedPII = detectedPII.sort((a, b) => b.position - a.position);

    for (const pii of sortedPII) {
      const pattern = allPatterns.find(p => p.name === pii.type);
      if (pattern) {
        maskedText = maskedText.substring(0, pii.position) +
                   pattern.replacement +
                   maskedText.substring(pii.position + pii.value.length);
      }
    }

    return maskedText;
  }

  private async auditDLPEvent(
    organizationId: string,
    action: 'PROCESSED' | 'BLOCKED',
    originalText: string,
    detectedPII: Array<{ type: string; severity: string }>,
    riskScore: number
  ): Promise<void> {
    if (!this.config.auditEnabled) {
      return;
    }

    const auditEvent = {
      timestamp: new Date().toISOString(),
      organizationId,
      action,
      textHash: createHash('sha256').update(originalText).digest('hex'),
      piiTypes: detectedPII.map(pii => pii.type),
      riskScore,
      detectedCount: detectedPII.length
    };

    // Log to audit system
    console.log('DLP Audit Event:', auditEvent);
    
    // In production, store in audit database
    // await this.storeAuditEvent(auditEvent);
  }

  async validateModelCompliance(modelName: string): Promise<{
    compliant: boolean;
    noRetention: boolean;
    recommendations: string[];
  }> {
    const noRetention = this.config.noRetentionModels.includes(modelName);
    const recommendations = [];

    if (!noRetention) {
      recommendations.push('Consider using a no-retention model for sensitive data');
      recommendations.push('Ensure data processing agreement covers data retention');
    }

    // Check model against compliance requirements
    const compliant = noRetention || this.isModelCompliant(modelName);

    if (!compliant) {
      recommendations.push('Model may not meet data privacy requirements');
    }

    return {
      compliant,
      noRetention,
      recommendations
    };
  }

  private isModelCompliant(modelName: string): boolean {
    // Check against approved model list
    const approvedModels = [
      'gpt-4', 'gpt-3.5-turbo', 'claude-3',
      'azure-gpt-4', 'azure-gpt-35-turbo'
    ];
    
    return approvedModels.some(approved => modelName.includes(approved));
  }

  async updateConfig(newConfig: Partial<DLPConfig>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    
    // Validate configuration
    if (this.config.customPatterns) {
      for (const pattern of this.config.customPatterns) {
        try {
          new RegExp(pattern.pattern);
        } catch (error) {
          throw new Error(`Invalid regex pattern for ${pattern.name}: ${error.message}`);
        }
      }
    }
  }

  getDLPMetrics(organizationId: string): {
    totalRequests: number;
    blockedRequests: number;
    piiDetections: number;
    averageRiskScore: number;
  } {
    // This would query audit logs for actual metrics
    return {
      totalRequests: 0,
      blockedRequests: 0,
      piiDetections: 0,
      averageRiskScore: 0
    };
  }
}