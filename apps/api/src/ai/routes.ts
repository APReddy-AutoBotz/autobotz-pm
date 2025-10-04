// AI routes that handle HTTP requests and return appropriate responses
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { AIService } from './service.js';
import { AIProviderFactory } from './factory.js';
import { requireAuth, requireOrgAccess } from '../auth/middleware.js';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import configRoutes from './config-routes.js';

// Request validation schemas
const specToTasksSchema = z.object({
  specification: z.string().min(1, 'Specification is required').max(10000, 'Specification too long')
});

const emailToTaskSchema = z.object({
  emailContent: z.string().min(1, 'Email content is required').max(50000, 'Email content too long')
});

const standupSynthesisSchema = z.object({
  days: z.number().min(1).max(30).optional().default(7),
  includeWeekends: z.boolean().optional().default(false)
});

const documentGenerateSchema = z.object({
  transcriptData: z.object({
    stakeholders: z.array(z.any()),
    requirements: z.array(z.any()),
    decisions: z.array(z.any()),
    actionItems: z.array(z.any()),
    keyTopics: z.array(z.string()),
    meetingType: z.string(),
    confidence: z.number()
  }),
  documentType: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']),
  templateStructure: z.any().optional()
});

const transcriptAnalyzeSchema = z.object({
  transcriptContent: z.string().min(1, 'Transcript content is required').max(100000, 'Transcript content too long')
});

const extractTasksSchema = z.object({
  documentContent: z.object({
    title: z.string(),
    sections: z.array(z.any()),
    metadata: z.any(),
    version: z.string()
  }),
  documentType: z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'])
});

const categorizeDocumentSchema = z.object({
  documentContent: z.object({
    title: z.string(),
    sections: z.array(z.any()),
    metadata: z.any(),
    version: z.string()
  }),
  existingTags: z.array(z.string()).optional().default([])
});

const predictTimelineSchema = z.object({
  projectData: z.object({
    project: z.any(),
    tasks: z.array(z.any()),
    boards: z.array(z.any()),
    teamMembers: z.array(z.any()).optional().default([]),
    historicalData: z.any().optional(),
    dependencies: z.array(z.any()).optional().default([])
  })
});

const analyzeBottlenecksSchema = z.object({
  processData: z.object({
    boardId: z.string(),
    tasks: z.array(z.any()),
    flowMetrics: z.any().optional(),
    teamCapacity: z.any().optional(),
    historicalTrends: z.any().optional()
  })
});

const assessRisksSchema = z.object({
  projectData: z.object({
    project: z.any(),
    tasks: z.array(z.any()),
    boards: z.array(z.any()),
    teamMembers: z.array(z.any()).optional().default([]),
    historicalData: z.any().optional(),
    dependencies: z.array(z.any()).optional().default([])
  })
});

const prioritizeTasksSchema = z.object({
  tasks: z.array(z.any()),
  context: z.object({
    projectGoals: z.array(z.string()).optional().default([]),
    deadlines: z.record(z.string()).optional().default({}),
    resourceConstraints: z.array(z.any()).optional().default([]),
    stakeholderPriorities: z.array(z.any()).optional().default([]),
    businessValue: z.record(z.number()).optional().default({})
  })
});

/**
 * Create AI routes with dependency injection
 * @param prisma - Prisma client instance
 * @returns Express router with AI endpoints
 */
export function createAIRoutes(prisma: PrismaClient): Router {
  const router = Router();
  const aiService = new AIService();

  // Middleware to check if AI is enabled
  const requireAIEnabled = (req: Request, res: Response, next: NextFunction) => {
    if (!AIProviderFactory.isAIEnabled()) {
      return res.status(501).json({
        error: {
          code: 'AI_NOT_ENABLED',
          message: 'AI features are not enabled on this server',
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
   * POST /ai/spec-to-tasks
   * Convert specification document to task suggestions
   */
  router.post('/spec-to-tasks', async (req: Request, res: Response) => {
    try {
      const { specification } = specToTasksSchema.parse(req.body);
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

      const result = await aiService.convertSpecToTasks(specification, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in spec-to-tasks endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to convert specification to tasks',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/email-to-task
   * Convert email content to task suggestion
   */
  router.post('/email-to-task', async (req: Request, res: Response) => {
    try {
      const { emailContent } = emailToTaskSchema.parse(req.body);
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

      const result = await aiService.convertEmailToTask(emailContent, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in email-to-task endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to convert email to task',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/standup-synth
   * Generate standup synthesis from recent activities
   */
  router.post('/standup-synth', async (req: Request, res: Response) => {
    try {
      const { days, includeWeekends } = standupSynthesisSchema.parse(req.body);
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

      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - days);

      // Fetch recent audit logs for the organization
      const activities = await prisma.auditLog.findMany({
        where: {
          orgId,
          createdAt: {
            gte: startDate,
            lte: endDate
          }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 100 // Limit to prevent overwhelming the AI
      });

      // Filter out weekends if requested
      const filteredActivities = includeWeekends ? activities : activities.filter(activity => {
        const day = new Date(activity.createdAt).getDay();
        return day !== 0 && day !== 6; // 0 = Sunday, 6 = Saturday
      });

      const result = await aiService.generateStandupSynthesis(filteredActivities, orgId);

      res.json({
        success: true,
        data: result,
        metadata: {
          activitiesAnalyzed: filteredActivities.length,
          dateRange: {
            start: startDate.toISOString(),
            end: endDate.toISOString()
          }
        },
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in standup-synth endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate standup synthesis',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/documents/generate
   * Generate document with AI integration and save to database
   */
  router.post('/documents/generate', async (req: Request, res: Response) => {
    try {
      // Import validation schema
      const { aiDocumentGenerateSchema } = await import('../documents/validation.js');
      
      const { title, type, notes, templateId, projectId, generateTasks, hints } = aiDocumentGenerateSchema.parse(req.body);
      const orgId = req.user?.orgId;
      const userId = req.user?.id;

      if (!orgId || !userId) {
        return res.status(400).json({
          error: {
            code: 'MISSING_USER_INFO',
            message: 'User and organization information is required',
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] || 'unknown'
          }
        });
      }

      // Import document service
      const { DocumentService } = await import('../documents/service.js');
      const documentService = new DocumentService(prisma);

      // Generate document using AI
      const aiResult = await aiService.generateDocument(
        { notes, hints: hints || [] }, 
        type, 
        templateId ? await prisma.documentTemplate.findFirst({ where: { id: templateId, orgId } }) : null, 
        orgId
      );

      // Create document in database
      const document = await documentService.createDocument(
        {
          title,
          type,
          content: JSON.stringify(aiResult.data),
          status: 'DRAFT',
          templateId,
          projectId
        },
        userId,
        orgId
      );

      // Generate tasks if requested
      let createdTasks = null;
      if (generateTasks && projectId) {
        try {
          createdTasks = await documentService.extractAndCreateTasks(
            document.id,
            projectId,
            [],
            orgId,
            userId
          );
        } catch (taskError) {
          console.warn('Failed to generate tasks:', taskError);
          // Continue without tasks - don't fail the document generation
        }
      }

      res.status(201).json({
        success: true,
        data: {
          document,
          aiResult: aiResult,
          createdTasks
        },
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in documents/generate endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate document',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/document-generate
   * Generate document from transcript data (legacy endpoint)
   */
  router.post('/document-generate', async (req: Request, res: Response) => {
    try {
      const { transcriptData, documentType, templateStructure } = documentGenerateSchema.parse(req.body);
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

      const result = await aiService.generateDocument(transcriptData, documentType, templateStructure, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in document-generate endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to generate document',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/transcript-analyze
   * Analyze transcript and extract structured data
   */
  router.post('/transcript-analyze', async (req: Request, res: Response) => {
    try {
      const { transcriptContent } = transcriptAnalyzeSchema.parse(req.body);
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

      const result = await aiService.analyzeTranscript(transcriptContent, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in transcript-analyze endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to analyze transcript',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/extract-tasks
   * Extract tasks from document content
   */
  router.post('/extract-tasks', async (req: Request, res: Response) => {
    try {
      const { documentContent, documentType } = extractTasksSchema.parse(req.body);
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

      const result = await aiService.extractTasksFromDocument(documentContent, documentType, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in extract-tasks endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to extract tasks from document',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/categorize-document
   * Categorize document intelligently
   */
  router.post('/categorize-document', async (req: Request, res: Response) => {
    try {
      const { documentContent, existingTags } = categorizeDocumentSchema.parse(req.body);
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

      const result = await aiService.categorizeDocument(documentContent, existingTags, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in categorize-document endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to categorize document',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/predict-timeline
   * Predict project timeline with AI analysis
   */
  router.post('/predict-timeline', async (req: Request, res: Response) => {
    try {
      const { projectData } = predictTimelineSchema.parse(req.body);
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

      const result = await aiService.predictProjectTimeline(projectData, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in predict-timeline endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to predict project timeline',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/analyze-bottlenecks
   * Analyze process bottlenecks
   */
  router.post('/analyze-bottlenecks', async (req: Request, res: Response) => {
    try {
      const { processData } = analyzeBottlenecksSchema.parse(req.body);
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

      const result = await aiService.analyzeProcessBottlenecks(processData, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in analyze-bottlenecks endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to analyze process bottlenecks',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/assess-risks
   * Assess project risks with AI analysis
   */
  router.post('/assess-risks', async (req: Request, res: Response) => {
    try {
      const { projectData } = assessRisksSchema.parse(req.body);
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

      const result = await aiService.assessProjectRisks(projectData, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in assess-risks endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to assess project risks',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * POST /ai/prioritize-tasks
   * Prioritize tasks intelligently
   */
  router.post('/prioritize-tasks', async (req: Request, res: Response) => {
    try {
      const { tasks, context } = prioritizeTasksSchema.parse(req.body);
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

      const result = await aiService.prioritizeTasks(tasks, context, orgId);

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      });
    } catch (error) {
      console.error('Error in prioritize-tasks endpoint:', error);
      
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
          code: 'AI_SERVICE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to prioritize tasks',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  });

  /**
   * GET /ai/status
   * Get AI service status and configuration
   */
  router.get('/status', (req: Request, res: Response) => {
    const config = AIProviderFactory.createConfigFromEnv();
    
    res.json({
      success: true,
      data: {
        enabled: config.enabled,
        provider: config.provider,
        hasApiKey: !!config.apiKey,
        model: config.model
      },
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    });
  });

  // Add BYOK configuration routes
  router.use('/config', configRoutes);

  return router;
}
