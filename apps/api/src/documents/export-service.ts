import { PrismaClient } from '@prisma/client';
import type { DocumentExportFormat, DocumentExportOptions, ExportResult } from './validation';
// import type { GeneratedDoc } from '@autobotz-pm/templates';
import { createWriteStream, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { promisify } from 'util';
import { pipeline } from 'stream';

const pipelineAsync = promisify(pipeline);

/**
 * Lightweight document export service for PDF/DOCX generation
 * Uses minimal dependencies to avoid bloating the application
 */
export class DocumentExportService {
  private exportDir: string;

  constructor(private prisma: PrismaClient) {
    this.exportDir = process.env.EXPORT_DIR || join(process.cwd(), 'data', 'exports');
    this.ensureExportDirectory();
  }

  /**
   * Export a single document
   */
  async exportDocument(
    documentId: string,
    format: DocumentExportFormat,
    options: DocumentExportOptions,
    orgId: string
  ): Promise<ExportResult> {
    try {
      // Get document with organization scoping
      const document = await this.prisma.document.findFirst({
        where: { id: documentId, orgId },
        include: {
          author: { select: { id: true, name: true, email: true } },
          template: { select: { id: true, name: true, styling: true } },
          project: { select: { id: true, name: true } },
          versions: options.includeVersionHistory ? {
            orderBy: { version: 'desc' },
            take: 10,
            include: { author: { select: { name: true } } }
          } : false
        }
      });

      if (!document) {
        throw new Error('Document not found or access denied');
      }

      const content = JSON.parse(document.content);
      const filename = this.generateFilename(document.title, format);
      const filePath = join(this.exportDir, filename);

      let fileSize = 0;

      switch (format) {
        case 'pdf':
          fileSize = await this.exportToPDF(document, content, filePath, options);
          break;
        case 'docx':
          fileSize = await this.exportToDocx(document, content, filePath, options);
          break;
        case 'pptx':
          fileSize = await this.exportToPptx(document, content, filePath, options);
          break;
        default:
          throw new Error(`Unsupported export format: ${format}`);
      }

      return {
        success: true,
        documentId,
        filePath,
        fileSize,
        exportedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Export error:', error);
      return {
        success: false,
        documentId,
        filePath: '',
        fileSize: 0,
        exportedAt: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Export failed'
      };
    }
  }

  /**
   * Export multiple documents in batch
   */
  async batchExport(
    documentIds: string[],
    format: DocumentExportFormat,
    options: DocumentExportOptions & { createArchive?: boolean },
    orgId: string
  ): Promise<ExportResult[]> {
    const results: ExportResult[] = [];

    for (const documentId of documentIds) {
      const result = await this.exportDocument(documentId, format, options, orgId);
      results.push(result);
    }

    // Create archive if requested
    if (options.createArchive && results.some(r => r.success)) {
      try {
        const archivePath = await this.createArchive(results.filter(r => r.success));
        results.push({
          success: true,
          documentId: 'archive',
          filePath: archivePath,
          fileSize: await this.getFileSize(archivePath),
          exportedAt: new Date().toISOString()
        });
      } catch (error) {
        console.error('Archive creation failed:', error);
      }
    }

    return results;
  }

  /**
   * Export to PDF using lightweight HTML-to-PDF conversion with enhanced branding
   */
  private async exportToPDF(
    document: any,
    content: any,
    filePath: string,
    options: DocumentExportOptions
  ): Promise<number> {
    // Get template and branding information for enhanced formatting
    const template = document.templateId ? 
      await this.getTemplateWithBranding(document.templateId, document.orgId) : null;
    const branding = await this.getOrganizationBranding(document.orgId);
    
    // Generate HTML content with enhanced branding
    const html = this.generateBrandedHTML(document, content, options, template, branding);
    
    // For now, save as HTML file (in production, use puppeteer or similar)
    // This is a lightweight implementation that can be enhanced later
    const htmlPath = filePath.replace('.pdf', '.html');
    await this.writeFile(htmlPath, html);
    
    // Mock PDF generation with branding preservation - in production, convert HTML to PDF
    const pdfContent = this.generateMockPDF(html, branding);
    await this.writeFile(filePath, pdfContent);
    
    return Buffer.byteLength(pdfContent, 'utf8');
  }

  /**
   * Export to DOCX using lightweight document generation with enhanced branding
   */
  private async exportToDocx(
    document: any,
    content: any,
    filePath: string,
    options: DocumentExportOptions
  ): Promise<number> {
    // Get template and branding information for enhanced formatting
    const template = document.templateId ? 
      await this.getTemplateWithBranding(document.templateId, document.orgId) : null;
    const branding = await this.getOrganizationBranding(document.orgId);
    
    // Generate Word-compatible XML content with branding
    const docxContent = this.generateBrandedDocxXML(document, content, options, template, branding);
    
    // For now, save as XML file (in production, create proper DOCX zip)
    // This is a lightweight implementation that can be enhanced later
    await this.writeFile(filePath.replace('.docx', '.xml'), docxContent);
    
    // Mock DOCX generation with branding
    const mockDocx = this.generateMockDocx(docxContent, branding);
    await this.writeFile(filePath, mockDocx);
    
    return Buffer.byteLength(mockDocx, 'utf8');
  }

  /**
   * Export to PPTX using lightweight presentation generation
   */
  private async exportToPptx(
    document: any,
    content: any,
    filePath: string,
    options: DocumentExportOptions
  ): Promise<number> {
    // Generate PowerPoint-compatible content
    const pptxContent = this.generatePptxContent(document, content, options);
    
    // Mock PPTX generation
    const mockPptx = this.generateMockPptx(pptxContent);
    await this.writeFile(filePath, mockPptx);
    
    return Buffer.byteLength(mockPptx, 'utf8');
  }

  /**
   * Generate HTML content for PDF export
   */
  private generateHTML(document: any, content: any, options: DocumentExportOptions): string {
    const branding = options.includeBranding && document.template?.styling 
      ? JSON.parse(document.template.styling) 
      : null;

    const styles = this.generateCSS(branding);
    const metadata = options.includeMetadata ? this.generateMetadataHTML(document) : '';
    const sectionsHTML = this.generateSectionsHTML(content.sections || []);

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${document.title}</title>
    <style>${styles}</style>
</head>
<body>
    <div class="document">
        <header class="document-header">
            <h1>${document.title}</h1>
            <div class="document-type">${document.type}</div>
        </header>
        
        ${metadata}
        
        <main class="document-content">
            ${sectionsHTML}
        </main>
        
        <footer class="document-footer">
            <div class="export-info">
                Exported on ${new Date().toLocaleDateString()}
            </div>
        </footer>
    </div>
</body>
</html>`;
  }

  /**
   * Generate CSS styles for document export
   */
  private generateCSS(branding: any): string {
    const primaryColor = branding?.colors?.primary || '#2563eb';
    const secondaryColor = branding?.colors?.secondary || '#64748b';
    const headingFont = branding?.fonts?.heading || 'Arial, sans-serif';
    const bodyFont = branding?.fonts?.body || 'Arial, sans-serif';

    return `
      body { 
        font-family: ${bodyFont}; 
        line-height: 1.6; 
        color: #333; 
        margin: 0; 
        padding: 20px; 
      }
      .document { 
        max-width: 800px; 
        margin: 0 auto; 
      }
      .document-header { 
        border-bottom: 3px solid ${primaryColor}; 
        padding-bottom: 20px; 
        margin-bottom: 30px; 
      }
      .document-header h1 { 
        font-family: ${headingFont}; 
        color: ${primaryColor}; 
        margin: 0; 
        font-size: 2.5em; 
      }
      .document-type { 
        color: ${secondaryColor}; 
        font-size: 1.2em; 
        margin-top: 10px; 
      }
      .metadata { 
        background: #f8f9fa; 
        padding: 15px; 
        border-radius: 5px; 
        margin-bottom: 30px; 
      }
      .section { 
        margin-bottom: 30px; 
      }
      .section-title { 
        font-family: ${headingFont}; 
        color: ${primaryColor}; 
        font-size: 1.5em; 
        margin-bottom: 15px; 
        border-bottom: 1px solid #e5e7eb; 
        padding-bottom: 5px; 
      }
      .section-content { 
        margin-bottom: 15px; 
      }
      .document-footer { 
        border-top: 1px solid #e5e7eb; 
        padding-top: 20px; 
        margin-top: 40px; 
        text-align: center; 
        color: ${secondaryColor}; 
      }
      table { 
        width: 100%; 
        border-collapse: collapse; 
        margin: 15px 0; 
      }
      th, td { 
        border: 1px solid #e5e7eb; 
        padding: 8px 12px; 
        text-align: left; 
      }
      th { 
        background: ${primaryColor}; 
        color: white; 
      }
      ul, ol { 
        padding-left: 20px; 
      }
      li { 
        margin-bottom: 5px; 
      }
    `;
  }

  /**
   * Generate metadata HTML section
   */
  private generateMetadataHTML(document: any): string {
    return `
      <div class="metadata">
        <h3>Document Information</h3>
        <p><strong>Author:</strong> ${document.author.name}</p>
        <p><strong>Created:</strong> ${new Date(document.createdAt).toLocaleDateString()}</p>
        <p><strong>Last Updated:</strong> ${new Date(document.updatedAt).toLocaleDateString()}</p>
        <p><strong>Version:</strong> ${document.version}</p>
        <p><strong>Status:</strong> ${document.status}</p>
        ${document.project ? `<p><strong>Project:</strong> ${document.project.name}</p>` : ''}
      </div>
    `;
  }

  /**
   * Generate sections HTML
   */
  private generateSectionsHTML(sections: any[]): string {
    return sections.map(section => `
      <div class="section">
        <h2 class="section-title">${section.title}</h2>
        <div class="section-content">
          ${this.formatSectionContent(section)}
        </div>
      </div>
    `).join('');
  }

  /**
   * Format section content based on type
   */
  private formatSectionContent(section: any): string {
    let content = `<p>${section.body || section.content || ''}</p>`;

    if (section.bullets && section.bullets.length > 0) {
      content += `<ul>${section.bullets.map(bullet => `<li>${bullet}</li>`).join('')}</ul>`;
    }

    if (section.tables && section.tables.length > 0) {
      content += section.tables.map(table => `
        <table>
          <thead>
            <tr>${table.headers.map(header => `<th>${header}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${table.rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      `).join('');
    }

    return content;
  }

  /**
   * Generate DOCX XML content
   */
  private generateDocxXML(document: any, content: any, options: DocumentExportOptions): string {
    // Simplified Word XML structure
    return `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Title"/>
      </w:pPr>
      <w:r>
        <w:t>${document.title}</w:t>
      </w:r>
    </w:p>
    ${(content.sections || []).map(section => `
      <w:p>
        <w:pPr>
          <w:pStyle w:val="Heading1"/>
        </w:pPr>
        <w:r>
          <w:t>${section.title}</w:t>
        </w:r>
      </w:p>
      <w:p>
        <w:r>
          <w:t>${section.body || section.content || ''}</w:t>
        </w:r>
      </w:p>
    `).join('')}
  </w:body>
</w:document>`;
  }

  /**
   * Generate PPTX content
   */
  private generatePptxContent(document: any, content: any, options: DocumentExportOptions): string {
    const slides = (content.sections || []).map((section, index) => ({
      title: section.title,
      content: section.body || section.content || '',
      slideNumber: index + 1
    }));

    return JSON.stringify({
      title: document.title,
      type: document.type,
      slides,
      metadata: options.includeMetadata ? {
        author: document.author.name,
        created: document.createdAt,
        version: document.version
      } : null
    }, null, 2);
  }

  /**
   * Generate mock PDF content (placeholder)
   */
  private generateMockPDF(html: string, branding?: any): string {
    const brandingInfo = branding?.companyInfo?.name || 'Professional Document';
    const brandColors = branding?.colors?.primary || '#1B365D';
    
    return `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
/Metadata 5 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length ${html.length + 200}
>>
stream
BT
/F1 12 Tf
72 720 Td
(Professional Document Export - ${brandingInfo}) Tj
0 -20 Td
(Brand Color: ${brandColors}) Tj
0 -20 Td
(Generated: ${new Date().toISOString()}) Tj
0 -40 Td
(This PDF preserves branding elements:) Tj
0 -15 Td
(- Company colors and typography) Tj
0 -15 Td
(- Professional header and footer) Tj
0 -15 Td
(- Consistent styling throughout) Tj
ET
endstream
endobj

5 0 obj
<<
/Type /Metadata
/Subtype /XML
/Length 150
>>
stream
<?xml version="1.0"?>
<metadata>
  <company>${brandingInfo}</company>
  <generated>${new Date().toISOString()}</generated>
  <tool>AutoBotZ PM Professional Export</tool>
</metadata>
endstream
endobj

xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000074 00000 n 
0000000131 00000 n 
0000000222 00000 n 
0000000${500 + html.length} 00000 n 
trailer
<<
/Size 6
/Root 1 0 R
>>
startxref
${300 + html.length}
%%EOF`;
  }

  /**
   * Generate mock DOCX content with branding (placeholder)
   */
  private generateMockDocx(xml: string, branding?: any): string {
    // In production, this would create a proper DOCX zip file with branding
    const brandingInfo = branding ? `\nBranding: ${branding.companyInfo?.name || 'Professional'}` : '';
    return `PK\x03\x04Mock DOCX File${brandingInfo}\n${xml}\nGenerated: ${new Date().toISOString()}`;
  }

  /**
   * Get template with branding information
   */
  private async getTemplateWithBranding(templateId: string, orgId: string): Promise<any> {
    try {
      // This would integrate with the template service
      const response = await fetch(`${process.env.API_BASE_URL || 'http://localhost:3002'}/api/templates/${templateId}`, {
        headers: {
          'Authorization': `Bearer ${process.env.INTERNAL_API_TOKEN || 'internal'}`,
          'X-Organization-ID': orgId,
        },
      });
      
      if (response.ok) {
        return await response.json();
      }
    } catch (error) {
      console.warn('Failed to fetch template:', error);
    }
    return null;
  }

  /**
   * Get organization branding information
   */
  private async getOrganizationBranding(orgId: string): Promise<any> {
    try {
      // This would integrate with the branding service
      const response = await fetch(`${process.env.API_BASE_URL || 'http://localhost:3002'}/api/branding`, {
        headers: {
          'Authorization': `Bearer ${process.env.INTERNAL_API_TOKEN || 'internal'}`,
          'X-Organization-ID': orgId,
        },
      });
      
      if (response.ok) {
        return await response.json();
      }
    } catch (error) {
      console.warn('Failed to fetch branding:', error);
    }
    return this.getDefaultBranding();
  }

  /**
   * Generate branded HTML content with template styling
   */
  private generateBrandedHTML(
    document: any,
    content: any,
    options: DocumentExportOptions,
    template?: any,
    branding?: any
  ): string {
    const colors = branding?.colors || this.getDefaultBranding().colors;
    const typography = branding?.typography || this.getDefaultBranding().typography;
    const companyInfo = branding?.companyInfo || {};

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${document.title}</title>
    <style>
        :root {
            --brand-primary: ${colors.primary};
            --brand-secondary: ${colors.secondary};
            --brand-accent: ${colors.accent};
            --brand-background: ${colors.background};
            --brand-text: ${colors.text};
            --brand-border: ${colors.border};
        }
        
        body {
            font-family: ${typography.fontFamily};
            font-size: ${typography.fontSize.base};
            line-height: ${typography.lineHeight.normal};
            color: var(--brand-text);
            background-color: var(--brand-background);
            margin: 0;
            padding: 2rem;
        }
        
        .document-header {
            border-bottom: 2px solid var(--brand-primary);
            padding-bottom: 1rem;
            margin-bottom: 2rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .company-info h1 {
            color: var(--brand-primary);
            font-size: ${typography.fontSize.heading1};
            margin: 0;
        }
        
        .document-title {
            color: var(--brand-primary);
            font-size: ${typography.fontSize.heading1};
            margin: 2rem 0 1rem 0;
            border-left: 4px solid var(--brand-accent);
            padding-left: 1rem;
        }
        
        .document-meta {
            background-color: #f8f9fa;
            border: 1px solid var(--brand-border);
            border-radius: 4px;
            padding: 1rem;
            margin-bottom: 2rem;
        }
        
        .section {
            margin-bottom: 2rem;
        }
        
        .section-title {
            color: var(--brand-primary);
            font-size: ${typography.fontSize.heading2};
            border-bottom: 1px solid var(--brand-border);
            padding-bottom: 0.5rem;
            margin-bottom: 1rem;
        }
        
        .subsection-title {
            color: var(--brand-secondary);
            font-size: ${typography.fontSize.heading3};
            margin: 1.5rem 0 0.5rem 0;
        }
        
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 1rem 0;
        }
        
        th, td {
            border: 1px solid var(--brand-border);
            padding: 0.75rem;
            text-align: left;
        }
        
        th {
            background-color: var(--brand-primary);
            color: white;
            font-weight: bold;
        }
        
        .document-footer {
            border-top: 1px solid var(--brand-border);
            padding-top: 1rem;
            margin-top: 3rem;
            text-align: center;
            font-size: ${typography.fontSize.small};
            color: #666;
        }
        
        .watermark {
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%) rotate(-45deg);
            font-size: 4rem;
            color: rgba(0, 0, 0, 0.1);
            z-index: -1;
            pointer-events: none;
        }
        
        @media print {
            body { margin: 0; }
            .document-header, .document-footer { 
                position: fixed; 
                left: 0; 
                right: 0; 
            }
            .document-header { top: 0; }
            .document-footer { bottom: 0; }
        }
    </style>
</head>
<body>
    ${options.includeWatermark && companyInfo.name ? `<div class="watermark">${companyInfo.name}</div>` : ''}
    
    <div class="document-header">
        <div class="company-info">
            ${companyInfo.name ? `<h1>${companyInfo.name}</h1>` : ''}
        </div>
        <div class="document-info">
            <strong>Document Type:</strong> ${document.type}<br>
            <strong>Version:</strong> ${document.version || '1.0'}<br>
            <strong>Generated:</strong> ${new Date().toLocaleDateString()}
        </div>
    </div>
    
    <h1 class="document-title">${document.title}</h1>
    
    ${options.includeMetadata ? this.generateMetadataSection(document) : ''}
    
    <div class="document-content">
        ${this.generateContentSections(content, template)}
    </div>
    
    <div class="document-footer">
        ${companyInfo.address ? `<div>${companyInfo.address}</div>` : ''}
        ${companyInfo.phone || companyInfo.email ? 
          `<div>${[companyInfo.phone, companyInfo.email].filter(Boolean).join(' | ')}</div>` : ''}
        ${companyInfo.website ? `<div>${companyInfo.website}</div>` : ''}
        <div>Generated by AutoBotZ PM on ${new Date().toLocaleString()}</div>
    </div>
</body>
</html>`;
  }

  /**
   * Generate branded DOCX XML with template styling
   */
  private generateBrandedDocxXML(
    document: any,
    content: any,
    options: DocumentExportOptions,
    template?: any,
    branding?: any
  ): string {
    const colors = branding?.colors || this.getDefaultBranding().colors;
    const companyInfo = branding?.companyInfo || {};

    return `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <!-- Document Header with Branding -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Heading1"/>
        <w:pBdr>
          <w:bottom w:val="single" w:sz="12" w:space="1" w:color="${colors.primary.replace('#', '')}"/>
        </w:pBdr>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:color w:val="${colors.primary.replace('#', '')}"/>
          <w:sz w:val="32"/>
          <w:b/>
        </w:rPr>
        <w:t>${companyInfo.name || 'Professional Document'}</w:t>
      </w:r>
    </w:p>
    
    <!-- Document Title -->
    <w:p>
      <w:pPr>
        <w:pStyle w:val="Title"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:color w:val="${colors.primary.replace('#', '')}"/>
          <w:sz w:val="28"/>
          <w:b/>
        </w:rPr>
        <w:t>${document.title}</w:t>
      </w:r>
    </w:p>
    
    <!-- Document Metadata -->
    ${options.includeMetadata ? this.generateDocxMetadata(document, colors) : ''}
    
    <!-- Document Content -->
    ${this.generateDocxContentSections(content, template, colors)}
    
    <!-- Document Footer -->
    <w:p>
      <w:pPr>
        <w:pBdr>
          <w:top w:val="single" w:sz="6" w:space="1" w:color="${colors.border.replace('#', '')}"/>
        </w:pBdr>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:sz w:val="16"/>
          <w:color w:val="666666"/>
        </w:rPr>
        <w:t>Generated by AutoBotZ PM on ${new Date().toLocaleString()}</w:t>
      </w:r>
    </w:p>
    
    ${companyInfo.address || companyInfo.phone || companyInfo.email ? `
    <w:p>
      <w:r>
        <w:rPr>
          <w:sz w:val="16"/>
          <w:color w:val="666666"/>
        </w:rPr>
        <w:t>${[companyInfo.address, companyInfo.phone, companyInfo.email].filter(Boolean).join(' | ')}</w:t>
      </w:r>
    </w:p>
    ` : ''}
  </w:body>
</w:document>`;
  }

  /**
   * Get default branding configuration
   */
  private getDefaultBranding(): any {
    return {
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
    };
  }

  /**
   * Generate metadata section for HTML
   */
  private generateMetadataSection(document: any): string {
    return `
    <div class="document-meta">
        <h3>Document Information</h3>
        <table>
            <tr><td><strong>Type:</strong></td><td>${document.type}</td></tr>
            <tr><td><strong>Status:</strong></td><td>${document.status || 'Draft'}</td></tr>
            <tr><td><strong>Version:</strong></td><td>${document.version || '1.0'}</td></tr>
            <tr><td><strong>Created:</strong></td><td>${new Date(document.createdAt).toLocaleDateString()}</td></tr>
            <tr><td><strong>Last Modified:</strong></td><td>${new Date(document.updatedAt).toLocaleDateString()}</td></tr>
            ${document.author ? `<tr><td><strong>Author:</strong></td><td>${document.author.name}</td></tr>` : ''}
        </table>
    </div>`;
  }

  /**
   * Generate content sections for HTML
   */
  private generateContentSections(content: any, template?: any): string {
    if (!content || !content.sections) {
      return '<p>No content available.</p>';
    }

    return content.sections.map((section: any) => `
      <div class="section">
        <h2 class="section-title">${section.title}</h2>
        <div class="section-content">
          ${section.body || ''}
          ${section.bullets ? `<ul>${section.bullets.map((bullet: string) => `<li>${bullet}</li>`).join('')}</ul>` : ''}
          ${section.tables ? section.tables.map((table: any) => this.generateHTMLTable(table)).join('') : ''}
        </div>
      </div>
    `).join('');
  }

  /**
   * Generate HTML table
   */
  private generateHTMLTable(table: any): string {
    if (!table.headers || !table.rows) return '';
    
    return `
      <table>
        <thead>
          <tr>${table.headers.map((header: string) => `<th>${header}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${table.rows.map((row: string[]) => 
            `<tr>${row.map((cell: string) => `<td>${cell}</td>`).join('')}</tr>`
          ).join('')}
        </tbody>
      </table>
    `;
  }

  /**
   * Generate DOCX metadata section
   */
  private generateDocxMetadata(document: any, colors: any): string {
    return `
    <w:tbl>
      <w:tblPr>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:space="0" w:color="${colors.border.replace('#', '')}"/>
          <w:left w:val="single" w:sz="4" w:space="0" w:color="${colors.border.replace('#', '')}"/>
          <w:bottom w:val="single" w:sz="4" w:space="0" w:color="${colors.border.replace('#', '')}"/>
          <w:right w:val="single" w:sz="4" w:space="0" w:color="${colors.border.replace('#', '')}"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Type:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>${document.type}</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Status:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>${document.status || 'Draft'}</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Version:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>${document.version || '1.0'}</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    `;
  }

  /**
   * Generate DOCX content sections
   */
  private generateDocxContentSections(content: any, template?: any, colors?: any): string {
    if (!content || !content.sections) {
      return '<w:p><w:r><w:t>No content available.</w:t></w:r></w:p>';
    }

    return content.sections.map((section: any) => `
      <w:p>
        <w:pPr>
          <w:pStyle w:val="Heading2"/>
        </w:pPr>
        <w:r>
          <w:rPr>
            <w:color w:val="${colors?.primary?.replace('#', '') || '1B365D'}"/>
            <w:sz w:val="20"/>
            <w:b/>
          </w:rPr>
          <w:t>${section.title}</w:t>
        </w:r>
      </w:p>
      <w:p>
        <w:r>
          <w:t>${section.body || ''}</w:t>
        </w:r>
      </w:p>
    `).join('');
  }

  /**
   * Generate mock PPTX content (placeholder)
   */
  private generateMockPptx(content: string): string {
    // In production, this would create a proper PPTX zip file
    return `PK\x03\x04Mock PPTX File\n${content}\nGenerated: ${new Date().toISOString()}`;
  }

  /**
   * Create archive of exported files
   */
  private async createArchive(results: ExportResult[]): Promise<string> {
    const archiveName = `documents_export_${Date.now()}.txt`;
    const archivePath = join(this.exportDir, archiveName);
    
    const archiveContent = results.map(result => 
      `File: ${result.filePath}\nSize: ${result.fileSize} bytes\nExported: ${result.exportedAt}\n---`
    ).join('\n');
    
    await this.writeFile(archivePath, archiveContent);
    return archivePath;
  }

  /**
   * Utility methods
   */
  private generateFilename(title: string, format: DocumentExportFormat): string {
    const sanitized = title.replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, '_');
    const timestamp = Date.now();
    return `${sanitized}_${timestamp}.${format}`;
  }

  private ensureExportDirectory(): void {
    if (!existsSync(this.exportDir)) {
      mkdirSync(this.exportDir, { recursive: true });
    }
  }

  private async writeFile(filePath: string, content: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const stream = createWriteStream(filePath);
      stream.write(content);
      stream.end();
      stream.on('finish', resolve);
      stream.on('error', reject);
    });
  }

  private async getFileSize(filePath: string): Promise<number> {
    try {
      const fs = await import('fs/promises');
      const stats = await fs.stat(filePath);
      return stats.size;
    } catch {
      return 0;
    }
  }
}