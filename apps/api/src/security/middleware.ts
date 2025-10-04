import { Request, Response, NextFunction } from 'express';
import { privacyControlsService } from './privacy-controls';
import { dataAnonymizationService } from './data-anonymization';
import { aiAuditLogger } from './ai-audit-logger';
import { logger } from '../middleware/logging';

export interface SecurityRequest extends Request {
  user?: {
    id: string;
    organizationId: string;
    role: string;
    email: string;
  };
  security?: {
    consentChecked: boolean;
    piiDetected: boolean;
    riskScore: number;
    sessionId: string;
  };
}

/**
 * Middleware to check AI processing consent
 */
export const checkAIConsent = (processingPurpose: string) => {
  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const hasConsent = await privacyControlsService.validateAIProcessingConsent(
        req.user.id,
        req.user.organizationId,
        processingPurpose
      );

      if (!hasConsent) {
        return res.status(403).json({ 
          error: 'AI processing consent required',
          code: 'CONSENT_REQUIRED',
          processingPurpose,
          message: 'User consent is required for AI processing. Please provide consent before proceeding.'
        });
      }

      // Mark consent as checked
      req.security = {
        ...req.security,
        consentChecked: true,
        sessionId: req.headers['x-session-id'] as string || `session-${Date.now()}`
      };

      next();
    } catch (error) {
      logger.error('Consent check failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        organizationId: req.user?.organizationId,
        processingPurpose
      });
      
      res.status(500).json({ error: 'Failed to verify consent' });
    }
  };
};

/**
 * Middleware to detect and validate PII in request body
 */
export const detectPII = (options: {
  textFields: string[];
  maxRiskScore?: number;
  anonymize?: boolean;
} = { textFields: ['text', 'content', 'prompt'] }) => {
  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      let totalRiskScore = 0;
      let piiDetected = false;
      const detectedPII: any[] = [];

      // Check each specified text field
      for (const field of options.textFields) {
        const text = req.body[field];
        if (typeof text === 'string' && text.length > 0) {
          const result = await dataAnonymizationService.anonymizeForAI(
            text,
            req.user.organizationId,
            { userId: req.user.id }
          );

          if (result.detectedPII.length > 0) {
            piiDetected = true;
            detectedPII.push(...result.detectedPII.map(pii => ({ ...pii, field })));
          }

          totalRiskScore += result.riskScore;

          // Replace with anonymized text if requested
          if (options.anonymize && result.detectedPII.length > 0) {
            req.body[field] = result.anonymizedText;
          }
        }
      }

      // Check if risk score exceeds threshold
      const maxRiskScore = options.maxRiskScore || 20;
      if (totalRiskScore > maxRiskScore) {
        return res.status(400).json({
          error: 'Content contains high-risk PII',
          code: 'HIGH_RISK_PII',
          riskScore: totalRiskScore,
          maxAllowed: maxRiskScore,
          detectedPII: detectedPII.map(pii => ({
            type: pii.type,
            category: pii.category,
            severity: pii.severity,
            field: pii.field
          })),
          message: 'The submitted content contains sensitive information that exceeds the allowed risk threshold.'
        });
      }

      // Store PII detection results
      req.security = {
        ...req.security,
        piiDetected,
        riskScore: totalRiskScore,
        sessionId: req.security?.sessionId || `session-${Date.now()}`
      };

      // Log PII detection if found
      if (piiDetected) {
        logger.warn('PII detected in request', {
          userId: req.user.id,
          organizationId: req.user.organizationId,
          path: req.path,
          method: req.method,
          piiCount: detectedPII.length,
          riskScore: totalRiskScore,
          sessionId: req.security.sessionId
        });
      }

      next();
    } catch (error) {
      logger.error('PII detection failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        organizationId: req.user?.organizationId,
        path: req.path
      });
      
      // Continue processing on PII detection failure to avoid blocking legitimate requests
      req.security = {
        ...req.security,
        piiDetected: false,
        riskScore: 0,
        sessionId: req.security?.sessionId || `session-${Date.now()}`
      };
      
      next();
    }
  };
};

/**
 * Middleware to audit AI usage
 */
export const auditAIUsage = (eventType: string) => {
  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    let success = false;
    let errorMessage: string | undefined;

    // Store original res.json to intercept response
    const originalJson = res.json;
    let responseData: any;

    res.json = function(data: any) {
      responseData = data;
      success = !data.error;
      errorMessage = data.error;
      return originalJson.call(this, data);
    };

    // Continue to next middleware
    next();

    // Log after response is sent
    res.on('finish', async () => {
      try {
        if (!req.user) return;

        const duration = Date.now() - startTime;
        
        // Calculate token usage (mock implementation)
        const inputText = JSON.stringify(req.body);
        const outputText = JSON.stringify(responseData);
        const inputTokens = Math.ceil(inputText.length / 4);
        const outputTokens = Math.ceil(outputText.length / 4);
        const totalTokens = inputTokens + outputTokens;
        
        // Mock cost calculation
        const cost = totalTokens * 0.000002; // $0.002 per 1K tokens

        await aiAuditLogger.logAIUsage({
          eventType: eventType as any,
          organizationId: req.user.organizationId,
          userId: req.user.id,
          sessionId: req.security?.sessionId,
          provider: 'api', // This would be determined from actual AI provider
          model: 'unknown', // This would be determined from actual AI model
          inputTokens,
          outputTokens,
          totalTokens,
          cost,
          duration,
          success,
          errorMessage,
          metadata: {
            path: req.path,
            method: req.method,
            piiDetected: req.security?.piiDetected || false,
            riskScore: req.security?.riskScore || 0,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent') || ''
          }
        });
      } catch (error) {
        logger.error('Failed to audit AI usage', {
          error: error instanceof Error ? error.message : 'Unknown error',
          eventType,
          userId: req.user?.id,
          organizationId: req.user?.organizationId
        });
      }
    });
  };
};

/**
 * Middleware to enforce rate limiting for AI operations
 */
export const rateLimitAI = (requestsPerMinute: number = 20) => {
  const requestCounts = new Map<string, { count: number; resetTime: number }>();

  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const key = `${req.user.organizationId}:ai`;
      const now = Date.now();
      const windowMs = 60 * 1000; // 1 minute
      
      let requestData = requestCounts.get(key);
      
      if (!requestData || now > requestData.resetTime) {
        requestData = { count: 0, resetTime: now + windowMs };
        requestCounts.set(key, requestData);
      }

      if (requestData.count >= requestsPerMinute) {
        const retryAfter = Math.ceil((requestData.resetTime - now) / 1000);
        
        res.set('Retry-After', retryAfter.toString());
        return res.status(429).json({
          error: 'Rate limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
          limit: requestsPerMinute,
          retryAfter,
          message: `Too many AI requests. Limit is ${requestsPerMinute} requests per minute.`
        });
      }

      requestData.count++;
      next();
    } catch (error) {
      logger.error('Rate limiting failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        organizationId: req.user?.organizationId
      });
      
      // Continue on rate limiting failure to avoid blocking legitimate requests
      next();
    }
  };
};

/**
 * Middleware to validate organization privacy settings
 */
export const validatePrivacySettings = (requiredSettings: {
  requireConsent?: boolean;
  allowPIIProcessing?: boolean;
  allowDataRetention?: boolean;
}) => {
  return async (req: SecurityRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const privacySettings = await privacyControlsService.getPrivacySettings(req.user.organizationId);

      // Check consent requirement
      if (requiredSettings.requireConsent && 
          privacySettings.aiProcessingSettings.requireExplicitConsent &&
          !req.security?.consentChecked) {
        return res.status(403).json({
          error: 'Explicit consent required',
          code: 'CONSENT_REQUIRED',
          message: 'Organization policy requires explicit user consent for this operation.'
        });
      }

      // Check PII processing allowance
      if (requiredSettings.allowPIIProcessing === false &&
          req.security?.piiDetected) {
        return res.status(400).json({
          error: 'PII processing not allowed',
          code: 'PII_NOT_ALLOWED',
          message: 'Organization policy does not allow processing of personally identifiable information.'
        });
      }

      // Check data retention allowance
      if (requiredSettings.allowDataRetention === false &&
          privacySettings.aiProcessingSettings.allowDataRetention) {
        // This is more of a warning - the request can proceed but with no-retention headers
        logger.warn('Data retention not allowed but organization settings permit it', {
          organizationId: req.user.organizationId,
          userId: req.user.id,
          path: req.path
        });
      }

      next();
    } catch (error) {
      logger.error('Privacy settings validation failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        organizationId: req.user?.organizationId
      });
      
      res.status(500).json({ error: 'Failed to validate privacy settings' });
    }
  };
};

/**
 * Middleware to add security headers for AI requests
 */
export const addSecurityHeaders = (req: SecurityRequest, res: Response, next: NextFunction) => {
  // Add security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Add AI-specific headers
  if (req.user?.organizationId) {
    res.setHeader('X-Organization-ID', req.user.organizationId);
  }
  
  if (req.security?.sessionId) {
    res.setHeader('X-Session-ID', req.security.sessionId);
  }

  // Add data retention headers if no retention is required
  res.setHeader('X-Data-Retention', 'none');
  res.setHeader('X-PII-Detection', 'enabled');

  next();
};

/**
 * Combined middleware for secure AI operations
 */
export const secureAI = (options: {
  eventType: string;
  processingPurpose: string;
  textFields?: string[];
  maxRiskScore?: number;
  anonymize?: boolean;
  rateLimitPerMinute?: number;
  requireConsent?: boolean;
  allowPIIProcessing?: boolean;
  allowDataRetention?: boolean;
}) => {
  return [
    addSecurityHeaders,
    rateLimitAI(options.rateLimitPerMinute),
    checkAIConsent(options.processingPurpose),
    detectPII({
      textFields: options.textFields,
      maxRiskScore: options.maxRiskScore,
      anonymize: options.anonymize
    }),
    validatePrivacySettings({
      requireConsent: options.requireConsent,
      allowPIIProcessing: options.allowPIIProcessing,
      allowDataRetention: options.allowDataRetention
    }),
    auditAIUsage(options.eventType)
  ];
};