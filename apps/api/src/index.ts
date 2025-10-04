// Express API server entry point
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import Redis from 'ioredis';

// Import observability
import { initializeObservability, setupObservabilityMiddleware, observabilityRoutes } from './observability';
import authRoutes from './auth/routes';
import transcriptRoutes from './transcripts/routes';
import organizationRoutes from './organizations/routes';
import projectRoutes from './projects/routes';
import boardRoutes from './boards/routes';
import taskRoutes from './tasks/routes';
import commentRoutes from './comments/routes';
import fileRoutes from './files/routes';
import { createFilterRoutes } from './filters/routes';
import { createExportRoutes } from './export/routes';
import { createImportRoutes } from './import/routes';
import { createAdminRoutes } from './admin/routes';
import { createReportRoutes } from './reports/routes';
import { createAuditRoutes } from './audit/routes';
import { createAIRoutes } from './ai/routes';
import { createMonitoringRoutes } from './monitoring/routes';
import { demoStatusHandler } from './middleware/demo';
import templateRoutes from './templates/routes';
import brandingRoutes from './branding/routes';
import documentRoutes from './documents/routes';
import webhookRoutes from './webhooks/routes';
import flowRoutes from './flows/routes';
import pmRoutes from './pm/routes';
import baRoutes from './ba/routes';
import processAnalystRoutes from './process-analyst/routes';
import solutionArchitectRoutes from './solution-architect/routes';
import { createHealthCheckHandler, createRequestLogger, createErrorHandler, createAuditMiddleware } from './middleware/index';
import { createCostManagementRoutes } from './routes/cost-management';
import { createAIRateLimitingMiddleware } from './middleware/ai-rate-limiting';
import { performanceMiddleware } from './middleware/performance-monitoring';
import performanceRoutes from './monitoring/performance-routes';
import usageMeteringRoutes from './usage-metering/routes';
import { db } from './lib/db';
import { tenantIsolationMiddleware, crossOrgAccessValidator, regionComplianceMiddleware } from './multi-tenancy/middleware';
import { multiTenancyRoutes } from './multi-tenancy/routes';
import automationRoutes from './automation/routes';
import extensibilityRoutes from './extensibility/routes';
import { governanceRoutes } from './governance/routes';
import { securityHardeningRoutes, getSecurityMiddleware } from './security/hardening';
import meetingDocumentGeneratorRoutes from './meeting-document-generator/routes.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3002;
const prisma = db;

// Redis setup for rate limiting and cost tracking
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  retryDelayOnFailover: 100,
  maxRetriesPerRequest: 3,
  lazyConnect: true
});

// Handle Redis connection events
redis.on('connect', () => {
  console.log('📊 Redis connected successfully');
});

redis.on('error', (error) => {
  console.error('❌ Redis connection error:', error);
});

// Create AI rate limiting middleware
const aiRateLimiting = createAIRateLimitingMiddleware({ 
  redis,
  enableCostTracking: process.env.ENABLE_COST_TRACKING !== 'false',
  enableThresholdChecking: process.env.ENABLE_THRESHOLD_CHECKING !== 'false'
});

// Environment check
const DEV = process.env.NODE_ENV !== 'production';

// CORS configuration - Enhanced for development and LAN access
const DEV_ORIGINS = [
  // Standard development ports
  /^http:\/\/(localhost|127\.0\.0\.1):5179$/,
  /^http:\/\/(localhost|127\.0\.0\.1):5176$/,
  /^http:\/\/(localhost|127\.0\.0\.1):5173$/,
  /^http:\/\/(localhost|127\.0\.0\.1):5174$/,
  /^http:\/\/(localhost|127\.0\.0\.1):5175$/,
  // LAN access for Document Studio and development
  /^http:\/\/192\.168\.\d+\.\d+:5179$/,
  /^http:\/\/192\.168\.\d+\.\d+:5176$/,
  /^http:\/\/192\.168\.\d+\.\d+:5173$/,
  /^http:\/\/10\.\d+\.\d+\.\d+:5179$/,
  /^http:\/\/10\.\d+\.\d+\.\d+:5176$/,
  /^http:\/\/10\.\d+\.\d+\.\d+:5173$/,
  // Common private network ranges
  /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+:5179$/,
  /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+:5176$/,
  /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+:5173$/
];

app.use(cors({
  origin: DEV ? DEV_ORIGINS : process.env.CORS_ORIGIN?.split(',').map(o => o.trim()),
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization', 'x-request-id']
}));

// Preflight for all routes
app.options('*', cors());

// Security middleware - Enhanced with security hardening
const securityMiddleware = getSecurityMiddleware({
  csp: { enabled: true, reportOnly: DEV },
  cookies: { secure: !DEV, httpOnly: true, sameSite: 'strict' },
  jwt: { rotationEnabled: true, accessTokenExpiry: '15m' }
});

// Apply security middleware
securityMiddleware.forEach(middleware => app.use(middleware));

// Additional helmet configuration for compatibility
app.use(helmet({
  contentSecurityPolicy: false, // Handled by our CSP middleware
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request ID middleware for better error tracking
app.use((req, _res, next) => {
  req.headers['x-request-id'] = req.headers['x-request-id'] || 
    `req_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  next();
});

// Request logging middleware
app.use(createRequestLogger());

// Setup observability middleware (telemetry, analytics, performance monitoring)
setupObservabilityMiddleware(app);

// Performance monitoring middleware
app.use(performanceMiddleware({
  trackApiCalls: true,
  trackMemoryUsage: true,
  trackConcurrentRequests: true
}));

// Multi-tenancy middleware (must be before routes that need tenant context)
app.use(tenantIsolationMiddleware());
app.use(crossOrgAccessValidator());
app.use(regionComplianceMiddleware());

// Audit logging middleware (must be after auth middleware)
app.use(createAuditMiddleware(prisma));

// Health check endpoint with comprehensive system status
app.get('/health', createHealthCheckHandler());

// Enhanced demo endpoints for development
if (DEV && process.env.DEMO_MODE === 'true') {
  // Comprehensive demo endpoints that never crash on 401
  const demoResponse = (data: any) => (_: any, res: any) => {
    res.status(200).json(data);
  };
  
  app.get('/api/projects', demoResponse({ data: [] }));
  app.get('/api/templates', demoResponse({ templates: [] }));
  app.get('/api/transcripts', demoResponse({ data: [] }));
  app.get('/api/documents', demoResponse({ data: [] }));
  app.get('/api/flows', demoResponse({ data: [] }));
  app.get('/api/tasks', demoResponse({ data: [] }));
  app.get('/api/boards', demoResponse({ data: [] }));
  app.get('/api/organizations', demoResponse({ data: [] }));
  app.get('/api/users', demoResponse({ data: [] }));
  
  // Demo POST endpoints that return success without persistence
  app.post('/api/*', (req, res) => {
    console.log('🔧 Demo POST request:', req.path);
    res.status(200).json({ 
      id: `demo-${Date.now()}`, 
      message: 'Demo mode: Request processed successfully (not persisted)',
      path: req.path 
    });
  });
  
  console.log('🔧 Enhanced demo endpoints enabled - all requests will succeed');
}

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/boards', boardRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/filters', createFilterRoutes(prisma));
app.use('/api/export', createExportRoutes(prisma));
app.use('/api/import', createImportRoutes(prisma));
app.use('/api/admin', createAdminRoutes(prisma));
app.use('/api/reports', createReportRoutes(prisma));
app.use('/api/audit', createAuditRoutes(prisma));
app.use('/api/ai', aiRateLimiting.fullMiddleware(), createAIRoutes(prisma));
app.use('/api/cost', createCostManagementRoutes(redis));
app.use('/api/ai/flows', flowRoutes);
app.use('/api/monitoring', createMonitoringRoutes(prisma));
app.use('/api/meeting-document-generator', meetingDocumentGeneratorRoutes);
app.use('/api/performance', performanceRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/transcripts', transcriptRoutes);
app.use('/api/branding', brandingRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/pm', pmRoutes);
app.use('/api/ba', baRoutes);
app.use('/api/process-analyst', processAnalystRoutes);
app.use('/api/solution-architect', solutionArchitectRoutes);
app.use('/api/multi-tenancy', multiTenancyRoutes);
app.use('/api/automation', automationRoutes);
app.use('/api/extensibility', extensibilityRoutes);
app.use('/api/governance', governanceRoutes);
app.use('/api/observability', observabilityRoutes);
app.use('/api/security', securityHardeningRoutes);
app.use('/api/usage', usageMeteringRoutes);

// Demo mode status endpoint
app.get('/api/demo/status', demoStatusHandler);

// Root route
app.get('/', (_req, res) => {
  res.json({ 
    message: 'AutoBotZ PM API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/auth',
      organizations: '/organizations',
      projects: '/projects',
      tasks: '/tasks',
      comments: '/comments',
      files: '/files',
      filters: '/filters',
      export: '/export',
      import: '/import',
      admin: '/admin',
      reports: '/reports',
      audit: '/audit',
      ai: '/ai',
      flows: '/ai/flows',
      cost: '/cost',
      monitoring: '/monitoring',
      templates: '/templates',
      branding: '/branding',
      pm: '/pm',
      ba: '/ba',
      processAnalyst: '/process-analyst',
      solutionArchitect: '/solution-architect',
      multiTenancy: '/multi-tenancy',
      automation: '/automation',
      governance: '/governance',
      observability: '/observability',
      security: '/security',
      usage: '/usage',
      meetingDocumentGenerator: '/meeting-document-generator'
    }
  });
});

// Global error handler
app.use(createErrorHandler());

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    }
  });
});

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 API server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔐 Auth endpoints: http://localhost:${PORT}/auth`);
  
  // Initialize observability system
  try {
    await initializeObservability({
      telemetry: {
        serviceName: 'autobotz-pm-api',
        serviceVersion: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        jaegerEndpoint: process.env.JAEGER_ENDPOINT,
        prometheusPort: process.env.PROMETHEUS_PORT ? parseInt(process.env.PROMETHEUS_PORT) : undefined,
        enableTracing: process.env.ENABLE_TRACING !== 'false',
        enableMetrics: process.env.ENABLE_METRICS !== 'false',
        sampleRate: parseFloat(process.env.TRACE_SAMPLE_RATE || '1.0'),
      },
      enableAlerting: process.env.ENABLE_ALERTING !== 'false',
    });
    console.log(`📈 Observability system initialized`);
  } catch (error) {
    console.error('Failed to initialize observability:', error);
  }
  
  // Start metrics scheduler
  try {
    const { metricsScheduler } = await import('./boards/metrics-scheduler.js');
    metricsScheduler.start();
    console.log(`📈 Metrics scheduler started`);
  } catch (error) {
    console.error('Failed to start metrics scheduler:', error);
  }
});
