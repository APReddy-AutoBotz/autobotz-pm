export interface TestUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
  orgId: string;
}

export interface TestOrganization {
  id: string;
  name: string;
}

export class TestDataManager {
  private testCounter = 0;

  constructor() {
    // Mock implementation for E2E tests
  }

  async createTestOrganization(name = 'Test Organization'): Promise<TestOrganization> {
    this.testCounter++;
    return {
      id: `test-org-${this.testCounter}-${Date.now()}`,
      name: `${name} ${this.testCounter}`
    };
  }

  async createTestUser(
    orgId: string, 
    role: 'ADMIN' | 'MEMBER' | 'VIEWER' = 'MEMBER', 
    email?: string
  ): Promise<TestUser> {
    this.testCounter++;
    const userEmail = email || `test-user-${this.testCounter}@example.com`;
    
    return {
      id: `test-user-${this.testCounter}-${Date.now()}`,
      email: userEmail,
      name: `Test User ${this.testCounter}`,
      role,
      orgId
    };
  }

  async createTestProject(orgId: string, name = 'Test Project') {
    this.testCounter++;
    return {
      id: `test-project-${this.testCounter}-${Date.now()}`,
      name: `${name} ${this.testCounter}`,
      description: 'Test project description',
      orgId
    };
  }

  async cleanupTestData() {
    // Mock cleanup - no actual database operations needed
    this.testCounter = 0;
  }

  async disconnect() {
    // Mock disconnect - no actual database operations needed
  }
}