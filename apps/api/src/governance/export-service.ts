import { logger } from '../lib/logger';
import { BrandingConfig, ExportOptions } from './types';
import { DigitalSignatureService, SignerInfo } from './digital-signature-service';

export interface DocumentExportResult {
  success: boolean;
  fileBuffer?: Buffer;
  fileName: string;
  mimeType: string;
  signatureRequestId?: string;
  error?: string;
}

export class DocumentExportService {
  private digitalSignatureService: DigitalSignatureService;

  constructor() {
    this.digitalSignatureService = new DigitalSignatureService();
  }

  async exportDocument(
    documentId: string,
    document: any,
    branding: BrandingConfig,
    options: ExportOptions
  ): Promise<DocumentExportResult> {
    try {
      logger.info('Starting document export', { documentId, format: options.format });

      let fileBuffer: Buffer;
      let fileName: string;
      let mimeType: string;

      if (options.format === 'pdf') {
        const result = await this.exportToPDF(document, branding, options);
        fileBuffer = result.buffer;
        fileName = result.fileName;
        mimeType = 'application/pdf';
      } else if (options.format === 'docx') {
        const result = await this.exportToDocx(document, branding, options);
        fileBuffer = result.buffer;
        fileName = result.fileName;
        mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      } else {
        throw new Error(`Unsupported export format: ${options.format}`);
      }

      // Handle e-signature if required
      let signatureRequestId: string | undefined;
      if (options.requireSignature && options.signatureProvider) {
        signatureRequestId = await this.initiateSignatureProcess(
          documentId,
          fileBuffer,
          options.signatureProvider
        );
      }

      logger.info('Document export completed', { 
        documentId, 
        format: options.format, 
        fileSize: fileBuffer.length,
        signatureRequestId 
      });

      return {
        success: true,
        fileBuffer,
        fileName,
        mimeType,
        signatureRequestId
      };
    } catch (error) {
      logger.error('Document export failed', { error, documentId, options });
      return {
        success: false,
        fileName: `document.${options.format}`,
        mimeType: options.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        error: error instanceof Error ? error.message : 'Unknown export error'
      };
    }
  }

  private async exportToPDF(
    document: any,
    branding: BrandingConfig,
    options: ExportOptions
  ): Promise<{ buffer: Buffer; fileName: string }> {
    try {
      // Mock PDF generation - in real implementation, use libraries like puppeteer, jsPDF, or PDFKit
      const htmlContent = this.generateHTMLContent(document, branding, options);
      
      // Simulate PDF generation
      const pdfBuffer = Buffer.from(`PDF Content for ${document.title}\n\n${htmlContent}`);
      
      // Apply watermark if requested
      const finalBuffer = options.addWatermark 
        ? await this.addWatermarkToPDF(pdfBuffer, branding.watermark)
        : pdfBuffer;

      const fileName = `${this.sanitizeFileName(document.title)}.pdf`;
      
      return { buffer: finalBuffer, fileName };
    } catch (error) {
      logger.error('PDF export failed', { error, documentId: document.id });
      throw new Error('Failed to export document to PDF');
    }
  }

  private async exportToDocx(
    document: any,
    branding: BrandingConfig,
    options: ExportOptions
  ): Promise<{ buffer: Buffer; fileName: string }> {
    try {
      // Mock DOCX generation - in real implementation, use libraries like docx or officegen
      const content = this.generateDocxContent(document, branding, options);
      
      // Simulate DOCX generation
      const docxBuffer = Buffer.from(`DOCX Content for ${document.title}\n\n${content}`);
      
      // Apply watermark if requested
      const finalBuffer = options.addWatermark 
        ? await this.addWatermarkToDocx(docxBuffer, branding.watermark)
        : docxBuffer;

      const fileName = `${this.sanitizeFileName(document.title)}.docx`;
      
      return { buffer: finalBuffer, fileName };
    } catch (error) {
      logger.error('DOCX export failed', { error, documentId: document.id });
      throw new Error('Failed to export document to DOCX');
    }
  }

  private generateHTMLContent(
    document: any,
    branding: BrandingConfig,
    options: ExportOptions
  ): string {
    const styles = this.generateBrandingStyles(branding);
    const header = this.generateHeader(branding);
    const footer = this.generateFooter(branding);
    const content = this.generateDocumentContent(document, options);
    const approvalHistory = options.includeApprovalHistory 
      ? this.generateApprovalHistory(document.approvals || [])
      : '';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${document.title}</title>
        <style>${styles}</style>
      </head>
      <body>
        ${header}
        <main class="document-content">
          <h1 class="document-title">${document.title}</h1>
          <div class="document-meta">
            <p><strong>Type:</strong> ${document.type}</p>
            <p><strong>Version:</strong> ${document.version}</p>
            <p><strong>Created:</strong> ${new Date(document.createdAt).toLocaleDateString()}</p>
            ${branding.confidentialityLevel ? `<p><strong>Classification:</strong> ${branding.confidentialityLevel.toUpperCase()}</p>` : ''}
          </div>
          ${content}
          ${approvalHistory}
        </main>
        ${footer}
      </body>
      </html>
    `;
  }

  private generateDocxContent(
    document: any,
    branding: BrandingConfig,
    options: ExportOptions
  ): string {
    // Simplified DOCX content generation
    const content = this.generateDocumentContent(document, options);
    const approvalHistory = options.includeApprovalHistory 
      ? this.generateApprovalHistory(document.approvals || [])
      : '';

    return `
      Document: ${document.title}
      Type: ${document.type}
      Version: ${document.version}
      Created: ${new Date(document.createdAt).toLocaleDateString()}
      ${branding.confidentialityLevel ? `Classification: ${branding.confidentialityLevel.toUpperCase()}` : ''}
      
      ${content}
      ${approvalHistory}
    `;
  }

  private generateBrandingStyles(branding: BrandingConfig): string {
    return `
      body {
        font-family: ${branding.fonts.body}, Arial, sans-serif;
        color: #333;
        line-height: 1.6;
        margin: 0;
        padding: 20px;
      }
      
      h1, h2, h3, h4, h5, h6 {
        font-family: ${branding.fonts.heading}, Arial, sans-serif;
        color: ${branding.colors.primary};
      }
      
      .document-header {
        border-bottom: 2px solid ${branding.colors.primary};
        padding-bottom: 10px;
        margin-bottom: 20px;
      }
      
      .document-footer {
        border-top: 1px solid ${branding.colors.secondary};
        padding-top: 10px;
        margin-top: 20px;
        font-size: 0.9em;
        color: #666;
      }
      
      .document-title {
        color: ${branding.colors.primary};
        border-bottom: 1px solid ${branding.colors.accent};
        padding-bottom: 10px;
      }
      
      .document-meta {
        background-color: #f8f9fa;
        padding: 15px;
        border-left: 4px solid ${branding.colors.accent};
        margin: 20px 0;
      }
      
      .approval-history {
        background-color: #f1f3f4;
        padding: 20px;
        margin-top: 30px;
        border-radius: 5px;
      }
      
      .approval-step {
        margin-bottom: 15px;
        padding: 10px;
        background-color: white;
        border-radius: 3px;
      }
      
      .watermark {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) rotate(-45deg);
        font-size: 72px;
        color: rgba(0, 0, 0, 0.1);
        z-index: -1;
        pointer-events: none;
      }
    `;
  }

  private generateHeader(branding: BrandingConfig): string {
    return `
      <header class="document-header">
        ${branding.logo ? `<img src="${branding.logo}" alt="Organization Logo" style="height: 50px;">` : ''}
        ${branding.header ? `<div class="custom-header">${branding.header}</div>` : ''}
      </header>
    `;
  }

  private generateFooter(branding: BrandingConfig): string {
    const currentDate = new Date().toLocaleDateString();
    return `
      <footer class="document-footer">
        ${branding.footer ? `<div class="custom-footer">${branding.footer}</div>` : ''}
        <div class="generated-info">
          Generated on ${currentDate} | AutoBotZ PM Enterprise
        </div>
      </footer>
    `;
  }

  private generateDocumentContent(document: any, options: ExportOptions): string {
    let content = '';
    
    if (document.content && document.content.sections) {
      for (const section of document.content.sections) {
        content += `
          <section class="document-section">
            <h2>${section.title}</h2>
            <div class="section-content">${section.body || ''}</div>
            ${section.bullets ? `<ul>${section.bullets.map((bullet: string) => `<li>${bullet}</li>`).join('')}</ul>` : ''}
            ${section.tables ? this.generateTables(section.tables) : ''}
          </section>
        `;
      }
    }

    // Include comments if requested
    if (options.includeComments && document.comments) {
      content += this.generateComments(document.comments);
    }

    return content;
  }

  private generateTables(tables: any[]): string {
    return tables.map(table => `
      <table class="document-table" style="width: 100%; border-collapse: collapse; margin: 15px 0;">
        <thead>
          <tr>
            ${table.headers.map((header: string) => `<th style="border: 1px solid #ddd; padding: 8px; background-color: #f2f2f2;">${header}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${table.rows.map((row: string[]) => `
            <tr>
              ${row.map(cell => `<td style="border: 1px solid #ddd; padding: 8px;">${cell}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `).join('');
  }

  private generateComments(comments: any[]): string {
    return `
      <section class="document-comments">
        <h2>Comments</h2>
        ${comments.map(comment => `
          <div class="comment" style="margin: 10px 0; padding: 10px; background-color: #f9f9f9; border-left: 3px solid #007bff;">
            <div class="comment-author"><strong>${comment.authorName}</strong> - ${new Date(comment.timestamp).toLocaleString()}</div>
            <div class="comment-content">${comment.content}</div>
          </div>
        `).join('')}
      </section>
    `;
  }

  private generateApprovalHistory(approvals: any[]): string {
    if (!approvals.length) return '';

    return `
      <section class="approval-history">
        <h2>Approval History</h2>
        ${approvals.map(approval => `
          <div class="approval-step">
            <div class="approval-meta">
              <strong>Status:</strong> ${approval.status} | 
              <strong>Submitted:</strong> ${new Date(approval.submittedAt).toLocaleString()}
              ${approval.completedAt ? ` | <strong>Completed:</strong> ${new Date(approval.completedAt).toLocaleString()}` : ''}
            </div>
            ${approval.steps ? approval.steps.map((step: any) => `
              <div class="approval-step-detail">
                <h4>${step.name || `Step ${step.order}`}</h4>
                ${step.approvals ? step.approvals.map((decision: any) => `
                  <div class="approval-decision">
                    <strong>${decision.approverName}:</strong> ${decision.decision}
                    ${decision.comment ? ` - "${decision.comment}"` : ''}
                    <em>(${new Date(decision.timestamp).toLocaleString()})</em>
                  </div>
                `).join('') : ''}
              </div>
            `).join('') : ''}
          </div>
        `).join('')}
      </section>
    `;
  }

  private async addWatermarkToPDF(pdfBuffer: Buffer, watermark?: any): Promise<Buffer> {
    if (!watermark) return pdfBuffer;
    
    // Mock watermark application - in real implementation, use PDF manipulation libraries
    const watermarkedContent = `WATERMARKED: ${watermark.text}\n${pdfBuffer.toString()}`;
    return Buffer.from(watermarkedContent);
  }

  private async addWatermarkToDocx(docxBuffer: Buffer, watermark?: any): Promise<Buffer> {
    if (!watermark) return docxBuffer;
    
    // Mock watermark application - in real implementation, use DOCX manipulation libraries
    const watermarkedContent = `WATERMARKED: ${watermark.text}\n${docxBuffer.toString()}`;
    return Buffer.from(watermarkedContent);
  }

  private async initiateSignatureProcess(
    documentId: string,
    documentBuffer: Buffer,
    signatureProvider: string
  ): Promise<string> {
    try {
      // Mock signature initiation - in real implementation, upload document and create signature request
      const signers: SignerInfo[] = [
        {
          email: 'approver@example.com',
          name: 'Document Approver',
          required: true
        }
      ];

      const signatureRequest = await this.digitalSignatureService.createSignatureRequest(
        signatureProvider,
        documentId,
        signers,
        {
          title: 'Document Approval Signature',
          message: 'Please review and sign this document.',
          expirationDays: 7
        }
      );

      return signatureRequest.id;
    } catch (error) {
      logger.error('Failed to initiate signature process', { error, documentId });
      throw new Error('Failed to initiate signature process');
    }
  }

  private sanitizeFileName(fileName: string): string {
    return fileName
      .replace(/[^a-z0-9\s\-_]/gi, '')
      .replace(/\s+/g, '_')
      .toLowerCase();
  }
}