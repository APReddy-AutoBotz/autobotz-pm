import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import type { CreateApiTokenRequest, UpdateApiTokenRequest, ListApiTokensRequest, ApiPermission } from './validation.js';

export class ApiTokenService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Generate a secure API token
   */
  private generateToken(): string {
    return `apm_${crypto.randomBytes(32).toString('hex')}`;
  }

  /**
   * Create a new API token
   */
  async createToken(orgId: string, data: CreateApiTokenRequest) {
    const token = this.generateToken();
    
    const apiToken = await this.prisma.apiToken.create({
      data: {
        name: data.name,
        token,
        permissions: JSON.stringify(data.permissions),
        orgId,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      },
      select: {
        id: true,
        name: true,
        token: true, // Only return token on creation
        permissions: true,
        createdAt: true,
        expiresAt: true,
        lastUsed: true,
      },
    });

    return {
      ...apiToken,
      permissions: JSON.parse(apiToken.permissions) as ApiPermission[],
    };
  }

  /**
   * List API tokens for an organization
   */
  async listTokens(orgId: string, params: ListApiTokensRequest) {
    const { page, limit, search } = params;
    const skip = (page - 1) * limit;

    const where = {
      orgId,
      ...(search && {
        name: {
          contains: search,
          mode: 'insensitive' as const,
        },
      }),
    };

    const [tokens, total] = await Promise.all([
      this.prisma.apiToken.findMany({
        where,
        select: {
          id: true,
          name: true,
          permissions: true,
          createdAt: true,
          expiresAt: true,
          lastUsed: true,
          // Don't return the actual token in list
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.apiToken.count({ where }),
    ]);

    return {
      tokens: tokens.map(token => ({
        ...token,
        permissions: JSON.parse(token.permissions) as ApiPermission[],
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get a specific API token by ID
   */
  async getToken(orgId: string, tokenId: string) {
    const token = await this.prisma.apiToken.findFirst({
      where: {
        id: tokenId,
        orgId,
      },
      select: {
        id: true,
        name: true,
        permissions: true,
        createdAt: true,
        expiresAt: true,
        lastUsed: true,
      },
    });

    if (!token) {
      return null;
    }

    return {
      ...token,
      permissions: JSON.parse(token.permissions) as ApiPermission[],
    };
  }

  /**
   * Update an API token
   */
  async updateToken(orgId: string, tokenId: string, data: UpdateApiTokenRequest) {
    const token = await this.prisma.apiToken.findFirst({
      where: {
        id: tokenId,
        orgId,
      },
    });

    if (!token) {
      return null;
    }

    const updated = await this.prisma.apiToken.update({
      where: { id: tokenId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.permissions && { permissions: JSON.stringify(data.permissions) }),
        ...(data.expiresAt !== undefined && { 
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null 
        }),
      },
      select: {
        id: true,
        name: true,
        permissions: true,
        createdAt: true,
        expiresAt: true,
        lastUsed: true,
      },
    });

    return {
      ...updated,
      permissions: JSON.parse(updated.permissions) as ApiPermission[],
    };
  }

  /**
   * Delete an API token
   */
  async deleteToken(orgId: string, tokenId: string): Promise<boolean> {
    const token = await this.prisma.apiToken.findFirst({
      where: {
        id: tokenId,
        orgId,
      },
    });

    if (!token) {
      return false;
    }

    await this.prisma.apiToken.delete({
      where: { id: tokenId },
    });

    return true;
  }

  /**
   * Validate an API token and return its details
   */
  async validateToken(tokenString: string) {
    const token = await this.prisma.apiToken.findUnique({
      where: { token: tokenString },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!token) {
      return null;
    }

    // Check if token is expired
    if (token.expiresAt && token.expiresAt < new Date()) {
      return null;
    }

    // Update last used timestamp
    await this.prisma.apiToken.update({
      where: { id: token.id },
      data: { lastUsed: new Date() },
    });

    return {
      id: token.id,
      name: token.name,
      permissions: JSON.parse(token.permissions) as ApiPermission[],
      orgId: token.orgId,
      organization: token.organization,
    };
  }

  /**
   * Check if a token has a specific permission
   */
  hasPermission(tokenPermissions: ApiPermission[], requiredPermission: ApiPermission): boolean {
    return tokenPermissions.includes(requiredPermission);
  }

  /**
   * Get token usage statistics
   */
  async getTokenUsage(orgId: string, tokenId: string) {
    const token = await this.prisma.apiToken.findFirst({
      where: {
        id: tokenId,
        orgId,
      },
      select: {
        id: true,
        name: true,
        createdAt: true,
        lastUsed: true,
        expiresAt: true,
      },
    });

    if (!token) {
      return null;
    }

    // Calculate usage metrics
    const now = new Date();
    const daysSinceCreated = Math.floor((now.getTime() - token.createdAt.getTime()) / (1000 * 60 * 60 * 24));
    const daysSinceLastUsed = token.lastUsed 
      ? Math.floor((now.getTime() - token.lastUsed.getTime()) / (1000 * 60 * 60 * 24))
      : null;
    const isExpired = token.expiresAt ? token.expiresAt < now : false;
    const daysUntilExpiry = token.expiresAt 
      ? Math.floor((token.expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    return {
      ...token,
      usage: {
        daysSinceCreated,
        daysSinceLastUsed,
        isExpired,
        daysUntilExpiry,
        hasBeenUsed: !!token.lastUsed,
      },
    };
  }
}
