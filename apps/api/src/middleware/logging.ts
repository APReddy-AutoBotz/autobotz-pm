import type { Request, Response, NextFunction } from 'express';

interface LogEntry {
  timestamp: string;
  requestId: string;
  method: string;
  url: string;
  userAgent?: string;
  ip: string;
  userId?: string;
  orgId?: string;
  statusCode?: number;
  responseTime?: number;
  error?: string;
}

/**
 * Create request logging middleware
 */
export function createRequestLogger() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const startTime = Date.now();
    const requestId = req.headers['x-request-id'] as string;
    
    // Log request start
    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      requestId,
      method: req.method,
      url: req.originalUrl,
      userAgent: req.headers['user-agent'],
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userId: req.user?.userId,
      orgId: req.user?.orgId
    };
    
    // Skip logging for health checks and static assets in production
    const shouldSkipLogging = process.env.NODE_ENV === 'production' && 
      (req.originalUrl === '/health' || req.originalUrl.startsWith('/static/'));
    
    if (!shouldSkipLogging) {
      console.log(`→ ${req.method} ${req.originalUrl} [${requestId}]`);
    }
    
    // Capture response details
    const originalSend = res.send;
    res.send = function(body) {
      const responseTime = Date.now() - startTime;
      
      logEntry.statusCode = res.statusCode;
      logEntry.responseTime = responseTime;
      
      // Log response
      if (!shouldSkipLogging) {
        const statusEmoji = res.statusCode >= 500 ? '❌' : 
                           res.statusCode >= 400 ? '⚠️' : 
                           res.statusCode >= 300 ? '↩️' : '✅';
        
        console.log(`${statusEmoji} ${res.statusCode} ${req.method} ${req.originalUrl} - ${responseTime}ms [${requestId}]`);
        
        // Log errors with more detail
        if (res.statusCode >= 400) {
          try {
            const errorBody = typeof body === 'string' ? JSON.parse(body) : body;
            if (errorBody?.error) {
              logEntry.error = errorBody.error.message || errorBody.error.code;
              console.error(`   Error: ${logEntry.error}`);
            }
          } catch {
            // Ignore JSON parse errors
          }
        }
        
        // Log slow requests
        if (responseTime > 1000) {
          console.warn(`   ⏱️  Slow request: ${responseTime}ms`);
        }
      }
      
      // In production, you might want to send logs to a logging service
      if (process.env.NODE_ENV === 'production' && process.env.LOG_SERVICE_URL) {
        // Example: send to external logging service
        // sendToLogService(logEntry);
      }
      
      return originalSend.call(this, body);
    };
    
    next();
  };
}

/**
 * Log authentication events
 */
export function logAuthEvent(event: 'login' | 'logout' | 'register' | 'token_refresh', userId: string, orgId?: string, details?: any): void {
  const logEntry = {
    timestamp: new Date().toISOString(),
    event: `auth_${event}`,
    userId,
    orgId,
    details
  };
  
  // Use logEntry for future logging service integration
  void logEntry;
  
  console.log(`🔐 Auth Event: ${event} - User: ${userId}${orgId ? ` - Org: ${orgId}` : ''}`);
  
  // In production, send to audit log service
  if (process.env.NODE_ENV === 'production') {
    // Example: send to audit service
    // sendToAuditService(logEntry);
  }
}

/**
 * Log security events
 */
export function logSecurityEvent(event: 'unauthorized_access' | 'invalid_token' | 'rate_limit_exceeded', req: Request, details?: any): void {
  const logEntry = {
    timestamp: new Date().toISOString(),
    event: `security_${event}`,
    requestId: req.headers['x-request-id'],
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.headers['user-agent'],
    url: req.originalUrl,
    method: req.method,
    details
  };
  
  console.warn(`🚨 Security Event: ${event} - IP: ${logEntry.ip} - URL: ${req.method} ${req.originalUrl}`);
  
  // In production, send to security monitoring service
  if (process.env.NODE_ENV === 'production') {
    // Example: send to security service
    // sendToSecurityService(logEntry);
  }
}
