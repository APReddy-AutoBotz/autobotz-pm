import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

export async function createTestOrg(data: Partial<any> = {}) {
  return await prisma.organization.create({
    data: {
      name: data.name || 'Test Organization',
      ...data
    }
  });
}

export async function createTestUser(data: { orgId: string; [key: string]: any }) {
  const user = await prisma.user.create({
    data: {
      email: data.email || 'test@example.com',
      passwordHash: data.passwordHash || 'hashed_password',
      name: data.name || 'Test User',
      role: data.role || 'MEMBER',
      orgId: data.orgId,
      ...data
    }
  });

  const token = jwt.sign(
    { userId: user.id, orgId: user.orgId },
    process.env.JWT_SECRET || 'test-secret',
    { expiresIn: '24h' }
  );

  return { ...user, token };
}

export async function createTestProject(data: { orgId: string; [key: string]: any }) {
  return await prisma.project.create({
    data: {
      name: data.name || 'Test Project',
      description: data.description || 'Test project description',
      orgId: data.orgId,
      ...data
    }
  });
}
