import { describe, it, expect } from 'vitest';
import {
  CreateBrandingSchema,
  UpdateBrandingSchema,
  ValidateColorsSchema,
  GenerateCSSSchema,
  ApplyBrandingSchema,
  ExportBrandingSchema,
  ColorPalettes,
  FontCombinations,
} from '../validation';

describe('Branding Validation Schemas', () => {
  describe('CreateBrandingSchema', () => {
    const validBrandingData = {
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
        headingFont: 'Inter, sans-serif',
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
        address: '123 Test St',
        phone: '+1-555-0123',
        email: 'contact@test.com',
        website: 'https://test.com',
      },
    };

    it('should accept valid branding data', () => {
      expect(() => CreateBrandingSchema.parse(validBrandingData)).not.toThrow();
    });

    it('should require colors', () => {
      const invalidData = { ...validBrandingData };
      delete invalidData.colors;
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should require typography', () => {
      const invalidData = { ...validBrandingData };
      delete invalidData.typography;
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate hex colors', () => {
      const invalidData = {
        ...validBrandingData,
        colors: {
          ...validBrandingData.colors,
          primary: 'invalid-color',
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate logo URL', () => {
      const invalidData = {
        ...validBrandingData,
        logo: {
          ...validBrandingData.logo,
          url: 'invalid-url',
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate email format', () => {
      const invalidData = {
        ...validBrandingData,
        companyInfo: {
          ...validBrandingData.companyInfo,
          email: 'invalid-email',
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate website URL', () => {
      const invalidData = {
        ...validBrandingData,
        companyInfo: {
          ...validBrandingData.companyInfo,
          website: 'invalid-url',
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate font size format', () => {
      const invalidData = {
        ...validBrandingData,
        typography: {
          ...validBrandingData.typography,
          fontSize: {
            ...validBrandingData.typography.fontSize,
            base: '14', // Missing 'px'
          },
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should validate line height format', () => {
      const invalidData = {
        ...validBrandingData,
        typography: {
          ...validBrandingData.typography,
          lineHeight: {
            ...validBrandingData.typography.lineHeight,
            normal: 'invalid', // Should be a number
          },
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should accept valid logo positions', () => {
      const positions = ['header', 'footer', 'watermark'];
      
      positions.forEach(position => {
        const validData = {
          ...validBrandingData,
          logo: {
            ...validBrandingData.logo,
            position,
          },
        };
        expect(() => CreateBrandingSchema.parse(validData)).not.toThrow();
      });
    });

    it('should reject invalid logo positions', () => {
      const invalidData = {
        ...validBrandingData,
        logo: {
          ...validBrandingData.logo,
          position: 'invalid-position',
        },
      };
      expect(() => CreateBrandingSchema.parse(invalidData)).toThrow();
    });

    it('should make logo optional', () => {
      const dataWithoutLogo = { ...validBrandingData };
      delete dataWithoutLogo.logo;
      expect(() => CreateBrandingSchema.parse(dataWithoutLogo)).not.toThrow();
    });

    it('should make company info fields optional', () => {
      const dataWithMinimalCompanyInfo = {
        ...validBrandingData,
        companyInfo: {},
      };
      expect(() => CreateBrandingSchema.parse(dataWithMinimalCompanyInfo)).not.toThrow();
    });
  });

  describe('UpdateBrandingSchema', () => {
    it('should accept partial updates', () => {
      const partialUpdate = {
        colors: {
          primary: '#FF0000',
        },
      };
      expect(() => UpdateBrandingSchema.parse(partialUpdate)).not.toThrow();
    });

    it('should accept typography updates', () => {
      const typographyUpdate = {
        typography: {
          fontFamily: 'Arial, sans-serif',
          fontSize: {
            base: '16px',
          },
        },
      };
      expect(() => UpdateBrandingSchema.parse(typographyUpdate)).not.toThrow();
    });

    it('should accept company info updates', () => {
      const companyInfoUpdate = {
        companyInfo: {
          name: 'Updated Company',
          email: 'updated@test.com',
        },
      };
      expect(() => UpdateBrandingSchema.parse(companyInfoUpdate)).not.toThrow();
    });

    it('should validate partial color updates', () => {
      const invalidColorUpdate = {
        colors: {
          primary: 'invalid-color',
        },
      };
      expect(() => UpdateBrandingSchema.parse(invalidColorUpdate)).toThrow();
    });

    it('should accept empty updates', () => {
      const emptyUpdate = {};
      expect(() => UpdateBrandingSchema.parse(emptyUpdate)).not.toThrow();
    });
  });

  describe('ValidateColorsSchema', () => {
    it('should accept valid colors object', () => {
      const validColors = {
        colors: {
          primary: '#1B365D',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
      };
      expect(() => ValidateColorsSchema.parse(validColors)).not.toThrow();
    });

    it('should require colors object', () => {
      const invalidData = {};
      expect(() => ValidateColorsSchema.parse(invalidData)).toThrow();
    });

    it('should validate individual color formats', () => {
      const invalidColors = {
        colors: {
          primary: 'invalid-color',
          secondary: '#FF8C42',
          accent: '#4A90E2',
          background: '#FFFFFF',
          text: '#000000',
          border: '#E5E5E5',
        },
      };
      expect(() => ValidateColorsSchema.parse(invalidColors)).toThrow();
    });
  });

  describe('GenerateCSSSchema', () => {
    it('should accept valid CSS generation options', () => {
      const validOptions = {
        format: 'css',
        includeVariables: true,
        includeClasses: false,
      };
      expect(() => GenerateCSSSchema.parse(validOptions)).not.toThrow();
    });

    it('should use default values', () => {
      const emptyOptions = {};
      const parsed = GenerateCSSSchema.parse(emptyOptions);
      expect(parsed.format).toBe('css');
      expect(parsed.includeVariables).toBe(true);
      expect(parsed.includeClasses).toBe(false);
    });

    it('should accept valid formats', () => {
      const formats = ['css', 'scss', 'less'];
      
      formats.forEach(format => {
        const options = { format };
        expect(() => GenerateCSSSchema.parse(options)).not.toThrow();
      });
    });

    it('should reject invalid formats', () => {
      const invalidOptions = {
        format: 'invalid-format',
      };
      expect(() => GenerateCSSSchema.parse(invalidOptions)).toThrow();
    });
  });

  describe('ApplyBrandingSchema', () => {
    it('should accept valid branding application options', () => {
      const validOptions = {
        templateStyling: {
          colors: { primary: '#000000' },
          typography: { fontFamily: 'Times, serif' },
        },
        includeLogo: true,
        includeCompanyInfo: true,
        logoPosition: 'header',
      };
      expect(() => ApplyBrandingSchema.parse(validOptions)).not.toThrow();
    });

    it('should require templateStyling', () => {
      const invalidOptions = {
        includeLogo: true,
      };
      expect(() => ApplyBrandingSchema.parse(invalidOptions)).toThrow();
    });

    it('should use default values', () => {
      const minimalOptions = {
        templateStyling: {},
      };
      const parsed = ApplyBrandingSchema.parse(minimalOptions);
      expect(parsed.includeLogo).toBe(true);
      expect(parsed.includeCompanyInfo).toBe(true);
    });

    it('should accept valid logo positions', () => {
      const positions = ['header', 'footer', 'watermark'];
      
      positions.forEach(logoPosition => {
        const options = {
          templateStyling: {},
          logoPosition,
        };
        expect(() => ApplyBrandingSchema.parse(options)).not.toThrow();
      });
    });
  });

  describe('ExportBrandingSchema', () => {
    it('should accept valid export options', () => {
      const validOptions = {
        format: 'json',
        includeDefaults: false,
      };
      expect(() => ExportBrandingSchema.parse(validOptions)).not.toThrow();
    });

    it('should use default values', () => {
      const emptyOptions = {};
      const parsed = ExportBrandingSchema.parse(emptyOptions);
      expect(parsed.format).toBe('json');
      expect(parsed.includeDefaults).toBe(false);
    });

    it('should accept valid export formats', () => {
      const formats = ['json', 'css', 'scss'];
      
      formats.forEach(format => {
        const options = { format };
        expect(() => ExportBrandingSchema.parse(options)).not.toThrow();
      });
    });

    it('should reject invalid export formats', () => {
      const invalidOptions = {
        format: 'invalid-format',
      };
      expect(() => ExportBrandingSchema.parse(invalidOptions)).toThrow();
    });
  });

  describe('ColorPalettes', () => {
    it('should contain predefined color palettes', () => {
      expect(ColorPalettes.autobotz).toBeDefined();
      expect(ColorPalettes.professional).toBeDefined();
      expect(ColorPalettes.modern).toBeDefined();
      expect(ColorPalettes.corporate).toBeDefined();
      expect(ColorPalettes.minimal).toBeDefined();
    });

    it('should have valid color formats in palettes', () => {
      Object.values(ColorPalettes).forEach(palette => {
        Object.values(palette.colors).forEach(color => {
          expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
        });
      });
    });

    it('should have all required colors in each palette', () => {
      const requiredColors = ['primary', 'secondary', 'accent', 'background', 'text', 'border'];
      
      Object.values(ColorPalettes).forEach(palette => {
        requiredColors.forEach(colorName => {
          expect(palette.colors[colorName]).toBeDefined();
        });
      });
    });
  });

  describe('FontCombinations', () => {
    it('should contain predefined font combinations', () => {
      expect(FontCombinations.inter).toBeDefined();
      expect(FontCombinations.roboto).toBeDefined();
      expect(FontCombinations.openSans).toBeDefined();
      expect(FontCombinations.lato).toBeDefined();
      expect(FontCombinations.montserrat).toBeDefined();
      expect(FontCombinations.playfair).toBeDefined();
    });

    it('should have required font properties', () => {
      Object.values(FontCombinations).forEach(fontCombo => {
        expect(fontCombo.name).toBeDefined();
        expect(fontCombo.fontFamily).toBeDefined();
        expect(fontCombo.headingFont).toBeDefined();
      });
    });

    it('should have valid font family formats', () => {
      Object.values(FontCombinations).forEach(fontCombo => {
        expect(fontCombo.fontFamily).toContain(',');
        expect(fontCombo.headingFont).toContain(',');
      });
    });
  });
});
