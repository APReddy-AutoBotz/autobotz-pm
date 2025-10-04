import { z } from 'zod';

// Metrics query validation
export const metricsQuerySchema = z.object({
  limit: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  interval: z.enum(['1m', '5m', '15m', '1h', '1d']).optional().default('5m')
});

// Backup request validation
export const backupRequestSchema = z.object({
  type: z.enum(['manual', 'scheduled']).optional().default('manual'),
  description: z.string().optional()
});

// Backup cleanup validation
export const backupCleanupSchema = z.object({
  days: z.string().optional().default('30').transform(val => parseInt(val)).pipe(z.number().min(1).max(365))
});

// Alert configuration validation
export const alertConfigSchema = z.object({
  memory: z.object({
    warning: z.number().min(0).max(100).default(80),
    critical: z.number().min(0).max(100).default(90)
  }).optional(),
  disk: z.object({
    warning: z.number().min(0).max(100).default(85),
    critical: z.number().min(0).max(100).default(95)
  }).optional(),
  cpu: z.object({
    warning: z.number().min(0).max(100).default(80),
    critical: z.number().min(0).max(100).default(95)
  }).optional(),
  database: z.object({
    responseTimeWarning: z.number().min(0).default(1000),
    responseTimeCritical: z.number().min(0).default(5000)
  }).optional()
});

// System metrics validation (for testing)
export const systemMetricsSchema = z.object({
  timestamp: z.string().datetime(),
  cpu: z.object({
    usage: z.number().min(0).max(100),
    loadAverage: z.array(z.number()).length(3)
  }),
  memory: z.object({
    total: z.number().min(0),
    used: z.number().min(0),
    free: z.number().min(0),
    percentage: z.number().min(0).max(100),
    heap: z.object({
      total: z.number().min(0),
      used: z.number().min(0),
      percentage: z.number().min(0).max(100)
    })
  }),
  disk: z.object({
    total: z.number().min(0),
    used: z.number().min(0),
    free: z.number().min(0),
    percentage: z.number().min(0).max(100)
  }),
  database: z.object({
    connections: z.number().min(0),
    responseTime: z.number().min(0),
    status: z.enum(['healthy', 'unhealthy']),
    error: z.string().optional()
  }),
  storage: z.object({
    status: z.enum(['healthy', 'unhealthy']),
    filesCount: z.number().min(0),
    totalSize: z.number().min(0),
    error: z.string().optional()
  }),
  uptime: z.number().min(0)
});

// Backup status validation
export const backupStatusSchema = z.object({
  id: z.string(),
  type: z.enum(['sqlite', 'postgresql']),
  status: z.enum(['running', 'completed', 'failed']),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  size: z.number().min(0).optional(),
  error: z.string().optional(),
  location: z.string()
});

// Health check response validation
export const healthCheckResponseSchema = z.object({
  status: z.enum(['healthy', 'degraded', 'unhealthy']),
  timestamp: z.string().datetime(),
  service: z.string(),
  version: z.string(),
  uptime: z.number().min(0),
  metrics: z.object({
    cpu: systemMetricsSchema.shape.cpu,
    memory: systemMetricsSchema.shape.memory,
    disk: systemMetricsSchema.shape.disk,
    database: systemMetricsSchema.shape.database,
    storage: systemMetricsSchema.shape.storage
  }),
  alerts: z.array(z.object({
    level: z.enum(['warning', 'critical']),
    message: z.string()
  })),
  checks: z.object({
    database: z.boolean(),
    storage: z.boolean(),
    memory: z.boolean(),
    disk: z.boolean()
  })
});

// Dashboard response validation
export const dashboardResponseSchema = z.object({
  overview: z.object({
    status: z.enum(['healthy', 'unhealthy']),
    uptime: z.number().min(0),
    alerts: z.number().min(0),
    criticalAlerts: z.number().min(0)
  }),
  metrics: systemMetricsSchema,
  trends: z.object({
    memory: z.number(),
    cpu: z.number(),
    disk: z.number()
  }),
  alerts: z.array(z.object({
    level: z.enum(['warning', 'critical']),
    message: z.string()
  })),
  backup: z.object({
    last: backupStatusSchema.optional(),
    total: z.number().min(0),
    successful: z.number().min(0)
  }),
  charts: z.object({
    memory: z.array(z.object({
      timestamp: z.string().datetime(),
      value: z.number().min(0).max(100)
    })),
    cpu: z.array(z.object({
      timestamp: z.string().datetime(),
      value: z.number().min(0).max(100)
    })),
    disk: z.array(z.object({
      timestamp: z.string().datetime(),
      value: z.number().min(0).max(100)
    })),
    database: z.array(z.object({
      timestamp: z.string().datetime(),
      value: z.number().min(0)
    }))
  })
});

// Export all schemas
export const monitoringSchemas = {
  metricsQuery: metricsQuerySchema,
  backupRequest: backupRequestSchema,
  backupCleanup: backupCleanupSchema,
  alertConfig: alertConfigSchema,
  systemMetrics: systemMetricsSchema,
  backupStatus: backupStatusSchema,
  healthCheckResponse: healthCheckResponseSchema,
  dashboardResponse: dashboardResponseSchema
};
