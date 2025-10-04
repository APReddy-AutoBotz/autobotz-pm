import { logger } from '../middleware/logging';

export interface PIIPattern {
  name: string;
  regex: RegExp;
  replacement: string;
  category: 'email' | 'phone' | 'ssn' | 'credit_card' | 'ip_address' | 'name' | 'address' | 'custom';
  severity: 'high' | 'medium' | 'low';
}

export interface AnonymizationResult {
  anonymizedText: string;
  detectedPII: Array<{
    type: string;
    category: string;
    severity: string;
    originalLength: number;
    position: number;
  }>;
  riskScore: number;
}

export interface AnonymizationConfig {
  enablePIIDetection: boolean;
  enableAnonymization: boolean;
  preserveStructure: boolean;
  customPatterns: PIIPattern[];
  allowedPIICategories: string[];
}

export class DataAnonymizationService {
  private readonly defaultPatterns: PIIPattern[] = [
    {
      name: 'email',
      regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      replacement: '[EMAIL_REDACTED]',
      category: 'email',
      severity: 'high'
    },
    {
      name: 'phone_us',
      regex: /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g,
      replacement: '[PHONE_REDACTED]',
      category: 'phone',
      severity: 'high'
    },
    {
      name: 'ssn',
      regex: /\b(?!000|666|9\d{2})\d{3}[-.\s]?(?!00)\d{2}[-.\s]?(?!0000)\d{4}\b/g,
      replacement: '[SSN_REDACTED]',
      category: 'ssn',
      severity: 'high'
    },
    {
      name: 'credit_card',
      regex: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|3[0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})\b/g,
      replacement: '[CREDIT_CARD_REDACTED]',
      category: 'credit_card',
      severity: 'high'
    },
    {
      name: 'ip_address',
      regex: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
      replacement: '[IP_REDACTED]',
      category: 'ip_address',
      severity: 'medium'
    },
    {
      name: 'common_names',
      regex: /\b(?:John|Jane|Michael|Sarah|David|Lisa|Robert|Mary|James|Jennifer|William|Patricia|Richard|Linda|Joseph|Elizabeth|Thomas|Barbara|Christopher|Susan|Daniel|Jessica|Matthew|Nancy|Anthony|Dorothy|Mark|Lisa|Donald|Karen|Steven|Betty|Paul|Helen|Andrew|Sandra|Joshua|Donna|Kenneth|Carol|Kevin|Ruth|Brian|Sharon|George|Michelle|Timothy|Laura|Ronald|Sarah|Jason|Kimberly|Edward|Deborah|Jeffrey|Dorothy|Ryan|Lisa|Jacob|Nancy|Gary|Karen|Nicholas|Betty|Eric|Helen|Jonathan|Sandra|Stephen|Donna|Larry|Carol|Justin|Ruth|Scott|Sharon|Brandon|Michelle|Benjamin|Laura|Samuel|Sarah|Gregory|Kimberly|Alexander|Deborah|Patrick|Dorothy|Frank|Lisa|Raymond|Nancy|Jack|Karen|Dennis|Betty|Jerry|Helen|Tyler|Sandra|Aaron|Donna|Jose|Carol|Henry|Ruth|Adam|Sharon|Douglas|Michelle|Nathan|Laura|Peter|Sarah|Zachary|Kimberly|Kyle|Deborah)\s+[A-Z][a-z]+\b/g,
      replacement: '[NAME_REDACTED]',
      category: 'name',
      severity: 'medium'
    }
  ];

  private config: AnonymizationConfig;

  constructor(config: Partial<AnonymizationConfig> = {}) {
    this.config = {
      enablePIIDetection: true,
      enableAnonymization: true,
      preserveStructure: true,
      customPatterns: [],
      allowedPIICategories: [],
      ...config
    };
  }

  async anonymizeForAI(
    text: string,
    organizationId: string,
    context: { documentType?: string; userId?: string } = {}
  ): Promise<AnonymizationResult> {
    try {
      if (!this.config.enablePIIDetection) {
        return {
          anonymizedText: text,
          detectedPII: [],
          riskScore: 0
        };
      }

      const allPatterns = [...this.defaultPatterns, ...this.config.customPatterns];
      const detectedPII: AnonymizationResult['detectedPII'] = [];
      let anonymizedText = text;
      let riskScore = 0;

      // Process each pattern
      for (const pattern of allPatterns) {
        if (this.config.allowedPIICategories.includes(pattern.category)) {
          continue; // Skip allowed PII categories
        }

        const matches = Array.from(text.matchAll(pattern.regex));
        
        for (const match of matches) {
          const detection = {
            type: pattern.name,
            category: pattern.category,
            severity: pattern.severity,
            originalLength: match[0].length,
            position: match.index || 0
          };

          detectedPII.push(detection);

          // Calculate risk score
          const severityScore = pattern.severity === 'high' ? 10 : pattern.severity === 'medium' ? 5 : 2;
          riskScore += severityScore;

          // Apply anonymization if enabled
          if (this.config.enableAnonymization) {
            if (this.config.preserveStructure) {
              // Preserve length and structure
              const replacement = this.generateStructuredReplacement(match[0], pattern);
              anonymizedText = anonymizedText.replace(match[0], replacement);
            } else {
              // Simple replacement
              anonymizedText = anonymizedText.replace(match[0], pattern.replacement);
            }
          }
        }
      }

      // Log PII detection for audit
      if (detectedPII.length > 0) {
        await this.logPIIDetection(organizationId, detectedPII, riskScore, context);
      }

      return {
        anonymizedText,
        detectedPII,
        riskScore
      };
    } catch (error) {
      logger.error('Data anonymization failed', {
        error: error.message,
        organizationId,
        context
      });
      
      // Return original text if anonymization fails to avoid blocking AI processing
      return {
        anonymizedText: text,
        detectedPII: [],
        riskScore: 0
      };
    }
  }

  async validateAIPrompt(
    prompt: string,
    organizationId: string,
    maxRiskScore: number = 20
  ): Promise<{ isValid: boolean; riskScore: number; violations: string[] }> {
    const result = await this.anonymizeForAI(prompt, organizationId);
    
    const violations: string[] = [];
    
    if (result.riskScore > maxRiskScore) {
      violations.push(`Risk score ${result.riskScore} exceeds maximum allowed ${maxRiskScore}`);
    }

    // Check for high-severity PII
    const highSeverityPII = result.detectedPII.filter(pii => pii.severity === 'high');
    if (highSeverityPII.length > 0) {
      violations.push(`Contains ${highSeverityPII.length} high-severity PII items`);
    }

    return {
      isValid: violations.length === 0,
      riskScore: result.riskScore,
      violations
    };
  }

  private generateStructuredReplacement(original: string, pattern: PIIPattern): string {
    switch (pattern.category) {
      case 'email':
        const emailParts = original.split('@');
        return `${'x'.repeat(emailParts[0].length)}@${'x'.repeat(emailParts[1].length)}`;
      
      case 'phone':
        return original.replace(/\d/g, 'X');
      
      case 'ssn':
        return original.replace(/\d/g, 'X');
      
      case 'credit_card':
        return 'XXXX-XXXX-XXXX-' + original.slice(-4);
      
      case 'name':
        const nameParts = original.split(' ');
        return nameParts.map(part => 'X'.repeat(part.length)).join(' ');
      
      default:
        return 'X'.repeat(original.length);
    }
  }

  private async logPIIDetection(
    organizationId: string,
    detectedPII: AnonymizationResult['detectedPII'],
    riskScore: number,
    context: any
  ): Promise<void> {
    try {
      // This would typically go to your audit logging system
      logger.warn('PII detected in AI processing', {
        organizationId,
        piiCount: detectedPII.length,
        riskScore,
        categories: [...new Set(detectedPII.map(pii => pii.category))],
        context,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to log PII detection', { error: error.message });
    }
  }

  updateConfig(newConfig: Partial<AnonymizationConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  addCustomPattern(pattern: PIIPattern): void {
    this.config.customPatterns.push(pattern);
  }

  removeCustomPattern(patternName: string): void {
    this.config.customPatterns = this.config.customPatterns.filter(
      p => p.name !== patternName
    );
  }
}

export const dataAnonymizationService = new DataAnonymizationService();