// OAuth Service for Public API Authentication
import { PrismaClient } from '@prisma/client';
import { OAuthApplication, OAuthToken, OAuthScope } from './types';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export class OAuthService {
  constructor(private prisma: PrismaClient) {}

  // Create OAuth application
  async createApplication(data: {
    name: string;
    description?: string;
    redirectUris: string[];
    scopes: OAuthScope[];
    organizationId: string;
    webhookUrl?: string;
  }): Promise<OAuthApplication> {
    const clientId = this.generateClientId();
    const clientSecret = this.generateClientSecret();

    const application = await this.prisma.oAuthApplication.create({
      data: {
        name: data.name,
        description: data.description,
        clientId,
        clientSecret: await this.hashSecret(clientSecret),
        redirectUris: JSON.stringify(data.redirectUris),
        scopes: JSON.stringify(data.scopes),
        organizationId: data.organizationId,
        webhookUrl: data.webhookUrl,
        isActive: true,
      }
    });

    return {
      ...this.transformApplication(application),
      clientSecret, // Only return plain secret on creation
    };
  }

  // Get OAuth applications for organization
  async getApplications(organizationId: string): Promise<OAuthApplication[]> {
    const applications = await this.prisma.oAuthApplication.findMany({
      where: {
        organizationId,
        isActive: true,
      },
      orderBy: { createdAt: 'desc' }
    });

    return applications.map(app => this.transformApplication(app));
  }

  // Get OAuth application by client ID
  async getApplicationByClientId(clientId: string): Promise<OAuthApplication | null> {
    const application = await this.prisma.oAuthApplication.findFirst({
      where: {
        clientId,
        isActive: true,
      }
    });

    return application ? this.transformApplication(application) : null;
  }

  // Update OAuth application
  async updateApplication(
    applicationId: string,
    organizationId: string,
    updates: Partial<{
      name: string;
      description: string;
      redirectUris: string[];
      scopes: OAuthScope[];
      webhookUrl: string;
      isActive: boolean;
    }>
  ): Promise<OAuthApplication> {
    const updateData: any = {};
    
    if (updates.name) updateData.name = updates.name;
    if (updates.description !== undefined) updateData.description = updates.description;
    if (updates.redirectUris) updateData.redirectUris = JSON.stringify(updates.redirectUris);
    if (updates.scopes) updateData.scopes = JSON.stringify(updates.scopes);
    if (updates.webhookUrl !== undefined) updateData.webhookUrl = updates.webhookUrl;
    if (updates.isActive !== undefined) updateData.isActive = updates.isActive;

    const application = await this.prisma.oAuthApplication.update({
      where: { id: applicationId },
      data: updateData
    });

    return this.transformApplication(application);
  }

  // Regenerate client secret
  async regenerateClientSecret(
    applicationId: string,
    organizationId: string
  ): Promise<{ clientSecret: string }> {
    const newSecret = this.generateClientSecret();
    
    await this.prisma.oAuthApplication.update({
      where: { id: applicationId },
      data: {
        clientSecret: await this.hashSecret(newSecret)
      }
    });

    // Revoke all existing tokens for this application
    await this.prisma.oAuthToken.updateMany({
      where: { applicationId },
      data: { isRevoked: true }
    });

    return { clientSecret: newSecret };
  }

  // Delete OAuth application
  async deleteApplication(applicationId: string, organizationId: string): Promise<void> {
    // Revoke all tokens first
    await this.prisma.oAuthToken.updateMany({
      where: { applicationId },
      data: { isRevoked: true }
    });

    // Soft delete application
    await this.prisma.oAuthApplication.update({
      where: { id: applicationId },
      data: { isActive: false }
    });
  }

  // Generate authorization code
  async generateAuthorizationCode(
    clientId: string,
    userId: string,
    scopes: OAuthScope[],
    redirectUri: string
  ): Promise<string> {
    const application = await this.getApplicationByClientId(clientId);
    if (!application) {
      throw new Error('Invalid client ID');
    }

    // Validate redirect URI
    const allowedUris = JSON.parse(application.redirectUris as any);
    if (!allowedUris.includes(redirectUri)) {
      throw new Error('Invalid redirect URI');
    }

    // Validate scopes
    const allowedScopes = JSON.parse(application.scopes as any);
    const invalidScopes = scopes.filter(scope => !allowedScopes.includes(scope));
    if (invalidScopes.length > 0) {
      throw new Error(`Invalid scopes: ${invalidScopes.join(', ')}`);
    }

    // Generate authorization code (short-lived)
    const code = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.prisma.oAuthAuthorizationCode.create({
      data: {
        code,
        applicationId: application.id,
        userId,
        scopes: JSON.stringify(scopes),
        redirectUri,
        expiresAt,
      }
    });

    return code;
  }

  // Exchange authorization code for tokens
  async exchangeCodeForTokens(
    code: string,
    clientId: string,
    clientSecret: string,
    redirectUri: string
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
    scope: string;
  }> {
    // Verify client credentials
    const application = await this.prisma.oAuthApplication.findFirst({
      where: { clientId, isActive: true }
    });

    if (!application || !(await this.verifySecret(clientSecret, application.clientSecret))) {
      throw new Error('Invalid client credentials');
    }

    // Find and validate authorization code
    const authCode = await this.prisma.oAuthAuthorizationCode.findFirst({
      where: {
        code,
        applicationId: application.id,
        redirectUri,
        isUsed: false,
        expiresAt: { gt: new Date() }
      }
    });

    if (!authCode) {
      throw new Error('Invalid or expired authorization code');
    }

    // Mark code as used
    await this.prisma.oAuthAuthorizationCode.update({
      where: { id: authCode.id },
      data: { isUsed: true }
    });

    // Generate tokens
    const accessToken = this.generateAccessToken(
      authCode.userId,
      application.id,
      JSON.parse(authCode.scopes)
    );
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour

    // Store token
    await this.prisma.oAuthToken.create({
      data: {
        applicationId: application.id,
        userId: authCode.userId,
        accessToken: await this.hashSecret(accessToken),
        refreshToken: await this.hashSecret(refreshToken),
        scopes: authCode.scopes,
        expiresAt,
      }
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 3600,
      scope: JSON.parse(authCode.scopes).join(' ')
    };
  }

  // Refresh access token
  async refreshAccessToken(
    refreshToken: string,
    clientId: string,
    clientSecret: string
  ): Promise<{
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
    scope: string;
  }> {
    // Verify client credentials
    const application = await this.prisma.oAuthApplication.findFirst({
      where: { clientId, isActive: true }
    });

    if (!application || !(await this.verifySecret(clientSecret, application.clientSecret))) {
      throw new Error('Invalid client credentials');
    }

    // Find token by refresh token
    const hashedRefreshToken = await this.hashSecret(refreshToken);
    const token = await this.prisma.oAuthToken.findFirst({
      where: {
        applicationId: application.id,
        refreshToken: hashedRefreshToken,
        isRevoked: false,
      }
    });

    if (!token) {
      throw new Error('Invalid refresh token');
    }

    // Generate new tokens
    const newAccessToken = this.generateAccessToken(
      token.userId,
      application.id,
      JSON.parse(token.scopes)
    );
    const newRefreshToken = crypto.randomBytes(64).toString('hex');
    const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour

    // Update token
    await this.prisma.oAuthToken.update({
      where: { id: token.id },
      data: {
        accessToken: await this.hashSecret(newAccessToken),
        refreshToken: await this.hashSecret(newRefreshToken),
        expiresAt,
      }
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      tokenType: 'Bearer',
      expiresIn: 3600,
      scope: JSON.parse(token.scopes).join(' ')
    };
  }

  // Verify access token
  async verifyAccessToken(accessToken: string): Promise<{
    userId: string;
    applicationId: string;
    scopes: OAuthScope[];
    organizationId: string;
  } | null> {
    try {
      const decoded = jwt.verify(accessToken, process.env.JWT_SECRET!) as any;
      
      // Check if token exists and is not revoked
      const hashedToken = await this.hashSecret(accessToken);
      const token = await this.prisma.oAuthToken.findFirst({
        where: {
          accessToken: hashedToken,
          isRevoked: false,
          expiresAt: { gt: new Date() }
        },
        include: {
          application: true,
          user: true
        }
      });

      if (!token || !token.application.isActive) {
        return null;
      }

      return {
        userId: token.userId,
        applicationId: token.applicationId,
        scopes: JSON.parse(token.scopes),
        organizationId: token.user.orgId
      };
    } catch {
      return null;
    }
  }

  // Revoke token
  async revokeToken(token: string, clientId: string, clientSecret: string): Promise<void> {
    // Verify client credentials
    const application = await this.prisma.oAuthApplication.findFirst({
      where: { clientId, isActive: true }
    });

    if (!application || !(await this.verifySecret(clientSecret, application.clientSecret))) {
      throw new Error('Invalid client credentials');
    }

    // Hash token and mark as revoked
    const hashedToken = await this.hashSecret(token);
    await this.prisma.oAuthToken.updateMany({
      where: {
        OR: [
          { accessToken: hashedToken },
          { refreshToken: hashedToken }
        ],
        applicationId: application.id
      },
      data: { isRevoked: true }
    });
  }

  // Get active tokens for application
  async getActiveTokens(applicationId: string): Promise<OAuthToken[]> {
    const tokens = await this.prisma.oAuthToken.findMany({
      where: {
        applicationId,
        isRevoked: false,
        expiresAt: { gt: new Date() }
      },
      include: {
        user: {
          select: { id: true, email: true, name: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return tokens.map(token => ({
      id: token.id,
      applicationId: token.applicationId,
      userId: token.userId,
      accessToken: '***', // Never return actual tokens
      refreshToken: '***',
      scopes: JSON.parse(token.scopes),
      expiresAt: token.expiresAt,
      createdAt: token.createdAt,
    }));
  }

  // Private helper methods
  private generateClientId(): string {
    return `app_${crypto.randomBytes(16).toString('hex')}`;
  }

  private generateClientSecret(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private generateAccessToken(userId: string, applicationId: string, scopes: OAuthScope[]): string {
    return jwt.sign(
      {
        sub: userId,
        aud: applicationId,
        scope: scopes.join(' '),
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
      },
      process.env.JWT_SECRET!
    );
  }

  private async hashSecret(secret: string): Promise<string> {
    return crypto.createHash('sha256').update(secret).digest('hex');
  }

  private async verifySecret(plainSecret: string, hashedSecret: string): Promise<boolean> {
    const hash = await this.hashSecret(plainSecret);
    return hash === hashedSecret;
  }

  private transformApplication(app: any): OAuthApplication {
    return {
      id: app.id,
      name: app.name,
      description: app.description,
      clientId: app.clientId,
      clientSecret: '***', // Never return actual secret
      redirectUris: JSON.parse(app.redirectUris),
      scopes: JSON.parse(app.scopes),
      organizationId: app.organizationId,
      isActive: app.isActive,
      webhookUrl: app.webhookUrl,
      createdAt: app.createdAt,
      updatedAt: app.updatedAt,
    };
  }
}