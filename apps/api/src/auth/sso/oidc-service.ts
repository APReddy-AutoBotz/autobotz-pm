import { Issuer, Client, generators } from 'openid-client';
import { SSOConfig, OIDCTokens, OIDCUserInfo, AuthResult, JITProvisioningData } from './types';
import { UserService } from '../service';
import { AuditService } from '../../audit/service';
import { logger } from '../../lib/logger';

export class OIDCService {
  private clients: Map<string, Client> = new Map();
  private codeVerifiers: Map<string, string> = new Map();
  
  constructor(
    private userService: UserService,
    private auditService: AuditService
  ) {}

  async configureOIDC(orgId: string, config: SSOConfig): Promise<void> {
    if (config.provider !== 'oidc') {
      throw new Error('Invalid provider type for OIDC configuration');
    }

    try {
      const issuer = await Issuer.discover(config.ssoUrl);
      
      const client = new issuer.Client({
        client_id: process.env.OIDC_CLIENT_ID!,
        client_secret: process.env.OIDC_CLIENT_SECRET!,
        redirect_uris: [`${process.env.API_BASE_URL}/auth/sso/oidc/callback/${orgId}`],
        response_types: ['code']
      });

      this.clients.set(orgId, client);
      
      await this.auditService.log({
        action: 'sso.oidc.configured',
        entityType: 'organization',
        entityId: orgId,
        metadata: { issuer: issuer.issuer },
        orgId
      });
    } catch (error) {
      logger.error('OIDC configuration failed', { error: error.message, orgId });
      throw new Error('Failed to configure OIDC');
    }
  }

  async getAuthorizationURL(orgId: string, state?: string): Promise<{ url: string; codeVerifier: string }> {
    const client = this.clients.get(orgId);
    if (!client) {
      throw new Error('OIDC not configured for organization');
    }

    const codeVerifier = generators.codeVerifier();
    const codeChallenge = generators.codeChallenge(codeVerifier);
    
    const sessionId = generators.random();
    this.codeVerifiers.set(sessionId, codeVerifier);

    const url = client.authorizationUrl({
      scope: 'openid email profile groups',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state: state || sessionId
    });

    return { url, codeVerifier: sessionId };
  }

  async handleCallback(orgId: string, code: string, state: string): Promise<AuthResult> {
    const client = this.clients.get(orgId);
    if (!client) {
      throw new Error('OIDC not configured for organization');
    }

    const codeVerifier = this.codeVerifiers.get(state);
    if (!codeVerifier) {
      throw new Error('Invalid or expired state parameter');
    }

    try {
      const tokenSet = await client.callback(
        `${process.env.API_BASE_URL}/auth/sso/oidc/callback/${orgId}`,
        { code, state },
        { code_verifier: codeVerifier }
      );

      const userInfo = await client.userinfo(tokenSet.access_token!);
      
      const userData = this.extractUserData(userInfo, orgId);
      const authResult = await this.processAuthentication(userData, orgId);
      
      // Clean up code verifier
      this.codeVerifiers.delete(state);
      
      await this.auditService.log({
        action: 'sso.oidc.login',
        entityType: 'user',
        entityId: authResult.user.id,
        metadata: { 
          ssoId: authResult.user.ssoId,
          isNewUser: authResult.isNewUser 
        },
        orgId,
        userId: authResult.user.id
      });

      return authResult;
    } catch (error) {
      logger.error('OIDC callback failed', { error: error.message, orgId });
      throw new Error('OIDC authentication failed');
    }
  }

  private extractUserData(userInfo: OIDCUserInfo, orgId: string): JITProvisioningData {
    return {
      email: userInfo.email,
      firstName: userInfo.given_name || '',
      lastName: userInfo.family_name || '',
      groups: userInfo.groups,
      ssoId: userInfo.sub,
      organizationId: orgId
    };
  }

  private async processAuthentication(userData: JITProvisioningData, orgId: string): Promise<AuthResult> {
    // Check if user exists by SSO ID
    let user = await this.userService.findBySSOId(userData.ssoId, orgId);
    let isNewUser = false;

    if (!user) {
      // Check if user exists by email
      user = await this.userService.findByEmail(userData.email, orgId);
      
      if (user) {
        // Link existing user to SSO
        user = await this.userService.linkSSO(user.id, userData.ssoId);
      } else {
        // Create new user via JIT provisioning
        const config = await this.getSSOConfig(orgId);
        if (!config.jitProvisioning) {
          throw new Error('User not found and JIT provisioning is disabled');
        }
        
        user = await this.userService.createFromSSO(userData);
        isNewUser = true;
      }
    }

    const token = await this.userService.generateToken(user.id);
    
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        orgId: user.orgId,
        ssoId: user.ssoId
      },
      token,
      isNewUser
    };
  }

  private async getSSOConfig(orgId: string): Promise<SSOConfig> {
    // This would fetch from database - simplified for implementation
    throw new Error('Method not implemented - would fetch SSO config from database');
  }
}