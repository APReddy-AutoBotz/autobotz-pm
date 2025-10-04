import { z } from 'zod';

// Document types enum
export const DocumentTypeSchema = z.enum(['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD']);

// Template structure schemas
const TemplateSectionSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  content: z.string().optional(),
  order: z.number(),
  required: z.boolean().default(false),
  editable: z.boolean().default(true),
  fields: z.array(z.object({
    id: z.string(),
    type: z.enum(['text', 'textarea', 'select', 'multiselect', 'date', 'number']),
    label: z.string(),
    placeholder: z.string().optional(),
    required: z.boolean().default(false),
    options: z.array(z.string()).optional(),
  })).optional(),
});

const TemplateMetadataSchema = z.object({
  version: z.string().default('1.0'),
  description: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).default([]),
  author: z.string().optional(),
  lastModified: z.string().optional(),
});

const TemplateStructureSchema = z.object({
  metadata: TemplateMetadataSchema,
  sections: z.array(TemplateSectionSchema),
  settings: z.object({
    allowCustomSections: z.boolean().default(false),
    requireAllSections: z.boolean().default(false),
    autoNumbering: z.boolean().default(true),
    tableOfContents: z.boolean().default(true),
  }).optional(),
});

// Template styling schemas
const ColorPaletteSchema = z.object({
  primary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  secondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  background: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  text: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  border: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

const TypographySchema = z.object({
  fontFamily: z.string().default('Inter, sans-serif'),
  headingFont: z.string().optional(),
  fontSize: z.object({
    base: z.string().default('14px'),
    small: z.string().default('12px'),
    large: z.string().default('16px'),
    heading1: z.string().default('24px'),
    heading2: z.string().default('20px'),
    heading3: z.string().default('18px'),
  }),
  lineHeight: z.object({
    tight: z.string().default('1.25'),
    normal: z.string().default('1.5'),
    relaxed: z.string().default('1.75'),
  }),
});

const BrandingSchema = z.object({
  logo: z.object({
    url: z.string().url().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    position: z.enum(['header', 'footer', 'watermark']).default('header'),
  }).optional(),
  companyName: z.string().optional(),
  companyAddress: z.string().optional(),
  companyPhone: z.string().optional(),
  companyEmail: z.string().email().optional(),
  companyWebsite: z.string().url().optional(),
});

const TemplateStylingSchema = z.object({
  colors: ColorPaletteSchema,
  typography: TypographySchema,
  branding: BrandingSchema.optional(),
  layout: z.object({
    pageSize: z.enum(['A4', 'Letter', 'Legal']).default('A4'),
    margins: z.object({
      top: z.string().default('1in'),
      right: z.string().default('1in'),
      bottom: z.string().default('1in'),
      left: z.string().default('1in'),
    }),
    headerHeight: z.string().default('0.5in'),
    footerHeight: z.string().default('0.5in'),
  }),
  theme: z.enum(['professional', 'modern', 'minimal', 'corporate']).default('professional'),
});

// API request/response schemas
export const CreateTemplateSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(100, 'Template name too long'),
  type: DocumentTypeSchema,
  structure: TemplateStructureSchema,
  styling: TemplateStylingSchema,
  isDefault: z.boolean().optional(),
});

export const UpdateTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  structure: TemplateStructureSchema.optional(),
  styling: TemplateStylingSchema.optional(),
  isDefault: z.boolean().optional(),
});

export const CloneTemplateSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(100, 'Template name too long'),
});

export const GetTemplatesQuerySchema = z.object({
  type: DocumentTypeSchema.optional(),
  isDefault: z.string().transform(val => val === 'true').optional(),
  createdBy: z.string().optional(),
  page: z.string().transform(val => parseInt(val) || 1).optional(),
  limit: z.string().transform(val => Math.min(parseInt(val) || 20, 100)).optional(),
});

// Template validation schemas
export const ValidateTemplateSchema = z.object({
  structure: TemplateStructureSchema,
  type: DocumentTypeSchema,
});

// Response schemas
export const TemplateResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  structure: z.any(),
  styling: z.any(),
  orgId: z.string(),
  isDefault: z.boolean(),
  createdBy: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  creator: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
  }).optional(),
  documentCount: z.number().optional(),
});

export const TemplateListResponseSchema = z.object({
  templates: z.array(TemplateResponseSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    pages: z.number(),
  }).optional(),
});

export const TemplateValidationResponseSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(z.string()),
});

// Type exports
export type CreateTemplateRequest = z.infer<typeof CreateTemplateSchema>;
export type UpdateTemplateRequest = z.infer<typeof UpdateTemplateSchema>;
export type CloneTemplateRequest = z.infer<typeof CloneTemplateSchema>;
export type GetTemplatesQuery = z.infer<typeof GetTemplatesQuerySchema>;
export type ValidateTemplateRequest = z.infer<typeof ValidateTemplateSchema>;
export type TemplateResponse = z.infer<typeof TemplateResponseSchema>;
export type TemplateListResponse = z.infer<typeof TemplateListResponseSchema>;
export type TemplateValidationResponse = z.infer<typeof TemplateValidationResponseSchema>;
