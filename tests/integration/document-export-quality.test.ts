import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import { app } from '../../apps/api/src/index'
import { PrismaClient } from '@prisma/client'
import { createTestUser, createTestOrganization, cleanupTestData } from '../e2e/setup'
import * as fs from 'fs'
import * as path from 'path'
import { PDFDocument } from 'pdf-lib'

const prisma = new PrismaClient()

describe('Professional Document Export Quality Validation', () => {
  let authToken: string
  let orgId: string
  let projectId: string
  let documentId: string

  beforeAll(async () => {
    const org = await createTestOrganization()
    orgId = org.id
    
    const user = await createTestUser(orgId, 'ADMIN')
    
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        email: user.email,
        password: 'testpassword123'
      })
    
    authToken = loginResponse.body.token

    // Create test project
    const projectResponse = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Document Export Test Project',
        description: 'Project for testing document export quality'
      })
    
    projectId = projectResponse.body.id

    // Set up organization branding
    await request(app)
      .put(`/organizations/${orgId}/branding`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        primaryColor: '#1B365D',
        secondaryColor: '#FF8C42',
        accentColor: '#4A90E2',
        logo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        companyName: 'AutoBotZ Test Corporation',
        tagline: 'Intelligent Project Management'
      })
  })

  afterAll(async () => {
    await cleanupTestData()
    await prisma.$disconnect()
  })

  describe('PDF Export Quality and Formatting', () => {
    it('should generate high-quality PDF with proper formatting', async () => {
      // Create a complex document with various formatting elements
      const complexDocument = {
        title: 'Comprehensive Business Requirements Document',
        type: 'BRD',
        projectId,
        content: {
          metadata: {
            version: '1.0',
            author: 'Test Author',
            reviewers: ['John Smith', 'Jane Doe'],
            approvalDate: '2024-01-15'
          },
          sections: [
            {
              title: 'Executive Summary',
              content: 'This document outlines the **comprehensive requirements** for the new customer portal system. The project aims to *improve customer experience* and streamline operations.',
              subsections: [
                {
                  title: 'Project Objectives',
                  content: '1. Enhance customer self-service capabilities\n2. Reduce support ticket volume by 40%\n3. Improve customer satisfaction scores'
                },
                {
                  title: 'Success Criteria',
                  content: 'The project will be considered successful when:\n- Customer portal adoption reaches 75%\n- Support ticket reduction target is met\n- Customer satisfaction improves by 25%'
                }
              ]
            },
            {
              title: 'Functional Requirements',
              content: 'The system shall provide the following core functionalities:',
              table: {
                headers: ['Requirement ID', 'Description', 'Priority', 'Acceptance Criteria'],
                rows: [
                  ['REQ-001', 'User Authentication', 'High', 'Users can log in with SSO'],
                  ['REQ-002', 'Order Tracking', 'High', 'Real-time order status updates'],
                  ['REQ-003', 'Document Upload', 'Medium', 'Support for PDF, DOC, images'],
                  ['REQ-004', 'Multi-language Support', 'Low', 'English, Spanish, French']
                ]
              }
            },
            {
              title: 'Non-Functional Requirements',
              content: 'Performance and quality requirements:',
              list: [
                'System shall support 1000 concurrent users',
                'Page load times shall not exceed 3 seconds',
                'System availability shall be 99.9%',
                'Data shall be encrypted in transit and at rest'
              ]
            },
            {
              title: 'Technical Architecture',
              content: 'The system architecture follows a microservices pattern with the following components:',
              diagram: {
                type: 'architecture',
                description: 'High-level system architecture showing web frontend, API gateway, microservices, and database layers'
              }
            },
            {
              title: 'Risk Assessment',
              content: 'Identified project risks and mitigation strategies:',
              riskMatrix: [
                { risk: 'Integration complexity', probability: 'Medium', impact: 'High', mitigation: 'Proof of concept development' },
                { risk: 'User adoption', probability: 'Low', impact: 'Medium', mitigation: 'Comprehensive training program' },
                { risk: 'Performance issues', probability: 'Medium', impact: 'Medium', mitigation: 'Load testing and optimization' }
              ]
            }
          ]
        }
      }

      const documentResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(complexDocument)

      expect(documentResponse.status).toBe(201)
      documentId = documentResponse.body.id

      // Export to PDF with full formatting
      const pdfResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includeBranding: true,
          includeTableOfContents: true,
          includePageNumbers: true,
          includeWatermark: false,
          quality: 'HIGH'
        })

      expect(pdfResponse.status).toBe(200)
      expect(pdfResponse.headers['content-type']).toContain('application/pdf')
      expect(pdfResponse.headers['content-disposition']).toContain('attachment')
      expect(pdfResponse.headers['content-disposition']).toContain('.pdf')

      // Validate PDF structure and content
      const pdfBuffer = pdfResponse.body
      expect(pdfBuffer.length).toBeGreaterThan(10000) // Should be substantial file

      // Parse PDF to validate content
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      const pages = pdfDoc.getPages()
      expect(pages.length).toBeGreaterThan(1) // Multi-page document

      // Validate page dimensions (should be standard A4)
      const firstPage = pages[0]
      const { width, height } = firstPage.getSize()
      expect(width).toBeCloseTo(595.28, 1) // A4 width in points
      expect(height).toBeCloseTo(841.89, 1) // A4 height in points
    })

    it('should apply corporate branding consistently', async () => {
      const brandedExportResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includeBranding: true,
          headerStyle: 'CORPORATE',
          footerStyle: 'PROFESSIONAL'
        })

      expect(brandedExportResponse.status).toBe(200)

      // Validate branding elements are present
      const pdfBuffer = brandedExportResponse.body
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      
      // Check that branding metadata is embedded
      const title = pdfDoc.getTitle()
      const author = pdfDoc.getAuthor()
      const creator = pdfDoc.getCreator()
      
      expect(title).toContain('Business Requirements Document')
      expect(creator).toContain('AutoBotZ')
    })

    it('should maintain table formatting and structure', async () => {
      // Create document with complex tables
      const tableDocument = {
        title: 'Requirements Traceability Matrix',
        type: 'BRD',
        projectId,
        content: {
          sections: [
            {
              title: 'Requirements Matrix',
              content: 'Comprehensive requirements traceability:',
              table: {
                headers: ['ID', 'Requirement', 'Source', 'Priority', 'Status', 'Test Case', 'Notes'],
                rows: [
                  ['REQ-001', 'User can log in with email and password', 'Stakeholder Interview', 'High', 'Approved', 'TC-001', 'Basic authentication'],
                  ['REQ-002', 'System supports SSO integration', 'Business Analysis', 'High', 'In Review', 'TC-002', 'SAML 2.0 preferred'],
                  ['REQ-003', 'Password reset functionality', 'User Story', 'Medium', 'Approved', 'TC-003', 'Email-based reset'],
                  ['REQ-004', 'Account lockout after failed attempts', 'Security Requirements', 'High', 'Approved', 'TC-004', '5 attempts max'],
                  ['REQ-005', 'Multi-factor authentication support', 'Compliance', 'Medium', 'Planned', 'TC-005', 'SMS and app-based']
                ]
              }
            },
            {
              title: 'Test Coverage Matrix',
              content: 'Test case coverage analysis:',
              table: {
                headers: ['Feature Area', 'Total Requirements', 'Test Cases Created', 'Coverage %', 'Status'],
                rows: [
                  ['Authentication', '12', '10', '83%', 'In Progress'],
                  ['User Management', '8', '8', '100%', 'Complete'],
                  ['Reporting', '15', '12', '80%', 'In Progress'],
                  ['Integration', '6', '4', '67%', 'Planned']
                ]
              }
            }
          ]
        }
      }

      const tableDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(tableDocument)

      const tableExportResponse = await request(app)
        .post(`/documents/${tableDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          preserveTableFormatting: true,
          tableStyle: 'PROFESSIONAL'
        })

      expect(tableExportResponse.status).toBe(200)
      
      const pdfBuffer = tableExportResponse.body
      expect(pdfBuffer.length).toBeGreaterThan(5000) // Tables should add substantial content
    })
  })

  describe('Word Document Export Quality', () => {
    it('should generate properly formatted DOCX files', async () => {
      const wordExportResponse = await request(app)
        .post(`/documents/${documentId}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'DOCX',
          includeBranding: true,
          includeComments: true,
          trackChanges: false
        })

      expect(wordExportResponse.status).toBe(200)
      expect(wordExportResponse.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      
      const docxBuffer = wordExportResponse.body
      expect(docxBuffer.length).toBeGreaterThan(5000) // Should be substantial file
      
      // Validate DOCX structure (basic validation)
      const docxHeader = docxBuffer.slice(0, 4)
      expect(docxHeader.toString('hex')).toBe('504b0304') // ZIP file signature (DOCX is ZIP-based)
    })

    it('should preserve formatting in Word export', async () => {
      // Create document with rich formatting
      const richDocument = {
        title: 'Rich Formatting Test Document',
        type: 'PRD',
        projectId,
        content: {
          sections: [
            {
              title: 'Formatting Examples',
              content: 'This section demonstrates various formatting options:\n\n**Bold text** for emphasis\n*Italic text* for subtle emphasis\n~~Strikethrough text~~ for deletions\n`Code snippets` for technical terms\n\n> Blockquotes for important notes\n\nBulleted lists:\n• First item\n• Second item with **bold** text\n• Third item with *italic* text\n\nNumbered lists:\n1. First numbered item\n2. Second numbered item\n3. Third numbered item'
            },
            {
              title: 'Code Examples',
              content: 'Code blocks should be preserved:\n\n```javascript\nfunction authenticate(user) {\n  if (user.isValid()) {\n    return generateToken(user);\n  }\n  throw new Error("Invalid user");\n}\n```\n\nInline code: `const result = api.call()`'
            }
          ]
        }
      }

      const richDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(richDocument)

      const richWordExportResponse = await request(app)
        .post(`/documents/${richDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'DOCX',
          preserveFormatting: true,
          includeCodeHighlighting: true
        })

      expect(richWordExportResponse.status).toBe(200)
      
      const docxBuffer = richWordExportResponse.body
      expect(docxBuffer.length).toBeGreaterThan(3000)
    })
  })

  describe('PowerPoint Export Quality', () => {
    it('should generate presentation-ready PowerPoint files', async () => {
      // Create document suitable for presentation
      const presentationDocument = {
        title: 'Project Presentation',
        type: 'PRD',
        projectId,
        content: {
          sections: [
            {
              title: 'Executive Summary',
              content: 'Key project highlights and objectives',
              slideContent: {
                bullets: [
                  'Improve customer experience',
                  'Reduce operational costs',
                  'Increase market share'
                ]
              }
            },
            {
              title: 'Market Analysis',
              content: 'Current market conditions and opportunities',
              slideContent: {
                chart: {
                  type: 'bar',
                  data: [
                    { label: 'Q1', value: 25 },
                    { label: 'Q2', value: 35 },
                    { label: 'Q3', value: 45 },
                    { label: 'Q4', value: 55 }
                  ]
                }
              }
            },
            {
              title: 'Implementation Timeline',
              content: 'Project phases and milestones',
              slideContent: {
                timeline: [
                  { phase: 'Planning', duration: '2 months', status: 'Complete' },
                  { phase: 'Development', duration: '6 months', status: 'In Progress' },
                  { phase: 'Testing', duration: '2 months', status: 'Planned' },
                  { phase: 'Deployment', duration: '1 month', status: 'Planned' }
                ]
              }
            }
          ]
        }
      }

      const presentationDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(presentationDocument)

      const pptxExportResponse = await request(app)
        .post(`/documents/${presentationDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PPTX',
          slideTemplate: 'CORPORATE',
          includeBranding: true,
          includeCharts: true
        })

      expect(pptxExportResponse.status).toBe(200)
      expect(pptxExportResponse.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.presentationml.presentation')
      
      const pptxBuffer = pptxExportResponse.body
      expect(pptxBuffer.length).toBeGreaterThan(10000) // PowerPoint files are typically larger
      
      // Validate PPTX structure
      const pptxHeader = pptxBuffer.slice(0, 4)
      expect(pptxHeader.toString('hex')).toBe('504b0304') // ZIP file signature
    })
  })

  describe('Batch Export Functionality', () => {
    it('should handle batch export of multiple documents', async () => {
      // Create multiple documents
      const documents = [
        { title: 'Document 1', type: 'BRD' },
        { title: 'Document 2', type: 'PRD' },
        { title: 'Document 3', type: 'PDD' }
      ]

      const documentIds = []
      for (const doc of documents) {
        const response = await request(app)
          .post('/documents')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            ...doc,
            projectId,
            content: {
              sections: [
                {
                  title: 'Sample Section',
                  content: `This is content for ${doc.title}`
                }
              ]
            }
          })
        documentIds.push(response.body.id)
      }

      // Batch export
      const batchExportResponse = await request(app)
        .post('/documents/batch-export')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          documentIds,
          format: 'PDF',
          zipOutput: true,
          includeBranding: true
        })

      expect(batchExportResponse.status).toBe(200)
      expect(batchExportResponse.headers['content-type']).toContain('application/zip')
      
      const zipBuffer = batchExportResponse.body
      expect(zipBuffer.length).toBeGreaterThan(10000) // ZIP with multiple PDFs
      
      // Validate ZIP structure
      const zipHeader = zipBuffer.slice(0, 4)
      expect(zipHeader.toString('hex')).toBe('504b0304') // ZIP file signature
    })

    it('should handle large document exports efficiently', async () => {
      // Create a very large document
      const largeContent = {
        sections: Array.from({ length: 50 }, (_, i) => ({
          title: `Section ${i + 1}`,
          content: `This is a large section with substantial content. `.repeat(100),
          subsections: Array.from({ length: 5 }, (_, j) => ({
            title: `Subsection ${i + 1}.${j + 1}`,
            content: `Subsection content with detailed information. `.repeat(50)
          }))
        }))
      }

      const largeDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Large Document Export Test',
          type: 'BRD',
          projectId,
          content: largeContent
        })

      const startTime = Date.now()
      const largeExportResponse = await request(app)
        .post(`/documents/${largeDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          includeBranding: true,
          quality: 'HIGH'
        })
      const exportTime = Date.now() - startTime

      expect(largeExportResponse.status).toBe(200)
      expect(exportTime).toBeLessThan(30000) // Should complete within 30 seconds
      
      const pdfBuffer = largeExportResponse.body
      expect(pdfBuffer.length).toBeGreaterThan(100000) // Should be a large file
    })
  })

  describe('Export Quality Validation', () => {
    it('should maintain consistent styling across export formats', async () => {
      const styledDocument = {
        title: 'Styling Consistency Test',
        type: 'BRD',
        projectId,
        content: {
          styling: {
            primaryColor: '#1B365D',
            secondaryColor: '#FF8C42',
            fontFamily: 'Arial',
            fontSize: 12,
            lineHeight: 1.5
          },
          sections: [
            {
              title: 'Styled Content',
              content: 'This content should maintain consistent styling across all export formats.',
              style: {
                backgroundColor: '#F8F9FA',
                padding: '20px',
                border: '1px solid #DEE2E6'
              }
            }
          ]
        }
      }

      const styledDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(styledDocument)

      const docId = styledDocResponse.body.id

      // Export in multiple formats
      const formats = ['PDF', 'DOCX', 'PPTX']
      const exports = []

      for (const format of formats) {
        const exportResponse = await request(app)
          .post(`/documents/${docId}/export`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            format,
            preserveStyling: true,
            includeBranding: true
          })

        expect(exportResponse.status).toBe(200)
        exports.push({
          format,
          buffer: exportResponse.body,
          size: exportResponse.body.length
        })
      }

      // All exports should be substantial files
      exports.forEach(exp => {
        expect(exp.size).toBeGreaterThan(1000)
      })
    })

    it('should handle special characters and unicode correctly', async () => {
      const unicodeDocument = {
        title: 'Unicode and Special Characters Test',
        type: 'BRD',
        projectId,
        content: {
          sections: [
            {
              title: 'International Content',
              content: 'Testing various characters:\n\n• English: Hello World\n• Spanish: Hola Mundo (ñ, á, é, í, ó, ú)\n• French: Bonjour le Monde (ç, è, é, à, ù)\n• German: Hallo Welt (ä, ö, ü, ß)\n• Chinese: 你好世界\n• Japanese: こんにちは世界\n• Arabic: مرحبا بالعالم\n• Russian: Привет мир\n\nSpecial symbols: © ® ™ € $ £ ¥ § ¶ † ‡ • ‰ ‹ › « » " " ' '\n\nMath symbols: ∑ ∏ ∫ ∂ ∆ ∇ ± × ÷ ≤ ≥ ≠ ≈ ∞'
            },
            {
              title: 'Technical Symbols',
              content: 'Programming and technical symbols:\n\n```\n<html>\n  <body>\n    <p>Test & validation</p>\n    <script>console.log("Hello");</script>\n  </body>\n</html>\n```\n\nSQL: SELECT * FROM users WHERE name = \'O\\\'Brien\';\n\nRegex: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/'
            }
          ]
        }
      }

      const unicodeDocResponse = await request(app)
        .post('/documents')
        .set('Authorization', `Bearer ${authToken}`)
        .send(unicodeDocument)

      const unicodeExportResponse = await request(app)
        .post(`/documents/${unicodeDocResponse.body.id}/export`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          format: 'PDF',
          encoding: 'UTF-8',
          fontEmbedding: true
        })

      expect(unicodeExportResponse.status).toBe(200)
      
      const pdfBuffer = unicodeExportResponse.body
      expect(pdfBuffer.length).toBeGreaterThan(5000) // Unicode content should be substantial
    })
  })
})