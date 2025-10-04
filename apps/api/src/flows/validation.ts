import { z } from 'zod';

// Flow node validation schema
export const FlowNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(['start', 'process', 'decision', 'end', 'subprocess', 'data']),
  position: z.object({
    x: z.number(),
    y: z.number()
  }),
  metrics: z.object({
    cycleTime: z.number().optional(),
    throughput: z.number().optional(),
    errorRate: z.number().optional()
  }).optional(),
  metadata: z.object({
    owner: z.string().optional(),
    system: z.string().optional(),
    automation: z.boolean().optional()
  }).optional()
});

// Flow edge validation schema
export const FlowEdgeSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  label: z.string().optional(),
  condition: z.string().optional(),
  throughput: z.number().optional(),
  metrics: z.object({
    frequency: z.number().optional(),
    avgDuration: z.number().optional()
  }).optional()
});

// Flow metadata schema
export const FlowMetadataSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  lastUpdated: z.string(),
  improvements: z.array(z.string()).optional(),
  estimatedSavings: z.object({
    timeReduction: z.string(),
    costSavings: z.string(),
    qualityImprovement: z.string()
  }).optional()
});

// Flow pair validation schema
export const FlowPairSchema = z.object({
  asIs: z.object({
    nodes: z.array(FlowNodeSchema),
    edges: z.array(FlowEdgeSchema),
    metadata: FlowMetadataSchema
  }),
  toBe: z.object({
    nodes: z.array(FlowNodeSchema),
    edges: z.array(FlowEdgeSchema),
    metadata: FlowMetadataSchema
  }),
  rationale: z.array(z.string()).optional(),
  implementationPlan: z.array(z.object({
    phase: z.string(),
    tasks: z.array(z.string()),
    timeline: z.string(),
    dependencies: z.array(z.string())
  })).optional()
});

// Flow generation request validation
export const FlowGenerationRequestSchema = z.object({
  source: z.enum(['notes', 'project']),
  input: z.string().min(1, 'Input cannot be empty'),
  projectId: z.string().optional(),
  organizationId: z.string(),
  userId: z.string()
});

// Flow generation response validation
export const FlowGenerationResponseSchema = z.object({
  id: z.string(),
  flowPair: FlowPairSchema,
  status: z.enum(['generated', 'processing', 'failed']),
  createdAt: z.string(),
  updatedAt: z.string()
});

// Validation middleware
export const validateFlowGeneration = (req: any, res: any, next: any) => {
  try {
    const { source, input, projectId } = req.body;
    const userId = req.user?.id;
    const orgId = req.user?.orgId;

    const requestData = {
      source,
      input,
      projectId,
      organizationId: orgId,
      userId
    };

    FlowGenerationRequestSchema.parse(requestData);
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: error.errors
        }
      });
    }
    next(error);
  }
};

// Validate flow pair data
export const validateFlowPair = (flowPair: any): boolean => {
  try {
    FlowPairSchema.parse(flowPair);
    return true;
  } catch (error) {
    console.error('Flow pair validation failed:', error);
    return false;
  }
};

// Validate individual flow nodes
export const validateFlowNodes = (nodes: any[]): boolean => {
  try {
    z.array(FlowNodeSchema).parse(nodes);
    return true;
  } catch (error) {
    console.error('Flow nodes validation failed:', error);
    return false;
  }
};

// Validate individual flow edges
export const validateFlowEdges = (edges: any[]): boolean => {
  try {
    z.array(FlowEdgeSchema).parse(edges);
    return true;
  } catch (error) {
    console.error('Flow edges validation failed:', error);
    return false;
  }
};