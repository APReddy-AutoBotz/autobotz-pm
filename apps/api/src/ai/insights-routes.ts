// AI insights and recommendations routes
import { Router } from 'express';
import type { Request, Response } from 'express';
import { AIInsightsService } from './insights-service.js';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { AIProviderFactory } from './factory.js';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

// Request validation schemas
const projectInsightsSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required')
});

const processInsightsSchema = z.object({
  boardId: z.string().min(1, 'Board ID is required')
});

const timelineAnalysisSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  includeRisks: z.boolean().optional().default(true),
  includeDependencies: z.boolean().optional().default(true)
});

const bottleneckAnalysisSchema = z.object({
  boardId: z.string().min(1, 'Board ID is required'),
  timeframe: z.enum(['week', 'month', 'quarter']).optional().default('month')
});

const recommendationsSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required'),
  category: z.enum(['all', 'process-improvement', 'schedule-management', 'resource-management', 'quality-improvement']).optional().default('all'),
  priority: z.enum(['all', 'URGENT', 'HIGH', 'MEDIUM', 'LOW']).optional().default('all')
});

/**
 * Create AI insights routes with dependency injection
 * @param prisma - Prisma client instance
 * @returns Express router with AI insights endpoints
 */
export function createAIInsightsRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const insightsService = new AIInsightsService(prisma);

  // Middleware to check if AI is enabled
  const requireAIEnabled = (req: Request, res: Response, next: any) => {
    if (!AIProviderFactory.isAIEnabled()) {
      return res.status(501).json({
        error: {
          code: 'AI_NOT_ENABLED',
          message: 'AI insights are not enabled on this server',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
    next();
  };

  // Apply authentication and AI check to all routes
  router.use(requireAuth);
  router.use(requireOrgAccess);
  router.use(requireAIEnabled);

  /**
   * GET /ai/insights/project/:projectId
   * Generate comprehensive project insights dashboard
   */
  router.get('/project/:projectId', async (req: Request, res: Response) => {
    try {
      const { projectId } = req.params;
      const orgId = req.user?.orgId;

      if (!orgId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_ORG_ID',
            message: 'Organization ID is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const insights = await insightsService.generateProjectInsights(projectId, orgId);

      res.json({
        success: true,
        data: insights,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error generating project insights:', error);
      
      res.status(500).json({
        error: {
          code: 'INSIGHTS_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate project insights',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * GET /ai/insights/process/:boardId
   * Generate process optimization insights for board
   */
  router.get('/process/:boardId', async (req: Request, res: Response) => {
    try {
      const { boardId } = req.params;
      const orgId = req.user?.orgId;

      if (!orgId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_ORG_ID',
            message: 'Organization ID is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const insights = await insightsService.generateProcessInsights(boardId, orgId);

      res.json({
        success: true,
        data: insights,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error generating process insights:', error);
      
      res.status(500).json({
        error: {
          code: 'INSIGHTS_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate process insights',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/insights/timeline-analysis
   * Detailed timeline prediction analysis
   */
  router.post('/timeline-analysis', async (req: Request, res: Response) => {
    try {
      const { projectId, includeRisks, includeDependencies } = timelineAnalysisSchema.parse(req.body);
      const orgId = req.user?.orgId;

      if (!orgId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_ORG_ID',
            message: 'Organization ID is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      // Generate comprehensive timeline analysis
      const projectInsights = await insightsService.generateProjectInsights(projectId, orgId);
      
      const timelineAnalysis = {
        timeline: projectInsights.timeline,
        risks: includeRisks ? projectInsights.risks : null,
        performance: projectInsights.performance,
        recommendations: projectInsights.recommendations.filter(r => 
          r.category === 'schedule-management' || r.category === 'resource-management'
        ),
        confidence: projectInsights.confidence
      };

      res.json({
        success: true,
        data: timelineAnalysis,
        metadata: {
          includeRisks,
          includeDependencies,
          analysisType: 'comprehensive-timeline'
        },
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in timeline analysis:', error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.errors,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      res.status(500).json({
        error: {
          code: 'INSIGHTS_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to analyze timeline',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/insights/bottleneck-analysis
   * Detailed bottleneck identification and optimization
   */
  router.post('/bottleneck-analysis', async (req: Request, res: Response) => {
    try {
      const { boardId, timeframe } = bottleneckAnalysisSchema.parse(req.body);
      const orgId = req.user?.orgId;

      if (!orgId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_ORG_ID',
            message: 'Organization ID is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const processInsights = await insightsService.generateProcessInsights(boardId, orgId);
      
      const bottleneckAnalysis = {
        bottlenecks: processInsights.bottlenecks,
        flowMetrics: processInsights.flowMetrics,
        optimizations: processInsights.optimizations,
        teamEfficiency: processInsights.teamEfficiency,
        confidence: processInsights.confidence
      };

      res.json({
        success: true,
        data: bottleneckAnalysis,
        metadata: {
          timeframe,
          analysisType: 'bottleneck-identification'
        },
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in bottleneck analysis:', error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.errors,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      res.status(500).json({
        error: {
          code: 'INSIGHTS_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to analyze bottlenecks',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/insights/recommendations
   * Get filtered actionable recommendations
   */
  router.post('/recommendations', async (req: Request, res: Response) => {
    try {
      const { projectId, category, priority } = recommendationsSchema.parse(req.body);
      const orgId = req.user?.orgId;

      if (!orgId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_ORG_ID',
            message: 'Organization ID is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      const projectInsights = await insightsService.generateProjectInsights(projectId, orgId);
      
      // Filter recommendations based on criteria
      let filteredRecommendations = projectInsights.recommendations;
      
      if (category !== 'all') {
        filteredRecommendations = filteredRecommendations.filter(r => r.category === category);
      }
      
      if (priority !== 'all') {
        filteredRecommendations = filteredRecommendations.filter(r => r.priority === priority);
      }

      // Sort by priority (URGENT > HIGH > MEDIUM > LOW)
      const priorityOrder = { 'URGENT': 4, 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
      filteredRecommendations.sort((a, b) => 
        priorityOrder[b.priority] - priorityOrder[a.priority]
      );

      res.json({
        success: true,
        data: {
          recommendations: filteredRecommendations,
          summary: {
            total: filteredRecommendations.length,
            byPriority: {
              urgent: filteredRecommendations.filter(r => r.priority === 'URGENT').length,
              high: filteredRecommendations.filter(r => r.priority === 'HIGH').length,
              medium: filteredRecommendations.filter(r => r.priority === 'MEDIUM').length,
              low: filteredRecommendations.filter(r => r.priority === 'LOW').length
            },
            byCategory: {
              processImprovement: filteredRecommendations.filter(r => r.category === 'process-improvement').length,
              scheduleManagement: filteredRecommendations.filter(r => r.category === 'schedule-management').length,
              resourceManagement: filteredRecommendations.filter(r => r.category === 'resource-management').length,
              qualityImprovement: filteredRecommendations.filter(r => r.category === 'quality-improvement').length
            }
          },
          confidence: projectInsights.confidence
        },
        metadata: {
          filters: { category, priority },
          analysisType: 'actionable-recommendations'
        },
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error generating recommendations:', error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: error.errors,
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      res.status(500).json({
        error: {
          code: 'INSIGHTS_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate recommendations',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * GET /ai/insights/status
   * Get AI insights service status
   */
  router.get('/status', (req: Request, res: Response) => {
    const isEnabled = insightsService.isEnabled();
    
    res.json({
      success: true,
      data: {
        enabled: isEnabled,
        features: {
          projectInsights: isEnabled,
          processOptimization: isEnabled,
          timelineAnalysis: isEnabled,
          bottleneckDetection: isEnabled,
          actionableRecommendations: isEnabled
        },
        version: '1.0.0'
      },
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    });
  });

  return router;
}
