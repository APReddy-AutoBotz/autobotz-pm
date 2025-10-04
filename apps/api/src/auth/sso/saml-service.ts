import * as saml2 from 'saml2-js';
import { SSOConfig, SAMLResponse, AuthResult, JITProvisioningData } from './types';
import { UserService } from '../service';
import { AuditService } from '../../audit/service';
import { logger } from '../../lib/logger';

export class SAMLService {
  private providers: Map<string, saml2.ServiceProvider> = new Map();
  
  constructor(
    private userService: UserService,
    private auditService: AuditService
  ) {}

  async configureSAML(orgId: string, config: SSOConfig): Promise<void> {
    if (config.provider !== 'saml') {
      throw new Error('Invalid provider type for SAML configuration');
    }

    const sp = new saml2.ServiceProvider({
      entity_id: config.entityId,
      private_key: process.env.SAML_PRIVATE_KEY!,
      certificate: process.env.SAML_CERTIFICATE!,
      assert_endpoint: `${process.env.API_BASE_URL}/auth/sso/saml/acs/${orgId}`,
      force_authn: false,
      auth_context: {
        comparison: 'exact',
        class_refs: ['urn:oasis:names:tc:SAML:1.0:am:password']
      },
      nameid_format: 'urn:oasis:names:tc:SAML:2.0:nameid-format:emailAddress',
      sign_get_request: false,
      allow_unencrypted_assertion: false
    });

    this.providers.set(orgId, sp);
    
    await this.auditService.log({
      action: 'sso.saml.configured',
      entityType: 'organization',
      entityId: orgId,
      metadata: { entityId: config.entityId },
      orgId
    });
  }

  async getLoginURL(orgId: string, relayState?: string): Promise<string> {
    const sp = this.providers.get(orgId);
    if (!sp) {
      throw new Error('SAML not configured for organization');
    }

    const config = await this.getSSOConfig(orgId);
    const idp = new saml2.IdentityProvider({
      sso_login_url: config.ssoUrl,
      sso_logout_url: config.ssoUrl,
      certificates: [config.certificate]
    });

    return new Promise((resolve, reject) => {
      sp.create_login_request_url(idp, { relay_state: relayState }, (err, loginUrl) => {
        if (err) reject(err);
        else resolve(loginUrl);
      });
    });
  }

  async handleSAMLResponse(orgId: string, samlResponse: string, relayState?: string): Promise<AuthResult> {
    const sp = this.providers.get(orgId);
    if (!sp) {
      throw new Error('SAML not configured for organization');
    }

    const config = await this.getSSOConfig(orgId);
    const idp = new saml2.IdentityProvider({
      sso_login_url: config.ssoUrl,
      sso_logout_url: config.ssoUrl,
      certificates: [config.certificate]
    });

    return new Promise((resolve, reject) => {
      sp.post_assert(idp, { request_body: { SAMLResponse: samlResponse } }, async (err, samlResponseData) => {
        if (err) {
          logger.error('SAML assertion failed', { error: err.message, orgId });
          return reject(new Error('SAML authentication failed'));
        }

        try {
          const userData = this.extractUserData(samlResponseData, config);
          const authResult = await this.processAuthentication(userData, orgId);
          
          await this.auditService.log({
            action: 'sso.saml.login',
            entityType: 'user',
            entityId: authResult.user.id,
            metadata: { 
              ssoId: authResult.user.ssoId,
              isNewUser: authResult.isNewUser 
            },
            orgId,
            userId: authResult.user.id
          });

          resolve(authResult);
        } catch (error) {
          logger.error('SAML user processing failed', { error: error.message, orgId });
          reject(error);
        }
      });
    });
  }

  private extractUserData(samlResponse: any, config: SSOConfig): JITProvisioningData {
    const attributes = samlResponse.user.attributes;
    
    return {
      email: this.getAttributeValue(attributes, config.attributeMapping.email),
      firstName: this.getAttributeValue(attributes, config.attributeMapping.firstName),
      lastName: this.getAttributeValue(attributes, config.attributeMapping.lastName),
      groups: config.attributeMapping.groups ? 
        this.getAttributeValues(attributes, config.attributeMapping.groups) : undefined,
      ssoId: samlResponse.user.name_id,
      organizationId: config.organizationId
    };
  }

  private getAttributeValue(attributes: Record<string, any>, key: string): string {
    const value = attributes[key];
    return Array.isArray(value) ? value[0] : value;
  }

  private getAttributeValues(attributes: Record<string, any>, key: string): string[] {
    const value = attributes[key];
    return Array.isArray(value) ? value : [value];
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