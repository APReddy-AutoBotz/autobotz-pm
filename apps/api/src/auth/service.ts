import { db } from '../lib/db.js';
import { hashPassword, verifyPassword, generateToken, type UserPayload } from './utils.js';
import type { LoginRequest, RegisterRequest } from './validation.js';

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    orgId: string;
    organizationName: string;
  };
  token: string;
  expiresAt: Date;
}

/**
 * Authenticate user with email and password
 */
export async function loginUser(data: LoginRequest): Promise<AuthResponse> {
  const { email, password } = data;

  // Find user by email
  const user = await db.user.findUnique({
    where: { email },
    include: {
      organization: {
        select: { name: true }
      }
    }
  });

  if (!user) {
    throw new Error('Invalid email or password');
  }

  // Verify password
  const isValidPassword = await verifyPassword(user.passwordHash, password);
  if (!isValidPassword) {
    throw new Error('Invalid email or password');
  }

  // Generate JWT token
  const payload: UserPayload = {
    userId: user.id,
    email: user.email,
    orgId: user.orgId,
    role: user.role
  };

  const { token, expiresAt } = generateToken(payload);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      orgId: user.orgId,
      organizationName: user.organization.name
    },
    token,
    expiresAt
  };
}

/**
 * Register a new user and organization
 */
export async function registerUser(data: RegisterRequest): Promise<AuthResponse> {
  const { email, password, name, organizationName } = data;

  // Check if user already exists
  const existingUser = await db.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    throw new Error('User with this email already exists');
  }

  // Hash password
  const passwordHash = await hashPassword(password);

  // Create organization and user in a transaction
  const result = await db.$transaction(async (tx: any) => {
    // Create organization
    const organization = await tx.organization.create({
      data: {
        name: organizationName
      }
    });

    // Create user as admin of the organization
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: 'ADMIN',
        orgId: organization.id
      }
    });

    return { user, organization };
  });

  // Generate JWT token
  const payload: UserPayload = {
    userId: result.user.id,
    email: result.user.email,
    orgId: result.user.orgId,
    role: result.user.role
  };

  const { token, expiresAt } = generateToken(payload);

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.user.role,
      orgId: result.user.orgId,
      organizationName: result.organization.name
    },
    token,
    expiresAt
  };
}

/**
 * Get user profile by ID
 */
export async function getUserProfile(userId: string): Promise<AuthResponse['user']> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      organization: {
        select: { name: true }
      }
    }
  });

  if (!user) {
    throw new Error('User not found');
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    orgId: user.orgId,
    organizationName: user.organization.name
  };
}

/**
 * Request password reset (placeholder implementation)
 * In a real implementation, this would send an email with a reset link
 */
export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  // Check if user exists
  await db.user.findUnique({
    where: { email }
  });

  // Always return success to prevent email enumeration
  // In production, you would send an email only if user exists
  return {
    message: 'If an account with that email exists, a password reset link has been sent.'
  };
}

/**
 * Reset password with token (placeholder implementation)
 * In a real implementation, this would verify a secure reset token
 */
export async function resetPassword(_token: string, _newPassword: string): Promise<{ message: string }> {
  // This is a placeholder implementation
  // In production, you would:
  // 1. Verify the reset token
  // 2. Find the user associated with the token
  // 3. Update their password
  // 4. Invalidate the reset token
  
  throw new Error('Password reset functionality not yet implemented');
}
