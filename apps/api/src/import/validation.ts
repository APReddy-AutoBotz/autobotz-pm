import { z } from 'zod';

export const importOptionsSchema = z.object({
  format: z.enum(['csv', 'trello-json', 'jira-json']),
  preview: z.boolean().optional().default(false),
  fieldMapping: z.record(z.string(), z.string()).optional(),
  createMissingProjects: z.boolean().optional().default(true),
  createMissingBoards: z.boolean().optional().default(true),
  createMissingLists: z.boolean().optional().default(true),
  skipInvalidRows: z.boolean().optional().default(false),
  validateOnly: z.boolean().optional().default(false),
  batchSize: z.number().min(1).max(1000).optional().default(100),
  timeout: z.number().min(1000).max(600000).optional().default(300000) // 1s to 10min
});

export const importDataSchema = z.object({
  data: z.string().min(1, 'Import data cannot be empty'),
  options: importOptionsSchema
});

export const importJobSchema = z.object({
  data: z.string().min(1, 'Import data cannot be empty'),
  options: importOptionsSchema
});

export type ImportOptionsInput = z.infer<typeof importOptionsSchema>;
export type ImportDataInput = z.infer<typeof importDataSchema>;
export type ImportJobInput = z.infer<typeof importJobSchema>;
