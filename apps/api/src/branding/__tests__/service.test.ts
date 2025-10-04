import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { BrandingService } from '../service';

const prisma = new PrismaClient();
const brandingService = new BrandingService();

describe('BrandingService', () => {
  let testOrgId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      },
    });
    testOrgId = org.id;
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.auditLog.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.organization.delete({
      where: { id: testOrgId },
    });
  });

  describe('setBranding', () => {
    it('should create new branding for organization', async () => {
      const brandingData = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          name: 'Test Company',
          email: 'contact@test.com',
        },
      };

      const branding = await brandingService.setBranding(testOrgId, brandingData);

      expect(branding).toBeDefined();
      expect(branding.orgId).toBe(testOrgId);
      expect(branding.colors).toEqual(brandingData.colors);
      expect(branding.typography).toEqual(brandingData.typography);
      expect(branding.companyInfo).toEqual(brandingData.companyInfo);
    });

    it('should update existing branding', async () => {
      // Create initial branding
      const initialBranding = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          name: 'Initial Company',
        },
      };

      await brandingService.setBranding(testOrgId, initialBranding);

      // Update branding
      const updatedBranding = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
          accent: '#0000FF',
          background: '#FFFFFF',
          text: '#000000',
          border: '#CCCCCC',
        },
        typography: {
          fontFamily: 'Arial, sans-serif',
          fontSize: {
            base: '16px',
            small: '14px',
            large: '18px',
            heading1: '28px',
            heading2: '24px',
            heading3: '20px',
          },
          lineHeight: {
            tight: '1.2',
            normal: '1.4',
            relaxed: '1.6',
          },
        },
        companyInfo: {
          name: 'Updated Company',
          email: 'updated@test.com',
        },
      };

      const result = await brandingService.setBranding(testOrgId, updatedBranding);

      expect(result.colors).toEqual(updatedBranding.colors);
      expect(result.typography).toEqual(updatedBranding.typography);
      expect(result.companyInfo).toEqual(updatedBranding.companyInfo);
    });
  });

  describe('getBranding', () => {
    it('should return default branding for new organization', async () => {
      const branding = await brandingService.getBranding(testOrgId);

      expect(branding).toBeDefined();
      expect(branding!.orgId).toBe(testOrgId);
      expect(branding!.colors.primary).toBe('#1B365D');
      expect(branding!.typography.fontFamily).toBe('Inter, sans-serif');
    });

    it('should return custom branding after creation', async () => {
      const customBranding = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
          accent: '#0000FF',
          background: '#FFFFFF',
          text: '#000000',
          border: '#CCCCCC',
        },
        typography: {
          fontFamily: 'Arial, sans-serif',
          fontSize: {
            base: '16px',
            small: '14px',
            large: '18px',
            heading1: '28px',
            heading2: '24px',
            heading3: '20px',
          },
          lineHeight: {
            tight: '1.2',
            normal: '1.4',
            relaxed: '1.6',
          },
        },
        companyInfo: {
          name: 'Custom Company',
        },
      };

      await brandingService.setBranding(testOrgId, customBranding);
      const branding = await brandingService.getBranding(testOrgId);

      expect(branding!.colors).toEqual(customBranding.colors);
      expect(branding!.typography).toEqual(customBranding.typography);
      expect(branding!.companyInfo).toEqual(customBranding.companyInfo);
    });
  });

  describe('updateBranding', () => {
    it('should update partial branding data', async () => {
      // Create initial branding
      const initialBranding = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          name: 'Initial Company',
        },
      };

      await brandingService.setBranding(testOrgId, initialBranding);

      // Update only colors
      const colorUpdate = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
        },
      };

      const updatedBranding = await brandingService.updateBranding(testOrgId, colorUpdate);

      expect(updatedBranding.colors.primary).toBe('#FF0000');
      expect(updatedBranding.colors.secondary).toBe('#00FF00');
      expect(updatedBranding.colors.accent).toBe('#4A90E2'); // Should remain unchanged
      expect(updatedBranding.typography).toEqual(initialBranding.typography); // Should remain unchanged
    });

    it('should throw error if branding not found', async () => {
      await expect(
        brandingService.updateBranding('non-existent-org', { colors: { primary: '#FF0000' } })
      ).rejects.toThrow('Branding not found');
    });
  });

  describe('applyBrandingToTemplate', () => {
    it('should apply branding to template styling', async () => {
      const customBranding = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
          accent: '#0000FF',
          background: '#FFFFFF',
          text: '#000000',
          border: '#CCCCCC',
        },
        typography: {
          fontFamily: 'Arial, sans-serif',
          fontSize: {
            base: '16px',
            small: '14px',
            large: '18px',
            heading1: '28px',
            heading2: '24px',
            heading3: '20px',
          },
          lineHeight: {
            tight: '1.2',
            normal: '1.4',
            relaxed: '1.6',
          },
        },
        companyInfo: {
          name: 'Test Company',
          email: 'test@company.com',
        },
      };

      await brandingService.setBranding(testOrgId, customBranding);

      const templateStyling = {
        colors: {
          primary: '#000000',
          secondary: '#FFFFFF',
        },
        typography: {
          fontFamily: 'Times, serif',
        },
        theme: 'default',
      };

      const brandedStyling = await brandingService.applyBrandingToTemplate(
        testOrgId,
        templateStyling
      );

      expect(brandedStyling.colors.primary).toBe('#FF0000');
      expect(brandedStyling.colors.secondary).toBe('#00FF00');
      expect(brandedStyling.typography.fontFamily).toBe('Arial, sans-serif');
      expect(brandedStyling.branding.companyName).toBe('Test Company');
      expect(brandedStyling.branding.companyEmail).toBe('test@company.com');
      expect(brandedStyling.theme).toBe('default'); // Should preserve original properties
    });

    it('should return original styling if no branding found', async () => {
      const templateStyling = {
        colors: {
          primary: '#000000',
          secondary: '#FFFFFF',
        },
        typography: {
          fontFamily: 'Times, serif',
        },
      };

      const result = await brandingService.applyBrandingToTemplate(
        'non-existent-org',
        templateStyling
      );

      expect(result).toEqual(templateStyling);
    });
  });

  describe('generateCSSVariables', () => {
    it('should generate CSS variables from branding', async () => {
      const branding = await brandingService.getBranding(testOrgId);
      const css = brandingService.generateCSSVariables(branding!);

      expect(css).toContain(':root {');
      expect(css).toContain('--brand-primary: #1B365D');
      expect(css).toContain('--brand-secondary: #FF8C42');
      expect(css).toContain('--brand-font-family: Inter, sans-serif');
      expect(css).toContain('--brand-font-size-base: 14px');
      expect(css).toContain('--brand-line-height-normal: 1.5');
    });
  });

  describe('generateDocumentHeader', () => {
    it('should generate header with logo and company name', async () => {
      const brandingData = {
        logo: {
          url: 'https://example.com/logo.png',
          width: 100,
          height: 50,
          position: 'header' as const,
        },
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          name: 'Test Company',
        },
      };

      await brandingService.setBranding(testOrgId, brandingData);
      const branding = await brandingService.getBranding(testOrgId);
      const header = brandingService.generateDocumentHeader(branding!);

      expect(header).toContain('<div class="document-header">');
      expect(header).toContain('<img src="https://example.com/logo.png"');
      expect(header).toContain('width="100"');
      expect(header).toContain('height="50"');
      expect(header).toContain('<h1 class="company-name">Test Company</h1>');
    });

    it('should generate header without logo if not in header position', async () => {
      const brandingData = {
        logo: {
          url: 'https://example.com/logo.png',
          position: 'footer' as const,
        },
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          name: 'Test Company',
        },
      };

      await brandingService.setBranding(testOrgId, brandingData);
      const branding = await brandingService.getBranding(testOrgId);
      const header = brandingService.generateDocumentHeader(branding!);

      expect(header).toContain('<div class="document-header">');
      expect(header).not.toContain('<img src="https://example.com/logo.png"');
      expect(header).toContain('<h1 class="company-name">Test Company</h1>');
    });
  });

  describe('generateDocumentFooter', () => {
    it('should generate footer with contact information', async () => {
      const brandingData = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
        typography: {
          fontFamily: 'Inter, sans-serif',
          fontSize: {
            base: '14px',
            small: '12px',
            large: '16px',
            heading1: '24px',
            heading2: '20px',
            heading3: '18px',
          },
          lineHeight: {
            tight: '1.25',
            normal: '1.5',
            relaxed: '1.75',
          },
        },
        companyInfo: {
          address: '123 Test St, Test City',
          phone: '+1-555-0123',
          email: 'contact@test.com',
          website: 'https://test.com',
        },
      };

      await brandingService.setBranding(testOrgId, brandingData);
      const branding = await brandingService.getBranding(testOrgId);
      const footer = brandingService.generateDocumentFooter(branding!);

      expect(footer).toContain('<div class="document-footer">');
      expect(footer).toContain('<div class="contact-info">');
      expect(footer).toContain('123 Test St, Test City');
      expect(footer).toContain('+1-555-0123');
      expect(footer).toContain('contact@test.com');
      expect(footer).toContain('https://test.com');
    });
  });

  describe('validateColors', () => {
    it('should validate correct hex colors', () => {
      const colors = {
        primary: '#1B365D',
        secondary: '#FF8C42',
        accent: '#4A90E2',
        background: '#FFFFFF',
        text: '#000000',
        border: '#E5E5E5',
      };

      const validation = brandingService.validateColors(colors);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should reject invalid hex colors', () => {
      const colors = {
        primary: 'invalid-color',
        secondary: '#FF8C42',
        accent: '#4A90E2',
        background: '#FFFFFF',
        text: '#000000',
        border: '#E5E5E5',
      };

      const validation = brandingService.validateColors(colors);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Invalid hex color format for primary: invalid-color');
    });

    it('should reject missing required colors', () => {
      const colors = {
        primary: '#1B365D',
        secondary: '#FF8C42',
        // Missing other required colors
      };

      const validation = brandingService.validateColors(colors);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Missing required color: accent');
      expect(validation.errors).toContain('Missing required color: background');
      expect(validation.errors).toContain('Missing required color: text');
      expect(validation.errors).toContain('Missing required color: border');
    });
  });
});
