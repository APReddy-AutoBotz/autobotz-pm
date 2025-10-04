import type { Request, Response, NextFunction } from 'express';
import { Redis } from 'ioredis';
import { logger } from '../lib/logger';

export interface HealthCheckOptions {
  redis?: Redis;
  database?: any; // Database connection
  jobManager?: any; // Job manager instance
  customChecks?: Array<{
    name: string;
    check: () => Promise<boolean>;
  }>;
}

export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: string;
  uptime: number;
  version: string;
  checks: Record<string, {
    status: 'pass' | 'fail' | 'warn';
    message?: string;
    responseTime?: number;
  }>;
}

export class HealthCheckMiddleware {
  private redis?: Redis;
  private database?: any;
  private jobManager?: any;
  private customChecks: Array<{ name: string; check: () => Promise<boolean> }>;
  private startTime: number;

  constructor(options: HealthCheckOptions = {}) {
    this.redis = options.redis;
    this.database = options.database;
    this.jobManager = options.jobManager;
    this.customChecks = options.customChecks || [];
    this.startTime = Date.now();
  }

  // Liveness probe - basic health check
  liveness() {
    return (req: Request, res: Response) => {
      const uptime = Date.now() - this.startTime;
      
      res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: Math.floor(uptime / 1000),
        service: 'autobotz-pm-api',
      });
    };
  }

  // Readiness probe - comprehensive health check
  readiness() {
    return async (req: Request, res: Response) => {
      const startTime = Date.now();
      const checks: Record<string, any> = {};
      let overallStatus: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';

      try {
        // Check Redis connectivity
        if (this.redis) {
          const redisStart = Date.now();
          try {
            await this.redis.ping();
            checks.redis = {
              status: 'pass',
              message: 'Redis connection successful',
              responseTime: Date.now() - redisStart,
            };
          } catch (error) {
            checks.redis = {
              status: 'fail',
              message: `Redis connection failed: ${error instanceof Error ? error.message : String(error)}`,
              responseTime: Date.now() - redisStart,
            };
            overallStatus = 'unhealthy';
          }
        }

        // Check database connectivity
        if (this.database) {
          const dbStart = Date.now();
          try {
            // Assuming database has a simple query method
            await this.database.raw('SELECT 1');
            checks.database = {
              status: 'pass',
              message: 'Database connection successful',
              responseTime: Date.now() - dbStart,
            };
          } catch (error) {
            checks.database = {
              status: 'fail',
              message: `Database connection failed: ${error instanceof Error ? error.message : String(error)}`,
              responseTime: Date.now() - dbStart,
            };
            overallStatus = 'unhealthy';
          }
        }

        // Check job queue health
        if (this.jobManager) {
          const jobStart = Date.now();
          try {
            const jobHealth = await this.jobManager.getSystemHealth();
            checks.jobQueue = {
              status: jobHealth.isHealthy ? 'pass' : 'warn',
              message: jobHealth.isHealthy ? 'Job queues healthy' : 'Some job queues unhealthy',
              responseTime: Date.now() - jobStart,
              details: jobHealth.queues,
            };
            
            if (!jobHealth.isHealthy && overallStatus === 'healthy') {
              overallStatus = 'degraded';
            }
          } catch (error) {
            checks.jobQueue = {
              status: 'fail',
              message: `Job queue health check failed: ${error instanceof Error ? error.message : String(error)}`,
              responseTime: Date.now() - jobStart,
            };
            overallStatus = 'unhealthy';
          }
        }

        // Run custom health checks
        for (const customCheck of this.customChecks) {
          const customStart = Date.now();
          try {
            const result = await customCheck.check();
            checks[customCheck.name] = {
              status: result ? 'pass' : 'warn',
              message: result ? `${customCheck.name} check passed` : `${customCheck.name} check failed`,
              responseTime: Date.now() - customStart,
            };
            
            if (!result && overallStatus === 'healthy') {
              overallStatus = 'degraded';
            }
          } catch (error) {
            checks[customCheck.name] = {
              status: 'fail',
              message: `${customCheck.name} check error: ${error instanceof Error ? error.message : String(error)}`,
              responseTime: Date.now() - customStart,
            };
            overallStatus = 'unhealthy';
          }
        }

        const healthStatus: HealthStatus = {
          status: overallStatus,
          timestamp: new Date().toISOString(),
          uptime: Math.floor((Date.now() - this.startTime) / 1000),
          version: process.env.npm_package_version || '1.0.0',
          checks,
        };

        const statusCode = overallStatus === 'healthy' ? 200 : 
                          overallStatus === 'degraded' ? 200 : 503;

        res.status(statusCode).json(healthStatus);

      } catch (error) {
        logger.error('Health check failed', {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });

        res.status(503).json({
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          uptime: Math.floor((Date.now() - this.startTime) / 1000),
          checks: {
            system: {
              status: 'fail',
              message: `Health check system error: ${error instanceof Error ? error.message : String(error)}`,
              responseTime: Date.now() - startTime,
            },
          },
        });
      }
    };
  }

  // Startup probe - check if application is ready to receive traffic
  startup() {
    return async (req: Request, res: Response) => {
      try {
        // Basic checks to ensure the application has started properly
        const checks: Record<string, any> = {};
        let isReady = true;

        // Check if essential services are initialized
        if (this.redis) {
          try {
            await this.redis.ping();
            checks.redis = { status: 'pass', message: 'Redis initialized' };
          } catch (error) {
            checks.redis = { status: 'fail', message: 'Redis not ready' };
            isReady = false;
          }
        }

        if (this.database) {
          try {
            await this.database.raw('SELECT 1');
            checks.database = { status: 'pass', message: 'Database initialized' };
          } catch (error) {
            checks.database = { status: 'fail', message: 'Database not ready' };
            isReady = false;
          }
        }

        const response = {
          status: isReady ? 'ready' : 'not-ready',
          timestamp: new Date().toISOString(),
          checks,
        };

        res.status(isReady ? 200 : 503).json(response);

      } catch (error) {
        logger.error('Startup probe failed', {
          error: error instanceof Error ? error.message : String(error),
        });

        res.status(503).json({
          status: 'not-ready',
          timestamp: new Date().toISOString(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    };
  }

  // Metrics endpoint for monitoring
  metrics() {
    return async (req: Request, res: Response) => {
      try {
        const metrics: Record<string, any> = {
          timestamp: new Date().toISOString(),
          uptime: Math.floor((Date.now() - this.startTime) / 1000),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
        };

        // Add job queue metrics if available
        if (this.jobManager) {
          try {
            const queueHealth = await this.jobManager.getAllQueueHealth();
            metrics.queues = queueHealth;
          } catch (error) {
            logger.warn('Failed to get queue metrics for health endpoint', {
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }

        // Add Redis metrics if available
        if (this.redis) {
          try {
            const info = await this.redis.info('memory');
            const lines = info.split('\r\n');
            const memoryInfo: Record<string, string> = {};
            
            lines.forEach(line => {
              if (line.includes(':')) {
                const [key, value] = line.split(':');
                if (key && value) {
                  memoryInfo[key] = value;
                }
              }
            });

            metrics.redis = {
              connected: true,
              memory: memoryInfo,
            };
          } catch (error) {
            metrics.redis = {
              connected: false,
              error: error instanceof Error ? error.message : String(error),
            };
          }
        }

        res.json(metrics);

      } catch (error) {
        logger.error('Metrics endpoint failed', {
          error: error instanceof Error ? error.message : String(error),
        });

        res.status(500).json({
          error: 'Failed to collect metrics',
          timestamp: new Date().toISOString(),
        });
      }
    };
  }

  // Add custom health check
  addCustomCheck(name: string, check: () => Promise<boolean>): void {
    this.customChecks.push({ name, check });
  }

  // Remove custom health check
  removeCustomCheck(name: string): void {
    this.customChecks = this.customChecks.filter(check => check.name !== name);
  }
}