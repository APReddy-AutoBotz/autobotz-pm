import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';

export interface CSPConfig {
  defaultSrc: string[];
  scriptSrc: string[];
  styleSrc: string[];
  imgSrc: string[];
  connectSrc: string[];
  fontSrc: string[];
  objectSrc: string[];
  mediaSrc: string[];
  frameSrc: string[];
  reportUri?: string;
  reportOnly?: boolean;
}

export class CSPMiddleware {
  private static getDefaultConfig(): CSPConfig {
    return {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'", // Required for Vite in development
        "'unsafe-eval'", // Required for development
        "https://cdn.jsdelivr.net",
        "https://unpkg.com"
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'", // Required for styled-components
        "https://fonts.googleapis.com"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "blob:",
        "https:",
        "*.amazonaws.com",
        "*.cloudfront.net"
      ],
      connectSrc: [
        "'self'",
        "https://api.openai.com",
        "https://*.openai.azure.com",
        "wss://localhost:*",
        "ws://localhost:*"
      ],
      fontSrc: [
        "'self'",
        "https://fonts.gstatic.com",
        "data:"
      ],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "blob:", "data:"],
      frameSrc: ["'none'"],
      reportUri: process.env.CSP_REPORT_URI
    };
  }

  static create(customConfig?: Partial<CSPConfig>) {
    const config = { ...this.getDefaultConfig(), ...customConfig };
    
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: config.defaultSrc,
          scriptSrc: config.scriptSrc,
          styleSrc: config.styleSrc,
          imgSrc: config.imgSrc,
          connectSrc: config.connectSrc,
          fontSrc: config.fontSrc,
          objectSrc: config.objectSrc,
          mediaSrc: config.mediaSrc,
          frameSrc: config.frameSrc,
          ...(config.reportUri && { reportUri: config.reportUri })
        },
        reportOnly: config.reportOnly || process.env.NODE_ENV === 'development'
      },
      hsts: {
        maxAge: 31536000, // 1 year
        includeSubDomains: true,
        preload: true
      },
      noSniff: true,
      xssFilter: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false, // Disable for compatibility
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    });
  }

  static reportViolation(req: Request, res: Response, next: NextFunction) {
    if (req.path === '/api/security/csp-report') {
      console.warn('CSP Violation Report:', {
        userAgent: req.get('User-Agent'),
        violation: req.body,
        timestamp: new Date().toISOString(),
        ip: req.ip
      });
      
      // Log to security monitoring system
      // TODO: Integrate with SIEM
      
      res.status(204).send();
      return;
    }
    next();
  }
}