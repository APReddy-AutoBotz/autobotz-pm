/**
 * Demo mode middleware for API routes
 * Returns mock data for read operations and fake responses for write operations
 */

import { Request, Response, NextFunction } from 'express';
import { FLAGS } from '../config/flags.js';

export interface DemoMockData {
  projects: any[];
  tasks: any[];
  boards: any[];
  documents: any[];
  templates: any[];
  flows: any[];
  users: any[];
  organizations: any[];
  comments: any[];
  attachments: any[];
}

/**
 * Mock data for demo mode
 */
export const DEMO_MOCK_DATA: DemoMockData = {
  projects: [
    {
      id: 'demo-project-1',
      name: 'Sample Project Alpha',
      description: 'A demonstration project showcasing key features',
      status: 'active',
      createdAt: '2024-01-15T10:00:00Z',
      updatedAt: '2024-01-20T15:30:00Z',
      organizationId: 'demo-org-1',
      ownerId: 'demo-user-1'
    },
    {
      id: 'demo-project-2',
      name: 'Beta Initiative',
      description: 'Another sample project for demo purposes',
      status: 'planning',
      createdAt: '2024-01-10T09:00:00Z',
      updatedAt: '2024-01-18T14:20:00Z',
      organizationId: 'demo-org-1',
      ownerId: 'demo-user-2'
    }
  ],
  
  tasks: [
    {
      id: 'demo-task-1',
      title: 'Design user interface mockups',
      description: 'Create wireframes and visual designs for the main dashboard',
      status: 'in_progress',
      priority: 'high',
      projectId: 'demo-project-1',
      assigneeId: 'demo-user-1',
      createdAt: '2024-01-16T11:00:00Z',
      updatedAt: '2024-01-19T16:45:00Z',
      dueDate: '2024-01-25T17:00:00Z'
    },
    {
      id: 'demo-task-2',
      title: 'Implement authentication system',
      description: 'Set up user login, registration, and session management',
      status: 'todo',
      priority: 'medium',
      projectId: 'demo-project-1',
      assigneeId: 'demo-user-2',
      createdAt: '2024-01-17T09:30:00Z',
      updatedAt: '2024-01-17T09:30:00Z',
      dueDate: '2024-01-30T17:00:00Z'
    },
    {
      id: 'demo-task-3',
      title: 'Database schema design',
      description: 'Design and implement the core database structure',
      status: 'done',
      priority: 'high',
      projectId: 'demo-project-1',
      assigneeId: 'demo-user-1',
      createdAt: '2024-01-12T14:00:00Z',
      updatedAt: '2024-01-15T12:30:00Z',
      completedAt: '2024-01-15T12:30:00Z'
    }
  ],
  
  boards: [
    {
      id: 'demo-board-1',
      name: 'Development Board',
      projectId: 'demo-project-1',
      columns: [
        { id: 'col-1', name: 'To Do', order: 0 },
        { id: 'col-2', name: 'In Progress', order: 1 },
        { id: 'col-3', name: 'Review', order: 2 },
        { id: 'col-4', name: 'Done', order: 3 }
      ],
      createdAt: '2024-01-15T10:30:00Z',
      updatedAt: '2024-01-19T14:15:00Z'
    }
  ],
  
  documents: [
    {
      id: 'demo-doc-1',
      title: 'Business Requirements Document - Alpha Project',
      type: 'BRD',
      content: {
        sections: [
          {
            id: 'intro',
            title: 'Introduction',
            body: 'This document outlines the business requirements for the Alpha project initiative.'
          },
          {
            id: 'objectives',
            title: 'Business Objectives',
            body: 'The primary objectives include improving user experience and increasing operational efficiency.'
          }
        ]
      },
      status: 'draft',
      projectId: 'demo-project-1',
      authorId: 'demo-user-1',
      organizationId: 'demo-org-1',
      createdAt: '2024-01-16T13:00:00Z',
      updatedAt: '2024-01-18T10:20:00Z'
    }
  ],
  
  templates: [
    {
      id: 'demo-template-1',
      name: 'Standard BRD Template',
      type: 'BRD',
      organizationId: 'demo-org-1',
      structure: {
        sections: [
          { id: 'intro', title: 'Introduction', required: true, placeholder: 'Project overview and context' },
          { id: 'objectives', title: 'Business Objectives', required: true, placeholder: 'Key business goals' },
          { id: 'requirements', title: 'Functional Requirements', required: true, placeholder: 'Detailed requirements' }
        ]
      },
      isDefault: true,
      createdAt: '2024-01-10T08:00:00Z'
    }
  ],
  
  flows: [
    {
      id: 'demo-flow-1',
      name: 'User Registration Process',
      type: 'as-is-to-be',
      asIsFlow: {
        nodes: [
          { id: 'start', label: 'User visits site', kind: 'start', position: { x: 100, y: 100 } },
          { id: 'form', label: 'Fill registration form', kind: 'process', position: { x: 300, y: 100 } },
          { id: 'end', label: 'Account created', kind: 'end', position: { x: 500, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: 'start', to: 'form', label: 'Navigate' },
          { id: 'e2', from: 'form', to: 'end', label: 'Submit' }
        ]
      },
      toBeFlow: {
        nodes: [
          { id: 'start', label: 'User visits site', kind: 'start', position: { x: 100, y: 100 } },
          { id: 'oauth', label: 'OAuth login option', kind: 'decision', position: { x: 250, y: 100 } },
          { id: 'form', label: 'Quick registration', kind: 'process', position: { x: 400, y: 150 } },
          { id: 'end', label: 'Account created', kind: 'end', position: { x: 550, y: 100 } }
        ],
        edges: [
          { id: 'e1', from: 'start', to: 'oauth', label: 'Navigate' },
          { id: 'e2', from: 'oauth', to: 'form', label: 'Manual signup' },
          { id: 'e3', from: 'oauth', to: 'end', label: 'OAuth' },
          { id: 'e4', from: 'form', to: 'end', label: 'Submit' }
        ]
      },
      projectId: 'demo-project-1',
      authorId: 'demo-user-1',
      organizationId: 'demo-org-1',
      createdAt: '2024-01-17T11:00:00Z'
    }
  ],
  
  users: [
    {
      id: 'demo-user-1',
      email: 'alice@demo.com',
      name: 'Alice Johnson',
      role: 'admin',
      organizationId: 'demo-org-1',
      avatar: null,
      isActive: true,
      createdAt: '2024-01-01T00:00:00Z'
    },
    {
      id: 'demo-user-2',
      email: 'bob@demo.com',
      name: 'Bob Smith',
      role: 'member',
      organizationId: 'demo-org-1',
      avatar: null,
      isActive: true,
      createdAt: '2024-01-02T00:00:00Z'
    }
  ],
  
  organizations: [
    {
      id: 'demo-org-1',
      name: 'Demo Organization',
      slug: 'demo-org',
      region: 'us-east-1',
      plan: 'pro',
      settings: {},
      branding: {
        primaryColor: '#3b82f6',
        logo: null
      },
      createdAt: '2024-01-01T00:00:00Z'
    }
  ],
  
  comments: [
    {
      id: 'demo-comment-1',
      content: 'This looks great! Can we add more detail to the user flow section?',
      entityType: 'task',
      entityId: 'demo-task-1',
      authorId: 'demo-user-2',
      createdAt: '2024-01-18T14:30:00Z'
    }
  ],
  
  attachments: [
    {
      id: 'demo-attachment-1',
      filename: 'mockup-v1.png',
      originalName: 'dashboard-mockup-v1.png',
      mimeType: 'image/png',
      size: 245760,
      entityType: 'task',
      entityId: 'demo-task-1',
      uploadedBy: 'demo-user-1',
      createdAt: '2024-01-18T16:00:00Z'
    }
  ]
};

/**
 * Generate a fake ID for demo mode responses
 */
export function generateFakeId(prefix: string = 'demo'): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Middleware to handle demo mode for read operations
 */
export function demoReadMiddleware(entityType: keyof DemoMockData) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!FLAGS.DEMO_MODE) {
      return next();
    }

    const mockData = DEMO_MOCK_DATA[entityType];
    
    // Handle different read operations
    if (req.method === 'GET') {
      const { id } = req.params;
      
      if (id) {
        // Single entity request
        const entity = mockData.find((item: any) => item.id === id);
        if (entity) {
          return res.json(entity);
        } else {
          return res.status(404).json({ 
            error: 'Not found',
            message: `${entityType} with id ${id} not found` 
          });
        }
      } else {
        // List request - apply basic filtering and pagination
        let filteredData = [...mockData];
        
        // Apply query filters
        const { status, projectId, organizationId, limit = '10', offset = '0' } = req.query;
        
        if (status) {
          filteredData = filteredData.filter((item: any) => item.status === status);
        }
        if (projectId) {
          filteredData = filteredData.filter((item: any) => item.projectId === projectId);
        }
        if (organizationId) {
          filteredData = filteredData.filter((item: any) => item.organizationId === organizationId);
        }
        
        // Apply pagination
        const limitNum = parseInt(limit as string, 10);
        const offsetNum = parseInt(offset as string, 10);
        const paginatedData = filteredData.slice(offsetNum, offsetNum + limitNum);
        
        return res.json({
          data: paginatedData,
          total: filteredData.length,
          limit: limitNum,
          offset: offsetNum
        });
      }
    }
    
    next();
  };
}

/**
 * Middleware to handle demo mode for write operations
 */
export function demoWriteMiddleware(entityType: keyof DemoMockData) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!FLAGS.DEMO_MODE) {
      return next();
    }

    const method = req.method;
    const { id } = req.params;
    
    if (method === 'POST') {
      // Create operation - return fake entity with generated ID
      const fakeEntity = {
        ...req.body,
        id: generateFakeId(entityType.slice(0, -1)), // Remove 's' from plural
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      return res.status(201).json(fakeEntity);
    }
    
    if (method === 'PUT' || method === 'PATCH') {
      // Update operation - return updated fake entity
      const existingEntity = DEMO_MOCK_DATA[entityType].find((item: any) => item.id === id);
      
      if (!existingEntity) {
        return res.status(404).json({ 
          error: 'Not found',
          message: `${entityType} with id ${id} not found` 
        });
      }
      
      const updatedEntity = {
        ...existingEntity,
        ...req.body,
        id, // Preserve original ID
        updatedAt: new Date().toISOString()
      };
      
      return res.json(updatedEntity);
    }
    
    if (method === 'DELETE') {
      // Delete operation - return success without actually deleting
      const existingEntity = DEMO_MOCK_DATA[entityType].find((item: any) => item.id === id);
      
      if (!existingEntity) {
        return res.status(404).json({ 
          error: 'Not found',
          message: `${entityType} with id ${id} not found` 
        });
      }
      
      return res.status(204).send();
    }
    
    next();
  };
}

/**
 * Combined demo middleware for both read and write operations
 */
export function demoMiddleware(entityType: keyof DemoMockData) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!FLAGS.DEMO_MODE) {
      return next();
    }

    // Handle read operations
    if (req.method === 'GET') {
      return demoReadMiddleware(entityType)(req, res, next);
    }
    
    // Handle write operations
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return demoWriteMiddleware(entityType)(req, res, next);
    }
    
    next();
  };
}

/**
 * Demo mode status endpoint
 */
export function demoStatusHandler(req: Request, res: Response) {
  if (!FLAGS.DEMO_MODE) {
    return res.status(404).json({ error: 'Demo mode not enabled' });
  }
  
  return res.json({
    demoMode: true,
    message: 'Demo mode is active - all data is mocked and not persisted',
    availableEntities: Object.keys(DEMO_MOCK_DATA),
    mockDataCounts: Object.entries(DEMO_MOCK_DATA).reduce((acc, [key, value]) => {
      acc[key] = value.length;
      return acc;
    }, {} as Record<string, number>)
  });
}