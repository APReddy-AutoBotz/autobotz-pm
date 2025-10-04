import { beforeAll, afterAll, beforeEach } from 'vitest';
import { execSync } from 'child_process';
import { PrismaClient } from '@autobotz-pm/db';
import { createServer } from '../../apps/api/src/index.js';
import type { Express } from 'express';
import { hashPassword } from '../../apps/api/src/auth/utils';

export let app: Express;
export let prisma: PrismaClient;
export const TEST_PORT = 3001;

// Helper functions for test data creation
export async function createTestOrganization(name = 'Test Organization') {
  return await prisma.organization.create({
    data: {
      name,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  });
}

export async function createTestUser(orgId: string, role: 'ADMIN' | 'MEMBER' | 'VIEWER' = 'MEMBER', email?: string) {
  const userEmail = email || `test-${Date.now()}@example.com`;
  const passwordHash = await hashPassword('testpassword123');
  
  return await prisma.user.create({
    data: {
      email: userEmail,
      passwordHash,
      name: 'Test User',
      role,
      orgId,
      createdAt: new Date(),
      updatedAt: new Date()
    }
  });
}

export async function cleanupTestData() {
  // Clean up in reverse dependency order
  await prisma.auditLog.deleteMany();
  await prisma.customValue.deleteMany();
  await prisma.customField.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.list.deleteMany();
  await prisma.board.deleteMany();
  await prisma.project.deleteMany();
  await prisma.apiToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
}

beforeAll(async () => {
  // Set test environment
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'file:./test.db';
  process.env.JWT_SECRET = 'test-secret-key-for-e2e-testing';
  process.env.PORT = TEST_PORT.toString();
  
  // Initialize database
  prisma = new PrismaClient();
  
  // Run migrations
  execSync('npx prisma migrate deploy', { 
    cwd: './packages/db',
    stdio: 'inherit' 
  });
  
  // Create server instance
  app = createServer();
});

beforeEach(async () => {
  // Clean database before each test
  await prisma.auditLog.deleteMany();
  await prisma.customValue.deleteMany();
  await prisma.customField.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.list.deleteMany();
  await prisma.board.deleteMany();
  await prisma.project.deleteMany();
  await prisma.apiToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});