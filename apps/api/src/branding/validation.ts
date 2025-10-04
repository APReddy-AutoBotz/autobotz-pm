import { z } from 'zod';

// Color validation schema
const ColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color (e.g., #FF0000)');

// Logo schema
const LogoSchema = z.object({
  url: z.string().url('Must be a valid URL'),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  position: z.enum(['header', 'footer', 'watermark']).default('header'),
});

// Colors schema
const ColorsSchema = z.object({
  primary: ColorSchema,
  secondary: ColorSchema,
  accent: ColorSchema,
  background: ColorSchema,
  text: ColorSchema,
  border: ColorSchema,
});

// Font size schema
const FontSizeSchema = z.object({
  base: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 14px)'),
  small: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 12px)'),
  large: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 16px)'),
  heading1: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 24px)'),
  heading2: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 20px)'),
  heading3: z.string().regex(/^\d+px$/, 'Must be in px format (e.g., 18px)'),
});

// Line height schema
const LineHeightSchema = z.object({
  tight: z.string().regex(/^\d+(\.\d+)?$/, 'Must be a number (e.g., 1.25)'),
  normal: z.string().regex(/^\d+(\.\d+)?$/, 'Must be a number (e.g., 1.5)'),
  relaxed: z.string().regex(/^\d+(\.\d+)?$/, 'Must be a number (e.g., 1.75)'),
});

// Typography schema
const TypographySchema = z.object({
  fontFamily: z.string().min(1, 'Font family is required'),
  headingFont: z.string().optional(),
  fontSize: FontSizeSchema,
  lineHeight: LineHeightSchema,
});

// Company info schema
const CompanyInfoSchema = z.object({
  name: z.string().max(100, 'Company name too long').optional(),
  address: z.string().max(200, 'Address too long').optional(),
  phone: z.string().max(20, 'Phone number too long').optional(),
  email: z.string().email('Must be a valid email').optional(),
  website: z.string().url('Must be a valid URL').optional(),
});

// Create branding schema
export const CreateBrandingSchema = z.object({
  logo: LogoSchema.optional(),
  colors: ColorsSchema,
  typography: TypographySchema,
  companyInfo: CompanyInfoSchema,
});

// Update branding schema (all fields optional)
export const UpdateBrandingSchema = z.object({
  logo: LogoSchema.partial().optional(),
  colors: ColorsSchema.partial().optional(),
  typography: TypographySchema.partial().optional(),
  companyInfo: CompanyInfoSchema.optional(),
});

// Branding response schema
export const BrandingResponseSchema = z.object({
  id: z.string(),
  orgId: z.string(),
  logo: LogoSchema.optional(),
  colors: ColorsSchema,
  typography: TypographySchema,
  companyInfo: CompanyInfoSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Color validation schema
export const ValidateColorsSchema = z.object({
  colors: ColorsSchema,
});

// CSS generation schema
export const GenerateCSSSchema = z.object({
  format: z.enum(['css', 'scss', 'less']).default('css'),
  includeVariables: z.boolean().default(true),
  includeClasses: z.boolean().default(false),
});

// Document styling schema
export const ApplyBrandingSchema = z.object({
  templateStyling: z.any(), // Template styling object
  includeLogo: z.boolean().default(true),
  includeCompanyInfo: z.boolean().default(true),
  logoPosition: z.enum(['header', 'footer', 'watermark']).optional(),
});

// Export format schema
export const ExportBrandingSchema = z.object({
  format: z.enum(['json', 'css', 'scss']).default('json'),
  includeDefaults: z.boolean().default(false),
});

// Type exports
export type CreateBrandingRequest = z.infer<typeof CreateBrandingSchema>;
export type UpdateBrandingRequest = z.infer<typeof UpdateBrandingSchema>;
export type BrandingResponse = z.infer<typeof BrandingResponseSchema>;
export type ValidateColorsRequest = z.infer<typeof ValidateColorsSchema>;
export type GenerateCSSRequest = z.infer<typeof GenerateCSSSchema>;
export type ApplyBrandingRequest = z.infer<typeof ApplyBrandingSchema>;
export type ExportBrandingRequest = z.infer<typeof ExportBrandingSchema>;

// Predefined color palettes
export const ColorPalettes = {
  autobotz: {
    name: 'AutoBotZ Default',
    colors: {
      primary: '#1B365D',
      secondary: '#FF8C42',
      accent: '#4A90E2',
      background: '#FFFFFF',
      text: '#000000',
      border: '#E5E5E5',
    },
  },
  professional: {
    name: 'Professional Blue',
    colors: {
      primary: '#2563EB',
      secondary: '#64748B',
      accent: '#0EA5E9',
      background: '#FFFFFF',
      text: '#1E293B',
      border: '#E2E8F0',
    },
  },
  modern: {
    name: 'Modern Purple',
    colors: {
      primary: '#7C3AED',
      secondary: '#A78BFA',
      accent: '#EC4899',
      background: '#FAFAFA',
      text: '#111827',
      border: '#D1D5DB',
    },
  },
  corporate: {
    name: 'Corporate Gray',
    colors: {
      primary: '#374151',
      secondary: '#6B7280',
      accent: '#059669',
      background: '#F9FAFB',
      text: '#1F2937',
      border: '#D1D5DB',
    },
  },
  minimal: {
    name: 'Minimal Black',
    colors: {
      primary: '#000000',
      secondary: '#6B7280',
      accent: '#3B82F6',
      background: '#FFFFFF',
      text: '#111827',
      border: '#E5E7EB',
    },
  },
};

// Font combinations
export const FontCombinations = {
  inter: {
    name: 'Inter (Modern)',
    fontFamily: 'Inter, sans-serif',
    headingFont: 'Inter, sans-serif',
  },
  roboto: {
    name: 'Roboto (Clean)',
    fontFamily: 'Roboto, sans-serif',
    headingFont: 'Roboto, sans-serif',
  },
  openSans: {
    name: 'Open Sans (Friendly)',
    fontFamily: 'Open Sans, sans-serif',
    headingFont: 'Open Sans, sans-serif',
  },
  lato: {
    name: 'Lato (Professional)',
    fontFamily: 'Lato, sans-serif',
    headingFont: 'Lato, sans-serif',
  },
  montserrat: {
    name: 'Montserrat (Bold)',
    fontFamily: 'Source Sans Pro, sans-serif',
    headingFont: 'Montserrat, sans-serif',
  },
  playfair: {
    name: 'Playfair Display (Elegant)',
    fontFamily: 'Source Sans Pro, sans-serif',
    headingFont: 'Playfair Display, serif',
  },
};
