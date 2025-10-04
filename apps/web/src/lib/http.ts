import { FLAGS } from '../config/flags';

export const API_BASE = import.meta.env.VITE_API_BASE || '/api';
export const DEMO_MODE = FLAGS.DEMO_MODE;

// Proxy configuration status
let proxyStatus: 'unknown' | 'working' | 'failed' = 'unknown';

// Check proxy health
async function checkProxyHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`, { 
      method: 'GET',
      signal: AbortSignal.timeout(5000) // 5 second timeout
    });
    proxyStatus = response.ok ? 'working' : 'failed';
    return response.ok;
  } catch (error) {
    proxyStatus = 'failed';
    console.warn('🔧 Proxy health check failed:', error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

// Initialize proxy check
if (import.meta.env.DEV) {
  checkProxyHealth().then(isHealthy => {
    if (!isHealthy && !DEMO_MODE) {
      console.warn(`
🔧 Development Setup Issue Detected:

The API proxy to localhost:3002 is not responding. This usually means:
1. The API server is not running (run: pnpm dev:api)
2. The API server is running on a different port
3. There's a network connectivity issue

Solutions:
- Run 'pnpm dev' to start both web and API servers
- Or set VITE_DEMO_MODE=true in your .env file for demo mode
- Check that the API server is running on port 3002

Current proxy status: ${proxyStatus}
Demo mode: ${DEMO_MODE ? 'enabled' : 'disabled'}
      `);
    } else if (isHealthy) {
      console.log('🔧 API proxy is working correctly');
    }
  });
}

// Demo data for fallback when API is unavailable
export function getDemo<T>(path: string): T {
  // Projects
  if (path.startsWith('/projects')) {
    if (path.includes('/boards')) {
      return {
        data: [
          {
            id: 'demo-board-1',
            name: 'Development Board',
            type: 'KANBAN',
            projectId: 'demo-project-1',
            columns: [
              { id: 'col-1', name: 'To Do', order: 0 },
              { id: 'col-2', name: 'In Progress', order: 1 },
              { id: 'col-3', name: 'Review', order: 2 },
              { id: 'col-4', name: 'Done', order: 3 }
            ],
            createdAt: new Date('2024-01-15').toISOString()
          }
        ],
        total: 1
      } as unknown as T;
    }
    
    return {
      data: [
        {
          id: 'demo-project-1',
          name: 'Demo Project Alpha',
          description: 'A sample project to demonstrate the platform capabilities',
          status: 'active',
          organizationId: 'demo-org',
          ownerId: 'demo-user-1',
          createdAt: new Date('2024-01-15').toISOString(),
          updatedAt: new Date('2024-01-20').toISOString()
        },
        {
          id: 'demo-project-2',
          name: 'Demo Project Beta',
          description: 'Another sample project for testing features',
          status: 'planning',
          organizationId: 'demo-org',
          ownerId: 'demo-user-2',
          createdAt: new Date('2024-02-01').toISOString(),
          updatedAt: new Date('2024-02-05').toISOString()
        }
      ],
      total: 2
    } as unknown as T;
  }
  
  // Tasks
  if (path.startsWith('/tasks')) {
    return {
      data: [
        {
          id: 'demo-task-1',
          title: 'Design user interface mockups',
          description: 'Create wireframes and visual designs for the main dashboard',
          status: 'in_progress',
          priority: 'high',
          projectId: 'demo-project-1',
          boardId: 'demo-board-1',
          assigneeId: 'demo-user-1',
          createdAt: new Date('2024-01-16').toISOString(),
          updatedAt: new Date('2024-01-19').toISOString(),
          dueDate: new Date('2024-01-25').toISOString()
        },
        {
          id: 'demo-task-2',
          title: 'Implement authentication system',
          description: 'Set up user login, registration, and session management',
          status: 'todo',
          priority: 'medium',
          projectId: 'demo-project-1',
          boardId: 'demo-board-1',
          assigneeId: 'demo-user-2',
          createdAt: new Date('2024-01-17').toISOString(),
          updatedAt: new Date('2024-01-17').toISOString(),
          dueDate: new Date('2024-01-30').toISOString()
        }
      ],
      total: 2
    } as unknown as T;
  }
  
  // Documents
  if (path.startsWith('/documents')) {
    return {
      data: [
        {
          id: 'demo-doc-1',
          title: 'Business Requirements Document - Alpha Project',
          type: 'BRD',
          status: 'draft',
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
          projectId: 'demo-project-1',
          authorId: 'demo-user-1',
          organizationId: 'demo-org',
          createdAt: new Date('2024-01-16').toISOString(),
          updatedAt: new Date('2024-01-18').toISOString()
        }
      ],
      total: 1
    } as unknown as T;
  }
  
  // Templates
  if (path.startsWith('/templates')) {
    return {
      data: [
        {
          id: 'demo-template-1',
          name: 'Standard BRD Template',
          type: 'BRD',
          description: 'Comprehensive business requirements template',
          organizationId: 'demo-org',
          isDefault: true,
          structure: {
            sections: [
              { id: 'intro', title: 'Introduction', required: true, placeholder: 'Project overview and context' },
              { id: 'objectives', title: 'Business Objectives', required: true, placeholder: 'Key business goals' },
              { id: 'requirements', title: 'Functional Requirements', required: true, placeholder: 'Detailed requirements' }
            ]
          },
          createdAt: new Date('2024-01-10').toISOString()
        },
        {
          id: 'demo-template-2',
          name: 'Process Definition Template',
          type: 'PDD',
          description: 'Standard process definition document template',
          organizationId: 'demo-org',
          isDefault: false,
          structure: {
            sections: [
              { id: 'overview', title: 'Process Overview', required: true, placeholder: 'High-level process description' },
              { id: 'steps', title: 'Process Steps', required: true, placeholder: 'Detailed step-by-step process' },
              { id: 'roles', title: 'Roles and Responsibilities', required: true, placeholder: 'Who does what' }
            ]
          },
          createdAt: new Date('2024-01-12').toISOString()
        }
      ],
      total: 2
    } as unknown as T;
  }
  
  // Flows
  if (path.startsWith('/flows')) {
    return {
      data: [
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
            ],
            metadata: {
              title: 'Current Registration Process',
              description: 'As-Is state of user registration'
            }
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
            ],
            metadata: {
              title: 'Improved Registration Process',
              description: 'To-Be state with OAuth integration',
              improvements: ['OAuth integration', 'Reduced form fields', 'Faster onboarding']
            }
          },
          projectId: 'demo-project-1',
          authorId: 'demo-user-1',
          organizationId: 'demo-org',
          createdAt: new Date('2024-01-17').toISOString()
        }
      ],
      total: 1
    } as unknown as T;
  }
  
  // Transcripts
  if (path.startsWith('/transcripts')) {
    return {
      data: [
        {
          id: 'demo-transcript-1',
          filename: 'Meeting_2024-01-15.txt',
          originalName: 'Project Kickoff Meeting.txt',
          content: 'Demo meeting transcript content discussing project requirements and timeline...',
          size: 2048,
          uploadedBy: 'demo-user-1',
          createdAt: new Date('2024-01-15').toISOString()
        }
      ],
      total: 1
    } as unknown as T;
  }
  
  // Users/Organizations
  if (path.startsWith('/users') || path.startsWith('/organizations')) {
    return {
      data: [
        {
          id: 'demo-user-1',
          email: 'alice@demo.com',
          name: 'Alice Johnson',
          role: 'admin',
          organizationId: 'demo-org',
          avatar: null,
          isActive: true,
          createdAt: new Date('2024-01-01').toISOString()
        }
      ],
      total: 1
    } as unknown as T;
  }
  
  // Default empty response with proper structure
  return {
    data: [],
    total: 0
  } as unknown as T;
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { 
      credentials: 'include',
      signal: AbortSignal.timeout(10000), // 10 second timeout
      ...init 
    });
    
    if (res.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for', path);
      return getDemo<T>(path);
    }
    
    if (!res.ok) {
      if (DEMO_MODE) {
        console.warn('🔧 API error → demo mode for', path);
        return getDemo<T>(path);
      }
      
      // Provide helpful error messages
      let errorMessage = `${res.status} ${res.statusText}`;
      if (res.status === 502 || res.status === 503) {
        errorMessage += ' - API server may be down. Try running "pnpm dev:api" or enable demo mode.';
      } else if (res.status === 404) {
        errorMessage += ` - Endpoint ${path} not found`;
      }
      
      throw new Error(errorMessage);
    }
    
    return res.json() as Promise<T>;
  } catch (error) {
    if (DEMO_MODE) {
      console.warn('🔧 Network error → demo mode for', path);
      return getDemo<T>(path);
    }
    
    // Enhanced error handling for development
    if (error instanceof Error) {
      if (error.name === 'AbortError' || error.message.includes('timeout')) {
        throw new Error(`Request timeout for ${path}. API server may be slow or down.`);
      } else if (error.message.includes('fetch')) {
        throw new Error(`Network error for ${path}. Check if API server is running on port 3002.`);
      }
    }
    
    throw error;
  }
}

export async function apiPost<T>(path: string, data?: any, init?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers
      },
      credentials: 'include',
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(15000), // 15 second timeout for POST requests
      ...init
    });
    
    if (res.status === 401 && DEMO_MODE) {
      console.warn('🔧 API 401 → demo mode for POST', path);
      return getDemo<T>(path);
    }
    
    if (!res.ok) {
      if (DEMO_MODE) {
        console.warn('🔧 API error → demo mode for POST', path);
        return getDemo<T>(path);
      }
      
      // Provide helpful error messages
      let errorMessage = `${res.status} ${res.statusText}`;
      if (res.status === 502 || res.status === 503) {
        errorMessage += ' - API server may be down. Try running "pnpm dev:api" or enable demo mode.';
      } else if (res.status === 400) {
        errorMessage += ' - Invalid request data';
      } else if (res.status === 422) {
        errorMessage += ' - Validation error';
      }
      
      throw new Error(errorMessage);
    }
    
    return res.json() as Promise<T>;
  } catch (error) {
    if (DEMO_MODE) {
      console.warn('🔧 Network error → demo mode for POST', path);
      return getDemo<T>(path);
    }
    
    // Enhanced error handling for development
    if (error instanceof Error) {
      if (error.name === 'AbortError' || error.message.includes('timeout')) {
        throw new Error(`Request timeout for POST ${path}. API server may be slow or down.`);
      } else if (error.message.includes('fetch')) {
        throw new Error(`Network error for POST ${path}. Check if API server is running on port 3002.`);
      }
    }
    
    throw error;
  }
}