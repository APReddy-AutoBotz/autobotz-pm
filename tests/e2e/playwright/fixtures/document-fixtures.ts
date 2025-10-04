/**
 * Document Studio Test Fixtures
 * 
 * Mock data and helper functions for Document Studio E2E tests
 */

export interface MockDocument {
  id: string;
  title: string;
  type: 'BRD' | 'PDD' | 'PRD';
  content: string;
  status: 'DRAFT' | 'REVIEW' | 'APPROVED';
  version: string;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    name: string;
  };
  projectId?: string;
}

export interface MockTranscript {
  id: string;
  filename: string;
  content: string;
  createdAt: string;
  processedAt?: string;
}

export interface MockTemplate {
  id: string;
  name: string;
  type: 'BRD' | 'PDD' | 'PRD';
  sections: Array<{
    id: string;
    title: string;
    content: string;
    type: 'heading' | 'paragraph' | 'list';
  }>;
}

/**
 * Create a mock document for testing
 */
export function createMockDocument(overrides: Partial<MockDocument> = {}): MockDocument {
  const defaultDocument: MockDocument = {
    id: `doc-${Date.now()}`,
    title: 'Test Document',
    type: 'BRD',
    content: JSON.stringify({
      sections: [
        {
          id: 'section-1',
          type: 'heading',
          content: 'Executive Summary',
          level: 1
        },
        {
          id: 'section-2',
          type: 'paragraph',
          content: 'This is a test document created for E2E testing purposes.'
        }
      ]
    }),
    status: 'DRAFT',
    version: '1.0.0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    author: {
      id: 'user-1',
      name: 'Test User'
    }
  };

  return { ...defaultDocument, ...overrides };
}

/**
 * Create a mock transcript for testing
 */
export function createMockTranscript(overrides: Partial<MockTranscript> = {}): MockTranscript {
  const defaultTranscript: MockTranscript = {
    id: `transcript-${Date.now()}`,
    filename: 'meeting-transcript.txt',
    content: `Meeting Transcript - Product Planning Session

Attendees: John Smith (PM), Sarah Johnson (BA), Mike Chen (Dev)
Date: ${new Date().toLocaleDateString()}

John: Let's discuss the requirements for the new user authentication system.

Sarah: We need to support both email and social login options. The system should be secure and user-friendly.

Mike: From a technical perspective, we'll need to integrate with OAuth providers and implement proper session management.

John: Great. Let's also consider the user experience flow. Users should be able to register quickly without too many steps.

Sarah: I'll document the detailed requirements including security requirements, user flows, and acceptance criteria.

Mike: I'll start working on the technical architecture and database schema.

Action Items:
- Sarah: Create detailed BRD by end of week
- Mike: Prepare technical design document
- John: Review and approve requirements

Next Meeting: Next Friday at 2 PM`,
    createdAt: new Date().toISOString()
  };

  return { ...defaultTranscript, ...overrides };
}

/**
 * Create a mock template for testing
 */
export function createMockTemplate(overrides: Partial<MockTemplate> = {}): MockTemplate {
  const defaultTemplate: MockTemplate = {
    id: `template-${Date.now()}`,
    name: 'Standard BRD Template',
    type: 'BRD',
    sections: [
      {
        id: 'section-1',
        title: 'Executive Summary',
        content: 'Provide a high-level overview of the business requirements.',
        type: 'heading'
      },
      {
        id: 'section-2',
        title: 'Business Context',
        content: 'Describe the business context and background for this project.',
        type: 'paragraph'
      },
      {
        id: 'section-3',
        title: 'Stakeholder Analysis',
        content: 'List and analyze key stakeholders and their interests.',
        type: 'list'
      },
      {
        id: 'section-4',
        title: 'Functional Requirements',
        content: 'Detail the functional requirements for the system.',
        type: 'heading'
      },
      {
        id: 'section-5',
        title: 'Non-Functional Requirements',
        content: 'Specify performance, security, and other non-functional requirements.',
        type: 'heading'
      },
      {
        id: 'section-6',
        title: 'Acceptance Criteria',
        content: 'Define the criteria for accepting the delivered solution.',
        type: 'list'
      }
    ]
  };

  return { ...defaultTemplate, ...overrides };
}

/**
 * Create mock version data for testing
 */
export function createMockVersions(documentId: string, count: number = 3) {
  const versions = [];
  const baseDate = new Date();
  
  for (let i = 0; i < count; i++) {
    const versionDate = new Date(baseDate.getTime() - (i * 24 * 60 * 60 * 1000)); // Each version is a day apart
    versions.push({
      id: `version-${documentId}-${i + 1}`,
      documentId,
      version: `1.${i}.0`,
      content: {
        sections: [
          {
            id: 'section-1',
            type: 'heading',
            content: `Version ${i + 1} Heading`,
            level: 1
          },
          {
            id: 'section-2',
            type: 'paragraph',
            content: `This is version ${i + 1} content with some changes.`
          }
        ]
      },
      changes: i === 0 ? 'Initial version' : `Updated content and structure - version ${i + 1}`,
      createdAt: versionDate.toISOString(),
      createdBy: 'user-1',
      author: {
        name: 'Test User'
      }
    });
  }
  
  return versions.reverse(); // Return in chronological order (newest first)
}

/**
 * Mock API responses for document studio
 */
export const mockApiResponses = {
  // GET /projects
  projects: [
    {
      id: 'project-1',
      name: 'Authentication System',
      description: 'User authentication and authorization system'
    },
    {
      id: 'project-2',
      name: 'Dashboard Redesign',
      description: 'Modernize the user dashboard interface'
    }
  ],

  // GET /templates
  templates: {
    templates: [
      createMockTemplate({ type: 'BRD', name: 'Business Requirements Template' }),
      createMockTemplate({ type: 'PDD', name: 'Process Definition Template' }),
      createMockTemplate({ type: 'PRD', name: 'Product Requirements Template' })
    ]
  },

  // GET /transcripts
  transcripts: {
    data: [
      createMockTranscript({ filename: 'product-planning-meeting.txt' }),
      createMockTranscript({ filename: 'requirements-review.txt' }),
      createMockTranscript({ filename: 'stakeholder-interview.txt' })
    ]
  },

  // POST /documents response
  createDocument: (title: string, type: string) => createMockDocument({
    title,
    type: type as 'BRD' | 'PDD' | 'PRD'
  }),

  // POST /transcripts response
  uploadTranscript: (filename: string, content: string) => createMockTranscript({
    filename,
    content
  }),

  // POST /documents/generate-from-transcript response
  generateFromTranscript: (transcriptId: string, documentType: string, title: string) => 
    createMockDocument({
      title,
      type: documentType as 'BRD' | 'PDD' | 'PRD',
      content: JSON.stringify({
        sections: [
          {
            id: 'section-1',
            type: 'heading',
            content: 'Generated Document',
            level: 1
          },
          {
            id: 'section-2',
            type: 'paragraph',
            content: 'This document was generated from the uploaded transcript.'
          },
          {
            id: 'section-3',
            type: 'heading',
            content: 'Key Requirements',
            level: 2
          },
          {
            id: 'section-4',
            type: 'list',
            items: [
              'User authentication system',
              'Social login integration',
              'Secure session management',
              'User-friendly registration flow'
            ]
          }
        ]
      })
    }),

  // POST /documents/:id/export response
  exportDocument: (format: string) => ({
    content: `Mock ${format.toUpperCase()} content`,
    mimeType: format === 'pdf' ? 'application/pdf' : 
               format === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' :
               'text/markdown',
    downloadUrl: `https://example.com/download/document.${format}`
  }),

  // GET /documents/:id/versions response
  documentVersions: (documentId: string) => createMockVersions(documentId),

  // POST /documents/:id/versions response
  createVersion: (documentId: string, changes: string) => ({
    id: `version-${documentId}-${Date.now()}`,
    documentId,
    version: '1.1.0',
    content: { sections: [] },
    changes,
    createdAt: new Date().toISOString(),
    createdBy: 'user-1',
    author: { name: 'Test User' }
  })
};

/**
 * Setup mock API routes for Playwright tests
 */
export async function setupDocumentStudioMocks(page: any) {
  // Mock GET /projects
  await page.route('**/api/projects', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockApiResponses.projects })
    });
  });

  // Mock GET /templates
  await page.route('**/api/templates', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockApiResponses.templates)
    });
  });

  // Mock GET /transcripts
  await page.route('**/api/transcripts', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(mockApiResponses.transcripts)
    });
  });

  // Mock POST /documents
  await page.route('**/api/documents', route => {
    if (route.request().method() === 'POST') {
      const postData = route.request().postDataJSON();
      const document = mockApiResponses.createDocument(postData.title, postData.type);
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(document)
      });
    }
  });

  // Mock POST /transcripts
  await page.route('**/api/transcripts', route => {
    if (route.request().method() === 'POST') {
      const postData = route.request().postDataJSON();
      const transcript = mockApiResponses.uploadTranscript(postData.filename, postData.content);
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(transcript)
      });
    }
  });

  // Mock GET /documents/:id
  await page.route('**/api/documents/*', route => {
    if (route.request().method() === 'GET') {
      const url = route.request().url();
      const documentId = url.split('/').pop();
      const document = createMockDocument({ id: documentId });
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(document)
      });
    }
  });

  // Mock PUT /documents/:id (for updates)
  await page.route('**/api/documents/*', route => {
    if (route.request().method() === 'PUT') {
      const url = route.request().url();
      const documentId = url.split('/').pop();
      const document = createMockDocument({ id: documentId });
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(document)
      });
    }
  });

  // Mock POST /documents/:id/export
  await page.route('**/api/documents/*/export', route => {
    const postData = route.request().postDataJSON();
    const exportData = mockApiResponses.exportDocument(postData.format);
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(exportData)
    });
  });

  // Mock GET /documents/:id/versions
  await page.route('**/api/documents/*/versions', route => {
    if (route.request().method() === 'GET') {
      const url = route.request().url();
      const documentId = url.split('/')[url.split('/').length - 2]; // Get document ID from URL
      const versions = mockApiResponses.documentVersions(documentId);
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(versions)
      });
    }
  });

  // Mock POST /documents/:id/versions
  await page.route('**/api/documents/*/versions', route => {
    if (route.request().method() === 'POST') {
      const url = route.request().url();
      const documentId = url.split('/')[url.split('/').length - 2];
      const postData = route.request().postDataJSON();
      const version = mockApiResponses.createVersion(documentId, postData.changes);
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(version)
      });
    }
  });
}