import type { Request, Response, NextFunction } from 'express';
import { Redis } from 'ioredis';
import { logger } from '../lib/logger';

export interface IdempotencyOptions {
  redis: Redis;
  keyPrefix?: string;
  ttl?: number; // Time to live in seconds
  methods?: string[];
  skipPaths?: string[];
}

export interface IdempotentRequest extends Request {
  idempotencyKey?: string;
  isIdempotentRetry?: boolean;
}

export class IdempotencyMiddleware {
  private redis: Redis;
  private keyPrefix: string;
  private ttl: number;
  private methods: Set<string>;
  private skipPaths: Set<string>;

  constructor(options: IdempotencyOptions) {
    this.redis = options.redis;
    this.keyPrefix = options.keyPrefix || 'idempotency:';
    this.ttl = options.ttl || 3600; // 1 hour default
    this.methods = new Set(options.methods || ['POST', 'PUT', 'PATCH']);
    this.skipPaths = new Set(options.skipPaths || []);
  }

  middleware() {
    return async (req: IdempotentRequest, res: Response, next: NextFunction) => {
      // Skip if method is not in the list or path is in skip list
      if (!this.methods.has(req.method) || this.skipPaths.has(req.path)) {
        return next();
      }

      // Get idempotency key from header
      const idempotencyKey = req.headers['idempotency-key'] as string;
      
      if (!idempotencyKey) {
        // Generate one based on request content for certain endpoints
        if (this.shouldGenerateKey(req)) {
          req.idempotencyKey = this.generateIdempotencyKey(req);
        } else {
          return next();
        }
      } else {
        req.idempotencyKey = idempotencyKey;
      }

      const cacheKey = `${this.keyPrefix}${req.idempotencyKey}`;

      try {
        // Check if we have a cached response
        const cachedResponse = await this.redis.get(cacheKey);
        
        if (cachedResponse) {
          const parsed = JSON.parse(cachedResponse);
          req.isIdempotentRetry = true;
          
          logger.info('Returning cached idempotent response', {
            idempotencyKey: req.idempotencyKey,
            method: req.method,
            path: req.path,
            statusCode: parsed.statusCode,
          });

          return res.status(parsed.statusCode).json(parsed.body);
        }

        // Store original res.json to intercept response
        const originalJson = res.json.bind(res);
        const originalStatus = res.status.bind(res);
        let statusCode = 200;

        res.status = function(code: number) {
          statusCode = code;
          return originalStatus(code);
        };

        const self = this;
        res.json = function(body: any) {
          // Only cache successful responses
          if (statusCode >= 200 && statusCode < 300) {
            const responseData = {
              statusCode,
              body,
              timestamp: new Date().toISOString(),
            };

            // Cache the response asynchronously
            setImmediate(async () => {
              try {
                await self.redis.setex(cacheKey, self.ttl, JSON.stringify(responseData));
                logger.debug('Cached idempotent response', {
                  idempotencyKey: req.idempotencyKey,
                  statusCode,
                  ttl: self.ttl,
                });
              } catch (error) {
                logger.error('Failed to cache idempotent response', {
                  idempotencyKey: req.idempotencyKey,
                  error: error instanceof Error ? error.message : String(error),
                });
              }
            });
          }

          return originalJson(body);
        };

        next();
      } catch (error) {
        logger.error('Idempotency middleware error', {
          idempotencyKey: req.idempotencyKey,
          error: error instanceof Error ? error.message : String(error),
        });
        
        // Continue without idempotency on Redis errors
        next();
      }
    };
  }

  private shouldGenerateKey(req: Request): boolean {
    // Generate keys for specific endpoints that should be idempotent
    const idempotentPaths = [
      '/api/documents',
      '/api/flows',
      '/api/jobs',
      '/api/export',
      '/api/import',
    ];

    return idempotentPaths.some(path => req.path.startsWith(path));
  }

  private generateIdempotencyKey(req: Request): string {
    // Generate idempotency key based on user, path, and request body
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    
    // Include user ID if available
    const userId = (req as any).user?.id || 'anonymous';
    hash.update(userId);
    hash.update(req.method);
    hash.update(req.path);
    
    // Include request body for POST/PUT/PATCH
    if (req.body && typeof req.body === 'object') {
      hash.update(JSON.stringify(req.body));
    }
    
    // Include query parameters
    if (req.query && Object.keys(req.query).length > 0) {
      hash.update(JSON.stringify(req.query));
    }

    return hash.digest('hex').substring(0, 32);
  }

  // Utility method to manually set idempotency key
  static setIdempotencyKey(req: IdempotentRequest, key: string): void {
    req.idempotencyKey = key;
  }

  // Utility method to check if request is idempotent retry
  static isIdempotentRetry(req: IdempotentRequest): boolean {
    return req.isIdempotentRetry === true;
  }

  // Method to clear cached response (for testing or manual intervention)
  async clearIdempotencyKey(key: string): Promise<void> {
    const cacheKey = `${this.keyPrefix}${key}`;
    await this.redis.del(cacheKey);
    logger.info('Cleared idempotency key', { key });
  }

  // Method to get cached response (for debugging)
  async getCachedResponse(key: string): Promise<any> {
    const cacheKey = `${this.keyPrefix}${key}`;
    const cached = await this.redis.get(cacheKey);
    return cached ? JSON.parse(cached) : null;
  }

  // Health check method
  async healthCheck(): Promise<boolean> {
    try {
      await this.redis.ping();
      return true;
    } catch (error) {
      logger.error('Idempotency middleware health check failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return false;
    }
  }
}