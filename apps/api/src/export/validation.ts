import { z } from 'zod';

export const exportOptionsSchema = z.object({
  format: z.enum(['csv', 'json']).default('json'),
  includeProjects: z.boolean().optional().default(true),
  includeBoards: z.boolean().optional().default(true),
  includeTasks: z.boolean().optional().default(true),
  includeComments: z.boolean().optional().default(true),
  includeAttachments: z.boolean().optional().default(false), // Metadata only, not file content
  projectIds: z.array(z.string()).optional(),
  boardIds: z.array(z.string()).optional()
});

export const exportJobSchema = z.object({
  options: exportOptionsSchema
});

export type ExportOptionsInput = z.infer<typeof exportOptionsSchema>;
export type ExportJobInput = z.infer<typeof exportJobSchema>;
