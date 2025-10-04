import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import brandingRoutes from '../routes';

const app = express();
app.use(express.json());

const prisma = new PrismaClient();

describe('Branding Routes', () => {
  let testOrgId: string;
  let testUserId: string;

  beforeEach(async () => {
    // Create test organization
    const org = await prisma.organization.create({
      data: {
        name: 'Test Organization',
      },
    });
    testOrgId = org.id;

    // Create test user
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashed_password',
        name: 'Test User',
        orgId: testOrgId,
      },
    });
    testUserId = user.id;

    // Mock middleware
    app.use((req, res, next) => {
      req.user = {
        userId: testUserId,
        orgId: testOrgId,
        email: 'test@example.com',
        role: 'ADMIN',
      };
      next();
    });
  });

  afterEach(async () => {
    // Clean up test data
    await prisma.auditLog.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.user.deleteMany({
      where: { orgId: testOrgId },
    });
    await prisma.organization.delete({
      where: { id: testOrgId },
    });
  });

  app.use('/branding', brandingRoutes);

  describe('GET /branding', () => {
    it('should return default branding for new organization', async () => {
      const response = await request(app)
        .get('/branding')
        .expect(200);

      expect(response.body).toMatchObject({
        orgId: testOrgId,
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
        },
      });
    });
  });

  describe('POST /branding', () => {
    it('should create new branding', async () => {
      const brandingData = {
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
          email: 'contact@test.com',
        },
      };

      const response = await request(app)
        .post('/branding')
        .send(brandingData)
        .expect(201);

      expect(response.body).toMatchObject({
        orgId: testOrgId,
        colors: brandingData.colors,
        typography: brandingData.typography,
        companyInfo: brandingData.companyInfo,
      });
    });

    it('should return 400 for invalid colors', async () => {
      const invalidBrandingData = {
        colors: {
          primary: 'invalid-color',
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
        companyInfo: {},
      };

      const response = await request(app)
        .post('/branding')
        .send(invalidBrandingData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_COLORS');
      expect(response.body.error.details).toContain('Invalid hex color format for primary: invalid-color');
    });
  });

  describe('PUT /branding', () => {
    beforeEach(async () => {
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

      await request(app)
        .post('/branding')
        .send(initialBranding);
    });

    it('should update branding partially', async () => {
      const updateData = {
        colors: {
          primary: '#FF0000',
          secondary: '#00FF00',
        },
        companyInfo: {
          name: 'Updated Company',
          email: 'updated@test.com',
        },
      };

      const response = await request(app)
        .put('/branding')
        .send(updateData)
        .expect(200);

      expect(response.body.colors.primary).toBe('#FF0000');
      expect(response.body.colors.secondary).toBe('#00FF00');
      expect(response.body.colors.accent).toBe('#4A90E2'); // Should remain unchanged
      expect(response.body.companyInfo.name).toBe('Updated Company');
      expect(response.body.companyInfo.email).toBe('updated@test.com');
    });

    it('should return 400 for invalid color updates', async () => {
      const invalidUpdateData = {
        colors: {
          primary: 'invalid-color',
        },
      };

      const response = await request(app)
        .put('/branding')
        .send(invalidUpdateData)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_COLORS');
    });
  });

  describe('POST /branding/validate-colors', () => {
    it('should validate correct colors', async () => {
      const colors = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
      };

      const response = await request(app)
        .post('/branding/validate-colors')
        .send(colors)
        .expect(200);

      expect(response.body.isValid).toBe(true);
      expect(response.body.errors).toHaveLength(0);
    });

    it('should return validation errors for invalid colors', async () => {
      const colors = {
        colors: {
          primary: 'invalid-color',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
      };

      const response = await request(app)
        .post('/branding/validate-colors')
        .send(colors)
        .expect(200);

      expect(response.body.isValid).toBe(false);
      expect(response.body.errors).toContain('Invalid hex color format for primary: invalid-color');
    });
  });

  describe('GET /branding/css', () => {
    it('should generate CSS variables', async () => {
      const response = await request(app)
        .get('/branding/css')
        .expect(200);

      expect(response.headers['content-type']).toBe('text/css; charset=utf-8');
      expect(response.text).toContain(':root {');
      expect(response.text).toContain('--brand-primary: #1B365D');
      expect(response.text).toContain('--brand-font-family: Inter, sans-serif');
    });
  });

  describe('POST /branding/apply-to-template', () => {
    it('should apply branding to template styling', async () => {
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

      const response = await request(app)
        .post('/branding/apply-to-template')
        .send({ templateStyling })
        .expect(200);

      expect(response.body.applied).toBe(true);
      expect(response.body.styling.colors.primary).toBe('#1B365D'); // Should use branding color
      expect(response.body.styling.typography.fontFamily).toBe('Inter, sans-serif'); // Should use branding font
      expect(response.body.styling.theme).toBe('default'); // Should preserve original properties
    });
  });

  describe('GET /branding/header', () => {
    it('should generate document header HTML', async () => {
      // Create branding with logo and company info
      const brandingData = {
        logo: {
          url: 'https://example.com/logo.png',
          width: 100,
          height: 50,
          position: 'header',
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

      await request(app)
        .post('/branding')
        .send(brandingData);

      const response = await request(app)
        .get('/branding/header')
        .expect(200);

      expect(response.body.html).toContain('<div class="document-header">');
      expect(response.body.html).toContain('<img src="https://example.com/logo.png"');
      expect(response.body.html).toContain('<h1 class="company-name">Test Company</h1>');
      expect(response.body.css).toContain('--brand-primary: #1B365D');
    });
  });

  describe('GET /branding/footer', () => {
    it('should generate document footer HTML', async () => {
      // Create branding with company info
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
          address: '123 Test St',
          phone: '+1-555-0123',
          email: 'contact@test.com',
        },
      };

      await request(app)
        .post('/branding')
        .send(brandingData);

      const response = await request(app)
        .get('/branding/footer')
        .expect(200);

      expect(response.body.html).toContain('<div class="document-footer">');
      expect(response.body.html).toContain('123 Test St');
      expect(response.body.html).toContain('+1-555-0123');
      expect(response.body.html).toContain('contact@test.com');
    });
  });

  describe('GET /branding/palettes', () => {
    it('should return predefined color palettes', async () => {
      const response = await request(app)
        .get('/branding/palettes')
        .expect(200);

      expect(response.body.palettes).toBeDefined();
      expect(response.body.palettes.autobotz).toBeDefined();
      expect(response.body.palettes.professional).toBeDefined();
      expect(response.body.palettes.autobotz.colors.primary).toBe('#1B365D');
    });
  });

  describe('GET /branding/fonts', () => {
    it('should return predefined font combinations', async () => {
      const response = await request(app)
        .get('/branding/fonts')
        .expect(200);

      expect(response.body.fonts).toBeDefined();
      expect(response.body.fonts.inter).toBeDefined();
      expect(response.body.fonts.roboto).toBeDefined();
      expect(response.body.fonts.inter.fontFamily).toBe('Inter, sans-serif');
    });
  });

  describe('GET /branding/export', () => {
    it('should export branding as JSON by default', async () => {
      const response = await request(app)
        .get('/branding/export')
        .expect(200);

      expect(response.headers['content-type']).toContain('application/json');
      expect(response.headers['content-disposition']).toContain(`branding-${testOrgId}.json`);
      expect(response.body.colors).toBeDefined();
      expect(response.body.typography).toBeDefined();
    });

    it('should export branding as CSS', async () => {
      const response = await request(app)
        .get('/branding/export?format=css')
        .expect(200);

      expect(response.headers['content-type']).toBe('text/css; charset=utf-8');
      expect(response.headers['content-disposition']).toContain(`branding-${testOrgId}.css`);
      expect(response.text).toContain(':root {');
      expect(response.text).toContain('--brand-primary:');
    });

    it('should export branding as SCSS', async () => {
      const response = await request(app)
        .get('/branding/export?format=scss')
        .expect(200);

      expect(response.headers['content-type']).toBe('text/scss; charset=utf-8');
      expect(response.headers['content-disposition']).toContain(`branding-${testOrgId}.scss`);
      expect(response.text).toContain('$brand-primary:');
    });
  });
});
