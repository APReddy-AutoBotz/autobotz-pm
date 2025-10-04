import { db } from '../lib/db.js';

const prisma = db;

export interface OrganizationBranding {
  id: string;
  orgId: string;
  logo?: {
    url: string;
    width?: number;
    height?: number;
    position: 'header' | 'footer' | 'watermark';
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    border: string;
  };
  typography: {
    fontFamily: string;
    headingFont?: string;
    fontSize: {
      base: string;
      small: string;
      large: string;
      heading1: string;
      heading2: string;
      heading3: string;
    };
    lineHeight: {
      tight: string;
      normal: string;
      relaxed: string;
    };
  };
  companyInfo: {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBrandingData {
  logo?: {
    url: string;
    width?: number;
    height?: number;
    position?: 'header' | 'footer' | 'watermark';
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    border: string;
  };
  typography: {
    fontFamily: string;
    headingFont?: string;
    fontSize: {
      base: string;
      small: string;
      large: string;
      heading1: string;
      heading2: string;
      heading3: string;
    };
    lineHeight: {
      tight: string;
      normal: string;
      relaxed: string;
    };
  };
  companyInfo: {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
  };
}

export interface UpdateBrandingData {
  logo?: {
    url?: string;
    width?: number;
    height?: number;
    position?: 'header' | 'footer' | 'watermark';
  };
  colors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    text?: string;
    border?: string;
  };
  typography?: {
    fontFamily?: string;
    headingFont?: string;
    fontSize?: {
      base?: string;
      small?: string;
      large?: string;
      heading1?: string;
      heading2?: string;
      heading3?: string;
    };
    lineHeight?: {
      tight?: string;
      normal?: string;
      relaxed?: string;
    };
  };
  companyInfo?: {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    website?: string;
  };
}

export class BrandingService {
  // Create or update organization branding
  async setBranding(
    orgId: string,
    data: CreateBrandingData
  ): Promise<OrganizationBranding> {
    // Check if branding already exists
    const existingBranding = await this.getBranding(orgId);

    if (existingBranding) {
      // Update existing branding
      return this.updateBranding(orgId, data);
    }

    // Create new branding entry using audit log as storage
    // Since we don't have a dedicated branding table, we'll store it as organization metadata
    const brandingData = {
      logo: data.logo,
      colors: data.colors,
      typography: data.typography,
      companyInfo: data.companyInfo,
    };

    // Store branding data in audit log for now (this could be moved to a dedicated table)
    await prisma.auditLog.create({
      data: {
        action: 'BRANDING_CREATED',
        entityType: 'Organization',
        entityId: orgId,
        changes: JSON.stringify(brandingData),
        userId: 'system', // System-generated entry
        orgId,
      },
    });

    return {
      id: `branding_${orgId}`,
      orgId,
      logo: brandingData.logo ? {
        ...brandingData.logo,
        position: brandingData.logo.position || 'header'
      } : undefined,
      colors: brandingData.colors,
      typography: brandingData.typography,
      companyInfo: brandingData.companyInfo,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  // Get organization branding
  async getBranding(orgId: string): Promise<OrganizationBranding | null> {
    // Get the latest branding configuration from audit logs
    const latestBranding = await prisma.auditLog.findFirst({
      where: {
        orgId,
        entityType: 'Organization',
        entityId: orgId,
        action: { in: ['BRANDING_CREATED', 'BRANDING_UPDATED'] },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!latestBranding || !latestBranding.changes) {
      return this.getDefaultBranding(orgId);
    }

    try {
      const brandingData = JSON.parse(latestBranding.changes);
      return {
        id: `branding_${orgId}`,
        orgId,
        ...brandingData,
        createdAt: latestBranding.createdAt,
        updatedAt: latestBranding.createdAt,
      };
    } catch (error) {
      console.error('Error parsing branding data:', error);
      return this.getDefaultBranding(orgId);
    }
  }

  // Update organization branding
  async updateBranding(
    orgId: string,
    data: UpdateBrandingData
  ): Promise<OrganizationBranding> {
    const currentBranding = await this.getBranding(orgId);
    
    if (!currentBranding) {
      throw new Error('Branding not found');
    }

    // Merge updates with current branding
    const updatedBranding = {
      logo: { ...currentBranding.logo, ...data.logo },
      colors: { ...currentBranding.colors, ...data.colors },
      typography: {
        ...currentBranding.typography,
        ...data.typography,
        fontSize: { ...currentBranding.typography.fontSize, ...data.typography?.fontSize },
        lineHeight: { ...currentBranding.typography.lineHeight, ...data.typography?.lineHeight },
      },
      companyInfo: { ...currentBranding.companyInfo, ...data.companyInfo },
    };

    // Store updated branding data
    await prisma.auditLog.create({
      data: {
        action: 'BRANDING_UPDATED',
        entityType: 'Organization',
        entityId: orgId,
        changes: JSON.stringify(updatedBranding),
        userId: 'system',
        orgId,
      },
    });

    return {
      id: `branding_${orgId}`,
      orgId,
      ...updatedBranding,
      createdAt: currentBranding.createdAt,
      updatedAt: new Date(),
    };
  }

  // Apply branding to template styling
  async applyBrandingToTemplate(
    orgId: string,
    templateStyling: any
  ): Promise<any> {
    const branding = await this.getBranding(orgId);
    
    if (!branding) {
      return templateStyling;
    }

    // Merge branding with template styling
    return {
      ...templateStyling,
      colors: {
        ...templateStyling.colors,
        ...branding.colors,
      },
      typography: {
        ...templateStyling.typography,
        ...branding.typography,
      },
      branding: {
        logo: branding.logo,
        companyName: branding.companyInfo.name,
        companyAddress: branding.companyInfo.address,
        companyPhone: branding.companyInfo.phone,
        companyEmail: branding.companyInfo.email,
        companyWebsite: branding.companyInfo.website,
      },
    };
  }

  // Generate CSS variables for branding
  generateCSSVariables(branding: OrganizationBranding): string {
    return `
      :root {
        --brand-primary: ${branding.colors.primary};
        --brand-secondary: ${branding.colors.secondary};
        --brand-accent: ${branding.colors.accent};
        --brand-background: ${branding.colors.background};
        --brand-text: ${branding.colors.text};
        --brand-border: ${branding.colors.border};
        
        --brand-font-family: ${branding.typography.fontFamily};
        --brand-heading-font: ${branding.typography.headingFont || branding.typography.fontFamily};
        
        --brand-font-size-base: ${branding.typography.fontSize.base};
        --brand-font-size-small: ${branding.typography.fontSize.small};
        --brand-font-size-large: ${branding.typography.fontSize.large};
        --brand-font-size-h1: ${branding.typography.fontSize.heading1};
        --brand-font-size-h2: ${branding.typography.fontSize.heading2};
        --brand-font-size-h3: ${branding.typography.fontSize.heading3};
        
        --brand-line-height-tight: ${branding.typography.lineHeight.tight};
        --brand-line-height-normal: ${branding.typography.lineHeight.normal};
        --brand-line-height-relaxed: ${branding.typography.lineHeight.relaxed};
      }
    `;
  }

  // Generate document header HTML with branding
  generateDocumentHeader(branding: OrganizationBranding): string {
    let header = '<div class="document-header">';
    
    if (branding.logo && branding.logo.position === 'header') {
      header += `
        <div class="logo">
          <img src="${branding.logo.url}" 
               ${branding.logo.width ? `width="${branding.logo.width}"` : ''}
               ${branding.logo.height ? `height="${branding.logo.height}"` : ''}
               alt="Company Logo" />
        </div>
      `;
    }
    
    if (branding.companyInfo.name) {
      header += `<h1 class="company-name">${branding.companyInfo.name}</h1>`;
    }
    
    header += '</div>';
    return header;
  }

  // Generate document footer HTML with branding
  generateDocumentFooter(branding: OrganizationBranding): string {
    let footer = '<div class="document-footer">';
    
    if (branding.logo && branding.logo.position === 'footer') {
      footer += `
        <div class="logo">
          <img src="${branding.logo.url}" 
               ${branding.logo.width ? `width="${branding.logo.width}"` : ''}
               ${branding.logo.height ? `height="${branding.logo.height}"` : ''}
               alt="Company Logo" />
        </div>
      `;
    }
    
    const contactInfo = [];
    if (branding.companyInfo.address) contactInfo.push(branding.companyInfo.address);
    if (branding.companyInfo.phone) contactInfo.push(branding.companyInfo.phone);
    if (branding.companyInfo.email) contactInfo.push(branding.companyInfo.email);
    if (branding.companyInfo.website) contactInfo.push(branding.companyInfo.website);
    
    if (contactInfo.length > 0) {
      footer += `<div class="contact-info">${contactInfo.join(' | ')}</div>`;
    }
    
    footer += '</div>';
    return footer;
  }

  // Validate branding colors
  validateColors(colors: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
    
    const requiredColors = ['primary', 'secondary', 'accent', 'background', 'text', 'border'];
    
    for (const colorName of requiredColors) {
      if (!colors[colorName]) {
        errors.push(`Missing required color: ${colorName}`);
      } else if (!hexColorRegex.test(colors[colorName])) {
        errors.push(`Invalid hex color format for ${colorName}: ${colors[colorName]}`);
      }
    }
    
    return { isValid: errors.length === 0, errors };
  }

  // Get default branding for organization
  private getDefaultBranding(orgId: string): OrganizationBranding {
    return {
      id: `branding_${orgId}`,
      orgId,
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
      companyInfo: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}

export const brandingService = new BrandingService();
